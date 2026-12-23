import { BASE_POINTS, COMBO_MAX, COMBO_STEP } from './config.js';

export function comboBonus(combo) {
  return Math.min(COMBO_MAX, Math.max(0, (combo - 1) * COMBO_STEP));
}

// `combo` already includes the answer being scored.
export function answerPoints(combo) {
  return BASE_POINTS + comboBonus(combo);
}

export function pointsForLevel(level) {
  return 250 * level * (level - 1);
}

export function levelFor(score) {
  let level = 1;
  while (score >= pointsForLevel(level + 1)) level += 1;
  return level;
}
