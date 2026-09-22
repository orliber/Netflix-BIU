import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Navigate, Route, Routes } from 'react-router-dom';
import { getSession } from './api';
import { FeedbackProvider } from './components/ui/Feedback';
import { PlaybackProvider } from './components/browse/Playback';
import Navbar from './components/layout/Navbar';
import Landing from './components/auth/Landing';
import { Login, Signup } from './components/auth/Auth';
import Home from './components/browse/Home';
import SearchPage from './components/browse/SearchPage';
import AdminDashboard from './components/admin/AdminDashboard';

function RequireAuth({ admin = false, children }) {
  const session = getSession();
  if (!session) return <Navigate to="/login" replace />;
  if (admin && !session.isAdmin) return <Navigate to="/home" replace />;
  return children;
}

function RedirectIfSignedIn({ children }) {
  return getSession() ? <Navigate to="/home" replace /> : children;
}

export default function App() {
  const [theme, setTheme] = useState(() => (localStorage.getItem('theme') === 'light' ? 'light' : 'dark'));

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  return (
    <Router>
      <FeedbackProvider>
        <PlaybackProvider>
          <div className="app-shell">
            <Navbar theme={theme} onToggleTheme={toggleTheme} />
            <Routes>
              <Route path="/" element={<RedirectIfSignedIn><Landing /></RedirectIfSignedIn>} />
              <Route path="/login" element={<RedirectIfSignedIn><Login /></RedirectIfSignedIn>} />
              <Route path="/signup" element={<RedirectIfSignedIn><Signup /></RedirectIfSignedIn>} />
              <Route path="/home" element={<RequireAuth><Home /></RequireAuth>} />
              <Route path="/search/:query" element={<RequireAuth><SearchPage /></RequireAuth>} />
              <Route path="/admin" element={<RequireAuth admin><AdminDashboard /></RequireAuth>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </PlaybackProvider>
      </FeedbackProvider>
    </Router>
  );
}
