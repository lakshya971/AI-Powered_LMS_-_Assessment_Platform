import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';

// Student page to search all published courses and enroll
export default function BrowseCourses() {
  const [courses, setCourses] = useState(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    api('/courses').then(setCourses).catch((err) => setError(err.message));
  }, []);

  // Enroll and open the course
  async function enroll(courseId) {
    try {
      await api(`/courses/${courseId}/enroll`, 'POST');
      navigate(`/courses/${courseId}`);
    } catch (err) {
      setError(err.message);
    }
  }

  // Show only the courses that match the search text
  const text = search.trim().toLowerCase();
  const found = (courses || []).filter((course) =>
    `${course.title} ${course.description} ${course.instructor}`.toLowerCase().includes(text)
  );

  return (
    <>
      <div className="hero small">
        <h1 className="greeting">What do you want to learn?</h1>
        <input
          className="prompt wide"
          aria-label="Search courses"
          placeholder="Search courses"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {error && <p className="error">{error}</p>}
      {courses && found.length === 0 && <p className="muted center">No courses found.</p>}

      <div className="grid">
        {found.map((course) => (
          <div key={course.id} className="card">
            <h3>{course.title}</h3>
            <p className="muted">by {course.instructor}</p>
            <p>{course.description}</p>
            {course.enrolled ? (
              <Link className="button" to={`/courses/${course.id}`}>Open course</Link>
            ) : (
              <button className="primary" onClick={() => enroll(course.id)}>Enroll</button>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
