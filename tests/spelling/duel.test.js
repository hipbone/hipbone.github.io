import test from 'node:test';
import assert from 'node:assert/strict';
import { answerDuel, createDuel, duelWinners } from '../../apps/spelling/js/duel.js';

const play = (ids, isRight) => {
  let duel = createDuel(ids);
  while (!duel.done) duel = answerDuel(duel, duel.index, isRight(ids[duel.turn]));
  return duel;
};

test('duel alternates players and ends after 5 questions each', () => {
  const order = [];
  const duel = play(['a', 'b', 'c'], (id) => order.push(id) > 0);
  assert.deepEqual(order.slice(0, 4), ['a', 'b', 'c', 'a']);
  assert.equal(order.length, 15);
  assert.equal(duel.done, true);
});

test('each correct duel answer is exactly 100, no combo', () => {
  assert.deepEqual(play(['a', 'b'], (id) => id === 'a').scores, { a: 500, b: 0 });
});

test('a tie returns every top player', () => {
  assert.deepEqual(duelWinners(play(['a', 'b', 'c'], (id) => id !== 'b')), ['a', 'c']);
});

test('a second tap with the same index is ignored', () => {
  const once = answerDuel(createDuel(['a', 'b']), 0, true);
  assert.equal(answerDuel(once, 0, true), once);
});
