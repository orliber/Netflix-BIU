import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FiChevronRight } from 'react-icons/fi';
import './Auth.css';

export default function Landing() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    navigate('/signup', { state: { email } });
  };

  return (
    <main className="landing">
      <div className="landing-backdrop" aria-hidden="true" />

      <section className="landing-hero">
        <h1>
          Unlimited movies.
          <br />
          <em>Watch</em> anytime.
        </h1>
        <p className="landing-sub">Enter your email to create an account and start watching.</p>

        <form className="landing-form" onSubmit={handleSubmit}>
          <input
            className="input"
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            aria-label="Email address"
          />
          <button className="btn btn-primary btn-lg" type="submit">
            Get Started <FiChevronRight />
          </button>
        </form>
        <p className="landing-hint">
          Already a member? <button className="link" onClick={() => navigate('/login')}>Sign in</button>
        </p>
      </section>
    </main>
  );
}
