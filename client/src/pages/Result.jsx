import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';

// Result page: score and the correct answer of each question
export default function Result() {
  const { id } = useParams();
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/attempts/${id}/result`).then(setResult).catch((err) => setError(err.message));
  }, [id]);

  if (!result) return <p className={error && 'error'}>{error || 'Loading...'}</p>;

  return (
    <>
      <Link className="back" to={`/courses/${result.courseId}`}>&larr; Back to course</Link>
      <h1>{result.title}</h1>
      <p className="score">
        You scored {result.score} out of {result.total}
      </p>

      {result.questions.map((q, index) => {
        const isCorrect = q.yourAnswer === q.correctAnswer;
        return (
          <div className="card" key={q.id}>
            <span className={isCorrect ? 'badge strong' : 'badge red'}>
              {isCorrect ? 'Correct' : 'Wrong'}
            </span>
            <h3>{index + 1}. {q.question}</h3>
            <p>Your answer: {q.yourAnswer ?? 'Not answered'}</p>
            {!isCorrect && <p>Correct answer: {q.correctAnswer}</p>}
            <blockquote>From the material: {q.sourceQuote}</blockquote>
          </div>
        );
      })}
    </>
  );
}
