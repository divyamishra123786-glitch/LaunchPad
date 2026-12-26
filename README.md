# LaunchPad

A secure placement and internship command center for students, built with React, Express, and MongoDB.

## Vision & Phases

LaunchPad is being built in phases to give students a single command center for managing their job search, DSA practice, and interview preparation:

- **Phase 1 (Complete):** Secure Express + MongoDB backend with httpOnly JWT cookie auth, CSRF header protection, applications CRUD, stage history & funnel analytics, upcoming deadlines, data export, account deletion, automated tests, and CI.
- **Phase 2 (Complete):** Swiss-utility React 18 + Vite client with Kanban board (pointer drag-and-drop + keyboard moves + optimistic UI with Undo), quick add parser bar, right-side detail sheet (`Details`, `Timeline`, `Contacts`, `Notes` autosave), filterable list view, SVG dashboard charts, and light/dark ink themes.
- **Phase 3 (Current):** DSA problem tracker with spaced repetition (`Today` revision session, `Problems` table & detail sheet, `Insights` 365-day heatmap, streaks, topic weakness analysis, difficulty/weekly charts), quick log bar with duplicate handling, and weekly application/problem goals.
- **Phase 4:** Resume vault with keyword matcher and interview prep notes.
- **Phase 5:** Polish, observability, and production deployment.

## Architecture

```text
+---------------------------+        HTTP / JSON + Cookie        +---------------------------+
|   React 18 + Vite Client  |  <------------------------------>  |   Express API (/api/*)    |
|   (client/src, Port 5173  |   X-Requested-With: launchpad      |   Helmet, CSRF, Zod,      |
|    or served from /dist)  |   httpOnly SameSite=Lax JWT        |   Rate Limiter, Mongoose  |
+---------------------------+                                    +-------------+-------------+
                                                                               |
                                                                               v
                                                                 +---------------------------+
                                                                 |       MongoDB Atlas       |
                                                                 |  Users, Apps & Problems   |
                                                                 +---------------------------+
```

## Features So Far

- **Accounts, Goals & Cookie Auth:** Signup, login, logout, current user (`/api/auth/me`), weekly goals (`PATCH /api/me/goals`), protected routes with post-login redirect, JSON data export including applications and DSA problems (`/api/export`), and password-verified cascade account deletion (`/api/me`).
- **Quick Add Bar (Applications):** Single-input parser in the top bar (focus with `/` or `n`) with live preview and validation.
- **Kanban Board:** 7 status columns (`wishlist`, `applied`, `oa`, `interview`, `offer`, `rejected`, collapsed `withdrawn`), 50-card pagination per column, pointer-event drag-and-drop (mouse & 250ms touch long-press), keyboard `Alt+Left`/`Alt+Right` + `Move to` menu, `aria-live` announcements, optimistic updates with rollback, and 6-second Undo toast.
- **Detail Sheet & Add Modal:** Right-side `<dialog>` sheet with `Details` (PATCH with unsaved-changes guard), `Timeline`, `Contacts` (up to 20), and `Notes` (debounced autosave), plus a full Add Application modal.
- **List View:** Server-filtered, sorted, and paginated table (stacks into cards on phones) with debounced search, status chips, priority, tag, job type, and deadline range filters.
- **Dashboard:** "Today & next 7 days" panel showing DSA reviews due (linking to `/dsa`) plus overdue follow-ups and deadlines, large stat numerals, inline SVG conversion funnel (`applied -> oa -> interview -> offer`) with screen reader summary, 8-week creation bar chart, and average days to next stage.
- **DSA Tracker (`/dsa`):**
  - **Quick Log Bar:** Focus with `p`. Parses title, platform codes (`lc`, `gfg`, `cf`, `hr`), difficulty (`e`/`m`/`h` or full words), `#topics`, time spent (`20m`, `1h30m`), attempts (`2x`), outcome (`help`, `tried`), and pasted problem URLs (auto-filling platform and slug title). Handles `409 DUPLICATE_PROBLEM` with in-page `Open existing` / `Add anyway` actions.
  - **Today Tab:** Keyboard-driven spaced repetition session (`1`–`4` grades, `Show my notes` reveal, server-computed interval previews, session progress, end-of-session summary, weekly goal bar, and problems logged today).
  - **Problems Tab:** Server-filtered, sorted, and paginated table (stacked rows on phones) with a detail sheet to edit fields, inspect review history, reset the review schedule, or delete a problem.
  - **Insights Tab:** Inline SVG 53×7 year activity heatmap (focusable cells with tooltips and screen-reader summary), huge current/longest streak numerals, difficulty split & average time chart, 8-week solved bar chart, weekly goal bars, and topic table marking weak topics with `Needs work`.
- **Settings & Themes:** Light (`#ffffff`) and dark ink (`#0b0b0c`) themes with `prefers-color-scheme` detection, weekly goals form (0–100), JSON export, honest privacy summary, and account deletion.

## Spaced Repetition Rules

Every problem uses a fixed 7-step schedule: **`[1, 3, 7, 14, 30, 60, 120]` days**.

- **When first logged:**
  - `solved` or `solved-with-help` starts at step `0` and is due tomorrow (`solvedOn + 1 day`).
  - `attempted` starts at step `0` and is due on `solvedOn` itself.
- **During a review (grades `1`–`4`):**
  - **Again (`1`):** Resets to step `0`, adds `1` to lapses, and schedules the next review in **`1` day**.
  - **Hard (`2`):** Keeps the current step and schedules the next review in **`max(1, round(STEPS[step] * 0.6))` days**.
  - **Good (`3`):** Moves up `1` step (capped at step `6` / `120` days).
  - **Easy (`4`):** Moves up `2` steps (capped at step `6` / `120` days).
- **Reset schedule:** Returns the problem to step `0`, resets lapses to `0`, and schedules the next review for tomorrow.
- **Streaks & dates:** Day-level dates use plain local `YYYY-MM-DD` strings (no timezone shift). The server accepts client `on` dates within ±1 day of the server UTC date. A day counts toward your streak if you logged at least one solve or review; your current streak stays alive through yesterday if today has no activity yet.

## Quick Add Syntax (Applications)

Type directly into the top bar and press **Enter** to create a `wishlist` card:

| Token | Meaning | Example |
| --- | --- | --- |
| `Company - Role` or `Company — Role` | Company and role | `Acme - SDE Intern` |
| `Role @ Company` | Role and company | `Backend Intern @ Vercel` |
| `#tag` | Lowercase tag (up to 10) | `#remote #backend` |
| `!low`, `!medium`, `!high` | Priority | `!high` |
| `@YYYY-MM-DD` | Exact deadline | `@2026-01-15` |
| `@+Nd` | Relative deadline in N days | `@+7d` |
| `@fri`, `@monday`, etc. | Next weekday deadline | `@fri` |

Example:
```text
Acme - SDE Intern #remote #backend !high @2026-01-15
```

## Quick Log Syntax (DSA Problems)

Type into the DSA quick log bar (press **`p`** from anywhere) and press **Enter**:

| Token | Meaning | Example |
| --- | --- | --- |
| Plain words | Problem title | `two sum` |
| `lc`, `gfg`, `cf`, `hr`, `other` | Platform code (or full name) | `lc`, `codeforces` |
| `e`, `m`, `h` | Difficulty (`easy`, `medium`, `hard`) | `easy`, `h` |
| `#topic` | Lowercase topic tag (up to 8) | `#array #hashmap` |
| `20m`, `1h30m`, `2h` | Time spent (0–600 min) | `25m`, `1h15m` |
| `2x` | Attempts (1–50) | `3x` |
| `help` / `tried` | Outcome (`solved-with-help` / `attempted`; default `solved`) | `help` |
| `https://...` | Problem URL (auto-fills platform & title from slug) | `https://leetcode.com/problems/merge-k-sorted-lists/` |

Examples:
```text
two sum lc easy #array #hashmap 20m 2x help
https://leetcode.com/problems/coin-change/ m #dp 35m tried
boredom cf medium #dp 1h30m
```

## API Reference (Phase 3 Endpoints)

All mutating requests require header `X-Requested-With: launchpad` and `Content-Type: application/json` when sending a body. All endpoints require authentication via the `httpOnly` JWT cookie; another user's resource always returns `404`.

| Method & Path | Description |
| --- | --- |
| `POST /api/dsa/problems` | Create a problem (limit 5000/user). Duplicate `(platform, normalizedTitle)` returns `409 DUPLICATE_PROBLEM` with `existingId` unless `allowDuplicate: true`. |
| `GET /api/dsa/problems` | List problems with `q` (title & notes, regex-escaped, max 100 chars), `platform`, `difficulty`, `topic`, `outcome`, `solvedFrom`, `solvedTo`, `due=true&on=YYYY-MM-DD`, `sort` (`solvedOn`, `title`, `nextReview`, `difficulty`), `order`, `page`, `limit` (max 100). |
| `GET /api/dsa/problems/:id` | Fetch a single problem owned by the user. |
| `PATCH /api/dsa/problems/:id` | Update editable problem fields (rejects `review` fields). |
| `DELETE /api/dsa/problems/:id` | Delete a problem. |
| `POST /api/dsa/problems/:id/review` | Grade a review `{ grade, on }` (`again`, `hard`, `good`, `easy`), append to `reviewHistory` (capped at 100), and return `{ problem, intervalDays }`. |
| `POST /api/dsa/problems/:id/reset-review` | Reset `step` and `lapses` to `0` and schedule next review for tomorrow. |
| `GET /api/dsa/due?on=YYYY-MM-DD` | Return due/overdue problems (max 50) ordered by `daysOverdue` desc then difficulty desc, with `intervals` previews, `dueCount`, and `overdueCount`. |
| `GET /api/dsa/insights?on=YYYY-MM-DD` | Return 365-day `dailyCounts`, `currentStreak`, `longestStreak`, totals by difficulty/platform/outcome, `topicTable`, `weakTopics` (≥3 problems, sorted by lapse rate then avg time), `avgTimeByDifficulty`, `solvedPerWeek` (8 weeks starting Monday), and `weeklyGoalProgress`. |
| `PATCH /api/me/goals` | Update `{ weeklyApplications, weeklyProblems }` (integers 0–100). Also returned by `GET /api/auth/me`. |

Existing Phase 1 endpoints: `GET /health`, `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `GET /api/export` (now includes `problems`), `DELETE /api/me` (now deletes `problems`), and `/api/applications/*`.

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `/` or `n` | Focus quick add bar (applications) |
| `p` | Go to DSA and focus quick log bar |
| `b` | Go to Board |
| `l` | Go to List |
| `d` | Go to Dashboard |
| `1` – `4` | Grade current DSA review (`Again`, `Hard`, `Good`, `Easy`) |
| `Alt + Left` / `Alt + Right` | Move focused application card to neighbouring column |
| `?` | Open keyboard shortcuts dialog |
| `Esc` | Close open dialog or detail sheet |

## Tech Stack

- **Frontend:** React 18, Vite, `react-router-dom`, `lucide-react`, plain CSS (`Hanken Grotesk` & `DM Mono`)
- **Backend:** Node.js 18+, Express (CommonJS), MongoDB with Mongoose
- **Security & Validation:** `zod`, `bcryptjs` (cost 12), `jsonwebtoken`, `cookie-parser`, `helmet`, `express-rate-limit`, `dotenv`
- **Testing:** `node:test`, `supertest`, `mongodb-memory-server` (server); `vitest`, `@testing-library/react`, `jsdom` (client)

## How to Run

1. **Install dependencies:**
   ```bash
   npm install
   npm --prefix client install
   ```
2. **Configure `.env`:** Copy `.env.example` to `.env`, set `MONGODB_URI`, and generate `JWT_SECRET`:
   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```
3. **Seed demo data (optional):**
   ```bash
   npm run seed
   ```
   Creates `demo@launchpad.dev` with 25 applications, 40 DSA problems with review histories, and default weekly goals.
4. **Development (run in two terminals):**
   ```bash
   npm run dev         # Express API on http://localhost:5000
   npm run dev:client  # Vite dev server on http://localhost:5173 (proxies /api)
   ```
5. **Production build & start:**
   ```bash
   npm run build
   NODE_ENV=production npm start
   ```

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start Express API with `node --watch` |
| `npm run dev:client` | Start Vite dev server on port 5173 |
| `npm run build` | Install client dependencies and build `client/dist` |
| `npm start` | Start Express server (serves `client/dist` when `NODE_ENV=production`) |
| `npm test` | Run server test suite |
| `npm run test:client` | Run client Vitest suite |
| `npm run test:all` | Run both server and client test suites |
| `npm run seed` | Seed demo user (`demo@launchpad.dev`), 25 applications, and 40 DSA problems |

## Deployment on Render

1. Create a new **Web Service** on Render connected to this repository.
2. Set **Build Command** to:
   ```bash
   npm install && npm run build
   ```
3. Set **Start Command** to:
   ```bash
   npm start
   ```
4. Add environment variables in Render: `MONGODB_URI`, `JWT_SECRET`, `NODE_ENV=production`, `TRUST_PROXY=1`.
5. In **MongoDB Atlas -> Network Access**, allow Render's outbound IPs (or `0.0.0.0/0` if using dynamic IPs on free tiers).
6. Note: Render's free Web Service tier sleeps after 15 minutes of inactivity, so the first request after idle may take ~30–50 seconds to wake up.

## Roadmap

- **Phase 4:** Resume vault with keyword matcher and interview prep
- **Phase 5:** Polish, monitoring, and deployment

## Author

**Divya Mishra** — GitHub: [@divyamishra123786-glitch](https://github.com/divyamishra123786-glitch)
