import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { FiChevronDown, FiGrid, FiLogOut, FiMoon, FiSearch, FiSun, FiX } from 'react-icons/fi';
import { api, getSession, signOut } from '../../api';
import { Wordmark } from '../ui/Controls';
import './Navbar.css';

const PUBLIC_PATHS = ['/', '/login', '/signup'];

function Avatar({ user, size = 34 }) {
  const picture = user?.picture;
  const hasImage = picture && picture !== 'default' && !picture.includes('example.com');
  if (hasImage) {
    return <img className="avatar" src={picture} alt="" style={{ width: size, height: size }} />;
  }
  const initial = (user?.nickname || '?').charAt(0).toUpperCase();
  const hue = [...(user?.nickname || 'x')].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  return (
    <span
      className="avatar avatar-initial"
      style={{ width: size, height: size, background: `linear-gradient(135deg, hsl(${hue} 75% 55%), hsl(${(hue + 40) % 360} 70% 40%))` }}
      aria-hidden="true"
    >
      {initial}
    </span>
  );
}

export default function Navbar({ theme, onToggleTheme }) {
  const location = useLocation();
  const navigate = useNavigate();
  const session = getSession();
  const isPublic = PUBLIC_PATHS.includes(location.pathname);

  const [scrolled, setScrolled] = useState(false);
  const [user, setUser] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(location.pathname.startsWith('/search/'));
  const [query, setQuery] = useState(() =>
    location.pathname.startsWith('/search/') ? decodeURIComponent(location.pathname.slice(8)) : ''
  );
  const menuRef = useRef(null);
  const searchRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!session) {
      setUser(null);
      return;
    }
    api(`/users/${session.userId}`).then(setUser).catch(() => setUser(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.userId]);

  // Leaving the search page clears the search box
  useEffect(() => {
    if (!location.pathname.startsWith('/search/')) {
      setQuery('');
      setSearchOpen(false);
    }
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
      if (searchRef.current && !searchRef.current.contains(e.target) && !query) setSearchOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [query]);

  const handleQuery = (value) => {
    setQuery(value);
    if (value.trim()) {
      navigate(`/search/${encodeURIComponent(value.trim())}`, { replace: location.pathname.startsWith('/search/') });
    } else if (location.pathname.startsWith('/search/')) {
      navigate('/home', { replace: true });
    }
  };

  const openSearch = () => {
    setSearchOpen(true);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const handleSignOut = () => {
    signOut();
    navigate('/login');
  };

  const ThemeIcon = theme === 'dark' ? FiSun : FiMoon;

  return (
    <header className={`navbar ${scrolled ? 'scrolled' : ''} ${isPublic ? 'public' : ''}`}>
      <div className="navbar-left">
        <Link to={session ? '/home' : '/'} className="navbar-logo" aria-label="Home">
          <Wordmark />
        </Link>
        {session && !isPublic && (
          <nav className="navbar-links">
            <NavLink to="/home">Home</NavLink>
            {session.isAdmin && <NavLink to="/admin">Dashboard</NavLink>}
          </nav>
        )}
      </div>

      <div className="navbar-right">
        {session && !isPublic && (
          <div className={`nav-search ${searchOpen ? 'open' : ''}`} ref={searchRef}>
            <button className="icon-btn" onClick={openSearch} aria-label="Search">
              <FiSearch />
            </button>
            <input
              ref={inputRef}
              className="nav-search-input"
              placeholder="Titles, people, genres"
              value={query}
              onChange={(e) => handleQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && handleQuery('')}
              tabIndex={searchOpen ? 0 : -1}
            />
            {query && (
              <button className="icon-btn nav-search-clear" onClick={() => handleQuery('')} aria-label="Clear search">
                <FiX />
              </button>
            )}
          </div>
        )}

        <button
          className="icon-btn"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
        >
          <ThemeIcon />
        </button>

        {isPublic && location.pathname !== '/login' && !session && (
          <Link to="/login" className="btn btn-primary btn-sm">Sign In</Link>
        )}

        {session && !isPublic && (
          <div className="profile" ref={menuRef}>
            <button className="profile-trigger" onClick={() => setMenuOpen((o) => !o)} aria-expanded={menuOpen}>
              <Avatar user={user} />
              <FiChevronDown className={`profile-caret ${menuOpen ? 'open' : ''}`} />
            </button>
            {menuOpen && (
              <div className="profile-menu" role="menu">
                <div className="profile-menu-head">
                  <Avatar user={user} size={42} />
                  <div>
                    <strong>{user?.nickname || 'Profile'}</strong>
                    <span>{user?.email}</span>
                  </div>
                </div>
                {session.isAdmin && (
                  <button role="menuitem" onClick={() => navigate('/admin')}>
                    <FiGrid /> Admin dashboard
                  </button>
                )}
                <button role="menuitem" onClick={onToggleTheme}>
                  <ThemeIcon /> {theme === 'dark' ? 'Light mode' : 'Dark mode'}
                </button>
                <button role="menuitem" className="danger" onClick={handleSignOut}>
                  <FiLogOut /> Sign out
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
