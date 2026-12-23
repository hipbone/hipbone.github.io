import test from 'node:test';
import assert from 'node:assert/strict';
import { answerPoints, comboBonus, levelFor, pointsForLevel } from '../../apps/spelling/js/scoring.js';

test('combo bonus grows by 20 from the 2nd answer and stops at 100', () => {
  assert.deepEqual([0, 1, 2, 3, 6, 7, 20].map(comboBonus), [0, 0, 20, 40, 100, 100, 100]);
  assert.equal(answerPoints(1), 100);
  assert.equal(answerPoints(3), 140);
});

test('level boundaries follow 250*L*(L-1)', () => {
  assert.deepEqual([0, 499, 500, 1499, 1500, 3000].map(levelFor), [1, 1, 2, 2, 3, 4]);
  assert.equal(pointsForLevel(3), 1500);
});
