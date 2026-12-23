import { LEVELS, MAX_PROFILES, NAME_MAX } from '../config.js';
import { cleanName, createProfile, ranked } from '../profiles.js';
import { levelFor } from '../scoring.js';
import { play } from '../sound.js';
import { AVATARS, avatarName, character } from './art.js';
import { button, el, svg, topBar } from './dom.js';

const levelName = (id) => LEVELS.find((level) => level.id === id).name;

const SPEAKER = '<path d="M4 9v6h4l6 5V4L8 9Z" fill="currentColor"/>';
const SOUND_ON = `${SPEAKER}<path d="M17 8q3 4 0 8M20 5q5 7 0 14" stroke="currentColor" stroke-width="2.200" fill="none" stroke-linecap="round"/>`;
const SOUND_OFF = `${SPEAKER}<path d="m17 9 5 6m0-6-5 6" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/>`;

function soundButton(app) {
  const { sound } = app.state;
  return el('button', {
    type: 'button', class: 'round', 'aria-label': sound ? '소리 끄기' : '소리 켜기',
    onclick: () => { app.setState({ ...app.state, sound: !sound }); play('tap'); app.go('home'); },
  }, svg('0 0 24 24', sound ? SOUND_ON : SOUND_OFF));
}

function playerCard(app, profile, isOpen, onToggle) {
  const params = { profileId: profile.id };
  return el('li', { class: `player${isOpen ? ' open' : ''}` },
    el('button', { type: 'button', class: 'player-head', 'aria-expanded': String(isOpen), onclick: onToggle },
      character(profile.avatar),
      el('span', { class: 'player-name' }, profile.name, el('small', {}, levelName(profile.level))),
      el('span', { class: 'player-score' }, `레벨 ${levelFor(profile.score)}`, el('small', {}, `${profile.score.toLocaleString()}점`))),
    isOpen && el('div', { class: 'player-menu' },
      button('섬 모험', () => app.go('map', params)),
      button('글자 비', () => app.go('rain', params), 'btn sea'),
      button('이름·난이도 바꾸기', () => app.go('edit', params), 'link')));
}

export function renderHome(app) {
  const players = ranked(app.state.profiles);
  const list = el('ol', { class: 'players' });
  let openId = players.length === 1 ? players[0].id : null;
  const draw = () => list.replaceChildren(...players.map((profile) =>
    playerCard(app, profile, profile.id === openId, () => {
      play('tap');
      openId = openId === profile.id ? null : profile.id;
      draw();
    })));
  draw();

  return el('section', { class: 'screen home' },
    topBar('맞춤법 섬 모험', null, soundButton(app)),
    !app.canSave && el('p', { class: 'notice' }, '이 브라우저에서는 기록이 저장되지 않아요. 게임은 할 수 있어요.'),
    el('h2', {}, players.length > 0 ? '누가 할까요?' : '함께할 친구를 만들어요'),
    players.length === 0 && el('div', { class: 'parade' }, ...['mieum', 'hieut', 'ieung'].map(character)),
    list,
    players.length < MAX_PROFILES && button('친구 추가', () => app.go('edit'), players.length > 0 ? 'btn quiet' : 'btn'),
    el('div', { class: 'grow' }),
    players.length >= 2 && button('번갈아 대결하기', () => app.go('duel'), 'btn sun'),
    el('div', { class: 'ground' }, button('보호자 화면', () => app.go('guardian'), 'link'),
      el('a', { class: 'link', href: '../../' }, '다른 앱 보기')));
}

function choiceGroup(label, options, selected, onSelect) {
  const group = el('div', { class: 'choice-group', role: 'group', 'aria-label': label });
  const draw = (value) => group.replaceChildren(...options.map((option) =>
    el('button', {
      type: 'button', class: option.className, 'aria-label': option.label, 'aria-pressed': String(option.value === value),
      onclick: () => { play('tap'); onSelect(option.value); draw(option.value); },
    }, option.content)));
  draw(selected);
  return group;
}

export function renderEdit(app, { profileId }) {
  const old = app.profile(profileId);
  const form = { avatar: old?.avatar ?? AVATARS[app.state.profiles.length % AVATARS.length], level: old?.level ?? 'e1' };
  const input = el('input', { id: 'name', type: 'text', autocomplete: 'off', value: old?.name ?? '' });
  const error = el('p', { class: 'error', role: 'alert' });

  const submit = (event) => {
    event.preventDefault();
    const name = cleanName(input.value);
    if (!name) {
      error.textContent = `별명을 1~${NAME_MAX}글자로 써 주세요.`;
      input.focus();
      return;
    }
    if (old) app.update({ ...old, ...form, name });
    else {
      const profile = createProfile({ id: String(Date.now()), name, ...form });
      app.setState({ ...app.state, profiles: [...app.state.profiles, profile] });
    }
    app.go('home');
  };

  return el('section', { class: 'screen' },
    topBar(old ? '친구 바꾸기' : '친구 추가', () => app.go('home')),
    el('form', { class: 'panel', onsubmit: submit, novalidate: true },
      el('label', { for: 'name' }, '별명'),
      input,
      el('p', { class: 'hint' }, `실명 대신 별명을 써 주세요. ${NAME_MAX}글자까지 쓸 수 있어요.`),
      error,
      el('h2', {}, '캐릭터'),
      choiceGroup('캐릭터', AVATARS.map((avatar) => ({
        value: avatar, label: avatarName(avatar), content: character(avatar), className: 'avatar',
      })), form.avatar, (avatar) => { form.avatar = avatar; }),
      el('h2', {}, '난이도'),
      choiceGroup('난이도', LEVELS.map((level) => ({
        value: level.id, label: level.name, content: level.name, className: 'level',
      })), form.level, (level) => { form.level = level; }),
      el('button', { type: 'submit', class: 'btn' }, old ? '바꾸기' : '친구 만들기')));
}
