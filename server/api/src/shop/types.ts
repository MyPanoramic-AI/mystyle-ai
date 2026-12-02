export type ConnectorMode = 'live' | 'degraded' | 'blocked' | 'mock';
export type DataClass = 'demo' | 'licensed' | 'live_storefront';
export type Availability = 'in_stock' | 'out_of_stock';
export type SaleStatus = 'verified_sale' | 'not_on_sale';

export interface SourceVariant {
  externalVariantId: string | null;
  colour: string | null;
  sizeLabel: string | null;
  sizeSystem: string | null;
  priceCents: number | null;
  currency: string | null;
  availability: Availability | null;
  gtin: string | null;
}

export interface SourceProduct {
  externalId: string;
  retailerId: string;
  retailerName: string;
  title: string;
  description: string | null;
  brand: string | null;
  category: string | null;
  subcategory: string | null;
  audience: string | null;
  colour: string | null;
  currency: string | null;
  priceCents: number | null;
  originalPriceCents: number | null;
  saleStatus: SaleStatus | null;
  imageUrls: string[];
  purchaseUrl: string | null;
  availability: Availability | null;
  deliveryNote: string | null;
  verifiedAt: string | null;
  affiliateStatus: 'none' | 'approved' | null;
  permissionNote: string | null;
  attributionNote: string | null;
  variants: SourceVariant[];
  dataClass: DataClass;
  fieldConfidence?: {
    price: 'high' | 'medium' | 'low' | 'none';
    image: 'high' | 'medium' | 'low' | 'none';
    url: 'high' | 'medium' | 'low' | 'none';
  };
}

export interface LiveConnector {
  readonly id: string;
  readonly label: string;
  readonly mode: ConnectorMode;
  readonly limitations: readonly string[];
  search(query: string, options?: { category?: string | null; limit?: number }): Promise<SourceProduct[]>;
  getProduct(externalId: string): Promise<SourceProduct | null>;
}

export interface ConnectorHealthRow {
  retailerId: string;
  label: string;
  mode: ConnectorMode;
  lastSuccessAt: string | null;
  lastErrorAt: string | null;
  lastError: string | null;
  limitations: string[];
}

export interface ShopSearchParams {
  q: string;
  retailers: string[];
  category: string | null;
  page: number;
  pageSize: number;
  /** When set, drop clear opposite-department listings (women never see menswear). */
  department?: 'women' | 'men' | 'unisex' | null;
}

export interface ShopSearchResult {
  products: SourceProduct[];
  fromCache: boolean;
  retailersQueried: string[];
  retailersSucceeded: string[];
  retailersFailed: Array<{ id: string; reason: string }>;
  usedDemoFallback: boolean;
}
