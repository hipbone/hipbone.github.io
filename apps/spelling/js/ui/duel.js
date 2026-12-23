import { DUEL_COUNT } from '../config.js';
import { loadContent } from '../content.js';
import { answerDuel, createDuel, duelWinners } from '../duel.js';
import { pickQuestions } from '../picker.js';
import { findRewards, ranked, recordAnswer, recordDuel } from '../profiles.js';
import { play } from '../sound.js';
import { character } from './art.js';
import { button, el, topBar } from './dom.js';
import { missionLines } from './map.js';
import { questionCard } from './quiz.js';

const MIN_PLAYERS = 2;
const MAX_PLAYERS = 4;

export async function renderDuel(app) {
  const home = () => app.go('home');
  const players = ranked(app.state.profiles);
  const levels = [...new Set(players.map((profile) => profile.level))];
  const pools = new Map(await Promise.all(
    levels.map(async (level) => [level, (await loadContent(level)).questions])));
  const isReady = (profile) => pools.get(profile.level).length >= DUEL_COUNT;

  const screen = el('section', { class: 'screen' });
  const chosen = new Set(players.filter(isReady).slice(0, MIN_PLAYERS).map((profile) => profile.id));
  let duel = null;
  let queues = null;

  function show(className, ...children) {
    screen.className = `screen ${className}`;
    screen.replaceChildren(...children.filter(Boolean));
    window.scrollTo(0, 0);
  }

  function showChooser() {
    const toggle = (id) => {
      play('tap');
      if (chosen.has(id)) chosen.delete(id);
      else if (chosen.size < MAX_PLAYERS) chosen.add(id);
      showChooser();
    };
    const start = button(`${chosen.size}명이 대결 시작`, startDuel);
    start.disabled = chosen.size < MIN_PLAYERS;
    show('',
      topBar('번갈아 대결', home),
      el('p', { class: 'panel' },
        `${MIN_PLAYERS}~${MAX_PLAYERS}명을 골라요. 한 사람이 ${DUEL_COUNT}문제씩, 자기 난이도 문제를 번갈아 풀어요. 맞히면 모두 똑같이 100점이에요.`),
      el('div', { class: 'choice-group fighters' }, ...players.map((profile) => el('button', {
        type: 'button', 'aria-pressed': String(chosen.has(profile.id)), disabled: !isReady(profile),
        onclick: () => toggle(profile.id),
      }, character(profile.avatar), profile.name, !isReady(profile) && el('small', {}, '이 난이도는 문제 준비 중')))),
      start);
  }

  function startDuel() {
    const ids = players.map((profile) => profile.id).filter((id) => chosen.has(id));
    duel = createDuel(ids);
    queues = new Map(ids.map((id) => {
      const { level, seen, wrongPoints } = app.profile(id);
      return [id, pickQuestions({ questions: pools.get(level), count: DUEL_COUNT, seen, wrongPoints, rng: Math.random })];
    }));
    showTurn();
  }

  const scoreboard = () => el('ul', { class: 'scoreboard' }, ...duel.playerIds.map((id, i) =>
    el('li', { class: !duel.done && i === duel.turn ? 'now' : '' },
      character(app.profile(id).avatar), app.profile(id).name, el('span', {}, `${duel.scores[id]}점`))));

  function showTurn() {
    const profile = app.profile(duel.playerIds[duel.turn]);
    show('center message turn', scoreboard(), character(profile.avatar),
      el('h1', {}, `${profile.name} 차례`),
      button('준비됐어요', showQuestion),
      button('그만하기', home, 'link'));
  }

  function showQuestion() {
    const { index } = duel;
    const id = duel.playerIds[duel.turn];
    const profile = app.profile(id);
    const question = queues.get(id).shift();
    const number = Math.floor(index / duel.playerIds.length) + 1;
    show('quiz',
      topBar(profile.name, null, el('span', {}, `${number} / ${DUEL_COUNT}`)),
      questionCard(question, {
        rng: Math.random,
        scene: el('div', { class: 'scene' }, character(profile.avatar)),
        onAnswer: (correct) => {
          duel = answerDuel(duel, index, correct);
          app.update(recordAnswer(app.profile(id), question, correct, 0));
          return correct ? '+100점' : null;
        },
        onNext: () => (duel.done ? showResult() : showTurn()),
      }));
  }

  function showResult() {
    const news = duel.playerIds.flatMap((id) => {
      const before = app.profile(id);
      const after = recordDuel(before, duel.scores[id]);
      app.update(after);
      const rewards = findRewards(before, after);
      const lines = missionLines(rewards);
      if (rewards.giftReady) lines.push(el('p', {}, `선물을 받을 차례예요! (${after.gift.name})`));
      return lines.length > 0 ? [el('div', { class: 'panel' }, el('h2', {}, after.name), ...lines)] : [];
    });
    const winners = duelWinners(duel).map((id) => app.profile(id));
    play('win');
    show('center message reward',
      el('div', { class: 'parade' }, ...winners.map((profile) => character(profile.avatar))),
      el('h1', {}, winners.length > 1 ? '공동 우승!' : '우승!'),
      el('p', {}, winners.map((profile) => profile.name).join(', ')),
      scoreboard(),
      ...news,
      button('한 번 더', () => app.go('duel')),
      button('처음으로', home, 'btn quiet'));
  }

  showChooser();
  return screen;
}
