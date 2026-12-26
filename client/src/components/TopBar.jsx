import { NavLink } from 'react-router-dom';
import { Moon, Plus, Sun, HelpCircle, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function TopBar({
  quickAddSlot,
  onOpenAddModal,
  onOpenShortcuts,
  onOpenMobileQuickAdd,
}) {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <>
      <header className="topbar">
        <div className="topbar-left">
          <NavLink to="/" className="brand-link">
            <span className="brand-mark" aria-hidden="true" />
            <span>LaunchPad</span>
          </NavLink>

          <nav className="topbar-nav" aria-label="Primary">
            <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              Board
            </NavLink>
            <NavLink to="/list" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              List
            </NavLink>
            <NavLink
              to="/dashboard"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              Dashboard
            </NavLink>
            <NavLink
              to="/dsa"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              DSA
            </NavLink>
            <NavLink
              to="/resumes"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              Resumes
            </NavLink>
            <NavLink
              to="/prep"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              Prep
            </NavLink>
            <NavLink
              to="/calendar"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              Calendar
            </NavLink>
            <NavLink
              to="/review"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              Review
            </NavLink>
            <NavLink
              to="/settings"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              Settings
            </NavLink>
          </nav>
        </div>

        <div className="topbar-center">{quickAddSlot}</div>

        <div className="topbar-right">
          {onOpenMobileQuickAdd && (
            <button
              type="button"
              className="icon-btn mobile-quickadd-btn"
              onClick={onOpenMobileQuickAdd}
              aria-label="Quick add application"
              title="Quick add"
            >
              <Plus size={18} />
            </button>
          )}
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onOpenAddModal}
          >
            <Plus size={16} aria-hidden="true" />
            <span>Add</span>
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onOpenShortcuts}
            aria-label="Keyboard shortcuts"
            title="Keyboard shortcuts (?)"
          >
            <HelpCircle size={18} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={logout}
            aria-label={`Sign out (${user?.name || 'user'})`}
            title={`Sign out (${user?.email || ''})`}
          >
            <LogOut size={18} />
          </button>
        </div>
      </header>

      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        <NavLink to="/" end className={({ isActive }) => `mobile-nav-link ${isActive ? 'active' : ''}`}>
          Board
        </NavLink>
        <NavLink to="/list" className={({ isActive }) => `mobile-nav-link ${isActive ? 'active' : ''}`}>
          List
        </NavLink>
        <NavLink
          to="/dashboard"
          className={({ isActive }) => `mobile-nav-link ${isActive ? 'active' : ''}`}
        >
          Dashboard
        </NavLink>
        <NavLink
          to="/dsa"
          className={({ isActive }) => `mobile-nav-link ${isActive ? 'active' : ''}`}
        >
          DSA
        </NavLink>
        <NavLink
          to="/resumes"
          className={({ isActive }) => `mobile-nav-link ${isActive ? 'active' : ''}`}
        >
          Resumes
        </NavLink>
        <NavLink
          to="/prep"
          className={({ isActive }) => `mobile-nav-link ${isActive ? 'active' : ''}`}
        >
          Prep
        </NavLink>
        <NavLink
          to="/settings"
          className={({ isActive }) => `mobile-nav-link ${isActive ? 'active' : ''}`}
        >
          Settings
        </NavLink>
      </nav>
    </>
  );
}
