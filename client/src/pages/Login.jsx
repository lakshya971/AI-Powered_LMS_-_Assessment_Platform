import { useState } from 'react';
import { api } from '../api.js';

// One page for both login and register
export default function Login({ onLogin }) {
  const [isRegister, setIsRegister] = useState(false);
  const [error, setError] = useState('');

  // Read the form values and send them to the server
  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    const values = Object.fromEntries(new FormData(event.target));
    try {
      onLogin(await api(isRegister ? '/auth/register' : '/auth/login', 'POST', values));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="login card">
      <h1>QuizCraft LMS</h1>
      <p className="muted">Turn study material into quizzes, and learn from them.</p>

      <form onSubmit={handleSubmit}>
        {/* These two fields are needed only for a new account */}
        {isRegister && (
          <>
            <label>
              Name
              <input name="name" required />
            </label>
            <label>
              I am a
              <select name="role">
                <option value="student">Student</option>
                <option value="instructor">Instructor</option>
              </select>
            </label>
          </>
        )}
        <label>
          Email
          <input name="email" type="email" required />
        </label>
        <label>
          Password
          <input name="password" type="password" minLength={isRegister ? 8 : undefined} required />
        </label>

        {error && <p className="error">{error}</p>}
        <button>{isRegister ? 'Create account' : 'Login'}</button>
      </form>

      <button className="link" onClick={() => setIsRegister(!isRegister)}>
        {isRegister ? 'Already have an account? Login' : 'New here? Create an account'}
      </button>
    </div>
  );
}
