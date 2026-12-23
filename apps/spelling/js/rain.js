import {
  RAIN_FALL_MS, RAIN_LIVES, RAIN_MIN_FALL_MS, RAIN_POINTS, RAIN_SPEEDUP, RAIN_SPEEDUP_EVERY,
} from './config.js';
import { shuffle } from './picker.js';

const MAX_STEP_MS = 100; // a long pause (screen off) must not drop every word at once
const LANES = 3;

// Time for one word to fall from the top to the sea.
export function fallMs(level, pops) {
  const steps = Math.floor(pops / RAIN_SPEEDUP_EVERY);
  return Math.max(RAIN_MIN_FALL_MS, RAIN_FALL_MS[level] * RAIN_SPEEDUP ** steps);
}

export function createRain({ words, level, rng }) {
  return {
    words, level, rng,
    queue: [], drops: [], nextId: 1, lane: -1, untilNext: 0,
    lives: RAIN_LIVES, pops: 0, score: 0, missed: [], over: false,
  };
}

function loseLives(rain, missedWords) {
  if (missedWords.length === 0) return rain;
  const lives = Math.max(0, rain.lives - missedWords.length);
  return { ...rain, lives, missed: [...rain.missed, ...missedWords], over: lives === 0 };
}

function spawn(rain) {
  const onScreen = new Set(rain.drops.map((drop) => drop.word.id));
  const queue = rain.queue.length > 0 ? rain.queue : shuffle(rain.words, rain.rng);
  const word = queue.find((candidate) => !onScreen.has(candidate.id));
  if (!word) return rain;

  const isWrong = rain.rng() < 0.5;
  const lane = rain.lane < 0
    ? Math.floor(rain.rng() * LANES)
    : (rain.lane + 1 + Math.floor(rain.rng() * (LANES - 1))) % LANES;
  const drop = {
    id: rain.nextId, word, isWrong,
    text: isWrong ? word.wrong : word.right,
    x: (lane + 0.5) / LANES,
    y: 0,
  };
  return {
    ...rain, lane,
    queue: queue.filter((candidate) => candidate !== word),
    drops: [...rain.drops, drop],
    nextId: rain.nextId + 1,
  };
}

export function tickRain(rain, dtMs) {
  if (rain.over) return rain;
  const dt = Math.min(dtMs, MAX_STEP_MS);
  const fall = fallMs(rain.level, rain.pops);

  const moved = rain.drops.map((drop) => ({ ...drop, y: drop.y + dt / fall }));
  const sunk = moved.filter((drop) => drop.y >= 1);
  let next = { ...rain, drops: moved.filter((drop) => drop.y < 1), untilNext: rain.untilNext - dt };
  next = loseLives(next, sunk.filter((drop) => drop.isWrong).map((drop) => drop.word));

  if (!next.over && next.untilNext <= 0) next = { ...spawn(next), untilNext: fall / LANES };
  return next;
}

export function tapDrop(rain, dropId) {
  const drop = rain.drops.find((candidate) => candidate.id === dropId);
  if (rain.over || !drop) return rain;
  const next = { ...rain, drops: rain.drops.filter((candidate) => candidate !== drop) };
  if (!drop.isWrong) return loseLives(next, [drop.word]);
  return { ...next, pops: rain.pops + 1, score: rain.score + RAIN_POINTS };
}
