import { useCallback, useEffect, useState } from 'react';
import * as prepApi from '../api/prep';
import { useToast } from '../context/ToastContext';
import ConfirmDialog from './ConfirmDialog';
import EmptyState from './EmptyState';
import { ListSkeleton } from './Skeletons';

const COMPETENCIES = [
  'leadership',
  'teamwork',
  'conflict',
  'failure',
  'initiative',
  'deadline',
  'learning',
  'ownership',
  'communication',
];

function toFormState(story) {
  return {
    title: story.title || '',
    project: story.project || '',
    situation: story.situation || '',
    task: story.task || '',
    action: story.action || '',
    result: story.result || '',
    competencies: Array.isArray(story.competencies) ? story.competencies : [],
    linkedQuestionIds: Array.isArray(story.linkedQuestionIds) ? story.linkedQuestionIds : [],
  };
}

export default function PrepStoriesTab() {
  const { addToast } = useToast();
  const [stories, setStories] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [creatingNew, setCreatingNew] = useState(false);
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [storiesRes, qRes] = await Promise.all([
        prepApi.listStories(),
        prepApi.listQuestions('limit=100'),
      ]);
      const items = storiesRes?.items || [];
      setStories(items);
      setQuestions(qRes?.items || []);
      if (items.length > 0 && !selectedId && !creatingNew) {
        setSelectedId(items[0]._id);
        setForm(toFormState(items[0]));
      }
    } catch (err) {
      addToast({ type: 'error', message: err?.message || 'Failed to load stories.' });
    } finally {
      setLoading(false);
    }
  }, [selectedId, creatingNew, addToast]);

  useEffect(() => {
    loadData();
  }, []);

  function startNew() {
    setCreatingNew(true);
    setSelectedId(null);
    setForm({
      title: '',
      project: '',
      situation: '',
      task: '',
      action: '',
      result: '',
      competencies: [],
      linkedQuestionIds: [],
    });
  }

  function selectStory(s) {
    setCreatingNew(false);
    setSelectedId(s._id);
    setForm(toFormState(s));
  }

  function toggleCompetency(comp) {
    setForm((p) => {
      const exists = p.competencies.includes(comp);
      return {
        ...p,
        competencies: exists
          ? p.competencies.filter((c) => c !== comp)
          : [...p.competencies, comp],
      };
    });
  }

  function toggleLinkedQuestion(qId) {
    setForm((p) => {
      const exists = p.linkedQuestionIds.includes(qId);
      if (!exists && p.linkedQuestionIds.length >= 10) {
        addToast({ type: 'error', message: 'At most 10 linked questions per story.' });
        return p;
      }
      return {
        ...p,
        linkedQuestionIds: exists
          ? p.linkedQuestionIds.filter((id) => id !== qId)
          : [...p.linkedQuestionIds, qId],
      };
    });
  }

  async function handleSave(e) {
    e.preventDefault();
    if (!form || !form.title.trim()) {
      addToast({ type: 'error', message: 'Story title is required.' });
      return;
    }

    const payload = {
      title: form.title.trim(),
      project: form.project.trim(),
      situation: form.situation.trim(),
      task: form.task.trim(),
      action: form.action.trim(),
      result: form.result.trim(),
      competencies: form.competencies,
      linkedQuestionIds: form.linkedQuestionIds,
    };

    setSaving(true);
    try {
      if (creatingNew) {
        const res = await prepApi.createStory(payload);
        if (res?.story) {
          addToast({ message: `Created story "${res.story.title}"` });
          setCreatingNew(false);
          setSelectedId(res.story._id);
          await loadData();
          setForm(toFormState(res.story));
        }
      } else if (selectedId) {
        const res = await prepApi.updateStory(selectedId, payload);
        if (res?.story) {
          addToast({ message: `Saved "${res.story.title}"` });
          await loadData();
          setForm(toFormState(res.story));
        }
      }
    } catch (err) {
      addToast({ type: 'error', message: err?.message || 'Failed to save story.' });
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <ListSkeleton />;

  if (stories.length === 0 && !creatingNew) {
    return (
      <EmptyState
        title="No STAR stories yet"
        description="Write structured Situation-Task-Action-Result stories so behavioral and project questions are effortless to answer."
        actionLabel="New STAR story"
        onAction={startNew}
      />
    );
  }

  const hasContext = (form?.situation.trim().length || 0) >= 20;
  const hasTask = (form?.task.trim().length || 0) >= 15;
  const hasAction = (form?.action.trim().length || 0) >= 30;
  const hasNumberResult = /\d/.test(form?.result || '');

  return (
    <div className="resumes-layout">
      <aside className="resumes-sidebar" aria-label="STAR stories">
        <button
          type="button"
          className="btn btn-primary btn-full"
          disabled={stories.length >= 50}
          onClick={startNew}
        >
          New story ({stories.length} / 50)
        </button>

        <ul className="resume-version-list">
          {stories.map((s) => (
            <li
              key={s._id}
              className={`resume-version-item ${selectedId === s._id && !creatingNew ? 'is-selected' : ''}`}
              tabIndex={0}
              onClick={() => selectStory(s)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  selectStory(s);
                }
              }}
            >
              <div>
                <div style={{ fontWeight: 700 }}>{s.title}</div>
                <div style={{ fontSize: '12px', color: 'var(--ink-secondary)' }}>
                  {s.project || 'General'}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </aside>

      {form && (
        <form className="resume-editor" onSubmit={handleSave} noValidate>
          <div className="form-grid-2">
            <div className="field">
              <label htmlFor="story-title">Story title *</label>
              <input
                id="story-title"
                type="text"
                maxLength={80}
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="story-project">Project / Context</label>
              <input
                id="story-project"
                type="text"
                maxLength={80}
                value={form.project}
                onChange={(e) => setForm((p) => ({ ...p, project: e.target.value }))}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="story-s">Situation</label>
            <textarea
              id="story-s"
              rows={2}
              maxLength={1500}
              value={form.situation}
              onChange={(e) => setForm((p) => ({ ...p, situation: e.target.value }))}
            />
          </div>

          <div className="field">
            <label htmlFor="story-t">Task</label>
            <textarea
              id="story-t"
              rows={2}
              maxLength={1500}
              value={form.task}
              onChange={(e) => setForm((p) => ({ ...p, task: e.target.value }))}
            />
          </div>

          <div className="field">
            <label htmlFor="story-a">Action (focus on what you personally did)</label>
            <textarea
              id="story-a"
              rows={3}
              maxLength={1500}
              value={form.action}
              onChange={(e) => setForm((p) => ({ ...p, action: e.target.value }))}
            />
          </div>

          <div className="field">
            <label htmlFor="story-r">Result</label>
            <textarea
              id="story-r"
              rows={2}
              maxLength={1500}
              value={form.result}
              onChange={(e) => setForm((p) => ({ ...p, result: e.target.value }))}
            />
          </div>

          <div
            style={{
              padding: '12px',
              border: '1px solid var(--rule-inner)',
              borderRadius: 'var(--radius)',
              background: 'var(--hover-fill)',
            }}
          >
            <strong style={{ fontSize: '13px' }}>Live STAR checklist</strong>
            <ul className="password-rules" style={{ marginTop: '6px' }}>
              <li data-met={hasContext}>Situation sets clear context</li>
              <li data-met={hasTask}>Task states your responsibility</li>
              <li data-met={hasAction}>Action details concrete steps you took</li>
              <li data-met={hasNumberResult}>Does the Result include a number or metric?</li>
            </ul>
          </div>

          <div>
            <div style={{ fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
              Competencies
            </div>
            <div className="status-chips">
              {COMPETENCIES.map((c) => {
                const active = form.competencies.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    className={`chip-btn ${active ? 'is-active' : ''}`}
                    aria-pressed={active}
                    onClick={() => toggleCompetency(c)}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
          </div>

          {questions.length > 0 && (
            <div className="field">
              <label htmlFor="story-link-q">Answer this question with story ({form.linkedQuestionIds.length} / 10)</label>
              <select
                id="story-link-q"
                value=""
                onChange={(e) => {
                  if (e.target.value) toggleLinkedQuestion(e.target.value);
                }}
              >
                <option value="">Link a question from your bank...</option>
                {questions.map((q) => (
                  <option key={q._id} value={q._id}>
                    [{q.category}] {q.text.slice(0, 80)}
                  </option>
                ))}
              </select>
              {form.linkedQuestionIds.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '6px' }}>
                  {form.linkedQuestionIds.map((qId) => {
                    const qObj = questions.find((q) => q._id === qId);
                    return (
                      <button
                        key={qId}
                        type="button"
                        className="btn btn-sm"
                        onClick={() => toggleLinkedQuestion(qId)}
                      >
                        {qObj ? qObj.text.slice(0, 36) : qId} ×
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px' }}>
            {!creatingNew && selectedId ? (
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={() => setConfirmDeleteOpen(true)}
              >
                Delete story
              </button>
            ) : (
              <span />
            )}
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : creatingNew ? 'Create story' : 'Save story'}
            </button>
          </div>
        </form>
      )}

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete story?"
        message="This permanently deletes this STAR story."
        confirmLabel="Delete"
        danger
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={async () => {
          setConfirmDeleteOpen(false);
          if (selectedId) {
            await prepApi.deleteStory(selectedId);
            addToast({ message: 'Story deleted' });
            setSelectedId(null);
            setForm(null);
            loadData();
          }
        }}
      />
    </div>
  );
}
