---
name: Session save timing with connect-pg-simple
description: Why explicit req.session.save() is required and how to create the session table manually.
---

## Rule
Always call `req.session.save(callback)` explicitly before sending the response in any route that writes session data (e.g. sets `req.session.userId`). Do not rely on express-session's auto-save.

**Why:** connect-pg-simple flushes asynchronously. When you do `req.session.userId = id; res.json(...)`, the response leaves before the INSERT/UPDATE reaches PostgreSQL. The client gets the cookie but the next request finds no session row and returns 401.

**How to apply:** Wrap `res.json()` inside the `req.session.save((err) => { ... })` callback in every login/auth route.

## Session table DDL
connect-pg-simple's `createTableIfMissing: true` can silently fail. If sessions never persist, create the table manually:

```sql
CREATE TABLE IF NOT EXISTS "session" (
  "sid" varchar NOT NULL COLLATE "default",
  "sess" json NOT NULL,
  "expire" timestamp(6) NOT NULL
);
ALTER TABLE "session" ADD CONSTRAINT "session_pkey" PRIMARY KEY ("sid") NOT DEFERRABLE INITIALLY IMMEDIATE;
CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON "session" ("expire");
```

## Cookie config (app.ts)
- `app.set("trust proxy", 1)` — required when behind Replit's reverse proxy
- `secure: isProduction` — false in dev (HTTP), true in prod (HTTPS)
- `sameSite: isProduction ? "none" : "lax"` — "none" needed for cross-site cookie in prod
