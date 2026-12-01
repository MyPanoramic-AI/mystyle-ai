import type { Sql } from '../db.js';
import { AVATAR_MAKEUP_PRESETS } from './avatarMakeups.js';

export type MakeupPreviewItem = {
  label: string;
  mediaId: string;
};

export type MakeupPreviewCache = {
  sourcePortraitMediaId: string;
  sourceFrontMediaId: string | null;
  previews: MakeupPreviewItem[];
  updatedAt: string;
};

const PRESET_SET = new Set<string>(AVATAR_MAKEUP_PRESETS);

export function parseMakeupPreviewCache(value: unknown): MakeupPreviewCache | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  const sourcePortraitMediaId = typeof record.sourcePortraitMediaId === 'string' ? record.sourcePortraitMediaId.trim() : '';
  if (!sourcePortraitMediaId) return null;
  const sourceFrontMediaId = typeof record.sourceFrontMediaId === 'string' && record.sourceFrontMediaId.trim()
    ? record.sourceFrontMediaId.trim()
    : null;
  const previewsRaw = Array.isArray(record.previews) ? record.previews : [];
  const previews: MakeupPreviewItem[] = [];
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
    previews,
    updatedAt: typeof record.updatedAt === 'string' ? record.updatedAt : new Date(0).toISOString(),
  };
}

export function readMakeupPreviewCache(db: Sql, userId: string): MakeupPreviewCache | null {
  try {
    const row = db.prepare(
      `SELECT style_avatar_makeup_previews_json AS json FROM customer_profiles WHERE user_id = ?`,
    ).get(userId) as { json: string | null } | undefined;
    if (!row?.json) return null;
    return parseMakeupPreviewCache(JSON.parse(row.json));
  } catch {
    return null;
  }
}

export function saveMakeupPreviewCache(
  db: Sql,
  userId: string,
  cache: MakeupPreviewCache,
  now: number,
): MakeupPreviewCache {
  db.prepare(
    `UPDATE customer_profiles SET style_avatar_makeup_previews_json = ?, updated_at = ? WHERE user_id = ?`,
  ).run(JSON.stringify(cache), new Date(now).toISOString(), userId);
  return cache;
}

export function clearMakeupPreviewCache(db: Sql, userId: string, now: number): void {
  db.prepare(
    `UPDATE customer_profiles SET style_avatar_makeup_previews_json = NULL, updated_at = ? WHERE user_id = ?`,
  ).run(new Date(now).toISOString(), userId);
}
