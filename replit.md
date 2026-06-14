# Portfolio Tracker Pro

A premium investment portfolio calculator and tracking web application with OTP-based authentication, real-time dashboard, analytics charts, and transaction management.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/portfolio-tracker run dev` — run the frontend (port 25559)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL`, `SESSION_SECRET`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite + Tailwind CSS + Recharts + Framer Motion
- API: Express 5 + express-session + connect-pg-simple
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI contract (source of truth)
- `lib/db/src/schema/` — DB schema: users, transactions, otp_codes
- `artifacts/api-server/src/routes/` — auth, users, transactions, analytics
- `artifacts/api-server/src/middlewares/auth.ts` — requireAuth middleware
- `artifacts/portfolio-tracker/src/` — React frontend
- `artifacts/portfolio-tracker/src/contexts/AuthContext.tsx` — auth state

## Architecture decisions

- Server-side OTP: 6-digit OTP generated server-side, stored in `otp_codes` table with 10-min TTL. In dev mode the OTP is returned in the response body so the user can see it (labeled clearly in the UI). Swap in Twilio/Firebase for production SMS delivery.
- Session auth: express-session with PostgreSQL session store (connect-pg-simple). Sessions stored in `session` table (auto-created).
- Balance formula: `Current Balance = Total Added + Total Profit - Total Loss - Total Withdrawal`
- Dark/light mode: next-themes with localStorage persistence.
- All API routes protected by `requireAuth` middleware except /auth/* endpoints.

## Product

- Signup/Login via mobile number + OTP (dev mode shows OTP in UI)
- Dashboard with 6 summary cards: Total Added, Profit, Loss, Withdrawal, Current Balance, Growth %
- Add/Edit/Delete transactions (add_money, profit, loss, withdrawal)
- Transaction history with search, type filter, date filter, sort
- Analytics: area chart, line chart, bar chart via Recharts
- Monthly performance table and charts
- PDF print, CSV export from Reports page
- User profile editing (name, age)

## User preferences

_Populate as you build._

## Gotchas

- Google Fonts `@import url(...)` must be the very first line in `index.css` — PostCSS fails silently if it appears after other imports.
- OTP `isSignup` flag controls whether the backend checks for an existing user (login) or a new user (signup). Make sure the frontend passes this correctly.
- `connect-pg-simple` auto-creates the `session` table on first boot.
- `numeric` columns from Drizzle return strings — always wrap with `parseFloat()` before returning to the frontend.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
