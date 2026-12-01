import type { StyleCapsulePiece } from '../domain/wardrobeBasics.js';
import { mapLimit } from './http.js';
import type { ShopOrchestrator } from './orchestrator.js';
import type { SourceProduct } from './types.js';

const HYDRATE_PARALLELISM = Number(process.env.CAPSULE_SHOP_PARALLELISM || 4);
const STOP = new Set([
  'the', 'and', 'with', 'from', 'soft', 'fine', 'gauge', 'capsule', 'staple',
]);

export interface HydratedCapsulePiece extends StyleCapsulePiece {
  owned: boolean;
  wardrobeItemId: string | null;
  purchaseUrl: string | null;
  retailerId: string | null;
  retailerName: string | null;
  priceZar: number | null;
  productId: string | null;
  shopAvailable: boolean;
  listingTitle: string | null;
}

export interface CapsuleHydrateResult {
  pieces: HydratedCapsulePiece[];
  retailersQueried: string[];
  shopNote: string | null;
}

function tokens(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s&]/g, ' ')
    .split(/\s+/)
    .filter((part) => part.length > 2 && !STOP.has(part));
}

function tokenOverlapScore(left: string, right: string): number {
  const a = tokens(left);
  const b = new Set(tokens(right));
  let score = 0;
  for (const token of a) {
    if (b.has(token)) score += 1;
  }
  return score;
}

function searchQueryFor(piece: StyleCapsulePiece, audienceToken: string | null): string {
  const colour = piece.colour.includes('&') ? piece.colour.split('&')[0].trim() : piece.colour;
  const base = `${colour} ${piece.subcategory || piece.name}`.replace(/\s+/g, ' ').trim();
  return audienceToken ? `${audienceToken} ${base}` : base;
}

function scoreProduct(piece: StyleCapsulePiece, product: SourceProduct): number {
  const haystack = [product.title, product.colour ?? '', product.category ?? '', product.subcategory ?? '', product.brand ?? '']
    .join(' ');
  let score = tokenOverlapScore(piece.name, haystack) * 3;
  score += tokenOverlapScore(piece.subcategory, haystack) * 2;
  score += tokenOverlapScore(piece.colour, haystack) * 2;
  score += tokenOverlapScore(piece.category, haystack);
  if (product.purchaseUrl) score += 2;
  if (product.imageUrls.length > 0) score += 1;
  if (product.priceCents != null) score += 1;
  if (product.availability === 'out_of_stock') score -= 4;
  return score;
}

function pickBestProduct(piece: StyleCapsulePiece, products: SourceProduct[]): SourceProduct | null {
  const buyable = products.filter((product) => Boolean(product.purchaseUrl));
  if (!buyable.length) return null;
  const ranked = [...buyable]
    .map((product) => ({ product, score: scoreProduct(piece, product) }))
    .sort((a, b) => b.score - a.score || (a.product.priceCents ?? Number.MAX_SAFE_INTEGER) - (b.product.priceCents ?? Number.MAX_SAFE_INTEGER));
  const best = ranked[0];
  if (!best || best.score < 2) return null;
  return best.product;
}

/**
 * Resolve each capsule staple to a live listing from the caller's selected retailers only.
 * Pieces without a buyable match are dropped so the checklist never shows unpurchasable stubs.
 */
export async function hydrateCapsuleFromSelectedStores(
  shop: ShopOrchestrator,
  pieces: StyleCapsulePiece[],
  retailers: string[],
  ownedByName: Map<string, string>,
  options: { audienceToken?: string | null } = {},
): Promise<CapsuleHydrateResult> {
  if (!retailers.length) {
    return {
      pieces: [],
      retailersQueried: [],
      shopNote: 'Select your favourite SA retailers in My Profile so every capsule piece can be bought at a store you shop.',
    };
  }

  const audienceToken = options.audienceToken ?? null;
  const hydrated = await mapLimit(pieces, HYDRATE_PARALLELISM, async (piece): Promise<HydratedCapsulePiece | null> => {
    const query = searchQueryFor(piece, audienceToken);
    try {
      const result = await shop.search({
        q: query,
        retailers,
        category: null,
        page: 1,
        pageSize: 12,
      });
      const match = pickBestProduct(piece, result.products);
      if (!match?.purchaseUrl) return null;
      const purchaseUrl = match.purchaseUrl;
      const priceZar = match.priceCents != null ? Math.round(match.priceCents) / 100 : null;
      const imageUrl = match.imageUrls[0] || piece.imageUrl;
      return {
        ...piece,
        brand: match.brand || match.retailerName || piece.brand,
        imageUrl,
        owned: ownedByName.has(piece.name),
        wardrobeItemId: ownedByName.get(piece.name) ?? null,
        purchaseUrl,
        retailerId: match.retailerId,
        retailerName: match.retailerName,
        priceZar,
        productId: `live:${match.retailerId}:${match.externalId}`,
        shopAvailable: true,
        listingTitle: match.title,
      };
    } catch {
      return null;
    }
  });

  const piecesReady = hydrated.flatMap((row) => (row ? [row] : []));
  return {
    pieces: piecesReady,
    retailersQueried: retailers,
    shopNote: piecesReady.length
      ? null
      : 'No live listings matched your capsule at the selected stores yet. Try again shortly, or add another favourite retailer.',
  };
}
