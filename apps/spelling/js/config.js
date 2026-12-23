// Every number that tunes the game lives here.
export const LEVELS = [
  { id: 'e1', name: '초등 저학년' },
  { id: 'e2', name: '초등 고학년' },
  { id: 'm', name: '중·고등' },
  { id: 'a', name: '성인' },
];

export const BASE_POINTS = 100;
export const COMBO_STEP = 20;
export const COMBO_MAX = 100;

// Island adventure: a walk, then a goblin battle.
export const WALK_COUNT = 5;
export const BOSS_HITS = 5;
export const BOSS_MISSES = 3;

// Word rain
export const RAIN_POINTS = 50;
export const RAIN_LIVES = 3;
export const RAIN_FALL_MS = { e1: 9000, e2: 8000, m: 7000, a: 6000 };
export const RAIN_SPEEDUP_EVERY = 10;
export const RAIN_SPEEDUP = 0.9;
export const RAIN_MIN_FALL_MS = 3500;

export const DUEL_COUNT = 5; // questions per player

export const MAX_PROFILES = 8;
export const NAME_MAX = 8;
