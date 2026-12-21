import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import db from '../db.js';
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

// Files are saved with a random name in a private folder.
// This folder is never served directly, files only go out from the download route below.
const uploadDir = path.join(import.meta.dirname, '../../uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (req, file, done) => {
      done(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase());
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, done) => {
    const extension = path.extname(file.originalname).toLowerCase();
    if (['.pdf', '.doc', '.docx'].includes(extension)) return done(null, true);

    const error = new Error('Only PDF, DOC and DOCX files are allowed');
    error.status = 400;
    done(error);
  },
});

// Middleware: check course ownership before we accept any file
function ownCourseOnly(req, res, next) {
  if (!getOwnCourse(req.params.id, req.user.id)) {
    return res.status(404).json({ error: 'Course not found' });
  }
  next();
}

// ---------- Course lists ----------

// Instructor: only my courses. Student: all published courses with my enrollment status.
router.get('/', (req, res) => {
  if (req.user.role === 'instructor') {
    return res.json(
      db.prepare('SELECT * FROM courses WHERE instructor_id = ? ORDER BY id DESC').all(req.user.id)
    );
  }

  // Progress is counted as quizzes finished out of quizzes published
  const courses = db
    .prepare(
      `SELECT courses.id, courses.title, courses.description, users.name AS instructor,
         EXISTS (SELECT 1 FROM enrollments
           WHERE course_id = courses.id AND student_id = @student) AS enrolled,
         (SELECT COUNT(*) FROM quizzes
           WHERE course_id = courses.id AND published = 1) AS totalQuizzes,
         (SELECT COUNT(*) FROM attempts JOIN quizzes ON quizzes.id = attempts.quiz_id
           WHERE quizzes.course_id = courses.id AND attempts.student_id = @student
           AND attempts.submitted_at IS NOT NULL) AS doneQuizzes
       FROM courses JOIN users ON users.id = courses.instructor_id
       WHERE courses.published = 1 ORDER BY courses.id DESC`
    )
    .all({ student: req.user.id });
  res.json(courses);
});

// One course with its materials and quizzes
router.get('/:id', (req, res) => {
  const { id, role } = req.user;
  const isInstructor = role === 'instructor';
  const course = isInstructor
    ? getOwnCourse(req.params.id, id)
    : getEnrolledCourse(req.params.id, id);
  if (!course) return res.status(404).json({ error: 'Course not found' });

  const materials = db
    .prepare('SELECT id, original_name AS name FROM materials WHERE course_id = ?')
    .all(course.id);

  // Instructor sees every quiz, student sees only published ones along with the score
  const quizzes = isInstructor
    ? db.prepare('SELECT * FROM quizzes WHERE course_id = ?').all(course.id)
    : db
        .prepare(
          `SELECT quizzes.id, quizzes.title, quizzes.time_limit,
             attempts.id AS attempt_id, attempts.submitted_at, attempts.score, attempts.total
           FROM quizzes
           LEFT JOIN attempts ON attempts.quiz_id = quizzes.id AND attempts.student_id = ?
           WHERE quizzes.course_id = ? AND quizzes.published = 1`
        )
        .all(id, course.id);

  res.json({ ...course, materials, quizzes });
});

// ---------- Instructor actions ----------

// Create a course (it stays as a draft until it is published)
router.post('/', instructorOnly, (req, res) => {
  const title = cleanText(req.body?.title);
  const description = cleanText(req.body?.description);
  if (!title || !description) {
    return res.status(400).json({ error: 'Title and description are required' });
  }

  const result = db
    .prepare('INSERT INTO courses (instructor_id, title, description) VALUES (?, ?, ?)')
    .run(req.user.id, title, description);
  res.status(201).json({ id: result.lastInsertRowid });
});

// Publish or unpublish a course
router.patch('/:id/publish', instructorOnly, ownCourseOnly, (req, res) => {
  const published = req.body?.published ? 1 : 0;
  db.prepare('UPDATE courses SET published = ? WHERE id = ?').run(published, req.params.id);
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

    // Try to read the text. If the file is broken or fake, delete it.
    let content = '';
    try {
      content = await extractText(req.file.path, path.extname(req.file.filename));
    } catch (err) {
      console.error('Could not read file:', err.message);
    }
    if (content.length < 200) {
      fs.unlinkSync(req.file.path);
      return res.status(400).json({
        error: 'Could not read enough text from this file. Scanned or broken files do not work.',
      });
    }

    // Multer gives the file name in latin1, so convert it for names in other languages
    const name = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
    const result = db
      .prepare(
        'INSERT INTO materials (course_id, original_name, stored_name, content) VALUES (?, ?, ?, ?)'
      )
      .run(req.params.id, name, req.file.filename, content);
    res.status(201).json({ id: result.lastInsertRowid });
  }
);

// ---------- Student actions ----------

// Enroll in a published course
router.post('/:id/enroll', studentOnly, (req, res) => {
  const course = db
    .prepare('SELECT id FROM courses WHERE id = ? AND published = 1')
    .get(req.params.id);
  if (!course) return res.status(404).json({ error: 'Course not found' });

  db.prepare('INSERT OR IGNORE INTO enrollments (student_id, course_id) VALUES (?, ?)').run(
    req.user.id,
    course.id
  );
  res.json({ ok: true });
});

// ---------- Material download ----------

// Only the course owner or an enrolled student can download a file
router.get('/materials/:materialId/download', (req, res) => {
  const material = db.prepare('SELECT * FROM materials WHERE id = ?').get(req.params.materialId);
  const allowed =
    material &&
    (req.user.role === 'instructor'
      ? getOwnCourse(material.course_id, req.user.id)
      : getEnrolledCourse(material.course_id, req.user.id));
  if (!allowed) return res.status(404).json({ error: 'File not found' });

  res.download(path.join(uploadDir, material.stored_name), material.original_name);
});

export default router;
