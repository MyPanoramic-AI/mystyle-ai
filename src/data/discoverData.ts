/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Discover no longer ships demonstration outfits.
 * Saved looks and stylist/wardrobe-driven flows supply real pieces instead.
 */

import { FashionLook, FashionCollection, FashionCategoryType } from '../types/discover';

export const STYLE_CATEGORIES: FashionCategoryType[] = [
  'All Styles',
  'Elegant',
  'Casual',
  'Professional',
  'Minimalist',
  'Trendy',
  'Romantic',
  'Sporty',
  'Evening Wear',
];

/** Demo fashion collections removed — Discover shows real saved looks only. */
export const FASHION_COLLECTIONS: FashionCollection[] = [];

/** Demo fashion looks removed — no sample model outfits in the product UI. */
export const FASHION_LOOKS: FashionLook[] = [];

export function getLooksByCollection(collectionId: string): FashionLook[] {
  return FASHION_LOOKS.filter((look) => look.collectionIds.includes(collectionId));
}

export function getCuratedLooksForProfile(_userStyles?: string[]): FashionLook[] {
  return [];
}

export function searchFashionLooks(query: string, categoryFilter: FashionCategoryType): FashionLook[] {
  let list = FASHION_LOOKS;

  if (categoryFilter !== 'All Styles') {
    list = list.filter((look) => look.category === categoryFilter);
  }

  const q = query.trim().toLowerCase();
  if (!q) return list;

  return list.filter((look) => {
    const inTitle = look.title.toLowerCase().includes(q);
    const inCategory = look.category.toLowerCase().includes(q);
    const inOccasions = look.occasions.some((occ) => occ.toLowerCase().includes(q));
    const inPieces = look.pieces.some((p) => p.name.toLowerCase().includes(q));
    const inDesc = look.shortDescription.toLowerCase().includes(q);
    const inSeasons = look.seasons.some((s) => s.toLowerCase().includes(q));
    return inTitle || inCategory || inOccasions || inPieces || inDesc || inSeasons;
  });
}
