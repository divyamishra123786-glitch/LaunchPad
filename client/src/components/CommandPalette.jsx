import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import * as appsApi from '../api/applications';
import * as dsaApi from '../api/dsa';
import { BASE_COMMANDS, filterCommands } from '../lib/commandPalette';

export default function CommandPalette({
  onOpenAddModal,
  onFocusQuickAdd,
  onFocusQuickLog,
  onOpenApplicationId,
}) {
  const navigate = useNavigate();
  const { toggleTheme } = useTheme();
  const dialogRef = useRef(null);
  const inputRef = useRef(null);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [remoteItems, setRemoteItems] = useState([]);
  const [searching, setSearching] = useState(false);

  // Global Ctrl+K / Cmd+K listener
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Sync <dialog> open/close and focus input
  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) {
      setQuery('');
      setActiveIndex(0);
      setRemoteItems([]);
      el.showModal();
      setTimeout(() => inputRef.current?.focus(), 0);
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  // Debounced server search across applications & DSA problems
  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setRemoteItems([]);
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const [appsRes, probsRes] = await Promise.all([
          appsApi.listApplications({ q: trimmed, limit: 5, page: 1 }),
          dsaApi.listProblems({ q: trimmed, limit: 5, page: 1 }),
        ]);
        if (cancelled) return;

        const appCmds = (appsRes.items || []).map((a) => ({
          id: `app-${a._id || a.id}`,
          group: 'Applications',
          label: `${a.company} — ${a.role}`,
          meta: a.status,
          action: 'openApp',
          target: a._id || a.id,
        }));

        const probCmds = (probsRes.items || []).map((p) => ({
          id: `prob-${p._id || p.id}`,
          group: 'DSA Problems',
          label: p.title,
          meta: `${p.platform} · ${p.difficulty}`,
          action: 'navigate',
          target: '/dsa',
        }));

        setRemoteItems([...appCmds, ...probCmds]);
      } catch {
        if (!cancelled) setRemoteItems([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [open, query]);

  const items = useMemo(() => {
    const base = filterCommands(query, BASE_COMMANDS);
    return [...base, ...remoteItems];
  }, [query, remoteItems]);

  useEffect(() => {
    setActiveIndex(0);
  }, [items.length]);

  const runItem = (item) => {
    if (!item) return;
    setOpen(false);
    switch (item.action) {
      case 'navigate':
        navigate(item.target);
        break;
      case 'quickAddApp':
        onFocusQuickAdd?.();
        break;
      case 'openAddModal':
        onOpenAddModal?.();
        break;
      case 'quickLogDsa':
        onFocusQuickLog?.();
        break;
      case 'toggleTheme':
        toggleTheme();
        break;
      case 'openApp':
        onOpenApplicationId?.(item.target);
        break;
      default:
        break;
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev - 1 + items.length) % items.length : 0));
    } else if (e.key === 'Enter' && items[activeIndex]) {
      e.preventDefault();
      runItem(items[activeIndex]);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog"
      aria-label="Command palette"
      onCancel={(e) => {
        e.preventDefault();
        setOpen(false);
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) setOpen(false);
      }}
      style={{ maxWidth: '560px', width: '92vw', padding: 0 }}
    >
      <div onKeyDown={handleKeyDown}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px 16px', borderBottom: '1px solid var(--rule-strong)' }}>
          <Search size={16} aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command or search applications & DSA..."
            aria-label="Command palette search"
            style={{
              flex: 1,
              border: 'none',
              background: 'transparent',
              color: 'inherit',
              fontSize: '1rem',
              outline: 'none',
            }}
          />
          <kbd className="mono" style={{ fontSize: '0.75rem', opacity: 0.7 }}>ESC</kbd>
        </div>

        <div
          role="listbox"
          aria-label="Command results"
          style={{ maxHeight: '340px', overflowY: 'auto', padding: '8px' }}
        >
          {searching && (
            <div className="muted" style={{ padding: '8px 12px', fontSize: '0.85rem' }}>
              Searching...
            </div>
          )}
          {items.length === 0 ? (
            <div className="muted" style={{ padding: '16px 12px' }}>
              No matching commands or records.
            </div>
          ) : (
            items.map((item, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => runItem(item)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '12px',
                    padding: '9px 12px',
                    textAlign: 'left',
                    border: 'none',
                    background: active ? 'var(--hover-bg)' : 'transparent',
                    color: 'inherit',
                    cursor: 'pointer',
                    borderLeft: active ? '2px solid var(--signal)' : '2px solid transparent',
                  }}
                >
                  <span>
                    <span className="muted mono" style={{ fontSize: '0.75rem', marginRight: '8px' }}>
                      {item.group}
                    </span>
                    <span>{item.label}</span>
                  </span>
                  {item.meta && (
                    <span className="muted mono" style={{ fontSize: '0.75rem' }}>
                      {item.meta}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </dialog>
  );
}
