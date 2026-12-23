---
title: "앱"
layout: single
permalink: /apps/
author_profile: true
---

브라우저에서 바로 쓰는 작은 웹앱을 모았습니다.

{% for app in site.data.apps %}
- **[{{ app.title }}]({{ app.url | relative_url }})**: {{ app.description }}
{% endfor %}
