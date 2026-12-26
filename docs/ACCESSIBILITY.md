# Accessibility Checklist

## Verified in Code & Automated Tests

- **Skip link & focus management**: A `Skip to content` link jumps directly to `#main-content`. On route transitions, focus moves programmatically to the page's primary `<h1>` heading.
- **Keyboard navigation**:
  - Kanban Board: every card includes a "Move to" menu button and supports `Alt+Left` / `Alt+Right` to move across columns, announced via an `aria-live` region.
  - Calendar: arrow keys navigate between days in the month grid, alongside an accessible text agenda list.
  - Command Palette (`Ctrl+K` / `Cmd+K`): supports `ArrowUp`, `ArrowDown`, `Enter`, and `Escape` inside a native `<dialog>` focus trap.
  - DSA & Prep practice sessions: keyboard shortcuts `1`–`4` grade cards and `aria-live` announces the next interval.
- **Semantic HTML & ARIA**: Native `<dialog>` elements for modals and sheets, labeled form controls, `role="alert"` on error banners, `role="status"` / `aria-live="polite"` on toasts and live announcements, and text summaries for inline SVG charts and heatmaps.
- **Color independence**: Priority markers combine shapes + text, status is conveyed by column position + text, resume diffs use `+` / `-` symbols and labels, and weak DSA topics display `"Needs work"` text.
- **Reduced motion**: `@media (prefers-reduced-motion: reduce)` in `client/src/styles/base.css` disables transitions and animations.
- **Responsive layout**: CSS grids and tables collapse cleanly down to `320px` viewports.

## Not Verified in This Environment

- **Live screen reader testing** (NVDA, VoiceOver, JAWS) in a real browser.
- **Automated browser audits** (Lighthouse Accessibility score, axe-core in Chromium).
- **Real touch device testing** for the 250ms long-press drag-and-drop gesture.
