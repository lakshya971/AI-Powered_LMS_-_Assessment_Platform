-- All tables of the app. "npm run setup" runs this file.
-- "IF NOT EXISTS" makes sure existing data is never touched, so it is safe to run again.

-- Login details. Only the bcrypt hash of the password is stored.
CREATE TABLE IF NOT EXISTS users (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('instructor', 'student', 'admin')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'blocked'))
);

-- Older databases do not have the status column and the admin role, so add them here.
-- Old student accounts keep working, old instructors have to be approved by an admin.
ALTER TABLE users ADD COLUMN IF NOT EXISTS status TEXT;
UPDATE users SET status = CASE WHEN role = 'student' THEN 'approved' ELSE 'pending' END
  WHERE status IS NULL;
ALTER TABLE users ALTER COLUMN status SET NOT NULL;
ALTER TABLE users ALTER COLUMN status SET DEFAULT 'pending';
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_status_check;
ALTER TABLE users ADD CONSTRAINT users_status_check
  CHECK (status IN ('pending', 'approved', 'blocked'));
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check
  CHECK (role IN ('instructor', 'student', 'admin'));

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

-- approved becomes true when the instructor accepts the student
CREATE TABLE IF NOT EXISTS enrollments (
  student_id INTEGER NOT NULL REFERENCES users(id),
  course_id INTEGER NOT NULL REFERENCES courses(id),
  approved BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (student_id, course_id)
);

-- Older databases: students who already joined stay in, new ones need approval
ALTER TABLE enrollments ADD COLUMN IF NOT EXISTS approved BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE enrollments ALTER COLUMN approved SET DEFAULT FALSE;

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
