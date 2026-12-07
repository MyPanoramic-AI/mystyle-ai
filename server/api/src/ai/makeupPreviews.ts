/**
 * Face-matched makeup preview grid for the virtual likeness picker.
 */

import { randomUUID } from 'node:crypto';
import type { Sql } from '../db.js';
import {
  AVATAR_MAKEUP_PREVIEW_COUNT,
  selectMakeupsForPreview,
} from '../domain/avatarMakeups.js';
import {
  clearMakeupPreviewCache,
  readMakeupPreviewCache,
  saveMakeupPreviewCache,
  type MakeupPreviewCache,
  type MakeupPreviewItem,
} from '../domain/makeupPreviews.js';
import { readProfilePhotoSlots } from '../domain/profilePhotos.js';
import { requireExternalPhotoConsentForVision } from '../domain/silhouette.js';
import { ApiError, logEvent } from '../errors.js';
import { assertPurpose, deleteOwnedMedia, readOwnedMedia, saveMedia } from '../media/store.js';
import type { AiConfig } from './aiConfig.js';
import { generateLookImage } from './lookImage.js';
import type { ProviderImagePart } from './mockProvider.js';
import { canBakeStyleAvatar } from './styleAvatar.js';

function stamp(now: number): string {
  return new Date(now).toISOString();
}

function spent(db: Sql, userId?: string): number {
  const row = userId
    ? db.prepare(
      `SELECT COALESCE(SUM(cost_usd), 0) AS spent FROM ai_usage
       WHERE user_id = ? AND request_status = 'succeeded'
         AND operation_type != 'stylist_voice_session'`,
    ).get(userId) as { spent: number }
    : db.prepare(
      `SELECT COALESCE(SUM(cost_usd), 0) AS spent FROM ai_usage
       WHERE request_status = 'succeeded'
         AND operation_type != 'stylist_voice_session'`,
    ).get() as { spent: number };
  return Number(row?.spent ?? 0);
}

function recordUsage(
  db: Sql,
  userId: string,
  operation: string,
  draft: {
    status: string;
    provider: string;
    model: string | null;
    usage: { inputTokens: number | null; outputTokens: number | null; thoughtTokens: number | null };
    costUsd: number | null;
    costStatus: string;
    durationMs?: number | null;
  },
  now: number,
): void {
  db.prepare(
    `INSERT INTO ai_usage (id, user_id, conversation_id, operation_type, provider, model, input_tokens, output_tokens, cost_usd, cost_status, request_status, created_at, duration_ms)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    randomUUID(),
    userId,
    null,
    operation,
    draft.provider,
    draft.model,
    draft.usage.inputTokens,
    draft.usage.outputTokens,
    draft.costUsd,
    draft.costStatus,
    draft.status,
    stamp(now),
    draft.durationMs ?? null,
  );
}

export function buildMakeupPreviewPrompt(label: string): string {
  return [
    'Create one photorealistic head-and-shoulders portrait of the SAME adult customer in the reference photograph(s).',
    'IDENTITY LOCK: preserve their exact face, bone structure, age, ethnicity, skin tone, eyes, brows, freckles/marks, and every distinguishing feature. Do not invent a model or different person.',
    'Keep their exact hair colour, length, texture, and style from the references — do not restyle the hair.',
    `MAKEUP ONLY: apply “${label}” on their real face. Do not reshape the face, change age, or invent a different person.`,
    'Never escalate with heavy contour, false lashes, or filters that change facial structure.',
    'Soft even studio lighting, plain light-grey backdrop, sharp face focus, shoulders visible, no text, no logos, no jewellery clutter.',
  ].join(' ');
}

async function mapPool<T, R>(items: T[], concurrency: number, worker: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await worker(items[index]!, index);
    }
  });
  await Promise.all(runners);
  return results;
}

export function getMakeupPreviews(db: Sql, userId: string): MakeupPreviewCache | null {
  const cache = readMakeupPreviewCache(db, userId);
  if (!cache) return null;
  const slots = readProfilePhotoSlots(db, userId);
  if (!slots.portraitMediaId || cache.sourcePortraitMediaId !== slots.portraitMediaId) {
    return null;
  }
  if (slots.fullBodyFrontMediaId && cache.sourceFrontMediaId && cache.sourceFrontMediaId !== slots.fullBodyFrontMediaId) {
    return null;
  }
  return cache;
}

export async function generateMakeupPreviews(options: {
  db: Sql;
  userId: string;
  config: AiConfig;
  mediaDir: string;
  mediaMaxBytes: number;
  retentionMs: number;
  fetchImpl?: typeof fetch;
  now: () => number;
  force?: boolean;
}): Promise<MakeupPreviewCache> {
  const { db, userId, config, mediaDir, mediaMaxBytes, retentionMs } = options;
  const now = options.now();
  const fetchImpl = options.fetchImpl ?? fetch;

  if (!config.lookImageAllowLive || config.provider !== 'openai' || !config.apiKey) {
    throw new ApiError('look_image_disabled', 'Makeup previews are not enabled on this server.', 503);
  }

  const slots = readProfilePhotoSlots(db, userId);
  if (!canBakeStyleAvatar(slots) || !slots.portraitMediaId) {
    throw new ApiError(
      'style_avatar_photos_required',
      'Upload a portrait and a full-body front photograph before previewing makeup.',
      400,
    );
  }

  requireExternalPhotoConsentForVision(db, userId);

  const existing = getMakeupPreviews(db, userId);
  if (existing && !options.force && existing.previews.length >= 4) {
    return existing;
  }

  const styleLabels = selectMakeupsForPreview(AVATAR_MAKEUP_PREVIEW_COUNT);
  const lookCost = config.lookImageUsd * styleLabels.length;
  if (spent(db) + lookCost > config.maxBudgetUsd) {
    throw new ApiError('ai_budget_exhausted', 'The stylist image budget has been reached.', 429);
  }
  if (spent(db, userId) + lookCost > config.maxUserBudgetUsd) {
    throw new ApiError('ai_budget_exhausted', 'Your stylist image budget has been reached.', 429);
  }

  const referenceIds = [slots.portraitMediaId, slots.fullBodyFrontMediaId].filter((id): id is string => Boolean(id));
  const references: ProviderImagePart[] = [];
  for (const id of referenceIds.slice(0, 2)) {
    const owned = readOwnedMedia(db, mediaDir, userId, id);
    references.push({ mimeType: owned.contentType, base64: owned.bytes.toString('base64') });
  }

  if (existing?.previews.length) {
    for (const item of existing.previews) {
      try {
        deleteOwnedMedia(db, mediaDir, userId, item.mediaId, now);
      } catch {
        // Best-effort cleanup.
      }
    }
    clearMakeupPreviewCache(db, userId, now);
  }

  const generated = await mapPool(styleLabels, 2, async (label) => {
    const started = Date.now();
    try {
      const image = await generateLookImage({
        config,
        prompt: buildMakeupPreviewPrompt(label),
        referenceImages: references,
        fetchImpl,
        allowTextFallback: false,
      });
      assertPurpose('makeup_preview');
      const saved = saveMedia({
        db,
        mediaDir,
        userId,
        bytes: image.bytes,
        purpose: 'makeup_preview',
        now,
        maxBytes: mediaMaxBytes,
        retentionMs,
      });
      recordUsage(db, userId, 'makeup_preview', {
        status: 'succeeded',
        provider: 'openai',
        model: image.model,
        usage: {
          inputTokens: image.usage.inputTokens,
          outputTokens: image.usage.outputTokens,
          thoughtTokens: null,
        },
        costUsd: config.lookImageUsd,
        costStatus: 'estimate',
        durationMs: image.durationMs ?? (Date.now() - started),
      }, now);
      return { label, mediaId: saved.id } satisfies MakeupPreviewItem;
    } catch (error) {
      const code = error instanceof ApiError
        ? error.code
        : error instanceof Error && 'code' in error
          ? String((error as { code?: string }).code)
          : 'makeup_preview_failed';
      logEvent('makeup_preview_failed', { code, label }, 'warn');
      recordUsage(db, userId, 'makeup_preview', {
        status: 'failed',
        provider: 'openai',
        model: config.lookImageModel,
        usage: { inputTokens: null, outputTokens: null, thoughtTokens: null },
        costUsd: null,
        costStatus: 'unpriced',
        durationMs: Date.now() - started,
      }, now);
      return null;
    }
  });

  const previews = generated.filter((item): item is MakeupPreviewItem => Boolean(item));
  if (previews.length < 4) {
    throw new ApiError(
      'makeup_preview_failed',
      'Could not create enough face-matched makeup previews. Try again shortly.',
      502,
    );
  }

  const cache: MakeupPreviewCache = {
    sourcePortraitMediaId: slots.portraitMediaId,
    sourceFrontMediaId: slots.fullBodyFrontMediaId,
    previews,
    updatedAt: stamp(now),
  };
  return saveMakeupPreviewCache(db, userId, cache, now);
}
