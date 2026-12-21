import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';

// Instructor dashboard: create a course and see all my courses
export default function InstructorHome() {
  const [courses, setCourses] = useState([]);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    api('/courses').then(setCourses).catch((err) => setError(err.message));
  }, []);

  // Create the course and open it, so the instructor can add materials
  async function createCourse(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.target));
    try {
      const course = await api('/courses', 'POST', values);
      navigate(`/courses/${course.id}`);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <>
      <h1>My courses</h1>
      {error && <p className="error">{error}</p>}

      {/* Course list */}
      <div className="grid">
        {courses.map((course) => (
          <Link key={course.id} to={`/courses/${course.id}`} className="card">
            <span className={course.published ? 'badge green' : 'badge'}>
              {course.published ? 'Published' : 'Draft'}
            </span>
            <h3>{course.title}</h3>
            <p className="muted">{course.description}</p>
          </Link>
        ))}
      </div>
      {courses.length === 0 && <p className="muted">No courses yet. Create your first one below.</p>}

      {/* New course form */}
      <form className="card" onSubmit={createCourse}>
        <h2>Create a course</h2>
        <label>
          Title
          <input name="title" required />
        </label>
        <label>
          Description
          <textarea name="description" rows="3" required />
        </label>
        <button>Create course</button>
      </form>
    </>
  );
}
