import { emptyState, KEY, loadState, saveState } from './storage.js';
import { setSound } from './sound.js';
import { button, el, showScreen } from './ui/dom.js';
import { download } from './ui/download.js';
import { renderDuel } from './ui/duel.js';
import { renderGuardian } from './ui/guardian.js';
import { renderEdit, renderHome } from './ui/home.js';
import { renderMap, renderStickers } from './ui/map.js';
import { renderAdventure } from './ui/quiz.js';
import { renderRain } from './ui/rain.js';

const screens = {
  home: renderHome,
  edit: renderEdit,
  map: renderMap,
  stickers: renderStickers,
  adventure: renderAdventure,
  rain: renderRain,
  duel: renderDuel,
  guardian: renderGuardian,
};

// Wrapped because even touching window.localStorage throws in some private modes.
const storage = {
  getItem: (key) => window.localStorage.getItem(key),
  setItem: (key, value) => window.localStorage.setItem(key, value),
};

const loaded = loadState(storage);
let visit = 0; // drops a slow screen when the player has already moved on
let current = null;
let inside = history.state === 'inside'; // true while a history entry above home exists

export const app = {
  state: loaded.state,
  canSave: loaded.status !== 'unavailable',
  profile: (id) => app.state.profiles.find((profile) => profile.id === id),
  save() {
    app.canSave = saveState(storage, app.state);
  },
  setState(state) {
    app.state = state;
    setSound(state.sound);
    app.save();
  },
  update(profile) {
    const profiles = app.state.profiles.map((old) => (old.id === profile.id ? profile : old));
    app.setState({ ...app.state, profiles });
  },
  async go(name, params = {}) {
    syncHistory(name);
    visit += 1;
    const mine = visit;
    current?.cleanup?.();
    current = null;
    let node;
    try {
      node = await screens[name](app, params);
    } catch (error) {
      console.error(error);
      node = errorScreen(() => app.go(name, params));
    }
    if (mine !== visit) return node.cleanup?.();
    current = node;
    document.body.dataset.level = app.profile(params.profileId)?.level ?? '';
    showScreen(node);
  },
};

// One history entry stands for "away from home", so the phone's back gesture
// returns to the home screen instead of leaving the game.
function syncHistory(name) {
  if (name !== 'home' && !inside) {
    inside = true;
    history.pushState('inside', '');
  } else if (name === 'home' && inside) {
    inside = false;
    history.back();
  }
}

window.addEventListener('popstate', (event) => {
  const wasInside = inside;
  inside = event.state === 'inside';
  if (!wasInside || inside) return;
  document.querySelector('dialog.box')?.remove();
  app.go('home');
});

function errorScreen(retry) {
  return el('section', { class: 'screen center' },
    el('h1', {}, '문제를 불러오지 못했어요'),
    el('p', {}, '인터넷 연결을 확인한 뒤 다시 불러와 주세요.'),
    button('다시 불러오기', retry),
    button('처음으로', () => app.go('home'), 'btn quiet'));
}

// The broken text stays in storage until the player chooses to start over.
function corruptScreen() {
  return el('section', { class: 'screen center' },
    el('h1', {}, '저장된 기록을 읽을 수 없어요'),
    el('p', {}, '원본을 내려받아 두면 나중에 살펴볼 수 있어요. 새로 시작하면 이전 기록은 지워져요.'),
    button('원본 내려받기', () => download('spelling-broken.txt', storage.getItem(KEY)), 'btn quiet'),
    button('새로 시작', () => { app.setState(emptyState()); app.go('home'); }));
}

setSound(app.state.sound);
if (loaded.status === 'corrupt') showScreen(corruptScreen());
else app.go('home');
