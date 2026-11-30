-- Preference for dresses / skirts so stylist and shop can avoid recommending them when unwanted.

ALTER TABLE customer_profiles ADD COLUMN dress_preference TEXT;
