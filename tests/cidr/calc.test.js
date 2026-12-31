import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_PAIRS, MAX_ROWS, analyze, cidrText, cloudHosts, findOverlaps, parseCidr, parseList, parseSaved,
  specialLabels, split, splitPrefixes, toCsv,
} from '../../apps/cidr/calc.js';

const labels = (text) => specialLabels(parseCidr(text)).map(({ name, isPartial }) => `${name}${isPartial ? ' 일부' : ''}`);
const pairs = (text) => findOverlaps(parseList(text).blocks).pairs
  .map(({ outer, inner }) => `${cidrText(outer)}@${outer.line} ${cidrText(inner)}@${inner.line}`);

test('analysis example from the draft', () => {
  assert.deepEqual(analyze(parseCidr('10.20.0.0/22')), {
    network: '10.20.0.0', broadcast: '10.20.3.255', first: '10.20.0.1', last: '10.20.3.254',
    netmask: '255.255.252.0', wildcard: '0.0.3.255', hosts: 1022, total: 1024,
  });
});
test('/31 and /32 have no network or broadcast address', () => {
  const p2p = analyze(parseCidr('10.0.0.0/31'));
  assert.deepEqual([p2p.network, p2p.broadcast, p2p.first, p2p.last, p2p.hosts], [null, null, '10.0.0.0', '10.0.0.1', 2]);
  const single = analyze(parseCidr('10.0.0.7/32'));
  assert.deepEqual([single.first, single.last, single.hosts, single.netmask], ['10.0.0.7', '10.0.0.7', 1, '255.255.255.255']);
});
test('both ends of the address space', () => {
  const all = analyze(parseCidr('0.0.0.0/0'));
  assert.deepEqual([all.netmask, all.wildcard, all.broadcast, all.total], ['0.0.0.0', '255.255.255.255', '255.255.255.255', 2 ** 32]);
  assert.equal(analyze(parseCidr('255.255.255.0/24')).broadcast, '255.255.255.255');
});
test('host bits are cleared and reported', () => {
  const block = parseCidr(' 10.20.1.5/22 ');
  assert.equal(cidrText(block), '10.20.0.0/22');
  assert.equal(block.isAdjusted, true);
  assert.equal(parseCidr('10.20.0.0/22').isAdjusted, false);
});
test('an address without a prefix is one host', () => {
  assert.equal(cidrText(parseCidr('10.0.0.1')), '10.0.0.1/32');
});
test('bad CIDRs are rejected', () => {
  for (const bad of ['', '10.0.0/8', '256.0.0.0/8', '10.0.0.0/33', '10.0.0.0/', '10.0.0.0/-1', '010.0.0.0/8',
    '10.0.0.0/08', '10.0.0.0 255.0.0.0', '10.0.0.0/8/8', '1e1.0.0.0/8', '::1/128']) {
    assert.equal(parseCidr(bad), null, bad);
  }
});
test('special ranges, whole and partial', () => {
  assert.deepEqual(labels('10.20.0.0/22'), ['사설 RFC1918']);
  assert.deepEqual(labels('172.31.0.0/16'), ['사설 RFC1918']);
  assert.deepEqual(labels('172.32.0.0/16'), []);
  assert.deepEqual(labels('172.0.0.0/8'), ['사설 RFC1918 일부']);
  assert.deepEqual(labels('100.64.0.0/10'), ['공유 주소 RFC6598']);
  assert.deepEqual(labels('169.254.169.254'), ['링크 로컬 RFC3927']);
  assert.deepEqual(labels('127.0.0.1/32'), ['루프백']);
  assert.equal(labels('0.0.0.0/0').length, 4); // the three private ranges share one label
});
test('cloud subnets lose reserved addresses', () => {
  const hosts = (text) => cloudHosts(parseCidr(text)).map(({ hosts: n }) => n);
  assert.deepEqual(hosts('10.20.0.0/22'), [1019, 1020, 1021]);
  assert.deepEqual(hosts('10.0.0.0/28'), [11, 12, 13]);
  assert.deepEqual(hosts('10.0.0.0/29'), [null, 4, null]);
  assert.deepEqual(hosts('10.0.0.0/8'), [null, 2 ** 24 - 4, null]);
  assert.deepEqual(hosts('10.0.0.0/32'), [null, null, null]);
});
test('a list keeps line numbers and reports bad lines', () => {
  const { blocks, badLines } = parseList('# office\n10.0.0.0/8  # comment\n\n  "10.1.0.0/16",\noops\r\n10.2.0.0/16, 10.3.0.0/33');
  assert.deepEqual(blocks.map((block) => [block.line, cidrText(block)]), [[2, '10.0.0.0/8'], [4, '10.1.0.0/16'], [6, '10.2.0.0/16']]);
  assert.deepEqual(badLines, [{ line: 5, text: 'oops' }, { line: 6, text: '10.3.0.0/33' }]);
});
test('overlaps: containment, nesting, duplicates and neighbours', () => {
  assert.deepEqual(pairs('10.20.1.0/24\n10.20.0.0/22\n10.20.4.0/24'), ['10.20.0.0/22@2 10.20.1.0/24@1']);
  assert.deepEqual(pairs('10.0.0.0/8\n10.1.0.0/16\n10.1.1.0/24'),
    ['10.0.0.0/8@1 10.1.0.0/16@2', '10.0.0.0/8@1 10.1.1.0/24@3', '10.1.0.0/16@2 10.1.1.0/24@3']);
  assert.deepEqual(pairs('10.0.0.0/24\n10.0.0.9/24'), ['10.0.0.0/24@1 10.0.0.0/24@2']);
  assert.deepEqual(pairs('10.0.0.0/25\n10.0.0.128/25'), []);
});
test('overlaps match a brute-force comparison', () => {
  let seed = 7;
  const random = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
  const text = Array.from({ length: 200 }, () => `10.0.${random(8)}.${random(256)}/${20 + random(13)}`).join('\n');
  const { blocks } = parseList(text);
  let expected = 0;
  blocks.forEach((a, i) => blocks.slice(i + 1).forEach((b) => {
    if (a.base < b.base + b.size && b.base < a.base + a.size) expected += 1;
  }));
  const result = findOverlaps(blocks);
  assert.ok(expected > 0);
  assert.equal(result.count, expected);
  assert.equal(result.pairs.length, Math.min(expected, MAX_PAIRS));
});
test('many duplicates are counted but not all listed', () => {
  const result = findOverlaps(parseList('10.0.0.0/8\n'.repeat(300)).blocks);
  assert.equal(result.count, (300 * 299) / 2);
  assert.equal(result.pairs.length, MAX_PAIRS);
});
test('split lists every subnet', () => {
  assert.deepEqual(split(parseCidr('10.20.0.0/22'), 24).map(cidrText),
    ['10.20.0.0/24', '10.20.1.0/24', '10.20.2.0/24', '10.20.3.0/24']);
  assert.equal(cidrText(split(parseCidr('255.255.255.0/24'), 32).at(-1)), '255.255.255.255/32');
});
test('split sizes stay within the row limit', () => {
  assert.deepEqual(splitPrefixes(parseCidr('10.0.0.0/30')), [31, 32]);
  assert.deepEqual(splitPrefixes(parseCidr('10.0.0.0/32')), []);
  const block = parseCidr('10.0.0.0/8');
  assert.equal(split(block, splitPrefixes(block).at(-1)).length, MAX_ROWS);
});
test('CSV has a header and one row per subnet', () => {
  assert.equal(toCsv(split(parseCidr('10.0.0.0/30'), 31)), [
    'cidr,first_host,last_host,hosts,netmask',
    '10.0.0.0/31,10.0.0.0,10.0.0.1,2,255.255.255.254',
    '10.0.0.2/31,10.0.0.2,10.0.0.3,2,255.255.255.254',
  ].join('\n'));
});
test('broken saved data falls back safely', () => {
  const empty = { isOn: true, recent: [] };
  for (const bad of [null, '{oops', 'null', '[]', '3', '{"recent":"x"}']) assert.deepEqual(parseSaved(bad), empty, String(bad));
  assert.deepEqual(parseSaved('{"isOn":true,"recent":["10.0.0.0/8",3,"<b>","10.0.0.0/8"]}'), { isOn: true, recent: ['10.0.0.0/8'] });
  assert.deepEqual(parseSaved('{"isOn":false,"recent":["10.0.0.0/8"]}'), { isOn: false, recent: [] });
});
