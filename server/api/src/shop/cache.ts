import { createHash } from 'node:crypto';
import type { Sql } from '../db.js';
import type { ConnectorHealthRow, ConnectorMode, SourceProduct } from './types.js';

const DEFAULT_TTL_MS = Number(process.env.SHOP_CACHE_TTL_MS || 30 * 60 * 1000);

export function searchCacheKey(
  q: string,
  retailers: string[],
  category: string | null,
  page: number,
  department: string | null = null,
): string {
  const normalised = JSON.stringify({
    q: q.trim().toLowerCase(),
    retailers: [...retailers].sort(),
    category: category ?? '',
    page,
    department: department ?? '',
  });
  return createHash('sha256').update(normalised).digest('hex');
}

export function readSearchCache(
  db: Sql,
  cacheKey: string,
  now = new Date(),
): { products: SourceProduct[]; meta: Record<string, unknown> } | null {
  const row = db
    .prepare(
      `SELECT offer_ids_json, meta_json, expires_at FROM shop_search_cache WHERE cache_key = ?`,
    )
    .get(cacheKey) as { offer_ids_json: string; meta_json: string; expires_at: string } | undefined;
  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= now.getTime()) return null;
  const ids = JSON.parse(row.offer_ids_json) as string[];
  if (!ids.length) {
    return { products: [], meta: JSON.parse(row.meta_json) as Record<string, unknown> };
  }
  const placeholders = ids.map(() => '?').join(',');
  const offerRows = db
    .prepare(`SELECT payload_json FROM shop_offers WHERE id IN (${placeholders})`)
    .all(...ids) as { payload_json: string }[];
  const byId = new Map(
    offerRows.map((r) => {
      const product = JSON.parse(r.payload_json) as SourceProduct;
      return [offerId(product), product] as const;
    }),
  );
  const products = ids.map((id) => byId.get(id)).filter((p): p is SourceProduct => Boolean(p));
  return { products, meta: JSON.parse(row.meta_json) as Record<string, unknown> };
}

export function writeSearchCache(
  db: Sql,
  cacheKey: string,
  q: string,
  retailers: string[],
  category: string | null,
  products: SourceProduct[],
  meta: Record<string, unknown>,
  now = new Date(),
  ttlMs = DEFAULT_TTL_MS,
): void {
  const fetchedAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + ttlMs).toISOString();
  const offerIds: string[] = [];
  const upsert = db.prepare(`
    INSERT INTO shop_offers (
      id, retailer_id, external_id, retailer_name, title, description, brand, category, colour,
      currency, price_cents, original_price_cents, image_url, purchase_url, availability,
      data_class, payload_json, verified_at, fetched_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(retailer_id, external_id) DO UPDATE SET
      title = excluded.title,
      description = excluded.description,
      brand = excluded.brand,
      category = excluded.category,
      colour = excluded.colour,
      currency = excluded.currency,
      price_cents = excluded.price_cents,
      original_price_cents = excluded.original_price_cents,
      image_url = excluded.image_url,
      purchase_url = excluded.purchase_url,
      availability = excluded.availability,
      data_class = excluded.data_class,
      payload_json = excluded.payload_json,
      verified_at = excluded.verified_at,
      fetched_at = excluded.fetched_at
  `);

  for (const product of products) {
    const id = offerId(product);
    offerIds.push(id);
    upsert.run(
      id,
      product.retailerId,
      product.externalId,
      product.retailerName,
      product.title,
      product.description,
      product.brand,
      product.category,
      product.colour,
      product.currency,
      product.priceCents,
      product.originalPriceCents,
      product.imageUrls[0] ?? null,
      product.purchaseUrl,
      product.availability,
      product.dataClass,
      JSON.stringify(product),
      product.verifiedAt,
      fetchedAt,
    );
  }

  db.prepare(`
    INSERT INTO shop_search_cache (cache_key, query_text, retailers_json, category, offer_ids_json, meta_json, fetched_at, expires_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(cache_key) DO UPDATE SET
      offer_ids_json = excluded.offer_ids_json,
      meta_json = excluded.meta_json,
      fetched_at = excluded.fetched_at,
      expires_at = excluded.expires_at
  `).run(
    cacheKey,
    q,
    JSON.stringify(retailers),
    category,
    JSON.stringify(offerIds),
    JSON.stringify(meta),
    fetchedAt,
    expiresAt,
  );
}

export function readOffer(db: Sql, retailerId: string, externalId: string): SourceProduct | null {
  const row = db
    .prepare(`SELECT payload_json FROM shop_offers WHERE retailer_id = ? AND external_id = ?`)
    .get(retailerId, externalId) as { payload_json: string } | undefined;
  if (!row) return null;
  return JSON.parse(row.payload_json) as SourceProduct;
}

export function recordConnectorSuccess(db: Sql, retailerId: string, label: string, limitations: readonly string[], now = new Date()): void {
  const updatedAt = now.toISOString();
  db.prepare(`
    INSERT INTO shop_connector_health (retailer_id, label, mode, last_success_at, last_error_at, last_error, limitations_json, updated_at)
    VALUES (?, ?, 'live', ?, NULL, NULL, ?, ?)
    ON CONFLICT(retailer_id) DO UPDATE SET
      label = excluded.label,
      mode = 'live',
      last_success_at = excluded.last_success_at,
      last_error = NULL,
      limitations_json = excluded.limitations_json,
      updated_at = excluded.updated_at
  `).run(retailerId, label, updatedAt, JSON.stringify(limitations), updatedAt);
}

export function recordConnectorFailure(
  db: Sql,
  retailerId: string,
  label: string,
  reason: string,
  limitations: readonly string[],
  now = new Date(),
): void {
  const updatedAt = now.toISOString();
  db.prepare(`
    INSERT INTO shop_connector_health (retailer_id, label, mode, last_success_at, last_error_at, last_error, limitations_json, updated_at)
    VALUES (?, ?, 'degraded', NULL, ?, ?, ?, ?)
    ON CONFLICT(retailer_id) DO UPDATE SET
      label = excluded.label,
      mode = 'degraded',
      last_error_at = excluded.last_error_at,
      last_error = excluded.last_error,
      limitations_json = excluded.limitations_json,
      updated_at = excluded.updated_at
  `).run(retailerId, label, updatedAt, reason.slice(0, 400), JSON.stringify(limitations), updatedAt);
}

export function listConnectorHealth(db: Sql): ConnectorHealthRow[] {
  const rows = db.prepare(`SELECT * FROM shop_connector_health ORDER BY label ASC`).all() as Array<{
    retailer_id: string;
    label: string;
    mode: string;
    last_success_at: string | null;
    last_error_at: string | null;
    last_error: string | null;
    limitations_json: string;
  }>;
  return rows.map((row) => ({
    retailerId: row.retailer_id,
    label: row.label,
    mode: (row.mode as ConnectorMode) || 'degraded',
    lastSuccessAt: row.last_success_at,
    lastErrorAt: row.last_error_at,
    lastError: row.last_error,
    limitations: JSON.parse(row.limitations_json || '[]') as string[],
  }));
}

export function offerId(product: SourceProduct): string {
  return `${product.retailerId}::${product.externalId}`;
}
