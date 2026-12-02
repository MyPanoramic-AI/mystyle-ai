import assert from 'node:assert/strict';
import test from 'node:test';
import { displayableImageUrl, isStockPhotoUrl } from './stockImages.ts';

test('allows retailer CDN urls that use /images/ in the path', () => {
  const url = 'https://cdn.superbalist.com/images/products/dreamy-soft-longline-cami.jpg';
  assert.equal(isStockPhotoUrl(url), false);
  assert.equal(displayableImageUrl(url), url);
});

test('allows Shopify and Takealot listing images', () => {
  assert.equal(
    isStockPhotoUrl('https://cdn.shopify.com/s/files/1/0123/product.jpg'),
    false,
  );
  assert.equal(
    isStockPhotoUrl('https://media.takealot.com/covers_images/abc/cover_full.jpg'),
    false,
  );
});

test('blocks Unsplash', () => {
  assert.equal(
    isStockPhotoUrl('https://images.unsplash.com/photo-123?auto=format'),
    true,
  );
});

test('blocks app-hosted /capsule and /images paths', () => {
  assert.equal(isStockPhotoUrl('/capsule/white-shirt.jpg'), true);
  assert.equal(isStockPhotoUrl('/images/hero.jpg'), true);
  assert.equal(isStockPhotoUrl('https://mystyle-ai.onrender.com/capsule/x.jpg'), true);
});

test('blocks bundled editorial asset paths', () => {
  assert.equal(
    isStockPhotoUrl('/assets/fashion_date_night_1791978397788.jpg'),
    true,
  );
});

test('allows user blob and data urls', () => {
  assert.equal(isStockPhotoUrl('blob:https://mystyle-ai.onrender.com/abc'), false);
  assert.equal(isStockPhotoUrl('data:image/png;base64,aaa'), false);
});
