import React, { useEffect, useState } from 'react';
import { FiInfo, FiPlay } from 'react-icons/fi';
import { mediaUrl, movieGenres, movieYear } from '../../api';
import { usePlayback } from './Playback';

const ROTATE_MS = 9000;

export default function Billboard({ movies }) {
  const { openDetails, play } = usePlayback();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || movies.length < 2) return undefined;
    const timer = setTimeout(() => setIndex((i) => (i + 1) % movies.length), ROTATE_MS);
    return () => clearTimeout(timer);
  }, [index, paused, movies.length]);

  if (!movies.length) return <div className="billboard skeleton-billboard" />;

  const movie = movies[index % movies.length];
  const genres = movieGenres(movie).slice(0, 3);
  const stars = (movie.cast || []).slice(0, 3).map((c) => c.name).join(', ');

  return (
    <section className="billboard" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      {movies.map((m, i) => (
        <div key={m._id} className={`billboard-bg ${i === index % movies.length ? 'active' : ''}`} aria-hidden="true">
          <img src={mediaUrl(m.picture)} alt="" />
        </div>
      ))}
      <div className="billboard-shade" aria-hidden="true" />

      <div className="billboard-inner" key={movie._id}>
        <div className="billboard-copy">
          <span className="billboard-kicker">
            <span className="kicker-mark">N</span> Featured film
          </span>
          <h1 className={`billboard-title ${movie.name.length > 18 ? 'long' : ''}`}>{movie.name}</h1>
          <div className="billboard-meta">
            <span className="billboard-year">{movieYear(movie)}</span>
            <span className="badge badge-age">{movie.age}+</span>
            <span>{movie.time}</span>
            <span className="badge">{movie.quality}</span>
            {genres.length > 0 && <span className="billboard-genres">{genres.join(' · ')}</span>}
          </div>
          <p className="billboard-desc">{movie.description}</p>
          {stars && <p className="billboard-credits">Starring {stars}{movie.author ? ` · Directed by ${movie.author}` : ''}</p>}
          <div className="billboard-actions">
            <button className="btn btn-white btn-lg" onClick={() => play(movie)}>
              <FiPlay /> Play
            </button>
            <button className="btn btn-glass btn-lg" onClick={() => openDetails(movie)}>
              <FiInfo /> More Info
            </button>
          </div>
        </div>

        <button className="billboard-poster" onClick={() => openDetails(movie)} aria-label={`${movie.name} details`}>
          <img src={mediaUrl(movie.picture)} alt="" />
        </button>
      </div>

      {movies.length > 1 && (
        <div className="billboard-dots">
          {movies.map((m, i) => (
            <button key={m._id} className={i === index % movies.length ? 'active' : ''} onClick={() => setIndex(i)}
              aria-label={`Show ${m.name}`}>
              {i === index % movies.length && !paused && <span style={{ animationDuration: `${ROTATE_MS}ms` }} />}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
