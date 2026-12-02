import type { SourceProduct, SourceVariant } from './types.js';

export function zarToCents(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (value > 1000 && Number.isInteger(value)) return Math.round(value); // already cents-ish
    return Math.round(value * 100);
  }
  if (typeof value !== 'string') return null;
  const cleaned = value.replace(/[^\d.,]/g, '').replace(/,/g, '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;
  return Math.round(num * 100);
}

export function absoluteUrl(base: string, href: string | null | undefined): string | null {
  if (!href) return null;
  try {
    return new URL(href, base).toString();
  } catch {
    return null;
  }
}

export function extractJsonLdProducts(html: string): Array<Record<string, unknown>> {
  const products: Array<Record<string, unknown>> = [];
  const re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html))) {
    try {
      const parsed = JSON.parse(match[1].trim()) as unknown;
      collectJsonLd(parsed, products);
    } catch {
      // ignore malformed blocks
    }
  }
  return products;
}

function collectJsonLd(node: unknown, out: Array<Record<string, unknown>>): void {
  if (!node) return;
  if (Array.isArray(node)) {
    for (const item of node) collectJsonLd(item, out);
    return;
  }
  if (typeof node !== 'object') return;
  const row = node as Record<string, unknown>;
  const type = row['@type'];
  const types = Array.isArray(type) ? type.map(String) : type ? [String(type)] : [];
  if (types.some((t) => /product/i.test(t))) out.push(row);
  if (row['@graph']) collectJsonLd(row['@graph'], out);
  if (row.itemListElement) collectJsonLd(row.itemListElement, out);
  if (row.item) collectJsonLd(row.item, out);
}

export function productFromJsonLd(
  node: Record<string, unknown>,
  opts: { retailerId: string; retailerName: string; baseUrl: string; now: string },
): SourceProduct | null {
  const name = String(node.name ?? node.title ?? '').trim();
  if (!name) return null;
  const url = absoluteUrl(opts.baseUrl, String(node.url ?? node['@id'] ?? '') || null);
  const images = normalizeImages(node.image, opts.baseUrl);
  const offers = normalizeOffers(node.offers);
  const priceCents = offers.priceCents;
  const currency = offers.currency ?? 'ZAR';
  const availability = offers.availability;
  const externalId =
    String(node.sku ?? node.productID ?? node.gtin13 ?? node.gtin ?? '') ||
    (url ? hashId(url) : hashId(`${opts.retailerId}:${name}`));

  return {
    externalId,
    retailerId: opts.retailerId,
    retailerName: opts.retailerName,
    title: name,
    description: node.description ? String(node.description).slice(0, 800) : null,
    brand: brandName(node.brand),
    category: node.category ? String(node.category) : null,
    subcategory: null,
    audience: null,
    colour: node.color ? String(node.color) : null,
    currency,
    priceCents,
    originalPriceCents: null,
    saleStatus: null,
    imageUrls: images,
    purchaseUrl: url,
    availability,
    deliveryNote: null,
    verifiedAt: opts.now,
    affiliateStatus: 'none',
    permissionNote: 'Live storefront parse (JSON-LD). Confirm on retailer site before purchase.',
    attributionNote: opts.retailerName,
    variants: offers.sizes.map(
      (size): SourceVariant => ({
        externalVariantId: null,
        colour: null,
        sizeLabel: size,
        sizeSystem: null,
        priceCents,
        currency,
        availability,
        gtin: null,
      }),
    ),
    dataClass: 'live_storefront',
    fieldConfidence: {
      price: priceCents != null ? 'medium' : 'none',
      image: images.length ? 'medium' : 'none',
      url: url ? 'high' : 'none',
    },
  };
}

function brandName(brand: unknown): string | null {
  if (!brand) return null;
  if (typeof brand === 'string') return brand;
  if (typeof brand === 'object' && brand && 'name' in brand) return String((brand as { name: unknown }).name);
  return null;
}

function normalizeImages(image: unknown, baseUrl: string): string[] {
  const urls: string[] = [];
  const push = (value: unknown) => {
    if (typeof value === 'string') {
      const abs = absoluteUrl(baseUrl, value);
      if (abs) urls.push(abs);
    } else if (value && typeof value === 'object' && 'url' in (value as object)) {
      push((value as { url: unknown }).url);
    }
  };
  if (Array.isArray(image)) image.forEach(push);
  else push(image);
  return [...new Set(urls)].slice(0, 6);
}

function normalizeOffers(offers: unknown): {
  priceCents: number | null;
  currency: string | null;
  availability: 'in_stock' | 'out_of_stock' | null;
  sizes: string[];
} {
  const list = Array.isArray(offers) ? offers : offers ? [offers] : [];
  let priceCents: number | null = null;
  let currency: string | null = null;
  let availability: 'in_stock' | 'out_of_stock' | null = null;
  const sizes: string[] = [];
  for (const offer of list) {
    if (!offer || typeof offer !== 'object') continue;
    const row = offer as Record<string, unknown>;
    if (priceCents == null) priceCents = zarToCents(row.price ?? row.lowPrice);
    if (!currency && row.priceCurrency) currency = String(row.priceCurrency);
    const avail = String(row.availability ?? '');
    if (/InStock/i.test(avail)) availability = 'in_stock';
    if (/OutOfStock/i.test(avail)) availability = 'out_of_stock';
    if (row.size) sizes.push(String(row.size));
  }
  return { priceCents, currency, availability, sizes };
}

/** Pull product-like cards from HTML when JSON-LD is sparse. */
export function extractEmbeddedProductHints(
  html: string,
  opts: { retailerId: string; retailerName: string; baseUrl: string; now: string; limit?: number },
): SourceProduct[] {
  const limit = opts.limit ?? 12;
  const fromLd = extractJsonLdProducts(html)
    .map((node) => productFromJsonLd(node, opts))
    .filter((row): row is SourceProduct => Boolean(row));
  if (fromLd.length) return dedupeProducts(fromLd).slice(0, limit);

  const products: SourceProduct[] = [];
  const cardRe =
    /<a[^>]+href=["']([^"']+)["'][^>]*>[\s\S]{0,800}?((?:R\s?\d[\d\s,.]*)|(?:ZAR\s?\d[\d\s,.]*))[\s\S]{0,400}?/gi;
  let match: RegExpExecArray | null;
  while ((match = cardRe.exec(html)) && products.length < limit) {
    const href = absoluteUrl(opts.baseUrl, match[1]);
    if (!href || !/product|pdp|\/p\/|PLID|\.html/i.test(href)) continue;
    const priceCents = zarToCents(match[2]);
    const snippet = match[0];
    const titleMatch = /(?:title|aria-label)=["']([^"']{4,160})["']/i.exec(snippet)
      || /<img[^>]+alt=["']([^"']{4,160})["']/i.exec(snippet);
    const title = cleanScrapedTitle(titleMatch?.[1] ?? '');
    if (!title) continue;
    const image = absoluteUrl(opts.baseUrl, extractHtmlImageSrc(snippet));
    // Prefer cards that actually have a listing photo — blank tiles are worse than fewer results.
    if (!image) continue;
    products.push({
      externalId: hashId(href),
      retailerId: opts.retailerId,
      retailerName: opts.retailerName,
      title,
      description: null,
      brand: null,
      category: null,
      subcategory: null,
      audience: null,
      colour: null,
      currency: 'ZAR',
      priceCents,
      originalPriceCents: null,
      saleStatus: null,
      imageUrls: [image],
      purchaseUrl: href,
      availability: null,
      deliveryNote: null,
      verifiedAt: opts.now,
      affiliateStatus: 'none',
      permissionNote: 'Live storefront HTML parse. Confirm on retailer site before purchase.',
      attributionNote: opts.retailerName,
      variants: [],
      dataClass: 'live_storefront',
      fieldConfidence: {
        price: priceCents != null ? 'low' : 'none',
        image: 'low',
        url: 'medium',
      },
    });
  }
  return dedupeProducts(products).slice(0, limit);
}

function cleanScrapedTitle(raw: string): string {
  return raw
    .replace(/^go to product:\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractHtmlImageSrc(snippet: string): string | null {
  const patterns = [
    /<img[^>]+(?:data-src|data-original|data-lazy|data-image)=["']([^"']+)["']/i,
    /<img[^>]+srcset=["']([^"'\,\s]+)/i,
    /<img[^>]+src=["']([^"']+)["']/i,
  ];
  for (const pattern of patterns) {
    const hit = pattern.exec(snippet)?.[1]?.trim();
    if (!hit || hit.startsWith('data:image/svg')) continue;
    if (/placeholder|spacer|blank|1x1/i.test(hit)) continue;
    return hit;
  }
  return null;
}

export function dedupeProducts(products: SourceProduct[]): SourceProduct[] {
  const seen = new Set<string>();
  const out: SourceProduct[] = [];
  for (const product of products) {
    const key = (product.purchaseUrl || `${product.retailerId}:${product.externalId}`).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(product);
  }
  return out;
}

export function hashId(value: string): string {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) | 0;
  }
  return `h${Math.abs(hash).toString(36)}`;
}

export function buildSourceProduct( partial: Omit<SourceProduct, 'dataClass' | 'affiliateStatus' | 'permissionNote' | 'attributionNote' | 'variants'> & Partial<Pick<SourceProduct, 'dataClass' | 'affiliateStatus' | 'permissionNote' | 'attributionNote' | 'variants' | 'fieldConfidence'>>): SourceProduct {
  return {
    affiliateStatus: 'none',
    permissionNote: 'Live storefront listing. Confirm on retailer site before purchase.',
    attributionNote: partial.retailerName,
    variants: [],
    dataClass: 'live_storefront',
    ...partial,
  };
}
