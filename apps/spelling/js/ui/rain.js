import { RAIN_LIVES } from '../config.js';
import { loadContent } from '../content.js';
import { findRewards, recordRain } from '../profiles.js';
import { createRain, tapDrop, tickRain } from '../rain.js';
import { levelFor } from '../scoring.js';
import { play } from '../sound.js';
import { hearts } from './art.js';
import { button, el, topBar } from './dom.js';
import { giftPanel, missionLines } from './map.js';

const EDGE = 6; // keeps long words off the screen edge, in px
const END_MS = 700; // shows the last word, and keeps the last tap from pressing a result button

export async function renderRain(app, { profileId }) {
  const { level } = app.profile(profileId);
  const { words } = await loadContent(level);
  const home = () => app.go('home');

  if (words.length === 0) {
    return el('section', { class: 'screen center' },
      el('h1', {}, '낱말을 준비하고 있어요'), button('처음으로', home));
  }

  let rain = createRain({ words, level, rng: Math.random });
  let frame = 0; // 0 = paused
  let lastTime = 0;
  let endTimer = 0;
  let saved = null; // profiles before and after this game, once recorded
  const nodes = new Map(); // drop id -> button

  const field = el('div', { class: 'field' });
  const score = el('span', {}, '0점');
  const lives = el('span', { class: 'lives' }, hearts(RAIN_LIVES, RAIN_LIVES));
  const screen = el('section', { class: 'screen rain' },
    topBar('글자 비', () => (rain.score > 0 || rain.missed.length > 0 ? finish() : home()), score, lives),
    field, el('div', { class: 'waves', 'aria-hidden': 'true' }));

  function burst(node, text, className) {
    node.disabled = true;
    node.textContent = text;
    node.classList.add(className);
    setTimeout(() => node.remove(), 700);
  }

  function tap(drop) {
    const before = rain;
    rain = tapDrop(rain, drop.id);
    if (rain === before) return;
    const node = nodes.get(drop.id);
    nodes.delete(drop.id);
    if (drop.isWrong) {
      play('pop');
      burst(node, drop.word.right, 'popped');
    } else {
      play('no');
      burst(node, '맞는 말!', 'oops');
    }
    draw(before);
  }

  function addNode(drop) {
    const node = el('button', { type: 'button', class: 'drop' }, drop.text);
    node.addEventListener('pointerdown', () => tap(drop));
    node.addEventListener('click', () => tap(drop)); // keyboard; a second tap on the same drop is ignored
    field.append(node);
    nodes.set(drop.id, node);
    return node;
  }

  function draw(before) {
    const width = field.clientWidth;
    const height = field.clientHeight;
    for (const drop of rain.drops) {
      const node = nodes.get(drop.id) ?? addNode(drop);
      const room = width - node.offsetWidth - EDGE;
      const x = Math.max(EDGE, Math.min(room, drop.x * width - node.offsetWidth / 2));
      node.style.transform = `translate(${x}px, ${drop.y * height - node.offsetHeight}px)`;
    }
    const alive = new Set(rain.drops.map((drop) => drop.id));
    for (const [id, node] of nodes) {
      if (alive.has(id)) continue;
      node.remove();
      nodes.delete(id);
    }
    if (rain.score !== before.score) score.textContent = `${rain.score}점`;
    if (rain.lives !== before.lives) lives.replaceChildren(hearts(rain.lives, RAIN_LIVES));
    if (rain.over && endTimer === 0) {
      stop();
      endTimer = setTimeout(finish, END_MS);
    }
  }

  function loop(time) {
    const before = rain;
    rain = tickRain(rain, time - lastTime);
    lastTime = time;
    frame = requestAnimationFrame(loop);
    if (rain.lives < before.lives) play('no'); // a wrong word fell into the sea
    draw(before);
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function run() {
    screen.querySelector('.cover')?.remove();
    lastTime = performance.now();
    frame = requestAnimationFrame(loop);
  }

  function cover(title, text, label) {
    screen.append(el('div', { class: 'cover' },
      el('div', { class: 'panel' }, el('h2', {}, title), el('p', {}, text), button(label, run))));
  }

  function pause() {
    if (!document.hidden || frame === 0) return;
    stop();
    cover('잠깐 멈췄어요', '준비되면 이어서 할 수 있어요.', '이어 하기');
  }

  function save() {
    if (saved) return;
    const before = app.profile(profileId);
    saved = { before, after: recordRain(before, rain) };
    app.update(saved.after);
  }

  // Runs on every way out of this screen, so the score is always kept.
  function cleanup() {
    stop();
    clearTimeout(endTimer);
    document.removeEventListener('visibilitychange', pause);
    save();
  }

  function finish() {
    cleanup();
    const { before, after: profile } = saved;
    const rewards = findRewards(before, profile);
    play('win');
    const missed = [...new Set(rain.missed)];
    screen.className = 'screen';
    screen.replaceChildren(
      topBar('글자 비', home),
      el('div', { class: 'panel result' },
        el('h2', {}, `${rain.pops}개를 터뜨렸어요`),
        el('strong', {}, `+${rain.score}점`),
        levelFor(profile.score) > levelFor(before.score) && el('p', {}, `레벨 ${levelFor(profile.score)} 달성!`),
        ...missionLines(rewards),
        rewards.giftReady && el('p', {}, '선물을 받을 차례예요!')),
      rewards.giftReady ? giftPanel(profile) : '',
      missed.length === 0 ? '' : el('div', { class: 'panel' },
        el('h2', {}, '다시 볼 말'),
        el('ul', { class: 'missed' }, ...missed.map((word) =>
          el('li', {}, el('del', {}, word.wrong), el('strong', {}, word.right), el('p', {}, word.explain))))),
      button('한 판 더', () => app.go('rain', { profileId })),
      button('처음으로', home, 'btn quiet'));
    window.scrollTo(0, 0);
  }

  document.addEventListener('visibilitychange', pause);
  screen.cleanup = cleanup;
  cover('틀린 말만 터뜨려요', '바르게 쓴 말은 바다로 보내 주세요. 틀린 말을 놓치거나 바른 말을 누르면 하트가 줄어요.', '시작');
  return screen;
}
