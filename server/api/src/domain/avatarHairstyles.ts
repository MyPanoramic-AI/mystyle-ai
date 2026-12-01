import { ApiError } from '../errors.js';
import type { Sql } from '../db.js';

/** Curated hairstyles customers can save with their styling avatar (pick exactly 4). */
export const AVATAR_HAIRSTYLE_PRESETS = [
  'Soft polished waves',
  'Loose beach curls',
  'Sleek low bun',
  'High polished ponytail',
  'Neat natural texture',
  'Soft blowout',
  'Romantic half-up waves',
  'Straight centre-part silk',
  'Textured bob finish',
  'Soft glam side sweep',
  'Braided crown detail',
  'Messy chic updo',
] as const;

export type AvatarHairstylePreset = (typeof AVATAR_HAIRSTYLE_PRESETS)[number];

const PRESET_SET = new Set<string>(AVATAR_HAIRSTYLE_PRESETS);

export function parseAvatarHairstyles(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const label = item.trim();
    if (!PRESET_SET.has(label) || seen.has(label)) continue;
    seen.add(label);
    unique.push(label);
    if (unique.length >= 4) break;
  }
  return unique;
}

export function assertExactlyFourHairstyles(value: unknown): string[] {
  const chosen = parseAvatarHairstyles(value);
  if (chosen.length !== 4) {
    throw new ApiError(
      'avatar_hairstyles_required',
      'Choose exactly 4 hairstyles for your styling avatar.',
      400,
    );
  }
  return chosen;
}

export function readAvatarHairstyles(db: Sql, userId: string): string[] {
  try {
    const row = db.prepare(
      `SELECT style_avatar_hairstyles_json AS hairstylesJson FROM customer_profiles WHERE user_id = ?`,
    ).get(userId) as { hairstylesJson: string | null } | undefined;
    if (!row?.hairstylesJson) return [];
    return parseAvatarHairstyles(JSON.parse(row.hairstylesJson));
  } catch {
    return [];
  }
}

export function saveAvatarHairstyles(db: Sql, userId: string, hairstyles: string[], now: number): string[] {
  const chosen = assertExactlyFourHairstyles(hairstyles);
  db.prepare(
    `UPDATE customer_profiles SET style_avatar_hairstyles_json = ?, updated_at = ? WHERE user_id = ?`,
  ).run(JSON.stringify(chosen), new Date(now).toISOString(), userId);
  return chosen;
}
