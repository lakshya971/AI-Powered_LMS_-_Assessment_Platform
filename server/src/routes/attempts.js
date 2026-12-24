import { Router } from 'express';
import { getAll, getOne } from '../db.js';
import { createLayout, gradeAnswers } from '../grading.js';
import { requireLogin, requireRole, getEnrolledCourse } from '../helpers.js';

// All routes in this file are for students only
const router = Router();
router.use(requireLogin, requireRole('student'));

// Few extra seconds so a slow network does not fail an auto submit
const GRACE_MS = 10 * 1000;

// Get the approved questions of a quiz as { id: question }
async function getQuestions(quizId) {
  const rows = await getAll('SELECT * FROM questions WHERE quiz_id = $1 AND approved', [quizId]);
  return Object.fromEntries(rows.map((q) => [q.id, q]));
}

// Time when the quiz ends, in milliseconds
function getEndTime(startedAt, timeLimit) {
  return startedAt.getTime() + timeLimit * 60 * 1000;
}

// Save the final score. It works only once, and returns undefined if already submitted.
function finishAttempt(attemptId, answers, score) {
  return getOne(
    `UPDATE attempts SET answers = $1, score = $2, submitted_at = NOW()
     WHERE id = $3 AND submitted_at IS NULL RETURNING id`,
    [JSON.stringify(answers), score, attemptId]
  );
}

// Start a quiz, or continue it if the page was refreshed
router.post('/start/:quizId', async (req, res) => {
  const quiz = await getOne('SELECT * FROM quizzes WHERE id = $1 AND published', [
    req.params.quizId,
  ]);
  if (!quiz || !(await getEnrolledCourse(quiz.course_id, req.user.id))) {
    return res.status(404).json({ error: 'Quiz not found' });
  }

  const questions = await getQuestions(quiz.id);

  // First time: save the start time and the random order on the server.
  // If the attempt is already there, this insert does nothing.
  const layout = createLayout(Object.values(questions));
  await getAll(
    `INSERT INTO attempts (quiz_id, student_id, layout, started_at, total)
     VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING`,
    [quiz.id, req.user.id, JSON.stringify(layout), new Date(), layout.length]
  );

  const attempt = await getOne('SELECT * FROM attempts WHERE quiz_id = $1 AND student_id = $2', [
    quiz.id,
    req.user.id,
  ]);
  if (attempt.submitted_at) return res.json({ id: attempt.id, submitted: true });

  // If the time is already over and nothing was submitted, close it with zero
  const endsAt = getEndTime(attempt.started_at, quiz.time_limit);
  if (Date.now() > endsAt + GRACE_MS) {
    await finishAttempt(attempt.id, {}, 0);
    return res.json({ id: attempt.id, submitted: true });
  }

  // Send questions in the saved order. The correct answer is never sent here.
  res.json({
    id: attempt.id,
    title: quiz.title,
    secondsLeft: Math.max(0, Math.floor((endsAt - Date.now()) / 1000)),
    questions: attempt.layout.map(({ questionId, optionOrder }) => ({
      id: questionId,
      question: questions[questionId].question,
      options: optionOrder.map((index) => questions[questionId].options[index]),
    })),
  });
});

// Middleware: load the attempt only if it belongs to this student,
// and the student is still accepted in the course
async function ownAttempt(req, res, next) {
  req.attempt = await getOne(
    `SELECT attempts.*, quizzes.time_limit, quizzes.title, quizzes.course_id
     FROM attempts JOIN quizzes ON quizzes.id = attempts.quiz_id
     JOIN enrollments ON enrollments.course_id = quizzes.course_id
       AND enrollments.student_id = attempts.student_id AND enrollments.approved
     WHERE attempts.id = $1 AND attempts.student_id = $2`,
    [req.params.id, req.user.id]
  );
  if (!req.attempt) return res.status(404).json({ error: 'Attempt not found' });
  next();
}

// Submit answers. Everything is checked again here because the browser cannot be trusted.
router.post('/:id/submit', ownAttempt, async (req, res) => {
  const { attempt } = req;
  const answers = req.body?.answers;

  if (attempt.submitted_at) {
    return res.status(400).json({ error: 'This quiz is already submitted' });
  }

  // The server clock decides if the student is late
  if (req.receivedAt > getEndTime(attempt.started_at, attempt.time_limit) + GRACE_MS) {
    await finishAttempt(attempt.id, {}, 0);
    return res.status(400).json({ error: 'Time is over, answers were not accepted' });
  }

  // Answers must be an object, with question ids of this quiz and values from 0 to 3
  const validIds = attempt.layout.map((item) => String(item.questionId));
  const valid =
    answers &&
    typeof answers === 'object' &&
    !Array.isArray(answers) &&
    Object.entries(answers).every(
      ([id, position]) => validIds.includes(id) && [0, 1, 2, 3].includes(position)
    );
  if (!valid) return res.status(400).json({ error: 'Invalid answers' });

  const score = gradeAnswers(attempt.layout, await getQuestions(attempt.quiz_id), answers);
  if (!(await finishAttempt(attempt.id, answers, score))) {
    return res.status(400).json({ error: 'This quiz is already submitted' });
  }
  res.json({ score, total: attempt.total });
});

// Show the result with correct answers, only after the quiz is submitted
router.get('/:id/result', ownAttempt, async (req, res) => {
  const { attempt } = req;
  if (!attempt.submitted_at) return res.status(400).json({ error: 'Quiz is not submitted yet' });

  const questions = await getQuestions(attempt.quiz_id);
  res.json({
    title: attempt.title,
    courseId: attempt.course_id,
    score: attempt.score,
    total: attempt.total,
    questions: attempt.layout.map(({ questionId, optionOrder }) => {
      const q = questions[questionId];
      return {
        id: questionId,
        question: q.question,
        yourAnswer: q.options[optionOrder[attempt.answers[questionId]]] ?? null,
        correctAnswer: q.options[q.correct_index],
        sourceQuote: q.source_quote,
      };
    }),
  });
});

export default router;
