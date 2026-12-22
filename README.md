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
