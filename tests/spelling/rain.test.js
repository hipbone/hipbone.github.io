import test from 'node:test';
import assert from 'node:assert/strict';
import { createRain, fallMs, tapDrop, tickRain } from '../../apps/spelling/js/rain.js';

const words = Array.from({ length: 12 }, (_, i) => ({ id: `w${i}`, right: `right${i}`, wrong: `wrong${i}` }));
const rainOf = (wrong, level = 'e1') => createRain({ words, level, rng: () => (wrong ? 0.1 : 0.9) });
const run = (rain, ms) => {
  for (let t = 0; t < ms; t += 100) rain = tickRain(rain, 100);
  return rain;
};

test('popping a wrong word adds 50 points and one pop', () => {
  const rain = run(rainOf(true), 100);
  assert.equal(rain.drops[0].text, rain.drops[0].word.wrong);
  const after = tapDrop(rain, rain.drops[0].id);
  assert.deepEqual([after.score, after.pops, after.lives, after.drops.length], [50, 1, 3, 0]);
});

test('tapping a right word costs a life and is listed in missed', () => {
  const rain = run(rainOf(false), 100);
  assert.equal(rain.drops[0].text, rain.drops[0].word.right);
  const after = tapDrop(rain, rain.drops[0].id);
  assert.deepEqual([after.score, after.pops, after.lives], [0, 0, 2]);
  assert.equal(after.missed[0], rain.drops[0].word);
});

test('a wrong word reaching the sea costs a life; a right one does not', () => {
  const missed = run(rainOf(true), 9200);
  assert.deepEqual([missed.lives, missed.missed.length], [2, 1]);
  assert.equal(run(rainOf(false), 9200).lives, 3);
});

test('the third lost life ends the game and later ticks change nothing', () => {
  const over = run(rainOf(true), 20000);
  assert.deepEqual([over.over, over.lives], [true, 0]);
  assert.equal(tickRain(over, 100), over);
});

test('a 60 second gap advances only 100 ms', () => {
  const rain = run(rainOf(true), 1000);
  assert.equal(tickRain(rain, 60000).drops[0].y, tickRain(rain, 100).drops[0].y);
});

test('10 pops shorten the fall time to 0.9x, never below 3500', () => {
  assert.equal(fallMs('e1', 9), 9000);
  assert.equal(fallMs('e1', 10), 8100);
  assert.equal(fallMs('a', 500), 3500);
});

test('tapping an already popped drop changes nothing', () => {
  const rain = run(rainOf(true), 100);
  const popped = tapDrop(rain, rain.drops[0].id);
  assert.equal(tapDrop(popped, rain.drops[0].id), popped);
});

test('every word is used before any word comes back', () => {
  let rain = createRain({ words, level: 'e1', rng: Math.random });
  const order = new Map(); // drop id -> word id
  while (order.size < 12) {
    rain = { ...tickRain(rain, 100), lives: 3 };
    for (const drop of rain.drops) order.set(drop.id, drop.word.id);
  }
  assert.equal(new Set(order.values()).size, 12);
});

test('neighbouring drops never share a lane', () => {
  const rain = run(createRain({ words, level: 'e1', rng: Math.random }), 6500);
  assert.notEqual(rain.drops[0].x, rain.drops[1].x);
});
