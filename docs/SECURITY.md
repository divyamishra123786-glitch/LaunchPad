# Security Model

LaunchPad treats security as a core feature across authentication, input validation, authorization, and client storage.

## What Is Protected & How

| Area | Mechanism |
| --- | --- |
| Password storage | `bcryptjs` with cost factor 12; `passwordHash` has `select: false` and is stripped in `toJSON`. |
| Session tokens | JWT signed with `JWT_SECRET` (>= 32 chars), stored in an `httpOnly`, `SameSite=Lax` cookie (`Secure` in `production`), 7-day expiry. |
| Session revocation | `User.tokenVersion` is embedded in the JWT (`tv`) and checked on every authenticated request. `POST /api/auth/change-password` and `POST /api/auth/logout-all` increment `tokenVersion`, immediately invalidating older cookies. |
| CSRF defense | All state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) require `X-Requested-With: launchpad` and `Content-Type: application/json` (when sending a body). |
| Injection prevention | Strict Zod `.strict()` schemas validate every body, query, and path param; operator objects like `{"$gt": ""}` are rejected. Search text is regex-escaped and capped at 100 chars. |
| Authorization / IDOR | Every query is scoped by `userId: req.user._id`. Accessing another user's resource returns `404` (never `403`). |
| Brute-force & abuse | Login and signup are rate-limited to 10 requests / 15 min per IP, with dummy bcrypt compares on unknown emails. Authenticated write endpoints are limited to 120 requests / min per user. |
| HTTP & payload limits | Helmet sets strict CSP (`script-src 'self'`, `worker-src 'self'`). Default JSON body limit is `10kb` (`200kb` on bulk CSV routes, `2mb` on `/api/import`). |
| Client & offline safety | No tokens in `localStorage` or `sessionStorage`. No `dangerouslySetInnerHTML`. Only `http:`/`https:` links are rendered (`rel="noopener noreferrer"`). CSV export prefixes `=`, `+`, `-`, `@`, `\t`, `\r` with `'`. Service worker never caches `/api/*` or `/health`. |

## Honest Limits

- **No email-based password recovery**: LaunchPad does not send transactional emails, so there is no "forgot password" email reset flow. Users should keep their password in a password manager and can rotate it in Settings while logged in.
- **Offline scope**: The PWA service worker only caches the static app shell and `/offline.html`. Reading or mutating applications, DSA problems, resumes, or prep data requires a live connection to the API.
- **ATS Matcher**: The keyword matcher runs entirely in the browser using a built-in skills dictionary; it estimates keyword coverage and does not replicate proprietary commercial ATS parsers.
