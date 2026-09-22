import React from 'react';
import { FiChevronDown, FiPlay } from 'react-icons/fi';
import { mediaUrl, movieGenres } from '../../api';
import { usePlayback } from './Playback';

export function MovieMeta({ movie, className = '' }) {
  return (
    <div className={`movie-meta ${className}`}>
      <span className="badge badge-age">{movie.age}+</span>
      <span>{movie.time}</span>
      <span className="badge">{movie.quality}</span>
    </div>
  );
}

export default function MovieCard({ movie, rank }) {
  const { openDetails, play } = usePlayback();
  const genres = movieGenres(movie).slice(0, 3);

  const stop = (handler) => (e) => {
    e.stopPropagation();
    handler(movie);
  };

  if (rank) {
    return (
      <div className="rank-card" onClick={() => openDetails(movie)}>
        <span className="rank-number" aria-hidden="true">{rank}</span>
        <button className="poster-frame" aria-label={`${movie.name}, details`}>
          <img src={mediaUrl(movie.picture)} alt="" loading="lazy" />
        </button>
      </div>
    );
  }

  return (
    <div className="movie-card" onClick={() => openDetails(movie)}>
      <button className="card-media" aria-label={`${movie.name}, details`}>
        <img src={mediaUrl(movie.picture)} alt="" loading="lazy" />
        <span className="card-title-plate">{movie.name}</span>
      </button>
      <div className="card-hover" aria-hidden="true">
        <div className="card-actions">
          <button className="round-btn solid" onClick={stop(play)} tabIndex={-1} title="Play">
            <FiPlay />
          </button>
          <button className="round-btn" onClick={stop(openDetails)} tabIndex={-1} title="More info">
            <FiChevronDown />
          </button>
        </div>
        <div className="card-info">
          <h4>{movie.name}</h4>
          <MovieMeta movie={movie} />
          {genres.length > 0 && <p className="card-genres">{genres.join(' · ')}</p>}
        </div>
      </div>
    </div>
  );
}
