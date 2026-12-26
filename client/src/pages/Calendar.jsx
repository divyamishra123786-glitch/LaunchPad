import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import * as calendarApi from '../api/calendar';
import { addDays, localTodayDateString } from '../lib/dateStrings';
import { generateIcs } from '../lib/ics';
import { ListSkeleton } from '../components/Skeletons';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function getMonthBounds(year, monthIndex) {
  const firstDay = `${year}-${String(monthIndex + 1).padStart(2, '0')}-01`;
  const lastDate = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const lastDay = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(lastDate).padStart(2, '0')}`;

  // Pad to Monday..Sunday grid (max 42 days <= 62 day API limit)
  const firstDow = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay(); // 0=Sun
  const startOffset = firstDow === 0 ? -6 : 1 - firstDow;
  const gridStart = addDays(firstDay, startOffset);
  const gridEnd = addDays(gridStart, 41);

  return { firstDay, lastDay, gridStart, gridEnd };
}

export default function Calendar({ onOpenApplicationId, exportSlot }) {
  const today = localTodayDateString();
  const [cursorYear, setCursorYear] = useState(() => Number(today.slice(0, 4)));
  const [cursorMonth, setCursorMonth] = useState(() => Number(today.slice(5, 7)) - 1);
  const [selectedDate, setSelectedDate] = useState(today);
  const [data, setData] = useState({ items: [], reviewCountsByDate: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const dayRefs = useRef(new Map());

  const { gridStart, gridEnd } = useMemo(
    () => getMonthBounds(cursorYear, cursorMonth),
    [cursorYear, cursorMonth]
  );

  const loadCalendar = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await calendarApi.getCalendarRange(gridStart, gridEnd);
      setData(res || { items: [], reviewCountsByDate: {} });
    } catch (err) {
      setError(err?.message || 'Failed to load calendar.');
    } finally {
      setLoading(false);
    }
  }, [gridStart, gridEnd]);

  useEffect(() => {
    loadCalendar();
  }, [loadCalendar]);

  const cells = useMemo(() => {
    const arr = [];
    for (let i = 0; i < 42; i += 1) {
      const date = addDays(gridStart, i);
      const monthNum = Number(date.slice(5, 7)) - 1;
      arr.push({ date, inMonth: monthNum === cursorMonth });
    }
    return arr;
  }, [gridStart, cursorMonth]);

  const itemsByDate = useMemo(() => {
    const map = new Map();
    for (const item of data.items || []) {
      if (!map.has(item.date)) map.set(item.date, []);
      map.get(item.date).push(item);
    }
    return map;
  }, [data.items]);

  function prevMonth() {
    if (cursorMonth === 0) {
      setCursorYear((y) => y - 1);
      setCursorMonth(11);
    } else {
      setCursorMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (cursorMonth === 11) {
      setCursorYear((y) => y + 1);
      setCursorMonth(0);
    } else {
      setCursorMonth((m) => m + 1);
    }
  }

  function handleDayKeyDown(e, dateStr) {
    let delta = 0;
    if (e.key === 'ArrowLeft') delta = -1;
    else if (e.key === 'ArrowRight') delta = 1;
    else if (e.key === 'ArrowUp') delta = -7;
    else if (e.key === 'ArrowDown') delta = 7;
    if (!delta) return;

    e.preventDefault();
    const nextDate = addDays(dateStr, delta);
    setSelectedDate(nextDate);
    const el = dayRefs.current.get(nextDate);
    if (el) el.focus();
  }

  const monthLabel = new Date(Date.UTC(cursorYear, cursorMonth, 1)).toLocaleString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const selectedItems = itemsByDate.get(selectedDate) || [];
  const selectedReviews = data.reviewCountsByDate?.[selectedDate] || { dsa: 0, questions: 0 };

  function handleExportIcs() {
    const icsText = generateIcs(data.items || []);
    const blob = new Blob([icsText], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `launchpad-${gridStart}-to-${gridEnd}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="page-container">
      <header className="page-header">
        <h1 className="page-title">Calendar</h1>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={handleExportIcs}
            disabled={loading}
          >
            Export .ics
          </button>
          {exportSlot && exportSlot(data.items || [])}
        </div>
      </header>

      <div className="calendar-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <button
            type="button"
            className="btn btn-sm"
            aria-label="Previous month"
            onClick={prevMonth}
          >
            <ChevronLeft size={16} />
          </button>
          <h2 style={{ margin: 0, fontSize: '18px', minWidth: '160px', textAlign: 'center' }}>
            {monthLabel}
          </h2>
          <button
            type="button"
            className="btn btn-sm"
            aria-label="Next month"
            onClick={nextMonth}
          >
            <ChevronRight size={16} />
          </button>
        </div>

        <button
          type="button"
          className="btn btn-sm"
          onClick={() => {
            setCursorYear(Number(today.slice(0, 4)));
            setCursorMonth(Number(today.slice(5, 7)) - 1);
            setSelectedDate(today);
          }}
        >
          Today
        </button>
      </div>

      {loading && <ListSkeleton />}

      {!loading && error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-sm" onClick={loadCalendar}>
            Retry
          </button>
        </div>
      )}

      {!loading && !error && (
        <div className="calendar-layout">
          <div className="calendar-grid" role="grid" aria-label={monthLabel}>
            {WEEKDAYS.map((wd) => (
              <div key={wd} className="calendar-weekday" role="columnheader">
                {wd}
              </div>
            ))}

            {cells.map((cell) => {
              const dayItems = itemsByDate.get(cell.date) || [];
              const rev = data.reviewCountsByDate?.[cell.date];
              const revTotal = (rev?.dsa || 0) + (rev?.questions || 0);
              const isToday = cell.date === today;
              const isSelected = cell.date === selectedDate;

              return (
                <button
                  key={cell.date}
                  ref={(el) => {
                    if (el) dayRefs.current.set(cell.date, el);
                    else dayRefs.current.delete(cell.date);
                  }}
                  type="button"
                  role="gridcell"
                  aria-selected={isSelected}
                  aria-label={`${cell.date}, ${dayItems.length} events, ${revTotal} reviews due`}
                  className={`calendar-day ${!cell.inMonth ? 'is-outside' : ''} ${
                    isToday ? 'is-today' : ''
                  } ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => setSelectedDate(cell.date)}
                  onKeyDown={(e) => handleDayKeyDown(e, cell.date)}
                >
                  <span className="calendar-day-num">{Number(cell.date.slice(8, 10))}</span>
                  <div className="calendar-badges">
                    {dayItems.length > 0 && <span>{dayItems.length} event{dayItems.length > 1 ? 's' : ''}</span>}
                    {revTotal > 0 && (
                      <span style={{ color: 'var(--ink-secondary)' }}>{revTotal} due</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <aside className="calendar-agenda" aria-label={`Agenda for ${selectedDate}`}>
            <h3 className="mono" style={{ margin: '0 0 12px', fontSize: '15px' }}>
              Agenda · {selectedDate}
            </h3>

            {(selectedReviews.dsa > 0 || selectedReviews.questions > 0) && (
              <p className="mono" style={{ fontSize: '12px', color: 'var(--ink-secondary)' }}>
                Reviews due: {selectedReviews.dsa} DSA, {selectedReviews.questions} Prep
              </p>
            )}

            {selectedItems.length === 0 ? (
              <p style={{ color: 'var(--ink-secondary)', fontSize: '14px' }}>
                No deadlines, follow-ups, or interview rounds on this day.
              </p>
            ) : (
              <ul className="today-list">
                {selectedItems.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className="today-row"
                      onClick={() =>
                        onOpenApplicationId && onOpenApplicationId(item.applicationId)
                      }
                    >
                      <span className="today-row-main">
                        <span className="today-company">{item.title}</span>
                        <span className="today-role">
                          {item.allDay
                            ? item.type
                            : `${new Date(item.scheduledAt).toUTCString().slice(17, 22)} UTC · ${item.mode}`}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
