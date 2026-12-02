import type { SourceProduct } from './types.js';

export type UiProductCategory =
  | 'Dresses'
  | 'Tops & Blouses'
  | 'Jeans & Trousers'
  | 'Jackets & Blazers'
  | 'Shoes'
  | 'Bags'
  | 'Jewellery & Accessories'
  | 'Activewear';

export interface UiProductOffer {
  id: string;
  retailer: string;
  priceZar: number;
  deliveryFeeZar: number;
  estimatedTotalZar: number;
  availableSizes: string[];
  status: 'Lowest Price' | 'Exact Match' | 'Similar Alternative' | 'Standard';
  dataQualityState: 'Verified Offer' | 'Price Needs Confirmation' | 'Similar Item' | 'Catalogue Listing' | 'Unavailable';
  inStock: boolean;
  deliveryEstimate: string;
  note?: string;
  purchaseUrl?: string | null;
}

export interface UiProduct {
  id: string;
  name: string;
  category: UiProductCategory;
  colour: string;
  sizes: string[];
  styleCategory: string;
  imageUrl: string;
  retailer: string;
  demoPriceZar: number;
  demoOriginalPriceZar?: number;
  demoDiscountPercent?: number;
  occasionTags: string[];
  shortDescription: string;
  longDescription: string;
  fabric?: string;
  stylingSuggestions: string[];
  dataQualityState: UiProductOffer['dataQualityState'];
  lastChecked: string;
  offers: UiProductOffer[];
  purchaseUrl?: string | null;
  externalId?: string;
  retailerId?: string;
  isLiveOffer?: boolean;
  curatedForAesthetics?: string[];
  isDemoSale?: boolean;
  isNewArrival?: boolean;
}

export function mapSourceToUiProduct(product: SourceProduct): UiProduct {
  const priceZar = product.priceCents != null ? Math.round(product.priceCents) / 100 : 0;
  const originalZar =
    product.originalPriceCents != null ? Math.round(product.originalPriceCents) / 100 : undefined;
  const hasVerified =
    product.priceCents != null && Boolean(product.purchaseUrl) && product.imageUrls.length > 0;
  const needsConfirm = !hasVerified && Boolean(product.purchaseUrl);
  const quality: UiProductOffer['dataQualityState'] = hasVerified
    ? 'Verified Offer'
    : needsConfirm
      ? 'Price Needs Confirmation'
      : 'Unavailable';
  const sizes = product.variants.map((v) => v.sizeLabel).filter((s): s is string => Boolean(s));
  const uniqueSizes = [...new Set(sizes.length ? sizes : ['One Size'])];
  const id = `live:${product.retailerId}:${product.externalId}`;
  const offer: UiProductOffer = {
    id: `${id}:offer`,
    retailer: product.retailerName,
    priceZar,
    deliveryFeeZar: 0,
    estimatedTotalZar: priceZar,
    availableSizes: uniqueSizes,
    status: 'Exact Match',
    dataQualityState: quality,
    inStock: product.availability !== 'out_of_stock',
    deliveryEstimate: product.deliveryNote || 'See retailer site',
    note: product.permissionNote || undefined,
    purchaseUrl: product.purchaseUrl,
  };

  return {
    id,
    name: cleanListingTitle(product.title),
    category: inferCategory(product),
    colour: product.colour || 'Assorted',
    sizes: uniqueSizes,
    styleCategory: product.brand || product.retailerName,
    imageUrl: product.imageUrls[0] || '',
    retailer: product.retailerName,
    demoPriceZar: priceZar,
    demoOriginalPriceZar: originalZar,
    demoDiscountPercent:
      originalZar && priceZar && originalZar > priceZar
        ? Math.round(((originalZar - priceZar) / originalZar) * 100)
        : undefined,
    occasionTags: [],
    shortDescription: product.description?.slice(0, 140) || `${product.retailerName} listing`,
    longDescription:
      product.description ||
      `Live listing from ${product.retailerName}. Confirm price, sizes, and stock on the retailer website before buying.`,
    stylingSuggestions: [],
    dataQualityState: quality,
    lastChecked: product.verifiedAt
      ? `Verified ${new Date(product.verifiedAt).toLocaleString('en-ZA')}`
      : 'Live search',
    offers: [offer],
    purchaseUrl: product.purchaseUrl,
    externalId: product.externalId,
    retailerId: product.retailerId,
    isLiveOffer: true,
    isDemoSale: Boolean(originalZar && priceZar && originalZar > priceZar),
  };
}

function cleanListingTitle(raw: string): string {
  return raw
    .replace(/^go to product:\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function inferCategory(product: SourceProduct): UiProductCategory {
  const blob = `${product.category ?? ''} ${product.subcategory ?? ''} ${product.title}`.toLowerCase();
  if (/dress|gown|jumpsuit/.test(blob)) return 'Dresses';
  if (/jean|trouser|pant|skirt|short/.test(blob)) return 'Jeans & Trousers';
  if (/jacket|blazer|coat|hoodie|cardigan/.test(blob)) return 'Jackets & Blazers';
  if (/shoe|sneaker|heel|boot|sandal|loafer|pump/.test(blob)) return 'Shoes';
  if (/bag|tote|clutch|backpack|purse/.test(blob)) return 'Bags';
  if (/jewel|earring|necklace|bracelet|watch|scarf|belt|hat|accessory/.test(blob)) {
    return 'Jewellery & Accessories';
  }
  if (/active|gym|sport|legging|run/.test(blob)) return 'Activewear';
  if (/top|blouse|shirt|tee|knit|sweater|camisole/.test(blob)) return 'Tops & Blouses';
  return 'Tops & Blouses';
}

export function mergeOffersByTitle(products: UiProduct[]): UiProduct[] {
  const groups = new Map<string, UiProduct>();
  for (const product of products) {
    const key = product.name.trim().toLowerCase().replace(/\s+/g, ' ');
    const existing = groups.get(key);
    if (!existing) {
      groups.set(key, product);
      continue;
    }
    const offers = [...existing.offers, ...product.offers];
    const lowest = [...offers].sort((a, b) => a.priceZar - b.priceZar)[0];
    groups.set(key, {
      ...existing,
      offers,
      demoPriceZar: lowest?.priceZar ?? existing.demoPriceZar,
      purchaseUrl: lowest?.purchaseUrl ?? existing.purchaseUrl,
      dataQualityState: offers.some((o) => o.dataQualityState === 'Verified Offer')
        ? 'Verified Offer'
        : existing.dataQualityState,
    });
  }
  return [...groups.values()];
}
