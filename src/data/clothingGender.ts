/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { ClothingGenderId } from '../types';

export const CLOTHING_GENDER_OPTIONS: { id: ClothingGenderId; label: string; hint: string }[] = [
  { id: 'women', label: 'Women', hint: 'Womenswear cuts, dresses, and skirts when you want them' },
  { id: 'men', label: 'Men', hint: 'Menswear cuts, shirts, and tailored separates' },
  { id: 'non-binary', label: 'Non-binary', hint: 'Gender-flexible separates with room for either department' },
  { id: 'prefer-not-to-say', label: 'Prefer not to say', hint: 'Neutral mix-and-match staples' },
];

export const DEFAULT_CLOTHING_GENDER: ClothingGenderId = 'prefer-not-to-say';

export function clothingGenderLabel(id: ClothingGenderId | null | undefined): string {
  const match = CLOTHING_GENDER_OPTIONS.find((option) => option.id === id);
  return match?.label ?? 'Prefer not to say';
}

export function asClothingGender(value: unknown): ClothingGenderId {
  if (typeof value === 'string' && CLOTHING_GENDER_OPTIONS.some((option) => option.id === value)) {
    return value as ClothingGenderId;
  }
  return DEFAULT_CLOTHING_GENDER;
}
