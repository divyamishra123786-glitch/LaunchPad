/**
 * Pure command palette filtering and command definitions.
 */

export const BASE_COMMANDS = [
  { id: 'nav-board', group: 'Navigate', label: 'Go to Board', keywords: 'kanban home', action: 'navigate', target: '/' },
  { id: 'nav-list', group: 'Navigate', label: 'Go to List', keywords: 'applications table', action: 'navigate', target: '/list' },
  { id: 'nav-dashboard', group: 'Navigate', label: 'Go to Dashboard', keywords: 'stats funnel today', action: 'navigate', target: '/dashboard' },
  { id: 'nav-dsa', group: 'Navigate', label: 'Go to DSA Tracker', keywords: 'problems spaced repetition', action: 'navigate', target: '/dsa' },
  { id: 'nav-resumes', group: 'Navigate', label: 'Go to Resumes', keywords: 'ats matcher compare', action: 'navigate', target: '/resumes' },
  { id: 'nav-prep', group: 'Navigate', label: 'Go to Interview Prep', keywords: 'questions star mock', action: 'navigate', target: '/prep' },
  { id: 'nav-calendar', group: 'Navigate', label: 'Go to Calendar', keywords: 'ics deadlines rounds', action: 'navigate', target: '/calendar' },
  { id: 'nav-review', group: 'Navigate', label: 'Go to Weekly Review', keywords: 'summary goals', action: 'navigate', target: '/review' },
  { id: 'nav-settings', group: 'Navigate', label: 'Go to Settings', keywords: 'theme export import password', action: 'navigate', target: '/settings' },
  { id: 'action-add-app', group: 'Actions', label: 'Quick add application', keywords: 'new job wishlist', action: 'quickAddApp' },
  { id: 'action-new-app-modal', group: 'Actions', label: 'Open full application form', keywords: 'create application modal', action: 'openAddModal' },
  { id: 'action-log-dsa', group: 'Actions', label: 'Quick log DSA problem', keywords: 'new problem solve', action: 'quickLogDsa' },
  { id: 'action-theme', group: 'Preferences', label: 'Toggle light / dark theme', keywords: 'appearance ink mode', action: 'toggleTheme' },
];

export function filterCommands(query, commands = BASE_COMMANDS) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return commands;
  const terms = q.split(/\s+/).filter(Boolean);
  return commands.filter((cmd) => {
    const haystack = `${cmd.label} ${cmd.group} ${cmd.keywords || ''}`.toLowerCase();
    return terms.every((t) => haystack.includes(t));
  });
}
