import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';

// Page to create a new course
export default function NewCourse() {
  const [error, setError] = useState('');
  const navigate = useNavigate();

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
    <div className="hero">
      <h1 className="greeting">What do you want to teach?</h1>
      <form className="wide" onSubmit={createCourse}>
        <input className="prompt" name="title" aria-label="Title" placeholder="Course title" required />
        <textarea
          className="prompt"
          name="description"
          aria-label="Description"
          placeholder="Tell students what this course is about"
          rows="3"
          required
        />
        {error && <p className="error">{error}</p>}
        <button className="primary">Create course</button>
      </form>
    </div>
  );
}
