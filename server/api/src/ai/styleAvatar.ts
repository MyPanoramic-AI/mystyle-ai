/**
 * Bake a reusable virtual likeness from private profile photographs.
 * Look visualizations and Fitting Room prefer this identity asset over raw slots.
 */

import { randomUUID } from 'node:crypto';
import type { Sql } from '../db.js';
import { ApiError, logEvent } from '../errors.js';
import { assertExactlyFourHairstyles, saveAvatarHairstyles } from '../domain/avatarHairstyles.js';
import { assertExactlyFourMakeups, saveAvatarMakeups } from '../domain/avatarMakeups.js';
import { readHairstylePreviewCache, type HairTraits } from '../domain/hairstylePreviews.js';
import {
  identityMediaIdsForLooks,
  readProfilePhotoSlots,
  type ProfilePhotoSlotIds,
} from '../domain/profilePhotos.js';
import { requireExternalPhotoConsentForVision } from '../domain/silhouette.js';
import { assertPurpose, deleteOwnedMedia, readOwnedMedia, saveMedia } from '../media/store.js';
import type { AiConfig } from './aiConfig.js';
import { generateLookImage } from './lookImage.js';
import type { ProviderImagePart } from './mockProvider.js';

const STYLE_AVATAR_PROMPT_BASE = [
  'Create one photorealistic full-body standing identity photograph of the SAME adult customer shown in the uploaded reference photographs.',
  'This is an IDENTITY TRANSFER from their real photos — not a creative reinterpretation, not a fashion editorial, and not a new person.',
  'IMAGE ROLES (mandatory): Image 1 is the FACE identity photograph — copy their face from Image 1. Image 2 is the BODY proportions photograph — copy body shape from Image 2. Any further images are supporting angles of the same person only.',
  'FACE LOCK from Image 1 (critical): preserve their exact face, bone structure, age, ethnicity, skin tone, eye shape and colour, brow shape, nose, lips, jaw, cheekbones, freckles, moles, scars, facial asymmetry, hairline, ear shape, and every distinguishing feature. The face must be recognisable as Image 1 — not a cousin, sibling, or “similar” lookalike.',
  'BODY LOCK from Image 2 (critical): keep the same body shape, height proportions, shoulder/waist/hip relationship, limb length, posture cues, and overall silhouette from Image 2.',
  'Do NOT beautify, slim, smooth, reshape, rejuvenate, re-light into glam, or “improve” the face or body into a different person. Do not invent a fashion model, stock model, celebrity, or different ethnicity.',
  'Change ONLY clothing, backdrop, and (if specified below) surface hair style / makeup. Everything else must stay locked to the uploaded photographs.',
  'Dress them in a simple neutral base layer only: fitted plain light-grey crew-neck tee and plain charcoal trousers, barefoot or plain white sneakers.',
  'Plain soft light-grey studio backdrop, even soft lighting, head-to-toe framing, arms relaxed at sides, facing camera.',
  'No jewellery, no logos, no retailer watermarks, no text overlays, no fashion editorial styling, no outfit recommendation.',
  'This image is a reusable virtual likeness for later outfit try-ons — keep the figure clear and uncluttered.',
].join(' ');

export function canBakeStyleAvatar(slots: ProfilePhotoSlotIds): boolean {
  return Boolean(slots.portraitMediaId && slots.fullBodyFrontMediaId);
}

/** Source photo IDs for the bake. Portrait first for face, front for body, then optional angles. */
export function styleAvatarSourceIds(slots: ProfilePhotoSlotIds): string[] {
  if (!canBakeStyleAvatar(slots)) return [];
  const ids = [
    slots.portraitMediaId!,
    slots.fullBodyFrontMediaId!,
    // Prefer 45°/additional before back — it usually helps face/body 3D cues more than a rear view.
    slots.fullBodyAdditionalMediaId,
    slots.fullBodyBackMediaId,
  ].filter((id): id is string => Boolean(id));
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const id of ids) {
    if (seen.has(id) || unique.length >= 4) continue;
    seen.add(id);
    unique.push(id);
  }
  return unique;
}

/** Virtual likeness bake always uses high quality for maximum likeness to uploaded photos. */
export function styleAvatarImageQuality(
  _configQuality?: AiConfig['lookImageQuality'],
): 'high' {
  return 'high';
}

export function buildStyleAvatarPrompt(
  primaryHairstyle?: string | null,
  hairTraits?: HairTraits | null,
  primaryMakeup?: string | null,
): string {
  const hair = primaryHairstyle?.trim();
  const makeup = primaryMakeup?.trim();
  const traitsLine = hairTraits
    ? `HAIR TRAITS FROM THEIR PHOTOS (mandatory): colour “${hairTraits.colour}”, length “${hairTraits.lengthLabel}” (${hairTraits.length}), texture “${hairTraits.texture}”. Keep that exact colour and approximate length — no dye change, no extensions that add length, no dramatic cut that removes most of their length.`
    : 'HAIR TRAITS: keep the exact hair colour, hairline, and approximate length visible in the reference photographs.';
  const hairLine = hair
    ? `${traitsLine} HAIR STYLE (surface only): restyle into “${hair}” adapted to their real length and texture. Do not change face geometry, hairline shape identity, or head shape while restyling.`
    : `${traitsLine} HAIR FINISH (surface only): keep the same hairstyle, length, colour, and part as Image 1 / the references. Only neaten and finish it (tidy flyaways, soft natural shine, clean silhouette). Do not invent a new cut, colour, volume, or trend hairstyle.`;
  const makeupLine = makeup
    ? `MAKEUP (surface only): apply “${makeup}” on their real face from Image 1. Keep exact face structure, skin tone, and age. Never reshape the face, never escalate beyond this look, never invent a different makeup style.`
    : 'MAKEUP (surface only): match Image 1 closely. If feminine-presenting and makeup is present, keep the same light natural level — never escalate to glam, contour, false lashes, filters, or anything that changes facial shape or age. If masculine-presenting: clean groomed skin only, no makeup look. Never change bone structure via makeup.';
  return `${STYLE_AVATAR_PROMPT_BASE} ${hairLine} ${makeupLine}`;
}

export { identityMediaIdsForLooks };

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
  logEvent('stylist_usage', { provider: draft.provider, status: draft.status, costStatus: draft.costStatus });
}

export async function bakeStyleAvatar(options: {
  db: Sql;
  userId: string;
  config: AiConfig;
  mediaDir: string;
  mediaMaxBytes: number;
  retentionMs: number;
  fetchImpl?: typeof fetch;
  now: () => number;
  hairstyles: unknown;
  makeups: unknown;
}): Promise<{
  mediaId: string;
  contentType: string;
  byteSize: number;
  previousMediaId: string | null;
  photos: ProfilePhotoSlotIds;
  hairstyles: string[];
  makeups: string[];
}> {
  const { db, userId, config, mediaDir, mediaMaxBytes, retentionMs } = options;
  const now = options.now();
  const hairstyles = assertExactlyFourHairstyles(options.hairstyles);
  const makeups = assertExactlyFourMakeups(options.makeups);
  const primaryHairstyle = hairstyles[0]!;
  const primaryMakeup = makeups[0]!;

  if (!config.lookImageAllowLive || config.provider !== 'openai' || !config.apiKey) {
    throw new ApiError('look_image_disabled', 'Virtual likeness generation is not enabled on this server.', 503);
  }

  const slots = readProfilePhotoSlots(db, userId);
  if (!canBakeStyleAvatar(slots)) {
    throw new ApiError(
      'style_avatar_photos_required',
      'Upload a portrait and a full-body front photograph before creating your virtual likeness.',
      400,
    );
  }

  requireExternalPhotoConsentForVision(db, userId);

  const lookCost = config.lookImageUsd;
  if (spent(db) + lookCost > config.maxBudgetUsd) {
    throw new ApiError('ai_budget_exhausted', 'The stylist image budget has been reached.', 429);
  }
  if (spent(db, userId) + lookCost > config.maxUserBudgetUsd) {
    throw new ApiError('ai_budget_exhausted', 'Your stylist image budget has been reached.', 429);
  }

  const sourceIds = styleAvatarSourceIds(slots);
  const references: ProviderImagePart[] = [];
  for (const id of sourceIds) {
    const owned = readOwnedMedia(db, mediaDir, userId, id);
    references.push({ mimeType: owned.contentType, base64: owned.bytes.toString('base64') });
  }

  const hairTraits = readHairstylePreviewCache(db, userId)?.hair ?? null;

  try {
    const image = await generateLookImage({
      config,
      prompt: buildStyleAvatarPrompt(primaryHairstyle, hairTraits, primaryMakeup),
      referenceImages: references,
      fetchImpl: options.fetchImpl,
      allowTextFallback: false,
      quality: styleAvatarImageQuality(config.lookImageQuality),
      maxReferenceImages: 4,
      inputFidelity: 'high',
    });
    assertPurpose('style_avatar');
    const saved = saveMedia({
      db,
      mediaDir,
      userId,
      bytes: image.bytes,
      purpose: 'style_avatar',
      now,
      maxBytes: mediaMaxBytes,
      retentionMs,
    });
    const previousMediaId = slots.styleAvatarMediaId;
    db.prepare(
      `UPDATE customer_profiles SET style_avatar_media_id = ?, updated_at = ? WHERE user_id = ?`,
    ).run(saved.id, stamp(now), userId);
    saveAvatarHairstyles(db, userId, hairstyles, now);
    saveAvatarMakeups(db, userId, makeups, now);

    if (previousMediaId && previousMediaId !== saved.id) {
      try {
        deleteOwnedMedia(db, mediaDir, userId, previousMediaId, now);
      } catch {
        // Best-effort cleanup of the previous virtual likeness.
      }
    }

    recordUsage(db, userId, 'style_avatar_bake', {
      status: 'succeeded',
      provider: 'openai',
      model: image.model,
      usage: {
        inputTokens: image.usage.inputTokens,
        outputTokens: image.usage.outputTokens,
        thoughtTokens: null,
      },
      costUsd: lookCost,
      costStatus: 'estimate',
      durationMs: image.durationMs,
    }, now);

    return {
      mediaId: saved.id,
      contentType: saved.contentType,
      byteSize: saved.byteSize,
      previousMediaId,
      photos: readProfilePhotoSlots(db, userId),
      hairstyles,
      makeups,
    };
  } catch (error) {
    const code = error instanceof ApiError
      ? error.code
      : error instanceof Error && 'code' in error
        ? String((error as { code?: string }).code)
        : 'style_avatar_failed';
    logEvent('style_avatar_bake_failed', { code }, 'warn');
    recordUsage(db, userId, 'style_avatar_bake', {
      status: 'failed',
      provider: 'openai',
      model: config.lookImageModel,
      usage: { inputTokens: null, outputTokens: null, thoughtTokens: null },
      costUsd: null,
      costStatus: 'unpriced',
    }, now);
    if (error instanceof ApiError) throw error;
    throw new ApiError('style_avatar_failed', 'Could not create your virtual likeness. Try again shortly.', 502);
  }
}
