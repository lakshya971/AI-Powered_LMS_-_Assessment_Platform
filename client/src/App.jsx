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
import Scoreboard from './pages/Scoreboard.jsx';
import Admin from './pages/Admin.jsx';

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
  const isAdmin = user.role === 'admin';
  const isApproved = user.status === 'approved';

  // Links in the left rail are different for each role
  const links = isAdmin ? (
    <NavLink to="/" end className="rail-item"><Icon name="user" /> Accounts</NavLink>
  ) : (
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
          <small className="role">{user.role}</small>
        </span>
      </div>
      <button onClick={logout}>Logout</button>
    </>
  );

  // New instructors and blocked users see only this message
  if (!isApproved) {
    return (
      <Shell bottom={bottom}>
        <div className="hero">
          <h1 className="greeting">
            {user.status === 'blocked' ? 'Your account is blocked' : 'Waiting for approval'}
          </h1>
          <p className="center">
            {user.status === 'blocked'
              ? 'Please contact the admin if you think this is a mistake.'
              : 'The admin has to approve your account first. Please check again later.'}
          </p>
        </div>
      </Shell>
    );
  }

  return (
    <Shell links={links} bottom={bottom}>
      {/* Each role gets its own pages. The server also checks the role on every request. */}
      {isAdmin ? (
        <Routes>
          <Route path="/" element={<Admin />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      ) : isInstructor ? (
        <Routes>
          <Route path="/" element={<InstructorHome />} />
          <Route path="/new" element={<NewCourse />} />
          <Route path="/courses/:id" element={<InstructorCourse />} />
          <Route path="/courses/:id/scoreboard" element={<Scoreboard />} />
          <Route path="/quizzes/:id" element={<QuizEditor />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      ) : (
        <Routes>
          <Route path="/" element={<StudentHome />} />
          <Route path="/browse" element={<BrowseCourses />} />
          <Route path="/courses/:id" element={<StudentCourse />} />
          <Route path="/courses/:id/scoreboard" element={<Scoreboard />} />
          <Route path="/take/:quizId" element={<TakeQuiz />} />
          <Route path="/results/:id" element={<Result />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}
    </Shell>
  );
}
