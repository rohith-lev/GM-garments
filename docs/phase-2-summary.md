# Phase 2 — Foundation, design system and authentication

Status: complete. `pnpm typecheck`, `pnpm lint` and `pnpm build` all pass.

## What was built

### Runtime and configuration
- Next.js 16 App Router with React 19 and strict TypeScript.
- Tailwind CSS v4 wired through `src/app/globals.css` plus `src/styles/tokens.css`.
- `src/lib/env.ts` validates every required variable with Zod, accepts `true|false|1|0`
  for booleans, and refuses a non-HTTPS `NEXT_PUBLIC_APP_URL` in production unless the
  host is localhost (so local production builds still run).
- `next.config.ts` holds the Cloudinary image allow-list and baseline security headers.
- Amazon/`Inter Variable` is the single typeface, self-hosted through `@fontsource-variable/inter`.

### Database
- 39-model Prisma schema, 22 enums, two applied migrations:
  - `20261118174016_init` — full schema.
  - `20261118174500_search_and_constraints` — `pg_trgm`/`unaccent`, the product search-vector
    trigger, GIN and partial indexes, quantity/stock/rating CHECK constraints, and the
    `order_number_seq` / `invoice_number_seq` sequences.
- `prisma/seed.ts` upserts store settings and creates the owner account from
  `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` (never hard-coded).

### Security foundations
- Custom opaque database sessions; tokens are stored as HMAC-SHA256 hashes. Customer and
  admin cookies are separate (`gm_session`, `gm_admin_session`), `HttpOnly`, `SameSite=Lax`,
  `Secure` in production, with sliding expiry.
- Argon2id password hashing for admin accounts.
- Role/permission matrix (OWNER, MANAGER, STAFF, CUSTOMER) with `requireAdmin()` throwing
  403 when a role lacks a permission and 401 when there is no session.
- Postgres fixed-window rate limiting, hashed IP storage and a helper to read the client IP.
- Origin checking on every mutating API route (cross-site rejected, missing origin rejected).
- Audit log entries for successful and failed admin logins.

### Authentication flows
- Customer passwordless OTP: request → 6-digit code (HMAC-hashed, 5-minute TTL, 30-second
  resend cooldown, 5 attempts) → verify → session → account page.
- Admin email/password login with per-IP and per-email rate limits and audit logging.
- Logout endpoints, session endpoints (`GET /api/auth/session`, `GET /api/admin/session`),
  and a proxy that redirects unauthenticated `/admin/*` traffic to `/admin/login`.
- Dev-only OTP codes are surfaced in the API response and UI only when `OTP_DEV_MODE=true`
  outside production; production requires `OTP_WEBHOOK_URL`.

### Interface
- Design tokens (colour, type scale, radii, motion, layout) with AA-safe pairs; the supplied
  success green is exposed as `success` for fills and `success-text` for text.
- UI primitives: Button, Input/Textarea/Select, Checkbox, RadioCards, QuantityStepper,
  Badge/Breadcrumb, Price/RatingPill, Chip/FilterGroup, Modal/Drawer/BottomSheet,
  Tabs/Accordion, ProductCard/ProductRow, Skeleton/EmptyState/ErrorState/Pagination, Toast.
- Layout and states: root layout with skip link and toast provider, home page, login,
  customer account, admin login, guarded admin shell and dashboard, `/design-system`
  catalogue (dev only), `error.tsx`, `global-error.tsx`, `not-found.tsx`, `loading.tsx`,
  and an app icon.

## Files worth knowing
- `src/lib/auth/` — `session.ts`, `otp.ts`, `admin-login.ts`, `password.ts`,
  `permissions.ts`, `identifier.ts`, `otp-delivery.ts`, `serializers.ts`.
- `src/lib/security/` — `origin.ts`, `rate-limit.ts`, `request-meta.ts`.
- `src/lib/validation/auth.ts`, `src/lib/utils/{api,errors,crypto,money,cn}.ts`.
- `src/app/api/{auth,admin/auth,admin/session}/**` — route handlers.
- `src/components/{ui,auth,admin,layout,design-system}/**`.
- `prisma/schema.prisma`, `prisma/migrations/**`, `prisma/seed.ts`.
- `src/proxy.ts` — admin route guard.

## How to run
```bash
# Postgres (if the local cluster is not running)
/usr/lib/postgresql/18/bin/pg_ctl -D /tmp/opencode/gm-pg \
  -o '-p 55432 -k /tmp/opencode' -l /tmp/opencode/gm-pg.log start

pnpm install
pnpm db:deploy      # apply migrations
pnpm db:seed        # settings + owner from .env
pnpm dev            # http://localhost:3000
```

## How to verify
1. `pnpm typecheck && pnpm lint && pnpm build` — all clean.
2. Customer flow: `/login` → enter a phone number → the dev code card appears →
   verify → `/account` shows the profile. The session survives a reload; sign-out clears it.
3. Admin flow: `/admin` redirects to `/admin/login?next=/admin`; signing in with the
   seeded owner lands on the dashboard; sign-out returns to the login page.
4. Guards: `POST /api/auth/otp/request` with `Origin: http://evil.test` returns
   `403 FORBIDDEN`; `/account` without a session redirects to `/login?next=/account`.
5. Design system: `/design-system` renders when `ALLOW_DESIGN_SYSTEM` (or development)
   is enabled and 404s otherwise.

## Risks and known limitations
- **OTP delivery is not production-ready.** Without `OTP_WEBHOOK_URL` the production build
  deliberately refuses to send codes (`next start` shows `INTERNAL_ERROR` on request). Wire a
  real SMS/email provider before Phase 3 demo on a production build.
- **Interactions were verified from the rendered DOM and screenshots** at 375–1440 px; not yet
  checked on real iOS/Android hardware or with a screen reader.
- **Rate limiting is Postgres-backed**, so it adds one write per limited action. Fine at launch
  volume; revisit with Redis if traffic grows.
- **Search is Postgres FTS + trigram.** Meilisearch can be added later without schema changes.
- **Session cleanup is not scheduled.** Expired rows are ignored on read but never pruned; add
  a cron job (the `CRON_SECRET` variable already exists) before launch.
- **No automated test suite yet.** Verification for this phase was scripted API calls plus
  browser screenshots.
- The repository is not under git yet, so none of this work is committed.
