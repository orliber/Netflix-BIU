import React, { createContext, useCallback, useContext, useState } from 'react';
import { watchMovie } from '../../api';
import { useFeedback } from '../ui/Feedback';
import MovieModal from './MovieModal';
import VideoPlayer from '../player/VideoPlayer';

/* One details modal and one player for the whole app. Any card can open them. */

const PlaybackContext = createContext(null);

export function PlaybackProvider({ children }) {
  const { toast } = useFeedback();
  const [detailsMovie, setDetailsMovie] = useState(null);
  const [playingMovie, setPlayingMovie] = useState(null);

  const openDetails = useCallback((movie) => setDetailsMovie(movie), []);
  const closeDetails = useCallback(() => setDetailsMovie(null), []);

  const play = useCallback(
    (movie) => {
      setPlayingMovie(movie);
      // Recording the view refreshes every screen that shows library data
      watchMovie(movie).catch(() => toast("Couldn't save this view to your history", 'error'));
    },
    [toast]
  );

  const stop = useCallback(() => setPlayingMovie(null), []);

  return (
    <PlaybackContext.Provider value={{ openDetails, play }}>
      {children}
      {detailsMovie && <MovieModal movie={detailsMovie} onClose={closeDetails} onSelect={setDetailsMovie} />}
      {playingMovie && <VideoPlayer movie={playingMovie} onClose={stop} />}
    </PlaybackContext.Provider>
  );
}

export function usePlayback() {
  return useContext(PlaybackContext);
}
