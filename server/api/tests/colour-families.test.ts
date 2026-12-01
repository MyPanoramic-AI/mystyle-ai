import assert from 'node:assert/strict';
import test from 'node:test';
import {
  colourMatchesFamily,
  expandColourLabels,
  resolveColourFamily,
} from '../src/domain/colourFamilies.js';

test('resolveColourFamily maps legacy swatches and plain families', () => {
  assert.equal(resolveColourFamily('Blue'), 'Blue');
  assert.equal(resolveColourFamily('Black'), 'Black');
  assert.equal(resolveColourFamily('White'), 'White');
  assert.equal(resolveColourFamily('Pure White'), 'White');
  assert.equal(resolveColourFamily('Navy Blue'), 'Blue');
  assert.equal(resolveColourFamily('Forest Emerald'), 'Green');
  assert.equal(resolveColourFamily('None'), null);
});

test('expandColourLabels opens all shades of a family', () => {
  const blue = expandColourLabels(['Blue']);
  assert.ok(blue.includes('blue'));
  assert.ok(blue.includes('navy'));
  assert.ok(blue.includes('sky'));
  assert.ok(blue.includes('denim'));

  const black = expandColourLabels(['Black']);
  assert.ok(black.includes('black'));
});

test('colourMatchesFamily treats any shade as a match', () => {
  assert.equal(colourMatchesFamily('Navy', ['Blue']), true);
  assert.equal(colourMatchesFamily('Black', ['Black']), true);
  assert.equal(colourMatchesFamily('Forest Green', ['Green']), true);
  assert.equal(colourMatchesFamily('Mustard Yellow', ['Yellow']), true);
  assert.equal(colourMatchesFamily('Cream/Ivory', ['Cream / Ivory']), true);
  assert.equal(colourMatchesFamily('Red', ['Blue']), false);
});
