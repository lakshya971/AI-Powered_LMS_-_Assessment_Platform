import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import crypto from 'crypto';
import { getAll, getOne } from '../db.js';
import { saveFile, readFile } from '../storage.js';
import { extractText } from '../extractText.js';
import {
  cleanText,
  requireLogin,
  requireRole,
  getOwnCourse,
  getEnrolledCourse,
} from '../helpers.js';

const router = Router();
router.use(requireLogin);

const instructorOnly = requireRole('instructor');
const studentOnly = requireRole('student');

// Keep the upload in memory, it goes to Supabase after we check it.
// The limit is 4 MB because Vercel does not accept bigger requests.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (req, file, done) => {
    const extension = path.extname(file.originalname).toLowerCase();
    if (['.pdf', '.doc', '.docx'].includes(extension)) return done(null, true);

    const error = new Error('Only PDF, DOC and DOCX files are allowed');
    error.status = 400;
    done(error);
  },
});

// Middleware: check course ownership before we accept any file
async function ownCourseOnly(req, res, next) {
  if (!(await getOwnCourse(req.params.id, req.user.id))) {
    return res.status(404).json({ error: 'Course not found' });
  }
  next();
}

// ---------- Course lists ----------

// Instructor: only my courses. Student: all published courses of approved instructors.
// "enrolled" is true when accepted, false when waiting and null when not requested.
router.get('/', async (req, res) => {
  if (req.user.role === 'instructor') {
    return res.json(
      await getAll('SELECT * FROM courses WHERE instructor_id = $1 ORDER BY id DESC', [req.user.id])
    );
  }

  // Progress is counted as quizzes finished out of quizzes published
  const courses = await getAll(
    `SELECT courses.id, courses.title, courses.description, users.name AS instructor,
       (SELECT approved FROM enrollments
         WHERE course_id = courses.id AND student_id = $1) AS enrolled,
       (SELECT COUNT(*)::int FROM quizzes
         WHERE course_id = courses.id AND published) AS "totalQuizzes",
       (SELECT COUNT(*)::int FROM attempts JOIN quizzes ON quizzes.id = attempts.quiz_id
         WHERE quizzes.course_id = courses.id AND attempts.student_id = $1
         AND attempts.submitted_at IS NOT NULL) AS "doneQuizzes"
     FROM courses JOIN users ON users.id = courses.instructor_id
     WHERE courses.published AND users.status = 'approved' ORDER BY courses.id DESC`,
    [req.user.id]
  );
  res.json(courses);
});

// One course with its materials and quizzes
router.get('/:id', async (req, res) => {
  const { id, role } = req.user;
  const isInstructor = role === 'instructor';
  const course = isInstructor
    ? await getOwnCourse(req.params.id, id)
    : await getEnrolledCourse(req.params.id, id);
  if (!course) return res.status(404).json({ error: 'Course not found' });

  const materials = await getAll(
    'SELECT id, original_name AS name FROM materials WHERE course_id = $1 ORDER BY id',
    [course.id]
  );

  // Instructor sees every quiz, student sees only published ones along with the score
  const quizzes = isInstructor
    ? await getAll('SELECT * FROM quizzes WHERE course_id = $1 ORDER BY id', [course.id])
    : await getAll(
        `SELECT quizzes.id, quizzes.title, quizzes.time_limit,
           attempts.id AS attempt_id, attempts.submitted_at, attempts.score, attempts.total
         FROM quizzes
         LEFT JOIN attempts ON attempts.quiz_id = quizzes.id AND attempts.student_id = $1
         WHERE quizzes.course_id = $2 AND quizzes.published ORDER BY quizzes.id`,
        [id, course.id]
      );

  // Only the instructor gets the list of students, waiting ones first
  const students = isInstructor
    ? await getAll(
        `SELECT users.id, users.name, users.email, enrollments.approved
         FROM enrollments JOIN users ON users.id = enrollments.student_id
         WHERE enrollments.course_id = $1 ORDER BY enrollments.approved, users.name`,
        [course.id]
      )
    : undefined;

  res.json({ ...course, materials, quizzes, students });
});

// Scoreboard of a course, for its instructor and its accepted students
router.get('/:id/scoreboard', async (req, res) => {
  const { id, role } = req.user;
  const course =
    role === 'instructor'
      ? await getOwnCourse(req.params.id, id)
      : await getEnrolledCourse(req.params.id, id);
  if (!course) return res.status(404).json({ error: 'Course not found' });

  // Add up the scores of all quizzes. Students with equal points get the same rank.
  // "live" means the student is taking a quiz right now.
  const students = await getAll(
    `SELECT RANK() OVER (ORDER BY COALESCE(SUM(attempts.score), 0) DESC)::int AS rank,
       users.name, users.id = $2 AS "isYou",
       COALESCE(SUM(attempts.score), 0)::int AS score,
       COUNT(attempts.submitted_at)::int AS "quizzesDone",
       COALESCE(BOOL_OR(attempts.submitted_at IS NULL AND
         attempts.started_at + quizzes.time_limit * INTERVAL '1 minute' > NOW()), FALSE) AS live
     FROM enrollments
     JOIN users ON users.id = enrollments.student_id
     LEFT JOIN quizzes ON quizzes.course_id = enrollments.course_id AND quizzes.published
     LEFT JOIN attempts ON attempts.quiz_id = quizzes.id AND attempts.student_id = users.id
     WHERE enrollments.course_id = $1 AND enrollments.approved AND users.status = 'approved'
     GROUP BY users.id ORDER BY rank, users.name`,
    [course.id, id]
  );

  // Highest possible points and number of quizzes
  const { total, quizzes } = await getOne(
    `SELECT COUNT(questions.id)::int AS total, COUNT(DISTINCT quizzes.id)::int AS quizzes
     FROM quizzes JOIN questions ON questions.quiz_id = quizzes.id AND questions.approved
     WHERE quizzes.course_id = $1 AND quizzes.published`,
    [course.id]
  );
  res.json({ title: course.title, total, quizzes, students });
});

// ---------- Instructor actions ----------

// Create a course (it stays as a draft until it is published)
router.post('/', instructorOnly, async (req, res) => {
  const title = cleanText(req.body?.title);
  const description = cleanText(req.body?.description);
  if (!title || !description) {
    return res.status(400).json({ error: 'Title and description are required' });
  }

  const course = await getOne(
    'INSERT INTO courses (instructor_id, title, description) VALUES ($1, $2, $3) RETURNING id',
    [req.user.id, title, description]
  );
  res.status(201).json(course);
});

// Publish or unpublish a course
router.patch('/:id/publish', instructorOnly, ownCourseOnly, async (req, res) => {
  const published = Boolean(req.body?.published);
  await getAll('UPDATE courses SET published = $1 WHERE id = $2', [published, req.params.id]);
  res.json({ ok: true });
});

// Upload one study material and save its text for the AI
router.post(
  '/:id/materials',
  instructorOnly,
  ownCourseOnly,
  upload.single('file'),
  async (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'Please choose a file' });
    const extension = path.extname(req.file.originalname).toLowerCase();

    // Try to read the text. Broken and fake files stop here and are never saved.
    let content = '';
    try {
      content = await extractText(req.file.buffer, extension);
    } catch (err) {
      console.error('Could not read file:', err.message);
    }
    // Postgres cannot store the empty character \0, which some PDFs have
    content = content.replaceAll('\0', '');
    if (content.length < 200) {
      return res.status(400).json({
        error: 'Could not read enough text from this file. Scanned or broken files do not work.',
      });
    }

    // Save the file in the private bucket with a random name
    const storedName = crypto.randomUUID() + extension;
    await saveFile(storedName, req.file.buffer);

    // Multer gives the file name in latin1, so convert it for names in other languages
    const name = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
    const material = await getOne(
      `INSERT INTO materials (course_id, original_name, stored_name, content)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [req.params.id, name, storedName, content]
    );
    res.status(201).json(material);
  }
);

// Accept a student who asked to join
router.patch('/:id/students/:studentId', instructorOnly, ownCourseOnly, async (req, res) => {
  const student = await getOne(
    `UPDATE enrollments SET approved = TRUE
     WHERE course_id = $1 AND student_id = $2 RETURNING student_id`,
    [req.params.id, req.params.studentId]
  );
  if (!student) return res.status(404).json({ error: 'Student not found' });
  res.json({ ok: true });
});

// Reject a request, or remove a student from the course
router.delete('/:id/students/:studentId', instructorOnly, ownCourseOnly, async (req, res) => {
  await getAll('DELETE FROM enrollments WHERE course_id = $1 AND student_id = $2', [
    req.params.id,
    req.params.studentId,
  ]);
  res.json({ ok: true });
});

// ---------- Student actions ----------

// Ask to join a published course. The instructor has to accept it.
router.post('/:id/enroll', studentOnly, async (req, res) => {
  const course = await getOne(
    `SELECT courses.id FROM courses JOIN users ON users.id = courses.instructor_id
     WHERE courses.id = $1 AND courses.published AND users.status = 'approved'`,
    [req.params.id]
  );
  if (!course) return res.status(404).json({ error: 'Course not found' });

  await getAll(
    'INSERT INTO enrollments (student_id, course_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
    [req.user.id, course.id]
  );
  res.json({ ok: true });
});

// ---------- Material download ----------

// Only the course owner or an accepted student can download a file
router.get('/materials/:materialId/download', async (req, res) => {
  const material = await getOne('SELECT * FROM materials WHERE id = $1', [req.params.materialId]);
  const allowed =
    material &&
    (req.user.role === 'instructor'
      ? await getOwnCourse(material.course_id, req.user.id)
      : await getEnrolledCourse(material.course_id, req.user.id));
  if (!allowed) return res.status(404).json({ error: 'File not found' });

  // attachment() makes the browser save the file with its original name
  res.attachment(material.original_name).send(await readFile(material.stored_name));
});

export default router;
