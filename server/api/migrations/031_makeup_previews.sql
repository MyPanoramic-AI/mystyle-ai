-- Cached face-matched makeup preview images from profile photographs.
ALTER TABLE customer_profiles ADD COLUMN style_avatar_makeup_previews_json TEXT;
