# LaunchPad

A secure placement and internship command center for students, built with React, Express, and MongoDB.

## Vision & Phases

LaunchPad is being built in phases to give students a single command center for managing their job search, DSA practice, and interview preparation:

- **Phase 1 (Complete):** Secure Express + MongoDB backend with httpOnly JWT cookie auth, CSRF header protection, applications CRUD, stage history & funnel analytics, upcoming deadlines, data export, account deletion, automated tests, and CI.
- **Phase 2 (Complete):** Swiss-utility React 18 + Vite client with Kanban board (pointer drag-and-drop + keyboard moves + optimistic UI with Undo), quick add parser bar, right-side detail sheet (`Details`, `Timeline`, `Contacts`, `Notes` autosave), filterable list view, SVG dashboard charts, and light/dark ink themes.
- **Phase 3 (Complete):** DSA problem tracker with spaced repetition (`Today` revision session, `Problems` table & detail sheet, `Insights` 365-day heatmap, streaks, topic weakness analysis, difficulty/weekly charts), quick log bar with duplicate handling, and weekly application/problem goals.
- **Phase 4 (Current):** Resume vault (plain-text versions, LCS line diff comparison, resume performance rates), browser-only ATS keyword matcher, application interview rounds, and Interview Prep (`Practice` spaced repetition, 88-question starter bank, `Stories` STAR editor with live checklist, and timed `Mock` rounds).
- **Phase 5:** Polish, observability, and production deployment.

## Architecture

```text
+---------------------------+        HTTP / JSON + Cookie        +---------------------------+
|   React 18 + Vite Client  |  <------------------------------>  |   Express API (/api/*)    |
|   (client/src, Port 5173  |   X-Requested-With: launchpad      |   Helmet, CSRF, Zod,      |
|    or served from /dist)  |   httpOnly SameSite=Lax JWT        |   Rate Limiter, Mongoose  |
|   + Browser ATS Matcher   |                                    +-------------+-------------+
+---------------------------+                                                  |
                                                                               v
                                                                 +---------------------------+
                                                                 |       MongoDB Atlas       |
                                                                 |  Users, Apps, Problems,   |
                                                                 |  Resumes, Prep & Mocks    |
                                                                 +---------------------------+
```

## Features So Far

- **Accounts, Goals & Cookie Auth:** Signup, login, logout, current user (`/api/auth/me`), weekly goals (`PATCH /api/me/goals`), protected routes with post-login redirect, full JSON data export (`/api/export`), and password-verified cascade account deletion (`/api/me`).
- **Kanban Board, List & Detail Sheet:** 7 status columns, pointer DnD, keyboard moves (`Alt+Left`/`Alt+Right`), 6-second Undo, server-filtered List view, and a right-side `<dialog>` sheet with `Details` (linked vault resume + job description), `Rounds` (up to 10 interview rounds), `Timeline`, `Contacts`, and `Notes` autosave.
- **Dashboard:** "Today & next 7 days" panel surfacing DSA reviews due, upcoming interview rounds, overdue follow-ups, and deadlines, plus funnel & weekly SVG charts.
- **DSA Tracker (`/dsa`):** Quick log bar (`p`), `Today` spaced-repetition session (`1`–`4`), `Problems` table & detail sheet, and `Insights` 365-day heatmap, streaks, and topic weakness table.
- **Resume Vault & ATS Matcher (`/resumes`):**
  - Store up to 30 plain-text resume versions (set default, duplicate, delete without deleting linked applications).
  - Side-by-side LCS line diff (`Compare` tab) with `+` / `-` markers and labels.
  - `Performance` tab showing OA, interview, and offer rates once a resume has at least 5 linked applications.
  - `ATS Match` tab running **100% in the browser** with optional report saving (`POST /api/applications/:id/match-reports`).
- **Interview Prep (`/prep`):**
  - `Practice`: Spaced-repetition queue for interview questions using the shared scheduler, with `1`–`4` grading, optional 2-minute timer, and `Show my answer`.
  - `Questions`: Searchable/filterable bank (up to 1,000) with idempotent import of 88 original prompt-only starter questions across 11 categories.
  - `Stories`: STAR story editor (up to 50) with live checklist (including numeric Result check), competency chips, and question linking.
  - `Mock`: Draws 1 behavioral, 2 technical, and 1 project question at random, runs a countdown timer, collects notes & 1–4 self-grades, and saves history (latest 100).

## How the ATS Matcher Works (and Its Limits)

The ATS matcher in `client/src/lib/ats/` runs **entirely in your browser**; nothing is sent to the server unless you click **Save report to application**.

1. **Linear-time tokenization:** Handles tech tokens like `c++`, `c#`, `.net`, `node.js`, `next.js`, and `ci/cd` without backtracking regexes, capping inputs at 50,000 characters.
2. **Skills dictionary + phrases:** Matches 260+ canonical skills and aliases (e.g. `js` -> `javascript`, `k8s` -> `kubernetes`, `postgres` -> `postgresql`, `ml` -> `machine learning`) across 7 categories, plus frequent 1–3 word phrases from the job description.
3. **Weighted scoring:** Keywords in `Required / Must have / Qualifications` sections receive `×3` weight, `Preferred / Nice to have / Bonus` receive `×1.5`, and general sections receive `×1`, multiplied by a logarithmic frequency bonus capped at `×2`.
4. **Format checks:** Checks standard section headings (`Education`, `Skills`, `Experience`, `Projects`), email presence, GitHub/LinkedIn link, action-verb bullets, numeric metrics, and plain-text length.
5. **Honest limits:** Job descriptions under 30 tokens return a notice instead of a score; resumes under 100 characters show a warning. Tailoring ideas remind you to add missing skills **only if you genuinely have them**—never invent experience. Keyword coverage is only an estimate; real ATS systems and human reviewers evaluate context, projects, and impact differently.

## Spaced Repetition Rules

Both **DSA Problems** and **Prep Questions** share the 7-step schedule **`[1, 3, 7, 14, 30, 60, 120]` days**:

- **Again (`1`):** Resets to step `0`, increments lapses, due in **`1` day**.
- **Hard (`2`):** Keeps current step, due in **`max(1, round(STEPS[step] * 0.6))` days**.
- **Good (`3`):** Advances `1` step (capped at step `6` / `120` days).
- **Easy (`4`):** Advances `2` steps (capped at step `6` / `120` days).

## API Reference (Phase 4 Endpoints)

All mutating requests require `X-Requested-With: launchpad` and `Content-Type: application/json` when sending a body. All endpoints require authentication via the `httpOnly` JWT cookie; another user's resource always returns `404`.

| Method & Path | Description |
| --- | --- |
| `GET`, `POST /api/resumes` | List resumes or create a plain-text resume (limit 30, unique name case-insensitively). |
| `GET`, `PATCH`, `DELETE /api/resumes/:id` | Get, update (including `isDefault`), or delete a resume (nulls `resumeId` on applications). |
| `POST /api/resumes/:id/duplicate` | Duplicate a resume with a unique `(Copy)` name. |
| `GET /api/resumes/compare?a=&b=` | LCS line diff between two owned resumes (capped at 1,500 lines per side). |
| `GET /api/resumes/performance` | Per-resume application count and OA/interview/offer rates (shown when ≥5 applications). |
| `POST /api/applications/:id/match-reports` | Save an ATS match report (`resumeId`, `score`, `missingTop`; keeps last 5). |
| `POST`, `PATCH`, `DELETE /api/applications/:id/rounds/:roundId` | Manage interview rounds on an application (up to 10; surfaced in `/api/applications/upcoming`). |
| `GET`, `POST /api/questions` | List (`q`, `category`, `difficulty`, `tag`, `starred`, `due`, pagination) or create a question (limit 1,000). |
| `GET`, `PATCH`, `DELETE /api/questions/:id` | Get, update, or delete a question. |
| `GET /api/questions/due?on=YYYY-MM-DD` | Due/overdue questions (max 50) with interval previews. |
| `POST /api/questions/:id/review` | Grade a question `{ grade, on }` using the shared SRS scheduler. |
| `POST /api/questions/starter/import` | Idempotently import 88 original prompt-only starter questions. |
| `GET`, `POST /api/stories` | List or create STAR stories (limit 50; `linkedQuestionIds` ownership-checked). |
| `GET`, `PATCH`, `DELETE /api/stories/:id` | Get, update, or delete a STAR story. |
| `GET`, `POST /api/mock-rounds` | List (latest 100) or save a timed mock round (60–7200s, 1–12 items). |
| `GET`, `DELETE /api/mock-rounds/:id` | Get or delete a saved mock round. |

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `/` or `n` | Focus quick add bar (applications) |
| `p` | Go to DSA and focus quick log bar |
| `b` | Go to Board |
| `l` | Go to List |
| `d` | Go to Dashboard |
| `1` – `4` | Grade current DSA or Prep review (`Again`, `Hard`, `Good`, `Easy`) |
| `Alt + Left` / `Alt + Right` | Move focused application card to neighbouring column |
| `?` | Open keyboard shortcuts dialog |
| `Esc` | Close open dialog or detail sheet |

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
   Seeds `demo@launchpad.dev` with 25 applications (with rounds & job descriptions), 40 DSA problems, 3 resumes, 24 starter questions, and 6 STAR stories.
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
| `npm run seed` | Seed demo user with applications, DSA problems, resumes, questions, and stories |

## Roadmap

- **Phase 5:** Polish, observability, and production deployment

## Author

**Divya Mishra** — GitHub: [@divyamishra123786-glitch](https://github.com/divyamishra123786-glitch)
