import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FiCheck } from 'react-icons/fi';
import { api } from '../../api';
import profile1 from '../../assets/profile1.webp';
import profile2 from '../../assets/profile2.webp';
import profile3 from '../../assets/profile3.webp';
import './Auth.css';

const AVATARS = [profile1, profile2, profile3];
const PASSWORD_PATTERN = '^(?=.*[A-Za-z])(?=.*\\d)[A-Za-z\\d]{8,}$';
const PASSWORD_HINT = 'At least 8 characters with at least one letter and one number.';

async function signIn(email, password) {
  const { token } = await api('/tokens', { method: 'POST', body: { email, password } });
  localStorage.setItem('jwt', token);
}

function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <main className="auth">
      <div className="landing-backdrop dim" aria-hidden="true" />
      <div className="auth-card">
        <h1>{title}</h1>
        {subtitle && <p className="auth-subtitle">{subtitle}</p>}
        {children}
        <div className="auth-footer">{footer}</div>
      </div>
    </main>
  );
}

export function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await signIn(email, password);
      navigate('/home');
    } catch (err) {
      setError(err.status === 401 ? 'Incorrect email or password.' : err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to pick up where you left off."
      footer={<>New here? <Link to="/signup">Create an account</Link></>}
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <label className="field">
          <span className="field-label">Email</span>
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com" autoComplete="email" required autoFocus />
        </label>
        <label className="field">
          <span className="field-label">Password</span>
          <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••" autoComplete="current-password" required />
        </label>
        {error && <p className="form-error">{error}</p>}
        <button className="btn btn-primary btn-lg" type="submit" disabled={loading}>
          {loading ? <span className="spinner" /> : 'Sign In'}
        </button>
      </form>
      <p className="auth-demo">
        Demo accounts: <code>user0@example.com</code> / <code>password123</code> · admin: <code>admin@example.com</code> / <code>admin123</code>
      </p>
    </AuthLayout>
  );
}

export function Signup() {
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState(location.state?.email || '');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [avatar, setAvatar] = useState(1);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await api('/users', {
        method: 'POST',
        body: { email, password, nickname, picture: new URL(AVATARS[avatar], window.location.origin).href },
      });
      await signIn(email, password);
      navigate('/home');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="It takes less than a minute."
      footer={<>Already have an account? <Link to="/login">Sign in</Link></>}
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <div className="field">
          <span className="field-label">Choose your profile</span>
          <div className="avatar-picker" role="radiogroup" aria-label="Profile picture">
            {AVATARS.map((src, i) => (
              <button type="button" key={src} role="radio" aria-checked={avatar === i}
                className={`avatar-option ${avatar === i ? 'selected' : ''}`} onClick={() => setAvatar(i)}>
                <img src={src} alt={`Avatar ${i + 1}`} />
                {avatar === i && <span className="avatar-check"><FiCheck /></span>}
              </button>
            ))}
          </div>
        </div>
        <label className="field">
          <span className="field-label">Display name</span>
          <input className="input" value={nickname} onChange={(e) => setNickname(e.target.value)}
            placeholder="What should we call you?" required />
        </label>
        <label className="field">
          <span className="field-label">Email</span>
          <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com" autoComplete="email" required />
        </label>
        <label className="field">
          <span className="field-label">Password</span>
          <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••" autoComplete="new-password" pattern={PASSWORD_PATTERN} title={PASSWORD_HINT} required />
          <span className="field-hint">{PASSWORD_HINT}</span>
        </label>
        {error && <p className="form-error">{error}</p>}
        <button className="btn btn-primary btn-lg" type="submit" disabled={loading}>
          {loading ? <span className="spinner" /> : 'Create account'}
        </button>
      </form>
    </AuthLayout>
  );
}
