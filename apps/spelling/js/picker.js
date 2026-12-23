export function shuffle(items, rng) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Picks one sentence per spelling point: missed points first, then points with
// an unseen sentence, then the ones seen longest ago. Points repeat only when
// `count` is larger than the number of points.
export function pickQuestions({ questions, count, seen, wrongPoints, rng }) {
  const seenAt = (question) => seen[question.id] ?? 0; // 0 = never seen
  const picked = [];
  let rest = shuffle(questions, rng);

  while (picked.length < count && rest.length > 0) {
    const bestByPoint = new Map();
    for (const question of rest) {
      const best = bestByPoint.get(question.point);
      if (!best || seenAt(question) < seenAt(best)) bestByPoint.set(question.point, question);
    }
    const missedFirst = (question) => (wrongPoints.includes(question.point) ? 0 : 1);
    const pass = [...bestByPoint.values()]
      .sort((a, b) => missedFirst(a) - missedFirst(b) || seenAt(a) - seenAt(b))
      .slice(0, count - picked.length);
    picked.push(...pass);
    rest = rest.filter((question) => !pass.includes(question));
  }
  return picked;
}
