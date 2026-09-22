import React, { useMemo, useState } from 'react';
import { FiEdit2, FiFilm, FiSearch, FiTrash2 } from 'react-icons/fi';
import { api, mediaUrl, movieYear } from '../../api';
import { useFeedback } from '../ui/Feedback';

const SORTS = {
  newest: { label: 'Recently added', fn: (a, b) => b._id - a._id },
  title: { label: 'Title A–Z', fn: (a, b) => a.name.localeCompare(b.name) },
  year: { label: 'Release year', fn: (a, b) => new Date(b.releaseDate) - new Date(a.releaseDate) },
};

export default function MoviesPanel({ movies, categories, onEdit, onChanged }) {
  const { toast, confirm } = useFeedback();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [sort, setSort] = useState('newest');

  const visible = useMemo(() => {
    if (!movies) return null;
    const q = query.trim().toLowerCase();
    return movies
      .filter((m) => category === 'all' || m.categories.some((c) => (c._id || c) === category))
      .filter((m) => !q || [m.name, m.author, ...(m.cast || []).map((c) => c.name)].join(' ').toLowerCase().includes(q))
      .sort(SORTS[sort].fn);
  }, [movies, query, category, sort]);

  const remove = async (movie) => {
    const ok = await confirm({
      title: `Delete “${movie.name}”?`,
      message: 'The movie and its viewing history will be removed for every user. This cannot be undone.',
      confirmLabel: 'Delete movie',
      danger: true,
    });
    if (!ok) return;
    try {
      await api(`/movies/${movie._id}`, { method: 'DELETE' });
      toast(`“${movie.name}” was deleted`);
      onChanged();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <section className="panel">
      <div className="toolbar">
        <label className="toolbar-search">
          <FiSearch />
          <input className="input" placeholder="Search by title, director or actor" value={query}
            onChange={(e) => setQuery(e.target.value)} />
        </label>
        <select className="select" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
          <option value="all">All categories</option>
          {(categories || []).map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
        </select>
        <select className="select" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort">
          {Object.entries(SORTS).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </div>

      {!visible && (
        <div className="table-skeleton">
          {[...Array(6)].map((_, i) => <div key={i} className="skeleton" />)}
        </div>
      )}

      {visible?.length === 0 && (
        <div className="empty-state">
          <FiFilm />
          <h3>No movies match</h3>
          <p>Try another search or category.</p>
        </div>
      )}

      {visible?.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Movie</th>
                <th>Categories</th>
                <th>Rating</th>
                <th>Runtime</th>
                <th>Quality</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {visible.map((movie) => (
                <tr key={movie._id}>
                  <td>
                    <div className="table-movie">
                      <img src={mediaUrl(movie.picture)} alt="" loading="lazy" />
                      <div>
                        <strong>{movie.name}</strong>
                        <span>{movieYear(movie)} · {movie.author}</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="chip-list">
                      {movie.categories.slice(0, 3).map((c) => (
                        <span key={c._id || c} className={`chip ${c.promoted ? 'brand' : ''}`}>{c.name || 'Category'}</span>
                      ))}
                      {movie.categories.length > 3 && <span className="chip">+{movie.categories.length - 3}</span>}
                    </div>
                  </td>
                  <td><span className="badge">{movie.age}+</span></td>
                  <td className="muted">{movie.time}</td>
                  <td><span className="badge">{movie.quality}</span></td>
                  <td>
                    <div className="row-actions">
                      <button className="icon-btn" onClick={() => onEdit(movie)} aria-label={`Edit ${movie.name}`} title="Edit">
                        <FiEdit2 />
                      </button>
                      <button className="icon-btn danger" onClick={() => remove(movie)} aria-label={`Delete ${movie.name}`} title="Delete">
                        <FiTrash2 />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
