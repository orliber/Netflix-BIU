import React, { useMemo, useState } from 'react';
import { FiCheck, FiEdit2, FiFolder, FiPlus, FiTrash2, FiX } from 'react-icons/fi';
import { api, mediaUrl } from '../../api';
import { useFeedback } from '../ui/Feedback';
import { Switch } from '../ui/Controls';

function CategoryCard({ category, movies, onChanged }) {
  const { toast, confirm } = useFeedback();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(category.name);
  const [promoted, setPromoted] = useState(category.promoted);

  const save = async (changes) => {
    try {
      await api(`/categories/${category._id}`, { method: 'PATCH', body: changes });
      onChanged();
      return true;
    } catch (err) {
      toast(err.message, 'error');
      return false;
    }
  };

  const togglePromoted = async (value) => {
    setPromoted(value); // optimistic
    if (await save({ promoted: value })) {
      toast(value ? `“${category.name}” now shows on the home screen` : `“${category.name}” was hidden from the home screen`);
    } else {
      setPromoted(!value);
    }
  };

  const rename = async (e) => {
    e.preventDefault();
    if (!name.trim() || name === category.name) {
      setEditing(false);
      return;
    }
    if (await save({ name: name.trim() })) {
      toast('Category renamed');
      setEditing(false);
    }
  };

  const remove = async () => {
    const ok = await confirm({
      title: `Delete “${category.name}”?`,
      message: `${movies.length} movie${movies.length === 1 ? '' : 's'} will be removed from this category. The movies themselves stay in the catalog.`,
      confirmLabel: 'Delete category',
      danger: true,
    });
    if (!ok) return;
    try {
      await api(`/categories/${category._id}`, { method: 'DELETE' });
      toast(`“${category.name}” was deleted`);
      onChanged();
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <article className={`category-card ${promoted ? 'promoted' : ''}`}>
      <div className="category-mosaic">
        {movies.slice(0, 4).map((m) => <img key={m._id} src={mediaUrl(m.picture)} alt="" loading="lazy" />)}
        {movies.length === 0 && <span className="category-mosaic-empty"><FiFolder /></span>}
      </div>
      <div className="category-body">
        {editing ? (
          <form className="category-rename" onSubmit={rename}>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus
              onKeyDown={(e) => e.key === 'Escape' && (setName(category.name), setEditing(false))} />
            <button className="icon-btn" type="submit" aria-label="Save name"><FiCheck /></button>
            <button className="icon-btn" type="button" onClick={() => { setName(category.name); setEditing(false); }} aria-label="Cancel">
              <FiX />
            </button>
          </form>
        ) : (
          <div className="category-title-line">
            <h3>{category.name}</h3>
            <div className="row-actions">
              <button className="icon-btn" onClick={() => setEditing(true)} aria-label={`Rename ${category.name}`} title="Rename">
                <FiEdit2 />
              </button>
              <button className="icon-btn danger" onClick={remove} aria-label={`Delete ${category.name}`} title="Delete">
                <FiTrash2 />
              </button>
            </div>
          </div>
        )}
        <p className="category-count">{movies.length} {movies.length === 1 ? 'movie' : 'movies'}</p>
        <div className="category-promote">
          <div>
            <strong>Promoted</strong>
            <span>{promoted ? 'Shown as a row on the home screen' : 'Hidden from the home screen'}</span>
          </div>
          <Switch id={`promoted-${category._id}`} checked={promoted} onChange={togglePromoted} label="Promoted" />
        </div>
      </div>
    </article>
  );
}

function NewCategory({ onCreated, onCancel }) {
  const { toast } = useFeedback();
  const [name, setName] = useState('');
  const [promoted, setPromoted] = useState(true);
  const [saving, setSaving] = useState(false);

  const create = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api('/categories', { method: 'POST', body: { name: name.trim(), promoted } });
      toast(`“${name.trim()}” was created`);
      onCreated();
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="category-card new-category" onSubmit={create}>
      <h3>New category</h3>
      <label className="field">
        <span className="field-label">Name</span>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Feel-Good Picks"
          required autoFocus onKeyDown={(e) => e.key === 'Escape' && onCancel()} />
      </label>
      <div className="category-promote">
        <div>
          <strong>Promoted</strong>
          <span>Show it as a row on the home screen</span>
        </div>
        <Switch id="promoted-new" checked={promoted} onChange={setPromoted} label="Promoted" />
      </div>
      <div className="new-category-actions">
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>Cancel</button>
        <button type="submit" className="btn btn-primary btn-sm" disabled={saving || !name.trim()}>
          {saving ? <span className="spinner" /> : 'Create'}
        </button>
      </div>
    </form>
  );
}

export default function CategoriesPanel({ categories, movies, onChanged }) {
  const [adding, setAdding] = useState(false);

  const moviesByCategory = useMemo(() => {
    const map = new Map();
    (movies || []).forEach((m) =>
      m.categories.forEach((c) => {
        const id = c._id || c;
        if (!map.has(id)) map.set(id, []);
        map.get(id).push(m);
      })
    );
    return map;
  }, [movies]);

  if (!categories) {
    return (
      <div className="category-grid">
        {[...Array(6)].map((_, i) => <div key={i} className="skeleton category-skeleton" />)}
      </div>
    );
  }

  return (
    <section className="panel">
      <div className="toolbar toolbar-end">
        <p className="muted">Promoted categories appear as rows on every viewer's home screen.</p>
        <button className="btn btn-primary btn-sm" onClick={() => setAdding(true)} disabled={adding}>
          <FiPlus /> New category
        </button>
      </div>
      <div className="category-grid">
        {adding && <NewCategory onCancel={() => setAdding(false)} onCreated={() => { setAdding(false); onChanged(); }} />}
        {categories.map((category) => (
          <CategoryCard key={category._id} category={category} movies={moviesByCategory.get(category._id) || []}
            onChanged={onChanged} />
        ))}
      </div>
    </section>
  );
}
