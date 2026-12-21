import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';

// Quiz page with a countdown timer
export default function TakeQuiz() {
  const { quizId } = useParams();
  const navigate = useNavigate();
  const [quiz, setQuiz] = useState(null);
  const [answers, setAnswers] = useState({});
  const [secondsLeft, setSecondsLeft] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Start (or continue) the attempt. The server tells how much time is left.
  useEffect(() => {
    api(`/attempts/start/${quizId}`, 'POST')
      .then((data) => {
        if (data.submitted) return navigate(`/results/${data.id}`, { replace: true });
        setQuiz(data);
        setSecondsLeft(data.secondsLeft);
      })
      .catch((err) => setError(err.message));
  }, [quizId]);

  // Update the timer every second. We compare with the clock because
  // browsers slow down timers when the tab is in the background.
  useEffect(() => {
    if (!quiz) return;
    const endTime = Date.now() + quiz.secondsLeft * 1000;
    const timer = setInterval(() => {
      setSecondsLeft(Math.max(0, Math.round((endTime - Date.now()) / 1000)));
    }, 1000);
    return () => clearInterval(timer);
  }, [quiz]);

  // Submit automatically when the time is over
  useEffect(() => {
    if (secondsLeft === 0) submit();
  }, [secondsLeft]);

  async function submit() {
    if (submitting) return;
    setSubmitting(true);
    setError('');
    try {
      await api(`/attempts/${quiz.id}/submit`, 'POST', { answers });
      navigate(`/results/${quiz.id}`, { replace: true });
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  }

  if (!quiz) return <p className={error && 'error'}>{error || 'Loading...'}</p>;

  // Show time as mm:ss
  const minutes = Math.floor(secondsLeft / 60);
  const seconds = String(secondsLeft % 60).padStart(2, '0');

  return (
    <>
      {/* The timer stays on top while scrolling */}
      <div className="row quiz-head">
        <h1>{quiz.title}</h1>
        <span className={secondsLeft < 60 ? 'timer red' : 'timer'}>
          {minutes}:{seconds}
        </span>
      </div>

      {quiz.questions.map((q, number) => (
        <fieldset className="card" key={q.id}>
          <h3>{number + 1}. {q.question}</h3>
          {q.options.map((option, position) => (
            <label className="option" key={position}>
              <input
                type="radio"
                name={`question-${q.id}`}
                checked={answers[q.id] === position}
                onChange={() => setAnswers({ ...answers, [q.id]: position })}
              />
              {option}
            </label>
          ))}
        </fieldset>
      ))}

      {error && <p className="error">{error}</p>}
      <div className="row">
        <span className="muted">
          {Object.keys(answers).length} of {quiz.questions.length} answered
        </span>
        <button className="primary" onClick={submit} disabled={submitting}>Submit quiz</button>
      </div>
    </>
  );
}
