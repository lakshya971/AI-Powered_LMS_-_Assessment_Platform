import jwt from 'jsonwebtoken';
import { getOne } from './db.js';

// Return a trimmed string, or an empty string if the value is not text
export function cleanText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

// Middleware: read the login cookie and put the user on req.user
export function requireLogin(req, res, next) {
  try {
    req.user = jwt.verify(req.cookies.token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'Please login first' });
  }
  next();
}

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

// Get a course only if it is published and this student is enrolled in it
export function getEnrolledCourse(courseId, studentId) {
  return getOne(
    `SELECT courses.* FROM courses
     JOIN enrollments ON enrollments.course_id = courses.id
     WHERE courses.id = $1 AND enrollments.student_id = $2 AND courses.published`,
    [courseId, studentId]
  );
}
