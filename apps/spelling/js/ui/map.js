import { loadContent } from '../content.js';
import { isGiftReady, isIslandOpen, MISSIONS } from '../profiles.js';
import { levelFor, pointsForLevel } from '../scoring.js';
import { character, sticker, stickerName } from './art.js';
import { button, el, progress, topBar } from './dom.js';

function levelBar(profile) {
  const level = levelFor(profile.score);
  const from = pointsForLevel(level);
  const to = pointsForLevel(level + 1);
  return el('div', { class: 'level-bar' },
    el('span', {}, `레벨 ${level}`),
    progress(profile.score - from, to - from, '다음 레벨까지'),
    el('span', {}, `${profile.score.toLocaleString()}점`));
}

export async function renderMap(app, { profileId }) {
  const profile = app.profile(profileId);
  const { islands, questions } = await loadContent(profile.level);
  const cleared = profile.cleared[profile.level] ?? [];
  const isReady = (index) => questions.some((q) => q.island === islands[index].id);
  const canPlay = (index) => isReady(index) && isIslandOpen(profile, islands, index);
  // The hero waits on the first island that is open but not cleared yet.
  const next = islands.findIndex((island, i) => canPlay(i) && !cleared.includes(island.id));

  const rows = islands.map((island, index) => {
    const isCleared = cleared.includes(island.id);
    const status = isCleared ? '깬 섬' : !isReady(index) ? '준비 중' : canPlay(index) ? '' : '잠긴 섬';
    return el('li', { class: 'island-row' },
      el('button', {
        type: 'button', class: 'island', disabled: !canPlay(index),
        onclick: () => app.go('adventure', { profileId, islandId: island.id }),
      }, island.name, status && el('small', {}, status)),
      isCleared && sticker(island.id),
      index === next && character(profile.avatar));
  });

  return el('section', { class: 'screen map' },
    topBar(profile.name, () => app.go('home')),
    levelBar(profile),
    // Islands go from the bottom of the screen to the top, like walking away.
    el('ol', { class: 'islands' }, ...rows),
    el('div', { class: 'row' },
      button(`스티커 ${profile.stickers.length}개`, () => app.go('stickers', { profileId }), 'btn quiet'),
      button('글자 비', () => app.go('rain', { profileId }), 'btn sea')));
}

export function missionLines({ missions }) {
  return missions.map((name) => el('p', {}, `특별 미션 '${name}' 성공! 스티커를 받았어요.`));
}

export function giftPanel(profile) {
  const { gift } = profile;
  if (!gift) return null;
  return el('div', { class: 'panel gift' },
    el('span', {}, '걸린 선물'),
    el('strong', {}, gift.name),
    progress(Math.min(gift.got, gift.need), gift.need, '선물까지 모은 스티커'),
    el('span', {}, isGiftReady(profile)
      ? '다 모았어요! 보호자에게 보여 주세요.'
      : `스티커 ${gift.need}개 중 ${gift.got}개 모음`));
}

export function renderStickers(app, { profileId }) {
  const profile = app.profile(profileId);
  const kinds = [...new Set(profile.stickers)];
  const countOf = (kind) => profile.stickers.filter((other) => other === kind).length;
  return el('section', { class: 'screen' },
    topBar(`${profile.name}의 스티커`, () => app.go('map', { profileId })),
    giftPanel(profile),
    profile.stickers.length === 0
      ? el('p', { class: 'panel' }, '아직 스티커가 없어요. 섬에서 도깨비를 이기면 받을 수 있어요.')
      : el('ul', { class: 'panel stickers' }, ...kinds.map((kind) =>
        el('li', {}, sticker(kind), `${stickerName(kind)} ${countOf(kind)}개`))),
    el('div', { class: 'panel' },
      el('h2', {}, '특별 미션'),
      el('ul', { class: 'missions' }, ...MISSIONS.map(({ id, name }) => {
        const isDone = profile.missions.includes(id);
        return el('li', { class: isDone ? 'done' : '' }, sticker(id), name, el('small', {}, isDone ? '성공' : '도전 중'));
      }))));
}
