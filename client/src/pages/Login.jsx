import { useState } from 'react';
import { api } from '../api.js';
import Icon from '../components/Icon.jsx';
import Shell from '../components/Shell.jsx';

// One page for both login and register
export default function Login({ onLogin }) {
  const [isRegister, setIsRegister] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  // Change between login and register, and clear the old error
  function switchForm(register) {
    setIsRegister(register);
    setError('');
  }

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

  // Rail buttons to switch between the two forms
  const links = (
    <>
      <button
        className={isRegister ? 'rail-item' : 'rail-item active'}
        onClick={() => switchForm(false)}
      >
        <Icon name="user" /> Login
      </button>
      <button
        className={isRegister ? 'rail-item active' : 'rail-item'}
        onClick={() => switchForm(true)}
      >
        <Icon name="plus" /> Create account
      </button>
      <p className="notice"><Icon name="info" /> Login to see your courses</p>
    </>
  );

  return (
    <Shell links={links}>
      <div className="hero">
        <h1 className="greeting">
          {isRegister ? 'Nice to meet you. Who is joining?' : "Hi, I'm QuizCraft. Ready to learn?"}
        </h1>

        <form className="card login" onSubmit={handleSubmit}>
          {/* These two fields are needed only for a new account */}
          {isRegister && (
            <>
              <label>
                Name
                <input name="name" autoComplete="name" required />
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
            <input name="email" type="email" autoComplete="email" required />
          </label>

          {/* Password with an eye button to show or hide it */}
          <label htmlFor="password">Password</label>
          <div className="password">
            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              minLength={isRegister ? 8 : undefined}
              required
            />
            <button
              type="button"
              className="icon-button"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword(!showPassword)}
            >
              <Icon name={showPassword ? 'eyeOff' : 'eye'} />
            </button>
          </div>
          {isRegister && (
            <p className="muted">
              Use at least 8 characters. Instructor accounts work after the admin approves them.
            </p>
          )}

          {error && <p className="error" role="alert">{error}</p>}
          <button className="primary">{isRegister ? 'Create account' : 'Login'}</button>
        </form>

        <button className="text-button" onClick={() => switchForm(!isRegister)}>
          {isRegister ? 'Already have an account? Login' : 'New here? Create an account'}
        </button>
      </div>
    </Shell>
  );
}
