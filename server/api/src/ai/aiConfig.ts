export interface AiConfig {
  allowLive: boolean;
  provider: 'mock' | 'gemini' | 'openai';
  model: string | null;
  apiKey: string | null;
  maxBudgetUsd: number;
  maxUserBudgetUsd: number;
  maxOutputTokens: number;
  maxInputTokens: number;
  thinkingBudget: number;
  maxLiveRequests: number;
  maxInputChars: number;
  messageRateLimit: number;
  messageRateWindowMs: number;
  timeoutMs: number;
  inputUsdPerMillion: number | null;
  outputUsdPerMillion: number | null;
  cachedInputUsdPerMillion: number | null;
  /** Stylist look visualization (OpenAI Images edits/generations). */
  lookImageAllowLive: boolean;
  lookImageModel: string;
  lookImageQuality: 'low' | 'medium' | 'high';
  lookImageTimeoutMs: number;
  lookImageUsd: number;
}

function numberOrNull(raw: string | undefined): number | null {
  if (!raw || !raw.trim()) return null;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

export function loadAiConfig(env: NodeJS.ProcessEnv = process.env): AiConfig {
  const provider = env.AI_PROVIDER === 'openai' ? 'openai' : env.AI_PROVIDER === 'gemini' ? 'gemini' : 'mock';
  const apiKey = provider === 'openai' ? env.OPENAI_API_KEY : provider === 'gemini' ? env.GEMINI_API_KEY : null;
  const allowLive = env.AI_ALLOW_LIVE === 'true';
  const lookImageAllowLive = env.AI_LOOK_IMAGE_ALLOW_LIVE === 'true'
    || (env.AI_LOOK_IMAGE_ALLOW_LIVE !== 'false' && allowLive && provider === 'openai');
  // Default high — low quality invents lookalike strangers instead of the customer.
  const qualityRaw = (env.AI_LOOK_IMAGE_QUALITY ?? 'high').trim().toLowerCase();
  const lookImageQuality = qualityRaw === 'low' || qualityRaw === 'medium' ? qualityRaw : 'high';
  return {
    allowLive,
    provider,
    model: env.AI_MODEL?.trim() || null,
    apiKey: apiKey?.trim() || null,
    maxBudgetUsd: numberOrNull(env.AI_MAX_BUDGET_USD) ?? 0,
    maxUserBudgetUsd: numberOrNull(env.AI_MAX_USER_BUDGET_USD) ?? 0,
    maxOutputTokens: numberOrNull(env.AI_MAX_OUTPUT_TOKENS) ?? 800,
    maxInputTokens: numberOrNull(env.AI_MAX_INPUT_TOKENS) ?? 4000,
    thinkingBudget: numberOrNull(env.AI_THINKING_BUDGET) ?? 0,
    maxLiveRequests: numberOrNull(env.AI_MAX_LIVE_REQUESTS) ?? 0,
    maxInputChars: numberOrNull(env.AI_MAX_INPUT_CHARS) ?? 2000,
    messageRateLimit: numberOrNull(env.AI_MESSAGE_RATE_LIMIT) ?? 30,
    messageRateWindowMs: numberOrNull(env.AI_MESSAGE_RATE_WINDOW_MS) ?? 15 * 60 * 1000,
    timeoutMs: numberOrNull(env.AI_TIMEOUT_MS) ?? 20_000,
    inputUsdPerMillion: numberOrNull(env.AI_INPUT_USD_PER_MILLION),
    outputUsdPerMillion: numberOrNull(env.AI_OUTPUT_USD_PER_MILLION),
    cachedInputUsdPerMillion: numberOrNull(env.AI_CACHED_INPUT_USD_PER_MILLION),
    lookImageAllowLive,
    // gpt-image-1 was shut down; prefer a current GPT Image model.
    lookImageModel: env.AI_LOOK_IMAGE_MODEL?.trim() || 'gpt-image-1.5',
    lookImageQuality,
    lookImageTimeoutMs: numberOrNull(env.AI_LOOK_IMAGE_TIMEOUT_MS) ?? 90_000,
    lookImageUsd: numberOrNull(env.AI_LOOK_IMAGE_USD) ?? 0.04,
  };
}

export function estimateLiveUsd(config: AiConfig): number | null {
  if (config.inputUsdPerMillion == null || config.outputUsdPerMillion == null) return null;
  const outputTokens = config.provider === 'gemini' ? config.maxOutputTokens + Math.max(config.thinkingBudget, 0) : config.maxOutputTokens;
  return (config.maxInputTokens / 1_000_000) * config.inputUsdPerMillion + (outputTokens / 1_000_000) * config.outputUsdPerMillion;
}
