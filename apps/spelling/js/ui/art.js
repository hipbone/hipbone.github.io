import { svg } from './dom.js';

const INK = '#17405e';
const SKIN = '#fff0dc';

const face = (x, y) => `
  <circle cx="${x - 11}" cy="${y}" r="5.5" fill="${INK}"/><circle cx="${x + 11}" cy="${y}" r="5.5" fill="${INK}"/>
  <path d="M${x - 8} ${y + 11}q8 9 16 0" stroke="${INK}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
const legs = (a, b, color) =>
  `<path d="M${a} 134v10M${b} 134v10" stroke="${color}" stroke-width="13" stroke-linecap="round"/>`;
const strokeLetter = (path, color) =>
  `<path d="${path}" stroke="${color}" stroke-width="36" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;

// Each hero is a Korean consonant with a face.
const CHARACTERS = {
  hieut: { name: '히읗', markup: `${legs(44, 86, '#d9552f')}<rect x="51" y="4" width="28" height="13" rx="6.5" fill="#ff7f50"/><rect x="20" y="25" width="90" height="16" rx="8" fill="#ff7f50"/><circle cx="65" cy="92" r="47" fill="#ff7f50"/><circle cx="65" cy="92" r="31" fill="${SKIN}"/>${face(65, 88)}` },
  mieum: { name: '미음', markup: `${legs(44, 86, '#5a3aa8')}<rect x="18" y="43" width="94" height="94" rx="16" fill="#8a63d8"/><rect x="34" y="59" width="62" height="62" rx="8" fill="${SKIN}"/>${face(65, 86)}` },
  ieung: { name: '이응', markup: `${legs(44, 86, '#c98a00')}<circle cx="65" cy="90" r="48" fill="#ffc531"/><circle cx="65" cy="90" r="32" fill="${SKIN}"/>${face(65, 86)}` },
  giyeok: { name: '기역', markup: `${legs(98, 98, '#b03a5c')}${strokeLetter('M32 60H98V120', '#f0648c')}<ellipse cx="60" cy="62" rx="27" ry="15" fill="${SKIN}"/>${face(60, 57)}` },
  nieun: { name: '니은', markup: `${legs(44, 90, '#1d7f86')}${strokeLetter('M34 42V112H98', '#36b3b8')}<ellipse cx="70" cy="113" rx="27" ry="15" fill="${SKIN}"/>${face(70, 108)}` },
  siot: { name: '시옷', markup: `${legs(30, 100, '#3d7a2a')}${strokeLetter('M65 48 30 122M65 60 100 122', '#6cb84a')}<ellipse cx="65" cy="70" rx="25" ry="21" fill="${SKIN}"/>${face(65, 65)}` },
};

export const AVATARS = Object.keys(CHARACTERS);
export const avatarName = (avatar) => CHARACTERS[avatar]?.name ?? '';

export function character(avatar) {
  return svg('0 0 130 150', (CHARACTERS[avatar] ?? CHARACTERS.hieut).markup, 'hero');
}

// One goblin per island: same friendly face, different colours and hair.
const GOBLINS = [
  { skin: '#23b5a0', cheek: '#6fdccb', hair: '#7a3fc4', cut: 'M30 76 46 44 62 56 78 30 92 52 110 30 120 56 138 46 150 78C120 58 60 58 30 76Z' },
  { skin: '#e8875a', cheek: '#ffc0a0', hair: '#7c3b20', cut: 'M28 80C26 36 60 26 90 26s64 10 62 54C130 60 50 60 28 80Z' },
  { skin: '#7f9cf0', cheek: '#b9caff', hair: '#2d3f94', cut: 'M34 72Q50 20 70 50 90 10 110 50 130 20 146 72 90 48 34 72Z' },
  { skin: '#b8c94a', cheek: '#e2ee90', hair: '#4e6b1c', cut: 'M30 78 40 40 90 22 140 40 150 78 120 60 100 74 80 60 60 74Z' },
  { skin: '#e27aa8', cheek: '#ffbcd6', hair: '#8c2458', cut: 'M32 74c-10-30 20-46 30-26 6-26 50-26 56 0 10-20 40-4 30 26-30-18-86-18-116 0Z' },
];

export function goblin(index) {
  const g = GOBLINS[index % GOBLINS.length];
  return svg('0 0 180 192', `
    <path d="M58 48 48 8 82 38ZM122 48 132 8 98 38Z" fill="#fff3cf"/>
    <path d="M22 122C18 60 50 32 90 32s72 28 68 90c-2 52-22 68-68 68s-66-16-68-68Z" fill="${g.skin}"/>
    <path d="${g.cut}" fill="${g.hair}"/>
    <circle cx="62" cy="100" r="18" fill="#fff"/><circle cx="118" cy="100" r="18" fill="#fff"/>
    <circle cx="65" cy="102" r="9" fill="#1b1a4d"/><circle cx="115" cy="102" r="9" fill="#1b1a4d"/>
    <path d="M56 144q34 14 68 0c0 26-14 36-34 36s-34-10-34-36Z" fill="#1b1a4d"/>
    <path d="M68 148l6 12 8-10Z" fill="#fff"/>
    <circle cx="40" cy="128" r="8" fill="${g.cheek}"/><circle cx="140" cy="128" r="8" fill="${g.cheek}"/>`, 'goblin');
}

// Sticker pictures, one per island topic and mission.
const STICKERS = {
  batchim: ['별', '<path d="M30 9l6.5 13.5 15 2-11 10.300 2.800 14.700L30 42.500 16.700 49.500l2.800-14.700-11-10.300 15-2Z" fill="#ffc531"/>'],
  confuse: ['하트', '<path d="M30 50C4 32 12 12 25 14q4 1 5 7 1-6 5-7c13-2 21 18-5 36Z" fill="#ef5b7b"/>'],
  spacing: ['우산', '<path d="M9 33a21 19 0 0 1 42 0Z" fill="#4f7fe0"/><path d="M30 33v12q0 6 6 5" stroke="#17405e" stroke-width="4" fill="none" stroke-linecap="round"/>'],
  sound: ['종', '<path d="M30 12c-11 0-13 10-13 18 0 6-4 7-4 11h34c0-4-4-5-4-11 0-8-2-18-13-18Z" fill="#f59f1e"/><circle cx="30" cy="46" r="5" fill="#a8693f"/>'],
  vowel: ['물고기', '<path d="M12 30c8-14 26-14 34 0-8 14-26 14-34 0Z" fill="#36b3b8"/><path d="M42 30l12-10v20Z" fill="#1d7f86"/><circle cx="21" cy="28" r="3" fill="#17405e"/>'],
  ending: ['달', '<path d="M38 11a20 20 0 1 0 11 31A17 17 0 0 1 38 11Z" fill="#f2b705"/>'],
  honor: ['꽃', '<g fill="#e27aa8"><circle cx="30" cy="17" r="9"/><circle cx="43" cy="27" r="9"/><circle cx="38" cy="42" r="9"/><circle cx="22" cy="42" r="9"/><circle cx="17" cy="27" r="9"/></g><circle cx="30" cy="31" r="8" fill="#ffd95a"/>'],
  saisiot: ['나뭇잎', '<path d="M12 48C8 22 28 10 50 12c2 24-12 40-38 36Z" fill="#5cc46a"/><path d="M12 48 38 24" stroke="#2f7a3d" stroke-width="4" stroke-linecap="round"/>'],
  tricky: ['버섯', '<path d="M9 31C9 6 51 6 51 31Z" fill="#e0523f"/><rect x="23" y="31" width="14" height="18" rx="5" fill="#f6dfc0"/><circle cx="22" cy="23" r="4" fill="#fff"/><circle cx="36" cy="20" r="5" fill="#fff"/>'],
  loanword: ['풍선', '<ellipse cx="30" cy="25" rx="15" ry="17" fill="#ff7f50"/><path d="M30 42q-6 5 0 11" stroke="#17405e" stroke-width="3" fill="none" stroke-linecap="round"/>'],
  work: ['연필', '<path d="M14 46l3-11 22-22 8 8-22 22Z" fill="#ffc531"/><path d="M14 46l3-11 8 8Z" fill="#17405e"/><path d="M39 13l4-4 8 8-4 4Z" fill="#ef5b7b"/>'],
  combo10: ['왕관', '<path d="M11 44 8 18l12 10 10-16 10 16 12-10-3 26Z" fill="#f2b705"/><circle cx="30" cy="36" r="4" fill="#ef5b7b"/>'],
  rain30: ['물방울', '<path d="M30 9c10 14 16 20 16 28a16 16 0 0 1-32 0c0-8 6-14 16-28Z" fill="#4aa8e8"/><path d="M23 38a8 8 0 0 0 6 7" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>'],
  duel1: ['트로피', '<path d="M18 11h24v12c0 9-5 14-12 14s-12-5-12-14Z" fill="#f2b705"/><path d="M18 15h-7c0 9 3 12 8 12M42 15h7c0 9-3 12-8 12" stroke="#f2b705" stroke-width="4" fill="none"/><path d="M27 36h6v7h7v6H20v-6h7Z" fill="#a8693f"/>'],
};

export const stickerName = (kind) => STICKERS[kind]?.[0] ?? '별';

export function sticker(kind) {
  const [, markup] = STICKERS[kind] ?? STICKERS.batchim;
  return svg('0 0 60 60', `<circle cx="30" cy="30" r="29" fill="#fff" stroke="#cfe3ee" stroke-width="2"/><g transform="translate(6 6) scale(.8)">${markup}</g>`, 'sticker');
}

const HEART = '<path d="M12 21C-2 11 4 2 9 4q2 1 3 3 1-2 3-3c5-2 11 7-3 17Z" fill="currentColor"/>';

export function hearts(left, total) {
  const box = document.createElement('span');
  box.className = 'hearts';
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', `남은 기회 ${left}번`);
  for (let i = 0; i < total; i += 1) box.append(svg('0 0 24 24', HEART, i < left ? 'on' : 'off'));
  return box;
}
