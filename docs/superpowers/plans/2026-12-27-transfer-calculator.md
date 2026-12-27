# 데이터 전송 시간 계산기 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 용량과 대역폭으로 전송 시간, 종료 시각, 백업 윈도우 내 완료 여부를 보여주는 정적 앱을 심심문방구에 추가한다.

**Architecture:** DOM을 쓰지 않는 함수는 `calc.js`에 모아 Node로 테스트한다. `app.js`는 폼을 읽어 `evaluate()`를 부르고 결과를 그리며, 저장과 링크 복사를 맡는다. 소개 글을 추가하면 첫 화면에 저절로 나온다.

**Tech Stack:** HTML, CSS, ES modules, `node:test`, Jekyll(기존)

**Spec:** `docs/superpowers/specs/2026-12-27-transfer-calculator-design.md`

## Global Constraints

- Node 24 이상, 외부 라이브러리와 외부 요청 없음
- 용량: B, KB, MB, GB, TB(1000) / KiB, MiB, GiB, TiB(1024). 대역폭: bps, Kbps, Mbps, Gbps, B/s, KB/s, MB/s, GB/s(모두 1000)
- 효율 1~100%, 기본 80%. 시작 시각은 항상 KST로 해석
- `localStorage` 키는 `transfer:v1`. 링크에 시나리오 이름을 담지 않음
- 앱 HTML에 front matter 없음, `<meta name="robots" content="noindex">`와 `../../`로 가는 "다른 앱 보기" 링크 필수
- 화면 문구는 한국어, 코드 주석은 영어. 커밋은 로컬에만 하고 AI 서명을 넣지 않음

## Review Focus

1. 빈칸·0·음수 입력: `NaN`이나 `Infinity` 대신 무엇을 고칠지 알려 준다. (Task 1)
2. 단위나 숫자가 깨진 공유 링크: 깨진 항목만 기본값으로 바꾸고 화면을 연다. (Task 1)
3. 깨진 저장값: 읽을 수 있는 시나리오만 남긴다. (Task 1)
4. 1 TiB를 1 bps로 보내는 것처럼 매우 긴 시간: 날짜 범위를 넘어도 멈추지 않는다. (Task 1)
5. 윈도우와 정확히 같은 시각에 완료: 초과가 아니라 완료로 판정한다. (Task 1)

---

### Task 1: 계산 함수

**Files:**
- Create: `apps/transfer/calc.js`
- Test: `tests/transfer/calc.test.js`

**Interfaces:**
- `Inputs`: `{ mode: 'time'|'rate', size, sizeUnit, rate, rateUnit, eff, start, window, target }`. 숫자 항목은 number(빈칸은 `NaN`), `start`는 `'YYYY-MM-DDTHH:mm'`, `window`와 `target`은 시간 단위. `window`만 비울 수 있고 빈칸은 `null`이다.
- Produces:
  - `SIZE_UNITS`, `RATE_UNITS`: 단위 이름 → 각각 byte, bps 배수
  - `defaults(nowMs): Inputs`: `time`, 2.5 TiB, 1 Gbps, 80, 현재 KST 분, 윈도우 5, 목표 5
  - `parseKst(text): number|null`
  - `evaluate(inputs): { error: string } | { seconds, endMs: number|null, overSeconds: number|null, requiredBps: number|null }`
  - `formatDuration(seconds): string`, `formatRate(bps): string`, `formatClock(ms, timeZone): string`
  - `cleanInputs(raw: object, nowMs): Inputs`: 문자열과 숫자를 모두 받고, 잘못된 항목은 기본값으로 바꾼다. `window`가 빈 문자열이나 `null`이면 `null`
  - `parseScenarios(text: string|null, nowMs): { name: string, inputs: Inputs }[]`

- [ ] **Step 1: 실패하는 테스트 작성**

```js
const NOW = Date.UTC(2026, 11, 26, 16, 0); // 2026-12-27 01:00 KST
const base = { ...defaults(NOW), start: '2026-12-27T01:00' };
const HUGE = { ...base, size: 1, rate: 1, rateUnit: 'bps' };

test('spec example', () => {
  const r = evaluate(base);
  assert.equal(Math.round(r.seconds), 27488);
  assert.equal(formatDuration(r.seconds), '7시간 38분');
  assert.equal(formatClock(r.endMs, 'Asia/Seoul'), '2026-12-27 08:38');
  assert.equal(formatClock(r.endMs, 'UTC'), '2026-12-26 23:38');
  assert.equal(formatDuration(r.overSeconds), '2시간 38분');
  assert.equal(formatRate(r.requiredBps), '1.53 Gbps');
});
test('units: decimal, binary, bits and bytes', () => {
  assert.equal(SIZE_UNITS.TB, 1e12);
  assert.equal(SIZE_UNITS.TiB, 1024 ** 4);
  assert.equal(RATE_UNITS['GB/s'], 8 * RATE_UNITS.Gbps);
  const gb = { ...base, size: 1, sizeUnit: 'GB', eff: 100 };
  assert.equal(evaluate(gb).seconds, 8);
  assert.equal(evaluate({ ...gb, rateUnit: 'GB/s' }).seconds, 1);
});
test('rate mode finds the bandwidth for the target time', () => {
  const r = evaluate({ ...base, mode: 'rate', rate: NaN, target: 5 });
  assert.equal(formatRate(r.requiredBps), '1.53 Gbps');
  assert.equal(formatClock(r.endMs, 'Asia/Seoul'), '2026-12-27 06:00');
});
test('finishing exactly at the window end is on time', () => {
  const r = evaluate({ ...base, size: 450, sizeUnit: 'GB', eff: 100, window: 1 });
  assert.ok(r.overSeconds <= 0);
});
test('an empty window gives no verdict', () => {
  const r = evaluate({ ...base, window: null });
  assert.equal(r.overSeconds, null);
  assert.equal(r.requiredBps, null);
});
test('bad input returns a message', () => {
  for (const bad of [{ size: 0 }, { size: NaN }, { rate: -1 }, { eff: 0 }, { eff: 101 },
    { start: '' }, { window: -1 }, { mode: 'rate', target: 0 }]) {
    assert.ok(evaluate({ ...base, ...bad }).error, JSON.stringify(bad));
  }
});
test('an end beyond the Date range is null', () => {
  assert.equal(evaluate({ ...HUGE, size: 1e6 }).endMs, null);
  assert.ok(evaluate(HUGE).seconds > 0);
});
test('durations and rates read naturally', () => {
  assert.deepEqual([0.4, 12, 303, 3600, 93780].map(formatDuration),
    ['1초 미만', '12초', '5분 3초', '1시간', '1일 2시간 3분']);
  assert.deepEqual([500, 1e6, 1e9].map(formatRate), ['500 bps', '1 Mbps', '1 Gbps']);
});
test('parseKst rejects impossible dates', () => {
  assert.equal(parseKst('2026-12-27T01:00'), NOW);
  assert.equal(parseKst('2026-02-30T01:00'), null);
});
test('a broken link keeps the valid fields', () => {
  const got = cleanInputs({ size: '10', sizeUnit: 'XB', eff: '999', window: '' }, NOW);
  assert.deepEqual(got, { ...defaults(NOW), size: 10, window: null });
  assert.equal(cleanInputs({ sizeUnit: 'toString' }, NOW).sizeUnit, 'TiB');
});
test('broken saved data keeps the readable scenarios', () => {
  assert.deepEqual(parseScenarios(null, NOW), []);
  assert.deepEqual(parseScenarios('{oops', NOW), []);
  const saved = JSON.stringify([{ name: 'DB 백업', inputs: base }, null, { name: 3 }]);
  assert.deepEqual(parseScenarios(saved, NOW), [{ name: 'DB 백업', inputs: base }]);
});
```

- [ ] **Step 2: 실패 확인** — `node --test 'tests/transfer/*.test.js'` → `calc.js`를 찾지 못해 FAIL
- [ ] **Step 3: `calc.js` 구현**
  - `seconds`: `time` 모드는 용량(bit) ÷ (bps × 효율), `rate` 모드는 목표 시간. `rate` 모드에서는 `rate`와 `window`를 검사하지 않고 `overSeconds`는 `null`이다.
  - `requiredBps`: 용량(bit) ÷ (윈도우 또는 목표 초) ÷ 효율
  - `overSeconds`: 소요 시간 − 윈도우. 절댓값이 0.001초보다 작으면 0으로 본다.
  - `formatDuration`: 1시간 이상은 분, 그 아래는 초로 반올림하고 0인 단위는 뺀다.
  - `formatRate`: 필요한 값보다 작게 보이지 않도록 소수 둘째 자리에서 올림한다. 부동소수점 오차로 `1 Gbps`가 `1.01`이 되지 않게 한다.
  - `formatClock`: `Intl.DateTimeFormat`, 24시간제, `YYYY-MM-DD HH:mm`
- [ ] **Step 4: 통과 확인** — 같은 명령 → 모두 PASS
- [ ] **Step 5: 커밋** — 이 계획 문서도 함께, `전송 시간 계산 함수 추가`

### Task 2: 앱 화면

**Files:**
- Create: `apps/transfer/index.html`, `apps/transfer/style.css`, `apps/transfer/app.js`

**Interfaces:**
- Consumes: Task 1의 모든 함수
- Produces: `/apps/transfer/`. 쿼리 키는 `Inputs`의 항목 이름과 같다.

- [ ] **Step 1: `index.html`, `style.css` 작성**
  - 위에서부터 제목과 "다른 앱 보기", 모드 전환(소요 시간 / 필요 대역폭), 입력, 결과, 시나리오 순으로 둔다. 모드에 따라 대역폭·윈도우 칸과 목표 시간 칸을 바꿔 보인다.
  - 효율은 슬라이더와 현재 값을 함께 보인다. 도움말: "회선 손실만 반영해요. 압축해서 보낸다면 용량에 압축 후 크기를 넣으세요."
  - 결과 아래 문구: "이론치예요. 디스크 속도나 동시 작업에 따라 더 걸릴 수 있어요."
  - 색은 `assets/css/site.css`의 `--sign #17594a`, `--wall #c9ecdc`, `--ink #12382f`, `--yellow #ffc93c`. 글꼴은 `--system` 목록, 숫자는 `tabular-nums`
  - 모든 입력에 `<label>`, 결과 영역에 `role="status"`, `<noscript>` 안내
- [ ] **Step 2: `app.js` 작성**
  - 처음 값은 `cleanInputs(Object.fromEntries(new URLSearchParams(location.search)), Date.now())`
  - `input` 이벤트마다 다시 계산한다. `error`면 결과 대신 그 문구를 보인다. `endMs`가 `null`이면 "날짜로 나타낼 수 없을 만큼 오래 걸려요"
  - 판정 문구: `⚠ 백업 윈도우 2시간 38분 초과`(빨간색) / `백업 윈도우 안에 끝나요 (여유 1시간)`. 여유가 0이면 괄호를 뺀다.
  - 시나리오: 같은 이름은 덮어쓴다. 이름은 `textContent`로만 넣는다. 저장이 막히면 "이 브라우저에서는 저장할 수 없어요"
  - 링크 복사: `navigator.clipboard`가 실패하면 링크를 선택된 읽기 전용 칸으로 보여준다. 입력 오류가 있으면 저장과 복사 버튼을 끈다.
- [ ] **Step 3: 브라우저 확인** — 저장소에서 `python3 -m http.server 8080 --bind 127.0.0.1` 실행 후 360px와 1280px 폭으로 확인
  - `/apps/transfer/?size=2.5&sizeUnit=TiB&rate=1&rateUnit=Gbps&eff=80&start=2026-12-27T01:00&window=5` → 7시간 38분, 2시간 38분 초과, 1.53 Gbps
  - 모드 전환, 저장 → 새로고침 → 불러오기 → 삭제, 복사한 링크 다시 열기, 용량 비우기
  - 가로 스크롤과 콘솔 오류 없음
- [ ] **Step 4: 커밋** — `데이터 전송 시간 계산기 화면 추가`

### Task 3: 가게에 진열

**Files:**
- Create: `_posts/2026-12-27-transfer.md`, `assets/apps/transfer/cover.svg`
- Modify: `README.md` (맞춤법 섬 모험 절 뒤)

- [ ] **Step 1: 표지와 소개 글 작성**
  - `cover.svg`: 640x380, 외부 글꼴이나 그림 참조 없음. 두 서버 사이로 데이터 상자가 지나가고 시계가 놓인 그림
  - front matter: `title: "데이터 전송 시간 계산기"`, `description: "용량과 대역폭으로 백업이 제시간에 끝나는지 보는 계산기"`, `app_url: /apps/transfer/`, `start: "계산하기"`, `image: /assets/apps/transfer/cover.svg`. `quiz`와 `share_image`는 넣지 않는다(기본 공유 그림 사용).
  - 본문: 할 수 있는 일, GB와 GiB·Gbps와 GB/s의 차이, 이론치라는 점, 저장은 이 브라우저에만 된다는 점
- [ ] **Step 2: README에 `데이터 전송 시간 계산기 (apps/transfer/)` 절 추가** — 테스트 명령과 `calc.js`/`app.js`의 역할
- [ ] **Step 3: 전체 확인** — `docker compose up`으로 첫 화면에 새 앱이 먼저 나오고, 소개 글(`/transfer/`)에서 앱으로 이동하며, 맞춤법 문제가 그대로 나오는지 확인. `node --test 'tests/**/*.test.js'` → 모두 PASS
- [ ] **Step 4: 커밋** — `데이터 전송 시간 계산기를 첫 화면에 진열`
