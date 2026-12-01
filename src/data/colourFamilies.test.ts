import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  colourMatchesFamily,
  expandColourLabels,
  resolveColourFamily,
  SWATCH_COLORS,
} from './colourFamilies';

describe('colourFamilies', () => {
  it('includes black and white swatches', () => {
    const names = SWATCH_COLORS.map((swatch) => swatch.name);
    assert.ok(names.includes('Black'));
    assert.ok(names.includes('White'));
    assert.ok(names.includes('Blue'));
    assert.ok(names.includes('Yellow'));
    assert.ok(names.includes('Pink'));
    assert.ok(names.includes('Red'));
    assert.ok(names.includes('Green'));
  });

  it('maps legacy labels and expands shades', () => {
    assert.equal(resolveColourFamily('Pure White'), 'White');
    assert.equal(resolveColourFamily('Navy Blue'), 'Blue');
    assert.ok(expandColourLabels(['Blue']).includes('navy'));
  });

  it('matches clothing colours across shades', () => {
    assert.equal(colourMatchesFamily('Navy', ['Blue']), true);
    assert.equal(colourMatchesFamily('Black', ['Black']), true);
    assert.equal(colourMatchesFamily('Forest Green', ['Green']), true);
    assert.equal(colourMatchesFamily('White', ['Yellow']), false);
  });
});
