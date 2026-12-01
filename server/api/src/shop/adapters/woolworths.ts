import type { SaRetailerDefinition } from '../retailers.js';
import { shopFetch, shopFetchJson } from '../http.js';
import {
  absoluteUrl,
  buildSourceProduct,
  extractEmbeddedProductHints,
  zarToCents,
} from '../parse.js';
import type { LiveConnector, SourceProduct } from '../types.js';

/**
 * Woolworths SA (+ Country Road / Trenery brand filters on the same platform).
 */
export function createWoolworthsFamilyConnector(
  retailer: SaRetailerDefinition,
  fetchImpl: typeof fetch = fetch,
): LiveConnector {
  return {
    id: retailer.id,
    label: retailer.name,
    mode: 'live',
    limitations: [
      'Uses Woolworths.co.za public search endpoints when available; falls back to HTML parse.',
      'Brand-filtered results for Country Road / Trenery may be sparse.',
    ],
    async search(query, options = {}) {
      const q = query.trim();
      if (!q) return [];
      const brandQ = retailer.brandFilter ? `${retailer.brandFilter} ${q}` : q;
      const now = new Date().toISOString();
      const limit = options.limit ?? 10;

      // Attempt common WW JSON search shapes first.
      const jsonCandidates = [
        `https://www.woolworths.co.za/server/searchSuggestion?searchTerm=${encodeURIComponent(brandQ)}`,
        `https://www.woolworths.co.za/cat?Ntt=${encodeURIComponent(brandQ)}&format=json`,
      ];
      for (const candidate of jsonCandidates) {
        try {
          const data = await shopFetchJson<unknown>(candidate, {}, fetchImpl);
          const mapped = mapWoolworthsJson(data, retailer, now, limit);
          if (mapped.length) return mapped;
        } catch {
          // try next
        }
      }

      const path = retailer.searchPath ?? '/cat?Ntt=';
      const url = `https://www.woolworths.co.za${path}${encodeURIComponent(brandQ)}`;
      const { text } = await shopFetch(url, { accept: 'text/html' }, fetchImpl);
      return extractEmbeddedProductHints(text, {
        retailerId: retailer.id,
        retailerName: retailer.name,
        baseUrl: 'https://www.woolworths.co.za',
        now,
        limit,
      });
    },
    async getProduct(externalId) {
      const hits = await this.search(externalId, { limit: 8 });
      return hits.find((p) => p.externalId === externalId) ?? hits[0] ?? null;
    },
  };
}

function mapWoolworthsJson(
  data: unknown,
  retailer: SaRetailerDefinition,
  now: string,
  limit: number,
): SourceProduct[] {
  const products: SourceProduct[] = [];
  const rows = collectProductish(data);
  for (const row of rows) {
    if (products.length >= limit) break;
    const title = String(row.name ?? row.title ?? row.displayName ?? '').trim();
    if (!title) continue;
    const href = String(row.url ?? row.productUrl ?? row.seoUrl ?? row.link ?? '');
    const purchaseUrl = absoluteUrl('https://www.woolworths.co.za', href || null);
    const image = absoluteUrl(
      'https://www.woolworths.co.za',
      String(row.image ?? row.imageUrl ?? row.thumbnail ?? row.img ?? '') || null,
    );
    const priceCents =
      zarToCents(row.price ?? row.salePrice ?? row.currentPrice ?? row.priceInCents) ??
      (typeof row.priceInCents === 'number' ? Math.round(row.priceInCents) : null);
    const externalId = String(row.id ?? row.productId ?? row.sku ?? purchaseUrl ?? title);
    products.push(
      buildSourceProduct({
        externalId,
        retailerId: retailer.id,
        retailerName: retailer.name,
        title,
        description: row.description ? String(row.description).slice(0, 500) : null,
        brand: retailer.brandFilter ?? retailer.name,
        category: null,
        subcategory: null,
        audience: null,
        colour: row.colour ? String(row.colour) : null,
        currency: 'ZAR',
        priceCents,
        originalPriceCents: zarToCents(row.wasPrice ?? row.originalPrice),
        saleStatus: null,
        imageUrls: image ? [image] : [],
        purchaseUrl,
        availability: null,
        deliveryNote: null,
        verifiedAt: now,
        fieldConfidence: {
          price: priceCents != null ? 'medium' : 'none',
          image: image ? 'medium' : 'none',
          url: purchaseUrl ? 'high' : 'none',
        },
      }),
    );
  }
  return products;
}

function collectProductish(node: unknown, depth = 0): Array<Record<string, unknown>> {
  if (!node || depth > 6) return [];
  if (Array.isArray(node)) {
    return node.flatMap((item) => collectProductish(item, depth + 1));
  }
  if (typeof node !== 'object') return [];
  const row = node as Record<string, unknown>;
  const keys = Object.keys(row);
  const looksLikeProduct =
    (row.name || row.title || row.displayName) &&
    (row.price != null || row.salePrice != null || row.priceInCents != null || row.url || row.productUrl || row.image || row.imageUrl);
  const out: Array<Record<string, unknown>> = looksLikeProduct ? [row] : [];
  for (const key of keys) {
    if (['products', 'items', 'results', 'hits', 'suggestions', 'productList'].includes(key) || key.toLowerCase().includes('product')) {
      out.push(...collectProductish(row[key], depth + 1));
    }
  }
  return out;
}
