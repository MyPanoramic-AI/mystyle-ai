/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Wardrobe starts empty for guests: only photos and pieces the user adds appear.
 * Legacy ids below belonged to earlier pre-filled starter data and are purged from
 * browsers that still hold them.
 */

import {
  WardrobeItem,
  WardrobeOutfit,
  PlannedEvent,
  WardrobeGap,
  CapsuleCollection,
} from '../types/wardrobe';

export const STARTER_WARDROBE_ITEMS: WardrobeItem[] = [];
export const STARTER_WARDROBE_OUTFITS: WardrobeOutfit[] = [];
export const STARTER_PLANNED_EVENTS: PlannedEvent[] = [];
export const STARTER_WARDROBE_GAPS: WardrobeGap[] = [];
export const STARTER_CAPSULES: CapsuleCollection[] = [];

export const LEGACY_SEEDED_ITEM_IDS: ReadonlySet<string> = new Set([
  'w-top-1', 'w-top-2', 'w-top-3', 'w-top-4',
  'w-bot-1', 'w-bot-2', 'w-bot-3', 'w-bot-4',
  'w-dress-1', 'w-dress-2',
  'w-out-1', 'w-out-2', 'w-out-3',
  'w-shoe-1', 'w-shoe-2', 'w-shoe-3',
  'w-bag-1', 'w-bag-2',
  'w-acc-1',
]);

export const LEGACY_SEEDED_OUTFIT_IDS: ReadonlySet<string> = new Set([
  'outfit-keynote', 'outfit-campsbay', 'outfit-vineyard', 'outfit-weekend-market',
]);

export const LEGACY_SEEDED_EVENT_IDS: ReadonlySet<string> = new Set([
  'event-1', 'event-2', 'event-3',
]);
