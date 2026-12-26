# Contributing to LaunchPad

Thank you for helping improve LaunchPad.

## Local Setup

1. Clone the repository and install dependencies:
   ```bash
   npm install
   npm --prefix client install
   ```
2. Copy `.env.example` to `.env` and fill in `MONGODB_URI` and a 32+ character `JWT_SECRET`.
3. Run the development servers:
   ```bash
   npm run dev
   npm run dev:client
   ```
4. Seed demo data (non-production only):
   ```bash
   npm run seed
   ```

## Standards & Constraints

- **No extra npm packages** without a strong, discussed reason—LaunchPad keeps dependencies minimal (hand-written CSV parser, `.ics` generator, ATS matcher, pointer DnD, service worker).
- **Security**: All mutating API routes require `X-Requested-With: launchpad`, strict Zod `.strict()` schemas, `userId` scoping returning `404` for non-owned resources, and no secrets or tokens in `localStorage`.
- **Tests**: Run the full suite before opening a PR:
  ```bash
  npm run test:all
  npm run build
  npm run size
  npm run smoke
  ```
