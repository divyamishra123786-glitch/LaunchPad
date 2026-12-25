import { useMemo, useState } from 'react';
import { BrowserRouter, Route, Routes, useNavigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';
import TopBar from './components/TopBar';
import Toasts from './components/Toasts';
import ShortcutsDialog from './components/ShortcutsDialog';
import { useHotkeys } from './hooks/useHotkeys';
import Login from './pages/Login';
import Signup from './pages/Signup';
import NotFound from './pages/NotFound';

function PlaceholderPage({ title }) {
  return (
    <section style={{ padding: '24px' }}>
      <h1>{title}</h1>
    </section>
  );
}

function AppShell({ children }) {
  const navigate = useNavigate();
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const hotkeyHandlers = useMemo(
    () => ({
      b: () => navigate('/'),
      l: () => navigate('/list'),
      d: () => navigate('/dashboard'),
      '?': () => setShortcutsOpen(true),
    }),
    [navigate]
  );

  useHotkeys(hotkeyHandlers);

  return (
    <div className="app-shell">
      <TopBar
        onOpenAddModal={() => {}}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />
      <main className="main-content">{children}</main>
      <ShortcutsDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      <Toasts />
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <AppShell>
                      <PlaceholderPage title="Board" />
                    </AppShell>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/list"
                element={
                  <ProtectedRoute>
                    <AppShell>
                      <PlaceholderPage title="List" />
                    </AppShell>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <AppShell>
                      <PlaceholderPage title="Dashboard" />
                    </AppShell>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute>
                    <AppShell>
                      <PlaceholderPage title="Settings" />
                    </AppShell>
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
