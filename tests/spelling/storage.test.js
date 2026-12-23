import test from 'node:test';
import assert from 'node:assert/strict';
import { createProfile, setGift } from '../../apps/spelling/js/profiles.js';
import {
  emptyState, exportText, KEY, loadState, parseImport, resetPin, saveState,
} from '../../apps/spelling/js/storage.js';

const fakeStorage = (text = null) => ({
  text,
  getItem(key) { return key === KEY ? this.text : null; },
  setItem(key, value) { if (key === KEY) this.text = value; },
});
const brokenStorage = {
  getItem() { throw new Error('blocked'); },
  setItem() { throw new Error('blocked'); },
};
const sample = () => ({
  ...emptyState(),
  guardianPin: '1234',
  profiles: [setGift(createProfile({ id: '1', name: '하늘', avatar: 'hieut', level: 'e2' }), { name: '책', need: 5 })],
});

test('a first visit starts empty', () => {
  assert.deepEqual(loadState(fakeStorage()), { state: emptyState(), status: 'new' });
});

test('saved state is loaded back', () => {
  const storage = fakeStorage();
  assert.equal(saveState(storage, sample()), true);
  assert.deepEqual(loadState(storage), { state: sample(), status: 'ok' });
});

test('export then import returns the same state', () => {
  assert.deepEqual(parseImport(exportText(sample())), { ok: true, state: sample() });
});

test('broken JSON is reported as corrupt and the stored text is untouched', () => {
  const storage = fakeStorage('{"version":1,');
  assert.equal(loadState(storage).status, 'corrupt');
  assert.equal(storage.text, '{"version":1,');
});

test('a storage that throws is reported as unavailable', () => {
  assert.equal(loadState(brokenStorage).status, 'unavailable');
  assert.equal(saveState(brokenStorage, sample()), false);
});

test('import rejects other JSON, a newer version, and profiles with wrong types', () => {
  const change = (patch) => {
    const state = sample();
    Object.assign(state.profiles[0], patch);
    return JSON.stringify(state);
  };
  const bad = [
    'hello', 'null', '[]', '{"a":1}',
    JSON.stringify({ ...sample(), version: 2 }),
    JSON.stringify({ ...sample(), guardianPin: 1234 }),
    change({ score: '100' }), change({ score: -5 }), change({ level: 'x' }), change({ name: '' }),
    change({ seen: null }), change({ seen: { q1: 'x' } }), change({ wrongPoints: [1] }),
    change({ cleared: { e2: 'i1' } }), change({ gift: { name: '책' } }),
  ];
  for (const text of bad) {
    const result = parseImport(text);
    assert.equal(result.ok, false, text);
    assert.ok(result.reason.length > 0);
  }
});

test('resetPin clears the pin and every gift but keeps scores', () => {
  const state = sample();
  state.profiles[0].score = 700;
  const after = resetPin(state);
  assert.deepEqual([after.guardianPin, after.profiles[0].gift, after.profiles[0].score], [null, null, 700]);
});
