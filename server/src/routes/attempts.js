import { Router } from 'express';
import db from '../db.js';
import { createLayout, gradeAnswers } from '../grading.js';
import { requireLogin, requireRole, getEnrolledCourse } from '../helpers.js';

// All routes in this file are for students only
const router = Router();
router.use(requireLogin, requireRole('student'));

// Few extra seconds so a slow network does not fail an auto submit
const GRACE_MS = 10 * 1000;

// Get the approved questions of a quiz as { id: question }
function getQuestions(quizId) {
  const rows = db.prepare('SELECT * FROM questions WHERE quiz_id = ? AND approved = 1').all(quizId);
  return Object.fromEntries(rows.map((q) => [q.id, { ...q, options: JSON.parse(q.options) }]));
}

// Save the final score of an attempt
function finishAttempt(attemptId, answers, score) {
  db.prepare('UPDATE attempts SET answers = ?, score = ?, submitted_at = ? WHERE id = ?').run(
    JSON.stringify(answers),
    score,
    Date.now(),
    attemptId
  );
}

// Start a quiz, or continue it if the page was refreshed
router.post('/start/:quizId', (req, res) => {
  const quiz = db
    .prepare('SELECT * FROM quizzes WHERE id = ? AND published = 1')
    .get(req.params.quizId);
  if (!quiz || !getEnrolledCourse(quiz.course_id, req.user.id)) {
    return res.status(404).json({ error: 'Quiz not found' });
  }

  const questions = getQuestions(quiz.id);

  // First time: save the start time and the random order on the server.
  // If the attempt is already there, this insert is ignored.
  const layout = createLayout(Object.values(questions));
  db.prepare(
    `INSERT OR IGNORE INTO attempts (quiz_id, student_id, layout, started_at, total)
     VALUES (?, ?, ?, ?, ?)`
  ).run(quiz.id, req.user.id, JSON.stringify(layout), Date.now(), layout.length);

  const attempt = db
    .prepare('SELECT * FROM attempts WHERE quiz_id = ? AND student_id = ?')
    .get(quiz.id, req.user.id);

  // If the time is already over and nothing was submitted, close it with zero
  const endsAt = attempt.started_at + quiz.time_limit * 60 * 1000;
  if (!attempt.submitted_at && Date.now() > endsAt + GRACE_MS) {
    finishAttempt(attempt.id, {}, 0);
    attempt.submitted_at = Date.now();
  }
  if (attempt.submitted_at) return res.json({ id: attempt.id, submitted: true });

  // Send questions in the saved order. The correct answer is never sent here.
  res.json({
    id: attempt.id,
    title: quiz.title,
    secondsLeft: Math.max(0, Math.floor((endsAt - Date.now()) / 1000)),
    questions: JSON.parse(attempt.layout).map(({ questionId, optionOrder }) => ({
      id: questionId,
      question: questions[questionId].question,
      options: optionOrder.map((index) => questions[questionId].options[index]),
    })),
  });
});

// Middleware: load the attempt only if it belongs to this student
function ownAttempt(req, res, next) {
  req.attempt = db
    .prepare(
      `SELECT attempts.*, quizzes.time_limit, quizzes.title, quizzes.course_id
       FROM attempts JOIN quizzes ON quizzes.id = attempts.quiz_id
       WHERE attempts.id = ? AND attempts.student_id = ?`
    )
    .get(req.params.id, req.user.id);
  if (!req.attempt) return res.status(404).json({ error: 'Attempt not found' });
  next();
}

// Submit answers. Everything is checked again here because the browser cannot be trusted.
router.post('/:id/submit', ownAttempt, (req, res) => {
  const { attempt } = req;
  const answers = req.body?.answers;

  if (attempt.submitted_at) {
    return res.status(400).json({ error: 'This quiz is already submitted' });
  }

  // The server clock decides if the student is late
  const deadline = attempt.started_at + attempt.time_limit * 60 * 1000 + GRACE_MS;
  if (Date.now() > deadline) {
    finishAttempt(attempt.id, {}, 0);
    return res.status(400).json({ error: 'Time is over, answers were not accepted' });
  }

  // Answers must be an object, with question ids of this quiz and values from 0 to 3
  const layout = JSON.parse(attempt.layout);
  const validIds = layout.map((item) => String(item.questionId));
  const valid =
    answers &&
    typeof answers === 'object' &&
    !Array.isArray(answers) &&
    Object.entries(answers).every(
      ([id, position]) => validIds.includes(id) && [0, 1, 2, 3].includes(position)
    );
  if (!valid) return res.status(400).json({ error: 'Invalid answers' });

  const score = gradeAnswers(layout, getQuestions(attempt.quiz_id), answers);
  finishAttempt(attempt.id, answers, score);
  res.json({ score, total: attempt.total });
});

// Show the result with correct answers, only after the quiz is submitted
router.get('/:id/result', ownAttempt, (req, res) => {
  const { attempt } = req;
  if (!attempt.submitted_at) return res.status(400).json({ error: 'Quiz is not submitted yet' });

  const questions = getQuestions(attempt.quiz_id);
  const answers = JSON.parse(attempt.answers);

  res.json({
    title: attempt.title,
    courseId: attempt.course_id,
    score: attempt.score,
    total: attempt.total,
    questions: JSON.parse(attempt.layout).map(({ questionId, optionOrder }) => {
      const q = questions[questionId];
      return {
        id: questionId,
        question: q.question,
        yourAnswer: q.options[optionOrder[answers[questionId]]] ?? null,
        correctAnswer: q.options[q.correct_index],
        sourceQuote: q.source_quote,
      };
    }),
  });
});

export default router;
