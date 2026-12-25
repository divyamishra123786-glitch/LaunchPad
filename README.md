# LaunchPad

A secure placement and internship command center for students, built with React, Express, and MongoDB.

## Vision & Phases

LaunchPad is being built in phases to give students a single command center for managing their job search, DSA practice, and interview preparation:

- **Phase 1 (Complete):** Secure Express + MongoDB backend with httpOnly JWT cookie auth, CSRF header protection, applications CRUD, stage history & funnel analytics, upcoming deadlines, data export, account deletion, automated tests, and CI.
- **Phase 2 (Current):** Swiss-utility React 18 + Vite client with Kanban board (pointer drag-and-drop + keyboard moves + optimistic UI with Undo), quick add parser bar, right-side detail sheet (`Details`, `Timeline`, `Contacts`, `Notes` autosave), filterable list view, SVG dashboard charts, and light/dark ink themes.
- **Phase 3:** DSA problem tracker with spaced repetition.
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
                                                                 |  Users & Applications DB  |
                                                                 +---------------------------+
```

## Features So Far

- **Accounts & Cookie Auth:** Signup, login, logout, current user (`/api/auth/me`), protected routes with post-login redirect, JSON data export (`/api/export`), and password-verified account deletion (`/api/me`).
- **Quick Add Bar:** Single-input parser in the top bar (focus with `/` or `n`) with live preview and validation.
- **Kanban Board:** 7 status columns (`wishlist`, `applied`, `oa`, `interview`, `offer`, `rejected`, collapsed `withdrawn`), 50-card pagination per column, pointer-event drag-and-drop (mouse & 250ms touch long-press), keyboard `Alt+Left`/`Alt+Right` + `Move to` menu, `aria-live` announcements, optimistic updates with rollback, and 6-second Undo toast.
- **Detail Sheet & Add Modal:** Right-side `<dialog>` sheet with `Details` (PATCH with unsaved-changes guard), `Timeline`, `Contacts` (up to 20), and `Notes` (debounced autosave), plus a full Add Application modal.
- **List View:** Server-filtered, sorted, and paginated table (stacks into cards on phones) with debounced search, status chips, priority, tag, job type, and deadline range filters.
- **Dashboard:** "Today & next 7 days" panel (overdue follow-ups first), large stat numerals, inline SVG conversion funnel (`applied -> oa -> interview -> offer`) with screen reader summary, 8-week creation bar chart, and average days to next stage.
- **Settings & Themes:** Light (`#ffffff`) and dark ink (`#0b0b0c`) themes with `prefers-color-scheme` detection, JSON export, privacy summary, and account deletion.

## Quick Add Syntax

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

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `/` or `n` | Focus quick add bar |
| `b` | Go to Board |
| `l` | Go to List |
| `d` | Go to Dashboard |
| `Alt + Left` / `Alt + Right` | Move focused card to neighbouring column |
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
| `npm run seed` | Seed demo user (`demo@launchpad.dev`) and 25 applications |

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

- **Phase 3:** DSA problem tracker with spaced repetition
- **Phase 4:** Resume vault with keyword matcher and interview prep
- **Phase 5:** Polish, monitoring, and deployment

## Author

**Divya Mishra** — GitHub: [@divyamishra123786-glitch](https://github.com/divyamishra123786-glitch)
