import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { buildApplicationsQuery } from '../lib/query';
import Card from '../components/Card';
import FunnelChart, { buildFunnelSummary } from '../components/FunnelChart';
import WeeklyChart from '../components/WeeklyChart';
import FilterBar from '../components/FilterBar';
import QuickAdd from '../components/QuickAdd';
import ProtectedRoute from '../components/ProtectedRoute';
import Login from '../pages/Login';
import Board from '../pages/Board';
import { AuthProvider } from '../context/AuthContext';

describe('buildApplicationsQuery', () => {
  it('builds query string for search, statuses, priority, tag, jobType, dates, sort, and pagination', () => {
    const qs = buildApplicationsQuery({
      q: 'Stripe',
      statuses: ['applied', 'oa'],
      priority: 'high',
      tag: 'Backend',
      jobType: 'internship',
      deadlineAfter: '2026-01-01',
      deadlineBefore: '2026-02-01',
      sort: 'deadline',
      order: 'asc',
      page: 2,
      limit: 20,
    });

    const params = new URLSearchParams(qs);
    expect(params.get('q')).toBe('Stripe');
    expect(params.get('status')).toBe('applied,oa');
    expect(params.get('priority')).toBe('high');
    expect(params.get('tag')).toBe('backend');
    expect(params.get('jobType')).toBe('internship');
    expect(params.get('deadlineAfter')).toBe('2026-01-01T00:00:00.000Z');
    expect(params.get('deadlineBefore')).toBe('2026-02-01T23:59:59.000Z');
    expect(params.get('sort')).toBe('deadline');
    expect(params.get('order')).toBe('asc');
    expect(params.get('page')).toBe('2');
    expect(params.get('limit')).toBe('20');
  });

  it('omits empty filters', () => {
    const qs = buildApplicationsQuery({ q: '   ', statuses: [], priority: '' });
    expect(qs).toBe('');
  });
});

describe('Card component', () => {
  const baseApp = {
    _id: 'app1',
    company: 'Acme Corp',
    role: 'SWE Intern',
    status: 'applied',
    priority: 'high',
    tags: ['backend', 'remote'],
    updatedAt: new Date().toISOString(),
  };

  it('renders priority marker with shape and text, never color alone', () => {
    render(<Card application={baseApp} onOpen={vi.fn()} onMoveStatus={vi.fn()} />);
    expect(screen.getByText('▲ High')).toBeInTheDocument();
  });

  it('marks deadline chip urgent when under 3 days or overdue', () => {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const { container } = render(
      <Card
        application={{ ...baseApp, deadline: tomorrow }}
        onOpen={vi.fn()}
        onMoveStatus={vi.fn()}
      />
    );
    const chip = container.querySelector('.deadline-chip');
    expect(chip).toHaveClass('is-urgent');
  });

  it('does not mark deadline chip urgent when 5 days remain', () => {
    const inFiveDays = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();
    const { container } = render(
      <Card
        application={{ ...baseApp, deadline: inFiveDays }}
        onOpen={vi.fn()}
        onMoveStatus={vi.fn()}
      />
    );
    const chip = container.querySelector('.deadline-chip');
    expect(chip).not.toHaveClass('is-urgent');
  });

  it('renders external link only for http or https URLs', () => {
    const { rerender } = render(
      <Card
        application={{ ...baseApp, link: 'javascript:alert(1)' }}
        onOpen={vi.fn()}
        onMoveStatus={vi.fn()}
      />
    );
    expect(
      screen.queryByRole('link', { name: /Open job posting/i })
    ).not.toBeInTheDocument();

    rerender(
      <Card
        application={{ ...baseApp, link: 'https://acme.example.com/jobs/1' }}
        onOpen={vi.fn()}
        onMoveStatus={vi.fn()}
      />
    );
    const link = screen.getByRole('link', { name: /Open job posting/i });
    expect(link).toHaveAttribute('href', 'https://acme.example.com/jobs/1');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('moves card to neighbouring column on Alt+ArrowRight and Alt+ArrowLeft', () => {
    const onMoveStatus = vi.fn();
    render(
      <Card application={baseApp} onOpen={vi.fn()} onMoveStatus={onMoveStatus} />
    );

    const card = screen.getByRole('button', { name: /Acme Corp, SWE Intern/i });
    fireEvent.keyDown(card, { key: 'ArrowRight', altKey: true });
    expect(onMoveStatus).toHaveBeenCalledWith(baseApp, 'oa');

    fireEvent.keyDown(card, { key: 'ArrowLeft', altKey: true });
    expect(onMoveStatus).toHaveBeenCalledWith(baseApp, 'wishlist');
  });
});

describe('FunnelChart component', () => {
  it('renders conversion summary for screen readers and visual text', () => {
    const funnel = {
      counts: { applied: 10, oa: 5, interview: 2, offer: 1 },
      conversions: {
        appliedToOa: 50,
        oaToInterview: 40,
        interviewToOffer: 50,
        appliedToOffer: 10,
      },
    };

    const summary = buildFunnelSummary(funnel);
    expect(summary).toContain('Applied 10');
    expect(summary).toContain('OA 5 (50% of applied)');
    expect(summary).toContain('Offer 1 (50% of interview, 10% overall)');

    render(<FunnelChart funnel={funnel} />);
    expect(screen.getByRole('img', { name: /Application stage funnel/i })).toBeInTheDocument();
    expect(screen.getAllByText(summary)).toHaveLength(2);
  });
});

describe('Login and ProtectedRoute', () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('validates email and password on Login form before submitting', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ error: { code: 'UNAUTHENTICATED', message: 'Auth required' } }),
    });

    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route path="/login" element={<Login />} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    await user.click(screen.getByRole('button', { name: /Sign in/i }));
    expect(screen.getByText(/Enter a valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/Enter your password/i)).toBeInTheDocument();
  });

  it('redirects unauthenticated users from ProtectedRoute to /login', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      statusText: 'Unauthorized',
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ error: { code: 'UNAUTHENTICATED', message: 'Auth required' } }),
    });

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/dashboard']}>
          <Routes>
            <Route path="/login" element={<div>Login Page</div>} />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <div>Secret Dashboard</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByText('Login Page')).toBeInTheDocument();
    expect(screen.queryByText('Secret Dashboard')).not.toBeInTheDocument();
  });
});

describe('Board component', () => {
  it('renders column counts and empty state', () => {
    const { rerender } = render(
      <Board
        applications={[]}
        loading={false}
        error=""
        onRetry={vi.fn()}
        onOpenCard={vi.fn()}
        onMoveStatus={vi.fn()}
        onOpenAddModal={vi.fn()}
      />
    );
    expect(screen.getByText(/No applications yet/i)).toBeInTheDocument();

    rerender(
      <Board
        applications={[
          {
            _id: '1',
            company: 'Stripe',
            role: 'Intern',
            status: 'wishlist',
            priority: 'high',
            updatedAt: new Date().toISOString(),
          },
          {
            _id: '2',
            company: 'Vercel',
            role: 'Engineer',
            status: 'interview',
            priority: 'medium',
            updatedAt: new Date().toISOString(),
          },
        ]}
        loading={false}
        error=""
        onRetry={vi.fn()}
        onOpenCard={vi.fn()}
        onMoveStatus={vi.fn()}
        onOpenAddModal={vi.fn()}
      />
    );
    expect(screen.getByText('Stripe')).toBeInTheDocument();
    expect(screen.getByText('Vercel')).toBeInTheDocument();
  });

  it('renders error banner and retries on click', async () => {
    const onRetry = vi.fn();
    const user = userEvent.setup();
    render(
      <Board
        applications={[]}
        loading={false}
        error="Network failure"
        onRetry={onRetry}
        onOpenCard={vi.fn()}
        onMoveStatus={vi.fn()}
        onOpenAddModal={vi.fn()}
      />
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Network failure');
    await user.click(screen.getByRole('button', { name: /Retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('paginates column cards at 50 and expands on Show more', async () => {
    const manyApps = Array.from({ length: 55 }, (_, i) => ({
      _id: `id-${i}`,
      company: `Company ${i}`,
      role: 'SWE',
      status: 'wishlist',
      priority: 'medium',
      updatedAt: new Date().toISOString(),
    }));
    const user = userEvent.setup();
    render(
      <Board
        applications={manyApps}
        loading={false}
        error=""
        onRetry={vi.fn()}
        onOpenCard={vi.fn()}
        onMoveStatus={vi.fn()}
        onOpenAddModal={vi.fn()}
      />
    );
    const btn = screen.getByRole('button', { name: /Show more \(5 remaining\)/i });
    expect(btn).toBeInTheDocument();
    await user.click(btn);
    expect(screen.getByText('Company 54')).toBeInTheDocument();
  });
});

describe('QuickAdd, FilterBar, and WeeklyChart', () => {
  it('QuickAdd shows live parsed preview and submits valid input', async () => {
    const onCreate = vi.fn().mockResolvedValue({});
    const user = userEvent.setup();
    render(<QuickAdd onCreate={onCreate} />);

    const input = screen.getByLabelText(/Quick add application/i);
    await user.type(input, 'Acme - SWE Intern #remote !high');
    expect(screen.getByText('Acme')).toBeInTheDocument();
    expect(screen.getByText(/priority: high/i)).toBeInTheDocument();

    await user.keyboard('{Enter}');
    expect(onCreate).toHaveBeenCalledTimes(1);
  });

  it('QuickAdd shows error for missing role', async () => {
    const user = userEvent.setup();
    render(<QuickAdd onCreate={vi.fn()} />);

    const input = screen.getByLabelText(/Quick add application/i);
    await user.type(input, 'OnlyCompany');
    expect(screen.getByText(/Include both company and role/i)).toBeInTheDocument();
  });

  it('FilterBar toggles status chip and calls onReset', async () => {
    const onChange = vi.fn();
    const onReset = vi.fn();
    const user = userEvent.setup();
    render(
      <FilterBar
        filters={{
          q: '',
          statuses: [],
          priority: '',
          tag: '',
          jobType: '',
          deadlineAfter: '',
          deadlineBefore: '',
        }}
        onChange={onChange}
        onReset={onReset}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Applied' }));
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ statuses: ['applied'], page: 1 }));

    await user.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('WeeklyChart renders all 8 week buckets', () => {
    const buckets = Array.from({ length: 8 }, (_, i) => ({
      weekStart: `2026-01-0${i + 1}`,
      count: i,
    }));
    render(<WeeklyChart createdPerWeek={buckets} />);
    expect(
      screen.getByRole('img', { name: /Applications created per week/i })
    ).toBeInTheDocument();
    expect(screen.getByText('01-08')).toBeInTheDocument();
  });
});
