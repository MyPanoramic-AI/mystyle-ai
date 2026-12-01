/**
 * Client for live SA retailer catalogue search (/api/shop/*).
 */

import type { Product, ProductCategory, SouthAfricanRetailer } from '../types/shop';

export interface ShopSearchResponse {
  products: Product[];
  fromCache: boolean;
  retailersQueried: string[];
  retailersSucceeded: string[];
  retailersFailed: Array<{ id: string; reason: string }>;
  usedDemoFallback: boolean;
  query: string;
  page?: number;
  pageSize?: number;
}

export interface ShopConnectorHealth {
  retailerId: string;
  label: string;
  mode: string;
  lastSuccessAt: string | null;
  lastErrorAt: string | null;
  lastError: string | null;
  limitations: string[];
}

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(path, {
    method: 'GET',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(
      typeof (body as { error?: { message?: string } }).error?.message === 'string'
        ? (body as { error: { message: string } }).error.message
        : `Shop request failed (${response.status})`,
    );
  }
  return response.json() as Promise<T>;
}

export async function searchShopProducts(input: {
  q: string;
  retailers?: Array<SouthAfricanRetailer | string>;
  category?: ProductCategory | 'All' | string | null;
  page?: number;
  pageSize?: number;
}): Promise<ShopSearchResponse> {
  const params = new URLSearchParams();
  params.set('q', input.q.trim());
  if (input.retailers?.length) params.set('retailers', input.retailers.join(','));
  if (input.category && input.category !== 'All') params.set('category', String(input.category));
  if (input.page) params.set('page', String(input.page));
  if (input.pageSize) params.set('pageSize', String(input.pageSize));
  return getJson<ShopSearchResponse>(`/api/shop/search?${params.toString()}`);
}

export async function getShopProduct(retailerId: string, externalId: string): Promise<Product> {
  const encoded = encodeURIComponent(externalId);
  const data = await getJson<{ product: Product }>(`/api/shop/products/${retailerId}/${encoded}`);
  return data.product;
}

export async function listShopConnectors(): Promise<{
  connectors: ShopConnectorHealth[];
  shoppingAvailability: string;
}> {
  return getJson('/api/shop/connectors');
}

export function parseLiveProductId(productId: string): { retailerId: string; externalId: string } | null {
  if (!productId.startsWith('live:')) return null;
  const rest = productId.slice('live:'.length);
  const idx = rest.indexOf(':');
  if (idx <= 0) return null;
  return { retailerId: rest.slice(0, idx), externalId: rest.slice(idx + 1) };
}
