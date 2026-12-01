/**
 * Vision-based styling silhouette from full-body photographs (requires external photo AI consent).
 */

import { randomUUID } from 'node:crypto';
import type { Sql } from '../db.js';
import {
  assertSilhouetteId,
  requireExternalPhotoConsentForVision,
  type SilhouetteEstimate,
  type SilhouetteId,
} from '../domain/silhouette.js';
import { readProfilePhotoSlots } from '../domain/profilePhotos.js';
import { ApiError, logEvent } from '../errors.js';
import { readOwnedMedia } from '../media/store.js';
import type { AiConfig } from './aiConfig.js';
import type { ProviderImagePart } from './mockProvider.js';

const NOTES: Record<SilhouetteId, string> = {
  hourglass: 'Defined waist with balanced bust and hip — wrap dresses and belted jackets usually flatter.',
  pear: 'Fuller through the hip relative to the bust — A-line skirts and structured shoulders balance proportion.',
  'inverted-triangle': 'Broader through the shoulder/bust relative to the hip — soft volume on the lower half helps balance.',
  apple: 'Fuller through the midsection — empire waists and open necklines often elongate.',
  rectangle: 'Similar width through bust, waist, and hip — layering and belts create shape.',
};

const LABELS: Record<SilhouetteId, string> = {
  hourglass: 'Hourglass',
  pear: 'Pear',
  'inverted-triangle': 'Inverted triangle',
  apple: 'Apple',
  rectangle: 'Rectangle',
};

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

function estimateVisionUsd(config: AiConfig): number {
  if (config.inputUsdPerMillion == null || config.outputUsdPerMillion == null) return 0.01;
  return (2_000 / 1_000_000) * config.inputUsdPerMillion + (200 / 1_000_000) * config.outputUsdPerMillion;
}

function recordUsage(
  db: Sql,
  userId: string,
  draft: {
    status: string;
    provider: string;
    model: string | null;
    usage: { inputTokens: number | null; outputTokens: number | null };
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
    'silhouette_vision',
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

function extractJsonText(payload: {
  output_text?: string;
  output?: { content?: { type?: string; text?: string }[] }[];
}): string {
  let text = typeof payload.output_text === 'string' ? payload.output_text : '';
  if (text.trim()) return text;
  for (const item of payload.output ?? []) {
    for (const part of item.content ?? []) {
      if (part.type === 'output_text' && part.text?.trim()) return part.text;
    }
  }
  return '';
}

export async function estimateSilhouetteFromPhotos(options: {
  db: Sql;
  userId: string;
  config: AiConfig;
  mediaDir: string;
  fetchImpl?: typeof fetch;
  now: () => number;
}): Promise<SilhouetteEstimate> {
  const { db, userId, config, mediaDir } = options;
  const now = options.now();
  const fetchImpl = options.fetchImpl ?? fetch;

  if (!config.allowLive || config.provider !== 'openai' || !config.apiKey || !config.model) {
    throw new ApiError('silhouette_vision_disabled', 'Photograph silhouette analysis is not enabled on this server.', 503);
  }

  requireExternalPhotoConsentForVision(db, userId);

  const slots = readProfilePhotoSlots(db, userId);
  const sourceIds = [
    slots.fullBodyFrontMediaId,
    slots.fullBodyAdditionalMediaId,
    slots.fullBodyBackMediaId,
  ].filter((id): id is string => Boolean(id));
  if (!slots.fullBodyFrontMediaId) {
    throw new ApiError(
      'silhouette_photos_required',
      'Upload a full-body front photograph before scanning your styling silhouette from photos.',
      400,
    );
  }

  const visionCost = estimateVisionUsd(config);
  if (spent(db) + visionCost > config.maxBudgetUsd) {
    throw new ApiError('ai_budget_exhausted', 'The stylist AI budget has been reached.', 429);
  }
  if (spent(db, userId) + visionCost > config.maxUserBudgetUsd) {
    throw new ApiError('ai_budget_exhausted', 'Your stylist AI budget has been reached.', 429);
  }

  const references: ProviderImagePart[] = [];
  for (const id of sourceIds.slice(0, 3)) {
    const owned = readOwnedMedia(db, mediaDir, userId, id);
    references.push({ mimeType: owned.contentType, base64: owned.bytes.toString('base64') });
  }

  const content: Record<string, unknown>[] = [
    {
      type: 'input_text',
      text: [
        'You are a fashion stylist determining a classic clothing silhouette from full-body photographs of ONE adult customer.',
        'Image 1 is the primary FRONT full-body photograph. Later images are supporting angles of the same person.',
        'Compare relative widths of shoulders/bust, waist, and hips from the photographs — ignore clothing logos and background.',
        'Choose exactly one id:',
        '- hourglass: balanced bust and hip with a clearly narrower waist',
        '- pear: hips visibly fuller than bust/shoulders',
        '- inverted-triangle: shoulders/bust visibly broader than hips',
        '- apple: midsection fullest; waist not narrower than bust/hips',
        '- rectangle: bust, waist, and hip widths similar with little waist definition',
        'Return honest confidence high|medium|low based on photo clarity and how decisive the proportions are.',
        'This is for outfit cut suggestions only — not a medical or body assessment.',
      ].join(' '),
    },
  ];
  for (const image of references) {
    content.push({
      type: 'input_image',
      detail: 'high',
      image_url: `data:${image.mimeType};base64,${image.base64}`,
    });
  }

  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.min(config.timeoutMs, 45_000));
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
        max_output_tokens: 180,
        reasoning: { effort: 'minimal' },
        instructions: 'Classify fashion silhouette from photographs. Respond with JSON only.',
        input: [{ role: 'user', content }],
        text: {
          format: {
            type: 'json_schema',
            name: 'styling_silhouette',
            strict: true,
            schema: {
              type: 'object',
              additionalProperties: false,
              properties: {
                id: {
                  type: 'string',
                  enum: ['hourglass', 'pear', 'inverted-triangle', 'apple', 'rectangle'],
                },
                confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
                rationale: { type: 'string' },
              },
              required: ['id', 'confidence', 'rationale'],
            },
          },
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      logEvent('silhouette_vision_failed', { status: response.status, detail: detail.slice(0, 200) }, 'warn');
      recordUsage(db, userId, {
        status: 'failed',
        provider: 'openai',
        model: config.model,
        usage: { inputTokens: null, outputTokens: null },
        costUsd: null,
        costStatus: 'unpriced',
        durationMs: Date.now() - started,
      }, now);
      throw new ApiError('silhouette_vision_failed', 'Could not read your silhouette from the photographs. Try again shortly.', 502);
    }

    const payload = await response.json() as {
      output_text?: string;
      output?: { content?: { type?: string; text?: string }[] }[];
      usage?: { input_tokens?: number; output_tokens?: number };
    };
    const text = extractJsonText(payload);
    if (!text.trim()) {
      throw new ApiError('silhouette_vision_failed', 'Could not read your silhouette from the photographs. Try again shortly.', 502);
    }
    const parsed = JSON.parse(text) as { id: string; confidence: string; rationale?: string };
    const id = assertSilhouetteId(parsed.id);
    const confidence = parsed.confidence === 'high' || parsed.confidence === 'low' || parsed.confidence === 'medium'
      ? parsed.confidence
      : 'medium';

    recordUsage(db, userId, {
      status: 'succeeded',
      provider: 'openai',
      model: config.model,
      usage: {
        inputTokens: payload.usage?.input_tokens ?? null,
        outputTokens: payload.usage?.output_tokens ?? null,
      },
      costUsd: visionCost,
      costStatus: 'estimate',
      durationMs: Date.now() - started,
    }, now);

    return {
      id,
      label: LABELS[id],
      note: NOTES[id],
      source: 'photo_scan',
      confidence,
      photosReady: true,
      usedPhotoAi: true,
      disclaimer: 'Styling silhouette estimated from your full-body photographs with external AI vision — for outfit cut suggestions only, not a medical assessment.',
    };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    logEvent('silhouette_vision_failed', { code: 'exception' }, 'warn');
    recordUsage(db, userId, {
      status: 'failed',
      provider: 'openai',
      model: config.model,
      usage: { inputTokens: null, outputTokens: null },
      costUsd: null,
      costStatus: 'unpriced',
      durationMs: Date.now() - started,
    }, now);
    throw new ApiError('silhouette_vision_failed', 'Could not read your silhouette from the photographs. Try again shortly.', 502);
  } finally {
    clearTimeout(timer);
  }
}
