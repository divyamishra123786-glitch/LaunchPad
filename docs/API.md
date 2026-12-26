# LaunchPad API Reference

All API routes live under `/api` (plus `GET /health`). State-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) require header `X-Requested-With: launchpad` and `Content-Type: application/json` when a body is present. Error responses use `{ "error": { "code": "...", "message": "..." } }`.

## Health & Auth

- `GET /health` -> `200 { "status": "ok", "db": "connected" }`
- `POST /api/auth/signup` `{ name, email, password }` -> `201 { user }` (sets cookie)
- `POST /api/auth/login` `{ email, password }` -> `200 { user }` (sets cookie)
- `POST /api/auth/logout` -> `200 { message }` (clears cookie)
- `POST /api/auth/change-password` `{ currentPassword, newPassword }` -> `200 { message }` (rotates `tokenVersion`, sets new cookie)
- `POST /api/auth/logout-all` -> `200 { message }` (rotates `tokenVersion`, clears cookie)
- `GET /api/auth/me` -> `200 { user }`

## Account, Goals, Export & Import

- `PATCH /api/me/goals` `{ weeklyApplications, weeklyProblems }` -> `200 { user }`
- `GET /api/export` -> `200` JSON download containing `user`, `applications`, `problems`, `resumes`, `questions`, `stories`, `mockRounds`
- `POST /api/import` `{ mode: "merge" | "replace", data }` -> `200 { mode, imported }`
- `DELETE /api/me` `{ password }` -> `200 { message }` (deletes user and all owned data)

## Applications

- `GET /api/applications` (query: `q`, `status`, `priority`, `tag`, `jobType`, `deadlineBefore`, `deadlineAfter`, `sort`, `order`, `page`, `limit`) -> `200 { items, page, limit, total, totalPages }`
- `POST /api/applications` `{ company, role, status?, priority?, tags?, deadline?, ... }` -> `201 { application }`
- `POST /api/applications/bulk` `{ rows: [...] }` (max 200) -> `201 { acceptedCount, rejectedCount, accepted, rejected }`
- `GET /api/applications/upcoming?days=14` -> `200 { items }` (deadlines, follow-ups, overdue follow-ups, and upcoming rounds)
- `GET /api/applications/stats` -> `200 { total, byStatus, funnel, avgDaysToNextStage, createdPerWeek, topTags }`
- `GET /api/applications/:id` -> `200 { application }`
- `PATCH /api/applications/:id` -> `200 { application }` (cannot change `status`)
- `DELETE /api/applications/:id` -> `200 { message }`
- `POST /api/applications/:id/status` `{ status, note? }` -> `200 { application }`
- `POST /api/applications/:id/contacts` / `DELETE /api/applications/:id/contacts/:contactId`
- `POST /api/applications/:id/rounds` / `PATCH /api/applications/:id/rounds/:roundId` / `DELETE /api/applications/:id/rounds/:roundId`

## DSA & Spaced Repetition

- `GET /api/dsa/problems` (query: `q`, `platform`, `difficulty`, `topic`, `outcome`, `solvedFrom`, `solvedTo`, `due`, `on`, `sort`, `order`, `page`, `limit`) -> `200 { items, page, limit, total, totalPages }`
- `POST /api/dsa/problems` `{ title, platform, difficulty, solvedOn, ... }` -> `201 { problem }` (or `409 DUPLICATE_PROBLEM` with `existingId` unless `allowDuplicate: true`)
- `POST /api/dsa/problems/bulk` `{ rows: [...] }` (max 200) -> `201 { acceptedCount, rejectedCount, accepted, rejected }`
- `GET /api/dsa/problems/:id` / `PATCH /api/dsa/problems/:id` / `DELETE /api/dsa/problems/:id`
- `POST /api/dsa/problems/:id/review` `{ grade: "again"|"hard"|"good"|"easy", on: "YYYY-MM-DD" }` -> `200 { problem, previews }`
- `POST /api/dsa/problems/:id/reset-review` -> `200 { problem }`
- `GET /api/dsa/due?on=YYYY-MM-DD` -> `200 { items, dueCount, overdueCount }`
- `GET /api/dsa/insights?on=YYYY-MM-DD` -> `200 { dailyCounts, currentStreak, longestStreak, byDifficulty, byPlatform, byOutcome, topicTable, weakTopics, avgTimeByDifficulty, solvedPerWeek, weeklyGoal }`

## Resumes, Interview Prep & Calendar

- `GET /api/resumes` / `POST /api/resumes` / `GET /api/resumes/:id` / `PATCH /api/resumes/:id` / `DELETE /api/resumes/:id`
- `POST /api/resumes/:id/duplicate` -> `201 { resume }`
- `GET /api/resumes/compare?a=:id1&b=:id2` -> `200 { left, right, hunks }`
- `GET /api/resumes/performance` -> `200 { items }`
- `GET /api/questions` / `POST /api/questions` / `GET /api/questions/:id` / `PATCH /api/questions/:id` / `DELETE /api/questions/:id`
- `GET /api/questions/due?on=YYYY-MM-DD` / `POST /api/questions/:id/review` / `POST /api/questions/starter/import`
- `GET /api/stories` / `POST /api/stories` / `GET /api/stories/:id` / `PATCH /api/stories/:id` / `DELETE /api/stories/:id`
- `GET /api/mock-rounds` / `POST /api/mock-rounds` / `GET /api/mock-rounds/:id` / `DELETE /api/mock-rounds/:id`
- `GET /api/calendar?from=YYYY-MM-DD&to=YYYY-MM-DD` (max 62 days) -> `200 { from, to, items, reviewCountsByDate }`
