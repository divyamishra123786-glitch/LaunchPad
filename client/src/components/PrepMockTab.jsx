import { useCallback, useEffect, useState } from 'react';
import * as prepApi from '../api/prep';
import { useToast } from '../context/ToastContext';
import { formatDateShort } from '../lib/dates';
import { ListSkeleton } from './Skeletons';

const TECH_CATS = new Set(['dsa', 'oop', 'dbms', 'os', 'networks', 'system-design', 'web']);
const BEH_CATS = new Set(['behavioral', 'hr']);
const PROJ_CATS = new Set(['project', 'other']);

function pickRandom(list, count) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

export function drawMockQuestions(allQuestions) {
  const beh = pickRandom(
    allQuestions.filter((q) => BEH_CATS.has(q.category)),
    1
  );
  const tech = pickRandom(
    allQuestions.filter((q) => TECH_CATS.has(q.category)),
    2
  );
  const proj = pickRandom(
    allQuestions.filter((q) => PROJ_CATS.has(q.category)),
    1
  );

  const drawn = [...beh, ...tech, ...proj];
  return drawn.map((q) => ({
    questionId: q._id || null,
    text: q.text,
    category: q.category,
    selfGrade: 3,
    notes: '',
  }));
}

export function formatCountdown(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export default function PrepMockTab() {
  const { addToast } = useToast();
  const [questions, setQuestions] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  const [durationMin, setDurationMin] = useState(15);
  const [stage, setStage] = useState('setup'); // 'setup' | 'running' | 'summary'
  const [items, setItems] = useState([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(900);
  const [startedAt, setStartedAt] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [qRes, mockRes] = await Promise.all([
        prepApi.listQuestions('limit=100'),
        prepApi.listMockRounds(),
      ]);
      setQuestions(qRes?.items || []);
      setHistory(mockRes?.items || []);
    } catch (err) {
      addToast({ type: 'error', message: err?.message || 'Failed to load mock prep data.' });
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (stage !== 'running') return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [stage]);

  function startMock() {
    const drawn = drawMockQuestions(questions);
    if (drawn.length === 0) {
      addToast({
        type: 'error',
        message: 'Import starter questions or add questions in the Questions tab first.',
      });
      return;
    }
    setItems(drawn);
    setActiveIdx(0);
    setSecondsLeft(durationMin * 60);
    setStartedAt(new Date().toISOString());
    setStage('running');
  }

  function updateItem(idx, patch) {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  }

  async function handleSaveRound() {
    setSaving(true);
    try {
      const elapsed = Math.max(60, durationMin * 60 - secondsLeft);
      await prepApi.createMockRound({
        startedAt,
        durationSec: elapsed,
        items: items.map((it) => ({
          questionId: it.questionId,
          text: it.text,
          category: it.category,
          selfGrade: it.selfGrade,
          notes: it.notes.trim(),
        })),
      });
      addToast({ message: 'Mock round saved' });
      setStage('setup');
      loadData();
    } catch (err) {
      addToast({ type: 'error', message: err?.message || 'Failed to save mock round.' });
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <ListSkeleton />;

  return (
    <div>
      {stage === 'setup' && (
        <section className="session-card" aria-label="Mock round setup">
          <h2 style={{ margin: '0 0 8px', fontSize: '20px' }}>Start a mock round</h2>
          <p style={{ margin: '0 0 16px', color: 'var(--ink-secondary)' }}>
            Draws 1 behavioral, 2 technical, and 1 project question at random from your bank.
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'flex-end' }}>
            <div className="field" style={{ width: '160px' }}>
              <label htmlFor="mock-duration">Duration (minutes)</label>
              <select
                id="mock-duration"
                value={durationMin}
                onChange={(e) => setDurationMin(Number(e.target.value))}
              >
                <option value={10}>10 minutes</option>
                <option value={15}>15 minutes</option>
                <option value={20}>20 minutes</option>
                <option value={30}>30 minutes</option>
              </select>
            </div>
            <button type="button" className="btn btn-primary" onClick={startMock}>
              Start mock round
            </button>
          </div>
        </section>
      )}

      {stage === 'running' && items[activeIdx] && (
        <section className="session-card" aria-label="Active mock round">
          <div className="session-header">
            <span className="mono" style={{ fontSize: '13px', color: 'var(--ink-secondary)' }}>
              Question {activeIdx + 1} of {items.length} · {items[activeIdx].category}
            </span>
            <span
              className="mono"
              aria-label="Time remaining"
              style={{
                fontSize: '18px',
                fontWeight: 600,
                color: secondsLeft <= 60 ? 'var(--signal-text)' : 'var(--ink)',
              }}
            >
              {formatCountdown(secondsLeft)}
            </span>
          </div>

          <h2 className="session-title">{items[activeIdx].text}</h2>

          <div className="field" style={{ marginTop: '14px' }}>
            <label htmlFor="mock-item-notes">Notes</label>
            <textarea
              id="mock-item-notes"
              rows={4}
              maxLength={2000}
              placeholder="Key points you covered or missed..."
              value={items[activeIdx].notes}
              onChange={(e) => updateItem(activeIdx, { notes: e.target.value })}
            />
          </div>

          <div style={{ marginTop: '14px' }}>
            <div style={{ fontSize: '13px', fontWeight: 600, marginBottom: '6px' }}>
              Self-grade (1 = needs work, 4 = strong)
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              {[1, 2, 3, 4].map((g) => (
                <button
                  key={g}
                  type="button"
                  className={`chip-btn ${items[activeIdx].selfGrade === g ? 'is-active' : ''}`}
                  aria-pressed={items[activeIdx].selfGrade === g}
                  onClick={() => updateItem(activeIdx, { selfGrade: g })}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              marginTop: '18px',
              gap: '10px',
            }}
          >
            <button
              type="button"
              className="btn"
              disabled={activeIdx === 0}
              onClick={() => setActiveIdx((i) => i - 1)}
            >
              Previous
            </button>
            {activeIdx < items.length - 1 ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setActiveIdx((i) => i + 1)}
              >
                Next question
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setStage('summary')}
              >
                Finish round
              </button>
            )}
          </div>
        </section>
      )}

      {stage === 'summary' && (
        <section className="session-card" aria-label="Mock round summary">
          <h2 style={{ margin: '0 0 10px', fontSize: '20px' }}>Mock round summary</h2>
          <ul style={{ margin: '0 0 16px', paddingLeft: '18px', display: 'grid', gap: '8px' }}>
            {items.map((it, idx) => (
              <li key={idx}>
                <strong>[{it.category}]</strong> {it.text} — <strong>Grade {it.selfGrade}/4</strong>
                {it.notes ? ` (${it.notes})` : ''}
              </li>
            ))}
          </ul>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={saving}
              onClick={handleSaveRound}
            >
              {saving ? 'Saving...' : 'Save mock round'}
            </button>
            <button type="button" className="btn" onClick={() => setStage('setup')}>
              Discard
            </button>
          </div>
        </section>
      )}

      <section aria-labelledby="mock-history-heading">
        <h3 id="mock-history-heading" style={{ fontSize: '16px', margin: '0 0 10px' }}>
          Saved mock rounds ({history.length})
        </h3>
        {history.length === 0 ? (
          <p style={{ color: 'var(--ink-secondary)', margin: 0 }}>
            No mock rounds saved yet.
          </p>
        ) : (
          <ul className="contacts-list">
            {history.map((m) => {
              const avg =
                m.items.length > 0
                  ? (m.items.reduce((s, it) => s + it.selfGrade, 0) / m.items.length).toFixed(1)
                  : '—';
              return (
                <li key={m._id} className="contact-row">
                  <div>
                    <div className="contact-name">
                      {formatDateShort(m.startedAt)} · {m.items.length} questions · avg {avg}/4
                    </div>
                    <div className="contact-meta mono">
                      Duration: {Math.round(m.durationSec / 60)}m
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={async () => {
                      await prepApi.deleteMockRound(m._id);
                      addToast({ message: 'Mock round deleted' });
                      loadData();
                    }}
                  >
                    Delete
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
