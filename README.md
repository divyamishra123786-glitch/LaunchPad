# LaunchPad

**A security-first placement and internship command center for students.**

LaunchPad brings job application tracking, spaced-repetition DSA practice, plain-text resume versioning with an in-browser ATS keyword matcher, interview prep, and a unified calendar into one fast, zero-bloat workspace.

## Who It Is For

Students preparing for campus placements and off-campus internships who want one private, self-hostable system instead of scattered spreadsheets, browser bookmarks, and disconnected prep notes.

## Feature Tour

- **Applications Board & List**: Kanban board with pointer drag-and-drop (including touch long-press), keyboard moves (`Alt+Left` / `Alt+Right`), optimistic UI with 6-second Undo, a `/` Quick Add parser (`Acme - SDE Intern #remote !high @2026-01-15`), and a server-filtered/paginated List view.
- **Dashboard & Weekly Review (`/review`)**: Today & next-7-days action list, SVG conversion funnel and weekly velocity charts, onboarding checklist, and a deterministic 7-day Weekly Review with rule-based next-week focus.
- **DSA Tracker with Spaced Repetition (`/dsa`)**: Quick Log bar (`two sum lc easy #array 20m 2x help`), 7-step SRS scheduler (`1, 3, 7, 14, 30, 60, 120` days), keyboard-driven Today review session (`1`–`4`), year activity heatmap, and weak-topic insights.
- **Resume Vault & Browser ATS Matcher (`/resumes`)**: Plain-text resume versions, LCS line-diff comparison, application outcome tracking, and a 250+ skill ATS keyword matcher that runs locally in your browser.
- **Interview Prep (`/prep`)**: 60+ starter prompts across CS and behavioral topics with SRS review, a STAR story builder with live checks, and timed Mock Rounds.
- **Calendar (`/calendar`) & `.ics` Export**: Month grid with arrow-key navigation, accessible agenda, and a manual `.ics` file download (no subscription URLs).
- **Quick Capture Bookmarklet (`/capture`)**: Save job postings from any page into your wishlist without cross-site API calls or stored tokens.
- **CSV / JSON Import & Export**: Formula-safe CSV export, CSV import with column mapping and preview, and JSON backup import (`merge` or `replace`).
- **Command Palette (`Ctrl+K` / `Cmd+K`)**: Jump to any route, trigger quick actions, toggle light/ink themes, or search applications and problems.
- **Installable PWA**: Caches the static app shell and `/offline.html` for offline resilience. Authenticated `/api/*` data is never cached offline.

## Quick Start

### Prerequisites
- Node.js 18+ (CI tests on Node 20)
- MongoDB connection string (local MongoDB or MongoDB Atlas)

### 1. Install & Configure
```bash
npm install
npm --prefix client install
cp .env.example .env
```
Edit `.env` and set `MONGODB_URI` and a `JWT_SECRET` of at least 32 characters:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

### 2. Seed Demo Data (Optional, Non-Production)
```bash
npm run seed
```

### 3. Run in Development
```bash
# Terminal 1: Express API on port 5000
npm run dev

# Terminal 2: Vite React client on port 5173 (proxies /api to 5000)
npm run dev:client
```

### 4. Production Build & Start
```bash
npm run build
NODE_ENV=production npm start
```

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start Express API with `node --watch` |
| `npm run dev:client` | Start Vite dev server on port 5173 |
| `npm run build` | Install client deps and build `client/dist` |
| `npm start` | Start production server (serves API + `client/dist`) |
| `npm test` | Run server test suite (`node:test` + `mongodb-memory-server`) |
| `npm run test:client` | Run client test suite (`vitest`) |
| `npm run test:all` | Run both server and client test suites |
| `npm run size` | Print `client/dist` chunk sizes and enforce 220 kB gzip main chunk budget |
| `npm run smoke` | Run end-to-end API smoke test across all modules |
| `npm run seed` | Populate realistic demo data (disabled when `NODE_ENV=production`) |

## Documentation

- [Architecture](docs/ARCHITECTURE.md) — topology, data models, and request lifecycle
- [API Reference](docs/API.md) — all endpoints, query params, and payloads
- [Security Model](docs/SECURITY.md) — cookie auth, CSRF, rate limits, token versioning, and honest limits (including no email password recovery)
- [Architecture Decisions](docs/DECISIONS.md) — 7 concise design decision records
- [Deployment Guide](docs/DEPLOY.md) — Render (`render.yaml`) and MongoDB Atlas setup
- [Accessibility Checklist](docs/ACCESSIBILITY.md) — keyboard, ARIA, focus management, and verification scope
- [Changelog](CHANGELOG.md) | [Contributing](CONTRIBUTING.md) | [Security Policy](SECURITY.md)

## License

[MIT](LICENSE)
