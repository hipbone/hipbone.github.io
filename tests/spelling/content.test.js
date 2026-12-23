import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEVELS } from '../../apps/spelling/js/config.js';
import { fillSentence } from '../../apps/spelling/js/content.js';

const contents = LEVELS.map(({ id }) => {
  const url = new URL(`../../apps/spelling/data/${id}.json`, import.meta.url);
  return { file: id, ...JSON.parse(readFileSync(url, 'utf8')) };
});
const questions = contents.flatMap((c) => c.questions);
const isText = (value) => typeof value === 'string' && value.trim() === value && value.length > 0;

test('fillSentence puts the choice in the blank', () => {
  assert.equal(fillSentence({ sentence: '밥을 {}.' }, '먹었다'), '밥을 먹었다.');
});

test('every question has all fields, one {} and different choices', () => {
  for (const q of questions) {
    for (const key of ['id', 'level', 'island', 'point', 'sentence', 'answer', 'wrong', 'explain', 'source']) {
      assert.ok(isText(q[key]), `${q.id}: ${key}`);
    }
    assert.equal(q.sentence.split('{}').length, 2, q.id);
    assert.notEqual(q.answer, q.wrong, q.id);
  }
});

test('ids are unique across all files; level matches the file; island exists', () => {
  const ids = contents.flatMap((c) => [...c.questions, ...c.words].map((item) => item.id));
  assert.equal(new Set(ids).size, ids.length);
  for (const c of contents) {
    assert.equal(c.level, c.file);
    assert.equal(c.islands.length, 5, c.file);
    const islands = new Set(c.islands.map((island) => island.id));
    assert.equal(islands.size, 5, c.file);
    for (const q of c.questions) assert.ok(q.level === c.level && islands.has(q.island), q.id);
  }
});

test('every point has exactly 3 distinct sentences with the same source basis', () => {
  const byPoint = Map.groupBy(questions, (q) => `${q.level}/${q.island}/${q.point}`);
  for (const [point, list] of byPoint) {
    assert.equal(list.length, 3, point);
    assert.equal(new Set(list.map((q) => q.source)).size, 1, point);
  }
  for (const c of contents) {
    const islandOf = new Map();
    for (const q of c.questions) {
      assert.equal(islandOf.get(q.point) ?? q.island, q.island, `${c.level}/${q.point} is on two islands`);
      islandOf.set(q.point, q.island);
    }
  }
});

test('no filled sentence appears twice', () => {
  const seen = new Map();
  for (const q of questions) {
    const text = fillSentence(q, q.answer);
    assert.equal(seen.get(text), undefined, `${q.id} repeats ${seen.get(text)}`);
    seen.set(text, q.id);
  }
});

test('words: right and wrong differ, both unique within a level, source present', () => {
  for (const c of contents) {
    const texts = c.words.flatMap((w) => [w.right, w.wrong]);
    const repeated = texts.filter((text, i) => texts.indexOf(text) !== i);
    assert.deepEqual(repeated, [], c.level);
    for (const w of c.words) {
      for (const key of ['id', 'right', 'wrong', 'explain', 'source']) assert.ok(isText(w[key]), `${w.id}: ${key}`);
    }
  }
});

test('explain is at most 60 characters', () => {
  for (const item of contents.flatMap((c) => [...c.questions, ...c.words])) {
    assert.ok(item.explain.length <= 60, `${item.id}: ${item.explain.length}`);
  }
});
