import { NAME_MAX } from './config.js';

export const MISSIONS = [
  { id: 'combo10', name: '10번 연속 정답' },
  { id: 'rain30', name: '글자 비 모두 30개 터뜨리기' },
  { id: 'duel1', name: '첫 번갈아 대결' },
];

// Counts what people see: one emoji is one character.
export function cleanName(text) {
  const name = text.trim();
  const length = [...new Intl.Segmenter('ko').segment(name)].length;
  return length >= 1 && length <= NAME_MAX ? name : null;
}

export function createProfile({ id, name, avatar, level }) {
  return {
    id, name, avatar, level,
    score: 0, turn: 0, seen: {}, wrongPoints: [], cleared: {},
    stickers: [], missions: [], rainPops: 0, gift: null,
  };
}

function addSticker(profile, kind) {
  const gift = profile.gift && { ...profile.gift, got: profile.gift.got + 1 };
  return { ...profile, gift, stickers: [...profile.stickers, kind] };
}

function completeMission(profile, missionId) {
  if (profile.missions.includes(missionId)) return profile;
  return addSticker({ ...profile, missions: [...profile.missions, missionId] }, missionId);
}

export function recordAnswer(profile, question, correct, gain) {
  const turn = profile.turn + 1;
  const others = profile.wrongPoints.filter((point) => point !== question.point);
  return {
    ...profile, turn,
    score: profile.score + gain,
    seen: { ...profile.seen, [question.id]: turn },
    wrongPoints: correct ? others : [...others, question.point],
  };
}

export function recordBossWin(profile, level, islandId) {
  const cleared = profile.cleared[level] ?? [];
  const next = cleared.includes(islandId) ? cleared : [...cleared, islandId];
  return addSticker({ ...profile, cleared: { ...profile.cleared, [level]: next } }, islandId);
}

export function recordCombo(profile, combo) {
  return combo >= 10 ? completeMission(profile, 'combo10') : profile;
}

export function recordRain(profile, { pops, score }) {
  const next = { ...profile, score: profile.score + score, rainPops: profile.rainPops + pops };
  return next.rainPops >= 30 ? completeMission(next, 'rain30') : next;
}

export function recordDuel(profile, score) {
  return completeMission({ ...profile, score: profile.score + score }, 'duel1');
}

export function isIslandOpen(profile, islands, index) {
  if (index === 0) return true;
  return (profile.cleared[profile.level] ?? []).includes(islands[index - 1].id);
}

export function setGift(profile, { name, need }) {
  return { ...profile, gift: { name, need, got: profile.gift?.got ?? 0 } };
}

export function isGiftReady(profile) {
  return profile.gift !== null && profile.gift.got >= profile.gift.need;
}

export function giveGift(profile) {
  return { ...profile, gift: { ...profile.gift, got: 0 } };
}

// What the player gained since `before`: mission names, and whether the gift just became ready.
export function findRewards(before, after) {
  const isNew = ({ id }) => after.missions.includes(id) && !before.missions.includes(id);
  return {
    missions: MISSIONS.filter(isNew).map((mission) => mission.name),
    giftReady: isGiftReady(after) && !isGiftReady(before),
  };
}

export function ranked(profiles) {
  return [...profiles].sort((a, b) => b.score - a.score);
}
