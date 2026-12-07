/**
 * Face-matched hairstyle preview grid for the virtual likeness picker.
 * Reads hair colour / length / texture from profile photographs, then renders
 * portrait previews that keep the customer's exact face and hair traits.
 */

import { randomUUID } from 'node:crypto';
import type { Sql } from '../db.js';
import {
  AVATAR_HAIRSTYLE_PREVIEW_COUNT,
  selectHairstylesForLength,
} from '../domain/avatarHairstyles.js';
import {
  clearHairstylePreviewCache,
  normalizeHairTraits,
  readHairstylePreviewCache,
  saveHairstylePreviewCache,
  type HairTraits,
  type HairstylePreviewCache,
  type HairstylePreviewItem,
} from '../domain/hairstylePreviews.js';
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

export function buildHairstylePreviewPrompt(label: string, hair: HairTraits): string {
  return [
    'Create one photorealistic head-and-shoulders portrait of the SAME adult customer in the reference photograph(s).',
    'IDENTITY LOCK: preserve their exact face, bone structure, age, ethnicity, skin tone, eyes, brows, freckles/marks, and every distinguishing feature. Do not invent a model or different person.',
    `HAIR TRAITS FROM THEIR PHOTOS (mandatory): colour “${hair.colour}”, length “${hair.lengthLabel}” (${hair.length}), texture “${hair.texture}”.`,
    'Keep that exact hair colour and that approximate length — no dye change, no extensions that add length, no dramatic cut that removes most of their length.',
    `Restyle only into “${label}”, adapted to their real length and texture so it looks natural on them.`,
    'LIGHT MAKEUP FOR WOMEN: if feminine-presenting, keep only light natural everyday makeup. If masculine-presenting: clean groomed skin, no makeup look.',
    'Soft even studio lighting, plain light-grey backdrop, sharp face focus, shoulders visible, no text, no logos, no jewellery clutter.',
  ].join(' ');
}

async function analyzeHairTraits(options: {
  config: AiConfig;
  references: ProviderImagePart[];
  fetchImpl: typeof fetch;
}): Promise<HairTraits> {
  const { config, references, fetchImpl } = options;
  const fallback = normalizeHairTraits({
    colour: 'natural hair colour matching the photograph',
    length: 'medium',
    lengthLabel: 'medium length',
    texture: 'natural texture',
  });
  if (!config.apiKey || config.provider !== 'openai' || !config.model) return fallback;

  const content: Record<string, unknown>[] = [
    {
      type: 'input_text',
      text: [
        'Inspect the customer photograph(s) and report their CURRENT hair only.',
        'Return JSON with keys colour, length (short|medium|long), lengthLabel, texture.',
        'colour: concise real colour (e.g. dark brown, black, auburn, blonde, grey).',
        'length: short / medium / long based on what you see.',
        'lengthLabel: short plain phrase (e.g. chin-length bob, shoulder length, mid-back).',
        'texture: straight / wavy / curly / coily / relaxed / etc.',
        'Do not invent a different person. If unsure, choose the closest honest guess.',
      ].join(' '),
    },
  ];
  for (const image of references.slice(0, 2)) {
    content.push({
      type: 'input_image',
      detail: 'auto',
      image_url: `data:${image.mimeType};base64,${image.base64}`,
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.min(config.timeoutMs, 25_000));
  try {
    const response = await fetchImpl('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${config.apiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: config.model,
        store: false,
        max_output_tokens: 200,
        reasoning: { effort: 'minimal' },
        instructions: 'You extract hair traits for a fashion styling app. Respond with JSON only.',
        input: [{ role: 'user', content }],
        text: {
          format: {
            type: 'json_schema',
            name: 'hair_traits',
            strict: true,
            schema: {
              type: 'object',
              additionalProperties: false,
              properties: {
                colour: { type: 'string' },
                length: { type: 'string', enum: ['short', 'medium', 'long'] },
                lengthLabel: { type: 'string' },
                texture: { type: 'string' },
              },
              required: ['colour', 'length', 'lengthLabel', 'texture'],
            },
          },
        },
      }),
      signal: controller.signal,
    });
    if (!response.ok) return fallback;
    const payload = await response.json() as {
      output_text?: string;
      output?: { content?: { type?: string; text?: string }[] }[];
    };
    let text = typeof payload.output_text === 'string' ? payload.output_text : '';
    if (!text) {
      for (const item of payload.output ?? []) {
        for (const part of item.content ?? []) {
          if (part.type === 'output_text' && part.text?.trim()) {
            text = part.text;
            break;
          }
        }
        if (text) break;
      }
    }
    if (!text.trim()) return fallback;
    return normalizeHairTraits(JSON.parse(text));
  } catch {
    return fallback;
  } finally {
    clearTimeout(timer);
  }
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

export function getHairstylePreviews(db: Sql, userId: string): HairstylePreviewCache | null {
  const cache = readHairstylePreviewCache(db, userId);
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

export async function generateHairstylePreviews(options: {
  db: Sql;
  userId: string;
  config: AiConfig;
  mediaDir: string;
  mediaMaxBytes: number;
  retentionMs: number;
  fetchImpl?: typeof fetch;
  now: () => number;
  force?: boolean;
}): Promise<HairstylePreviewCache> {
  const { db, userId, config, mediaDir, mediaMaxBytes, retentionMs } = options;
  const now = options.now();
  const fetchImpl = options.fetchImpl ?? fetch;

  if (!config.lookImageAllowLive || config.provider !== 'openai' || !config.apiKey) {
    throw new ApiError('look_image_disabled', 'Hairstyle previews are not enabled on this server.', 503);
  }

  const slots = readProfilePhotoSlots(db, userId);
  if (!canBakeStyleAvatar(slots) || !slots.portraitMediaId) {
    throw new ApiError(
      'style_avatar_photos_required',
      'Upload a portrait and a full-body front photograph before previewing hairstyles.',
      400,
    );
  }

  requireExternalPhotoConsentForVision(db, userId);

  const existing = getHairstylePreviews(db, userId);
  if (existing && !options.force && existing.previews.length >= 4) {
    return existing;
  }

  const referenceIds = [slots.portraitMediaId, slots.fullBodyFrontMediaId].filter((id): id is string => Boolean(id));
  const references: ProviderImagePart[] = [];
  for (const id of referenceIds.slice(0, 2)) {
    const owned = readOwnedMedia(db, mediaDir, userId, id);
    references.push({ mimeType: owned.contentType, base64: owned.bytes.toString('base64') });
  }

  const hair = await analyzeHairTraits({ config, references, fetchImpl });
  const styleLabels = selectHairstylesForLength(hair.length, AVATAR_HAIRSTYLE_PREVIEW_COUNT);

  // Charge lookImageUsd per preview image.
  const lookCost = config.lookImageUsd * styleLabels.length;
  if (spent(db) + lookCost > config.maxBudgetUsd) {
    throw new ApiError('ai_budget_exhausted', 'The stylist image budget has been reached.', 429);
  }
  if (spent(db, userId) + lookCost > config.maxUserBudgetUsd) {
    throw new ApiError('ai_budget_exhausted', 'Your stylist image budget has been reached.', 429);
  }

  // Drop previous preview media when regenerating.
  if (existing?.previews.length) {
    for (const item of existing.previews) {
      try {
        deleteOwnedMedia(db, mediaDir, userId, item.mediaId, now);
      } catch {
        // Best-effort cleanup.
      }
    }
    clearHairstylePreviewCache(db, userId, now);
  }

  const generated = await mapPool(styleLabels, 2, async (label) => {
    const started = Date.now();
    try {
      const image = await generateLookImage({
        config,
        prompt: buildHairstylePreviewPrompt(label, hair),
        referenceImages: references,
        fetchImpl,
        allowTextFallback: false,
      });
      assertPurpose('hairstyle_preview');
      const saved = saveMedia({
        db,
        mediaDir,
        userId,
        bytes: image.bytes,
        purpose: 'hairstyle_preview',
        now,
        maxBytes: mediaMaxBytes,
        retentionMs,
      });
      recordUsage(db, userId, 'hairstyle_preview', {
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
      return { label, mediaId: saved.id } satisfies HairstylePreviewItem;
    } catch (error) {
      const code = error instanceof ApiError
        ? error.code
        : error instanceof Error && 'code' in error
          ? String((error as { code?: string }).code)
          : 'hairstyle_preview_failed';
      logEvent('hairstyle_preview_failed', { code, label }, 'warn');
      recordUsage(db, userId, 'hairstyle_preview', {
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

  const previews = generated.filter((item): item is HairstylePreviewItem => Boolean(item));
  if (previews.length < 4) {
    throw new ApiError(
      'hairstyle_preview_failed',
      'Could not create enough face-matched hairstyle previews. Try again shortly.',
      502,
    );
  }

  const cache: HairstylePreviewCache = {
    sourcePortraitMediaId: slots.portraitMediaId,
    sourceFrontMediaId: slots.fullBodyFrontMediaId,
    hair,
    previews,
    updatedAt: stamp(now),
  };
  return saveHairstylePreviewCache(db, userId, cache, now);
}
