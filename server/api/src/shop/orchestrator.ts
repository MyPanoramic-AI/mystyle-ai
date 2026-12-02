import type { Sql } from '../db.js';
import type { CapsuleDepartment } from '../domain/capsulePersonalise.js';
import { connectorMap } from './adapters/index.js';
import {
  listConnectorHealth,
  readOffer,
  readSearchCache,
  recordConnectorFailure,
  recordConnectorSuccess,
  searchCacheKey,
  writeSearchCache,
} from './cache.js';
import { mapLimit } from './http.js';
import { dedupeProducts } from './parse.js';
import { audienceMatchScore, productAllowedForDepartment } from './productAudience.js';
import { resolveRetailerIds, SA_RETAILER_IDS, SA_RETAILER_REGISTRY, retailerById } from './retailers.js';
import type {
  ConnectorHealthRow,
  LiveConnector,
  ShopSearchParams,
  ShopSearchResult,
  SourceProduct,
} from './types.js';

const PARALLELISM = Number(process.env.SHOP_SEARCH_PARALLELISM || 5);
const PER_RETAILER_LIMIT = Number(process.env.SHOP_PER_RETAILER_LIMIT || 8);

function genderSearchQuery(q: string, department: CapsuleDepartment | null | undefined): string {
  if (!department || department === 'unisex') return q;
  if (/\b(women'?s?|men'?s?|ladies|menswear|womenswear)\b/i.test(q)) return q;
  const token = department === 'men' ? "men's" : "women's";
  return `${token} ${q}`;
}

function applyDepartmentFilter(
  products: SourceProduct[],
  department: CapsuleDepartment | null | undefined,
): SourceProduct[] {
  if (!department || department === 'unisex') return products;
  return products
    .filter((product) => productAllowedForDepartment(product, department))
    .sort((a, b) => audienceMatchScore(b, department) - audienceMatchScore(a, department));
}

export interface ShopOrchestrator {
  search(params: ShopSearchParams): Promise<ShopSearchResult>;
  getProduct(retailerId: string, externalId: string): Promise<SourceProduct | null>;
  connectors(): ConnectorHealthRow[];
  anyLiveHealthy(): boolean;
}

export function createShopOrchestrator(
  db: Sql,
  fetchImpl: typeof fetch = fetch,
): ShopOrchestrator {
  const connectors = connectorMap(fetchImpl);

  return {
    async search(params) {
      const q = params.q.trim();
      const department =
        params.department === 'women' || params.department === 'men' ? params.department : null;
      const retailerIds =
        params.retailers.length > 0
          ? resolveRetailerIds(params.retailers)
          : [...SA_RETAILER_IDS];
      const page = Math.max(1, params.page || 1);
      const pageSize = Math.min(48, Math.max(1, params.pageSize || 24));
      const cacheKey = searchCacheKey(q, retailerIds, params.category, page, department);
      const cached = readSearchCache(db, cacheKey);
      if (cached) {
        const products = applyDepartmentFilter(cached.products, department).slice(0, pageSize);
        return {
          products,
          fromCache: true,
          retailersQueried: retailerIds,
          retailersSucceeded: (cached.meta.retailersSucceeded as string[]) || [],
          retailersFailed: (cached.meta.retailersFailed as Array<{ id: string; reason: string }>) || [],
          usedDemoFallback: false,
        };
      }

      if (!q) {
        return {
          products: [],
          fromCache: false,
          retailersQueried: retailerIds,
          retailersSucceeded: [],
          retailersFailed: [],
          usedDemoFallback: false,
        };
      }

      const searchQ = genderSearchQuery(q, department);
      const disabled = new Set(
        (process.env.SHOP_DISABLED_RETAILERS || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      );

      const activeIds = retailerIds.filter((id) => !disabled.has(id));
      const settled = await mapLimit(activeIds, PARALLELISM, async (id) => {
        const connector = connectors.get(id);
        if (!connector) {
          return { id, ok: false as const, reason: 'Unknown connector', products: [] as SourceProduct[] };
        }
        try {
          const products = await connector.search(searchQ, {
            category: params.category,
            limit: PER_RETAILER_LIMIT,
          });
          recordConnectorSuccess(db, connector.id, connector.label, connector.limitations);
          return { id, ok: true as const, products };
        } catch (error) {
          const reason = error instanceof Error ? error.message : 'Search failed';
          recordConnectorFailure(db, connector.id, connector.label, reason, connector.limitations);
          return { id, ok: false as const, reason, products: [] as SourceProduct[] };
        }
      });

      const retailersSucceeded = settled.filter((s) => s.ok).map((s) => s.id);
      const retailersFailed = settled
        .filter((s) => !s.ok)
        .map((s) => ({ id: s.id, reason: 'reason' in s ? s.reason : 'failed' }));
      let products = dedupeProducts(settled.flatMap((s) => s.products));

      // Prefer items with purchase URL + image; keep price-less as confirmation-needed.
      products = products.filter((p) => Boolean(p.purchaseUrl));
      products = applyDepartmentFilter(products, department);

      const start = (page - 1) * pageSize;
      const pageProducts = products.slice(start, start + pageSize);

      // Never cache empty pages — a bad query or temporary retailer outage must not
      // stick as "0 listings" for the cache TTL.
      if (pageProducts.length > 0) {
        writeSearchCache(db, cacheKey, q, retailerIds, params.category, pageProducts, {
          retailersSucceeded,
          retailersFailed,
          totalBeforePage: products.length,
          department,
        });
      }

      return {
        products: pageProducts,
        fromCache: false,
        retailersQueried: retailerIds,
        retailersSucceeded,
        retailersFailed,
        usedDemoFallback: false,
      };
    },

    async getProduct(retailerId, externalId) {
      const cached = readOffer(db, retailerId, externalId);
      if (cached) return cached;
      const connector = connectors.get(retailerId);
      if (!connector) return null;
      try {
        const product = await connector.getProduct(externalId);
        if (product) recordConnectorSuccess(db, connector.id, connector.label, connector.limitations);
        return product;
      } catch (error) {
        const reason = error instanceof Error ? error.message : 'Lookup failed';
        recordConnectorFailure(db, connector.id, connector.label, reason, connector.limitations);
        return null;
      }
    },

    connectors() {
      const health = listConnectorHealth(db);
      const byId = new Map(health.map((row) => [row.retailerId, row]));
      return SA_RETAILER_REGISTRY.map((retailer) => {
        const existing = byId.get(retailer.id);
        const connector = connectors.get(retailer.id);
        if (existing) return existing;
        return {
          retailerId: retailer.id,
          label: retailer.name,
          mode: (connector?.mode ?? 'live') as ConnectorHealthRow['mode'],
          lastSuccessAt: null,
          lastErrorAt: null,
          lastError: null,
          limitations: connector ? [...connector.limitations] : [],
        };
      });
    },

    anyLiveHealthy() {
      return listConnectorHealth(db).some((row) => row.mode === 'live' && row.lastSuccessAt);
    },
  };
}

export function favouriteRetailerIdsFromProfile(profile: Record<string, unknown> | null | undefined): string[] {
  if (!profile) return [];
  const candidates: unknown[] = [];
  if (Array.isArray(profile.favouriteRetailers)) candidates.push(...profile.favouriteRetailers);
  if (Array.isArray(profile.favoriteRetailers)) candidates.push(...profile.favoriteRetailers);
  const shopping = profile.shopping;
  if (shopping && typeof shopping === 'object') {
    const nested = shopping as { favoriteRetailers?: unknown; favouriteRetailers?: unknown };
    const fav = nested.favoriteRetailers ?? nested.favouriteRetailers;
    if (Array.isArray(fav)) candidates.push(...fav);
  }
  if (!candidates.length) return [];
  return resolveRetailerIds(candidates.map(String));
}

export type { LiveConnector };
