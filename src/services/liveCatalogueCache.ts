/**
 * In-memory cache of live shop search hits for stylist / accessories / try-on.
 */

import type { Product } from '../types/shop';
import { searchShopProducts } from './shopSearchApi';

const CACHE_TTL_MS = 90_000;

type CacheEntry = { products: Product[]; storedAt: number };

const cache = new Map<string, CacheEntry>();
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

function withListingPhotos(products: Product[]): Product[] {
  return products.filter((product) => Boolean(product.imageUrl?.trim()));
}

function isFresh(entry: CacheEntry | undefined): entry is CacheEntry {
  return Boolean(entry && Date.now() - entry.storedAt < CACHE_TTL_MS);
}

export function subscribeLiveCatalogue(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function clearLiveCatalogueCache(): void {
  cache.clear();
  notify();
}

export function getCachedLiveProducts(queryKey?: string): Product[] {
  if (queryKey) return withListingPhotos(cache.get(queryKey)?.products ?? []);
  const all: Product[] = [];
  const seen = new Set<string>();
  for (const entry of cache.values()) {
    for (const product of withListingPhotos(entry.products)) {
      if (seen.has(product.id)) continue;
      seen.add(product.id);
      all.push(product);
    }
  }
  return all;
}

export async function ensureLiveCatalogueSearch(input: {
  q: string;
  retailers?: string[];
  category?: string | null;
  /** Bypass TTL and refetch from the shop API. */
  forceRefresh?: boolean;
}): Promise<Product[]> {
  const q = input.q.trim();
  if (!q) return [];
  const key = JSON.stringify({
    q: q.toLowerCase(),
    retailers: [...(input.retailers ?? [])].sort(),
    category: input.category ?? '',
  });
  const existing = cache.get(key);
  if (!input.forceRefresh && isFresh(existing)) {
    const photos = withListingPhotos(existing.products);
    // Stale blank scrapes must not stick in the cache forever.
    if (photos.length > 0 || existing.products.length === 0) return photos;
  }
  try {
    const result = await searchShopProducts({
      q,
      retailers: input.retailers,
      category: input.category,
      pageSize: 24,
    });
    const products = withListingPhotos(result.products);
    cache.set(key, { products, storedAt: Date.now() });
    notify();
    return products;
  } catch {
    cache.set(key, { products: [], storedAt: Date.now() });
    notify();
    return [];
  }
}
