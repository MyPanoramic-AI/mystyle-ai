import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { migrate, openDatabase } from '../src/db.js';
import { createTakealotConnector } from '../src/shop/adapters/takealot.js';
import { createGenericStorefrontConnector } from '../src/shop/adapters/generic.js';
import { createLiveConnectors } from '../src/shop/adapters/index.js';
import { createShopOrchestrator } from '../src/shop/orchestrator.js';
import { extractEmbeddedProductHints, zarToCents, dedupeProducts } from '../src/shop/parse.js';
import { mapSourceToUiProduct, mergeOffersByTitle } from '../src/shop/mapProduct.js';
import { SA_RETAILER_REGISTRY } from '../src/shop/retailers.js';
import type { SourceProduct } from '../src/shop/types.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.join(here, '../migrations');

describe('shop live catalogue', () => {
  it('registers all 33 retailers across bash, woolworths, and independent families', () => {
    assert.equal(SA_RETAILER_REGISTRY.length, 33);
    assert.equal(SA_RETAILER_REGISTRY.filter((r) => r.family === 'bash').length, 9);
    assert.equal(SA_RETAILER_REGISTRY.filter((r) => r.family === 'woolworths').length, 3);
    assert.equal(createLiveConnectors().length, 33);
  });

  it('normalises ZAR prices and dedupes purchase URLs', () => {
    assert.equal(zarToCents('R 1,299.00'), 129900);
    assert.equal(zarToCents(199.5), 19950);
    const products = dedupeProducts([
      {
        externalId: '1',
        retailerId: 'bash',
        retailerName: 'Bash',
        title: 'A',
        description: null,
        brand: null,
        category: null,
        subcategory: null,
        audience: null,
        colour: null,
        currency: 'ZAR',
        priceCents: 10000,
        originalPriceCents: null,
        saleStatus: null,
        imageUrls: [],
        purchaseUrl: 'https://bash.com/p/1',
        availability: null,
        deliveryNote: null,
        verifiedAt: null,
        affiliateStatus: 'none',
        permissionNote: null,
        attributionNote: null,
        variants: [],
        dataClass: 'live_storefront',
      },
      {
        externalId: '2',
        retailerId: 'bash',
        retailerName: 'Bash',
        title: 'B',
        description: null,
        brand: null,
        category: null,
        subcategory: null,
        audience: null,
        colour: null,
        currency: 'ZAR',
        priceCents: 20000,
        originalPriceCents: null,
        saleStatus: null,
        imageUrls: [],
        purchaseUrl: 'https://bash.com/p/1',
        availability: null,
        deliveryNote: null,
        verifiedAt: null,
        affiliateStatus: 'none',
        permissionNote: null,
        attributionNote: null,
        variants: [],
        dataClass: 'live_storefront',
      },
    ]);
    assert.equal(products.length, 1);
  });

  it('parses JSON-LD product fixtures without inventing prices', () => {
    const html = readFileSync(path.join(here, 'fixtures/jsonld-search.html'), 'utf8');
    const products = extractEmbeddedProductHints(html, {
      retailerId: 'poetry',
      retailerName: 'Poetry',
      baseUrl: 'https://www.poetrystores.co.za',
      now: '2026-01-01T00:00:00.000Z',
      limit: 5,
    });
    assert.equal(products.length, 1);
    assert.equal(products[0].title, 'Linen Blazer');
    assert.equal(products[0].priceCents, 129900);
    assert.ok(products[0].purchaseUrl?.includes('linen-blazer'));
  });

  it('maps Takealot search JSON fixture into SourceProduct', async () => {
    const payload = readFileSync(path.join(here, 'fixtures/takealot-search.json'), 'utf8');
    const fetchImpl: typeof fetch = async () =>
      new Response(payload, { status: 200, headers: { 'content-type': 'application/json' } });
    const connector = createTakealotConnector(fetchImpl);
    const products = await connector.search('black dress');
    assert.equal(products.length, 1);
    assert.equal(products[0].retailerId, 'takealot');
    assert.equal(products[0].priceCents, 59900);
    assert.ok(products[0].purchaseUrl?.includes('PLID94928735'));
    assert.equal(
      products[0].imageUrls[0],
      'https://media.takealot.com/covers_images/abc123/s-pdpxl.file',
    );
  });

  it('generic adapter uses HTML fixture when JSON endpoints fail', async () => {
    const html = readFileSync(path.join(here, 'fixtures/jsonld-search.html'), 'utf8');
    const fetchImpl: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('.json') || url.includes('/api/search')) {
        return new Response('not found', { status: 404 });
      }
      return new Response(html, { status: 200, headers: { 'content-type': 'text/html' } });
    };
    const connector = createGenericStorefrontConnector(
      {
        id: 'poetry',
        name: 'Poetry',
        storefrontUrl: 'https://www.poetrystores.co.za',
        family: 'independent',
        searchPath: '/search?q=',
      },
      fetchImpl,
    );
    const products = await connector.search('blazer');
    assert.equal(products.length, 1);
    assert.equal(products[0].title, 'Linen Blazer');
  });

  it('orchestrator fans out, caches, and respects favourite retailer filter', async () => {
    const db = openDatabase(':memory:');
    migrate(db, migrationsDir);
    const fetchImpl: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('api.takealot.com')) {
        const payload = readFileSync(path.join(here, 'fixtures/takealot-search.json'), 'utf8');
        return new Response(payload, { status: 200, headers: { 'content-type': 'application/json' } });
      }
      return new Response('blocked', { status: 503 });
    };
    const shop = createShopOrchestrator(db, fetchImpl);
    const first = await shop.search({
      q: 'black dress',
      retailers: ['takealot'],
      category: null,
      page: 1,
      pageSize: 12,
    });
    assert.equal(first.retailersSucceeded.includes('takealot'), true);
    assert.ok(first.products.length >= 1);
    assert.equal(first.fromCache, false);

    const second = await shop.search({
      q: 'black dress',
      retailers: ['takealot'],
      category: null,
      page: 1,
      pageSize: 12,
    });
    assert.equal(second.fromCache, true);

    const ui = mergeOffersByTitle(first.products.map(mapSourceToUiProduct));
    assert.equal(ui[0].isLiveOffer, true);
    assert.equal(ui[0].dataQualityState === 'Verified Offer' || ui[0].dataQualityState === 'Price Needs Confirmation', true);
  });

  it('maps verified offers with purchase URL + image + price', () => {
    const source: SourceProduct = {
      externalId: 'x1',
      retailerId: 'bash',
      retailerName: 'Bash',
      title: 'Tee',
      description: null,
      brand: null,
      category: 'Tops',
      subcategory: null,
      audience: null,
      colour: 'White',
      currency: 'ZAR',
      priceCents: 19900,
      originalPriceCents: null,
      saleStatus: null,
      imageUrls: ['https://example.com/t.jpg'],
      purchaseUrl: 'https://bash.com/p/x1',
      availability: 'in_stock',
      deliveryNote: null,
      verifiedAt: '2026-01-01T00:00:00.000Z',
      affiliateStatus: 'none',
      permissionNote: null,
      attributionNote: null,
      variants: [],
      dataClass: 'live_storefront',
    };
    const ui = mapSourceToUiProduct(source);
    assert.equal(ui.dataQualityState, 'Verified Offer');
    assert.equal(ui.demoPriceZar, 199);
    assert.ok(ui.id.startsWith('live:bash:'));
  });
});
