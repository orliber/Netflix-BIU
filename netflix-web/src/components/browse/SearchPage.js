import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { FiSearch } from 'react-icons/fi';
import { api } from '../../api';
import MovieCard from './MovieCard';
import './Browse.css';

export default function SearchPage() {
  const { query = '' } = useParams();
  const [results, setResults] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      api(`/movies/search/${encodeURIComponent(query)}`)
        .then((movies) => {
          if (!cancelled) {
            setResults(movies);
            setError('');
          }
        })
        .catch((err) => !cancelled && setError(err.message));
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  return (
    <main className="page search-page">
      <header className="search-header">
        <p className="search-eyebrow">Search results</p>
        <h1>
          “{query}”
          {results && <span className="search-count">{results.length} {results.length === 1 ? 'title' : 'titles'}</span>}
        </h1>
      </header>

      {error && <p className="form-error">{error}</p>}

      {!results && !error && (
        <div className="grid">
          {[...Array(8)].map((_, i) => <div key={i} className="skeleton skeleton-card" />)}
        </div>
      )}

      {results?.length === 0 && (
        <div className="empty-state">
          <FiSearch />
          <h3>No matches for “{query}”</h3>
          <p>Try a title, an actor, a director or a genre like “thriller”.</p>
        </div>
      )}

      {results?.length > 0 && (
        <div className="grid">
          {results.map((movie) => <MovieCard key={movie._id} movie={movie} />)}
        </div>
      )}
    </main>
  );
}
