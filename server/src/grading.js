import crypto from 'crypto';

// Shuffle a copy of an array (Fisher-Yates method)
export function shuffle(items) {
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

// Decide the random order of questions and options for one attempt.
// optionOrder [2,0,3,1] means the first option shown is the original option number 2.
export function createLayout(questions) {
  return shuffle(questions).map((q) => ({
    questionId: q.id,
    optionOrder: shuffle([0, 1, 2, 3]),
  }));
}

// Count correct answers. answers looks like { questionId: position the student clicked }.
export function gradeAnswers(layout, questionsById, answers) {
  let score = 0;
  for (const { questionId, optionOrder } of layout) {
    const originalIndex = optionOrder[answers[questionId]];
    if (originalIndex === questionsById[questionId].correct_index) score++;
  }
  return score;
}
