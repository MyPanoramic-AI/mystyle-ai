import { shopFetchJson } from '../http.js';
import { absoluteUrl, buildSourceProduct, zarToCents } from '../parse.js';
import type { LiveConnector, SourceProduct } from '../types.js';

const SEARCH_URL =
  'https://api.takealot.com/rest/v-1-10-0/searches/products,filters,facets,sort_options,breadcrumbs,slots_audience,context,seo';

interface TakealotCore {
  id?: number | string;
  title?: string;
  slug?: string;
  brand?: string;
  subtitle?: string;
}

interface TakealotResult {
  product_views?: {
    core?: TakealotCore;
    buybox_summary?: {
      listing_price?: number;
      pretty_price?: string;
      exclusive_price?: number;
    };
    gallery?: { images?: Array<{ url?: string; size?: string }> };
  };
}

export function createTakealotConnector(fetchImpl: typeof fetch = fetch): LiveConnector {
  return {
    id: 'takealot',
    label: 'Takealot',
    mode: 'live',
    limitations: [
      'Uses Takealot public search JSON. Results may change without notice.',
      'Confirm price and stock on takealot.com before purchase.',
    ],
    async search(query, options = {}) {
      const q = query.trim();
      if (!q) return [];
      const url = `${SEARCH_URL}?q=${encodeURIComponent(q)}`;
      const data = await shopFetchJson<{
        sections?: { products?: { results?: TakealotResult[] } };
      }>(url, {}, fetchImpl);
      const results = data.sections?.products?.results ?? [];
      const now = new Date().toISOString();
      const limit = options.limit ?? 12;
      const products: SourceProduct[] = [];
      for (const row of results.slice(0, limit)) {
        const core = row.product_views?.core;
        const buy = row.product_views?.buybox_summary;
        if (!core?.title || core.id == null) continue;
        const slug = core.slug || String(core.id);
        const purchaseUrl = absoluteUrl('https://www.takealot.com', `/${slug}/PLID${core.id}`);
        const images = (row.product_views?.gallery?.images ?? [])
          .map((img) => img.url)
          .filter((u): u is string => Boolean(u))
          .slice(0, 4);
        const priceRaw = buy?.exclusive_price ?? buy?.listing_price;
        const priceCents = typeof priceRaw === 'number' ? Math.round(priceRaw * 100) : zarToCents(buy?.pretty_price);
        products.push(
          buildSourceProduct({
            externalId: String(core.id),
            retailerId: 'takealot',
            retailerName: 'Takealot',
            title: core.title,
            description: core.subtitle ?? null,
            brand: core.brand ?? null,
            category: options.category ?? null,
            subcategory: null,
            audience: null,
            colour: null,
            currency: 'ZAR',
            priceCents,
            originalPriceCents: null,
            saleStatus: null,
            imageUrls: images,
            purchaseUrl,
            availability: 'in_stock',
            deliveryNote: null,
            verifiedAt: now,
            fieldConfidence: {
              price: priceCents != null ? 'high' : 'none',
              image: images.length ? 'high' : 'none',
              url: purchaseUrl ? 'high' : 'none',
            },
          }),
        );
      }
      return products;
    },
    async getProduct(externalId) {
      const hits = await this.search(externalId, { limit: 5 });
      return hits.find((p) => p.externalId === externalId) ?? hits[0] ?? null;
    },
  };
}
