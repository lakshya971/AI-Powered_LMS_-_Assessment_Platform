import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';

// Student view of one course: download materials and open quizzes
export default function StudentCourse() {
  const { id } = useParams();
  const [course, setCourse] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/courses/${id}`).then(setCourse).catch((err) => setError(err.message));
  }, [id]);

  if (!course) return <p className={error && 'error'}>{error || 'Loading...'}</p>;

  return (
    <>
      <Link className="back" to="/">&larr; My courses</Link>
      <div className="row">
        <h1>{course.title}</h1>
        <Link className="button" to={`/courses/${id}/scoreboard`}>Scoreboard</Link>
      </div>
      <p className="muted">{course.description}</p>

      {/* Study materials */}
      <section className="card">
        <h2>Study materials</h2>
        {course.materials.length === 0 && <p className="muted">No materials yet.</p>}
        <ul>
          {course.materials.map((material) => (
            <li key={material.id}>
              <a href={`/api/courses/materials/${material.id}/download`}>{material.name}</a>
            </li>
          ))}
        </ul>
      </section>

      {/* Quizzes with score or a start link */}
      <section className="card">
        <h2>Quizzes</h2>
        {course.quizzes.length === 0 && <p className="muted">No quizzes yet.</p>}
        {course.quizzes.map((quiz) => (
          <div className="row quiz-row" key={quiz.id}>
            <span>
              <strong>{quiz.title}</strong>{' '}
              <span className="muted">{quiz.time_limit} minutes, one attempt</span>
            </span>
            {quiz.submitted_at ? (
              <Link to={`/results/${quiz.attempt_id}`}>
                Score: {quiz.score}/{quiz.total}, see result
              </Link>
            ) : (
              <Link className="button primary" to={`/take/${quiz.id}`}>
                {quiz.attempt_id ? 'Continue quiz' : 'Start quiz'}
              </Link>
            )}
          </div>
        ))}
      </section>
    </>
  );
}
