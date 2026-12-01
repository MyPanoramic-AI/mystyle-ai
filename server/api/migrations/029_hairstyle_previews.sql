-- Cached face-matched hairstyle preview images + hair traits from profile photos.
ALTER TABLE customer_profiles ADD COLUMN style_avatar_hairstyle_previews_json TEXT;
