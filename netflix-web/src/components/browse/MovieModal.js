import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FiPlay, FiX } from 'react-icons/fi';
import { api, mediaUrl, movieGenres, movieYear, useLibraryVersion } from '../../api';
import { useEscape, useScrollLock } from '../ui/Controls';
import { MovieMeta } from './MovieCard';
import { usePlayback } from './Playback';

export default function MovieModal({ movie, onClose, onSelect }) {
  const { play } = usePlayback();
  const version = useLibraryVersion();
  const [related, setRelated] = useState(null);
  const [closing, setClosing] = useState(false);
  const scrollRef = useRef(null);

  useScrollLock();

  const close = useCallback(() => {
    setClosing(true);
    setTimeout(onClose, 220);
  }, [onClose]);
  useEscape(close);

  // Recommendations depend on the viewing history, so they refresh after every view too
  useEffect(() => {
    let cancelled = false;
    api(`/movies/${movie._id}/recommend`)
      .then(({ recommendedMovies = [] }) =>
        Promise.all(recommendedMovies.slice(0, 9).map((id) => api(`/movies/${id}`).catch(() => null)))
      )
      .then((movies) => !cancelled && setRelated(movies.filter(Boolean)))
      .catch(() => !cancelled && setRelated([]));
    return () => {
      cancelled = true;
    };
  }, [movie._id, version]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    setRelated(null);
  }, [movie._id]);

  const genres = movieGenres(movie);
  const props = movie.properties || {};

  return (
    <>
      <div className={`overlay ${closing ? 'closing' : ''}`} onClick={close} />
      <div className="modal-scroll" ref={scrollRef} onClick={close}>
        <article
          className={`movie-modal ${closing ? 'closing' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label={movie.name}
          onClick={(e) => e.stopPropagation()}
        >
          <button className="modal-close" onClick={close} aria-label="Close">
            <FiX />
          </button>

          <div className="modal-hero" key={movie._id}>
            <img className="modal-hero-bg" src={mediaUrl(movie.picture)} alt="" />
            <div className="modal-hero-shade" />
            <div className="modal-hero-content">
              <h2>{movie.name}</h2>
              <button className="btn btn-white btn-lg" onClick={() => play(movie)}>
                <FiPlay /> Play
              </button>
            </div>
            <div className="modal-poster">
              <img src={mediaUrl(movie.picture)} alt="" />
            </div>
          </div>

          <div className="modal-body">
            <div className="modal-main">
              <div className="modal-meta-line">
                <span className="modal-year">{movieYear(movie)}</span>
                <MovieMeta movie={movie} />
              </div>
              <p className="modal-desc">{movie.description}</p>
            </div>
            <aside className="modal-side">
              {movie.cast?.length > 0 && (
                <p><span>Cast:</span> {movie.cast.map((c) => c.name).join(', ')}</p>
              )}
              {genres.length > 0 && <p><span>Genres:</span> {genres.join(', ')}</p>}
              {movie.author && <p><span>Director:</span> {movie.author}</p>}
              {props.language && <p><span>Language:</span> {props.language}</p>}
            </aside>
          </div>

          {movie.cast?.some((c) => c.role) && (
            <section className="modal-section">
              <h3>Cast & characters</h3>
              <div className="cast-grid">
                {movie.cast.map((c) => (
                  <div className="cast-item" key={c.name}>
                    <span className="cast-initials">{c.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
                    <div>
                      <strong>{c.name}</strong>
                      {c.role && <span>{c.role}</span>}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="modal-section">
            <h3>More Like This</h3>
            {related === null ? (
              <div className="related-grid">
                {[0, 1, 2].map((i) => <div key={i} className="skeleton related-skeleton" />)}
              </div>
            ) : related.length ? (
              <div className="related-grid">
                {related.map((m) => (
                  <button key={m._id} className="related-card" onClick={() => onSelect(m)}>
                    <div className="related-media">
                      <img src={mediaUrl(m.picture)} alt="" loading="lazy" />
                      <span className="related-play"><FiPlay /></span>
                    </div>
                    <div className="related-info">
                      <div className="related-top">
                        <MovieMeta movie={m} />
                        <span className="related-year">{movieYear(m)}</span>
                      </div>
                      <strong>{m.name}</strong>
                      <p>{m.description}</p>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <p className="modal-empty">Watch a few more titles and we'll suggest similar ones here.</p>
            )}
          </section>

          {(props.country || props.rating || props.imdb || props.wikipedia) && (
            <section className="modal-section modal-about">
              <h3>About {movie.name}</h3>
              {props.country && <p><span>Country:</span> {props.country}</p>}
              {props.rating && <p><span>MPAA rating:</span> {props.rating}</p>}
              {movie.releaseDate && (
                <p><span>Released:</span> {new Date(movie.releaseDate).toLocaleDateString(undefined, { dateStyle: 'long' })}</p>
              )}
              <p className="modal-links">
                {props.imdb && <a href={`https://www.imdb.com/title/${props.imdb}/`} target="_blank" rel="noreferrer">IMDb ↗</a>}
                {props.wikipedia && <a href={props.wikipedia} target="_blank" rel="noreferrer">Wikipedia ↗</a>}
              </p>
            </section>
          )}
        </article>
      </div>
    </>
  );
}
