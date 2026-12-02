import assert from 'node:assert/strict';
import test from 'node:test';
import {
  departmentFromSearchQuery,
  detectProductAudience,
  inferAudienceFromMerchandising,
  productAllowedForDepartment,
} from '../src/shop/productAudience.js';
import type { SourceProduct } from '../src/shop/types.js';

function product(partial: Partial<SourceProduct> & Pick<SourceProduct, 'title'>): SourceProduct {
  return {
    externalId: partial.externalId ?? 'x',
    retailerId: partial.retailerId ?? 'edgars',
    retailerName: partial.retailerName ?? 'Edgars',
    title: partial.title,
    description: partial.description ?? null,
    brand: partial.brand ?? null,
    category: partial.category ?? null,
    subcategory: partial.subcategory ?? null,
    audience: partial.audience ?? null,
    colour: partial.colour ?? null,
    currency: 'ZAR',
    priceCents: 19900,
    originalPriceCents: null,
    saleStatus: null,
    imageUrls: partial.imageUrls ?? ['https://example.com/a.jpg'],
    purchaseUrl: partial.purchaseUrl ?? 'https://www.edgars.co.za/products/x',
    availability: 'in_stock',
    deliveryNote: null,
    verifiedAt: null,
    affiliateStatus: 'none',
    permissionNote: null,
    attributionNote: null,
    variants: [],
    dataClass: 'live_storefront',
  };
}

test('inferAudienceFromMerchandising reads Edgars Men/Women tags', () => {
  assert.equal(
    inferAudienceFromMerchandising({
      tags: 'Clearance26, Fashion, Formal, Men, Online Only Deal',
      title: 'Short Sleeve Basic Shirt - Light Grey',
      productType: 'Shirts',
    }),
    'men',
  );
  assert.equal(
    inferAudienceFromMerchandising({
      tags: ['Clothing', 'Fashion', 'Women', 'welcome10'],
      title: 'Classic Formal Shirt - White',
      productType: 'Tops & T-Shirts',
    }),
    'women',
  );
});

test('productAllowedForDepartment drops tagged menswear for women', () => {
  const mensShirt = product({
    title: 'Short Sleeve Basic Shirt - Light Grey',
    audience: 'men',
    description: 'Tags: Fashion, Formal, Men',
  });
  assert.equal(detectProductAudience(mensShirt), 'men');
  assert.equal(productAllowedForDepartment(mensShirt, 'women'), false);
  assert.equal(productAllowedForDepartment(mensShirt, 'men'), true);
});

test('departmentFromSearchQuery detects women Discover queries', () => {
  assert.equal(departmentFromSearchQuery('women casual charcoal dress top'), 'women');
  assert.equal(departmentFromSearchQuery("men's chino trousers"), 'men');
  assert.equal(departmentFromSearchQuery('black midi dress'), null);
});
