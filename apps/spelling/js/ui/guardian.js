import { giveGift, isGiftReady, setGift } from '../profiles.js';
import { exportText, parseImport, resetPin } from '../storage.js';
import { character } from './art.js';
import { button, confirmBox, el, topBar } from './dom.js';
import { download } from './download.js';

const GIFT_NAME_MAX = 20;
const GIFT_NEED_MAX = 50;

function today() {
  const now = new Date();
  const two = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}${two(now.getMonth() + 1)}${two(now.getDate())}`;
}

export function renderGuardian(app) {
  const home = () => app.go('home');
  const screen = el('section', { class: 'screen' });

  // Keeps children from changing the gift by accident. It is not real security.
  function showLock() {
    const isNew = app.state.guardianPin === null;
    const input = el('input', { id: 'pin', type: 'password', inputmode: 'numeric', maxlength: 4, autocomplete: 'off' });
    const error = el('p', { class: 'error', role: 'alert' });
    const submit = (event) => {
      event.preventDefault();
      const pin = input.value;
      if (isNew && /^\d{4}$/.test(pin)) {
        app.setState({ ...app.state, guardianPin: pin });
        showSettings();
      } else if (!isNew && pin === app.state.guardianPin) {
        showSettings();
      } else {
        error.textContent = isNew ? '숫자 4개를 써 주세요.' : '번호가 달라요. 다시 써 주세요.';
        input.value = '';
        input.focus();
      }
    };
    const forget = async () => {
      if (!await confirmBox('번호를 새로 정하면 선물 설정이 모두 지워져요. 점수와 스티커는 그대로예요.', '새로 정하기')) return;
      app.setState(resetPin(app.state));
      showLock();
    };
    screen.replaceChildren(
      topBar('보호자 화면', home),
      el('form', { class: 'panel', onsubmit: submit },
        el('label', { for: 'pin' }, isNew ? '사용할 번호 4자리를 정해 주세요' : '번호 4자리를 써 주세요'),
        input, error,
        el('button', { type: 'submit', class: 'btn' }, isNew ? '번호 정하기' : '열기'),
        !isNew && button('번호를 잊었어요', forget, 'link')));
  }

  function profilePanel(profile) {
    const nameId = `gift-${profile.id}`;
    const needId = `need-${profile.id}`;
    const name = el('input', { id: nameId, type: 'text', maxlength: GIFT_NAME_MAX, autocomplete: 'off', value: profile.gift?.name ?? '' });
    const need = el('input', { id: needId, type: 'number', min: 1, max: GIFT_NEED_MAX, inputmode: 'numeric', value: profile.gift?.need ?? 5 });
    const message = el('p', { class: 'error', role: 'alert' });

    const save = (event) => {
      event.preventDefault();
      const count = Number(need.value);
      if (!name.value.trim() || !Number.isInteger(count) || count < 1 || count > GIFT_NEED_MAX) {
        message.textContent = `선물 이름과 1~${GIFT_NEED_MAX} 사이의 스티커 수를 써 주세요.`;
        return;
      }
      app.update(setGift(profile, { name: name.value.trim(), need: count }));
      showSettings(`${profile.name}의 선물을 저장했어요.`);
    };
    const give = () => {
      app.update(giveGift(profile));
      showSettings(`${profile.name}의 선물 스티커를 0개부터 다시 모아요.`);
    };
    const remove = async () => {
      if (!await confirmBox(`${profile.name}의 점수와 스티커를 모두 지울까요? 되돌릴 수 없어요.`, '지우기')) return;
      app.setState({ ...app.state, profiles: app.state.profiles.filter((other) => other.id !== profile.id) });
      showSettings(`${profile.name}의 기록을 지웠어요.`);
    };

    return el('form', { class: 'panel guard', onsubmit: save, novalidate: true },
      el('div', { class: 'guard-head' }, character(profile.avatar), el('h2', {}, profile.name)),
      profile.gift && el('p', {}, `지금 ${profile.gift.got}개 모았어요. ${isGiftReady(profile) ? '선물을 줄 차례예요!' : ''}`),
      el('label', { for: nameId }, '선물 이름'), name,
      el('label', { for: needId }, '필요한 스티커 수'), need,
      message,
      el('button', { type: 'submit', class: 'btn' }, '선물 저장'),
      isGiftReady(profile) && button('선물 줬어요', give, 'btn sun'),
      button('프로필 삭제', remove, 'link'));
  }

  function backupPanel() {
    const message = el('p', { class: 'error', role: 'alert' });
    const file = el('input', {
      type: 'file', accept: '.json,application/json', hidden: true,
      onchange: async () => {
        const text = await file.files[0].text();
        file.value = ''; // lets the same file be chosen again
        const result = parseImport(text);
        if (!result.ok) {
          message.textContent = `${result.reason} 지금 기록은 그대로예요.`;
          return;
        }
        const names = result.state.profiles.map((profile) => profile.name).join(', ') || '없음';
        if (!await confirmBox(`지금 기록이 모두 바뀌어요. 가져올 친구: ${names}`, '가져오기')) return;
        app.setState(result.state);
        showSettings('기록을 가져왔어요.');
      },
    });
    return el('div', { class: 'panel' },
      el('h2', {}, '기록 보관'),
      el('p', {}, '기록은 이 기기에만 있어요. 아이폰과 아이패드는 한동안 열지 않으면 기록을 지울 수 있으니 가끔 내보내 두세요.'),
      button('기록 내보내기', () => download(`spelling-backup-${today()}.json`, exportText(app.state)), 'btn quiet'),
      button('기록 가져오기', () => file.click(), 'btn quiet'),
      file, message);
  }

  function installPanel() {
    return el('div', { class: 'panel' },
      el('h2', {}, '홈 화면에 추가하기'),
      el('p', {}, '아이폰·아이패드: Safari의 공유 버튼을 누르고 \'홈 화면에 추가\'를 골라요.'),
      el('p', {}, '안드로이드: Chrome의 메뉴를 열고 \'홈 화면에 추가\'를 골라요.'),
      el('p', {}, '홈 화면 앱과 Safari의 기록은 서로 다를 수 있으니 게임을 시작하기 전에 추가하세요. 이미 시작했다면 기록을 내보낸 뒤 홈 화면 앱에서 가져오세요.'));
  }

  function showSettings(notice) {
    screen.replaceChildren(...[
      topBar('보호자 화면', home),
      notice && el('p', { class: 'notice', role: 'status' }, notice),
      app.state.profiles.length === 0 && el('p', { class: 'panel' }, '친구를 만들면 여기에서 선물을 걸 수 있어요.'),
      ...app.state.profiles.map(profilePanel),
      backupPanel(),
      installPanel(),
    ].filter(Boolean));
    window.scrollTo(0, 0);
  }

  showLock();
  return screen;
}
