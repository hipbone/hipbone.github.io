import { BOSS_HITS, BOSS_MISSES, WALK_COUNT } from './config.js';
import { answerPoints } from './scoring.js';

export function createRound() {
  return { phase: 'walk', index: 0, combo: 0, bossHits: 0, bossMisses: 0, lastGain: 0 };
}

// `index` is the question the player answered. A stale index (double tap) is ignored.
export function answerRound(round, index, correct) {
  const playing = round.phase === 'walk' || round.phase === 'boss';
  if (!playing || index !== round.index) return round;

  const combo = correct ? round.combo + 1 : 0;
  const next = {
    ...round,
    index: round.index + 1,
    combo,
    lastGain: correct ? answerPoints(combo) : 0,
  };

  if (round.phase === 'walk') {
    if (next.index === WALK_COUNT) next.phase = 'boss';
    return next;
  }
  if (correct) next.bossHits += 1;
  else next.bossMisses += 1;
  if (next.bossHits === BOSS_HITS) next.phase = 'won';
  if (next.bossMisses === BOSS_MISSES) next.phase = 'lost';
  return next;
}

export function retryBoss(round) {
  if (round.phase !== 'lost') return round;
  return { ...round, phase: 'boss', combo: 0, bossHits: 0, bossMisses: 0, lastGain: 0 };
}
