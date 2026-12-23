import { BASE_POINTS, DUEL_COUNT } from './config.js';

export function createDuel(playerIds) {
  const scores = Object.fromEntries(playerIds.map((id) => [id, 0]));
  return { playerIds, turn: 0, index: 0, scores, done: false };
}

// `turn` points at the player in `playerIds`; `index` counts all answers in the duel.
export function answerDuel(duel, index, correct) {
  if (duel.done || index !== duel.index) return duel;
  const id = duel.playerIds[duel.turn];
  const nextIndex = duel.index + 1;
  return {
    ...duel,
    index: nextIndex,
    turn: nextIndex % duel.playerIds.length,
    scores: { ...duel.scores, [id]: duel.scores[id] + (correct ? BASE_POINTS : 0) },
    done: nextIndex === duel.playerIds.length * DUEL_COUNT,
  };
}

export function duelWinners(duel) {
  const best = Math.max(...Object.values(duel.scores));
  return duel.playerIds.filter((id) => duel.scores[id] === best);
}
