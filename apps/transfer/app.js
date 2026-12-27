import {
  RATE_UNITS, SIZE_UNITS, cleanInputs, evaluate, formatClock, formatDuration, formatRate, parseScenarios,
} from './calc.js';

// Every app on this site shares one localStorage, so the key carries the app name.
const KEY = 'transfer:v1';
const $ = (id) => document.getElementById(id);
const form = $('form');
const fields = form.elements;

function element(tag, text, className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

/* Form */

function readInputs() {
  const number = (name) => fields[name].valueAsNumber; // NaN when empty
  // An unfinished number like "1e" also has an empty value, so only a truly empty window means "no window".
  const isWindowEmpty = fields.window.value === '' && !fields.window.validity.badInput;
  return {
    mode: fields.mode.value,
    size: number('size'),
    sizeUnit: fields.sizeUnit.value,
    rate: number('rate'),
    rateUnit: fields.rateUnit.value,
    eff: number('eff'),
    start: fields.start.value,
    window: isWindowEmpty ? null : number('window'),
    target: number('target'),
  };
}

function fillForm(inputs) {
  for (const [name, value] of Object.entries(inputs)) fields[name].value = value ?? '';
  render();
}

/* Result */

function resultNodes(inputs, result) {
  if (result.error) return [element('p', result.error)];
  const isTimeMode = inputs.mode === 'time';
  const nodes = [
    element('p', isTimeMode ? '예상 소요 시간' : '필요 대역폭'),
    element('p', isTimeMode ? formatDuration(result.seconds) : formatRate(result.requiredBps), 'main-value'),
  ];

  if (result.overSeconds > 0) {
    nodes.push(element('p', `⚠ 백업 윈도우 ${formatDuration(result.overSeconds)} 초과`, 'verdict over'));
  } else if (result.overSeconds !== null) {
    const spare = result.overSeconds < 0 ? ` (여유 ${formatDuration(-result.overSeconds)})` : '';
    nodes.push(element('p', `백업 윈도우 안에 끝나요${spare}`, 'verdict'));
  }

  const rows = result.endMs === null
    ? [['종료 예정', '날짜로 나타낼 수 없을 만큼 오래 걸려요']]
    : [['종료 예정 (KST)', formatClock(result.endMs, 'Asia/Seoul')], ['종료 예정 (UTC)', formatClock(result.endMs, 'UTC')]];
  if (isTimeMode && result.requiredBps !== null) rows.push(['윈도우 안에 끝낼 대역폭', formatRate(result.requiredBps)]);
  const table = element('dl', '');
  table.append(...rows.flatMap(([name, value]) => [element('dt', name), element('dd', value)]));
  return [...nodes, table];
}

function render() {
  const inputs = readInputs();
  const result = evaluate(inputs);
  for (const field of form.querySelectorAll('[data-mode]')) field.hidden = field.dataset.mode !== inputs.mode;
  $('eff-value').textContent = `${inputs.eff}%`;
  $('result').replaceChildren(...resultNodes(inputs, result));
  $('copy').disabled = $('save').disabled = Boolean(result.error);
  $('copy-message').textContent = '';
  $('save-message').textContent = '';
  $('copy-link').hidden = true;
}

/* Sharing */

/** Leaves out empty fields the current mode does not use. An empty window is kept: it means "no window". */
function shareLink() {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries(readInputs())) {
    if (!Number.isNaN(value)) query.set(name, value ?? '');
  }
  return `${location.origin}${location.pathname}?${query}`;
}

async function copyLink() {
  const link = shareLink();
  try {
    await navigator.clipboard.writeText(link);
    $('copy-message').textContent = '링크를 복사했어요.';
  } catch {
    $('copy-message').textContent = '자동으로 복사하지 못했어요. 아래 링크를 복사해 주세요.';
    $('copy-link').value = link;
    $('copy-link').hidden = false;
    $('copy-link').select();
  }
}

/* Scenarios */

function loadScenarios() {
  try {
    return parseScenarios(localStorage.getItem(KEY), Date.now());
  } catch {
    return []; // storage is blocked
  }
}

function storeScenarios(scenarios) {
  try {
    localStorage.setItem(KEY, JSON.stringify(scenarios));
    return true;
  } catch {
    return false;
  }
}

function renderScenarios() {
  $('list').replaceChildren(...loadScenarios().map(({ name, inputs }) => {
    const open = element('button', name);
    open.addEventListener('click', () => fillForm(inputs));
    const remove = element('button', '삭제');
    remove.setAttribute('aria-label', `${name} 삭제`);
    remove.addEventListener('click', () => {
      const isStored = storeScenarios(loadScenarios().filter((item) => item.name !== name));
      $('save-message').textContent = isStored ? `'${name}'을(를) 삭제했어요.` : '이 브라우저에서는 삭제할 수 없어요.';
      renderScenarios();
    });
    open.type = remove.type = 'button';
    const row = element('li', '');
    row.append(open, remove);
    return row;
  }));
}

function saveScenario(event) {
  event.preventDefault();
  const nameField = event.target.elements.name;
  const name = nameField.value.trim();
  if (name === '') return;
  const others = loadScenarios().filter((item) => item.name !== name);
  const isStored = storeScenarios([...others, { name, inputs: readInputs() }]);
  $('save-message').textContent = isStored ? `'${name}'을(를) 저장했어요.` : '이 브라우저에서는 저장할 수 없어요.';
  if (isStored) nameField.value = '';
  renderScenarios();
}

for (const [name, units] of [['sizeUnit', SIZE_UNITS], ['rateUnit', RATE_UNITS]]) {
  fields[name].append(...Object.keys(units).map((unit) => new Option(unit)));
}
form.addEventListener('input', render);
form.addEventListener('submit', (event) => event.preventDefault()); // Enter must not reload the page
$('copy').addEventListener('click', copyLink);
$('save-form').addEventListener('submit', saveScenario);
fillForm(cleanInputs(Object.fromEntries(new URLSearchParams(location.search)), Date.now()));
renderScenarios();
