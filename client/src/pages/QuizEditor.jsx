import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';

// One question which the instructor can edit, approve or delete
function QuestionCard({ quizId, question, number, locked, onChange }) {
  const [form, setForm] = useState(question);
  const [error, setError] = useState('');

  // Change the text of one option
  function setOption(index, text) {
    setForm({ ...form, options: form.options.map((o, i) => (i === index ? text : o)) });
  }

  // Save the edits and set the approved status together
  async function save(approved) {
    setError('');
    try {
      await api(`/quizzes/${quizId}/questions/${question.id}`, 'PUT', { ...form, approved });
      onChange();
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove() {
    try {
      await api(`/quizzes/${quizId}/questions/${question.id}`, 'DELETE');
      onChange();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="card">
      <div className="row">
        <h3>Question {number}</h3>
        <span className={question.approved ? 'badge strong' : 'badge'}>
          {question.approved ? 'Approved' : 'Needs review'}
        </span>
      </div>

      {/* A published quiz is locked, so all the fields are disabled together */}
      <fieldset disabled={locked}>
        <textarea
          rows="2"
          aria-label="Question"
          value={form.question}
          onChange={(e) => setForm({ ...form, question: e.target.value })}
        />
        <p className="muted">Select the correct option:</p>
        {form.options.map((option, index) => (
          <div className="option" key={index}>
            <input
              type="radio"
              name={`correct-${question.id}`}
              aria-label={`Option ${index + 1} is correct`}
              checked={form.correct_index === index}
              onChange={() => setForm({ ...form, correct_index: index })}
            />
            <input
              aria-label={`Option ${index + 1}`}
              value={option}
              onChange={(e) => setOption(index, e.target.value)}
            />
          </div>
        ))}
      </fieldset>

      {/* The line from the material helps the instructor to check the answer */}
      <blockquote>From the material: {question.source_quote}</blockquote>
      {error && <p className="error">{error}</p>}

      {!locked && (
        <div className="buttons">
          <button onClick={() => save(true)}>
            {question.approved ? 'Save changes' : 'Save and approve'}
          </button>
          {question.approved === 1 && (
            <button onClick={() => save(false)}>Remove approval</button>
          )}
          <button onClick={remove}>Delete</button>
        </div>
      )}
    </div>
  );
}

// Quiz page of the instructor: generate with AI, review questions and publish
export default function QuizEditor() {
  const { id } = useParams();
  const [quiz, setQuiz] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [generating, setGenerating] = useState(false);

  async function load() {
    try {
      setQuiz(await api(`/quizzes/${id}`));
    } catch (err) {
      setError(err.message);
    }
  }
  useEffect(() => {
    load();
  }, [id]);

  // Ask the server to generate questions from the selected material
  async function generate(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.target));
    setError('');
    setMessage('');
    setGenerating(true);
    try {
      const result = await api(`/quizzes/${id}/generate`, 'POST', values);
      let text = `${result.added} questions added. Please review them before publishing.`;
      if (result.removedLines > 0) {
        text += ` ${result.removedLines} suspicious line(s) in the file were not sent to the AI.`;
      }
      setMessage(text);
      await load();
    } catch (err) {
      setError(err.message);
    }
    setGenerating(false);
  }

  // Publish the quiz after a confirm, because it cannot be edited later
  async function publish() {
    if (!window.confirm('Only approved questions will go live and the quiz will be locked. Continue?')) {
      return;
    }
    setError('');
    setMessage('');
    try {
      await api(`/quizzes/${id}/publish`, 'PATCH');
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!quiz) return <p className={error && 'error'}>{error || 'Loading...'}</p>;

  const approvedCount = quiz.questions.filter((q) => q.approved).length;

  return (
    <>
      <Link className="back" to={`/courses/${quiz.course_id}`}>&larr; Back to course</Link>
      <div className="row">
        <h1>{quiz.title}</h1>
        {quiz.published ? (
          <span className="badge strong">Published</span>
        ) : (
          <button className="primary" onClick={publish} disabled={approvedCount === 0}>Publish quiz</button>
        )}
      </div>
      <p className="muted">
        {quiz.time_limit} minutes, {approvedCount} of {quiz.questions.length} questions approved
      </p>

      {/* AI generate form, only for a draft quiz */}
      {!quiz.published && quiz.materials.length === 0 && (
        <p className="card">Upload a study material in the course first, then come back here.</p>
      )}
      {!quiz.published && quiz.materials.length > 0 && (
        <form className="card inline" onSubmit={generate}>
          <label>
            Study material
            <select name="materialId">
              {quiz.materials.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
          </label>
          <label>
            Questions
            <input name="count" type="number" min="1" max="15" defaultValue="5" required />
          </label>
          <label>
            Difficulty
            <select name="difficulty" defaultValue="medium">
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </label>
          <button className="primary" disabled={generating}>{generating ? 'Generating...' : 'Generate with AI'}</button>
        </form>
      )}

      {message && <p className="success">{message}</p>}
      {error && <p className="error">{error}</p>}

      {/* Questions to review */}
      {quiz.questions.map((question, index) => (
        <QuestionCard
          key={question.id}
          quizId={id}
          question={question}
          number={index + 1}
          locked={quiz.published === 1}
          onChange={load}
        />
      ))}
    </>
  );
}
