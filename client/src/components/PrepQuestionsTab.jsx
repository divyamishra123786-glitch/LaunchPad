import { useCallback, useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import * as prepApi from '../api/prep';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { localTodayDateString } from '../lib/dateStrings';
import ConfirmDialog from './ConfirmDialog';
import EmptyState from './EmptyState';
import { ListSkeleton } from './Skeletons';

const CATEGORIES = [
  'dsa', 'oop', 'dbms', 'os', 'networks', 'system-design',
  'web', 'behavioral', 'project', 'hr', 'other',
];
const DIFFICULTIES = ['easy', 'medium', 'hard'];

const DEFAULT_FILTERS = {
  q: '',
  category: '',
  difficulty: '',
  starredOnly: false,
  dueOnly: false,
  page: 1,
  limit: 20,
};

const EMPTY_FORM = {
  text: '',
  category: 'behavioral',
  difficulty: 'medium',
  tags: '',
  answer: '',
  starred: false,
};

export default function PrepQuestionsTab({ refreshSignal, bumpAll }) {
  const { addToast } = useToast();
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [data, setData] = useState({ items: [], page: 1, limit: 20, total: 0, totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [importing, setImporting] = useState(false);

  const [editing, setEditing] = useState(null); // null | 'new' | question object
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const debouncedQ = useDebounce(filters.q, 300);

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (debouncedQ.trim()) params.set('q', debouncedQ.trim().slice(0, 100));
      if (filters.category) params.set('category', filters.category);
      if (filters.difficulty) params.set('difficulty', filters.difficulty);
      if (filters.starredOnly) params.set('starred', 'true');
      if (filters.dueOnly) {
        params.set('due', 'true');
        params.set('on', localTodayDateString());
      }
      params.set('page', String(filters.page));
      params.set('limit', String(filters.limit));

      const res = await prepApi.listQuestions(params.toString());
      setData(res);
    } catch (err) {
      setError(err?.message || 'Failed to load questions.');
    } finally {
      setLoading(false);
    }
  }, [
    debouncedQ,
    filters.category,
    filters.difficulty,
    filters.starredOnly,
    filters.dueOnly,
    filters.page,
    filters.limit,
    refreshSignal,
  ]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  async function handleImportStarter() {
    setImporting(true);
    try {
      const res = await prepApi.importStarterQuestions();
      addToast({
        message:
          res.imported > 0
            ? `Imported ${res.imported} starter questions.`
            : 'All starter questions are already imported.',
      });
      if (bumpAll) bumpAll();
    } catch (err) {
      addToast({ type: 'error', message: err?.message || 'Import failed.' });
    } finally {
      setImporting(false);
    }
  }

  function openNew() {
    setEditing('new');
    setForm(EMPTY_FORM);
  }

  function openEdit(q) {
    setEditing(q);
    setForm({
      text: q.text || '',
      category: q.category || 'other',
      difficulty: q.difficulty || 'medium',
      tags: Array.isArray(q.tags) ? q.tags.join(', ') : '',
      answer: q.answer || '',
      starred: Boolean(q.starred),
    });
  }

  async function handleSave(e) {
    e.preventDefault();
    if (form.text.trim().length < 5) {
      addToast({ type: 'error', message: 'Question text must be at least 5 characters.' });
      return;
    }

    const tags = [
      ...new Set(
        form.tags
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean)
          .slice(0, 8)
      ),
    ];

    const payload = {
      text: form.text.trim(),
      category: form.category,
      difficulty: form.difficulty,
      tags,
      answer: form.answer.trim(),
      starred: form.starred,
    };

    setSaving(true);
    try {
      if (editing === 'new') {
        await prepApi.createQuestion(payload);
        addToast({ message: 'Question added' });
      } else {
        await prepApi.updateQuestion(editing._id, payload);
        addToast({ message: 'Question updated' });
      }
      setEditing(null);
      if (bumpAll) bumpAll();
    } catch (err) {
      addToast({ type: 'error', message: err?.message || 'Failed to save question.' });
    } finally {
      setSaving(false);
    }
  }

  async function toggleStar(q) {
    try {
      await prepApi.updateQuestion(q._id, { starred: !q.starred });
      loadQuestions();
    } catch (err) {
      addToast({ type: 'error', message: err?.message || 'Could not update star.' });
    }
  }

  return (
    <div>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          gap: '10px',
          marginBottom: '16px',
        }}
      >
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={openNew}>
            Add question
          </button>
          <button
            type="button"
            className="btn"
            disabled={importing}
            onClick={handleImportStarter}
          >
            {importing ? 'Importing...' : 'Import starter questions'}
          </button>
        </div>
      </div>

      {editing && (
        <form
          onSubmit={handleSave}
          style={{
            borderTop: '1px solid var(--rule-main)',
            borderBottom: '1px solid var(--rule-main)',
            padding: '16px 0',
            marginBottom: '20px',
            display: 'grid',
            gap: '12px',
          }}
        >
          <div className="field">
            <label htmlFor="q-edit-text">Question prompt *</label>
            <textarea
              id="q-edit-text"
              rows={2}
              maxLength={400}
              value={form.text}
              onChange={(e) => setForm((p) => ({ ...p, text: e.target.value }))}
              required
            />
          </div>

          <div className="form-grid-3">
            <div className="field">
              <label htmlFor="q-edit-cat">Category</label>
              <select
                id="q-edit-cat"
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="q-edit-diff">Difficulty</label>
              <select
                id="q-edit-diff"
                value={form.difficulty}
                onChange={(e) => setForm((p) => ({ ...p, difficulty: e.target.value }))}
              >
                {DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="q-edit-tags">Tags (comma-separated)</label>
              <input
                id="q-edit-tags"
                type="text"
                value={form.tags}
                onChange={(e) => setForm((p) => ({ ...p, tags: e.target.value }))}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="q-edit-answer">Your own answer</label>
            <textarea
              id="q-edit-answer"
              rows={4}
              maxLength={5000}
              placeholder="Write your own explanation, trade-offs, or STAR outline..."
              value={form.answer}
              onChange={(e) => setForm((p) => ({ ...p, answer: e.target.value }))}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button type="button" className="btn" onClick={() => setEditing(null)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save question'}
            </button>
          </div>
        </form>
      )}

      <section className="filter-bar" aria-label="Filter questions">
        <div className="filter-row">
          <div className="field" style={{ flex: '1 1 200px' }}>
            <label htmlFor="q-filter-search">Search</label>
            <input
              id="q-filter-search"
              type="search"
              maxLength={100}
              placeholder="Search prompts or answers..."
              value={filters.q}
              onChange={(e) => setFilters((p) => ({ ...p, q: e.target.value, page: 1 }))}
            />
          </div>

          <div className="field" style={{ flex: '0 1 150px' }}>
            <label htmlFor="q-filter-cat">Category</label>
            <select
              id="q-filter-cat"
              value={filters.category}
              onChange={(e) => setFilters((p) => ({ ...p, category: e.target.value, page: 1 }))}
            >
              <option value="">All</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="field" style={{ flex: '0 1 130px' }}>
            <label htmlFor="q-filter-diff">Difficulty</label>
            <select
              id="q-filter-diff"
              value={filters.difficulty}
              onChange={(e) => setFilters((p) => ({ ...p, difficulty: e.target.value, page: 1 }))}
            >
              <option value="">All</option>
              {DIFFICULTIES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="filter-chips-row">
          <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <input
                type="checkbox"
                checked={filters.starredOnly}
                onChange={(e) =>
                  setFilters((p) => ({ ...p, starredOnly: e.target.checked, page: 1 }))
                }
              />
              <span>Starred only</span>
            </label>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <input
                type="checkbox"
                checked={filters.dueOnly}
                onChange={(e) =>
                  setFilters((p) => ({ ...p, dueOnly: e.target.checked, page: 1 }))
                }
              />
              <span>Due for review</span>
            </label>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setFilters(DEFAULT_FILTERS)}
          >
            Reset
          </button>
        </div>
      </section>

      {loading && <ListSkeleton />}

      {!loading && error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-sm" onClick={loadQuestions}>
            Retry
          </button>
        </div>
      )}

      {!loading && !error && data.items.length === 0 && (
        <EmptyState
          title="No questions found"
          description="Import the starter bank of 88 original prompts or add your own custom question."
          actionLabel="Import starter questions"
          onAction={handleImportStarter}
        />
      )}

      {!loading && !error && data.items.length > 0 && (
        <>
          <div className="table-wrap">
            <table className="apps-table">
              <thead>
                <tr>
                  <th>Star</th>
                  <th>Prompt</th>
                  <th>Category</th>
                  <th>Difficulty</th>
                  <th>Next review</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((q) => (
                  <tr key={q._id}>
                    <td data-label="Star">
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        aria-label={q.starred ? 'Unstar question' : 'Star question'}
                        aria-pressed={Boolean(q.starred)}
                        onClick={() => toggleStar(q)}
                      >
                        <Star
                          size={15}
                          fill={q.starred ? 'var(--signal)' : 'none'}
                          stroke={q.starred ? 'var(--signal)' : 'currentColor'}
                        />
                      </button>
                    </td>
                    <td data-label="Prompt" className="cell-strong">
                      {q.text}
                    </td>
                    <td data-label="Category">{q.category}</td>
                    <td data-label="Difficulty">{q.difficulty}</td>
                    <td data-label="Next review" className="mono">
                      {q.review?.nextReviewOn || '—'}
                    </td>
                    <td data-label="Actions">
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button type="button" className="btn btn-sm" onClick={() => openEdit(q)}>
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => setDeleteTarget(q)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pagination-bar">
            <span className="mono" style={{ fontSize: '13px', color: 'var(--ink-secondary)' }}>
              Page {data.page} of {Math.max(data.totalPages, 1)} ({data.total} total)
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                className="btn btn-sm"
                disabled={data.page <= 1}
                onClick={() => setFilters((p) => ({ ...p, page: p.page - 1 }))}
              >
                Previous
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={data.page >= data.totalPages}
                onClick={() => setFilters((p) => ({ ...p, page: p.page + 1 }))}
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete question?"
        message="This permanently removes the question and its practice history."
        confirmLabel="Delete"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          const target = deleteTarget;
          setDeleteTarget(null);
          if (target) {
            await prepApi.deleteQuestion(target._id);
            addToast({ message: 'Question deleted' });
            if (bumpAll) bumpAll();
          }
        }}
      />
    </div>
  );
}
