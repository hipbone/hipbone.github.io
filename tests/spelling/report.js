// node tests/spelling/report.js          question counts per level and island
// node tests/spelling/report.js --table  Markdown tables for a human review
import { readFileSync } from 'node:fs';
import { LEVELS } from '../../apps/spelling/js/config.js';
import { fillSentence } from '../../apps/spelling/js/content.js';

const POINT_GOAL = 12;
const WORD_GOAL = 40;
const asTable = process.argv.includes('--table');
const cell = (text) => text.replaceAll('|', '\\|');

if (asTable) console.log('# 맞춤법 섬 모험 문제 표\n\n`node tests/spelling/report.js --table`로 만든다. 굵은 글씨가 정답이다.');
for (const { id, name } of LEVELS) {
  const url = new URL(`../../apps/spelling/data/${id}.json`, import.meta.url);
  const content = JSON.parse(readFileSync(url, 'utf8'));
  if (asTable) console.log(`\n## ${name}`);
  for (const island of content.islands) {
    const list = content.questions.filter((q) => q.island === island.id);
    if (!asTable) {
      const points = new Set(list.map((q) => q.point)).size;
      console.log(`${id} ${island.id} ${points}/${list.length}${points < POINT_GOAL ? ` (표현 ${POINT_GOAL - points}개 부족)` : ''}`);
      continue;
    }
    console.log(`\n### ${island.name}\n\n| 문장 | 오답 | 설명 | 근거 |\n|---|---|---|---|`);
    for (const q of list) {
      console.log(`| ${[fillSentence(q, `**${q.answer}**`), q.wrong, q.explain, q.source].map(cell).join(' | ')} |`);
    }
  }
  if (asTable) {
    console.log('\n### 글자 비 낱말\n\n| 바른 말 | 틀린 말 | 설명 | 근거 |\n|---|---|---|---|');
    for (const w of content.words) console.log(`| ${[w.right, w.wrong, w.explain, w.source].map(cell).join(' | ')} |`);
  } else {
    const missing = WORD_GOAL - content.words.length;
    console.log(`${id} words ${content.words.length}${missing > 0 ? ` (${missing}쌍 부족)` : ''}`);
  }
}
