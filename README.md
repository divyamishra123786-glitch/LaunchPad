# LaunchPad

A secure placement and internship command center backend for students.

## Vision & Phases

LaunchPad is being built in phases to give students a single command center for managing their job search, DSA practice, and interview preparation:

- **Phase 1 (Current):** Secure Express + MongoDB backend foundation with cookie-based JWT authentication, full job Applications tracking, stage history & funnel analytics, upcoming deadlines/follow-ups, data export, account deletion, automated tests, and CI.
- **Phase 2:** React client and interactive Kanban board for application stages.
- **Phase 3:** DSA problem tracker with spaced repetition.
- **Phase 4:** Resume vault with keyword matcher and interview prep notes.
- **Phase 5:** Polish, observability, and production deployment.

## Features So Far (Phase 1)

- **Accounts & Cookie Auth:** Signup, login, logout, current user (`/api/auth/me`), full JSON data export (`/api/export`), and password-verified account deletion (`/api/me`).
- **Applications Tracker:** Create, list, search, filter, sort, paginate, partially update, and delete job applications.
- **Stage History & Transitions:** Automatic initial `stageHistory` entry, dedicated `POST /api/applications/:id/status` endpoint that rejects same-status updates and sets `appliedAt` once.
- **Contacts Management:** Add and remove embedded recruiter/referral contacts per application (capped at 20 per application).
- **Upcoming Deadlines & Follow-ups:** Surface deadlines and follow-ups due in the next `N` days plus overdue follow-ups.
- **Stats & Funnel Analytics:** Counts by status, conversion funnel (`applied -> oa -> interview -> offer`) with safe zero handling, average days from `applied` to first later stage, 8-week creation trend, and top 5 tags.
- **Seed Script:** `npm run seed` populates a demo account with 25 realistic applications (blocked when `NODE_ENV=production`).

## Tech Stack

- **Runtime:** Node.js 18+ (tested on Node 20 in CI)
- **Framework:** Express (CommonJS)
- **Database:** MongoDB with Mongoose
- **Validation & Security:** `zod`, `bcryptjs`, `jsonwebtoken`, `cookie-parser`, `helmet`, `express-rate-limit`, `dotenv`
- **Testing:** Built-in `node:test` + `node:assert`, `supertest`, `mongodb-memory-server`

## Security Design

### What Is Protected & How

- **Password Storage:** Hashed with `bcryptjs` (cost factor 12). `passwordHash` has `select: false` and is stripped in Mongoose `toJSON`/`toObject` transforms.
- **Session Cookies:** JWTs (7-day expiry) are stored in `httpOnly`, `SameSite=Lax` cookies (`Secure` when `NODE_ENV=production`). Server refuses to start if `JWT_SECRET` is missing or `< 32` characters, or if `MONGODB_URI` is missing.
- **CSRF Protection:** All state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) under `/api` require `X-Requested-With: launchpad`, and `Content-Type: application/json` whenever a body is present; otherwise `403 CSRF_ERROR` is returned.
- **Input Validation & Injection Prevention:** All `body`, `query`, and `params` are validated with strict `zod` schemas (`.strict()`, trimmed strings, max lengths, enums, 24-hex ObjectIds). Objects/operators where strings are expected (e.g. `{"$gt": ""}`) are rejected with `400`. Search text (`q`) is capped at 100 characters and regex-escaped before building a `RegExp`.
- **Ownership Isolation:** Every application query is scoped to `userId: req.user._id`. Accessing another user's resource returns `404`, never `403`.
- **Brute-Force & Enumeration Defense:** Login and signup are rate-limited to 10 attempts per 15 minutes per IP (`429 RATE_LIMITED`). Login returns a generic `"Invalid email or password"` message and runs a dummy `bcrypt.compare` when the email does not exist.
- **Hardening & Resource Caps:** `helmet` security headers, `10kb` JSON body limit, configurable `TRUST_PROXY`, central error handler with uniform `{ error: { code, message } }` format (no stack traces leaked), and per-user limits (max 2000 applications, max 20 contacts/application, max 5000 chars for notes).

### Honest Current Limits

- **No email verification yet:** Signup trusts the submitted email address format without sending a verification link.
- **No password reset flow yet:** Forgotten passwords cannot be reset via email in Phase 1.
- **In-memory rate limiting:** `express-rate-limit` uses the default in-memory store, which resets on server restart and is per-process.

## API Reference

> **Note:** All `POST`, `PUT`, `PATCH`, and `DELETE` requests to `/api/*` must include `X-Requested-With: launchpad` (and `Content-Type: application/json` when sending a JSON body).

### Health

#### `GET /health`
Response (`200 OK`):
```json
{
  "status": "ok",
  "db": "connected",
  "timestamp": "2026-12-25T10:00:00.000Z"
}
```

### Auth & Account

#### `POST /api/auth/signup`
Request:
```json
{
  "name": "Alex Rivera",
  "email": "alex@example.com",
  "password": "Password123"
}
```
Response (`201 Created`):
```json
{
  "user": {
    "_id": "676b1234567890abcdef1234",
    "name": "Alex Rivera",
    "email": "alex@example.com",
    "createdAt": "2026-12-25T10:00:00.000Z",
    "updatedAt": "2026-12-25T10:00:00.000Z"
  }
}
```

#### `POST /api/auth/login`
Request:
```json
{
  "email": "alex@example.com",
  "password": "Password123"
}
```
Response (`200 OK`):
```json
{
  "user": {
    "_id": "676b1234567890abcdef1234",
    "name": "Alex Rivera",
    "email": "alex@example.com"
  }
}
```

#### `POST /api/auth/logout`
Response (`200 OK`):
```json
{
  "message": "Logged out"
}
```

#### `GET /api/auth/me`
Response (`200 OK`):
```json
{
  "user": {
    "_id": "676b1234567890abcdef1234",
    "name": "Alex Rivera",
    "email": "alex@example.com"
  }
}
```

#### `GET /api/export`
Downloads all user profile data and applications as `launchpad-export.json`.
Response (`200 OK`, `Content-Disposition: attachment; filename="launchpad-export.json"`):
```json
{
  "exportedAt": "2026-12-25T10:00:00.000Z",
  "user": { "_id": "...", "name": "Alex Rivera", "email": "alex@example.com" },
  "applications": []
}
```

#### `DELETE /api/me`
Deletes the authenticated user and all of their applications after password verification.
Request:
```json
{
  "password": "Password123"
}
```
Response (`200 OK`):
```json
{
  "message": "Account and all associated data deleted"
}
```

### Applications

#### `POST /api/applications`
Request:
```json
{
  "company": "Stripe",
  "role": "Software Engineer Intern",
  "jobType": "internship",
  "workMode": "hybrid",
  "location": "San Francisco, CA",
  "link": "https://stripe.com/jobs/123",
  "priority": "high",
  "tags": ["fintech", "backend"],
  "deadline": "2026-12-31T00:00:00.000Z"
}
```
Response (`201 Created`):
```json
{
  "application": {
    "_id": "676b9999567890abcdef5678",
    "company": "Stripe",
    "role": "Software Engineer Intern",
    "status": "wishlist",
    "stageHistory": [
      { "status": "wishlist", "at": "2026-12-25T10:00:00.000Z" }
    ]
  }
}
```

#### `GET /api/applications`
Query parameters: `q`, `status` (comma-separated), `priority`, `tag`, `jobType`, `deadlineBefore`, `deadlineAfter`, `sort` (`deadline`, `updated`, `created`, `company`), `order` (`asc`, `desc`), `page`, `limit` (max 100).

Response (`200 OK`):
```json
{
  "items": [],
  "page": 1,
  "limit": 20,
  "total": 0,
  "totalPages": 0
}
```

#### `GET /api/applications/upcoming?days=14`
Response (`200 OK`):
```json
{
  "days": 14,
  "items": [
    {
      "application": { "_id": "...", "company": "Stripe", "role": "SWE Intern" },
      "reason": "deadline",
      "dueAt": "2026-12-30T00:00:00.000Z",
      "daysLeft": 5,
      "overdue": false
    }
  ]
}
```

#### `GET /api/applications/stats`
Response (`200 OK`):
```json
{
  "total": 5,
  "byStatus": {
    "wishlist": 1,
    "applied": 1,
    "oa": 1,
    "interview": 1,
    "offer": 1,
    "rejected": 0,
    "withdrawn": 0
  },
  "funnel": {
    "counts": { "applied": 4, "oa": 3, "interview": 2, "offer": 1 },
    "conversions": {
      "appliedToOa": 75,
      "oaToInterview": 66.7,
      "interviewToOffer": 50,
      "appliedToOffer": 25
    }
  },
  "avgDaysFromAppliedToNextStage": 4,
  "createdPerWeek": [
    { "weekStart": "2026-11-02", "count": 0 }
  ],
  "topTags": [
    { "tag": "backend", "count": 5 }
  ]
}
```

#### `GET /api/applications/:id`
Response (`200 OK`): `{ "application": { ... } }`

#### `PATCH /api/applications/:id`
Partial update (`status` cannot be updated here).
Request:
```json
{
  "priority": "high",
  "compensation": "$60/hr"
}
```
Response (`200 OK`): `{ "application": { ... } }`

#### `DELETE /api/applications/:id`
Response (`200 OK`): `{ "message": "Application deleted" }`

#### `POST /api/applications/:id/status`
Request:
```json
{
  "status": "applied",
  "note": "Submitted via referral"
}
```
Response (`200 OK`): `{ "application": { ... } }`

#### `POST /api/applications/:id/contacts`
Request:
```json
{
  "name": "Jordan Lee",
  "role": "Technical Recruiter",
  "email": "jordan@stripe.example.com"
}
```
Response (`201 Created`): `{ "application": { ... } }`

#### `DELETE /api/applications/:id/contacts/:contactId`
Response (`200 OK`): `{ "application": { ... } }`

## Folder Structure

```text
LaunchPad/
├── .github/workflows/ci.yml
├── server/
│   ├── scripts/seed.js
│   ├── src/
│   │   ├── middleware/
│   │   │   ├── auth.js
│   │   │   ├── csrf.js
│   │   │   ├── errors.js
│   │   │   ├── rateLimit.js
│   │   │   └── validate.js
│   │   ├── models/
│   │   │   ├── Application.js
│   │   │   └── User.js
│   │   ├── routes/
│   │   │   ├── account.js
│   │   │   ├── applications.js
│   │   │   └── auth.js
│   │   ├── schemas/
│   │   │   ├── application.js
│   │   │   ├── auth.js
│   │   │   └── common.js
│   │   ├── utils/
│   │   │   ├── AppError.js
│   │   │   ├── cookies.js
│   │   │   ├── limits.js
│   │   │   ├── regex.js
│   │   │   └── stats.js
│   │   ├── app.js
│   │   ├── config.js
│   │   ├── db.js
│   │   └── server.js
│   └── tests/
│       ├── applications.test.js
│       ├── auth_security.test.js
│       ├── helpers.js
│       └── stats_ownership.test.js
├── .env.example
├── .gitignore
├── LICENSE
├── package.json
└── README.md
```

## How to Run

1. **Install Node.js:** Ensure Node.js 18+ (20 LTS recommended) is installed.
2. **Set up MongoDB Atlas (5 steps):**
   1. Create a free account/cluster at [MongoDB Atlas](https://www.mongodb.com/atlas).
   2. Choose the M0 Free Tier and create a cluster.
   3. Under **Database Access**, create a database user with read/write permissions.
   4. Under **Network Access**, allow your IP address (or `0.0.0.0/0` for development).
   5. Click **Connect -> Drivers** and copy your connection string (`mongodb+srv://...`).
3. **Create `.env`:** Copy `.env.example` to `.env` and fill in `MONGODB_URI`.
4. **Generate `JWT_SECRET`:**
   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```
   Paste the output into `JWT_SECRET` in `.env`.
5. **Install, seed, and run:**
   ```bash
   npm install
   npm run seed      # Optional: creates demo@launchpad.dev with 25 sample applications
   npm run dev       # Starts server with --watch
   npm test          # Runs the full test suite using mongodb-memory-server
   ```

## Environment Variables

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `MONGODB_URI` | Yes | — | MongoDB connection string |
| `JWT_SECRET` | Yes | — | Secret key for signing JWTs (minimum 32 characters) |
| `PORT` | No | `5000` | HTTP port for the Express server |
| `TRUST_PROXY` | No | `false` | Express `trust proxy` setting (`false`, `true`, or hop count like `1`) |
| `NODE_ENV` | No | `development` | Environment (`development`, `test`, `production`) |

## Roadmap

- **Phase 2:** React client (`client/`) and Kanban board
- **Phase 3:** DSA problem tracker with spaced repetition
- **Phase 4:** Resume vault with keyword matcher and interview prep
- **Phase 5:** Polish, monitoring, and deployment

## Author

**Divya Mishra** — GitHub: [@divyamishra123786-glitch](https://github.com/divyamishra123786-glitch)
