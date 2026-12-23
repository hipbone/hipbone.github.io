import test from 'node:test';
import assert from 'node:assert/strict';
import { answerRound, createRound, retryBoss } from '../../apps/spelling/js/round.js';

const play = (answers, start = createRound()) =>
  answers.reduce((round, correct) => answerRound(round, round.index, correct), start);
const times = (n, value) => Array(n).fill(value);

test('boss starts after 5 answers even when all were wrong', () => {
  assert.equal(play(times(4, false)).phase, 'walk');
  const round = play(times(5, false));
  assert.equal(round.phase, 'boss');
  assert.equal(round.bossMisses, 0);
});

test('5 boss hits win; a perfect run reaches combo 10', () => {
  assert.equal(play(times(9, true)).phase, 'boss');
  const round = play(times(10, true));
  assert.equal(round.phase, 'won');
  assert.equal(round.combo, 10);
  assert.equal(round.lastGain, 200);
});

test('3 boss misses lose and lastGain is 0, never negative', () => {
  const round = play([...times(5, true), true, true, false, false, false]);
  assert.equal(round.phase, 'lost');
  assert.equal(round.combo, 0);
  assert.equal(round.lastGain, 0);
});

test('a second tap with the same index is ignored', () => {
  const once = answerRound(createRound(), 0, true);
  assert.equal(answerRound(once, 0, true), once);
});

test('answers after the end are ignored', () => {
  const won = play(times(10, true));
  assert.equal(answerRound(won, won.index, true), won);
});

test('retryBoss keeps index and resets hits, misses and combo', () => {
  const lost = play([...times(5, true), true, false, false, false]);
  const retry = retryBoss(lost);
  assert.deepEqual(
    [retry.phase, retry.index, retry.bossHits, retry.bossMisses, retry.combo],
    ['boss', 9, 0, 0, 0]
  );
  const running = createRound();
  assert.equal(retryBoss(running), running);
});
