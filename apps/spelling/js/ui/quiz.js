import { BOSS_HITS, BOSS_MISSES, WALK_COUNT } from '../config.js';
import { loadContent } from '../content.js';
import { hasAllGlyphs } from '../glyphs.js';
import { pickQuestions } from '../picker.js';
import { findRewards, recordAnswer, recordBossWin, recordCombo } from '../profiles.js';
import { answerRound, createRound, retryBoss } from '../round.js';
import { levelFor } from '../scoring.js';
import { play } from '../sound.js';
import { character, goblin, hearts, sticker, stickerName } from './art.js';
import { button, el, progress, svg, topBar } from './dom.js';
import { giftPanel, missionLines } from './map.js';

const FULL_ROUND = WALK_COUNT + BOSS_HITS + BOSS_MISSES - 1;
const BOSS_ROUND = BOSS_HITS + BOSS_MISSES - 1;

const GUARD_MS = 300; // a double tap on the previous button must not answer the new question

// Both choices of an honorific question are correctly spelled, so say what is being asked.
const HINTS = { honor: '높임말을 알맞게 쓴 것은?' };

const MARK_OK = '<circle cx="24" cy="24" r="16" fill="none" stroke="#1f7a37" stroke-width="7"/>';
const MARK_NO = '<path d="M11 11 37 37M37 11 11 37" stroke="#b3261e" stroke-width="7" stroke-linecap="round"/>';

// One question. `onAnswer(correct)` may return an extra line to show with the result.
export function questionCard(question, { rng, scene, onAnswer, onNext }) {
  const [before, after] = question.sentence.split('{}');
  const blank = el('span', { class: 'blank' }, '\u00a0');
  const sheet = el('div', { class: 'sheet', role: 'status' });
  const inGameFont = hasAllGlyphs(question.sentence + question.answer + question.wrong);
  const card = el('div', { class: inGameFont ? 'card' : 'card system-font' },
    HINTS[question.island] && el('p', { class: 'hint' }, HINTS[question.island]),
    el('p', { class: 'sentence' }, before, blank, after));
  const shownAt = performance.now();

  const choose = (choice) => {
    if (performance.now() - shownAt < GUARD_MS) return;
    const correct = choice === question.answer;
    for (const node of buttons) {
      node.disabled = true;
      node.classList.toggle('right', node.textContent === question.answer);
      node.classList.toggle('picked', node.textContent === choice);
    }
    blank.textContent = question.answer;
    blank.classList.add('filled');
    card.classList.add(correct ? 'ok' : 'no');
    play(correct ? 'ok' : 'no');
    const extra = onAnswer(correct);
    const next = button('다음', onNext);
    sheet.append(
      el('div', { class: 'verdict' },
        svg('0 0 48 48', correct ? MARK_OK : MARK_NO),
        el('strong', {}, correct ? '맞았어요!' : `정답은 '${question.answer}'`),
        extra && el('span', { class: 'extra' }, extra)),
      el('p', {}, question.explain),
      next);
    sheet.classList.add('open');
    next.focus({ preventScroll: true });
  };

  const options = rng() < 0.5 ? [question.answer, question.wrong] : [question.wrong, question.answer];
  const buttons = options.map((text) => button(text, () => choose(text), 'choice'));
  card.append(el('div', { class: 'choices' }, ...buttons), scene ?? '', sheet);
  return card;
}

export async function renderAdventure(app, { profileId, islandId }) {
  const { level } = app.profile(profileId);
  const { islands, questions } = await loadContent(level);
  const islandIndex = islands.findIndex((island) => island.id === islandId);
  const island = islands[islandIndex];
  const pool = questions.filter((q) => q.island === islandId);

  const pick = (count) => {
    const { seen, wrongPoints } = app.profile(profileId);
    return pickQuestions({ questions: pool, count, seen, wrongPoints, rng: Math.random });
  };
  const atStart = app.profile(profileId);
  let round = createRound();
  let queue = pick(FULL_ROUND);

  const screen = el('section', { class: 'screen quiz' });
  const quit = () => app.go('map', { profileId });

  function answer(question, index, correct) {
    const before = app.profile(profileId);
    round = answerRound(round, index, correct);
    let profile = recordAnswer(before, question, correct, round.lastGain);
    profile = recordCombo(profile, round.combo);
    app.update(profile);
    if (levelFor(profile.score) > levelFor(before.score)) {
      play('win');
      return `레벨 ${levelFor(profile.score)} 달성!`;
    }
    if (!correct) return null;
    return round.combo > 1 ? `${round.combo}번 연속! +${round.lastGain}점` : `+${round.lastGain}점`;
  }

  function showQuestion() {
    const isBoss = round.phase === 'boss';
    if (queue.length === 0) queue = pick(BOSS_ROUND); // an island with few verified questions
    const question = queue.shift();
    const { index } = round;
    const profile = app.profile(profileId);

    const status = isBoss
      ? el('div', { class: 'boss-bar' },
        el('span', {}, `${island.name.replace(/ 섬$/, '')} 도깨비`),
        progress(BOSS_HITS - round.bossHits, BOSS_HITS, '도깨비의 남은 기운'))
      : el('ol', { class: 'steps', 'aria-label': `${WALK_COUNT}문제 중 ${index + 1}번째` },
        ...Array.from({ length: WALK_COUNT }, (_, i) => el('li', { class: i < index ? 'done' : i === index ? 'now' : '' })));

    screen.classList.toggle('boss', isBoss);
    screen.replaceChildren(
      topBar(island.name, quit,
        isBoss ? hearts(BOSS_MISSES - round.bossMisses, BOSS_MISSES) : el('span', {}, `${profile.score.toLocaleString()}점`)),
      status,
      questionCard(question, {
        rng: Math.random,
        scene: el('div', { class: 'scene' }, isBoss && goblin(islandIndex), character(profile.avatar)),
        onAnswer: (correct) => answer(question, index, correct),
        onNext: () => step(isBoss),
      }));
    window.scrollTo(0, 0);
  }

  function step(wasBoss) {
    if (round.phase === 'won') return showWin();
    if (round.phase === 'lost') return showLoss();
    if (round.phase === 'boss' && !wasBoss) return showBossIntro();
    return showQuestion();
  }

  function message(className, ...children) {
    screen.className = `screen center message ${className}`;
    screen.replaceChildren(...children.filter(Boolean));
    window.scrollTo(0, 0);
    screen.querySelector('.btn')?.focus({ preventScroll: true });
  }

  const startBoss = () => { screen.className = 'screen quiz'; showQuestion(); };

  function showBossIntro() {
    message('night', goblin(islandIndex),
      el('h1', {}, '도깨비가 나타났어요!'),
      el('p', {}, `${BOSS_HITS}번 맞히면 이겨요. ${BOSS_MISSES}번 틀리면 도깨비가 도망가요.`),
      button('대결 시작', startBoss));
  }

  function showLoss() {
    play('lose');
    message('night', goblin(islandIndex),
      el('h1', {}, '도깨비가 도망갔어요'),
      el('p', {}, '점수는 그대로예요. 한 번 더 해 볼까요?'),
      button('다시 대결', () => { round = retryBoss(round); queue = pick(BOSS_ROUND); startBoss(); }),
      button('지도로 가기', quit, 'btn quiet'));
  }

  function showWin() {
    const profile = recordBossWin(app.profile(profileId), level, islandId);
    app.update(profile);
    play('win');
    const rewards = findRewards(atStart, profile);
    message('reward',
      el('h1', {}, rewards.giftReady ? '선물을 받을 차례예요!' : '도깨비를 이겼어요!'),
      sticker(islandId),
      el('p', {}, `${stickerName(islandId)} 스티커를 받았어요`),
      ...missionLines(rewards),
      giftPanel(profile),
      button('지도로 가기', quit));
  }

  showQuestion();
  return screen;
}
