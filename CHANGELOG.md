# Changelog

All notable changes to LaunchPad are documented in this file.

## [1.0.0] - 2026-12-26

### Added (Phase 5: Final Polish & Release)
- **Quick Capture Bookmarklet & `/capture`**: Sanitized query parameter capture with login redirect preservation (`sessionStorage` only for capture params, never tokens).
- **Calendar (`/calendar`) & `.ics` Export**: Month grid with keyboard navigation, accessible agenda list, `GET /api/calendar` (62-day cap), and RFC 5545 `.ics` manual download.
- **CSV & JSON Import/Export**: Hand-written CSV parser (quotes, escaped quotes, newlines, BOM, `;`/`,` detection), formula-injection escaping (`=`, `+`, `-`, `@`, `\t`, `\r`), column mapping + preview, `POST /api/applications/bulk` and `POST /api/dsa/problems/bulk`, and `POST /api/import` (merge/replace).
- **Weekly Review (`/review`)**: Deterministic 7-day summary, goal progress, rule-based next-week focus, and plain-text copy.
- **Command Palette (`Ctrl+K` / `Cmd+K`)**: Navigation, quick actions, theme toggle, and debounced server search.
- **PWA**: Web app manifest, SVG icon, offline-safe service worker (shell + `/offline.html` only; never `/api/*`), and update-available banner.
- **Security Hardening**: `tokenVersion` revocation via `POST /api/auth/change-password` and `POST /api/auth/logout-all`, 120/min per-user write rate limiter, and structured `X-Request-Id` logger.
- **Performance & Accessibility**: `React.lazy` route splitting, `ErrorBoundary` with copyable error details, skip-to-content link, route heading focus management, `npm run size` (220 kB gzip main chunk budget), reduced-motion support, and dashboard onboarding checklist.
- **Release Engineering**: `npm run smoke`, `render.yaml`, `docs/` (`ARCHITECTURE.md`, `SECURITY.md`, `API.md`, `DECISIONS.md`, `DEPLOY.md`, `ACCESSIBILITY.md`), templates, and `RELEASE_NOTES.md`.

## [0.4.0] - Phase 4
- **Resume Vault, ATS Keyword Matcher & Interview Prep**: Plain-text resume versioning, LCS line-diff compare, performance tracking, browser-only ATS matcher (250+ skills), application interview rounds, 60+ starter interview questions with SRS, STAR story builder, and timed mock rounds.

## [0.3.0] - Phase 3
- **DSA Tracker with Spaced Repetition**: Problem logging, Quick Log parser, pure UTC date-string helpers, 7-step SRS scheduler (`server/src/utils/srs.js`), Today review session, year heatmap, insights, and weekly goals.

## [0.2.0] - Phase 2
- **React Client (Swiss Utility Design)**: Kanban board with pointer DnD + keyboard moves + optimistic undo, List view with server filters/pagination, Dashboard with SVG funnel/weekly charts, and Settings.

## [0.1.0] - Phase 1
- **Backend Foundation**: Express + MongoDB/Mongoose, bcrypt (cost 12), httpOnly JWT cookies, CSRF header guard, Zod validation, rate limiting, Applications API, upcoming/stats/export, and account deletion.
