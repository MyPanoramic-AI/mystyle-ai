import assert from 'node:assert/strict';
import test from 'node:test';
import { isAllowedRemoteGarmentHost, remoteGarmentUrlAllowed } from '../src/tryon/garmentHosts.js';

test('allows SA retailer / Shopify image hosts and rejects stock photo hosts', () => {
  assert.equal(isAllowedRemoteGarmentHost('images.unsplash.com'), false);
  assert.equal(isAllowedRemoteGarmentHost('plus.unsplash.com'), false);
  assert.equal(isAllowedRemoteGarmentHost('cdn.shopify.com'), true);
  assert.equal(isAllowedRemoteGarmentHost('cdn.takealot.com'), true);
  assert.equal(isAllowedRemoteGarmentHost('www.woolworths.co.za'), true);
  assert.equal(isAllowedRemoteGarmentHost('images.woolworths.co.za'), true);
  assert.equal(isAllowedRemoteGarmentHost('superbalist.com'), true);
  assert.equal(isAllowedRemoteGarmentHost('evil.example.com'), false);
});

test('remoteGarmentUrlAllowed requires https and an allowed host', () => {
  assert.equal(
    remoteGarmentUrlAllowed(new URL('https://cdn.shopify.com/s/files/1/0854/9947/8299/files/EDG1908260892.jpg')),
    true,
  );
  assert.equal(remoteGarmentUrlAllowed(new URL('http://cdn.shopify.com/x.jpg')), false);
  assert.equal(remoteGarmentUrlAllowed(new URL('https://attacker.example/x.jpg')), false);
});
