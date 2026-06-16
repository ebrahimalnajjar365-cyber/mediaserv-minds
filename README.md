# Mediaserv Minds — Booking Platform

A production-oriented full-stack booking system for studios, meeting rooms, and
equipment. **Next.js 14 (App Router) · TypeScript · Tailwind · Prisma · PostgreSQL.**

Everything is database-backed. There is no `localStorage` for real data, and it
is not a static site — the frontend talks to real API routes that read and write
PostgreSQL through Prisma.

---

## What's included

- **Authentication** — email + password (bcrypt), JWT in an httpOnly cookie, role-based access (ADMIN / TEAM / CUSTOMER). Edge middleware guards `/dashboard` and `/admin`.
- **Booking engine with real double-booking prevention** — two layers:
  1. An application-level overlap check inside a transaction.
  2. A PostgreSQL `EXCLUDE USING gist` constraint (`booking_no_overlap`) that makes overlapping bookings *impossible* even under concurrent requests. This is the authoritative guard.
- **Availability** — `GET /api/bookings/availability` returns the slot grid for a resource+day with each slot flagged available/busy, plus a free-only list.
- **Team dashboard** (`/dashboard`) — today / upcoming / all bookings, room availability, customer details, create bookings, approve/reject/cancel. Polls every 8s so a booking made by one person appears for everyone.
- **Admin panel** (`/admin`) — manage users, rooms/equipment, services, view & moderate all bookings, edit site content/settings.
- **Notifications** — booking confirmation, status updates, and team alerts persisted in the DB, with an optional SMTP email hook.

## Folder mapping

You asked for `/frontend`, `/backend`, `/admin`, `/database`. In the Next.js App
Router these are unified in one deployable app; here's where each lives:

| Requested | Location in this project |
|-----------|--------------------------|
| **frontend** | `src/app/login`, `src/app/dashboard`, `src/app/page.tsx`, `src/components`, `src/app/globals.css` |
| **backend** | `src/app/api/**` (route handlers) + `src/lib/**` (auth, booking engine, notifications) |
| **admin** | `src/app/admin` + admin-only API routes |
| **database** | `prisma/schema.prisma`, `prisma/migrations`, `prisma/seed.ts` |

---

## Local setup

**Prerequisites:** Node 18+ and a PostgreSQL database.

```bash
# 1. Install
npm install

# 2. Configure environment
cp .env.example .env
#   - set DATABASE_URL to your Postgres connection string
#   - set JWT_SECRET:  openssl rand -base64 48

# 3. Generate client + run migrations (creates tables + the overlap constraint)
npx prisma generate
npx prisma migrate dev

# 4. Seed demo data (3 rooms, equipment, services, 3 users)
npm run db:seed

# 5. Run
npm run dev      # http://localhost:3000
```

**Seed logins**

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@mediaserv.test | admin12345 |
| Team | team@mediaserv.test | team12345 |
| Customer | customer@mediaserv.test | customer12345 |

> The `btree_gist` extension is required for the overlap constraint. The
> migration runs `CREATE EXTENSION IF NOT EXISTS btree_gist;` — your DB user
> needs permission to create extensions (managed Postgres on Supabase/Neon/
> Railway allows this).

---

## Deployment

Works on any Node host (Vercel, Railway, Render, Fly, a VPS). General steps:

1. Provision a PostgreSQL database; copy its connection string.
2. Set environment variables on the host: `DATABASE_URL`, `JWT_SECRET`, `NODE_ENV=production` (and `SMTP_*` if you want email).
3. Apply migrations against the production DB:
   ```bash
   npx prisma migrate deploy
   ```
4. Build and start:
   ```bash
   npm run build
   npm run start
   ```
   (`npm run build` runs `prisma generate` first.)
5. Optionally seed once: `npm run db:seed`.

**Vercel note:** add `prisma generate` to the build (already wired via the
`build` script and `postinstall`). Set the same env vars in the project settings,
and run `prisma migrate deploy` as a one-off (e.g. from the Vercel CLI or a
deploy hook) since migrations aren't auto-applied.

---

## API reference (brief)

| Method | Path | Role | Purpose |
|--------|------|------|---------|
| POST | `/api/auth/login` | public | sign in, sets cookie |
| POST | `/api/auth/logout` | any | sign out |
| GET | `/api/auth/me` | any | current session |
| GET | `/api/bookings` | user | list (`?scope=today\|upcoming\|all`) |
| POST | `/api/bookings` | user | create (overlap-safe) |
| GET | `/api/bookings/availability` | user | slot grid for resource+day |
| PATCH | `/api/bookings/[id]/status` | team/admin | approve/reject/etc |
| GET/PATCH/DELETE | `/api/bookings/[id]` | varies | read / edit / cancel |
| GET | `/api/resources` | user | list rooms/equipment |
| POST/PATCH/DELETE | `/api/resources[/id]` | admin | manage resources |
| GET/POST/PATCH/DELETE | `/api/users[/id]` | admin | manage users |
| GET/POST/PATCH/DELETE | `/api/services[/id]` | varies | manage services |
| GET/PUT | `/api/settings` | varies | site content/config |
| GET/PATCH | `/api/notifications` | user | inbox + mark read |

---

## Known limitations & upgrade paths

- **Real-time is polling-based** (8s) as chosen. To upgrade to push updates, add an SSE endpoint that streams booking changes, or a WebSocket layer (e.g. Pusher/Ably or a self-hosted socket server) — the API and data model already support it; only the transport changes.
- **Email** is a stub. Install `nodemailer` and set `SMTP_*` to enable real sends; notification rows are written regardless.
- **Image upload** for resources currently stores an `imageUrl`. Wire it to S3/Cloudinary/UploadThing and pass the resulting URL to `PATCH /api/resources/[id]`.
- The UI carries the original portal's brand tokens (colors, fonts, dark/light) but is rebuilt as React components; the original single-file animations (welcome screen, Gantt, etc.) are not ported 1:1.
