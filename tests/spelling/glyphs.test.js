import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEVELS } from '../../apps/spelling/js/config.js';
import { hasAllGlyphs } from '../../apps/spelling/js/glyphs.js';

test('knows which syllables the game font can draw', () => {
  assert.equal(hasAllGlyphs('됐다, 뵈요 OK!'), true);
  assert.equal(hasAllGlyphs('됬다'), false);
});

// A word drawn in a fallback font would give the answer away.
test('every word rain word can be drawn in the game font', () => {
  for (const { id } of LEVELS) {
    const url = new URL(`../../apps/spelling/data/${id}.json`, import.meta.url);
    for (const word of JSON.parse(readFileSync(url, 'utf8')).words) {
      assert.ok(hasAllGlyphs(word.right + word.wrong), `${word.id}: ${word.right} / ${word.wrong}`);
    }
  }
});
