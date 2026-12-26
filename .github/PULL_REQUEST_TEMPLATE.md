## Summary
Describe the change and why it is needed.

## Checklist
- [ ] No new npm packages added unnecessarily
- [ ] All mutating endpoints enforce CSRF header, Zod `.strict()` validation, and `userId` ownership (`404` on foreign resources)
- [ ] `npm run test:all` passes
- [ ] `npm run build` and `npm run size` pass
- [ ] `npm run smoke` passes
