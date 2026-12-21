import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';

// Student dashboard: my courses with progress, and other courses to enroll in
export default function StudentHome() {
  const [courses, setCourses] = useState([]);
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

  const myCourses = courses.filter((course) => course.enrolled);
  const otherCourses = courses.filter((course) => !course.enrolled);

  return (
    <>
      {error && <p className="error">{error}</p>}

      {/* Enrolled courses */}
      <h1>My courses</h1>
      {myCourses.length === 0 && <p className="muted">You have not enrolled in any course yet.</p>}
      <div className="grid">
        {myCourses.map((course) => (
          <Link key={course.id} to={`/courses/${course.id}`} className="card">
            <h3>{course.title}</h3>
            <p className="muted">by {course.instructor}</p>
            <progress value={course.doneQuizzes} max={course.totalQuizzes || 1} />
            <p className="muted">
              {course.doneQuizzes} of {course.totalQuizzes} quizzes done
            </p>
          </Link>
        ))}
      </div>

      {/* Courses which are open to enroll */}
      <h1>Browse courses</h1>
      {otherCourses.length === 0 && <p className="muted">No new courses right now.</p>}
      <div className="grid">
        {otherCourses.map((course) => (
          <div key={course.id} className="card">
            <h3>{course.title}</h3>
            <p className="muted">by {course.instructor}</p>
            <p>{course.description}</p>
            <button onClick={() => enroll(course.id)}>Enroll</button>
          </div>
        ))}
      </div>
    </>
  );
}
