// Shows one random question on the home page. The questions come from the app post's `quiz` list.
const box = document.getElementById('quiz');
const questions = JSON.parse(box.querySelector('script').textContent);
const question = questions[Math.floor(Math.random() * questions.length)];
const [before, after] = question.sentence.split('{}');

const blank = document.createElement('b');
blank.textContent = '\u00a0';
box.querySelector('.sentence').append(before, blank, after);

function choose(event) {
  const isRight = event.target.textContent === question.answer;
  blank.textContent = question.answer;
  for (const button of buttons) {
    button.disabled = true;
    button.classList.add(button.textContent === question.answer ? 'right' : 'wrong');
  }
  const link = document.createElement('a');
  link.href = box.dataset.url;
  link.textContent = '더 풀러 가기';
  box.querySelector('.result').append(
    isRight ? '맞았어요! ' : `정답은 '${question.answer}'. `, `${question.explain} `, link);
}

const order = Math.random() < 0.5 ? [question.answer, question.wrong] : [question.wrong, question.answer];
const buttons = order.map((text) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = text;
  button.addEventListener('click', choose);
  return button;
});
box.querySelector('.choices').append(...buttons);
box.hidden = false;
