const DEFAULT_TIMEOUT_MS = 8_000;
const DEFAULT_MAX_BYTES = 1_500_000;
const USER_AGENT =
  'Mozilla/5.0 (compatible; MyStyleAIBot/1.0; +https://mystyle-ai.onrender.com; retail-search)';

export interface ShopFetchOptions {
  timeoutMs?: number;
  maxBytes?: number;
  headers?: Record<string, string>;
  accept?: string;
}

export class ShopHttpError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'ShopHttpError';
  }
}

export async function shopFetch(
  url: string,
  options: ShopFetchOptions = {},
  fetchImpl: typeof fetch = fetch,
): Promise<{ text: string; contentType: string; status: number }> {
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetchImpl(url, {
      method: 'GET',
      redirect: 'follow',
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        Accept: options.accept ?? 'application/json, text/html;q=0.9, */*;q=0.8',
        'Accept-Language': 'en-ZA,en;q=0.9',
        ...options.headers,
      },
    });
    const contentType = response.headers.get('content-type') ?? '';
    if (!response.ok) {
      throw new ShopHttpError(`HTTP ${response.status} for ${url}`, response.status);
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.byteLength > maxBytes) {
      throw new ShopHttpError(`Response too large (${buffer.byteLength} bytes) for ${url}`);
    }
    return { text: buffer.toString('utf8'), contentType, status: response.status };
  } catch (error) {
    if (error instanceof ShopHttpError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ShopHttpError(`Timeout after ${timeoutMs}ms for ${url}`);
    }
    throw new ShopHttpError(error instanceof Error ? error.message : 'Fetch failed');
  } finally {
    clearTimeout(timer);
  }
}

export async function shopFetchJson<T = unknown>(
  url: string,
  options: ShopFetchOptions = {},
  fetchImpl: typeof fetch = fetch,
): Promise<T> {
  const { text } = await shopFetch(url, { ...options, accept: options.accept ?? 'application/json' }, fetchImpl);
  return JSON.parse(text) as T;
}

export function mapLimit<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  async function run(): Promise<void> {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await worker(items[index], index);
    }
  }
  const workers = Array.from({ length: Math.min(limit, Math.max(items.length, 1)) }, () => run());
  return Promise.all(workers).then(() => results);
}
