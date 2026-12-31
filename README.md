# 심심문방구

<https://hipbone.github.io> 작은 웹앱을 모아 소개하는 사이트. Jekyll로 만들고 테마는 쓰지 않는다.

## 미리보기

```sh
docker compose up
```

<http://localhost:4000>에서 확인한다. 파일을 고치면 자동으로 다시 빌드되고, `Ctrl+C`로 끝낸다.
`_config.yml`을 바꿨을 때는 다시 실행해야 한다. `main`에 push하면 공개된다.

## 구조

- `index.html`: 첫 화면. `_posts/`의 글을 최신순으로 선반에 놓는다.
- `_posts/`: 앱 소개 글. 글 하나가 앱 하나다.
- `_layouts/`: 공통 틀(`default.html`)과 소개 글 틀(`app.html`)
- `assets/`: 스타일, 그림, 첫 화면 문제(`js/quiz.js`)
- `apps/`: 앱. 검색에는 앱 대신 소개 글이 나오게 했다.

## 앱 추가

1. `apps/<이름>/`에 `index.html`과 필요한 파일을 넣는다. 맨 위에 front matter(`---` 블록)를 넣지 않는다.
   `<head>`에 `<meta name="robots" content="noindex">`를, 화면에 `../../`로 가는 "다른 앱 보기" 링크를 넣는다.
2. `_posts/YYYY-MM-DD-<이름>.md`에 소개 글을 쓴다. 주소는 `/<이름>/`이 되고 첫 화면에 저절로 나온다.

```markdown
---
title: "앱 이름"
description: "한 줄 소개"
app_url: /apps/<이름>/
image: /assets/apps/<이름>/cover.svg        # 640x380 비율
share_image: /assets/apps/<이름>/share.png  # 선택. 링크를 공유할 때 나오는 1200x630 그림
---

소개 글
```

`quiz`는 선택 항목이다. 넣으면 첫 화면의 "한 문제 풀어 볼래요?"에 나온다(`_posts/2026-12-24-spelling.md` 참고).

모든 앱은 같은 `localStorage`를 함께 쓴다. 저장할 때 키 앞에 앱 이름을 붙인다(예: `spelling:v1`).

### 맞춤법 섬 모험 (`apps/spelling/`)

Node 24 이상이 필요하고 설치할 패키지는 없다.

```sh
node --test 'tests/spelling/*.test.js'   # 게임 규칙과 문제 파일 검사
node tests/spelling/report.js            # 난이도·섬별 문제 수량
node tests/spelling/report.js --table > docs/spelling-questions.md   # 검토용 문제 표 갱신
```

- 점수, 문제 수, 낙하 속도 같은 숫자는 `js/config.js`에 모여 있다.
- 문제는 `data/`의 난이도별 JSON에 있다: `e1` 초등 저학년, `e2` 초등 고학년, `m` 중·고등, `a` 성인.
- 문제를 추가할 때는 표현(`point`)마다 문장 3개를 쓰고, [표준국어대사전](https://kdict.korean.go.kr/standard/main/main.do)이나 한글 맞춤법에서 확인한 근거를 `source`에 적는다. 추가한 뒤 테스트를 실행한다.
- 글자 비 낱말에는 게임 글꼴(Jua)에 있는 글자만 쓴다. 없는 글자가 있으면 테스트가 알려 준다.

### 데이터 전송 시간 계산기 (`apps/transfer/`)

Node 24 이상이 필요하고 설치할 패키지는 없다.

```sh
node --test 'tests/transfer/*.test.js'   # 단위 변환, 시각, 링크·저장값 검사
```

- `calc.js`: 계산, 표시 형식, 링크와 저장값 검사. 화면을 쓰지 않아 Node로 테스트한다.
- `app.js`: 입력 읽기, 결과 표시, 시나리오 저장, 링크 복사

### CIDR 서브넷 계산기 (`apps/cidr/`)

Node 24 이상이 필요하고 설치할 패키지는 없다. IPv4만 계산한다.

```sh
node --test 'tests/cidr/*.test.js'   # 분석, 겹침, 분할, 저장값 검사
```

- `calc.js`: 계산, 목록과 저장값 검사. 특수 대역, 클라우드별 예약 주소 수, 분할 개수 제한도 여기에 있다.
- `app.js`: 입력 읽기, 결과 표시, 최근 입력 저장, CSV 복사
