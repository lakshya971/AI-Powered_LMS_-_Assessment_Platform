import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';

// Student dashboard: my enrolled courses with progress
export default function StudentHome() {
  const [courses, setCourses] = useState(null);
  const [error, setError] = useState('');

  // The server sends all published courses. Keep the ones I joined or asked to join
  // (enrolled is null for the others).
  useEffect(() => {
    api('/courses')
      .then((list) => setCourses(list.filter((course) => course.enrolled !== null)))
      .catch((err) => setError(err.message));
  }, []);

  if (!courses) return <p className={error && 'error'}>{error || 'Loading...'}</p>;

  const joined = courses.filter((course) => course.enrolled);
  const waiting = courses.filter((course) => !course.enrolled);

  return (
    <>
      <div className="row">
        <h1>My courses</h1>
        <Link className="button primary" to="/browse">Browse courses</Link>
      </div>
      {courses.length === 0 && (
        <p className="muted">You have not joined any course yet. Browse courses to find one.</p>
      )}
      {waiting.length > 0 && (
        <p className="muted">
          Waiting for the instructor: {waiting.map((course) => course.title).join(', ')}
        </p>
      )}

      <div className="grid">
        {joined.map((course) => (
          <Link key={course.id} to={`/courses/${course.id}`} className="card">
            <h3>{course.title}</h3>
            <p className="muted">by {course.instructor}</p>
            <progress
              aria-label="Progress"
              value={course.doneQuizzes}
              max={course.totalQuizzes || 1}
            />
            <p className="muted">
              {course.doneQuizzes} of {course.totalQuizzes} quizzes done
            </p>
          </Link>
        ))}
      </div>
    </>
  );
}
