import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FiFilm, FiImage, FiPlus, FiTrash2, FiUploadCloud } from 'react-icons/fi';
import { api, mediaUrl } from '../../api';
import { Drawer } from '../ui/Controls';
import { useFeedback } from '../ui/Feedback';

const QUALITIES = ['4K', 'HD', 'SD'];
const AGES = [0, 7, 13, 16, 18];
const LANGUAGES = ['English', 'Spanish', 'French', 'German', 'Hebrew', 'Japanese', 'Korean', 'Italian'];

function parseTime(time) {
  const [, h = '', m = ''] = /(\d+)h\s*(\d+)m/.exec(time || '') || [];
  return { hours: h, minutes: m };
}

function FileDrop({ label, accept, icon: Icon, file, currentUrl, isVideo, onFile }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : currentUrl), [file, currentUrl]);

  useEffect(() => () => file && URL.revokeObjectURL(preview), [file, preview]);

  return (
    <div
      className={`file-drop ${dragging ? 'dragging' : ''} ${preview ? 'has-file' : ''}`}
      onClick={() => inputRef.current.click()}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (e.dataTransfer.files[0]) onFile(e.dataTransfer.files[0]);
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && inputRef.current.click()}
    >
      <input ref={inputRef} type="file" accept={accept} hidden onChange={(e) => e.target.files[0] && onFile(e.target.files[0])} />
      {preview ? (
        isVideo ? <video src={preview} muted /> : <img src={preview} alt="" />
      ) : (
        <div className="file-drop-empty">
          <Icon />
        </div>
      )}
      <div className="file-drop-label">
        <FiUploadCloud />
        <span>{file ? file.name : preview ? `Replace ${label.toLowerCase()}` : `Upload ${label.toLowerCase()}`}</span>
      </div>
    </div>
  );
}

export default function MovieForm({ movie, categories, onClose, onSaved }) {
  const { toast } = useFeedback();
  const isEdit = Boolean(movie);
  const initialTime = parseTime(movie?.time);

  const [values, setValues] = useState({
    name: movie?.name || '',
    author: movie?.author || '',
    description: movie?.description || '',
    releaseDate: movie?.releaseDate ? movie.releaseDate.slice(0, 10) : '',
    hours: initialTime.hours,
    minutes: initialTime.minutes,
    age: movie?.age ?? 13,
    quality: movie?.quality || 'HD',
    genre: movie?.properties?.genre || '',
    language: movie?.properties?.language || 'English',
  });
  const [selected, setSelected] = useState(() => (movie?.categories || []).map((c) => c._id || c));
  const [cast, setCast] = useState(movie?.cast?.length ? movie.cast.map(({ name, role }) => ({ name, role: role || '' })) : [{ name: '', role: '' }]);
  const [image, setImage] = useState(null);
  const [video, setVideo] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  const toggleCategory = (id) =>
    setSelected((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));

  const updateCast = (i, key, value) => setCast((list) => list.map((c, j) => (j === i ? { ...c, [key]: value } : c)));

  const submit = async (e) => {
    e.preventDefault();
    setError('');

    if (!selected.length) return setError('Pick at least one category.');
    if (!isEdit && (!image || !video)) return setError('Upload both an image and a video.');
    const hours = Number(values.hours || 0);
    const minutes = Number(values.minutes || 0);
    if (!hours && !minutes) return setError('Enter the runtime.');

    const payload = {
      name: values.name.trim(),
      author: values.author.trim(),
      description: values.description.trim(),
      releaseDate: values.releaseDate,
      time: `${hours}h ${minutes}m`,
      age: Number(values.age),
      quality: values.quality,
      categories: selected,
      cast: cast.filter((c) => c.name.trim()).map((c) => ({ name: c.name.trim(), role: c.role.trim() })),
      // Keep extra metadata (IMDb id, country...) when editing
      properties: { ...(movie?.properties || {}), genre: values.genre.trim(), language: values.language, director: values.author.trim() },
    };
    // Updates replace the whole document, so keep the current files unless new ones were chosen
    if (isEdit) {
      payload.picture = movie.picture;
      payload.video = movie.video;
    }

    const form = new FormData();
    form.append('data', JSON.stringify(payload));
    if (image) form.append('image', image);
    if (video) form.append('video', video);

    setSaving(true);
    try {
      await api(isEdit ? `/movies/${movie._id}` : '/movies', { method: isEdit ? 'PUT' : 'POST', form });
      toast(isEdit ? `“${payload.name}” was updated` : `“${payload.name}” was added to the catalog`);
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Drawer
      title={isEdit ? `Edit “${movie.name}”` : 'Add a movie'}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button className="btn btn-primary" type="submit" form="movie-form" disabled={saving}>
            {saving ? <span className="spinner" /> : isEdit ? 'Save changes' : 'Add movie'}
          </button>
        </>
      }
    >
      <form id="movie-form" className="movie-form" onSubmit={submit}>
        <fieldset>
          <legend>Media</legend>
          <div className="media-grid">
            <FileDrop label="Artwork" accept="image/*" icon={FiImage} file={image}
              currentUrl={movie ? mediaUrl(movie.picture) : ''} onFile={setImage} />
            <FileDrop label="Video" accept="video/*" icon={FiFilm} file={video} isVideo
              currentUrl={movie ? mediaUrl(movie.video) : ''} onFile={setVideo} />
          </div>
        </fieldset>

        <fieldset>
          <legend>Basics</legend>
          <label className="field">
            <span className="field-label">Title</span>
            <input className="input" value={values.name} onChange={set('name')} required />
          </label>
          <div className="form-grid">
            <label className="field">
              <span className="field-label">Director</span>
              <input className="input" value={values.author} onChange={set('author')} required />
            </label>
            <label className="field">
              <span className="field-label">Genres</span>
              <input className="input" value={values.genre} onChange={set('genre')} placeholder="Drama, Thriller" />
            </label>
          </div>
          <label className="field">
            <span className="field-label">Synopsis</span>
            <textarea className="textarea" value={values.description} onChange={set('description')} rows={3} required />
          </label>
        </fieldset>

        <fieldset>
          <legend>Details</legend>
          <div className="form-grid three">
            <label className="field">
              <span className="field-label">Release date</span>
              <input className="input" type="date" value={values.releaseDate} onChange={set('releaseDate')} required />
            </label>
            <div className="field">
              <span className="field-label">Runtime</span>
              <div className="runtime">
                <input className="input" type="number" min="0" max="9" value={values.hours} onChange={set('hours')} aria-label="Hours" />
                <span>h</span>
                <input className="input" type="number" min="0" max="59" value={values.minutes} onChange={set('minutes')} aria-label="Minutes" />
                <span>m</span>
              </div>
            </div>
            <label className="field">
              <span className="field-label">Language</span>
              <input className="input" list="languages" value={values.language} onChange={set('language')} required />
              <datalist id="languages">{LANGUAGES.map((l) => <option key={l} value={l} />)}</datalist>
            </label>
          </div>
          <div className="form-grid">
            <div className="field">
              <span className="field-label">Age rating</span>
              <div className="segmented">
                {AGES.map((a) => (
                  <button type="button" key={a} className={Number(values.age) === a ? 'active' : ''}
                    onClick={() => setValues((v) => ({ ...v, age: a }))}>
                    {a === 0 ? 'All' : `${a}+`}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              <span className="field-label">Quality</span>
              <div className="segmented">
                {QUALITIES.map((q) => (
                  <button type="button" key={q} className={values.quality === q ? 'active' : ''}
                    onClick={() => setValues((v) => ({ ...v, quality: q }))}>
                    {q}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </fieldset>

        <fieldset>
          <legend>Categories <span className="legend-hint">{selected.length} selected</span></legend>
          <div className="chip-picker">
            {categories.map((c) => (
              <button type="button" key={c._id} className={`chip-toggle ${selected.includes(c._id) ? 'active' : ''}`}
                onClick={() => toggleCategory(c._id)} aria-pressed={selected.includes(c._id)}>
                {c.name}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Cast</legend>
          <div className="cast-editor">
            {cast.map((member, i) => (
              <div className="cast-row" key={i}>
                <input className="input" placeholder="Actor" value={member.name}
                  onChange={(e) => updateCast(i, 'name', e.target.value)} required={i === 0} />
                <input className="input" placeholder="Character" value={member.role}
                  onChange={(e) => updateCast(i, 'role', e.target.value)} />
                <button type="button" className="icon-btn danger" onClick={() => setCast((l) => l.filter((_, j) => j !== i))}
                  disabled={cast.length === 1} aria-label="Remove cast member">
                  <FiTrash2 />
                </button>
              </div>
            ))}
            <button type="button" className="btn btn-ghost btn-sm add-cast" onClick={() => setCast((l) => [...l, { name: '', role: '' }])}>
              <FiPlus /> Add cast member
            </button>
          </div>
        </fieldset>

        {error && <p className="form-error">{error}</p>}
      </form>
    </Drawer>
  );
}
