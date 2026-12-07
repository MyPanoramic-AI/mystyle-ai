import { ApiError } from '../errors.js';
import type { Sql } from '../db.js';

export type HairLengthBand = 'short' | 'medium' | 'long';

/** Curated hairstyles customers can save with their virtual likeness (pick exactly 4). */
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

export const AVATAR_HAIRSTYLE_LENGTHS: Record<AvatarHairstylePreset, HairLengthBand[]> = {
  'Soft polished waves': ['medium', 'long'],
  'Loose beach curls': ['medium', 'long'],
  'Sleek low bun': ['medium', 'long'],
  'High polished ponytail': ['medium', 'long'],
  'Neat natural texture': ['short', 'medium', 'long'],
  'Soft blowout': ['medium', 'long'],
  'Romantic half-up waves': ['medium', 'long'],
  'Straight centre-part silk': ['medium', 'long'],
  'Textured bob finish': ['short', 'medium'],
  'Soft glam side sweep': ['short', 'medium', 'long'],
  'Braided crown detail': ['medium', 'long'],
  'Messy chic updo': ['medium', 'long'],
};

export const AVATAR_HAIRSTYLE_PICK_COUNT = 4;
export const AVATAR_HAIRSTYLE_PREVIEW_COUNT = 8;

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
    if (unique.length >= AVATAR_HAIRSTYLE_PICK_COUNT) break;
  }
  return unique;
}

export function assertExactlyFourHairstyles(value: unknown): string[] {
  const chosen = parseAvatarHairstyles(value);
  if (chosen.length !== AVATAR_HAIRSTYLE_PICK_COUNT) {
    throw new ApiError(
      'avatar_hairstyles_required',
      `Choose exactly ${AVATAR_HAIRSTYLE_PICK_COUNT} hairstyles for your virtual likeness.`,
      400,
    );
  }
  return chosen;
}

export function normalizeHairLengthBand(value: unknown): HairLengthBand {
  const raw = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (raw.includes('short') || raw.includes('bob') || raw.includes('pixie') || raw.includes('crop')) return 'short';
  if (raw.includes('long') || raw.includes('waist') || raw.includes('mid-back') || raw.includes('mid back')) return 'long';
  return 'medium';
}

/** Prefer styles that suit the observed length; fill remaining slots from the full catalogue. */
export function selectHairstylesForLength(length: HairLengthBand, limit = AVATAR_HAIRSTYLE_PREVIEW_COUNT): string[] {
  const preferred: string[] = [];
  const rest: string[] = [];
  for (const label of AVATAR_HAIRSTYLE_PRESETS) {
    if (AVATAR_HAIRSTYLE_LENGTHS[label].includes(length)) preferred.push(label);
    else rest.push(label);
  }
  return [...preferred, ...rest].slice(0, Math.max(1, limit));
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
