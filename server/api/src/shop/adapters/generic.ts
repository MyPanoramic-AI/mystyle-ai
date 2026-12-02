import type { SaRetailerDefinition } from '../retailers.js';
import { shopFetch, shopFetchJson } from '../http.js';
import {
  absoluteUrl,
  buildSourceProduct,
  extractEmbeddedProductHints,
  extractJsonLdProducts,
  productFromJsonLd,
  zarToCents,
} from '../parse.js';
import { inferAudienceFromMerchandising } from '../productAudience.js';
import type { LiveConnector, SourceProduct } from '../types.js';

/**
 * Independent storefront adapter: try Shopify suggest / search JSON, then HTML+JSON-LD.
 */
export function createGenericStorefrontConnector(
  retailer: SaRetailerDefinition,
  fetchImpl: typeof fetch = fetch,
): LiveConnector {
  const searchPath = retailer.searchPath ?? '/search?q=';
  return {
    id: retailer.id,
    label: retailer.name,
    mode: 'live',
    limitations: [
      `Live storefront search for ${retailer.name}. Prefers public JSON; HTML parse only as fallback.`,
      'Empty or degraded results are honest — prices are never invented.',
    ],
    async search(query, options = {}) {
      const q = query.trim();
      if (!q) return [];
      const now = new Date().toISOString();
      const limit = options.limit ?? 10;
      const base = retailer.storefrontUrl.replace(/\/$/, '');

      const jsonUrls = [
        `${base}/search/suggest.json?q=${encodeURIComponent(q)}&resources[type]=product&resources[limit]=${limit}`,
        `${base}/search.json?q=${encodeURIComponent(q)}`,
        `${base}/api/search?q=${encodeURIComponent(q)}`,
      ];
      for (const jsonUrl of jsonUrls) {
        try {
          const data = await shopFetchJson<unknown>(jsonUrl, {}, fetchImpl);
          const mapped = mapSuggestJson(data, retailer, now, limit);
          if (mapped.length) return mapped;
        } catch {
          // next candidate
        }
      }

      // SHEIN uses path-style search
      const htmlUrl =
        retailer.id === 'shein'
          ? `${base}/pdsearch/${encodeURIComponent(q)}/`
          : `${base}${searchPath}${encodeURIComponent(q)}`;

      const { text } = await shopFetch(htmlUrl, { accept: 'text/html,application/json;q=0.8' }, fetchImpl);
      // Some endpoints return JSON despite HTML Accept
      if (text.trim().startsWith('{') || text.trim().startsWith('[')) {
        try {
          const mapped = mapSuggestJson(JSON.parse(text), retailer, now, limit);
          if (mapped.length) return mapped;
        } catch {
          // fall through
        }
      }
      const opts = {
        retailerId: retailer.id,
        retailerName: retailer.name,
        baseUrl: base,
        now,
        limit,
      };
      const fromLd = extractJsonLdProducts(text)
        .map((node) => productFromJsonLd(node, opts))
        .filter((row): row is SourceProduct => Boolean(row));
      if (fromLd.length) return fromLd.slice(0, limit);
      return extractEmbeddedProductHints(text, opts);
    },
    async getProduct(externalId) {
      const hits = await this.search(externalId, { limit: 8 });
      return hits.find((p) => p.externalId === externalId) ?? hits[0] ?? null;
    },
  };
}

function mapSuggestJson(
  data: unknown,
  retailer: SaRetailerDefinition,
  now: string,
  limit: number,
): SourceProduct[] {
  const base = retailer.storefrontUrl.replace(/\/$/, '');
  const rows = flattenProducts(data);
  const out: SourceProduct[] = [];
  for (const row of rows) {
    if (out.length >= limit) break;
    const title = String(row.title ?? row.name ?? row.product_title ?? '').trim();
    if (!title) continue;
    const href = String(row.url ?? row.handle ? `/products/${row.handle}` : row.link ?? '');
    const purchaseUrl = absoluteUrl(base, href || null);
    const image = absoluteUrl(base, firstImageCandidate(row));
    const priceCents =
      zarToCents(row.price ?? row.price_min ?? row.priceMin) ??
      (typeof row.price === 'string' && /^\d+$/.test(row.price) ? Number(row.price) : null); // Shopify often returns cents as string
    const externalId = String(row.id ?? row.product_id ?? row.handle ?? purchaseUrl ?? title);
    const productType = row.product_type != null
      ? String(row.product_type)
      : row.type != null
        ? String(row.type)
        : null;
    const tags = row.tags as string | string[] | null | undefined;
    const audience = inferAudienceFromMerchandising({
      tags,
      productType,
      title,
      url: purchaseUrl,
    });
    const tagNote = Array.isArray(tags)
      ? tags.map(String).join(', ')
      : typeof tags === 'string'
        ? tags
        : '';
    out.push(
      buildSourceProduct({
        externalId,
        retailerId: retailer.id,
        retailerName: retailer.name,
        title,
        description: row.body
          ? String(row.body).replace(/<[^>]+>/g, '').slice(0, 500)
          : tagNote
            ? `Tags: ${tagNote.slice(0, 400)}`
            : null,
        brand: row.vendor ? String(row.vendor) : retailer.name,
        category: productType,
        subcategory: null,
        audience,
        colour: null,
        currency: 'ZAR',
        priceCents,
        originalPriceCents: zarToCents(row.compare_at_price),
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
  return out;
}

function firstImageCandidate(row: Record<string, unknown>): string | null {
  const direct = row.image ?? row.featured_image ?? row.thumbnail ?? row.imageUrl ?? row.image_url;
  if (typeof direct === 'string' && direct.trim()) return direct.trim();
  if (direct && typeof direct === 'object' && 'src' in (direct as object)) {
    const src = String((direct as { src?: unknown }).src ?? '').trim();
    if (src) return src;
  }
  if (Array.isArray(row.images) && row.images.length) {
    const first = row.images[0];
    if (typeof first === 'string' && first.trim()) return first.trim();
    if (first && typeof first === 'object') {
      const src = String((first as { src?: unknown; url?: unknown }).src
        ?? (first as { url?: unknown }).url
        ?? '').trim();
      if (src) return src;
    }
  }
  if (Array.isArray(row.featured_image) && typeof row.featured_image[0] === 'string') {
    return String(row.featured_image[0]);
  }
  return null;
}

function flattenProducts(node: unknown, depth = 0): Array<Record<string, unknown>> {
  if (!node || depth > 8) return [];
  if (Array.isArray(node)) return node.flatMap((item) => flattenProducts(item, depth + 1));
  if (typeof node !== 'object') return [];
  const row = node as Record<string, unknown>;
  const out: Array<Record<string, unknown>> = [];
  if (row.resources && typeof row.resources === 'object') {
    const resources = row.resources as Record<string, unknown>;
    if (resources.results && typeof resources.results === 'object') {
      const results = resources.results as Record<string, unknown>;
      if (Array.isArray(results.products)) out.push(...flattenProducts(results.products, depth + 1));
    }
  }
  if (Array.isArray(row.products)) out.push(...flattenProducts(row.products, depth + 1));
  if (Array.isArray(row.hits)) out.push(...flattenProducts(row.hits, depth + 1));
  if (Array.isArray(row.items)) out.push(...flattenProducts(row.items, depth + 1));
  if (row.title || row.name || row.handle) out.push(row);
  return out;
}
