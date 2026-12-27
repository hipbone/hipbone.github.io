import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RATE_UNITS, SIZE_UNITS, cleanInputs, defaults, evaluate, formatClock, formatDuration, formatRate, parseKst, parseScenarios,
} from '../../apps/transfer/calc.js';

const NOW = Date.UTC(2026, 11, 26, 16, 0); // 2026-12-27 01:00 KST
const base = { ...defaults(NOW), start: '2026-12-27T01:00' };
const HUGE = { ...base, size: 1, rate: 1, rateUnit: 'bps' };

test('spec example', () => {
  const r = evaluate(base);
  assert.equal(Math.round(r.seconds), 27488);
  assert.equal(formatDuration(r.seconds), '7시간 38분');
  assert.equal(formatClock(r.endMs, 'Asia/Seoul'), '2026-12-27 08:38');
  assert.equal(formatClock(r.endMs, 'UTC'), '2026-12-26 23:38');
  assert.equal(formatDuration(r.overSeconds), '2시간 38분');
  assert.equal(formatRate(r.requiredBps), '1.53 Gbps');
});
test('units: decimal, binary, bits and bytes', () => {
  assert.equal(SIZE_UNITS.TB, 1e12);
  assert.equal(SIZE_UNITS.TiB, 1024 ** 4);
  assert.equal(RATE_UNITS['GB/s'], 8 * RATE_UNITS.Gbps);
  const gb = { ...base, size: 1, sizeUnit: 'GB', eff: 100 };
  assert.equal(evaluate(gb).seconds, 8);
  assert.equal(evaluate({ ...gb, rateUnit: 'GB/s' }).seconds, 1);
});
test('rate mode finds the bandwidth for the target time', () => {
  const r = evaluate({ ...base, mode: 'rate', rate: NaN, target: 5 });
  assert.equal(formatRate(r.requiredBps), '1.53 Gbps');
  assert.equal(formatClock(r.endMs, 'Asia/Seoul'), '2026-12-27 06:00');
});
test('finishing exactly at the window end is on time', () => {
  const r = evaluate({ ...base, size: 450, sizeUnit: 'GB', eff: 100, window: 1 });
  assert.ok(r.overSeconds <= 0);
});
test('an empty window gives no verdict', () => {
  const r = evaluate({ ...base, window: null });
  assert.equal(r.overSeconds, null);
  assert.equal(r.requiredBps, null);
});
test('bad input returns a message', () => {
  for (const bad of [{ size: 0 }, { size: NaN }, { rate: -1 }, { eff: 0 }, { eff: 101 },
    { start: '' }, { window: -1 }, { mode: 'rate', target: 0 }]) {
    assert.ok(evaluate({ ...base, ...bad }).error, JSON.stringify(bad));
  }
});
test('an end beyond the Date range is null', () => {
  assert.equal(evaluate({ ...HUGE, size: 1e6 }).endMs, null);
  assert.ok(evaluate(HUGE).seconds > 0);
});
test('durations and rates read naturally', () => {
  assert.deepEqual([0.4, 12, 303, 3600, 93780].map(formatDuration),
    ['1초 미만', '12초', '5분 3초', '1시간', '1일 2시간 3분']);
  assert.deepEqual([500, 1e6, 1e9].map(formatRate), ['500 bps', '1 Mbps', '1 Gbps']);
});
test('parseKst rejects impossible dates', () => {
  assert.equal(parseKst('2026-12-27T01:00'), NOW);
  assert.equal(parseKst('2026-02-30T01:00'), null);
});
test('a broken link keeps the valid fields', () => {
  const got = cleanInputs({ size: '10', sizeUnit: 'XB', eff: '999', window: '' }, NOW);
  assert.deepEqual(got, { ...defaults(NOW), size: 10, window: null });
  assert.equal(cleanInputs({ sizeUnit: 'toString' }, NOW).sizeUnit, 'TiB');
});
test('broken saved data keeps the readable scenarios', () => {
  assert.deepEqual(parseScenarios(null, NOW), []);
  assert.deepEqual(parseScenarios('{oops', NOW), []);
  const saved = JSON.stringify([{ name: 'DB 백업', inputs: base }, null, { name: 3 }]);
  assert.deepEqual(parseScenarios(saved, NOW), [{ name: 'DB 백업', inputs: base }]);
});
test('start plus the shown duration equals the shown end', () => {
  const r = evaluate({ ...base, size: 1.5, sizeUnit: 'TB', eff: 81 }); // 14,814.8 s = 4h 6m 54.8s
  assert.equal(formatDuration(r.seconds), '4시간 7분');
  assert.equal(formatClock(r.endMs, 'Asia/Seoul'), '2026-12-27 05:07');
});
