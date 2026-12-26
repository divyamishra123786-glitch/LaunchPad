import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ResumeMatchTab from '../components/ResumeMatchTab';
import PrepPracticeTab from '../components/PrepPracticeTab';
import PrepMockTab, { drawMockQuestions, formatCountdown } from '../components/PrepMockTab';
import PrepStoriesTab from '../components/PrepStoriesTab';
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

describe('ResumeMatchTab', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('runs browser-only ATS match and saves report to selected application', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      jsonResponse({ application: { _id: 'app1', company: 'Stripe', role: 'SWE' } }, 201)
    );

    const onUpdated = vi.fn();
    const user = userEvent.setup();
    const resumeContent = [
      'Education',
      'B.S. CS | alex@example.com | https://github.com/alex',
      'Skills',
      'JavaScript, Node.js, PostgreSQL, Git',
      'Experience',
      '- Built REST APIs serving 1,200 daily users with 99.9% uptime.',
      '- Reduced query latency by 40% using PostgreSQL indexes.',
    ].join('\n');

    const jdContent =
      'Requirements: Must have strong JavaScript, Node.js, PostgreSQL, Docker, and Kubernetes skills. ' +
      'You will build backend services, write automated tests, review code, monitor production reliability, and collaborate closely across engineering teams on APIs.';

    render(
      <ToastProvider>
        <ResumeMatchTab
          resumes={[{ _id: 'res1', name: 'Backend v1', content: resumeContent }]}
          applications={[{ _id: 'app1', company: 'Stripe', role: 'SWE', jobDescription: jdContent }]}
          onApplicationUpdated={onUpdated}
        />
      </ToastProvider>
    );

    await user.selectOptions(screen.getByLabelText(/Load from application/i), 'app1');
    await user.click(screen.getByRole('button', { name: /Run ATS match/i }));

    expect(await screen.findByText(/Weighted keyword coverage/i)).toBeInTheDocument();
    expect(screen.getByText(/This tool estimates keyword coverage/i)).toBeInTheDocument();
    expect(screen.getByText('docker')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Save report to application/i }));

    await waitFor(() =>
      expect(globalThis.fetch).toHaveBeenCalledWith(
        '/api/applications/app1/match-reports',
        expect.objectContaining({ method: 'POST' })
      )
    );
    expect(onUpdated).toHaveBeenCalledTimes(1);
  });
});

describe('PrepPracticeTab', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('displays due questions, toggles 2m timer, reveals answer, and grades with keys 1-4', async () => {
    globalThis.fetch = vi.fn().mockImplementation((url, opts = {}) => {
      if (url.startsWith('/api/questions/due')) {
        return Promise.resolve(
          jsonResponse({
            dueCount: 2,
            items: [
              {
                question: {
                  _id: 'q1',
                  text: 'Explain ACID properties.',
                  category: 'dbms',
                  difficulty: 'easy',
                  tags: ['sql'],
                  answer: 'Atomicity, Consistency, Isolation, Durability.',
                },
                intervals: { again: 1, hard: 1, good: 3, easy: 7 },
              },
              {
                question: {
                  _id: 'q2',
                  text: 'What is CSRF?',
                  category: 'web',
                  difficulty: 'medium',
                  tags: ['security'],
                  answer: 'Cross-Site Request Forgery.',
                },
                intervals: { again: 1, hard: 1, good: 3, easy: 7 },
              },
            ],
          })
        );
      }
      if (url.includes('/review') && opts.method === 'POST') {
        return Promise.resolve(jsonResponse({ intervalDays: 3 }));
      }
      return Promise.resolve(jsonResponse({}));
    });

    const user = userEvent.setup();
    render(
      <ToastProvider>
        <PrepPracticeTab refreshSignal={0} onReviewed={vi.fn()} />
      </ToastProvider>
    );

    expect(await screen.findByText('Explain ACID properties.')).toBeInTheDocument();
    await user.click(screen.getByLabelText(/2m timer/i));
    expect(screen.getByText('02:00')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Show my answer/i }));
    expect(screen.getByText(/Atomicity, Consistency/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Good \(3\)/i }));
    expect(await screen.findByText('What is CSRF?')).toBeInTheDocument();

    fireEvent.keyDown(window, { key: '4' });
    expect(await screen.findByText('Practice session complete')).toBeInTheDocument();
    expect(screen.getByText(/Practiced 2 questions/i)).toBeInTheDocument();
  });
});

describe('PrepMockTab & Mock Timer', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    vi.useRealTimers();
    globalThis.fetch = originalFetch;
  });

  it('draws 1 behavioral, 2 technical, and 1 project question and formats countdown', () => {
    const bank = [
      { _id: 'b1', category: 'behavioral', text: 'B1' },
      { _id: 't1', category: 'dsa', text: 'T1' },
      { _id: 't2', category: 'dbms', text: 'T2' },
      { _id: 't3', category: 'os', text: 'T3' },
      { _id: 'p1', category: 'project', text: 'P1' },
    ];
    const drawn = drawMockQuestions(bank);
    expect(drawn).toHaveLength(4);
    expect(drawn[0].category).toBe('behavioral');
    expect(['dsa', 'dbms', 'os']).toContain(drawn[1].category);
    expect(['dsa', 'dbms', 'os']).toContain(drawn[2].category);
    expect(drawn[3].category).toBe('project');

    expect(formatCountdown(900)).toBe('15:00');
    expect(formatCountdown(59)).toBe('00:59');
    expect(formatCountdown(-5)).toBe('00:00');
  });

  it('counts down timer during an active mock round and saves summary', async () => {
    globalThis.fetch = vi.fn().mockImplementation((url, opts = {}) => {
      if (url.startsWith('/api/questions')) {
        return Promise.resolve(
          jsonResponse({
            items: [
              { _id: 'b1', category: 'behavioral', text: 'Conflict story?' },
              { _id: 't1', category: 'web', text: 'Explain CORS?' },
              { _id: 't2', category: 'dbms', text: 'Explain indexing?' },
              { _id: 'p1', category: 'project', text: 'Hardest bug?' },
            ],
          })
        );
      }
      if (url === '/api/mock-rounds' && opts.method === 'GET') {
        return Promise.resolve(jsonResponse({ items: [] }));
      }
      if (url === '/api/mock-rounds' && opts.method === 'POST') {
        return Promise.resolve(jsonResponse({ mockRound: { _id: 'm1' } }, 201));
      }
      return Promise.resolve(jsonResponse({}));
    });

    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    render(
      <ToastProvider>
        <PrepMockTab />
      </ToastProvider>
    );

    const startBtn = await screen.findByRole('button', { name: /Start mock round/i });
    await user.click(startBtn);

    expect(screen.getByText('15:00')).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByText('14:58')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Next question/i }));
    await user.click(screen.getByRole('button', { name: /Next question/i }));
    await user.click(screen.getByRole('button', { name: /Next question/i }));
    await user.click(screen.getByRole('button', { name: /Finish round/i }));

    expect(screen.getByText('Mock round summary')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Save mock round/i }));

    await waitFor(() =>
      expect(globalThis.fetch).toHaveBeenCalledWith(
        '/api/mock-rounds',
        expect.objectContaining({ method: 'POST' })
      )
    );
  });
});

describe('PrepStoriesTab', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('updates live STAR checklist including numeric Result check', async () => {
    globalThis.fetch = vi.fn().mockImplementation((url) => {
      if (url === '/api/stories') return Promise.resolve(jsonResponse({ items: [] }));
      if (url.startsWith('/api/questions')) return Promise.resolve(jsonResponse({ items: [] }));
      return Promise.resolve(jsonResponse({}));
    });

    const user = userEvent.setup();
    render(
      <ToastProvider>
        <PrepStoriesTab />
      </ToastProvider>
    );

    await user.click(await screen.findByRole('button', { name: /New STAR story/i }));
    const resultCheck = screen.getByText(/Does the Result include a number/i);
    expect(resultCheck).toHaveAttribute('data-met', 'false');

    await user.type(screen.getByLabelText(/^Result$/i), 'Cut latency by 45%');
    expect(resultCheck).toHaveAttribute('data-met', 'true');
  });
});
