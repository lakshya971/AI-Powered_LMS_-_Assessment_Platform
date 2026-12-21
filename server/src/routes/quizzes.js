import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { getAll, getOne } from '../db.js';
import { generateQuestions } from '../ai.js';
import { cleanText, requireLogin, requireRole, getOwnCourse } from '../helpers.js';

// All routes in this file are for instructors only
const router = Router();
router.use(requireLogin, requireRole('instructor'));

// AI calls cost money, so limit how many times one user can generate
const aiLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  keyGenerator: (req) => String(req.user.id),
  message: { error: 'AI limit reached, please try again after some time' },
});

// Runs for every route with :quizId. It checks that the quiz belongs to this instructor.
router.param('quizId', async (req, res, next, quizId) => {
  const quiz = await getOne('SELECT * FROM quizzes WHERE id = $1', [quizId]);
  if (!quiz || !(await getOwnCourse(quiz.course_id, req.user.id))) {
    return res.status(404).json({ error: 'Quiz not found' });
  }
  req.quiz = quiz;
  next();
});

// Middleware: a published quiz is locked, otherwise scores of students would become wrong
function draftOnly(req, res, next) {
  if (req.quiz.published) {
    return res.status(400).json({ error: 'Published quiz cannot be changed' });
  }
  next();
}

// Save one question. New questions are not approved, the instructor has to approve them.
function saveQuestion(quizId, q) {
  return getAll(
    `INSERT INTO questions (quiz_id, question, options, correct_index, source_quote)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      quizId,
      q.question.trim(),
      JSON.stringify(q.options.map((option) => option.trim())),
      q.correct_index,
      q.source_quote.trim(),
    ]
  );
}

// Create an empty quiz inside a course
router.post('/', async (req, res) => {
  const title = cleanText(req.body?.title);
  const timeLimit = Number(req.body?.timeLimit);
  const course = await getOwnCourse(Number(req.body?.courseId), req.user.id);

  if (!course) return res.status(404).json({ error: 'Course not found' });
  if (!title || !Number.isInteger(timeLimit) || timeLimit < 1 || timeLimit > 180) {
    return res.status(400).json({ error: 'Enter a title and a time limit of 1 to 180 minutes' });
  }

  const quiz = await getOne(
    'INSERT INTO quizzes (course_id, title, time_limit) VALUES ($1, $2, $3) RETURNING id',
    [course.id, title, timeLimit]
  );
  res.status(201).json(quiz);
});

// Get a quiz with all its questions for review
router.get('/:quizId', async (req, res) => {
  const questions = await getAll('SELECT * FROM questions WHERE quiz_id = $1 ORDER BY id', [
    req.quiz.id,
  ]);
  const materials = await getAll(
    'SELECT id, original_name AS name FROM materials WHERE course_id = $1 ORDER BY id',
    [req.quiz.course_id]
  );
  res.json({ ...req.quiz, materials, questions });
});

// Generate questions with AI from one uploaded material
router.post('/:quizId/generate', draftOnly, aiLimit, async (req, res) => {
  const count = Number(req.body?.count);
  const difficulty = req.body?.difficulty;
  const material = await getOne('SELECT * FROM materials WHERE id = $1 AND course_id = $2', [
    Number(req.body?.materialId),
    req.quiz.course_id,
  ]);

  // Only fixed values are allowed here, so nothing extra can enter the prompt
  if (!material) return res.status(400).json({ error: 'Please choose a study material' });
  if (!Number.isInteger(count) || count < 1 || count > 15) {
    return res.status(400).json({ error: 'You can generate 1 to 15 questions at a time' });
  }
  if (!['easy', 'medium', 'hard'].includes(difficulty)) {
    return res.status(400).json({ error: 'Please choose a difficulty' });
  }

  // Call the AI. The real error is only logged here, it is not sent to the browser.
  let result;
  try {
    result = await generateQuestions(material.content, count, difficulty);
  } catch (err) {
    console.error('AI error:', err.message);
    const error = err.busy
      ? 'The AI service is very busy right now. Please try again after a minute.'
      : 'AI could not generate questions, please try again';
    return res.status(502).json({ error });
  }
  if (result.questions.length === 0) {
    return res.status(422).json({ error: 'AI did not give any valid question, please try again' });
  }

  for (const q of result.questions) await saveQuestion(req.quiz.id, q);
  res.json({ added: result.questions.length, removedLines: result.removedLines });
});

// Edit and approve (or unapprove) a question
router.put('/:quizId/questions/:id', draftOnly, async (req, res) => {
  const question = cleanText(req.body?.question);
  const options = Array.isArray(req.body?.options) ? req.body.options.map(cleanText) : [];
  const correctIndex = req.body?.correct_index;

  if (!question || options.length !== 4 || options.includes('')) {
    return res.status(400).json({ error: 'Question and all 4 options are required' });
  }
  if (new Set(options.map((option) => option.toLowerCase())).size !== 4) {
    return res.status(400).json({ error: 'All 4 options must be different' });
  }
  if (![0, 1, 2, 3].includes(correctIndex)) {
    return res.status(400).json({ error: 'Please select the correct option' });
  }

  const updated = await getOne(
    `UPDATE questions SET question = $1, options = $2, correct_index = $3, approved = $4
     WHERE id = $5 AND quiz_id = $6 RETURNING id`,
    [
      question,
      JSON.stringify(options),
      correctIndex,
      Boolean(req.body.approved),
      req.params.id,
      req.quiz.id,
    ]
  );
  if (!updated) return res.status(404).json({ error: 'Question not found' });
  res.json({ ok: true });
});

// Delete a question
router.delete('/:quizId/questions/:id', draftOnly, async (req, res) => {
  await getAll('DELETE FROM questions WHERE id = $1 AND quiz_id = $2', [
    req.params.id,
    req.quiz.id,
  ]);
  res.json({ ok: true });
});

// Publish the quiz. At least one question must be approved.
router.patch('/:quizId/publish', draftOnly, async (req, res) => {
  const approved = await getOne('SELECT id FROM questions WHERE quiz_id = $1 AND approved LIMIT 1', [
    req.quiz.id,
  ]);
  if (!approved) {
    return res.status(400).json({ error: 'Approve at least one question before publishing' });
  }

  await getAll('UPDATE quizzes SET published = TRUE WHERE id = $1', [req.quiz.id]);
  res.json({ ok: true });
});

export default router;
