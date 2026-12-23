# 그냥 Blog

<https://hipbone.github.io> (Jekyll, Minimal Mistakes 테마)

## 미리보기

```sh
docker compose up
```

<http://localhost:4000>에서 확인한다. 글을 고치면 자동으로 다시 빌드되고, `Ctrl+C`로 끝낸다.
`_config.yml`을 바꿨을 때는 다시 실행해야 한다.

## 글쓰기

1. `_drafts/my-post.md`에 초안을 쓴다. 이 폴더는 git에 올라가지 않는다.
2. 다 쓰면 `_posts/YYYY-MM-DD-my-post.md`로 옮긴다. 파일 이름은 주소가 되므로 영문으로 쓴다.
3. `main`에 push하면 공개된다.

```markdown
---
title: "글 제목"
categories: [tech]
tags: [jekyll]
toc: true
---

첫 문단은 목록에 요약으로 나온다.

## 소제목
```

카테고리도 주소에 들어가므로 영문으로 쓴다. 이미지와 첨부 파일은 `assets/`에 둔다.

## 앱

`apps/<이름>/`에 `index.html`을 넣으면 `/apps/<이름>/` 주소로 열린다. 빌드 단계는 없다.

1. `apps/<이름>/`에 파일을 만든다. Jekyll이 그대로 복사하도록 파일 맨 위에 front matter(`---` 블록)를 넣지 않는다.
2. `_data/apps.yml`에 제목, 설명, 주소를 추가하면 `/apps/` 목록에 나온다.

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
