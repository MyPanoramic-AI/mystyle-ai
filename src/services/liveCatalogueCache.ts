/**
 * In-memory cache of live shop search hits for stylist / accessories / try-on.
 */

import type { Product } from '../types/shop';
import { searchShopProducts } from './shopSearchApi';

const cache = new Map<string, Product[]>();
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

export function subscribeLiveCatalogue(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getCachedLiveProducts(queryKey?: string): Product[] {
  if (queryKey) return cache.get(queryKey) ?? [];
  const all: Product[] = [];
  const seen = new Set<string>();
  for (const products of cache.values()) {
    for (const product of products) {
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
}): Promise<Product[]> {
  const q = input.q.trim();
  if (!q) return [];
  const key = JSON.stringify({
    q: q.toLowerCase(),
    retailers: [...(input.retailers ?? [])].sort(),
    category: input.category ?? '',
  });
  if (cache.has(key)) return cache.get(key)!;
  try {
    const result = await searchShopProducts({
      q,
      retailers: input.retailers,
      category: input.category,
      pageSize: 24,
    });
    cache.set(key, result.products);
    notify();
    return result.products;
  } catch {
    cache.set(key, []);
    notify();
    return [];
  }
}
