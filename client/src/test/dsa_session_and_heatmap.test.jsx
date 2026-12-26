import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { createInitialSessionState, dsaSessionReducer } from '../lib/dsaSession';
import {
  getIntensityLevel,
  buildHeatmapGrid,
  buildHeatmapSummary,
} from '../lib/heatmap';
import { addDays, diffDays } from '../lib/dateStrings';
import { ApiError } from '../api/client';
import YearHeatmap from '../components/YearHeatmap';
import QuickLog from '../components/QuickLog';
import DsaTodayTab from '../components/DsaTodayTab';
import DsaInsightsTab from '../components/DsaInsightsTab';
import Settings from '../pages/Settings';
import Dashboard from '../pages/Dashboard';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import { ToastProvider } from '../context/ToastContext';

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? 'OK' : 'Error',
    headers: new Headers({ 'content-type': 'application/json' }),
    json: async () => body,
  };
}

const SAMPLE_QUEUE = [
  {
    problem: {
      _id: 'p1',
      title: 'Two Sum',
      platform: 'leetcode',
      difficulty: 'easy',
      topics: ['array', 'hashmap'],
      approach: 'Use a hash map for complements.',
      timeComplexity: 'O(n)',
      spaceComplexity: 'O(n)',
      notes: 'Watch out for duplicate values.',
      url: 'https://leetcode.com/problems/two-sum/',
    },
    daysOverdue: 2,
    intervals: { again: 1, hard: 1, good: 3, easy: 7 },
  },
  {
    problem: {
      _id: 'p2',
      title: 'Coin Change',
      platform: 'leetcode',
      difficulty: 'medium',
      topics: ['dp'],
      approach: 'Bottom-up 1D DP table.',
      timeComplexity: 'O(n*amount)',
      spaceComplexity: 'O(amount)',
    },
    daysOverdue: 0,
    intervals: { again: 1, hard: 2, good: 7, easy: 14 },
  },
];

describe('client dateStrings helpers', () => {
  it('computes addDays and diffDays across leap day and year boundaries', () => {
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2024-02-29', 1)).toBe('2024-03-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(diffDays('2026-03-10', '2026-03-07')).toBe(3);
  });
});

describe('dsaSessionReducer', () => {
  it('loads a fresh queue and resets index, revealed, and results', () => {
    const initial = { queue: [], index: 2, revealed: true, results: [{ id: 'old' }] };
    const next = dsaSessionReducer(initial, { type: 'LOAD_QUEUE', items: SAMPLE_QUEUE });
    expect(next.queue).toHaveLength(2);
    expect(next.index).toBe(0);
    expect(next.revealed).toBe(false);
    expect(next.results).toEqual([]);
  });

  it('toggles notes reveal state', () => {
    const s0 = createInitialSessionState(SAMPLE_QUEUE);
    const s1 = dsaSessionReducer(s0, { type: 'TOGGLE_REVEAL' });
    expect(s1.revealed).toBe(true);
    const s2 = dsaSessionReducer(s1, { type: 'TOGGLE_REVEAL' });
    expect(s2.revealed).toBe(false);
  });

  it('records grade, advances index, hides notes, and stores result', () => {
    const s0 = { ...createInitialSessionState(SAMPLE_QUEUE), revealed: true };
    const s1 = dsaSessionReducer(s0, {
      type: 'RECORD_GRADE',
      grade: 'good',
      intervalDays: 3,
    });
    expect(s1.index).toBe(1);
    expect(s1.revealed).toBe(false);
    expect(s1.results).toEqual([
      { id: 'p1', title: 'Two Sum', grade: 'good', intervalDays: 3 },
    ]);
  });

  it('ignores RECORD_GRADE past the end of the queue', () => {
    const done = { queue: SAMPLE_QUEUE, index: 2, revealed: false, results: [] };
    expect(
      dsaSessionReducer(done, { type: 'RECORD_GRADE', grade: 'easy', intervalDays: 7 })
    ).toBe(done);
  });

  it('returns existing state on unknown action type', () => {
    const s0 = createInitialSessionState(SAMPLE_QUEUE);
    expect(dsaSessionReducer(s0, { type: 'UNKNOWN' })).toBe(s0);
  });
});

describe('heatmap data builder', () => {
  it('maps activity counts to intensity levels 0..4', () => {
    expect(getIntensityLevel(0)).toBe(0);
    expect(getIntensityLevel(-2)).toBe(0);
    expect(getIntensityLevel(1)).toBe(1);
    expect(getIntensityLevel(2)).toBe(2);
    expect(getIntensityLevel(3)).toBe(3);
    expect(getIntensityLevel(4)).toBe(3);
    expect(getIntensityLevel(5)).toBe(4);
    expect(getIntensityLevel(12)).toBe(4);
  });

  it('builds a 53x7 grid starting on Monday and marks today and future cells', () => {
    const onDate = '2026-06-17'; // Wednesday
    const grid = buildHeatmapGrid(
      [
        { date: '2026-06-17', solves: 2, reviews: 1, count: 3 },
        { date: '2026-06-16', solves: 1, reviews: 0, count: 1 },
      ],
      onDate
    );

    expect(grid.weeks).toHaveLength(53);
    for (const week of grid.weeks) {
      expect(week).toHaveLength(7);
    }

    // Last week starts Monday 2026-06-15
    const lastWeek = grid.weeks[52];
    expect(lastWeek[0].date).toBe('2026-06-15');
    expect(lastWeek[2].isToday).toBe(true);
    expect(lastWeek[2].level).toBe(3);
    expect(lastWeek[3].inFuture).toBe(true);
    expect(grid.totalActivities).toBe(4);
    expect(grid.activeDays).toBe(2);
  });

  it('handles empty dailyCounts cleanly', () => {
    const grid = buildHeatmapGrid([], '2026-06-17');
    expect(grid.weeks).toHaveLength(53);
    expect(grid.totalActivities).toBe(0);
    expect(grid.activeDays).toBe(0);
  });

  it('builds screen-reader heatmap summary text', () => {
    const summary = buildHeatmapSummary({ totalActivities: 42, activeDays: 19 }, 5, 11);
    expect(summary).toContain('42 solves and reviews');
    expect(summary).toContain('19 active days');
    expect(summary).toContain('Current streak: 5 days');
    expect(summary).toContain('Longest streak: 11 days');
  });

  it('handles first single day of activity on a Sunday boundary', () => {
    const onDate = '2026-06-21'; // Sunday
    const grid = buildHeatmapGrid(
      [{ date: '2026-06-21', solves: 1, reviews: 0, count: 1 }],
      onDate
    );
    const lastWeek = grid.weeks[52];
    expect(lastWeek[0].date).toBe('2026-06-15');
    expect(lastWeek[6].date).toBe('2026-06-21');
    expect(lastWeek[6].isToday).toBe(true);
    expect(lastWeek[6].level).toBe(1);
    expect(grid.activeDays).toBe(1);
  });
});

describe('YearHeatmap component', () => {
  it('renders accessible SVG, outlines today, and shows tooltip on focus/hover', () => {
    render(
      <YearHeatmap
        dailyCounts={[{ date: '2026-06-17', solves: 2, reviews: 1, count: 3 }]}
        onDate="2026-06-17"
        currentStreak={3}
        longestStreak={7}
      />
    );

    expect(screen.getByRole('img', { name: /365-day DSA activity heatmap/i })).toBeInTheDocument();
    const todayCell = screen.getByLabelText('2026-06-17: 2 solved, 1 reviewed');
    expect(todayCell).toHaveAttribute('stroke', 'var(--signal)');

    fireEvent.focus(todayCell);
    expect(
      screen.getByText('2026-06-17: 2 solved, 1 reviewed')
    ).toBeInTheDocument();

    fireEvent.mouseLeave(todayCell);
    expect(
      screen.getByText(/Hover or focus a day cell to inspect activity/i)
    ).toBeInTheDocument();
  });

  it('does not render future day cells', () => {
    render(<YearHeatmap dailyCounts={[]} onDate="2026-06-17" />);
    expect(screen.queryByLabelText(/^2026-06-18:/)).not.toBeInTheDocument();
  });
});

describe('QuickLog duplicate flow', () => {
  it('shows Open existing and Add anyway on 409 DUPLICATE_PROBLEM', async () => {
    const onOpenExisting = vi.fn();
    const onCreate = vi
      .fn()
      .mockRejectedValueOnce(
        new ApiError(409, 'DUPLICATE_PROBLEM', 'Duplicate', { existingId: 'abc123' })
      )
      .mockResolvedValueOnce({ problem: { _id: 'new1', title: 'Two Sum' } });

    const user = userEvent.setup();
    render(<QuickLog onCreate={onCreate} onOpenExisting={onOpenExisting} />);

    const input = screen.getByLabelText(/Quick log DSA problem/i);
    await user.type(input, 'two sum lc e');
    expect(screen.getByText('Two Sum')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Log' }));

    expect(await screen.findByText(/already exists on leetcode/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Add anyway/i }));
    expect(onCreate).toHaveBeenLastCalledWith(
      expect.objectContaining({ title: 'Two Sum', allowDuplicate: true })
    );
  });

  it('opens existing problem when clicking Open existing', async () => {
    const onOpenExisting = vi.fn();
    const onCreate = vi.fn().mockRejectedValueOnce(
      new ApiError(409, 'DUPLICATE_PROBLEM', 'Duplicate', { existingId: 'existing-42' })
    );

    const user = userEvent.setup();
    render(<QuickLog onCreate={onCreate} onOpenExisting={onOpenExisting} />);

    await user.type(screen.getByLabelText(/Quick log DSA problem/i), 'two sum lc e');
    await user.click(screen.getByRole('button', { name: 'Log' }));

    await user.click(await screen.findByRole('button', { name: /Open existing/i }));
    expect(onOpenExisting).toHaveBeenCalledWith('existing-42');
  });
});

describe('DsaTodayTab component', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  function mockTodayFetches(dueItems = SAMPLE_QUEUE) {
    globalThis.fetch = vi.fn().mockImplementation((url, opts = {}) => {
      if (url.startsWith('/api/auth/me')) {
        return Promise.resolve(
          jsonResponse({
            user: {
              _id: 'u1',
              name: 'Test',
              email: 'test@example.com',
              goals: { weeklyApplications: 5, weeklyProblems: 10 },
            },
          })
        );
      }
      if (url.startsWith('/api/dsa/due')) {
        return Promise.resolve(
          jsonResponse({ on: '2026-12-26', dueCount: dueItems.length, overdueCount: 1, items: dueItems })
        );
      }
      if (url.startsWith('/api/dsa/problems') && (!opts.method || opts.method === 'GET')) {
        return Promise.resolve(jsonResponse({ items: [], total: 0, page: 1, limit: 50, totalPages: 0 }));
      }
      if (url.startsWith('/api/dsa/insights')) {
        return Promise.resolve(
          jsonResponse({ weeklyGoalProgress: { problemsThisWeek: 4, weeklyProblemsGoal: 10 } })
        );
      }
      if (url.includes('/review')) {
        return Promise.resolve(jsonResponse({ intervalDays: 3, problem: dueItems[0].problem }));
      }
      return Promise.resolve(jsonResponse({}));
    });
  }

  it('reveals notes, grades via click and keyboard 1-4, and shows end-of-session summary', async () => {
    mockTodayFetches();
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <AuthProvider>
          <DsaTodayTab refreshSignal={0} onReviewed={vi.fn()} onOpenProblem={vi.fn()} />
        </AuthProvider>
      </ToastProvider>
    );

    expect(await screen.findByText('Two Sum')).toBeInTheDocument();
    expect(screen.getByText(/1 of 2/)).toBeInTheDocument();
    expect(screen.getByText('Good: in 3 days')).toBeInTheDocument();
    expect(screen.getByText(/4 \/ 10 \(40%\)/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Show my notes/i }));
    expect(screen.getByText(/Use a hash map for complements/i)).toBeInTheDocument();
    expect(screen.getByText(/Time: O\(n\)/i)).toBeInTheDocument();

    // Grade first problem with button click
    await user.click(screen.getByRole('button', { name: /Good \(3\)/i }));
    expect(await screen.findByText('Coin Change')).toBeInTheDocument();
    expect(screen.getByText(/2 of 2/)).toBeInTheDocument();

    // Grade second problem with keyboard key '4' (Easy)
    fireEvent.keyDown(window, { key: '4' });
    expect(await screen.findByText('Session complete')).toBeInTheDocument();
    expect(screen.getByText(/Reviewed 2 problems/i)).toBeInTheDocument();
  });

  it('shows empty state when no reviews are due', async () => {
    mockTodayFetches([]);
    render(
      <ToastProvider>
        <AuthProvider>
          <DsaTodayTab refreshSignal={0} onReviewed={vi.fn()} onOpenProblem={vi.fn()} />
        </AuthProvider>
      </ToastProvider>
    );

    expect(await screen.findByText(/No reviews due today/i)).toBeInTheDocument();
  });

  it('ignores 1-4 grading shortcuts when typing inside an input element', async () => {
    mockTodayFetches();
    render(
      <ToastProvider>
        <AuthProvider>
          <input aria-label="Other input" />
          <DsaTodayTab refreshSignal={0} onReviewed={vi.fn()} onOpenProblem={vi.fn()} />
        </AuthProvider>
      </ToastProvider>
    );

    expect(await screen.findByText('Two Sum')).toBeInTheDocument();
    const otherInput = screen.getByLabelText('Other input');
    fireEvent.keyDown(otherInput, { key: '3' });
    expect(screen.getByText('Two Sum')).toBeInTheDocument();
    expect(screen.queryByText('Session complete')).not.toBeInTheDocument();
  });
});

describe('DsaInsightsTab component', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('shows empty state when totalProblems is 0', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      jsonResponse({ totalProblems: 0, on: '2026-12-26', dailyCounts: [] })
    );

    render(<DsaInsightsTab refreshSignal={0} />);
    expect(await screen.findByText(/No DSA insights yet/i)).toBeInTheDocument();
  });

  it('renders streak numerals and Needs work label for weak topics', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      jsonResponse({
        on: '2026-12-26',
        totalProblems: 4,
        currentStreak: 3,
        longestStreak: 9,
        byDifficulty: { easy: 1, medium: 2, hard: 1 },
        byOutcome: { solved: 3, 'solved-with-help': 1, attempted: 0 },
        avgTimeByDifficulty: { easy: 10, medium: 25, hard: 45 },
        dailyCounts: [{ date: '2026-12-26', solves: 2, reviews: 1, count: 3 }],
        solvedPerWeek: Array.from({ length: 8 }, (_, i) => ({
          weekStart: `2026-11-0${i + 1}`,
          count: i,
        })),
        topicTable: [
          { topic: 'dp', problems: 3, lapses: 2, lapseRate: 0.67, avgTimeMin: 35 },
          { topic: 'array', problems: 1, lapses: 0, lapseRate: 0, avgTimeMin: 12 },
        ],
        weakTopics: [{ topic: 'dp', problems: 3, lapses: 2, lapseRate: 0.67, avgTimeMin: 35 }],
        weeklyGoalProgress: {
          problemsThisWeek: 4,
          weeklyProblemsGoal: 8,
          applicationsThisWeek: 2,
          weeklyApplicationsGoal: 5,
        },
      })
    );

    render(<DsaInsightsTab refreshSignal={0} />);
    expect(await screen.findByText('Needs work')).toBeInTheDocument();
    expect(screen.getByText('On track')).toBeInTheDocument();
    expect(screen.getByText('9')).toBeInTheDocument();
  });
});

describe('Settings goals and Dashboard reviews due', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('validates weekly goals range and submits PATCH /api/me/goals', async () => {
    globalThis.fetch = vi.fn().mockImplementation((url, opts = {}) => {
      if (url === '/api/auth/me') {
        return Promise.resolve(
          jsonResponse({
            user: {
              _id: 'u1',
              name: 'Goal User',
              email: 'goal@example.com',
              goals: { weeklyApplications: 3, weeklyProblems: 6 },
            },
          })
        );
      }
      if (url === '/api/me/goals' && opts.method === 'PATCH') {
        const parsed = JSON.parse(opts.body);
        return Promise.resolve(
          jsonResponse({
            user: {
              _id: 'u1',
              name: 'Goal User',
              email: 'goal@example.com',
              goals: parsed,
            },
          })
        );
      }
      return Promise.resolve(jsonResponse({}));
    });

    const user = userEvent.setup();
    render(
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <Settings />
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    );

    const appsInput = await screen.findByLabelText(/Weekly applications/i);
    const probsInput = screen.getByLabelText(/Weekly DSA problems/i);
    await waitFor(() => expect(appsInput).toHaveValue(3));

    await user.clear(appsInput);
    await user.type(appsInput, '150');
    await user.click(screen.getByRole('button', { name: /Save goals/i }));
    expect(
      screen.getByText(/between 0 and 100/i)
    ).toBeInTheDocument();

    await user.clear(appsInput);
    await user.type(appsInput, '8');
    await user.clear(probsInput);
    await user.type(probsInput, '12');
    await user.click(screen.getByRole('button', { name: /Save goals/i }));

    await waitFor(() =>
      expect(globalThis.fetch).toHaveBeenCalledWith(
        '/api/me/goals',
        expect.objectContaining({
          method: 'PATCH',
          body: JSON.stringify({ weeklyApplications: 8, weeklyProblems: 12 }),
        })
      )
    );
  });

  it('Dashboard Today panel shows N reviews due linking to /dsa', async () => {
    globalThis.fetch = vi.fn().mockImplementation((url) => {
      if (url.startsWith('/api/applications/stats')) {
        return Promise.resolve(
          jsonResponse({
            total: 2,
            byStatus: { wishlist: 1, applied: 1, oa: 0, interview: 0, offer: 0, rejected: 0, withdrawn: 0 },
            avgDaysFromAppliedToNextStage: null,
          })
        );
      }
      if (url.startsWith('/api/applications/upcoming')) {
        return Promise.resolve(jsonResponse({ items: [] }));
      }
      if (url.startsWith('/api/dsa/due')) {
        return Promise.resolve(jsonResponse({ dueCount: 5, overdueCount: 2, items: [] }));
      }
      return Promise.resolve(jsonResponse({}));
    });

    render(
      <MemoryRouter>
        <Dashboard onOpenCard={vi.fn()} onOpenAddModal={vi.fn()} refreshSignal={0} />
      </MemoryRouter>
    );

    const link = await screen.findByRole('link', { name: /5 reviews due/i });
    expect(link).toHaveAttribute('href', '/dsa');
    expect(screen.getByText('2 overdue')).toBeInTheDocument();
  });
});
