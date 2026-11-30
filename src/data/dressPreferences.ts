/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { DressPreference } from '../types';

export const DEFAULT_DRESS_PREFERENCE: DressPreference = 'no-preference';

export const DRESS_PREFERENCE_OPTIONS: {
  id: DressPreference;
  label: string;
  hint: string;
}[] = [
  {
    id: 'avoid-dresses-skirts',
    label: 'No dresses or skirts',
    hint: 'Prefer trousers, jeans, and separates — skip dresses and skirts',
  },
  {
    id: 'skirts-ok-no-dresses',
    label: 'Skirts OK, not dresses',
    hint: 'Happy in skirts; prefer not to wear dresses or one-pieces',
  },
  {
    id: 'sometimes',
    label: 'Sometimes',
    hint: 'Open for special occasions, not everyday',
  },
  {
    id: 'happy-with-dresses',
    label: 'Happy in dresses',
    hint: 'Dresses and skirts are welcome in suggestions',
  },
  {
    id: 'no-preference',
    label: 'No preference',
    hint: 'Open to dresses, skirts, and separates',
  },
];

export function dressPreferenceLabel(id: DressPreference | undefined): string {
  return DRESS_PREFERENCE_OPTIONS.find((option) => option.id === id)?.label
    || DRESS_PREFERENCE_OPTIONS.find((option) => option.id === 'no-preference')!.label;
}
