import type { SaRetailerDefinition } from '../retailers.js';
import { shopFetch } from '../http.js';
import { extractEmbeddedProductHints, extractJsonLdProducts, productFromJsonLd } from '../parse.js';
import type { LiveConnector, SourceProduct } from '../types.js';

/**
 * TFG / Bash family storefronts share similar search HTML surfaces.
 * Prefer JSON-LD / embedded product cards; never invent listings.
 */
export function createBashFamilyConnector(
  retailer: SaRetailerDefinition,
  fetchImpl: typeof fetch = fetch,
): LiveConnector {
  const searchPath = retailer.searchPath ?? '/search?q=';
  return {
    id: retailer.id,
    label: retailer.name,
    mode: 'live',
    limitations: [
      `${retailer.name} is searched via the public storefront HTML/JSON-LD surface.`,
      'TFG brand sites may change markup; empty results mean degraded, not fake stock.',
    ],
    async search(query, options = {}) {
      const q = query.trim();
      if (!q) return [];
      const brandQ = retailer.brandFilter ? `${retailer.brandFilter} ${q}` : q;
      const url = `${retailer.storefrontUrl.replace(/\/$/, '')}${searchPath}${encodeURIComponent(brandQ)}`;
      const { text } = await shopFetch(url, { accept: 'text/html,application/json;q=0.9' }, fetchImpl);
      const now = new Date().toISOString();
      const limit = options.limit ?? 10;
      const opts = {
        retailerId: retailer.id,
        retailerName: retailer.name,
        baseUrl: retailer.storefrontUrl,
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
