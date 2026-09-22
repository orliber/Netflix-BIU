import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FiArrowLeft, FiMaximize, FiMinimize, FiPause, FiPlay, FiRotateCcw, FiRotateCw, FiVolume2, FiVolumeX,
} from 'react-icons/fi';
import { mediaUrl } from '../../api';
import { useScrollLock } from '../ui/Controls';
import './VideoPlayer.css';

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function VideoPlayer({ movie, onClose }) {
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const hideTimer = useRef(null);

  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [flash, setFlash] = useState(null);

  useScrollLock();

  const showControls = useCallback(() => {
    setControlsVisible(true);
    clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setControlsVisible(false), 2800);
  }, []);

  useEffect(() => {
    showControls();
    videoRef.current?.play().catch(() => setPlaying(false));
    return () => clearTimeout(hideTimer.current);
  }, [showControls]);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) video.play();
    else video.pause();
    setFlash(video.paused ? 'pause' : 'play');
    setTimeout(() => setFlash(null), 500);
  }, []);

  const skip = useCallback((seconds) => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = Math.min(Math.max(video.currentTime + seconds, 0), video.duration || 0);
    showControls();
  }, [showControls]);

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    video.muted = !video.muted;
    setMuted(video.muted);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen();
    else containerRef.current?.requestFullscreen?.();
  }, []);

  const close = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen();
    onClose();
  }, [onClose]);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      const keys = {
        ' ': togglePlay, k: togglePlay, ArrowLeft: () => skip(-10), ArrowRight: () => skip(10),
        f: toggleFullscreen, m: toggleMute, Escape: () => !document.fullscreenElement && close(),
        ArrowUp: () => changeVolume(Math.min(1, (videoRef.current?.volume ?? 1) + 0.1)),
        ArrowDown: () => changeVolume(Math.max(0, (videoRef.current?.volume ?? 1) - 0.1)),
      };
      const action = keys[e.key];
      if (action) {
        // Handled here only: the details modal underneath must not also react (e.g. close on Escape)
        e.preventDefault();
        e.stopImmediatePropagation();
        action();
        showControls();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [togglePlay, skip, toggleFullscreen, toggleMute, close, showControls]);

  const changeVolume = (value) => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = value;
    video.muted = value === 0;
    setVolume(value);
    setMuted(value === 0);
  };

  const onTimeUpdate = () => {
    const video = videoRef.current;
    setCurrent(video.currentTime);
    if (video.buffered.length) setBuffered(video.buffered.end(video.buffered.length - 1));
  };

  const seek = (e) => {
    const video = videoRef.current;
    video.currentTime = (Number(e.target.value) / 1000) * (video.duration || 0);
  };

  const progress = duration ? (current / duration) * 1000 : 0;
  const VolumeIcon = muted || volume === 0 ? FiVolumeX : FiVolume2;

  return (
    <div
      ref={containerRef}
      className={`player ${controlsVisible || !playing ? 'controls-on' : ''}`}
      onMouseMove={showControls}
      role="dialog"
      aria-label={`Playing ${movie.name}`}
    >
      <video
        ref={videoRef}
        className="player-video"
        src={mediaUrl(movie.video)}
        poster={mediaUrl(movie.picture)}
        onClick={togglePlay}
        onDoubleClick={toggleFullscreen}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onLoadedMetadata={(e) => setDuration(e.target.duration)}
        onTimeUpdate={onTimeUpdate}
        onEnded={() => setControlsVisible(true)}
      />

      {flash && (
        <div className="player-flash" key={flash}>
          {flash === 'play' ? <FiPlay /> : <FiPause />}
        </div>
      )}

      <div className="player-top">
        <button className="player-btn" onClick={close} aria-label="Back">
          <FiArrowLeft />
        </button>
        <div className="player-title">
          <span>Now playing</span>
          <strong>{movie.name}</strong>
        </div>
      </div>

      <div className="player-bottom">
        <div className="player-progress">
          <span className="player-time">{formatTime(current)}</span>
          <div className="player-range">
            <div className="player-range-buffer" style={{ width: `${duration ? (buffered / duration) * 100 : 0}%` }} />
            <div className="player-range-fill" style={{ width: `${progress / 10}%` }} />
            <input type="range" min={0} max={1000} step={1} value={progress} onChange={seek} aria-label="Seek" />
          </div>
          <span className="player-time">{formatTime(duration)}</span>
        </div>

        <div className="player-controls">
          <div className="player-group">
            <button className="player-btn big" onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'}>
              {playing ? <FiPause /> : <FiPlay />}
            </button>
            <button className="player-btn" onClick={() => skip(-10)} aria-label="Back 10 seconds">
              <FiRotateCcw /><span className="skip-label">10</span>
            </button>
            <button className="player-btn" onClick={() => skip(10)} aria-label="Forward 10 seconds">
              <FiRotateCw /><span className="skip-label">10</span>
            </button>
            <div className="player-volume">
              <button className="player-btn" onClick={toggleMute} aria-label={muted ? 'Unmute' : 'Mute'}>
                <VolumeIcon />
              </button>
              <input type="range" min={0} max={1} step={0.01} value={muted ? 0 : volume}
                onChange={(e) => changeVolume(Number(e.target.value))} aria-label="Volume"
                style={{ '--vol': `${(muted ? 0 : volume) * 100}%` }} />
            </div>
          </div>

          <div className="player-center-title">{movie.name}</div>

          <div className="player-group">
            <button className="player-btn" onClick={toggleFullscreen} aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}>
              {fullscreen ? <FiMinimize /> : <FiMaximize />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
