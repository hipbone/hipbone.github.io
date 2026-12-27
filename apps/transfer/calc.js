// Everything that works without a screen, so Node can test it.
const HOUR = 3600;
const KST_OFFSET_MS = 9 * HOUR * 1000;

/** Bytes per unit. */
export const SIZE_UNITS = {
  B: 1, KB: 1e3, MB: 1e6, GB: 1e9, TB: 1e12,
  KiB: 1024, MiB: 1024 ** 2, GiB: 1024 ** 3, TiB: 1024 ** 4,
};

/** Bits per second per unit. */
export const RATE_UNITS = {
  bps: 1, Kbps: 1e3, Mbps: 1e6, Gbps: 1e9,
  'B/s': 8, 'KB/s': 8e3, 'MB/s': 8e6, 'GB/s': 8e9,
};

const isPositive = (value) => Number.isFinite(value) && value > 0;

/** What each field accepts. The same rules check typed input, shared links and saved scenarios. */
const isValid = {
  mode: (value) => value === 'time' || value === 'rate',
  size: isPositive,
  sizeUnit: (value) => Object.hasOwn(SIZE_UNITS, value),
  rate: isPositive,
  rateUnit: (value) => Object.hasOwn(RATE_UNITS, value),
  eff: (value) => value >= 1 && value <= 100,
  start: (value) => parseKst(value) !== null,
  window: (value) => value === null || isPositive(value),
  target: isPositive,
};
const NUMBER_FIELDS = ['size', 'rate', 'eff', 'window', 'target'];

export function defaults(nowMs) {
  return {
    mode: 'time',
    size: 2.5,
    sizeUnit: 'TiB',
    rate: 1,
    rateUnit: 'Gbps',
    eff: 80,
    start: new Date(nowMs + KST_OFFSET_MS).toISOString().slice(0, 16),
    window: 5,
    target: 5,
  };
}

/** Reads 'YYYY-MM-DDTHH:mm' as Korean time, wherever the browser is. */
export function parseKst(text) {
  const ms = Date.parse(`${text}:00+09:00`);
  if (Number.isNaN(ms)) return null;
  // Date.parse turns Feb 30 into Mar 2, so check that the date survives a round trip.
  return new Date(ms + KST_OFFSET_MS).toISOString().slice(0, 16) === text ? ms : null;
}

function findError(inputs) {
  const { mode } = inputs;
  if (!isValid.size(inputs.size)) return '용량을 0보다 크게 넣어 주세요.';
  if (mode === 'time' && !isValid.rate(inputs.rate)) return '대역폭을 0보다 크게 넣어 주세요.';
  if (mode === 'rate' && !isValid.target(inputs.target)) return '목표 시간을 0보다 크게 넣어 주세요.';
  if (!isValid.eff(inputs.eff)) return '효율을 1~100% 사이로 넣어 주세요.';
  if (!isValid.start(inputs.start)) return '시작 시각을 넣어 주세요.';
  if (mode === 'time' && !isValid.window(inputs.window)) return '백업 윈도우를 0보다 크게 넣거나 비워 주세요.';
  return null;
}

export function evaluate(inputs) {
  const error = findError(inputs);
  if (error) return { error };

  const bits = inputs.size * SIZE_UNITS[inputs.sizeUnit] * 8;
  const efficiency = inputs.eff / 100;
  const isTimeMode = inputs.mode === 'time';
  const seconds = isTimeMode
    ? bits / (inputs.rate * RATE_UNITS[inputs.rateUnit] * efficiency)
    : inputs.target * HOUR;
  const limitHours = isTimeMode ? inputs.window : inputs.target;
  const requiredBps = limitHours === null ? null : bits / (limitHours * HOUR) / efficiency;
  if (!Number.isFinite(seconds) || !Number.isFinite(requiredBps ?? 0)) return { error: '계산하기에는 값이 너무 커요.' };

  let overSeconds = null;
  if (isTimeMode && inputs.window !== null) {
    overSeconds = seconds - inputs.window * HOUR;
    if (Math.abs(overSeconds) < 0.001) overSeconds = 0; // floating-point noise, not a real overrun
  }
  const end = new Date(parseKst(inputs.start) + seconds * 1000).getTime();
  return { seconds, endMs: Number.isNaN(end) ? null : end, overSeconds, requiredBps };
}

export function formatDuration(seconds) {
  if (seconds < 1) return '1초 미만';
  const whole = Math.round(seconds);
  const join = (parts) => parts.filter(([n]) => n > 0).map(([n, unit]) => `${n.toLocaleString('ko-KR')}${unit}`).join(' ');
  if (whole < HOUR) return join([[Math.floor(whole / 60), '분'], [whole % 60, '초']]);
  const minutes = Math.round(seconds / 60);
  return join([[Math.floor(minutes / 1440), '일'], [Math.floor(minutes / 60) % 24, '시간'], [minutes % 60, '분']]);
}

/** Rounds up, so that a line of the displayed speed is always fast enough. */
export function formatRate(bps) {
  const unit = ['Gbps', 'Mbps', 'Kbps'].find((name) => bps >= RATE_UNITS[name]) ?? 'bps';
  const value = Math.ceil((bps / RATE_UNITS[unit]) * 100 - 1e-6) / 100;
  return `${value.toLocaleString('ko-KR', { maximumFractionDigits: 2 })} ${unit}`;
}

/** Rounds to the minute like formatDuration, so start + duration matches the end on screen. */
export function formatClock(ms, timeZone) {
  const format = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
  });
  const part = Object.fromEntries(format.formatToParts(Math.round(ms / 60000) * 60000).map(({ type, value }) => [type, value]));
  return `${part.year}-${part.month}-${part.day} ${part.hour}:${part.minute}`;
}

/** Builds safe inputs from a shared link or saved data: any broken field falls back to its default. */
export function cleanInputs(raw, nowMs) {
  const inputs = defaults(nowMs);
  for (const key of Object.keys(inputs)) {
    let value = raw[key];
    if (key === 'window' && (value === '' || value === null)) value = null;
    else if (NUMBER_FIELDS.includes(key)) value = Number(value);
    if (isValid[key](value)) inputs[key] = value;
  }
  return inputs;
}

export function parseScenarios(text, nowMs) {
  let list;
  try {
    list = JSON.parse(text);
  } catch {
    return [];
  }
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => typeof item?.name === 'string' && item.name !== '' && typeof item.inputs === 'object' && item.inputs !== null)
    .map(({ name, inputs }) => ({ name, inputs: cleanInputs(inputs, nowMs) }));
}
