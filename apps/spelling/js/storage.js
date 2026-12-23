import { LEVELS } from './config.js';

// Every app on this site shares one localStorage, so the key carries the app name.
export const KEY = 'spelling:v1';
const VERSION = 1;

export function emptyState() {
  return { version: VERSION, profiles: [], guardianPin: null, sound: true };
}

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value) => typeof value === 'string' && value.length > 0;
const isCount = (value) => Number.isFinite(value) && value >= 0;
const isTextList = (value) => Array.isArray(value) && value.every(isText);

function isGift(gift) {
  return gift === null || (isObject(gift) && isText(gift.name) && isCount(gift.need) && isCount(gift.got));
}

function isProfile(p) {
  return isObject(p) && isText(p.id) && isText(p.name) && isText(p.avatar)
    && LEVELS.some((level) => level.id === p.level)
    && isCount(p.score) && isCount(p.turn) && isCount(p.rainPops)
    && isObject(p.seen) && Object.values(p.seen).every(isCount)
    && isObject(p.cleared) && Object.values(p.cleared).every(isTextList)
    && isTextList(p.wrongPoints) && isTextList(p.stickers) && isTextList(p.missions)
    && isGift(p.gift);
}

function isAppState(state) {
  return isObject(state) && state.version === VERSION
    && Array.isArray(state.profiles) && state.profiles.every(isProfile)
    && (state.guardianPin === null || (isText(state.guardianPin) && /^\d{4}$/.test(state.guardianPin)))
    && typeof state.sound === 'boolean';
}

export function exportText(state) {
  return JSON.stringify(state, null, 2);
}

export function parseImport(text) {
  let state;
  try {
    state = JSON.parse(text);
  } catch {
    return { ok: false, reason: '기록 파일이 아니거나 내용이 깨졌어요.' };
  }
  if (isObject(state) && state.version > VERSION) {
    return { ok: false, reason: '더 새로운 버전에서 만든 기록이에요. 페이지를 새로고침한 뒤 다시 해 주세요.' };
  }
  if (!isAppState(state)) return { ok: false, reason: '맞춤법 섬 모험의 기록 파일이 아니에요.' };
  return { ok: true, state };
}

export function loadState(storage) {
  let text;
  try {
    text = storage.getItem(KEY);
  } catch {
    return { state: emptyState(), status: 'unavailable' };
  }
  if (text === null) return { state: emptyState(), status: 'new' };
  const result = parseImport(text);
  return result.ok ? { state: result.state, status: 'ok' } : { state: emptyState(), status: 'corrupt' };
}

export function saveState(storage, state) {
  try {
    storage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function resetPin(state) {
  return {
    ...state,
    guardianPin: null,
    profiles: state.profiles.map((profile) => ({ ...profile, gift: null })),
  };
}
