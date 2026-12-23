# 맞춤법 섬 모험 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 휴대폰·태블릿에서 즐기는 한글 맞춤법 게임(섬 모험, 글자 비, 번갈아 대결)을 블로그의 첫 미니 웹앱으로 만든다.

**Architecture:** 게임 규칙은 화면을 모르는 순수 함수로 만들고 Node로 테스트한다. 화면 모듈은 규칙 함수가 돌려준 상태를 그리기만 한다. 문제는 난이도별 JSON에 두고, 기록은 저장 모듈 하나만 `localStorage`에 쓴다.

**Tech Stack:** HTML, CSS, JavaScript ES modules, Node 24 내장 테스트(`node --test`), Jekyll(기존)

**Spec:** `docs/superpowers/specs/2026-12-24-spelling-game-design.md`

## Global Constraints

- 앱에 npm 패키지, 빌드 단계, 외부 요청(CDN, 분석)을 쓰지 않는다. `package.json`을 만들지 않는다.
- `apps/spelling/` 파일에는 front matter를 넣지 않는다. 경로는 모두 상대 경로로 쓴다.
- 화면 문구는 한국어, 코드 주석과 이름은 영어로 쓴다.
- 사용자가 입력한 글자는 `textContent`로만 넣는다.
- 폭 360px 세로 화면부터 지원하고, 누르는 영역은 최소 48px로 한다. `prefers-reduced-motion`을 따른다.
- 정답과 오답을 색만으로 구분하지 않는다.
- 국립국어원 자료와 대조하지 못한 문제는 넣지 않는다. 부족하면 채우지 말고 수를 보고한다.
- 작업은 `spelling-game` 브랜치에서 하고 작업마다 커밋한다. 커밋 메시지에 AI 서명을 넣지 않는다. **push하지 않는다.**

## Review Focus

1. 답 버튼을 빠르게 두 번 누름 → 한 번만 채점한다. (Task 3)
2. 글자 비 도중 화면을 끄거나 다른 앱으로 이동 → 멈췄다가 그 자리에서 이어진다. (Task 4, 9)
3. 섬 모험 도중 새로고침 → 그때까지의 점수와 푼 기록이 남는다. (Task 8)
4. 별명이 비었거나 길거나 HTML·이모지가 들어감 → 거르거나 글자 그대로 보인다. (Task 5, 7)
5. 확인된 문제가 적은 섬 → 멈추지 않고 오래된 문제부터 다시 낸다. (Task 2)

## File Structure

```
apps/spelling/
  index.html
  css/base.css            색, 글꼴, 버튼, 공통 배치
  css/screens.css         화면별 모양과 움직임
  fonts/                  Jua woff2, OFL.txt
  icons/                  홈 화면 아이콘
  manifest.webmanifest
  data/{e1,e2,m,a}.json
  js/config.js            모든 조정 숫자, 난이도 목록
  js/scoring.js           콤보, 레벨
  js/picker.js            출제 순서
  js/round.js             섬 모험 한 판
  js/rain.js              글자 비
  js/duel.js              번갈아 대결
  js/profiles.js          점수, 스티커, 미션, 선물
  js/storage.js           저장, 내보내기, 가져오기
  js/content.js           문제 파일 읽기
  js/sound.js             효과음
  js/main.js              시작, 화면 전환
  js/ui/{dom,art,home,map,quiz,rain,duel,guardian}.js
tests/spelling/{scoring,picker,round,rain,duel,profiles,storage,content}.test.js
tests/spelling/report.js  문제 수량과 검토용 표 출력
```

**공통 자료형** (모든 작업에서 같은 이름을 쓴다)

```
Level    = 'e1' | 'e2' | 'm' | 'a'
Question = { id, level, island, point, sentence, answer, wrong, explain, source }
Word     = { id, right, wrong, explain, source }
Content  = { level, islands: [{ id, name }], questions: Question[], words: Word[] }
Profile  = { id, name, avatar, level, score, turn, seen: {[questionId]: turn},
             wrongPoints: string[], cleared: {[level]: islandId[]},
             stickers: string[], missions: string[], rainPops,
             gift: null | { name, need, got } }
AppState = { version: 1, profiles: Profile[], guardianPin: null | string, sound: boolean }
```

상태를 바꾸는 규칙 함수는 입력을 고치지 않고 새 객체를 돌려준다. 무작위가 필요하면 `rng: () => number`(0 이상 1 미만)를 받는다.

---

### Task 1: 뼈대, 점수와 레벨

**Files:**
- Create: `apps/spelling/js/config.js`, `apps/spelling/js/scoring.js`
- Modify: `_config.yml` (`exclude`에 `docs`, `tests` 추가)
- Test: `tests/spelling/scoring.test.js`

**Interfaces:**
- Produces: `comboBonus(combo): number`, `answerPoints(combo): number`(이번 정답을 포함한 콤보), `levelFor(score): number`, `pointsForLevel(level): number`
- Produces `config.js`: `LEVELS = [{id:'e1',name:'초등 저학년'},{id:'e2',name:'초등 고학년'},{id:'m',name:'중·고등'},{id:'a',name:'성인'}]`, `WALK_COUNT=5`, `BOSS_HITS=5`, `BOSS_MISSES=3`, `BASE_POINTS=100`, `COMBO_STEP=20`, `COMBO_MAX=100`, `RAIN_POINTS=50`, `RAIN_LIVES=3`, `RAIN_FALL_MS={e1:9000,e2:8000,m:7000,a:6000}`, `RAIN_SPEEDUP_EVERY=10`, `RAIN_SPEEDUP=0.9`, `RAIN_MIN_FALL_MS=3500`, `DUEL_COUNT=5`, `MAX_PROFILES=8`, `NAME_MAX=8`

- [ ] **Step 1:** `git switch -c spelling-game` 후 설계 문서, 시안, 이 계획을 커밋한다: `맞춤법 게임 설계와 구현 계획 추가`
- [ ] **Step 2: 실패하는 테스트 작성**

```js
test('combo bonus grows by 20 from the 2nd answer and stops at 100', () => {
  assert.deepEqual([0, 1, 2, 3, 6, 7, 20].map(comboBonus), [0, 0, 20, 40, 100, 100, 100]);
  assert.equal(answerPoints(1), 100);
  assert.equal(answerPoints(3), 140);
});
test('level boundaries follow 250*L*(L-1)', () => {
  assert.deepEqual([0, 499, 500, 1499, 1500, 3000].map(levelFor), [1, 1, 2, 2, 3, 4]);
  assert.equal(pointsForLevel(3), 1500);
});
```
- [ ] **Step 3:** `node --test 'tests/spelling/*.test.js'` → 모듈이 없어 FAIL
- [ ] **Step 4:** 두 파일을 구현하고 `_config.yml`을 고친다.
- [ ] **Step 5:** 같은 명령 → PASS. 커밋: `맞춤법 게임 점수 규칙 추가`

### Task 2: 출제 순서

**Files:** Create `apps/spelling/js/picker.js` / Test `tests/spelling/picker.test.js`

**Interfaces:**
- Produces: `pickQuestions({ questions, count, seen, wrongPoints, rng }): Question[]`

규칙: 표현(`point`)마다 문장 하나를 고른다(안 본 것, 없으면 가장 오래전에 본 것). 표현은 틀린 것 → 안 본 문장이 있는 것 → 오래된 것 순이고, 같은 순위끼리는 섞는다. `count`가 표현 수보다 많을 때만 남은 문장으로 같은 과정을 되풀이한다. 그래도 모자라면 있는 만큼만 돌려준다.

- [ ] **Step 1: 실패하는 테스트 작성** (`make(points, sentences)`로 가짜 문제를 만든다)

```js
test('12 picks from 12 points never repeat a point', …)      // new Set(points).size === 12
test('unseen questions come before seen ones', …)            // 12 points x 3; after 3 rounds of 12, all 36 ids were used once
test('a missed point comes first with a different sentence', …) // seen {p1-a:1}, wrongPoints ['p1'] → [0].point==='p1' && [0].id!=='p1-a'
test('when everything was seen, the oldest comes first', …)
test('a small island repeats points instead of failing', …)  // 2 points x 3, count 12 → 6 distinct ids
```
- [ ] **Step 2:** 실행 → FAIL
- [ ] **Step 3:** 구현 후 실행 → PASS. 커밋: `문제 출제 순서 추가`

### Task 3: 섬 모험 한 판과 번갈아 대결

**Files:** Create `apps/spelling/js/round.js`, `apps/spelling/js/duel.js` / Test `round.test.js`, `duel.test.js`

**Interfaces:**
- Consumes: `answerPoints`, `config.js`
- Produces:
  - `createRound(): Round`, `Round = { phase:'walk'|'boss'|'won'|'lost', index, combo, bossHits, bossMisses, lastGain }`
  - `answerRound(round, index, correct): Round` (`index`가 현재 번호와 다르거나 판이 끝났으면 받은 객체를 그대로 돌려준다)
  - `retryBoss(round): Round` (`lost`일 때만. 대결 횟수와 콤보를 0으로, `index`는 이어감)
  - `createDuel(playerIds): Duel`, `Duel = { playerIds, turn, index, scores: {[id]: number}, done }`
  - `answerDuel(duel, index, correct): Duel` (`index`는 대결 전체의 0부터 시작하는 번호. 한 문제마다 다음 사람 차례)
  - `duelWinners(duel): string[]`

- [ ] **Step 1: 실패하는 테스트 작성**

```js
test('boss starts after 5 answers even when all were wrong', …)
test('5 boss hits win; a perfect run reaches combo 10', …)
test('3 boss misses lose and lastGain is 0, never negative', …)
test('a second tap with the same index is ignored', () => {
  const once = answerRound(createRound(), 0, true);
  assert.equal(answerRound(once, 0, true), once);
});
test('retryBoss keeps index and resets hits, misses and combo', …)
test('duel alternates players and ends after 5 questions each', …) // 3 players → done at 15
test('each correct duel answer is exactly 100, no combo', …)
test('a tie returns every top player', …)
```
- [ ] **Step 2:** 실행 → FAIL
- [ ] **Step 3:** 구현 후 실행 → PASS. 커밋: `섬 모험과 대결 규칙 추가`

### Task 4: 글자 비 규칙

**Files:** Create `apps/spelling/js/rain.js` / Test `rain.test.js`

**Interfaces:**
- Produces:
  - `createRain({ words, level, rng }): Rain`, `Rain = { drops: Drop[], lives, pops, score, missed: Word[], over, … }`
  - `Drop = { id, word: Word, text, isWrong, x, y }` (`x`, `y`는 0~1. `y`가 1이면 바다)
  - `tickRain(rain, dtMs): Rain` (한 번에 최대 100ms만 진행)
  - `tapDrop(rain, dropId): Rain`

규칙: 낱말 간격은 현재 낙하 시간의 1/3이다. 틀린 말이 나올 확률은 0.5다. 낱말 목록을 섞어 다 쓴 뒤에만 다시 쓴다. 화면에 같은 낱말이 동시에 나오지 않는다. 낙하 시간은 10개를 터뜨릴 때마다 0.9배, 최소 3500ms다. `missed`에는 바다에 빠뜨린 틀린 말과 잘못 누른 바른 말을 넣는다.

- [ ] **Step 1: 실패하는 테스트 작성**

```js
test('popping a wrong word adds 50 points and one pop', …)
test('tapping a right word costs a life and is listed in missed', …)
test('a wrong word reaching the sea costs a life; a right one does not', …)
test('the third lost life ends the game and later ticks change nothing', …)
test('a 60 second gap advances only 100 ms', …)       // same y as tickRain(rain, 100)
test('10 pops shorten the fall time to 0.9x, never below 3500', …)
test('tapping an already popped drop changes nothing', …)
```
- [ ] **Step 2:** 실행 → FAIL
- [ ] **Step 3:** 구현 후 실행 → PASS. 커밋: `글자 비 규칙 추가`

### Task 5: 프로필, 스티커, 선물, 저장

**Files:** Create `apps/spelling/js/profiles.js`, `apps/spelling/js/storage.js` / Test `profiles.test.js`, `storage.test.js`

**Interfaces:**
- Produces `profiles.js`:
  - `cleanName(text): string | null` (앞뒤 공백 제거. 비었거나 보이는 글자가 8자를 넘으면 `null`. 이모지는 `Intl.Segmenter`로 한 글자로 센다)
  - `createProfile({ id, name, avatar, level }): Profile`
  - `recordAnswer(profile, question, correct, gain): Profile` (점수, `turn`, `seen`, `wrongPoints` 갱신)
  - `recordBossWin(profile, level, islandId): Profile`, `recordCombo(profile, combo): Profile`, `recordRain(profile, { pops, score }): Profile`, `recordDuel(profile, score): Profile` (점수는 `recordAnswer`에 `gain` 0으로 기록해 두고 끝날 때 한 번 더한다)
  - `isIslandOpen(profile, islands, index): boolean`
  - `setGift(profile, { name, need }): Profile`, `isGiftReady(profile): boolean`, `giveGift(profile): Profile`
  - `ranked(profiles): Profile[]`
  - `MISSIONS = [{id:'combo10',name:'10번 연속 정답'},{id:'rain30',name:'글자 비 모두 30개 터뜨리기'},{id:'duel1',name:'첫 번갈아 대결'}]`
- Produces `storage.js`:
  - `KEY = 'spelling:v1'`, `emptyState(): AppState`
  - `loadState(storage): { state, status: 'ok'|'new'|'corrupt'|'unavailable' }`
  - `saveState(storage, state): boolean`
  - `exportText(state): string`, `parseImport(text): { ok: true, state } | { ok: false, reason: string }`
  - `resetPin(state): AppState` (번호와 모든 선물 설정 삭제)

- [ ] **Step 1: 실패하는 테스트 작성**

```js
// profiles
test('a wrong answer never lowers the score and remembers the point', …)
test('a later right answer clears the point from wrongPoints', …)
test('every boss win gives a sticker, but an island is cleared once', …)
test('only the first island is open; clearing it opens the next', …)
test('a mission gives its sticker only once', …)
test('giving the gift resets progress to 0 and keeps stickers', …)
test('changing level keeps score and stickers', …)
test('cleanName', () => {
  assert.equal(cleanName('  하늘 '), '하늘');
  assert.equal(cleanName('   '), null);
  assert.equal(cleanName('가나다라마바사아자'), null);
  assert.equal(cleanName('<b>별</b>'), '<b>별</b>');  // exactly 8 characters, shown as plain text
  assert.equal(cleanName('👨‍👩‍👧하늘'), '👨‍👩‍👧하늘');
});
// storage (fake storage object)
test('export then import returns the same state', …)
test('broken JSON is reported as corrupt and the stored text is untouched', …)
test('a storage that throws is reported as unavailable', …)
test('import rejects other JSON, a newer version, and profiles with wrong types', …)
```
- [ ] **Step 2:** 실행 → FAIL
- [ ] **Step 3:** 구현 후 실행 → PASS. 커밋: `프로필과 기록 저장 추가`

### Task 6: 문제 형식 검사와 첫 섬

**Files:**
- Create: `apps/spelling/js/content.js`, `apps/spelling/data/{e1,e2,m,a}.json`, `tests/spelling/report.js`
- Test: `tests/spelling/content.test.js`

**Interfaces:**
- Produces: `loadContent(level): Promise<Content>` (실패하면 `Error`를 던지고, 성공한 결과만 기억한다), `fillSentence(question, text): string`
- Produces: `node tests/spelling/report.js`는 난이도·섬별 수량을, `--table`은 난이도별 검토용 Markdown 표를 출력한다.

섬 배정 (섬마다 표현 12개, 표현마다 문장 3개, 난이도마다 낱말 40쌍 이상)

| 난이도 | 섬 1 | 섬 2 | 섬 3 | 섬 4 | 섬 5 |
|---|---|---|---|---|---|
| e1 | 받침 `batchim` | 소리와 글자 `sound` | ㅐ와 ㅔ `vowel` | 헷갈리는 말 `confuse` | 띄어쓰기 `spacing` |
| e2 | 겹받침 `batchim` | 헷갈리는 말 `confuse` | 되와 돼 `ending` | 띄어쓰기 `spacing` | 높임말 `honor` |
| m | 말끝 `ending` | 헷갈리는 말 `confuse` | 사이시옷 `saisiot` | 띄어쓰기 `spacing` | 틀리기 쉬운 말 `tricky` |
| a | 사이시옷 `saisiot` | 헷갈리는 말 `confuse` | 외래어 `loanword` | 띄어쓰기 `spacing` | 업무 글쓰기 `work` |

- [ ] **Step 1: 검사 테스트 작성** (네 파일을 모두 읽어 실패한 `id`를 메시지에 담는다)

```js
test('every question has all fields, one {} and different choices', …)
test('ids are unique across all files; level matches the file; island exists', …)
test('every point has exactly 3 distinct sentences with the same source basis', …)
test('no filled sentence appears twice', …)
test('words: right !== wrong, both unique within a level, source present', …)
test('explain is at most 60 characters', …)
```
- [ ] **Step 2:** 실행 → 파일이 없어 FAIL
- [ ] **Step 3:** `e2`의 `confuse` 섬(12표현, 36문장)과 낱말 10쌍을 아래 **문제 작성 절차**로 만든다. 나머지 세 파일은 섬 목록만 채우고 문제는 빈 배열로 둔다.
- [ ] **Step 4:** 실행 → PASS. `node tests/spelling/report.js`에 `e2 confuse 12/36`이 나온다. 커밋: `문제 형식 검사와 첫 섬 문제 추가`

**문제 작성 절차** (Task 12~15에서도 쓴다)
1. 표현 후보를 정하고 `https://kdict.korean.go.kr/standard/search/searchResult.do?searchKeyword=<낱말>`에서 정답과 오답을 모두 찾는다. 2026-12-24에 이 주소의 검색이 되는 것을 확인했다. 요청은 1초에 1번 이하로 하고 결과는 저장소 밖 임시 폴더에 둔다.
2. 표제어, 뜻, 용례를 읽어 정답이 맞고 오답이 표준이 아님(또는 그 문장에 맞지 않음)을 확인한다. 띄어쓰기와 말끝은 한글 맞춤법의 해당 조항도 확인한다.
3. 둘 다 허용되거나 근거를 못 찾은 표현은 버린다.
4. 문장 3개는 상황을 서로 다르게 직접 쓴다. 사전 용례를 베끼지 않는다. 난이도에 맞는 낱말을 쓴다.
5. 글자 비 낱말은 오답이 사전에 다른 뜻으로 실려 있지 않은 것만 쓴다.
6. `source`에 표제어나 조항 번호를 적는다.
7. 섬 하나를 마치면 전체를 다시 읽으며, 오답을 넣어도 말이 되는 문장을 고친다.

### Task 7: 첫 화면과 공통 디자인

**Files:** Create `index.html`, `css/base.css`, `css/screens.css`, `fonts/`, `icons/`, `manifest.webmanifest`, `js/main.js`, `js/sound.js`, `js/ui/dom.js`, `js/ui/art.js`, `js/ui/home.js` (모두 `apps/spelling/` 아래)

**Interfaces:**
- Consumes: Task 5 전체
- Produces:
  - `dom.js`: `el(tag, props, ...children): HTMLElement` (문자열 자식은 텍스트 노드), `showScreen(node): void`, `confirmBox(message, yesLabel): Promise<boolean>`
  - `art.js`: `character(avatar): SVGElement`, `goblin(level): SVGElement`, `sticker(kind): SVGElement`, `AVATARS = ['hieut','mieum','ieung','giyeok','nieun','siot']`
  - `sound.js`: `play('ok'|'no'|'pop'|'win'|'lose'|'tap')`, `setSound(on)` (첫 터치 뒤에만 소리를 만든다)
  - `main.js`: `app = { state, update(profile), save(), go(screenName, params) }`. 각 화면은 `render(app, params): HTMLElement`를 내보내고, 정리가 필요하면 반환한 요소에 `cleanup` 함수를 단다. `go`는 화면을 바꾸기 전에 `cleanup`을 부른다.

- [ ] **Step 1:** Jua woff2와 OFL.txt를 받아 넣는다. 받은 파일의 라이선스 문구를 확인한다.
- [ ] **Step 2:** 시안 `game-flow.html`의 1번 장면대로 첫 화면을 만든다. 프로필 추가, 난이도 변경, 섬 모험·글자 비·번갈아 대결(2명 이상일 때)·보호자 버튼, 소리 켜고 끄기를 넣는다. 별명 입력 옆에 "실명 대신 별명을 써 주세요"를 보여 준다.
- [ ] **Step 3:** 저장 상태별 안내를 넣는다. `unavailable`: "이 브라우저에서는 기록이 저장되지 않아요. 게임은 할 수 있어요." `corrupt`: "저장된 기록을 읽을 수 없어요."와 [원본 내려받기], [새로 시작] 버튼. 사용자가 고르기 전에는 저장하지 않는다.
- [ ] **Step 4: 브라우저 확인.** Playwright는 저장소 밖 임시 폴더에 설치하고, 저장소에서 `python3 -m http.server 8123 --bind 127.0.0.1`을 띄워 `/apps/spelling/`을 연다. 360×740과 820×1180에서 확인한다: 프로필 추가 후 새로고침해도 남음, `<b>별</b>` 별명이 글자 그대로 보임, 9자 별명은 안내와 함께 거절, 가로 스크롤 없음, 콘솔 오류 없음, 외부 요청 없음. 캡처를 눈으로 본다.
- [ ] **Step 5:** 커밋: `맞춤법 게임 첫 화면 추가`

### Task 8: 섬 모험 화면

**Files:** Create `js/ui/map.js`, `js/ui/quiz.js` / Modify `js/main.js`, `css/screens.css`

**Interfaces:**
- Consumes: `loadContent`, `pickQuestions`, `createRound`, `answerRound`, `retryBoss`, `recordAnswer`, `recordCombo`, `recordBossWin`
- Produces: `questionCard(question, { rng, onAnswer(correct), onNext }): HTMLElement` (보기를 섞고, 고르면 두 버튼을 잠근 뒤 O/X 표시와 설명, [다음] 버튼을 보여 준다. 대결 화면도 쓴다)

- [ ] **Step 1:** 지도 화면: 열린 섬, 잠긴 섬, 깬 섬(스티커)을 구분한다. 문제가 없는 섬은 "준비 중"으로 잠근다. `성인` 단계는 `data-level="a"`로 차분한 색을 쓴다.
- [ ] **Step 2:** 문제 화면(B안)과 도깨비 화면. 시작할 때 섬 문제에서 12개를 고르고, 대결을 다시 할 때는 7개를 새로 고른다. 확인된 문제가 적어 도중에 떨어지면 다시 고른다. 답할 때마다 `recordAnswer` 후 저장한다.
- [ ] **Step 3:** 승리(스티커, 선물 진행, 다음 섬), 패배("도깨비가 도망갔어요. 점수는 그대로예요"와 [다시 대결]), 레벨 상승 화면을 넣는다. 선물을 다 모았으면 축하 화면을 보여 준다.
- [ ] **Step 4:** 문제 파일을 못 읽으면 이유와 [다시 불러오기]를 보여 준다.
- [ ] **Step 5: 브라우저 확인** (`e2` confuse 섬): 전부 정답 → 승리와 스티커와 `combo10` 미션, 전부 오답 → 패배 후 다시 대결, 답 버튼 연속 두 번 누르기 → 한 번만 채점, 3문제 뒤 새로고침 → 점수 유지, 문제 파일 요청 차단 → 안내와 다시 불러오기. 두 화면 크기에서 캡처를 본다.
- [ ] **Step 6:** 커밋: `섬 모험 화면 추가`

### Task 9: 글자 비 화면

**Files:** Create `js/ui/rain.js` / Modify `js/main.js`, `css/screens.css`

- [ ] **Step 1:** `requestAnimationFrame`으로 `tickRain`을 부르고, 낱말은 `transform`으로 움직이는 버튼으로 그린다. 낱말끼리 겹치지 않게 가로 3칸 가운데 직전과 다른 칸에 놓는다. 누르기는 `pointerdown`으로 받는다.
- [ ] **Step 2:** 터지면 바른 말로 바뀌며 사라진다. `visibilitychange`로 숨겨지면 멈추고, 돌아오면 [이어 하기]를 보여 준다. 화면을 떠날 때 `cleanup`에서 반복을 멈춘다.
- [ ] **Step 3:** 끝나면 `recordRain`으로 저장하고 점수와 놓친 말(틀린 표기 → 바른 표기, 설명)을 보여 준다.
- [ ] **Step 4: 브라우저 확인:** 터뜨리기, 바른 말 누르기, 세 번 놓쳐 끝나기, 숨김 후 이어 하기, 360px에서 가장 긴 낱말이 잘리지 않음. 캡처를 본다.
- [ ] **Step 5:** 커밋: `글자 비 화면 추가`

### Task 10: 번갈아 대결 화면

**Files:** Create `js/ui/duel.js` / Modify `js/main.js`, `css/screens.css`

- [ ] **Step 1:** 2~4명을 고르고, 사람마다 자기 난이도 전체에서 `pickQuestions`로 5문제를 고른다. 문제가 없는 난이도의 사람은 고를 수 없고 이유를 보여 준다.
- [ ] **Step 2:** 차례마다 "○○ 차례" 화면 → `questionCard` 순서로 진행한다. 결과 화면은 순위와 공동 우승을 보여 주고, 끝났을 때만 `recordDuel`로 점수를 더한다.
- [ ] **Step 3: 브라우저 확인:** 3명 15문제 완주, 동점, 난이도가 다른 두 사람의 점수가 똑같이 100점씩 오름. 캡처를 본다.
- [ ] **Step 4:** 커밋: `번갈아 대결 화면 추가`

### Task 11: 보호자 화면

**Files:** Create `js/ui/guardian.js` / Modify `js/main.js`, `css/screens.css`

- [ ] **Step 1:** 처음에는 4자리 번호를 정하고, 그다음부터 번호로 연다. [번호를 잊었어요]는 "선물 설정이 모두 지워져요"를 확인받고 `resetPin`을 부른다.
- [ ] **Step 2:** 프로필마다 선물 이름(20자 이하)과 스티커 수(1~50), [선물 줬어요], [프로필 삭제](확인 필요)를 넣는다.
- [ ] **Step 3:** [기록 내보내기]는 `spelling-backup-YYYYMMDD.json`을 내려받는다. [기록 가져오기]는 "지금 기록이 모두 바뀌어요"를 확인받는다. 실패하면 이유를 보여 주고 기존 기록을 유지한다.
- [ ] **Step 4:** 홈 화면 추가 방법(iPhone·iPad, Android)과 "홈 화면 앱과 Safari의 기록은 서로 다를 수 있으니 시작하기 전에 추가하세요"를 안내한다.
- [ ] **Step 5: 브라우저 확인:** 번호 설정·오류·초기화, 선물 달성부터 지급까지, 내보내고 삭제한 뒤 가져와 복구, 깨진 파일 거절. 캡처를 본다.
- [ ] **Step 6:** 커밋: `보호자 화면 추가`

### Task 12~15: 난이도별 문제

각각 독립된 작업이다. **12: `e1`, 13: `e2`(나머지 4개 섬), 14: `m`, 15: `a`**

**Files:** Modify `apps/spelling/data/<level>.json`

- [ ] **Step 1:** Task 6의 **문제 작성 절차**와 섬 배정표대로 섬을 하나씩 채운다. 목표는 난이도당 60표현, 180문장, 낱말 40쌍이다.
- [ ] **Step 2:** `node --test 'tests/spelling/*.test.js'` → PASS
- [ ] **Step 3:** `node tests/spelling/report.js`로 수량을 확인하고, 목표보다 적으면 부족한 수와 이유를 보고에 적는다.
- [ ] **Step 4:** 커밋: `<난이도 이름> 문제 추가`

### Task 16: 블로그 연결과 마무리

**Files:**
- Create: `_data/apps.yml`, `_pages/apps.md`, `docs/spelling-questions.md`
- Modify: `_data/navigation.yml`, `README.md`

- [ ] **Step 1:** `_data/apps.yml`에 `- title: "맞춤법 섬 모험"`, `description: "섬을 건너며 도깨비와 겨루는 한글 맞춤법 게임"`, `url: /apps/spelling/`을 넣는다. `_pages/apps.md`(`layout: single`, `permalink: /apps/`, 제목 "앱")가 이 목록을 그린다. 메뉴 맨 앞에 "앱"을 추가한다.
- [ ] **Step 2:** README에 앱 추가 방법(폴더 만들기, `_data/apps.yml` 등록, front matter 금지), 테스트 명령, 문제 추가 방법을 적는다.
- [ ] **Step 3:** `report.js --table` 결과를 `docs/spelling-questions.md`로 저장한다.
- [ ] **Step 4: Jekyll 확인.** `docker compose up`은 이 환경에서 sudo가 필요하므로, 비밀번호 없이 안 되면 사용자에게 실행을 부탁한다. 확인할 것: `/apps/`와 메뉴가 보임, `/apps/spelling/`에서 게임이 열림, `/docs/`와 `/tests/`는 404.
- [ ] **Step 5:** 전체 테스트를 실행하고, 네 난이도로 섬 하나씩과 글자 비 한 판을 두 화면 크기에서 확인한다.
- [ ] **Step 6:** 커밋: `블로그에 앱 목록과 맞춤법 게임 연결`
- [ ] **Step 7:** 사용자에게 남길 것: 문제 수량과 부족분, 문제 표 위치, 확인하지 못한 것(실제 iPhone·Android), GitHub Pages 게시 브랜치 변경, push는 하지 않았다는 사실.
