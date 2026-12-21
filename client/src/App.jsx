import { useEffect, useState } from 'react';
import { Navigate, NavLink, Route, Routes, useNavigate } from 'react-router-dom';
import { api } from './api.js';
import Icon from './components/Icon.jsx';
import Shell from './components/Shell.jsx';
import Login from './pages/Login.jsx';
import InstructorHome from './pages/InstructorHome.jsx';
import NewCourse from './pages/NewCourse.jsx';
import InstructorCourse from './pages/InstructorCourse.jsx';
import QuizEditor from './pages/QuizEditor.jsx';
import StudentHome from './pages/StudentHome.jsx';
import BrowseCourses from './pages/BrowseCourses.jsx';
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

  if (loading) return null;
  if (!user) return <Login onLogin={setUser} />;

  const isInstructor = user.role === 'instructor';

  // Links in the left rail are different for each role
  const links = (
    <>
      <NavLink to="/" end className="rail-item"><Icon name="courses" /> My courses</NavLink>
      {isInstructor ? (
        <NavLink to="/new" className="rail-item"><Icon name="plus" /> New course</NavLink>
      ) : (
        <NavLink to="/browse" className="rail-item"><Icon name="search" /> Browse courses</NavLink>
      )}
    </>
  );

  // Name of the user and logout at the end of the rail
  const bottom = (
    <>
      <div className="account">
        <Icon name="user" />
        <span>
          <strong>{user.name}</strong>
          <small>{isInstructor ? 'Instructor' : 'Student'}</small>
        </span>
      </div>
      <button onClick={logout}>Logout</button>
    </>
  );

  return (
    <Shell links={links} bottom={bottom}>
      {/* Each role gets its own pages. The server also checks the role on every request. */}
      {isInstructor ? (
        <Routes>
          <Route path="/" element={<InstructorHome />} />
          <Route path="/new" element={<NewCourse />} />
          <Route path="/courses/:id" element={<InstructorCourse />} />
          <Route path="/quizzes/:id" element={<QuizEditor />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      ) : (
        <Routes>
          <Route path="/" element={<StudentHome />} />
          <Route path="/browse" element={<BrowseCourses />} />
          <Route path="/courses/:id" element={<StudentCourse />} />
          <Route path="/take/:quizId" element={<TakeQuiz />} />
          <Route path="/results/:id" element={<Result />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
    </Shell>
  );
}
