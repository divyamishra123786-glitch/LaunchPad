# LaunchPad v1.0.0

LaunchPad 1.0.0 is the first production release of the security-first placement and internship command center for students.

## Highlights

- **Applications Command Center**: Kanban board with pointer drag-and-drop (including touch long-press), keyboard moves (`Alt+Left`/`Alt+Right`), optimistic UI with 6-second Undo, `/` Quick Add bar, List view with server filtering/pagination, and Dashboard with funnel and weekly velocity charts.
- **DSA Tracker & Spaced Repetition**: Quick Log bar, 7-step SRS scheduler (`1, 3, 7, 14, 30, 60, 120` days), keyboard-driven Today review session (`1`–`4`), year activity heatmap, and weak-topic insights.
- **Resume Vault & Browser ATS Matcher**: Plain-text resume versions, LCS line-diff compare, outcome tracking, and a 250+ skill ATS keyword matcher running locally in the browser.
- **Interview Prep**: 60+ starter prompts with SRS, STAR story builder with live checks, application interview rounds, and timed Mock Rounds.
- **Phase 5 Polish & Release**:
  - Quick Capture bookmarklet + `/capture` flow
  - Calendar (`/calendar`) with month grid, agenda, and manual RFC 5545 `.ics` export
  - Formula-safe CSV export, CSV import with column mapping + bulk endpoints, and JSON backup import (`merge` / `replace`)
  - Deterministic Weekly Review (`/review`) and `Ctrl+K` / `Cmd+K` Command Palette
  - Installable PWA shell + `/offline.html` (never caching `/api/*` data)
  - Token-versioned session revocation (`change-password` and `logout-all`), 120/min per-user write rate limiting, structured `X-Request-Id` logging
  - `React.lazy` route splitting, `ErrorBoundary`, skip link, heading focus management, `npm run size`, and `npm run smoke`

## Upgrade / Deployment Notes

- Set `MONGODB_URI`, `JWT_SECRET` (32+ chars), `NODE_ENV=production`, `TRUST_PROXY=1`, and `PORT` using `render.yaml` or `docs/DEPLOY.md`.
- Note that LaunchPad does not send email-based password resets; password rotation is available in **Settings -> Security**.
