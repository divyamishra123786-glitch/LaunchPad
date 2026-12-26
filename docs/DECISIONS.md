# Architecture Decision Records

## 1. httpOnly Cookies + CSRF Header Instead of `localStorage` JWTs
Storing JWTs in `localStorage` exposes sessions to any XSS payload. LaunchPad stores the signed JWT in an `httpOnly`, `SameSite=Lax` cookie and pairs it with a mandatory `X-Requested-With: launchpad` + `Content-Type: application/json` check on all mutating requests.

## 2. Token Versioning for Session Revocation
Instead of maintaining a server-side session store or JWT blocklist, `User.tokenVersion` is embedded in the JWT (`tv`) and verified on each request. Password changes and "Log out everywhere" simply increment `tokenVersion`, instantly invalidating all prior cookies.

## 3. Optimistic UI with 6-Second Undo on the Board
Moving a card across Kanban columns updates state immediately and sends `POST /api/applications/:id/status`. If the API fails, the card rolls back and a toast explains why; if it succeeds, a 6-second Undo toast lets the user revert cleanly through the same endpoint.

## 4. Hand-Written Pointer Drag-and-Drop + Keyboard Alternative
A lightweight pointer-event drag handler (with 250ms touch long-press) avoids third-party DnD dependencies and keeps bundle size low. Every card also supports a "Move to" menu and `Alt+Left`/`Alt+Right` shortcuts with `aria-live` announcements.

## 5. Plain `"YYYY-MM-DD"` Date Strings for Day-Level Scheduling
Spaced repetition schedules, streaks, and heatmaps depend on the user's local calendar day. Storing plain `YYYY-MM-DD` strings and computing all arithmetic with UTC-part math (`server/src/utils/dateStrings.js`) eliminates DST and timezone shift bugs.

## 6. Browser-Only ATS Keyword Matcher
Running the skills dictionary and phrase extractor in `client/src/lib/ats/` keeps job descriptions and resume text local during iteration, gives instant feedback with zero API latency, and only persists a summary report when the user clicks "Save report to application".

## 7. Manual `.ics` Download Instead of Calendar Subscription URLs
Subscription URLs require either unauthenticated secret tokens in URLs or complex OAuth calendar integrations. Generating an RFC 5545 `.ics` file in the browser keeps user data private behind cookie auth while supporting Google Calendar, Apple Calendar, and Outlook imports.
