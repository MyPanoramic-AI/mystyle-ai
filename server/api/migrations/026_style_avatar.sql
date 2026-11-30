-- Reusable styling avatar baked from private profile photographs.
-- Look visualizations and Fitting Room prefer this identity asset over raw slots.

ALTER TABLE customer_profiles ADD COLUMN style_avatar_media_id TEXT;
