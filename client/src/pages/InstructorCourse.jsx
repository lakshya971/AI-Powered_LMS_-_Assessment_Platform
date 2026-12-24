import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';

// Instructor view of one course: publish it, accept students, upload materials and create quizzes
export default function InstructorCourse() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [course, setCourse] = useState(null);
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);

  // Load the course (also used again after every change)
  async function load() {
    try {
      setCourse(await api(`/courses/${id}`));
    } catch (err) {
      setError(err.message);
    }
  }
  useEffect(() => {
    load();
  }, [id]);

  // Publish or unpublish the course
  async function togglePublish() {
    setError('');
    try {
      await api(`/courses/${id}/publish`, 'PATCH', { published: !course.published });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  // Accept a student (PATCH), or reject / remove a student (DELETE)
  async function changeStudent(studentId, method) {
    setError('');
    try {
      await api(`/courses/${id}/students/${studentId}`, method);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  // Upload the selected file
  async function uploadFile(event) {
    event.preventDefault();
    const form = event.target;
    setError('');

    // Check the size here also, because a big file is stopped before it reaches our server
    if (form.file.files[0].size > 4 * 1024 * 1024) {
      return setError('File is too big, the limit is 4 MB');
    }
    setUploading(true);
    try {
      await api(`/courses/${id}/materials`, 'POST', new FormData(form));
      form.reset();
      await load();
    } catch (err) {
      setError(err.message);
    }
    setUploading(false);
  }

  // Create an empty quiz and open its editor
  async function createQuiz(event) {
    event.preventDefault();
    const { title, timeLimit } = Object.fromEntries(new FormData(event.target));
    try {
      const quiz = await api('/quizzes', 'POST', { courseId: id, title, timeLimit });
      navigate(`/quizzes/${quiz.id}`);
    } catch (err) {
      setError(err.message);
    }
  }

  if (!course) return <p className={error && 'error'}>{error || 'Loading...'}</p>;

  return (
    <>
      <Link className="back" to="/">&larr; My courses</Link>
      <div className="row">
        <h1>{course.title}</h1>
        <span className="buttons">
          <Link className="button" to={`/courses/${id}/scoreboard`}>Scoreboard</Link>
          <button className={course.published ? '' : 'primary'} onClick={togglePublish}>
            {course.published ? 'Unpublish course' : 'Publish course'}
          </button>
        </span>
      </div>
      <p className="muted">{course.description}</p>
      {error && <p className="error">{error}</p>}

      {/* Students: only accepted ones can open the course */}
      <section className="card">
        <h2>Students</h2>
        {course.students.length === 0 && <p className="muted">Nobody has asked to join yet.</p>}
        {course.students.map((student) => (
          <div className="row list-row" key={student.id}>
            <span className="person">
              <strong>{student.name}</strong>
              <span className="muted">{student.email}</span>
            </span>
            <span className="buttons">
              {!student.approved && (
                <button className="primary" onClick={() => changeStudent(student.id, 'PATCH')}>
                  Accept
                </button>
              )}
              <button onClick={() => changeStudent(student.id, 'DELETE')}>
                {student.approved ? 'Remove' : 'Reject'}
              </button>
            </span>
          </div>
        ))}
      </section>

      {/* Study materials */}
      <section className="card">
        <h2>Study materials</h2>
        <ul>
          {course.materials.map((material) => (
            <li key={material.id}>
              <a href={`/api/courses/materials/${material.id}/download`}>{material.name}</a>
            </li>
          ))}
        </ul>
        <form className="inline" onSubmit={uploadFile}>
          <label>
            PDF, DOC or DOCX (max 4 MB)
            <input type="file" name="file" accept=".pdf,.doc,.docx" required />
          </label>
          <button className="primary" disabled={uploading}>{uploading ? 'Uploading...' : 'Upload'}</button>
        </form>
      </section>

      {/* Quizzes */}
      <section className="card">
        <h2>Quizzes</h2>
        <ul>
          {course.quizzes.map((quiz) => (
            <li key={quiz.id}>
              <Link to={`/quizzes/${quiz.id}`}>{quiz.title}</Link>{' '}
              <span className={quiz.published ? 'badge strong' : 'badge'}>
                {quiz.published ? 'Published' : 'Draft'}
              </span>
            </li>
          ))}
        </ul>
        <form className="inline" onSubmit={createQuiz}>
          <label>
            Quiz title
            <input name="title" required />
          </label>
          <label>
            Time limit (minutes)
            <input name="timeLimit" type="number" min="1" max="180" defaultValue="10" required />
          </label>
          <button className="primary">Create quiz</button>
        </form>
      </section>
    </>
  );
}
