import type { Sql } from '../db.js';
import {
  AVATAR_HAIRSTYLE_PRESETS,
  normalizeHairLengthBand,
  type HairLengthBand,
} from './avatarHairstyles.js';

export type HairTraits = {
  colour: string;
  length: HairLengthBand;
  lengthLabel: string;
  texture: string;
};

export type HairstylePreviewItem = {
  label: string;
  mediaId: string;
};

export type HairstylePreviewCache = {
  sourcePortraitMediaId: string;
  sourceFrontMediaId: string | null;
  hair: HairTraits;
  previews: HairstylePreviewItem[];
  updatedAt: string;
};

const PRESET_SET = new Set<string>(AVATAR_HAIRSTYLE_PRESETS);

function cleanText(value: unknown, fallback: string, max = 48): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.replace(/\s+/g, ' ').trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, max);
}

export function normalizeHairTraits(value: unknown): HairTraits {
  const record = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const lengthLabel = cleanText(record.lengthLabel ?? record.length, 'medium length');
  const length = normalizeHairLengthBand(record.length ?? lengthLabel);
  return {
    colour: cleanText(record.colour ?? record.color, 'natural hair colour'),
    length,
    lengthLabel,
    texture: cleanText(record.texture, 'natural texture'),
  };
}

export function parseHairstylePreviewCache(value: unknown): HairstylePreviewCache | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  const sourcePortraitMediaId = typeof record.sourcePortraitMediaId === 'string' ? record.sourcePortraitMediaId.trim() : '';
  if (!sourcePortraitMediaId) return null;
  const sourceFrontMediaId = typeof record.sourceFrontMediaId === 'string' && record.sourceFrontMediaId.trim()
    ? record.sourceFrontMediaId.trim()
    : null;
  const previewsRaw = Array.isArray(record.previews) ? record.previews : [];
  const previews: HairstylePreviewItem[] = [];
  const seen = new Set<string>();
  for (const item of previewsRaw) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const label = typeof row.label === 'string' ? row.label.trim() : '';
    const mediaId = typeof row.mediaId === 'string' ? row.mediaId.trim() : '';
    if (!PRESET_SET.has(label) || !mediaId || seen.has(label)) continue;
    seen.add(label);
    previews.push({ label, mediaId });
  }
  if (!previews.length) return null;
  return {
    sourcePortraitMediaId,
    sourceFrontMediaId,
    hair: normalizeHairTraits(record.hair),
    previews,
    updatedAt: typeof record.updatedAt === 'string' ? record.updatedAt : new Date(0).toISOString(),
  };
}

export function readHairstylePreviewCache(db: Sql, userId: string): HairstylePreviewCache | null {
  try {
    const row = db.prepare(
      `SELECT style_avatar_hairstyle_previews_json AS json FROM customer_profiles WHERE user_id = ?`,
    ).get(userId) as { json: string | null } | undefined;
    if (!row?.json) return null;
    return parseHairstylePreviewCache(JSON.parse(row.json));
  } catch {
    return null;
  }
}

export function saveHairstylePreviewCache(
  db: Sql,
  userId: string,
  cache: HairstylePreviewCache,
  now: number,
): HairstylePreviewCache {
  db.prepare(
    `UPDATE customer_profiles SET style_avatar_hairstyle_previews_json = ?, updated_at = ? WHERE user_id = ?`,
  ).run(JSON.stringify(cache), new Date(now).toISOString(), userId);
  return cache;
}

export function clearHairstylePreviewCache(db: Sql, userId: string, now: number): void {
  db.prepare(
    `UPDATE customer_profiles SET style_avatar_hairstyle_previews_json = NULL, updated_at = ? WHERE user_id = ?`,
  ).run(new Date(now).toISOString(), userId);
}
