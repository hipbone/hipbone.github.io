const loaded = new Map();

// Reads one level's questions. Only successful results are remembered, so a retry really retries.
export async function loadContent(level) {
  if (!loaded.has(level)) {
    const response = await fetch(new URL(`../data/${level}.json`, import.meta.url));
    if (!response.ok) throw new Error(`문제 파일을 받지 못했어요. (${response.status})`);
    loaded.set(level, await response.json());
  }
  return loaded.get(level);
}

export function fillSentence(question, text) {
  return question.sentence.replace('{}', () => text);
}
