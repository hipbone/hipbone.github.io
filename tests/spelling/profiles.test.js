import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanName, createProfile, findRewards, giveGift, isGiftReady, isIslandOpen, ranked, recordAnswer, recordBossWin,
  recordCombo, recordDuel, recordRain, setGift,
} from '../../apps/spelling/js/profiles.js';

const sky = () => createProfile({ id: '1', name: '하늘', avatar: 'hieut', level: 'e2' });
const question = { id: 'q1', point: 'p1' };
const islands = [{ id: 'i1' }, { id: 'i2' }, { id: 'i3' }];

test('a wrong answer never lowers the score and remembers the point', () => {
  const before = recordAnswer(sky(), question, true, 100);
  const after = recordAnswer(before, { id: 'q2', point: 'p2' }, false, 0);
  assert.equal(after.score, 100);
  assert.deepEqual(after.wrongPoints, ['p2']);
  assert.deepEqual(after.seen, { q1: 1, q2: 2 });
  assert.deepEqual(recordAnswer(after, { id: 'q3', point: 'p2' }, false, 0).wrongPoints, ['p2']);
});

test('a later right answer clears the point from wrongPoints', () => {
  const missed = recordAnswer(sky(), question, false, 0);
  assert.deepEqual(recordAnswer(missed, question, true, 100).wrongPoints, []);
});

test('every boss win gives a sticker, but an island is cleared once', () => {
  const twice = recordBossWin(recordBossWin(sky(), 'e2', 'i1'), 'e2', 'i1');
  assert.equal(twice.stickers.length, 2);
  assert.deepEqual(twice.cleared, { e2: ['i1'] });
});

test('only the first island is open; clearing it opens the next', () => {
  assert.deepEqual([0, 1, 2].map((i) => isIslandOpen(sky(), islands, i)), [true, false, false]);
  const cleared = recordBossWin(sky(), 'e2', 'i1');
  assert.deepEqual([0, 1, 2].map((i) => isIslandOpen(cleared, islands, i)), [true, true, false]);
});

test('a mission gives its sticker only once', () => {
  assert.equal(recordCombo(sky(), 9).stickers.length, 0);
  const done = recordCombo(recordCombo(sky(), 10), 11);
  assert.deepEqual([done.missions, done.stickers.length], [['combo10'], 1]);
});

test('rain pops add up over games to reach the 30 mission', () => {
  const first = recordRain(sky(), { pops: 20, score: 1000 });
  assert.deepEqual([first.score, first.missions], [1000, []]);
  const second = recordRain(first, { pops: 10, score: 500 });
  assert.deepEqual([second.rainPops, second.missions, second.score], [30, ['rain30'], 1500]);
});

test('a duel adds its score and completes the first-duel mission', () => {
  const done = recordDuel(sky(), 300);
  assert.deepEqual([done.score, done.missions], [300, ['duel1']]);
});

test('giving the gift resets progress to 0 and keeps stickers', () => {
  let p = setGift(sky(), { name: '아이스크림', need: 2 });
  p = recordBossWin(p, 'e2', 'i1');
  assert.equal(isGiftReady(p), false);
  p = recordBossWin(p, 'e2', 'i2');
  assert.equal(isGiftReady(p), true);
  p = giveGift(p);
  assert.deepEqual([p.gift.got, p.stickers.length, isGiftReady(p)], [0, 2, false]);
  assert.equal(isGiftReady(sky()), false);
});

test('changing the gift keeps the progress', () => {
  const p = recordBossWin(setGift(sky(), { name: '책', need: 5 }), 'e2', 'i1');
  assert.deepEqual(setGift(p, { name: '공', need: 3 }).gift, { name: '공', need: 3, got: 1 });
});

test('changing level keeps score and stickers', () => {
  const p = recordBossWin(recordAnswer(sky(), question, true, 100), 'e2', 'i1');
  const moved = { ...p, level: 'm' };
  assert.deepEqual([moved.score, moved.stickers.length], [100, 1]);
  assert.equal(isIslandOpen(moved, islands, 1), false);
});

test('ranked puts the highest score first', () => {
  const list = [10, 30, 20].map((score) => ({ ...sky(), score }));
  assert.deepEqual(ranked(list).map((p) => p.score), [30, 20, 10]);
});

test('cleanName', () => {
  assert.equal(cleanName('  하늘 '), '하늘');
  assert.equal(cleanName('   '), null);
  assert.equal(cleanName('가나다라마바사아자'), null);
  assert.equal(cleanName('<b>별</b>'), '<b>별</b>'); // exactly 8 characters, shown as plain text
  assert.equal(cleanName('👨‍👩‍👧하늘'), '👨‍👩‍👧하늘');
});

test('rewards list what is new since an earlier profile', () => {
  const before = setGift(sky(), { name: '아이스크림', need: 1 });
  const after = recordDuel(before, 300);
  assert.deepEqual(findRewards(before, after), { missions: ['첫 번갈아 대결'], giftReady: true });
  assert.deepEqual(findRewards(after, recordDuel(after, 300)), { missions: [], giftReady: false });
});
