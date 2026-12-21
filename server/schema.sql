-- All tables of the app. "npm run setup" runs this file.
-- "IF NOT EXISTS" makes sure existing data is never touched, so it is safe to run again.

-- Login details. Only the bcrypt hash of the password is stored.
CREATE TABLE IF NOT EXISTS users (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('instructor', 'student'))
);

CREATE TABLE IF NOT EXISTS courses (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  instructor_id INTEGER NOT NULL REFERENCES users(id),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  published BOOLEAN NOT NULL DEFAULT FALSE
);

-- stored_name is the random file name in Supabase Storage, content is the extracted text
CREATE TABLE IF NOT EXISTS materials (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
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

-- time_limit is in minutes
CREATE TABLE IF NOT EXISTS quizzes (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  course_id INTEGER NOT NULL REFERENCES courses(id),
  title TEXT NOT NULL,
  time_limit INTEGER NOT NULL,
  published BOOLEAN NOT NULL DEFAULT FALSE
);

-- options is a list of 4 strings, source_quote is the line from the material
CREATE TABLE IF NOT EXISTS questions (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  quiz_id INTEGER NOT NULL REFERENCES quizzes(id),
  question TEXT NOT NULL,
  options JSONB NOT NULL,
  correct_index INTEGER NOT NULL,
  source_quote TEXT NOT NULL,
  approved BOOLEAN NOT NULL DEFAULT FALSE
);

-- UNIQUE makes sure a student gets only one attempt per quiz.
-- layout remembers the shuffled order of questions and options.
CREATE TABLE IF NOT EXISTS attempts (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  quiz_id INTEGER NOT NULL REFERENCES quizzes(id),
  student_id INTEGER NOT NULL REFERENCES users(id),
  layout JSONB NOT NULL,
  answers JSONB,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  submitted_at TIMESTAMPTZ,
  score INTEGER,
  total INTEGER NOT NULL,
  UNIQUE (quiz_id, student_id)
);

-- Supabase can also open tables through its own web API. Row Level Security without
-- any policy blocks that API, so only our server can read these tables.
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE attempts ENABLE ROW LEVEL SECURITY;
