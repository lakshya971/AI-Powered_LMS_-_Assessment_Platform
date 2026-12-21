import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';

// Student dashboard: my enrolled courses with progress
export default function StudentHome() {
  const [courses, setCourses] = useState(null);
  const [error, setError] = useState('');

  // The server sends all published courses, here we keep only the enrolled ones
  useEffect(() => {
    api('/courses')
      .then((list) => setCourses(list.filter((course) => course.enrolled)))
      .catch((err) => setError(err.message));
  }, []);

  if (!courses) return <p className={error && 'error'}>{error || 'Loading...'}</p>;

  return (
    <>
      <div className="row">
        <h1>My courses</h1>
        <Link className="button primary" to="/browse">Browse courses</Link>
      </div>
      {courses.length === 0 && (
        <p className="muted">You have not enrolled in any course yet. Browse courses to find one.</p>
      )}

      <div className="grid">
        {courses.map((course) => (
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
