import jwt from 'jsonwebtoken';
import { getOne } from './db.js';

// Return a trimmed string, or an empty string if the value is not text
export function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

// Middleware: read the login cookie and put the user on req.user.
// Role and status come from the database every time, so a blocked user is stopped at once.
export async function loadUser(req, res, next) {
  let id;
  try {
    id = jwt.verify(req.cookies.token, process.env.JWT_SECRET).id;
  } catch {
    return res.status(401).json({ error: 'Please login first' });
  }

  req.user = await getOne('SELECT id, name, role, status FROM users WHERE id = $1', [id]);
  if (!req.user) return res.status(401).json({ error: 'Please login first' });
  next();
}

// Middleware: only approved accounts can go further
function requireApproved(req, res, next) {
  if (req.user.status !== 'approved') {
    return res.status(403).json({ error: 'Your account is not approved' });
  }
  next();
}

// Almost every route needs both checks
export const requireLogin = [loadUser, requireApproved];

// Middleware: allow only one role on a route
export function requireRole(role) {
  return (req, res, next) => {
    if (req.user.role !== role) {
      return res.status(403).json({ error: `Only ${role}s can do this` });
    }
    next();
  };
}

// Get a course only if this instructor owns it
export function getOwnCourse(courseId, instructorId) {
  return getOne('SELECT * FROM courses WHERE id = $1 AND instructor_id = $2', [
    courseId,
    instructorId,
  ]);
}

// Get a course only if it is published, its instructor is approved,
// and the instructor has accepted this student
export function getEnrolledCourse(courseId, studentId) {
  return getOne(
    `SELECT courses.* FROM courses
     JOIN enrollments ON enrollments.course_id = courses.id
     JOIN users ON users.id = courses.instructor_id
     WHERE courses.id = $1 AND enrollments.student_id = $2 AND enrollments.approved
       AND courses.published AND users.status = 'approved'`,
    [courseId, studentId]
  );
}
