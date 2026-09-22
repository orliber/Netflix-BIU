import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FiFilm, FiFolder, FiPlus, FiStar, FiClock } from 'react-icons/fi';
import { api, notifyLibraryChanged } from '../../api';
import MoviesPanel from './MoviesPanel';
import CategoriesPanel from './CategoriesPanel';
import MovieForm from './MovieForm';
import './Admin.css';

function StatCard({ icon: Icon, label, value, hint }) {
  return (
    <div className="stat-card">
      <span className="stat-icon"><Icon /></span>
      <div>
        <span className="stat-label">{label}</span>
        <strong className="stat-value">{value ?? '—'}</strong>
        {hint && <span className="stat-hint">{hint}</span>}
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const [tab, setTab] = useState('movies');
  const [movies, setMovies] = useState(null);
  const [categories, setCategories] = useState(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(null); // null | 'new' | movie

  const load = useCallback(async () => {
    try {
      const [{ movies: allMovies }, allCategories] = await Promise.all([
        api('/movies?all=true'),
        api('/categories'),
      ]);
      setMovies(allMovies);
      setCategories(allCategories);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Any change here also changes what viewers see, so tell the rest of the app
  const refresh = useCallback(async () => {
    await load();
    notifyLibraryChanged({ type: 'catalog' });
  }, [load]);

  const stats = useMemo(() => {
    if (!movies || !categories) return {};
    const minutes = movies.reduce((sum, m) => {
      const [, h = 0, min = 0] = /(\d+)h\s*(\d+)m/.exec(m.time || '') || [];
      return sum + Number(h) * 60 + Number(min);
    }, 0);
    return {
      movies: movies.length,
      categories: categories.length,
      promoted: categories.filter((c) => c.promoted).length,
      hours: Math.round(minutes / 60),
    };
  }, [movies, categories]);

  return (
    <main className="page admin">
      <header className="admin-header">
        <div>
          <p className="admin-eyebrow">Admin</p>
          <h1>Content dashboard</h1>
          <p className="admin-sub">Manage the catalog, organize categories and decide what gets featured.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setEditing('new')}>
          <FiPlus /> Add movie
        </button>
      </header>

      <section className="stats">
        <StatCard icon={FiFilm} label="Movies" value={stats.movies} hint="in the catalog" />
        <StatCard icon={FiFolder} label="Categories" value={stats.categories} hint="rows and collections" />
        <StatCard icon={FiStar} label="Promoted" value={stats.promoted} hint="shown on the home screen" />
        <StatCard icon={FiClock} label="Watch time" value={stats.hours != null ? `${stats.hours}h` : null} hint="of total runtime" />
      </section>

      {error && <p className="form-error">{error}</p>}

      <div className="tabs" role="tablist">
        {[
          ['movies', 'Movies', stats.movies],
          ['categories', 'Categories', stats.categories],
        ].map(([id, label, count]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`tab ${tab === id ? 'active' : ''}`}
            onClick={() => setTab(id)}>
            {label}
            {count != null && <span className="tab-count">{count}</span>}
          </button>
        ))}
      </div>

      {tab === 'movies' ? (
        <MoviesPanel movies={movies} categories={categories} onEdit={setEditing} onChanged={refresh} />
      ) : (
        <CategoriesPanel categories={categories} movies={movies} onChanged={refresh} />
      )}

      {editing && (
        <MovieForm
          movie={editing === 'new' ? null : editing}
          categories={categories || []}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            refresh();
          }}
        />
      )}
    </main>
  );
}
