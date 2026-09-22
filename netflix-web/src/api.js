import { useEffect, useState } from 'react';
import { jwtDecode } from 'jwt-decode';

const API_URL = process.env.REACT_APP_API_URL || '';

/* ---------- Session ---------- */

export function getToken() {
  return localStorage.getItem('jwt');
}

export function getSession() {
  const token = getToken();
  if (!token) return null;
  try {
    const { userId, admin } = jwtDecode(token);
    return { userId, isAdmin: admin === true };
  } catch {
    return null;
  }
}

export function signOut() {
  localStorage.removeItem('jwt');
  localStorage.removeItem('user');
}

/* ---------- Requests ---------- */

export async function api(path, { method = 'GET', body, form } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(`${API_URL}/api${path}`, {
    method,
    headers,
    body: form || (body !== undefined ? JSON.stringify(body) : undefined),
  });

  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!response.ok) {
    const message =
      (data && (data.message || (Array.isArray(data.errors) ? data.errors[0] : data.errors) || data.error)) ||
      (typeof data === 'string' && data) ||
      `Request failed (${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return data;
}

/** Absolute URL for an uploaded file path stored on a movie (e.g. "public/uploads/x.jpg"). */
export function mediaUrl(path) {
  if (!path) return '';
  if (/^https?:\/\//.test(path)) return path;
  return `${API_URL}/${path.replace(/^\/+/, '')}`;
}

/* ---------- Movie helpers ---------- */

export function movieYear(movie) {
  const year = movie?.releaseDate ? new Date(movie.releaseDate).getFullYear() : null;
  return Number.isFinite(year) ? year : null;
}

export function movieGenres(movie) {
  return (movie?.properties?.genre || '')
    .split(',')
    .map((g) => g.trim())
    .filter(Boolean);
}

/* ---------- Library events ----------
   Watching a movie changes what the home screen should show (the movie moves
   into "Recently Watched" and recommendations shift). Components that render
   library data subscribe to this version counter and refetch when it changes. */

let libraryVersion = 0;
const listeners = new Set();

export function notifyLibraryChanged(detail) {
  libraryVersion += 1;
  listeners.forEach((listener) => listener(libraryVersion, detail));
}

export function useLibraryVersion() {
  const [version, setVersion] = useState(libraryVersion);
  useEffect(() => {
    listeners.add(setVersion);
    return () => listeners.delete(setVersion);
  }, []);
  return version;
}

/** Records a view of the movie for the signed-in user, then tells the app to refresh. */
export async function watchMovie(movie) {
  await api(`/movies/${movie._id}/recommend`, { method: 'POST' });
  notifyLibraryChanged({ type: 'watched', movie });
}
