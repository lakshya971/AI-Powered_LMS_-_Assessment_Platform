import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';

// Ranking of all students in a course. Used by both instructor and student.
export default function Scoreboard() {
  const { id } = useParams();
  const [board, setBoard] = useState(null);
  const [error, setError] = useState('');

  // Load now, and again every 15 seconds so the ranks stay fresh
  useEffect(() => {
    function load() {
      api(`/courses/${id}/scoreboard`)
        .then((data) => {
          setBoard(data);
          setError('');
        })
        .catch((err) => setError(err.message));
    }
    load();
    const timer = setInterval(load, 15000);
    return () => clearInterval(timer);
  }, [id]);

  if (!board) return <p className={error && 'error'}>{error || 'Loading...'}</p>;

  return (
    <>
      <Link className="back" to={`/courses/${id}`}>&larr; Back to course</Link>
      <h1>Scoreboard</h1>
      <p className="muted">{board.title}. Updates every 15 seconds.</p>
      {error && <p className="error">{error}</p>}

      <section className="card">
        {board.students.length === 0 ? (
          <p className="muted">No students in this course yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Rank</th>
                <th>Student</th>
                <th>Quizzes</th>
                <th>Points</th>
              </tr>
            </thead>
            <tbody>
              {/* The list has no ids, and names can repeat, so the index is the key */}
              {board.students.map((student, index) => (
                <tr key={index} className={student.isYou ? 'you' : ''}>
                  <td>{student.rank}</td>
                  <td>
                    {student.name}
                    {student.isYou && ' (you)'}{' '}
                    {student.live && <span className="badge strong">Taking a quiz</span>}
                  </td>
                  <td>{student.quizzesDone} of {board.quizzes}</td>
                  <td>{student.score} of {board.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
