import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';

// Instructor dashboard: all my courses
export default function InstructorHome() {
  const [courses, setCourses] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/courses').then(setCourses).catch((err) => setError(err.message));
  }, []);

  if (!courses) return <p className={error && 'error'}>{error || 'Loading...'}</p>;

  return (
    <>
      <div className="row">
        <h1>My courses</h1>
        <Link className="button primary" to="/new">New course</Link>
      </div>
      {courses.length === 0 && (
        <p className="muted">No courses yet. Create your first one to get started.</p>
      )}

      <div className="grid">
        {courses.map((course) => (
          <Link key={course.id} to={`/courses/${course.id}`} className="card">
            <span className={course.published ? 'badge strong' : 'badge'}>
              {course.published ? 'Published' : 'Draft'}
            </span>
            <h3>{course.title}</h3>
            <p className="muted">{course.description}</p>
          </Link>
        ))}
      </div>
    </>
  );
}
