import { ApiError } from '../errors.js';
import type { Sql } from '../db.js';

/** Curated makeup looks customers can save with their virtual likeness (pick exactly 4). */
export const AVATAR_MAKEUP_PRESETS = [
  'Soft everyday natural',
  'Fresh dewy glow',
  'Soft romantic blush',
  'Clean polished office',
  'Soft glam evening',
  'Bronze sun-kissed',
  'Classic red lip',
  'Smoky evening eye',
  'Nude rose minimal',
  'Warm peach flush',
  'Cool berry tint',
  'Soft shimmer highlight',
] as const;

export type AvatarMakeupPreset = (typeof AVATAR_MAKEUP_PRESETS)[number];

export const AVATAR_MAKEUP_PICK_COUNT = 4;

/** How many face-matched makeup previews to generate for the picker. */
export const AVATAR_MAKEUP_PREVIEW_COUNT = 8;

export function selectMakeupsForPreview(limit = AVATAR_MAKEUP_PREVIEW_COUNT): string[] {
  return AVATAR_MAKEUP_PRESETS.slice(0, Math.max(1, limit)).map((label) => label);
}

const PRESET_SET = new Set<string>(AVATAR_MAKEUP_PRESETS);

export function parseAvatarMakeups(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const label = item.trim();
    if (!PRESET_SET.has(label) || seen.has(label)) continue;
    seen.add(label);
    unique.push(label);
    if (unique.length >= AVATAR_MAKEUP_PICK_COUNT) break;
  }
  return unique;
}

export function assertExactlyFourMakeups(value: unknown): string[] {
  const chosen = parseAvatarMakeups(value);
  if (chosen.length !== AVATAR_MAKEUP_PICK_COUNT) {
    throw new ApiError(
      'avatar_makeups_required',
      `Choose exactly ${AVATAR_MAKEUP_PICK_COUNT} makeup looks for your virtual likeness.`,
      400,
    );
  }
  return chosen;
}

export function readAvatarMakeups(db: Sql, userId: string): string[] {
  try {
    const row = db.prepare(
      `SELECT style_avatar_makeups_json AS makeupsJson FROM customer_profiles WHERE user_id = ?`,
    ).get(userId) as { makeupsJson: string | null } | undefined;
    if (!row?.makeupsJson) return [];
    return parseAvatarMakeups(JSON.parse(row.makeupsJson));
  } catch {
    return [];
  }
}

export function saveAvatarMakeups(db: Sql, userId: string, makeups: string[], now: number): string[] {
  const chosen = assertExactlyFourMakeups(makeups);
  db.prepare(
    `UPDATE customer_profiles SET style_avatar_makeups_json = ?, updated_at = ? WHERE user_id = ?`,
  ).run(JSON.stringify(chosen), new Date(now).toISOString(), userId);
  return chosen;
}
