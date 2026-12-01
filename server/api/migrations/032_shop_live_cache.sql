CREATE TABLE IF NOT EXISTS shop_offers (
  id TEXT PRIMARY KEY,
  retailer_id TEXT NOT NULL,
  external_id TEXT NOT NULL,
  retailer_name TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  brand TEXT,
  category TEXT,
  colour TEXT,
  currency TEXT,
  price_cents INTEGER,
  original_price_cents INTEGER,
  image_url TEXT,
  purchase_url TEXT,
  availability TEXT,
  data_class TEXT NOT NULL DEFAULT 'live_storefront',
  payload_json TEXT NOT NULL,
  verified_at TEXT,
  fetched_at TEXT NOT NULL,
  UNIQUE (retailer_id, external_id)
);

CREATE INDEX IF NOT EXISTS idx_shop_offers_retailer ON shop_offers (retailer_id);
CREATE INDEX IF NOT EXISTS idx_shop_offers_fetched ON shop_offers (fetched_at);

CREATE TABLE IF NOT EXISTS shop_search_cache (
  cache_key TEXT PRIMARY KEY,
  query_text TEXT NOT NULL,
  retailers_json TEXT NOT NULL,
  category TEXT,
  offer_ids_json TEXT NOT NULL,
  meta_json TEXT NOT NULL,
  fetched_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_shop_search_cache_expires ON shop_search_cache (expires_at);

CREATE TABLE IF NOT EXISTS shop_connector_health (
  retailer_id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  mode TEXT NOT NULL,
  last_success_at TEXT,
  last_error_at TEXT,
  last_error TEXT,
  limitations_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL
);
