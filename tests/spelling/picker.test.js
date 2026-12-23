import test from 'node:test';
import assert from 'node:assert/strict';
import { pickQuestions } from '../../apps/spelling/js/picker.js';

const make = (points, sentences) =>
  Array.from({ length: points }, (_, p) =>
    Array.from({ length: sentences }, (_, s) => ({ id: `p${p}-${s}`, point: `p${p}` }))
  ).flat();

const pick = (options) => pickQuestions({ seen: {}, wrongPoints: [], rng: Math.random, ...options });

test('12 picks from 12 points never repeat a point', () => {
  const picked = pick({ questions: make(12, 3), count: 12 });
  assert.equal(new Set(picked.map((q) => q.point)).size, 12);
});

test('unseen questions come before seen ones', () => {
  const questions = make(12, 3);
  const seen = {};
  let turn = 0;
  for (let round = 0; round < 3; round += 1) {
    for (const q of pick({ questions, count: 12, seen })) {
      assert.equal(seen[q.id], undefined, `${q.id} was repeated too early`);
      seen[q.id] = (turn += 1);
    }
  }
  assert.equal(Object.keys(seen).length, 36);
});

test('a missed point comes first with a different sentence', () => {
  const [first] = pick({ questions: make(12, 3), count: 5, seen: { 'p7-0': 1 }, wrongPoints: ['p7'] });
  assert.equal(first.point, 'p7');
  assert.notEqual(first.id, 'p7-0');
});

test('when everything was seen, the oldest comes first', () => {
  const picked = pick({ questions: make(3, 1), count: 3, seen: { 'p0-0': 9, 'p1-0': 2, 'p2-0': 5 } });
  assert.deepEqual(picked.map((q) => q.id), ['p1-0', 'p2-0', 'p0-0']);
});

test('a small island repeats points instead of failing', () => {
  const picked = pick({ questions: make(2, 3), count: 12 });
  assert.equal(new Set(picked.map((q) => q.id)).size, 6);
  assert.equal(picked.length, 6);
  assert.deepEqual(pick({ questions: [], count: 12 }), []);
});

test('the order changes between rounds', () => {
  const orders = new Set();
  for (let i = 0; i < 10; i += 1) {
    orders.add(pick({ questions: make(12, 1), count: 12 }).map((q) => q.id).join());
  }
  assert.ok(orders.size > 1);
});
