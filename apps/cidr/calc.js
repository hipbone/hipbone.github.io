// Everything that works without a screen, so Node can test it.
// A block is { base, prefix, size }: its first address as a number, its prefix length and its address count.
// Plain arithmetic is used instead of bit operators, which turn addresses from 128.0.0.0 up into negative numbers.

export const MAX_ROWS = 4096; // more table rows than this would freeze the page
export const MAX_PAIRS = 500;
export const MAX_RECENT = 10;

const SPECIAL_RANGES = [
  ['사설 RFC1918', ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16']],
  ['공유 주소 RFC6598', ['100.64.0.0/10']],
  ['링크 로컬 RFC3927', ['169.254.0.0/16']],
  ['루프백', ['127.0.0.0/8']],
].map(([name, cidrs]) => ({ name, blocks: cidrs.map(parseCidr) }));

/**
 * Addresses each cloud reserves per subnet, and the subnet sizes it is documented to allow.
 * AWS: https://docs.aws.amazon.com/vpc/latest/userguide/vpc-ip-addressing.html
 * GCP: https://docs.cloud.google.com/vpc/docs/subnets (primary range)
 * Tencent: https://www.tencentcloud.com/document/product/215/31804 (reserved) and 35529 (VPC sizes).
 *   Its smallest subnet is not documented, so the smallest VPC (/28) is used as the limit.
 */
const CLOUDS = [
  { name: 'AWS', reserved: 5, largest: 16, smallest: 28, otherwise: '만들 수 없는 크기' },
  { name: 'GCP', reserved: 4, largest: 4, smallest: 29, otherwise: '만들 수 없는 크기' },
  { name: 'Tencent', reserved: 3, largest: 12, smallest: 28, otherwise: '가능한 크기인지 확인 필요' },
];

/** Reads '10.0.0.0/8', or a lone address as /32. Returns null when it is not valid. */
export function parseCidr(text) {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?:\/(\d{1,2}))?$/.exec(text.trim());
  if (!match) return null;
  const parts = match.slice(1).filter((part) => part !== undefined);
  if (parts.some((part) => part.length > 1 && part.startsWith('0'))) return null; // some tools read 010 as octal 8
  const [a, b, c, d, prefix = 32] = parts.map(Number);
  if ([a, b, c, d].some((octet) => octet > 255) || prefix > 32) return null;
  const address = ((a * 256 + b) * 256 + c) * 256 + d;
  const size = 2 ** (32 - prefix);
  const base = address - (address % size);
  return { base, prefix, size, isAdjusted: base !== address };
}

export function ipText(address) {
  return [2 ** 24, 2 ** 16, 2 ** 8, 1].map((unit) => Math.floor(address / unit) % 256).join('.');
}

export const cidrText = ({ base, prefix }) => `${ipText(base)}/${prefix}`;

const contains = (outer, inner) => outer.base <= inner.base && inner.base + inner.size <= outer.base + outer.size;

export function analyze({ base, prefix, size }) {
  const end = base + size - 1;
  const isTiny = prefix >= 31; // /31 is a point-to-point link and /32 a single host: every address is usable
  return {
    network: isTiny ? null : ipText(base),
    broadcast: isTiny ? null : ipText(end),
    first: ipText(isTiny ? base : base + 1),
    last: ipText(isTiny ? end : end - 1),
    netmask: ipText(2 ** 32 - size),
    wildcard: ipText(size - 1),
    hosts: isTiny ? size : size - 2,
    total: size,
  };
}

/** isPartial: only some of the block's addresses are special, as with 172.0.0.0/8. */
export function specialLabels(block) {
  return SPECIAL_RANGES.flatMap(({ name, blocks }) => {
    if (blocks.some((special) => contains(special, block))) return [{ name, isPartial: false }];
    if (blocks.some((special) => contains(block, special))) return [{ name, isPartial: true }];
    return [];
  });
}

/** Usable addresses if the block were a cloud subnet. hosts is null outside the documented sizes. */
export function cloudHosts({ prefix, size }) {
  return CLOUDS.map(({ name, reserved, largest, smallest, otherwise }) => {
    const isAllowed = prefix >= largest && prefix <= smallest;
    return { name, hosts: isAllowed ? size - reserved : null, note: isAllowed ? '' : otherwise };
  });
}

/** One CIDR per line. Also takes comma-separated or quoted values and # comments, as pasted from config files. */
export function parseList(text) {
  const blocks = [];
  const badLines = [];
  text.split('\n').forEach((content, index) => {
    const line = index + 1;
    for (const part of content.replace(/#.*/, '').split(',')) {
      const value = part.replace(/["']/g, '').trim();
      if (value === '') continue;
      const block = parseCidr(value);
      if (block) blocks.push({ ...block, line });
      else badLines.push({ line, text: value });
    }
  });
  return { blocks, badLines };
}

/**
 * Two CIDR blocks either nest or do not touch at all. Sorted by address with larger blocks first,
 * the open stack always holds exactly the blocks that contain the current one.
 */
export function findOverlaps(blocks) {
  const sorted = blocks.toSorted((a, b) => a.base - b.base || a.prefix - b.prefix || a.line - b.line);
  const open = [];
  const pairs = [];
  let count = 0;
  for (const inner of sorted) {
    while (open.length > 0 && !contains(open.at(-1), inner)) open.pop();
    count += open.length;
    for (const outer of open.slice(0, MAX_PAIRS - pairs.length)) pairs.push({ outer, inner });
    open.push(inner);
  }
  return { count, pairs };
}

/** Prefix lengths the block can be split into without exceeding MAX_ROWS. */
export function splitPrefixes({ prefix }) {
  const longest = Math.min(32, prefix + Math.log2(MAX_ROWS));
  return Array.from({ length: longest - prefix }, (_, i) => prefix + 1 + i);
}

export function split({ base, prefix }, newPrefix) {
  const size = 2 ** (32 - newPrefix);
  return Array.from({ length: 2 ** (newPrefix - prefix) }, (_, i) => ({ base: base + i * size, prefix: newPrefix, size }));
}

export function toCsv(blocks) {
  const rows = blocks.map((block) => {
    const { first, last, hosts, netmask } = analyze(block);
    return [cidrText(block), first, last, hosts, netmask].join(',');
  });
  return ['cidr,first_host,last_host,hosts,netmask', ...rows].join('\n');
}

/** Reads the saved recent list. Anything broken is dropped. */
export function parseSaved(text) {
  let saved;
  try {
    saved = JSON.parse(text);
  } catch {
    saved = null;
  }
  const isOn = saved?.isOn !== false;
  const list = isOn && Array.isArray(saved?.recent) ? saved.recent : [];
  const valid = list.filter((item) => typeof item === 'string' && parseCidr(item));
  return { isOn, recent: [...new Set(valid)].slice(0, MAX_RECENT) };
}
