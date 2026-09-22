import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';
import MovieCard from './MovieCard';

export default function Row({ title, movies, ranked = false, highlight = false }) {
  const trackRef = useRef(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const updateArrows = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateArrows();
    const el = trackRef.current;
    const observer = new ResizeObserver(updateArrows);
    if (el) observer.observe(el);
    return () => observer.disconnect();
  }, [updateArrows, movies.length]);

  // When a new title lands at the front (e.g. the movie you just watched), bring it into view
  const firstId = movies[0]?._id;
  useEffect(() => {
    trackRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
  }, [firstId]);

  const scroll = (direction) => {
    const el = trackRef.current;
    el.scrollBy({ left: direction * el.clientWidth * 0.9, behavior: 'smooth' });
  };

  if (!movies.length) return null;

  return (
    <section className={`row ${ranked ? 'row-ranked' : ''} ${highlight ? 'row-highlight' : ''}`}>
      <h2 className="row-title">
        {title}
        <span className="row-count">{movies.length}</span>
      </h2>
      <div className="row-viewport">
        <button className={`row-arrow left ${canLeft ? 'visible' : ''}`} onClick={() => scroll(-1)} aria-label="Scroll left" tabIndex={canLeft ? 0 : -1}>
          <FiChevronLeft />
        </button>
        <div className="row-track" ref={trackRef} onScroll={updateArrows}>
          {movies.map((movie, i) => (
            <MovieCard key={movie._id} movie={movie} rank={ranked ? i + 1 : undefined} />
          ))}
        </div>
        <button className={`row-arrow right ${canRight ? 'visible' : ''}`} onClick={() => scroll(1)} aria-label="Scroll right" tabIndex={canRight ? 0 : -1}>
          <FiChevronRight />
        </button>
      </div>
    </section>
  );
}
