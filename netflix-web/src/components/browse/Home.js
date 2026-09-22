import React, { useEffect, useRef, useState } from 'react';
import { FiAlertCircle } from 'react-icons/fi';
import { api, useLibraryVersion } from '../../api';
import Billboard from './Billboard';
import Row from './Row';
import './Browse.css';

const WATCHED_ROW = 'Watched Movies';
const TRENDING_ROW = 'Trending Now';

/** Keeps a row's existing order when fresh data arrives, so refreshes don't reshuffle what the user sees. */
function mergeRow(previous, next) {
  if (!previous) return next.movies;
  const fresh = new Map(next.movies.map((m) => [m._id, m]));
  const kept = previous.movies.filter((m) => fresh.has(m._id)).map((m) => fresh.get(m._id));
  const keptIds = new Set(kept.map((m) => m._id));
  return [...kept, ...next.movies.filter((m) => !keptIds.has(m._id))];
}

function toRows(categories, previousRows) {
  const byKey = new Map((previousRows || []).map((r) => [r.key, r]));
  return categories.map((c) => {
    const key = c.category_id || c.category;
    const isWatched = c.category === WATCHED_ROW;
    return {
      key,
      title: isWatched ? 'Recently Watched' : c.category,
      isWatched,
      isTrending: c.category === TRENDING_ROW,
      // The watched row is ordered by recency on the server, so always take its order as-is
      movies: isWatched ? c.movies : mergeRow(byKey.get(key), c),
    };
  });
}

export default function Home() {
  const version = useLibraryVersion();
  const [rows, setRows] = useState(null);
  const [featured, setFeatured] = useState([]);
  const [error, setError] = useState('');
  const rowsRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    api('/movies')
      .then(({ movies: categories }) => {
        if (cancelled) return;
        const next = toRows(categories, rowsRef.current);
        rowsRef.current = next;
        setRows(next);
        setError('');
        // The billboard line-up is chosen once, so it doesn't jump when the library refreshes
        setFeatured((current) => {
          if (current.length) return current;
          const trending = next.find((r) => r.isTrending)?.movies || [];
          return (trending.length ? trending : next.flatMap((r) => r.movies)).slice(0, 6);
        });
      })
      .catch((err) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [version]);

  if (error && !rows) {
    return (
      <main className="page">
        <div className="empty-state">
          <FiAlertCircle />
          <h3>We couldn't load your movies</h3>
          <p>{error}</p>
        </div>
      </main>
    );
  }

  const watched = rows?.find((r) => r.isWatched);
  const others = rows?.filter((r) => !r.isWatched) || [];
  const [first, ...rest] = others;
  // Recently watched sits right under the first row, where it's easy to spot after watching
  const ordered = rows ? [first, watched, ...rest].filter(Boolean) : [];

  return (
    <main className="home">
      <Billboard movies={featured} />
      <div className="rows">
        {!rows &&
          [0, 1, 2].map((i) => (
            <div className="row" key={i}>
              <div className="skeleton row-title-skeleton" />
              <div className="row-track skeleton-track">
                {[0, 1, 2, 3, 4, 5].map((j) => <div key={j} className="skeleton skeleton-card" />)}
              </div>
            </div>
          ))}
        {ordered.map((row) => (
          <Row key={row.key} title={row.title} movies={row.movies} ranked={row.isTrending} highlight={row.isWatched} />
        ))}
      </div>
    </main>
  );
}
