import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider, useToast } from './context/ToastContext';
import ErrorBoundary from './components/ErrorBoundary';
import ProtectedRoute from './components/ProtectedRoute';
import TopBar from './components/TopBar';
import QuickAdd from './components/QuickAdd';
import ApplicationForm from './components/ApplicationForm';
import DetailSheet from './components/DetailSheet';
import SheetRoundsTab from './components/SheetRoundsTab';
import SheetTimelineTab from './components/SheetTimelineTab';
import SheetContactsTab from './components/SheetContactsTab';
import FunnelChart from './components/FunnelChart';
import WeeklyChart from './components/WeeklyChart';
import Toasts from './components/Toasts';
import ShortcutsDialog from './components/ShortcutsDialog';
import StatusNoteDialog from './components/StatusNoteDialog';
import CommandPalette from './components/CommandPalette';
import { useHotkeys } from './hooks/useHotkeys';
import { useApplications } from './hooks/useApplications';
import { useLiveRegion } from './hooks/useLiveRegion';
import {
  STATUS_LABELS,
  applyOptimisticMove,
  rollbackMove,
} from './lib/boardLogic';
import * as appsApi from './api/applications';
import * as resumesApi from './api/resumes';
const Board = lazy(() => import('./pages/Board'));
const List = lazy(() => import('./pages/List'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Dsa = lazy(() => import('./pages/Dsa'));
const Resumes = lazy(() => import('./pages/Resumes'));
const Prep = lazy(() => import('./pages/Prep'));
const Calendar = lazy(() => import('./pages/Calendar'));
const WeeklyReview = lazy(() => import('./pages/WeeklyReview'));
const Capture = lazy(() => import('./pages/Capture'));
const Settings = lazy(() => import('./pages/Settings'));
const Login = lazy(() => import('./pages/Login'));
const Signup = lazy(() => import('./pages/Signup'));
const NotFound = lazy(() => import('./pages/NotFound'));

function RouteSkeleton() {
  return (
    <div className="page-container" aria-busy="true" aria-label="Loading view">
      <div className="skeleton-block" style={{ height: '32px', width: '220px', marginBottom: '20px' }} />
      <div className="skeleton-grid">
        <div className="skeleton-block" style={{ height: '140px' }} />
        <div className="skeleton-block" style={{ height: '140px' }} />
      </div>
    </div>
  );
}

function PlaceholderPage({ title }) {
  return (
    <section style={{ padding: '24px' }}>
      <h1>{title}</h1>
    </section>
  );
}

function AuthenticatedWorkspace() {
  const navigate = useNavigate();
  const location = useLocation();
  const { addToast } = useToast();
  const { announcement, announce } = useLiveRegion();
  const {
    applications,
    setApplications,
    loading,
    error,
    refresh,
    upsertLocal,
    removeLocal,
  } = useApplications();

  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [selectedAppId, setSelectedAppId] = useState(null);
  const [pendingNoteMove, setPendingNoteMove] = useState(null);
  const [mobileQuickAddOpen, setMobileQuickAddOpen] = useState(false);
  const [resumesList, setResumesList] = useState([]);
  const quickAddRef = useRef(null);

  useEffect(() => {
    resumesApi
      .listResumes()
      .then((res) => setResumesList(res?.items || []))
      .catch(() => {});
  }, [selectedAppId]);
  const quickLogRef = useRef(null);

  const selectedApplication = useMemo(
    () => applications.find((a) => a._id === selectedAppId) || null,
    [applications, selectedAppId]
  );

  const handleUpdateApplication = useCallback(
    async (id, payload) => {
      const res = await appsApi.updateApplication(id, payload);
      if (res?.application) {
        upsertLocal(res.application);
      }
      return res;
    },
    [upsertLocal]
  );

  const handleDeleteApplication = useCallback(
    async (id) => {
      await appsApi.deleteApplication(id);
      removeLocal(id);
      addToast({ message: 'Application deleted' });
    },
    [removeLocal, addToast]
  );

  const handleAddContact = useCallback(
    async (id, contact) => {
      const res = await appsApi.addApplicationContact(id, contact);
      if (res?.application) {
        upsertLocal(res.application);
      }
    },
    [upsertLocal]
  );

  const handleDeleteContact = useCallback(
    async (id, contactId) => {
      const res = await appsApi.deleteApplicationContact(id, contactId);
      if (res?.application) {
        upsertLocal(res.application);
      }
    },
    [upsertLocal]
  );

  const handleAddRound = useCallback(
    async (id, round) => {
      const res = await appsApi.addRound(id, round);
      if (res?.application) {
        upsertLocal(res.application);
      }
    },
    [upsertLocal]
  );

  const handleUpdateRound = useCallback(
    async (id, roundId, round) => {
      const res = await appsApi.updateRound(id, roundId, round);
      if (res?.application) {
        upsertLocal(res.application);
      }
    },
    [upsertLocal]
  );

  const handleDeleteRound = useCallback(
    async (id, roundId) => {
      const res = await appsApi.deleteRound(id, roundId);
      if (res?.application) {
        upsertLocal(res.application);
      }
    },
    [upsertLocal]
  );

  const handleQuickCreate = useCallback(
    async (payload) => {
      const res = await appsApi.createApplication(payload);
      if (res?.application) {
        upsertLocal(res.application);
        addToast({ message: `Added ${res.application.company} to Wishlist` });
      }
    },
    [upsertLocal, addToast]
  );

  const executeMoveStatus = useCallback(
    async (application, targetStatus, note = '') => {
      if (!application || application.status === targetStatus) return;

      const snapshot = application;
      const { next, previousStatus, changed } = applyOptimisticMove(
        applications,
        application._id,
        targetStatus
      );
      if (!changed) return;

      setApplications(next);
      const targetLabel = STATUS_LABELS[targetStatus] || targetStatus;
      announce(`Moved ${application.company} to ${targetLabel}`);

      try {
        const res = await appsApi.changeApplicationStatus(application._id, {
          status: targetStatus,
          note,
        });
        if (res?.application) {
          upsertLocal(res.application);
        }

        addToast({
          message: `Moved ${application.company} to ${targetLabel}`,
          duration: 6000,
          actionLabel: 'Undo',
          onAction: async () => {
            try {
              const undoRes = await appsApi.changeApplicationStatus(application._id, {
                status: previousStatus,
              });
              if (undoRes?.application) {
                upsertLocal(undoRes.application);
              }
              announce(
                `Reverted ${application.company} to ${STATUS_LABELS[previousStatus] || previousStatus}`
              );
            } catch (undoErr) {
              addToast({
                type: 'error',
                message: undoErr?.message || 'Could not undo status change.',
              });
            }
          },
        });
      } catch (err) {
        setApplications((curr) => rollbackMove(curr, snapshot));
        addToast({
          type: 'error',
          message: err?.message || `Failed to move ${application.company}.`,
        });
      }
    },
    [applications, setApplications, upsertLocal, addToast, announce]
  );

  const handleMoveStatus = useCallback(
    (application, targetStatus) => {
      if (!application || application.status === targetStatus) return;
      if (targetStatus === 'rejected' || targetStatus === 'offer') {
        setPendingNoteMove({ application, targetStatus });
        return;
      }
      executeMoveStatus(application, targetStatus);
    },
    [executeMoveStatus]
  );

  const hotkeyHandlers = useMemo(
    () => ({
      '/': () => quickAddRef.current?.focus(),
      n: () => quickAddRef.current?.focus(),
      p: () => {
        navigate('/dsa');
        setTimeout(() => quickLogRef.current?.focus(), 0);
      },
      b: () => navigate('/'),
      l: () => navigate('/list'),
      d: () => navigate('/dashboard'),
      '?': () => setShortcutsOpen(true),
    }),
    [navigate]
  );

  useHotkeys(hotkeyHandlers);

  // Move focus to the page's primary heading on route change
  useEffect(() => {
    const timer = setTimeout(() => {
      const main = document.getElementById('main-content');
      const heading = main?.querySelector('h1');
      const target = heading || main;
      if (target) {
        if (!target.hasAttribute('tabindex')) {
          target.setAttribute('tabindex', '-1');
        }
        target.focus({ preventScroll: true });
      }
    }, 30);
    return () => clearTimeout(timer);
  }, [location.pathname]);

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <TopBar
        quickAddSlot={<QuickAdd inputRef={quickAddRef} onCreate={handleQuickCreate} />}
        onOpenAddModal={() => setAddModalOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onOpenMobileQuickAdd={() => setMobileQuickAddOpen(true)}
      />
      <main id="main-content" className="main-content" tabIndex={-1}>
        <Suspense fallback={<RouteSkeleton />}>
          <Routes>
          <Route
            path="/"
            element={
              <Board
                applications={applications}
                loading={loading}
                error={error}
                onRetry={() => refresh()}
                onOpenCard={(app) => setSelectedAppId(app._id)}
                onMoveStatus={handleMoveStatus}
                onOpenAddModal={() => setAddModalOpen(true)}
                announcement={announcement}
              />
            }
          />
          <Route
            path="/list"
            element={
              <List
                onOpenCard={(app) => setSelectedAppId(app._id)}
                refreshSignal={applications.length}
              />
            }
          />
          <Route
            path="/dashboard"
            element={
              <Dashboard
                onOpenCard={(app) => setSelectedAppId(app._id)}
                onOpenAddModal={() => setAddModalOpen(true)}
                refreshSignal={applications.length}
                chartsSlot={(stats) => (
                  <div style={{ display: 'grid', gap: '28px' }}>
                    <FunnelChart funnel={stats.funnel} />
                    <WeeklyChart createdPerWeek={stats.createdPerWeek} />
                  </div>
                )}
              />
            }
          />
          <Route path="/dsa" element={<Dsa quickLogRef={quickLogRef} />} />
          <Route
            path="/resumes"
            element={
              <Resumes
                applications={applications}
                onApplicationUpdated={upsertLocal}
              />
            }
          />
          <Route path="/prep" element={<Prep />} />
          <Route
            path="/calendar"
            element={<Calendar onOpenApplicationId={(id) => setSelectedAppId(id)} />}
          />
          <Route path="/review" element={<WeeklyReview />} />
          <Route
            path="/capture"
            element={<Capture onCreated={upsertLocal} />}
          />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        </Suspense>
      </main>

      <StatusNoteDialog
        pendingMove={pendingNoteMove}
        onCancel={() => setPendingNoteMove(null)}
        onConfirm={(note) => {
          const move = pendingNoteMove;
          setPendingNoteMove(null);
          if (move) {
            executeMoveStatus(move.application, move.targetStatus, note);
          }
        }}
      />
      <DetailSheet
        application={selectedApplication}
        resumes={resumesList}
        onClose={() => setSelectedAppId(null)}
        onUpdate={handleUpdateApplication}
        onDelete={handleDeleteApplication}
        roundsTabSlot={
          selectedApplication && (
            <SheetRoundsTab
              application={selectedApplication}
              onAddRound={handleAddRound}
              onUpdateRound={handleUpdateRound}
              onDeleteRound={handleDeleteRound}
            />
          )
        }
        timelineTabSlot={
          selectedApplication && <SheetTimelineTab application={selectedApplication} />
        }
        contactsTabSlot={
          selectedApplication && (
            <SheetContactsTab
              application={selectedApplication}
              onAddContact={handleAddContact}
              onDeleteContact={handleDeleteContact}
            />
          )
        }
      />
      <ApplicationForm
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onCreate={handleQuickCreate}
      />
      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      <CommandPalette
        onOpenAddModal={() => setAddModalOpen(true)}
        onFocusQuickAdd={() => quickAddRef.current?.focus()}
        onFocusQuickLog={() => {
          navigate('/dsa');
          setTimeout(() => quickLogRef.current?.focus(), 0);
        }}
        onOpenApplicationId={(id) => setSelectedAppId(id)}
      />
      {mobileQuickAddOpen && (
        <dialog
          open
          className="modal-dialog mobile-quickadd-sheet"
          aria-label="Quick add application"
        >
          <div className="modal-header">
            <h2 className="modal-title">Quick add</h2>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setMobileQuickAddOpen(false)}
            >
              Close
            </button>
          </div>
          <div className="modal-body" style={{ minHeight: '140px' }}>
            <QuickAdd
              autoFocus
              onCreate={handleQuickCreate}
              onCreated={() => setMobileQuickAddOpen(false)}
            />
          </div>
        </dialog>
      )}
      <Toasts />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <Suspense fallback={<RouteSkeleton />}>
                <Routes>
                  <Route path="/login" element={<Login />} />
                  <Route path="/signup" element={<Signup />} />
                  <Route path="/capture" element={<Capture />} />
                  <Route
                    path="/*"
                    element={
                      <ProtectedRoute>
                        <AuthenticatedWorkspace />
                      </ProtectedRoute>
                    }
                  />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
