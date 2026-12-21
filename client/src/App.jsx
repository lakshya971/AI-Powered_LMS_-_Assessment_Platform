import { useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { api } from './api.js';
import Login from './pages/Login.jsx';
import InstructorHome from './pages/InstructorHome.jsx';
import InstructorCourse from './pages/InstructorCourse.jsx';
import QuizEditor from './pages/QuizEditor.jsx';
import StudentHome from './pages/StudentHome.jsx';
import StudentCourse from './pages/StudentCourse.jsx';
import TakeQuiz from './pages/TakeQuiz.jsx';
import Result from './pages/Result.jsx';

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  // When the page opens, ask the server if someone is already logged in
  useEffect(() => {
    api('/auth/me')
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  async function logout() {
    await api('/auth/logout', 'POST');
    setUser(null);
    navigate('/');
  }

  if (loading) return <p className="container">Loading...</p>;
  if (!user) return <Login onLogin={setUser} />;

  return (
    <>
      {/* Top bar */}
      <header className="topbar">
        <Link to="/" className="logo">QuizCraft LMS</Link>
        <span>
          {user.name} ({user.role}){' '}
          <button className="light" onClick={logout}>Logout</button>
        </span>
      </header>

      {/* Each role gets its own pages. The server also checks the role on every request. */}
      <main className="container">
        {user.role === 'instructor' ? (
          <Routes>
            <Route path="/" element={<InstructorHome />} />
            <Route path="/courses/:id" element={<InstructorCourse />} />
            <Route path="/quizzes/:id" element={<QuizEditor />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        ) : (
          <Routes>
            <Route path="/" element={<StudentHome />} />
            <Route path="/courses/:id" element={<StudentCourse />} />
            <Route path="/take/:quizId" element={<TakeQuiz />} />
            <Route path="/results/:id" element={<Result />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </main>
    </>
  );
}
