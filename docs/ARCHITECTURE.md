# LaunchPad Architecture

## High-Level Topology

```
+-------------------------------------------------------------------+
| Browser (React 18 + Vite SPA, Swiss Utility UI)                   |
|  - Routes: Board (/), List (/list), Dashboard (/dashboard),       |
|    DSA (/dsa), Resumes (/resumes), Prep (/prep),                  |
|    Calendar (/calendar), Review (/review), Capture (/capture),    |
|    Settings (/settings)                                           |
|  - Browser-only modules: ATS Matcher, CSV Parser, .ics Generator  |
|  - PWA Service Worker (app shell + /offline.html; NEVER /api/*)   |
+---------------------------------+---------------------------------+
                                  |
         HTTPS + httpOnly Cookie  |  Header: X-Requested-With: launchpad
         SameSite=Lax             |  Content-Type: application/json
                                  v
+-------------------------------------------------------------------+
| Express Server (server/src/app.js)                                |
|  - Helmet CSP, requestLogger (UUID X-Request-Id), cookieParser    |
|  - JSON body limits (10kb default, 200kb bulk, 2mb /api/import)   |
|  - CSRF guard (X-Requested-With + JSON Content-Type)              |
|  - Auth middleware (JWT + tokenVersion check) + per-user write    |
|    rate limiter (120/min) + Zod request validation                |
|  - Routes: /api/auth, /api/applications, /api/dsa, /api/resumes,  |
|    /api/questions, /api/stories, /api/mock-rounds, /api/calendar, |
|    /api/export, /api/import, /api/me, /health                     |
+---------------------------------+---------------------------------+
                                  |
                                  v  Mongoose ODM
+-------------------------------------------------------------------+
| MongoDB                                                           |
|  Collections: users, applications, problems, resumes, questions,  |
|               stories, mockrounds                                 |
+-------------------------------------------------------------------+
```

## Data Model Summary

- **User**: `name`, `email` (unique lowercase), `passwordHash` (`select: false`, bcrypt cost 12), `tokenVersion` (incremented on password change / logout-all), `goals { weeklyApplications, weeklyProblems }`.
- **Application**: scoped to `userId`. Tracks `company`, `role`, `status`, `priority`, `tags`, `deadline`, `appliedAt`, `nextFollowUpAt`, `resumeId` (nullable ref to `Resume`), `jobDescription`, `matchReports` (latest 5), `rounds` (up to 10), `contacts` (up to 20), `stageHistory`, `notes`.
- **Problem**: scoped to `userId`. Tracks `title`, `platform`, `difficulty`, `topics`, `solvedOn` (`YYYY-MM-DD`), `outcome`, `review { step, nextReviewOn, lapses, lastReviewedOn }`, `reviewHistory` (max 100).
- **Resume**: scoped to `userId`. Plain-text resume (`content` up to 30,000 chars), unique `name` per user (case-insensitive), `isDefault`, `tags`.
- **Question**: scoped to `userId`. Prompt, `category`, `difficulty`, user's own `answer`, `source` (`starter` or `custom`), `starterId`, SRS `review` state, `practiceHistory`.
- **Story**: scoped to `userId`. STAR fields (`situation`, `task`, `action`, `result`), `competencies`, `linkedQuestionIds` (ownership-checked).
- **MockRound**: scoped to `userId`. `startedAt`, `durationSec`, `items` (1–12 questions with self-grade and notes).

## Request Flow

1. Client sends a request through `client/src/api/client.js` with `credentials: 'include'` and `X-Requested-With: launchpad`.
2. `requestLogger` assigns `req.id` and sets `X-Request-Id`.
3. `csrfProtection` enforces `X-Requested-With: launchpad` and `application/json` on `POST`/`PUT`/`PATCH`/`DELETE` requests.
4. `requireAuth` verifies the JWT cookie, checks `user.tokenVersion`, and runs the 120/min per-user write rate limiter.
5. `validate` parses `body`, `query`, and `params` with strict Zod schemas (rejecting unknown keys and operator objects).
6. Route handler executes a `userId`-scoped Mongoose query; missing or foreign resources return `404`.
7. Central error handler formats all errors as `{ error: { code, message } }`.
