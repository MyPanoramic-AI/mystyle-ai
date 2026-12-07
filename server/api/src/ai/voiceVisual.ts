/**
 * Look visualizations for live voice conversations.
 * Reuses the same image path as text chat so Aria can show outfits on screen.
 */

import { randomUUID } from 'node:crypto';
import type { Sql } from '../db.js';
import { ApiError, logEvent } from '../errors.js';
import { getProfile } from '../domain/profiles.js';
import { readAvatarHairstyles } from '../domain/avatarHairstyles.js';
import { readAvatarMakeups } from '../domain/avatarMakeups.js';
import {
  identityMediaIdsForLookGeneration,
  readProfilePhotoSlots,
} from '../domain/profilePhotos.js';
import { requireExternalPhotoConsentForVision } from '../domain/silhouette.js';
import { readOwnedMedia, saveMedia } from '../media/store.js';
import type { AiConfig } from './aiConfig.js';
import { resolvePersonaFromProfile } from './context.js';
import {
  buildLookVisualPrompt,
  composeLookReferences,
  ensureHairstyleInLookPrompt,
  ensureMakeupInLookPrompt,
  generateLookImage,
  isAdditiveLookEdit,
  isCompleteOutfitLookBrief,
  isNonGarmentLookPiece,
  shouldAttachLookImage,
  wantsLookVisualization,
} from './lookImage.js';
import type { ProviderImagePart } from './mockProvider.js';

export type VoiceLookOutfitPiece = {
  name: string;
  category?: string | null;
  colour?: string | null;
  notes?: string | null;
  imageUrl?: string | null;
};

export type VoiceLookOutfitInput = {
  title?: string | null;
  occasion?: string | null;
  aesthetic?: string | null;
  rationale?: string | null;
  pieces?: VoiceLookOutfitPiece[] | null;
};

function stamp(now: number): string {
  return new Date(now).toISOString();
}

/** Text + look-image spend only. Voice has its own AI_VOICE_* budgets. */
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
  conversationId: string | null,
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
    conversationId,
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

function ownConversation(db: Sql, userId: string, conversationId: string): string {
  const row = db.prepare(`SELECT id FROM ai_conversations WHERE id = ? AND user_id = ?`).get(conversationId, userId) as { id: string } | undefined;
  if (!row?.id) throw new ApiError('not_found', 'Conversation not found.', 404);
  return row.id;
}

function loadProfileReferenceImages(
  db: Sql,
  mediaDir: string,
  userId: string,
  mode: 'default' | 'concept' = 'default',
): ProviderImagePart[] {
  try {
    const slots = readProfilePhotoSlots(db, userId);
    const ids = identityMediaIdsForLookGeneration(slots, mode);
    const images: ProviderImagePart[] = [];
    for (const id of ids) {
      const ownedMedia = readOwnedMedia(db, mediaDir, userId, id);
      images.push({ mimeType: ownedMedia.contentType, base64: ownedMedia.bytes.toString('base64') });
    }
    return images;
  } catch {
    return [];
  }
}

/**
 * Assemble the provider prompt with IDENTITY first, then garments.
 * Garment-first prompts caused the model to invent a fashion model instead of the customer.
 */
export function assembleLookProviderPrompt(parts: {
  garmentBlock: string | null;
  body: string;
  hairMakeupLocks?: string;
  maxLen?: number;
  identityProfileCount?: number;
  garmentRefCount?: number;
}): string {
  const maxLen = parts.maxLen ?? 3200;
  const garment = (parts.garmentBlock || '').trim();
  const locks = (parts.hairMakeupLocks || '').trim();
  const body = parts.body.trim();
  const profileCount = Math.max(0, parts.identityProfileCount ?? 0);
  const garmentCount = Math.max(0, parts.garmentRefCount ?? 0);
  const roles = profileCount > 0
    ? [
      'REFERENCE IMAGE ROLES (critical):',
      profileCount === 1
        ? 'Image 1 is the EXACT customer (face and body identity).'
        : `Images 1–${profileCount} are the EXACT customer (face/body identity only).`,
      garmentCount > 0
        ? `Images ${profileCount + 1}–${profileCount + garmentCount} are garment product photos to dress onto that same person.`
        : 'There are no garment product photos — dress them using the MUST-WEAR text list only.',
      'The output person MUST be the customer from Image 1 — never a stock model, influencer, or lookalike.',
    ].join(' ')
    : 'IDENTITY FIRST: the output person must be the real customer from the reference photograph(s).';

  const identityPrefix = `${roles} `;
  const garmentBudget = garment ? Math.min(garment.length + 1, Math.floor(maxLen * 0.4)) : 0;
  const locksBudget = locks ? Math.min(locks.length + 1, Math.floor(maxLen * 0.15)) : 0;
  const bodyBudget = Math.max(200, maxLen - identityPrefix.length - garmentBudget - locksBudget);
  const garmentPart = garment ? ` ${garment}`.slice(0, garmentBudget) : '';
  const trimmedBody = ` ${body}`.slice(0, bodyBudget);
  const locksPart = locks ? ` ${locks}`.slice(0, locksBudget) : '';
  // Identity → garments → body → hair/makeup locks (never bury face or must-wear).
  return `${identityPrefix}${garmentPart}${trimmedBody}${locksPart}`.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

/** Numbered must-wear list so hair/makeup locks cannot bury the garments. */
export function numberedGarmentBlock(
  components: Array<{ name: string; category: string | null; colour: string | null; notes: string | null }>,
): string | null {
  if (!components.length) return null;
  const lines = components.slice(0, 8).map((piece, index) => {
    const label = [piece.category, piece.colour, piece.name, piece.notes]
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    return `${index + 1}. ${label}`;
  });
  return [
    'TEXT-ONLY GARMENT LIST (mandatory — wear every item, invent nothing else):',
    ...lines,
  ].join(' ');
}

function outfitContextFromRecommendation(parsed: Record<string, unknown>, content?: string): string | null {
  const bits: string[] = [];
  const title = typeof parsed.outfitTitle === 'string' ? parsed.outfitTitle.trim() : '';
  if (title) bits.push(title);
  const prompt = typeof parsed.lookVisualPrompt === 'string' ? parsed.lookVisualPrompt.trim() : '';
  if (prompt) bits.push(prompt);
  const components = Array.isArray(parsed.outfitComponents) ? parsed.outfitComponents : [];
  for (const piece of components.slice(0, 6)) {
    if (!piece || typeof piece !== 'object') continue;
    const row = piece as { name?: unknown; category?: unknown; colour?: unknown; notes?: unknown };
    const name = typeof row.name === 'string' ? row.name.trim() : '';
    if (!name) continue;
    const colour = typeof row.colour === 'string' ? row.colour.trim() : '';
    const category = typeof row.category === 'string' ? row.category.trim() : '';
    const notes = typeof row.notes === 'string' ? row.notes.trim() : '';
    bits.push([category ? `${category}:` : '', colour, name, notes].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim());
  }
  if (!bits.length && content) bits.push(content.replace(/\s+/g, ' ').trim().slice(0, 220));
  return bits.length ? bits.join('; ').slice(0, 400) : null;
}

type NormalizedOutfitPiece = {
  name: string;
  category: string | null;
  colour: string | null;
  notes: string | null;
  imageUrl: string | null;
};

function normalizeOutfitInput(outfit?: VoiceLookOutfitInput | null): {
  title: string;
  occasion: string;
  aesthetic: string;
  rationale: string;
  components: NormalizedOutfitPiece[];
  context: string | null;
  hairstyleNote: string | null;
} | null {
  if (!outfit || typeof outfit !== 'object') return null;
  const title = typeof outfit.title === 'string' ? outfit.title.trim() : '';
  const occasion = typeof outfit.occasion === 'string' ? outfit.occasion.trim() : '';
  const aesthetic = typeof outfit.aesthetic === 'string' ? outfit.aesthetic.trim() : '';
  const rationale = typeof outfit.rationale === 'string' ? outfit.rationale.trim() : '';
  const components: NormalizedOutfitPiece[] = [];
  let hairstyleNote: string | null = null;
  for (const piece of Array.isArray(outfit.pieces) ? outfit.pieces.slice(0, 10) : []) {
    if (!piece || typeof piece !== 'object') continue;
    const name = typeof piece.name === 'string' ? piece.name.trim() : '';
    if (!name) continue;
    const category = typeof piece.category === 'string' && piece.category.trim() ? piece.category.trim() : null;
    if (isNonGarmentLookPiece(name, category)) {
      if (!hairstyleNote && /\b(hair|wave|curl|bun|blowout|updo|fringe|bang)/i.test(name)) {
        hairstyleNote = name.replace(/^hairstyle\s*:\s*/i, '').trim() || name;
      }
      continue;
    }
    components.push({
      name,
      category,
      colour: typeof piece.colour === 'string' && piece.colour.trim() ? piece.colour.trim() : null,
      notes: typeof piece.notes === 'string' && piece.notes.trim() ? piece.notes.trim() : null,
      imageUrl: typeof piece.imageUrl === 'string' && piece.imageUrl.trim() ? piece.imageUrl.trim() : null,
    });
  }
  if (!title && !components.length) return null;
  const bits: string[] = [];
  if (title) bits.push(title);
  if (occasion) bits.push(`occasion ${occasion}`);
  if (aesthetic) bits.push(`aesthetic ${aesthetic}`);
  for (const piece of components) {
    bits.push([piece.category ? `${piece.category}:` : '', piece.colour, piece.name, piece.notes]
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim());
  }
  return {
    title,
    occasion,
    aesthetic,
    rationale,
    components,
    context: bits.length ? bits.join('; ').slice(0, 700) : null,
    hairstyleNote,
  };
}

const OWNED_MEDIA_PATH = /^\/api\/media\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
const BLOCKED_HOST = /^(localhost|127\.|10\.|192\.168\.|169\.254\.|::1|0\.0\.0\.0)/i;

function isSafeRemoteImageUrl(value: string): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:') return false;
    if (BLOCKED_HOST.test(url.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

async function loadImagePartFromUrl(
  imageUrl: string,
  opts: {
    db: Sql;
    mediaDir: string;
    userId: string;
    fetchImpl?: typeof fetch;
  },
): Promise<ProviderImagePart | null> {
  const cleaned = imageUrl.trim();
  if (!cleaned) return null;
  const owned = OWNED_MEDIA_PATH.exec(cleaned);
  if (owned?.[1]) {
    try {
      const media = readOwnedMedia(opts.db, opts.mediaDir, opts.userId, owned[1]);
      return { mimeType: media.contentType, base64: media.bytes.toString('base64') };
    } catch {
      return null;
    }
  }
  if (!isSafeRemoteImageUrl(cleaned)) return null;
  const fetchImpl = opts.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  try {
    const response = await fetchImpl(cleaned, {
      method: 'GET',
      signal: controller.signal,
      headers: { accept: 'image/*,*/*;q=0.8' },
    });
    if (!response.ok) return null;
    const mime = (response.headers.get('content-type') || '').split(';')[0]?.trim().toLowerCase() || '';
    if (!mime.startsWith('image/')) return null;
    const bytes = Buffer.from(await response.arrayBuffer());
    if (!bytes.length || bytes.length > 4_000_000) return null;
    return { mimeType: mime, base64: bytes.toString('base64') };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function loadGarmentReferenceImages(
  pieces: NormalizedOutfitPiece[],
  opts: {
    db: Sql;
    mediaDir: string;
    userId: string;
    fetchImpl?: typeof fetch;
    max?: number;
  },
): Promise<ProviderImagePart[]> {
  const images: ProviderImagePart[] = [];
  const max = opts.max ?? 6;
  for (const piece of pieces) {
    if (images.length >= max) break;
    if (!piece.imageUrl) continue;
    const part = await loadImagePartFromUrl(piece.imageUrl, opts);
    if (part) images.push(part);
  }
  return images;
}

function loadLatestLookReference(
  db: Sql,
  mediaDir: string,
  userId: string,
  conversationId: string,
): { image: ProviderImagePart; outfitContext: string | null } | null {
  try {
    const rows = db.prepare(
      `SELECT content, recommendation_json AS recommendationJson FROM ai_messages
       WHERE conversation_id = ? AND role = 'assistant' AND recommendation_json IS NOT NULL
       ORDER BY created_at DESC LIMIT 24`,
    ).all(conversationId) as { content: string; recommendationJson: string }[];
    for (const row of rows) {
      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(row.recommendationJson) as Record<string, unknown>;
      } catch {
        continue;
      }
      const mediaId = typeof parsed.generatedMediaId === 'string' ? parsed.generatedMediaId.trim() : '';
      if (!mediaId) continue;
      const ownedMedia = readOwnedMedia(db, mediaDir, userId, mediaId);
      return {
        image: { mimeType: ownedMedia.contentType, base64: ownedMedia.bytes.toString('base64') },
        outfitContext: outfitContextFromRecommendation(parsed, row.content),
      };
    }
    return null;
  } catch {
    return null;
  }
}

/** Broader voice phrasing for “show me the look”, including finishing an on-screen outfit. */
export function voiceWantsLookVisualization(text: string, hasPriorLook = false): boolean {
  if (shouldAttachLookImage({ userText: text, modelIntent: false, hasPriorLook })) return true;
  if (wantsLookVisualization(text, false)) return true;
  const value = text.toLowerCase();
  return /\b(give me (a |the )?(picture|photo|image|look)|i just want the picture|what you are imagining|picture of|photo of|image of|see (the|this|that) look|visual of)\b/.test(value);
}

export async function createVoiceLookVisual(opts: {
  db: Sql;
  userId: string;
  conversationId: string;
  prompt: string;
  config: AiConfig;
  mediaDir: string;
  mediaMaxBytes: number;
  retentionMs: number;
  fetchImpl?: typeof fetch;
  now?: () => number;
  /** When 'new', never edit a previous look — dress the listed outfit from scratch. */
  mode?: 'new' | 'edit' | null;
  outfit?: VoiceLookOutfitInput | null;
}): Promise<{
  mediaId: string;
  imageUrl: string;
  title: string;
  promptUsed: string;
}> {
  const conversationId = ownConversation(opts.db, opts.userId, opts.conversationId);
  const promptText = opts.prompt.trim().slice(0, 900);
  if (promptText.length < 4) {
    throw new ApiError('bad_request', 'A styling prompt is required for the look visualization.', 400);
  }
  if (!opts.config.lookImageAllowLive || opts.config.provider !== 'openai' || !opts.config.apiKey) {
    throw new ApiError('look_image_disabled', 'Look visualization is not enabled on this server.', 503);
  }

  const lookCost = opts.config.lookImageUsd;
  if (spent(opts.db) + lookCost > opts.config.maxBudgetUsd) {
    throw new ApiError('ai_budget_exhausted', 'The stylist image budget has been reached.', 429);
  }
  if (spent(opts.db, opts.userId) + lookCost > opts.config.maxUserBudgetUsd) {
    throw new ApiError('ai_budget_exhausted', 'Your stylist image budget has been reached.', 429);
  }

  const nowMs = (opts.now ?? Date.now)();
  const outfitInput = normalizeOutfitInput(opts.outfit);
  const forceNewOutfit = opts.mode === 'new'
    || Boolean(outfitInput?.components.length)
    || isCompleteOutfitLookBrief(promptText);
  const priorLook = forceNewOutfit
    ? null
    : loadLatestLookReference(opts.db, opts.mediaDir, opts.userId, conversationId);
  // Cap garment photos so identity refs stay dominant (face cannot be drowned out).
  const garmentImages = outfitInput?.components.length
    ? await loadGarmentReferenceImages(outfitInput.components, {
      db: opts.db,
      mediaDir: opts.mediaDir,
      userId: opts.userId,
      fetchImpl: opts.fetchImpl,
      max: 3,
    })
    : [];
  const piecesNeedingPhotos = (outfitInput?.components ?? []).filter((piece) => piece.imageUrl).length;
  // Concept-only: no product photos. Hybrid: some product photos + full text must-wear for the rest.
  const conceptOnlyNewOutfit = forceNewOutfit
    && Boolean(outfitInput?.components.length)
    && garmentImages.length === 0;
  const hybridGarmentMode = forceNewOutfit
    && Boolean(outfitInput?.components.length)
    && garmentImages.length > 0
    && (piecesNeedingPhotos === 0 || garmentImages.length < Math.max(piecesNeedingPhotos, outfitInput!.components.length));
  // Always prefer portrait-first identity (concept mode) so a clothed virtual likeness cannot replace the face.
  const profileImages = loadProfileReferenceImages(
    opts.db,
    opts.mediaDir,
    opts.userId,
    forceNewOutfit ? 'concept' : 'default',
  );
  // Fail closed: never invent a stranger when the customer asked to see themselves.
  if (!profileImages.length) {
    throw new ApiError(
      'look_identity_required',
      'Upload a profile portrait (and ideally a full-body photo) before generating a look of you.',
      400,
    );
  }
  const composed = composeLookReferences({
    profileImages,
    garmentImages,
    // New outfit requests must not morph the previous look's garments.
    priorLookImage: forceNewOutfit ? null : (priorLook?.image ?? null),
    max: 5,
    maxProfile: 2,
  });
  const references = composed.references;
  const hasPriorLook = composed.hasPriorLook;
  const hasCustomerPhoto = composed.hasCustomerPhoto;
  const hasGarmentReferences = composed.hasGarmentReferences;
  if (!hasCustomerPhoto || !references.length) {
    throw new ApiError(
      'look_identity_required',
      'Upload a profile portrait (and ideally a full-body photo) before generating a look of you.',
      400,
    );
  }
  requireExternalPhotoConsentForVision(opts.db, opts.userId);

  const persona = resolvePersonaFromProfile(getProfile(opts.db, opts.userId) as Record<string, unknown>);
  const garmentBlock = outfitInput?.components.length
    ? numberedGarmentBlock(outfitInput.components)
    : null;
  const outfitContext = garmentBlock
    || outfitInput?.context
    || priorLook?.outfitContext
    || null;
  const additive = !forceNewOutfit && (isAdditiveLookEdit(promptText) || hasPriorLook);
  const preferredHairstyles = readAvatarHairstyles(opts.db, opts.userId);
  const preferredMakeups = readAvatarMakeups(opts.db, opts.userId);
  const voiceFraming = forceNewOutfit
    ? [
      'Voice request: NEW complete full-length outfit head-to-toe — face, the listed garments, and shoes visible together.',
      'Replace any previous look. Do not crop to a close-up.',
      hasGarmentReferences && !hybridGarmentMode
        ? 'Match the garment reference photos exactly — same jackets, denim, shoes, and accessories shown.'
        : hasGarmentReferences
          ? 'Use garment reference photos for pieces that have them; wear every item in the TEXT-ONLY GARMENT LIST for missing pieces. Keep this exact person recognisable.'
          : 'Reference photos are FACE AND BODY identity only — keep this exact person recognisable; completely replace every garment with the TEXT-ONLY GARMENT LIST. Never invent a different face or model.',
    ].filter(Boolean).join(' ')
    : 'Voice request: show the COMPLETE full-length person head-to-toe in one frame — face, outfit, and shoes visible together. Do not crop to a close-up.';
  // Body without garment block — assembleLookProviderPrompt keeps the list first under the char cap.
  const promptBody = [
    promptText,
    voiceFraming,
    outfitInput?.hairstyleNote ? `Hairstyle: ${outfitInput.hairstyleNote}.` : '',
  ].filter(Boolean).join(' ');
  const modelPrompt = ensureMakeupInLookPrompt(
    ensureHairstyleInLookPrompt(
      promptBody,
      outfitContext,
      preferredHairstyles,
    ),
    preferredMakeups,
  );
  const imagePromptBody = buildLookVisualPrompt({
    userText: promptBody,
    modelPrompt,
    hasReferencePhoto: references.length > 0,
    hasPriorLook,
    hasCustomerPhoto,
    hasGarmentReferences,
    outfitContext,
    preferredHairstyles,
    preferredMakeups,
  });
  const hairMakeupLocks = [
    preferredHairstyles.length ? `HAIRSTYLE LOCK: ${preferredHairstyles.join('; ')}` : '',
    preferredMakeups.length ? `MAKEUP LOCK: ${preferredMakeups.join('; ')}` : '',
  ].filter(Boolean).join(' ');
  const imagePrompt = assembleLookProviderPrompt({
    garmentBlock,
    body: imagePromptBody,
    hairMakeupLocks,
    maxLen: 3200,
    identityProfileCount: Math.min(2, profileImages.length),
    garmentRefCount: garmentImages.length,
  });

  try {
    const image = await generateLookImage({
      config: opts.config,
      prompt: imagePrompt,
      referenceImages: references,
      fetchImpl: opts.fetchImpl,
      // Never invent a stranger — identity refs are required above.
      allowTextFallback: false,
      requireIdentityRefs: true,
      maxReferenceImages: Math.max(2, references.length),
      inputFidelity: 'high',
      quality: 'high',
    });
    const saved = saveMedia({
      db: opts.db,
      mediaDir: opts.mediaDir,
      userId: opts.userId,
      bytes: image.bytes,
      purpose: 'stylist_look_result',
      now: nowMs,
      maxBytes: opts.mediaMaxBytes,
      retentionMs: opts.retentionMs,
    });
    recordUsage(opts.db, opts.userId, conversationId, 'stylist_look_image', {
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
    }, nowMs);

    const recommendation = {
      channel: 'voice',
      source: 'gpt-live-1.1',
      responseText: `Here is a look visualization for what we discussed.`,
      lookVisualIntent: true,
      lookVisualPrompt: promptText,
      outfitTitle: outfitInput?.title || undefined,
      occasion: outfitInput?.occasion || undefined,
      outfitComponents: outfitInput?.components?.length ? outfitInput.components : undefined,
      generatedMediaId: saved.id,
      recommendationType: 'concept',
      availability: 'ready',
    };
    const messageId = randomUUID();
    const created = stamp(nowMs);
    opts.db.prepare(
      `INSERT INTO ai_messages (id, conversation_id, role, content, recommendation_json, provider, model, idempotency_key, created_at)
       VALUES (?, ?, 'assistant', ?, ?, 'openai', ?, ?, ?)`,
    ).run(
      messageId,
      conversationId,
      `Here is a look visualization for what we discussed: ${promptText.slice(0, 180)}`,
      JSON.stringify(recommendation),
      opts.config.lookImageModel,
      `voice_look_${saved.id}`,
      created,
    );
    opts.db.prepare(`UPDATE ai_conversations SET last_activity_at = ? WHERE id = ?`).run(created, conversationId);

    return {
      mediaId: saved.id,
      imageUrl: `/api/media/${saved.id}`,
      title: outfitInput?.title ? outfitInput.title.slice(0, 80) : `${persona.name}'s look`,
      promptUsed: promptText,
    };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    const code = error instanceof Error && 'code' in error ? String((error as { code?: string }).code) : 'look_image_failed';
    logEvent('voice_look_image_failed', { code }, 'warn');
    recordUsage(opts.db, opts.userId, conversationId, 'stylist_look_image', {
      status: 'failed',
      provider: 'openai',
      model: opts.config.lookImageModel,
      usage: { inputTokens: null, outputTokens: null, thoughtTokens: null },
      costUsd: null,
      costStatus: 'unpriced',
    }, nowMs);
    throw new ApiError('look_image_failed', 'Could not create the look visualization right now.', 502);
  }
}
