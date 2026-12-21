import { DatabaseSync } from 'node:sqlite';
import fs from 'fs';
import path from 'path';

// The database is always server/data/lms.db, no matter from which folder the server is started.
// The folder is created on the first run.
const dataDir = path.join(import.meta.dirname, '../data');
fs.mkdirSync(dataDir, { recursive: true });
const db = new DatabaseSync(path.join(dataDir, 'lms.db'));

// Create all tables if they do not exist yet
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('instructor', 'student'))
  );

  CREATE TABLE IF NOT EXISTS courses (
    id INTEGER PRIMARY KEY,
    instructor_id INTEGER NOT NULL REFERENCES users(id),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    published INTEGER NOT NULL DEFAULT 0
  );

  -- stored_name is the random file name on disk, content is the extracted text
  CREATE TABLE IF NOT EXISTS materials (
    id INTEGER PRIMARY KEY,
    course_id INTEGER NOT NULL REFERENCES courses(id),
    original_name TEXT NOT NULL,
    stored_name TEXT NOT NULL,
    content TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS enrollments (
    student_id INTEGER NOT NULL REFERENCES users(id),
    course_id INTEGER NOT NULL REFERENCES courses(id),
    PRIMARY KEY (student_id, course_id)
  );

  CREATE TABLE IF NOT EXISTS quizzes (
    id INTEGER PRIMARY KEY,
    course_id INTEGER NOT NULL REFERENCES courses(id),
    title TEXT NOT NULL,
    time_limit INTEGER NOT NULL,
    published INTEGER NOT NULL DEFAULT 0
  );

  -- options is a JSON array of 4 strings, source_quote is the line from the material
  CREATE TABLE IF NOT EXISTS questions (
    id INTEGER PRIMARY KEY,
    quiz_id INTEGER NOT NULL REFERENCES quizzes(id),
    question TEXT NOT NULL,
    options TEXT NOT NULL,
    correct_index INTEGER NOT NULL,
    source_quote TEXT NOT NULL,
    approved INTEGER NOT NULL DEFAULT 0
  );

  -- UNIQUE makes sure a student gets only one attempt per quiz
  -- layout remembers the shuffled order, times are in milliseconds
  CREATE TABLE IF NOT EXISTS attempts (
    id INTEGER PRIMARY KEY,
    quiz_id INTEGER NOT NULL REFERENCES quizzes(id),
    student_id INTEGER NOT NULL REFERENCES users(id),
    layout TEXT NOT NULL,
    answers TEXT,
    started_at INTEGER NOT NULL,
    submitted_at INTEGER,
    score INTEGER,
    total INTEGER NOT NULL,
    UNIQUE (quiz_id, student_id)
  );
`);

export default db;
