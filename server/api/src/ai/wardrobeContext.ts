/**
 * Wardrobe = clothes the customer already owns / bought.
 * Capsule = the basics checklist they are supposed to build toward (not automatic ownership).
 */

import type { Sql } from '../db.js';
import { listWardrobe } from '../domain/collections.js';
import { everydayCapsule, resolveEffectiveClothingGender, type ClothingGenderId } from '../domain/wardrobeBasics.js';
import { getProfile } from '../domain/profiles.js';
import type { SilhouetteId } from '../domain/silhouette.js';

function pieceLabel(item: {
  name?: unknown;
  colour?: unknown;
  category?: unknown;
}): string | null {
  const name = typeof item.name === 'string' ? item.name.trim() : '';
  if (!name) return null;
  const colour = typeof item.colour === 'string' ? item.colour.trim() : '';
  const category = typeof item.category === 'string' ? item.category.trim() : '';
  return [colour, name, category ? `(${category})` : '']
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function wardrobeLabelsFor(db: Sql, userId: string): {
  wardrobePieces: string[];
  capsulePieces: string[];
} {
  try {
    const items = listWardrobe(db, userId);
    const wardrobePieces: string[] = [];
    const ownedNames = new Set<string>();

    for (const item of items) {
      const name = typeof item.name === 'string' ? item.name.trim() : '';
      if (name) ownedNames.add(name);
      const label = pieceLabel(item);
      if (!label) continue;
      // Everything saved in Wardrobe counts as owned (including starter pieces).
      // Capsule checklist below is separate: basics the customer is supposed to build toward.
      wardrobePieces.push(label);
    }

    let capsuleOptions: Parameters<typeof everydayCapsule>[0] = {};
    try {
      const profile = getProfile(db, userId) as {
        sizes?: Record<string, unknown>;
        clothingGender?: unknown;
        bodyShape?: unknown;
        dressPreference?: unknown;
        preferredShoeStyles?: unknown;
      };
      const raw = profile.sizes && typeof profile.sizes === 'object' ? profile.sizes : {};
      const dressPreference = typeof profile.dressPreference === 'string' ? profile.dressPreference : null;
      const preferredShoeStyles = Array.isArray(profile.preferredShoeStyles)
        ? profile.preferredShoeStyles.filter((item): item is string => typeof item === 'string')
        : [];
      capsuleOptions = {
        sizes: {
          tops: typeof raw.tops === 'string' ? raw.tops : null,
          bottoms: typeof raw.bottoms === 'string' ? raw.bottoms : null,
          dress: typeof raw.dress === 'string' ? raw.dress : null,
          shoe: typeof raw.shoe === 'string' ? raw.shoe : null,
        },
        clothingGender: resolveEffectiveClothingGender({
          clothingGender: typeof profile.clothingGender === 'string'
            ? profile.clothingGender as ClothingGenderId
            : null,
          dressPreference,
          preferredShoeStyles,
        }),
        bodyShape: typeof profile.bodyShape === 'string'
          ? profile.bodyShape as SilhouetteId
          : null,
        dressPreference,
      };
    } catch {
      capsuleOptions = {};
    }

    const capsulePieces = everydayCapsule(capsuleOptions).slice(0, 12).map((piece) => {
      const base = [piece.colour, piece.name, piece.category ? `(${piece.category})` : '']
        .filter(Boolean)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      const owned = ownedNames.has(piece.name);
      return owned ? `${base} — already in wardrobe` : `${base} — capsule basic to get`;
    });

    return {
      wardrobePieces: wardrobePieces.slice(0, 16),
      capsulePieces,
    };
  } catch {
    return { wardrobePieces: [], capsulePieces: [] };
  }
}
