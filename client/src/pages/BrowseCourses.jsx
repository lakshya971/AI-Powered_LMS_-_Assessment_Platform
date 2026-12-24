import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';

// Student page to search all published courses and ask to join
export default function BrowseCourses() {
  const [courses, setCourses] = useState(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');

  async function load() {
    try {
      setCourses(await api('/courses'));
    } catch (err) {
      setError(err.message);
    }
  }
  useEffect(() => {
    load();
  }, []);

  // Ask to join. The course opens after the instructor accepts.
  async function enroll(courseId) {
    setError('');
    try {
      await api(`/courses/${courseId}/enroll`, 'POST');
      await load();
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
            {course.enrolled && (
              <Link className="button" to={`/courses/${course.id}`}>Open course</Link>
            )}
            {course.enrolled === false && <button disabled>Waiting for approval</button>}
            {course.enrolled === null && (
              <button className="primary" onClick={() => enroll(course.id)}>Ask to join</button>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
