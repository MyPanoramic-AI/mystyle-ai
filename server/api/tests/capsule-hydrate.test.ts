import assert from 'node:assert/strict';
import test from 'node:test';
import { everydayCapsule } from '../src/domain/wardrobeBasics.js';
import { hydrateCapsuleFromSelectedStores } from '../src/shop/capsuleHydrate.js';
import { favouriteRetailerIdsFromProfile } from '../src/shop/orchestrator.js';
import type { ShopOrchestrator } from '../src/shop/orchestrator.js';
import type { SourceProduct } from '../src/shop/types.js';

function product(partial: Partial<SourceProduct> & Pick<SourceProduct, 'title' | 'externalId'>): SourceProduct {
  return {
    retailerId: 'woolworths',
    retailerName: 'Woolworths',
    description: null,
    brand: 'Woolworths',
    category: null,
    subcategory: null,
    audience: null,
    colour: null,
    currency: 'ZAR',
    priceCents: 39900,
    originalPriceCents: null,
    saleStatus: null,
    imageUrls: ['https://example.com/p.jpg'],
    purchaseUrl: `https://www.woolworths.co.za/prod/${partial.externalId}`,
    availability: 'in_stock',
    deliveryNote: null,
    verifiedAt: '2026-01-01T00:00:00.000Z',
    affiliateStatus: 'none',
    permissionNote: null,
    attributionNote: null,
    variants: [],
    dataClass: 'live_storefront',
    ...partial,
  };
}

test('favouriteRetailerIdsFromProfile reads top-level and nested lists', () => {
  assert.deepEqual(
    favouriteRetailerIdsFromProfile({ favouriteRetailers: ['Woolworths', 'poetry'] }),
    ['woolworths', 'poetry'],
  );
  assert.deepEqual(
    favouriteRetailerIdsFromProfile({ shopping: { favoriteRetailers: ['Bash'] } }),
    ['bash'],
  );
  assert.deepEqual(favouriteRetailerIdsFromProfile({ favouriteRetailers: [] }), []);
});

test('hydrateCapsuleFromSelectedStores only keeps buyable matches from selected stores', async () => {
  const staples = everydayCapsule({ tops: 'M', shoe: '6' }).slice(0, 3);
  const shop: ShopOrchestrator = {
    async search({ q }) {
      const needle = q.toLowerCase();
      const catalog = [
        product({ externalId: 'tank', title: 'White Ribbed Tank Top', colour: 'White', priceCents: 19900 }),
        product({ externalId: 'black-tank', title: 'Black Ribbed Tank', colour: 'Black', priceCents: 19900 }),
        product({
          externalId: 'tee',
          title: 'White Cotton T-Shirt',
          colour: 'White',
          priceCents: 24900,
          retailerId: 'poetry',
          retailerName: 'Poetry',
          purchaseUrl: 'https://www.poetrystores.co.za/prod/tee',
        }),
      ];
      return {
        products: catalog.filter((row) => {
          const blob = `${row.title} ${row.colour ?? ''}`.toLowerCase();
          return needle.split(/\s+/).filter((part) => part.length > 2).some((part) => blob.includes(part));
        }),
        fromCache: false,
        retailersQueried: ['woolworths', 'poetry'],
        retailersSucceeded: ['woolworths', 'poetry'],
        retailersFailed: [],
        usedDemoFallback: false,
      };
    },
    async getProduct() {
      return null;
    },
    connectors() {
      return [];
    },
    anyLiveHealthy() {
      return true;
    },
  };

  const owned = new Map<string, string>([[staples[0].name, 'ward-1']]);
  const result = await hydrateCapsuleFromSelectedStores(shop, staples, ['woolworths', 'poetry'], owned);
  assert.ok(result.pieces.length >= 1);
  assert.ok(result.pieces.every((piece) => piece.shopAvailable && piece.purchaseUrl));
  assert.ok(result.pieces.every((piece) => piece.retailerId === 'woolworths' || piece.retailerId === 'poetry'));
  const ownedPiece = result.pieces.find((piece) => piece.name === staples[0].name);
  if (ownedPiece) {
    assert.equal(ownedPiece.owned, true);
    assert.equal(ownedPiece.wardrobeItemId, 'ward-1');
  }
});

test('hydrateCapsuleFromSelectedStores asks for retailers when none are selected', async () => {
  const shop = {
    search: async () => {
      throw new Error('should not search');
    },
  } as unknown as ShopOrchestrator;
  const result = await hydrateCapsuleFromSelectedStores(shop, everydayCapsule().slice(0, 2), [], new Map());
  assert.equal(result.pieces.length, 0);
  assert.ok(result.shopNote?.toLowerCase().includes('favourite'));
});

test('hydrateCapsuleFromSelectedStores rejects menswear for a womenswear capsule', async () => {
  const staples = everydayCapsule({
    clothingGender: 'women',
    sizes: { tops: 'M' },
  }).filter((piece) => piece.name === 'White Button-Down Shirt').slice(0, 1);
  assert.equal(staples.length, 1);

  const shop: ShopOrchestrator = {
    async search() {
      return {
        products: [
          product({
            externalId: 'mens-slub',
            title: "Men's Ringspun Slub Button Down Shirt - White",
            colour: 'White',
            audience: 'men',
            priceCents: 89900,
            purchaseUrl: 'https://example.com/men/slub',
          }),
          product({
            externalId: 'womens-blouse',
            title: "Women's White Button-Down Shirt",
            colour: 'White',
            audience: 'women',
            priceCents: 69900,
            purchaseUrl: 'https://example.com/women/blouse',
            imageUrls: ['https://example.com/women.jpg'],
          }),
        ],
        fromCache: false,
        retailersQueried: ['woolworths'],
        retailersSucceeded: ['woolworths'],
        retailersFailed: [],
        usedDemoFallback: false,
      };
    },
    async getProduct() {
      return null;
    },
    connectors() {
      return [];
    },
    anyLiveHealthy() {
      return true;
    },
  };

  const result = await hydrateCapsuleFromSelectedStores(
    shop,
    staples,
    ['woolworths'],
    new Map(),
    { audienceToken: "women's", department: 'women' },
  );
  assert.equal(result.pieces.length, 1);
  assert.equal(result.pieces[0].listingTitle, "Women's White Button-Down Shirt");
  assert.equal(result.pieces[0].purchaseUrl, 'https://example.com/women/blouse');
});

test('hydrateCapsuleFromSelectedStores drops a staple when only menswear is returned for women', async () => {
  const staples = everydayCapsule({ clothingGender: 'women' })
    .filter((piece) => piece.name === 'White Button-Down Shirt')
    .slice(0, 1);
  const shop: ShopOrchestrator = {
    async search() {
      return {
        products: [
          product({
            externalId: 'mens-only',
            title: 'Ringspun Slub Button Down Shirt - White',
            colour: 'White',
            audience: null,
            purchaseUrl: 'https://example.com/men/only',
          }),
        ],
        fromCache: false,
        retailersQueried: ['woolworths'],
        retailersSucceeded: ['woolworths'],
        retailersFailed: [],
        usedDemoFallback: false,
      };
    },
    async getProduct() {
      return null;
    },
    connectors() {
      return [];
    },
    anyLiveHealthy() {
      return true;
    },
  };

  const result = await hydrateCapsuleFromSelectedStores(
    shop,
    staples,
    ['woolworths'],
    new Map(),
    { department: 'women' },
  );
  assert.equal(result.pieces.length, 0);
});
