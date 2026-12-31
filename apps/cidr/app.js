import {
  MAX_PAIRS, MAX_RECENT, analyze, cidrText, cloudHosts, findOverlaps, parseCidr, parseList, parseSaved,
  specialLabels, split, splitPrefixes, toCsv,
} from './calc.js';

// Every app on this site shares one localStorage, so the key carries the app name.
const KEY = 'cidr:v1';
const MAX_BAD_LINES = 10;
const $ = (id) => document.getElementById(id);
const form = $('form');
const fields = form.elements;

const count = (n) => n.toLocaleString('ko-KR');

function element(tag, text = '', className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

function definitionList(rows) {
  const list = element('dl');
  list.append(...rows.flatMap(([name, value]) => [element('dt', name), element('dd', value)]));
  return list;
}

/* Results: each view returns the headline and the nodes below it. */

function blockNotes(block) {
  const nodes = [];
  if (block.isAdjusted) nodes.push(element('p', `네트워크 주소에 맞춰 계산했어요: ${cidrText(block)}`, 'help'));
  const labels = specialLabels(block).map(({ name, isPartial }) => (
    element('span', isPartial ? `${name} 일부 포함` : name, isPartial ? 'label partial' : 'label')
  ));
  if (labels.length > 0) {
    const row = element('p', '', 'labels');
    row.append(...labels);
    nodes.push(row);
  }
  return nodes;
}

function analyzeView(block) {
  const info = analyze(block);
  return {
    summary: `호스트 ${count(info.hosts)}개`,
    detail: [
      ...blockNotes(block),
      definitionList([
        ['네트워크', info.network ?? '없음'],
        ['브로드캐스트', info.broadcast ?? '없음'],
        ['첫 호스트', info.first],
        ['마지막 호스트', info.last],
        ['넷마스크', info.netmask],
        ['와일드카드', info.wildcard],
        ['전체 주소', `${count(info.total)}개`],
      ]),
      element('h2', '클라우드 서브넷으로 쓴다면'),
      definitionList(cloudHosts(block).map(({ name, hosts, note }) => [name, hosts === null ? note : `${count(hosts)}개`])),
      element('p', '업체가 서브넷마다 미리 쓰는 주소를 뺀 수예요. GCP는 기본 범위 기준이에요.', 'help'),
    ],
  };
}

function splitView(block) {
  const newPrefix = Number(fields.prefix.value);
  if (newPrefix === 0) return { summary: '더 나눌 수 없어요', detail: [] };
  const subnets = split(block, newPrefix);
  const table = element('table');
  const head = table.createTHead().insertRow();
  for (const title of ['서브넷', '호스트 범위', '호스트 수']) {
    const cell = element('th', title);
    cell.scope = 'col';
    head.append(cell);
  }
  const body = table.createTBody();
  for (const subnet of subnets) {
    const { first, last, hosts } = analyze(subnet);
    const range = first === last ? first : `${first} ~ ${last}`;
    body.insertRow().append(...[cidrText(subnet), range, count(hosts)].map((text) => element('td', text)));
  }
  const scroller = element('div', '', 'scroller');
  scroller.tabIndex = 0; // lets the keyboard scroll the table
  scroller.append(table);
  return { summary: `/${newPrefix} ${count(subnets.length)}개`, detail: [...blockNotes(block), scroller], csv: toCsv(subnets) };
}

function overlapView() {
  const { blocks, badLines } = parseList(fields.list.value);
  const detail = [];
  if (badLines.length > 0) {
    detail.push(element('p', `읽지 못한 값 ${count(badLines.length)}개는 빼고 검사했어요.`, 'verdict over'));
    const list = element('ul', '', 'bad-lines');
    list.append(...badLines.slice(0, MAX_BAD_LINES).map(({ line, text }) => element('li', `${line}번째 줄: ${text}`)));
    if (badLines.length > MAX_BAD_LINES) list.append(element('li', `외 ${count(badLines.length - MAX_BAD_LINES)}개`));
    detail.push(list);
  }
  if (blocks.length < 2) return { summary: '두 개 이상 넣어 주세요', detail };

  const result = findOverlaps(blocks);
  if (result.count > 0) {
    const list = element('ul', '', 'pairs');
    list.append(...result.pairs.map(({ outer, inner }) => {
      const isSame = outer.prefix === inner.prefix;
      const item = element('li');
      item.append(
        element('strong', `${cidrText(outer)} ${isSame ? '=' : '⊃'} ${cidrText(inner)}`),
        element('span', isSame
          ? `${outer.line}번째 줄과 ${inner.line}번째 줄이 같은 대역이에요`
          : `${outer.line}번째 줄이 ${inner.line}번째 줄을 포함해요`, 'help'),
      );
      return item;
    }));
    detail.push(list);
    if (result.count > MAX_PAIRS) detail.push(element('p', `앞의 ${count(MAX_PAIRS)}쌍만 보여 줘요.`, 'help'));
  }
  return {
    summary: result.count > 0 ? `⚠ 겹치는 대역 ${count(result.count)}쌍` : '겹치는 대역이 없어요',
    isBad: result.count > 0,
    detail: [element('p', `대역 ${count(blocks.length)}개를 검사했어요.`, 'help'), ...detail],
  };
}

function currentView() {
  if (fields.mode.value === 'overlap') return overlapView();
  const block = parseCidr(fields.cidr.value);
  if (!block) return { summary: 'CIDR을 확인해 주세요', detail: [element('p', '10.20.0.0/22처럼 넣어 주세요. IPv4만 계산해요.')] };
  return fields.mode.value === 'split' ? splitView(block) : analyzeView(block);
}

// Kept apart from the select, whose options change while an address is being typed ('/2' on the way to '/22').
let wantedPrefix = 24;

/** Offers only the sizes this block can be split into, and picks the wanted one when it fits. */
function updatePrefixes() {
  const block = parseCidr(fields.cidr.value);
  if (!block) return;
  const prefixes = splitPrefixes(block);
  const chosen = prefixes.includes(wantedPrefix) ? wantedPrefix : prefixes[0];
  fields.prefix.replaceChildren(...prefixes.map((prefix) => (
    new Option(`/${prefix} (${count(2 ** (prefix - block.prefix))}개)`, prefix, false, prefix === chosen)
  )));
  fields.prefix.disabled = prefixes.length === 0;
}

let csv = '';

function render() {
  for (const field of form.querySelectorAll('[data-modes]')) {
    field.hidden = !field.dataset.modes.split(' ').includes(fields.mode.value);
  }
  updatePrefixes();
  const view = currentView();
  $('summary').textContent = view.summary;
  $('summary').classList.toggle('over', Boolean(view.isBad));
  $('detail').replaceChildren(...view.detail);
  csv = view.csv ?? '';
  $('csv').hidden = csv === '';
  $('copy-message').textContent = '';
  $('copy-text').hidden = true;
}

async function copyCsv() {
  try {
    await navigator.clipboard.writeText(csv);
    $('copy-message').textContent = 'CSV를 복사했어요.';
  } catch {
    $('copy-message').textContent = '자동으로 복사하지 못했어요. 아래 내용을 복사해 주세요.';
    $('copy-text').value = csv;
    $('copy-text').hidden = false;
    $('copy-text').select();
  }
}

/* Recent entries */

function loadSaved() {
  try {
    return parseSaved(localStorage.getItem(KEY));
  } catch {
    return { isOn: false, recent: [] }; // storage is blocked
  }
}

function store(saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
    $('remember-message').textContent = '';
  } catch {
    $('remember-message').textContent = '이 브라우저에서는 저장할 수 없어요.';
  }
  renderRecent();
}

function renderRecent() {
  const { isOn, recent } = loadSaved();
  $('remember').checked = isOn;
  $('recent').replaceChildren(...recent.map((cidr) => {
    const button = element('button', cidr);
    button.type = 'button';
    button.addEventListener('click', () => {
      fields.cidr.value = cidr;
      render();
    });
    const item = element('li');
    item.append(button);
    return item;
  }));
}

function rememberCidr() {
  const block = parseCidr(fields.cidr.value);
  const { isOn, recent } = loadSaved();
  if (!block || !isOn) return;
  const cidr = cidrText(block);
  store({ isOn, recent: [cidr, ...recent.filter((item) => item !== cidr)].slice(0, MAX_RECENT) });
}

fields.prefix.addEventListener('input', () => { wantedPrefix = Number(fields.prefix.value); }); // runs before render
form.addEventListener('input', render);
form.addEventListener('submit', (event) => event.preventDefault()); // Enter must not reload the page
fields.cidr.addEventListener('change', rememberCidr); // fires on Enter or when leaving the field, not on every key
$('remember').addEventListener('change', (event) => store({ isOn: event.target.checked, recent: [] }));
$('copy').addEventListener('click', copyCsv);
render();
renderRecent();
