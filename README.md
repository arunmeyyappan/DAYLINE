# DAYLINE

**Own your time.** DAYLINE is a standalone personal productivity workspace that brings tasks, a visual day planner, a reliable focus timer and real progress analytics into one calm interface — available in light and dark themes on desktop and mobile.

It is a complete full-stack application: a React + TypeScript single-page app backed by a secured Node.js REST API and MongoDB.

---

## Highlights

- **Overview dashboard** — daily progress, next-up schedule, a quick-start focus timer, productivity score, upcoming deadlines/tasks, quick actions, a short daily summary and notes. Widgets can be shown, hidden and reordered, and the layout is saved per account. New **Mini Calendar** and **Goal Progress** widgets provide a compact month view with event indicators and a quick glance at daily/weekly focus goals.
- **Task manager** — create, edit, complete, reopen and delete tasks; views for Today, Upcoming, Overdue, Completed and All; search, priority/category/project filters, sorting, pagination, subtasks, tags, projects, optional due times and reminders, and recurring tasks (daily, weekdays, weekly, monthly) that generate their next occurrence exactly once on completion.
- **Calendar & timeline** — month view, day timeline with 15-minute snapping, click an empty slot to add an event, drag vertically to reschedule, overlap-aware event layout, per-day summary strip, and a daily deadline strip fed by tasks due that day.
- **Focus Room** — a persistent Pomodoro-style timer with focus / short break / long break modes, task linking, focus goal notifications, procedural Web Audio ambience (no external media files), session history and a distraction-free fullscreen mode.
- **Analytics** — real charts computed only from stored data: productivity scores, tasks completed, focus minutes and scheduled time over presets (`This week`, `This month`, `Last 30 days`, `Last 90 days`) or a custom range of up to a year, category breakdowns and data-driven insights. **Phase 5 adds**: activity heatmap, per-project statistics, custom period comparisons, goal adherence trends, and CSV/PDF export.
- **Weekly Review** — a dedicated page (`/review`) to reflect on your progress with period presets, key metrics, focus trend chart, and goal adherence summary.
- **Settings** — profile and timezone, light/dark/system theme with **Sunrise/Ocean/Midnight** variants, **accent colour picker**, **accessibility options** (reduced motion, high contrast, font scale), timezone auto-sync, week start, 12h/24h clock, focus defaults, daily/weekly focus goals, reminder preferences, dashboard layout with widget sizes, project management, JSON data export, **full server-side data export**, and account deletion. **Command palette (⌘K)** provides instant keyboard navigation to any page or action.
- **Accounts & security** — email/password registration with email OTP verification, password login, optional **Continue with Google** OAuth sign-in, httpOnly cookie sessions, protected API and client routes, and strict per-user data isolation.

---

## Tech stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 18, TypeScript, Vite 6, Tailwind CSS 3, Framer Motion, Lucide icons, React Router 6, Zustand 5, TanStack Query 5, Recharts, React Hot Toast, date-fns, Zod |
| Backend | Node.js 20+, TypeScript, Express 4, MongoDB / MongoDB Atlas, Mongoose 8, Zod validation, JWT (`jsonwebtoken`), bcryptjs, Google OAuth (`google-auth-library`), Nodemailer (OTP email), Cloudinary (avatar storage), Web Push (`web-push` / VAPID), Helmet, `express-rate-limit`, `cookie-parser`, CORS allowlist |
| PWA | Web App Manifest, generated app icons, production service worker (offline app shell, static asset caching, push notification handling) |
| Tests | Vitest, Supertest (API integration tests against MongoDB), Testing Library + jsdom (frontend unit tests) |
| Tooling | npm workspaces, ESLint, `tsx`, `concurrently`, Docker, Docker Compose |

---

## Docker (recommended for production)

A `docker-compose.yml` is provided at the repository root. It runs two services:

- **api** — Backend API (port 4000), connected to MongoDB Atlas via `MONGODB_URI` in `backend/.env`
- **web** — Frontend served via Nginx (port 5173)

```bash
# Copy env and fill in required values, including your MongoDB Atlas MONGODB_URI
cp backend/.env.example backend/.env
# Edit backend/.env with your JWT_SECRET, MONGODB_URI, etc.

docker compose up --build
```

- API will be at `http://localhost:4000`
- Web app will be at `http://localhost:5173`

Each service has its own `Dockerfile` (`backend/Dockerfile`, `frontend/Dockerfile`) built from the repository root context, and the frontend uses an Nginx config (`frontend/nginx.conf`) with SPA fallback, security headers, cache policies and API proxying.

- `backend/.env` is loaded into the API container. Set `MONGODB_URI` to your MongoDB Atlas connection string (e.g. `mongodb+srv://USER:PASS@cluster0.xxxxx.mongodb.net/dayline?retryWrites=true&w=majority`). In production `NODE_ENV=production`, the API refuses to start unless `JWT_SECRET`, `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` and `SMTP_FROM` are set.
- Generate persistent VAPID keys once (`npx web-push generate-vapid-keys`) and set `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` in `backend/.env` if you enable browser push notifications.
- Set `COOKIE_SECURE=true` when serving the stack over HTTPS.

---

## Prerequisites

- **Node.js 20 or newer** and npm 10+
- **MongoDB Atlas** connection string (set `MONGODB_URI` in `backend/.env`)

No other services, external APIs or background workers are required. Google Sign-In, SMTP email delivery and Cloudinary avatar uploads are optional in development. Production builds include a PWA service worker and manifest (offline app shell and push notifications); Web Push is optional and uses persistent VAPID keys when configured. Without SMTP configured in development, verification codes are printed to the API console; in production SMTP is required and the API refuses to start without it.

---

## Quick start

```bash
# 1. Install both workspaces
npm install

# 2. Create backend/.env with a freshly generated JWT secret
npm run setup

# 3. Optional: load the clearly-labelled demo dataset (see "Demo data")
npm run seed

# 4. Run API + web app together in development
npm run dev
```

- Web app: <http://localhost:5173>
- API: <http://localhost:4000> (health check at `/api/health`)

Vite proxies `/api` requests to `http://localhost:4000` during development.

`npm run setup` copies `backend/.env.example` to `backend/.env` (never overwriting an existing file) and fills `JWT_SECRET` with 48 random bytes. Review `MONGODB_URI`, `CLIENT_ORIGIN`, the optional Google Sign-In variables and the SMTP / OTP settings in `backend/.env` if your setup differs from the defaults. SMTP is blank by default, so registration codes appear in the API console until you configure a mail transport.

---

## Demo data (explicit opt-in)

`npm run seed` is the only thing that creates sample data. It seeds a **dedicated demo account** and never modifies any other account:

| Field | Value |
| --- | --- |
| Email | `demo@dayline.app` |
| Password | `DaylineDemo123!` |

The demo account contains 18 tasks (completed, today, overdue, upcoming and someday), 9 calendar events, 23 focus sessions forming a 5-day current streak and a 6-day best streak, 4 notes (2 pinned), 3 projects with task counts, 2 notifications (1 unread focus-goal notification) and a customised daily focus goal of 60 minutes. All of it is sample **demo data**; create your own account from the Register page for a clean workspace.

- Re-running `npm run seed` resets only `demo@dayline.app` to a fresh dataset.
- The seeder refuses to run with `NODE_ENV=production` unless `--force` is passed.
- To use different demo credentials, edit `DEMO_EMAIL` / `DEMO_PASSWORD` in `backend/src/scripts/seed.ts`.
- Empty states and analytics remain accurate for accounts without demo data: nothing is fabricated.

---

## Available scripts

Run from the repository root:

| Command | Description |
| --- | --- |
| `npm run setup` | Create `backend/.env` from the example with a random JWT secret (idempotent). |
| `npm run dev` | Start the API (`tsx watch`) and Vite dev server together. |
| `npm run seed` | Opt-in demo data seeder for the dedicated demo account. |
| `npm run build` | Type-check and build the backend (`backend/dist`) and frontend (`frontend/dist`). |
| `npm start` | Start the production API server (also serves `frontend/dist` when present and `NODE_ENV=production`). |
| `npm run typecheck` | TypeScript checks for both workspaces. |
| `npm run lint` | ESLint for both workspaces (frontend runs with `--max-warnings 0`). |
| `npm test` | Backend integration tests (Supertest + real MongoDB test database) and frontend Vitest tests. |

Workspace-specific scripts are also available with `-w backend` / `-w frontend` (for example `npm run test:watch -w backend`).

---

## Environment variables

### Backend — `backend/.env`

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `NODE_ENV` | No | `development` | `development`, `test` or `production`. |
| `PORT` | No | `4000` | API port. |
| `MONGODB_URI` | **Yes** | — | MongoDB Atlas connection string (`mongodb+srv://USER:PASS@cluster.mongodb.net/dayline?retryWrites=true&w=majority`). |
| `JWT_SECRET` | **Yes** | — | At least 32 characters. Generated by `npm run setup`. |
| `JWT_EXPIRES_IN` | No | `7d` | Session token lifetime. |
| `CLIENT_ORIGIN` | No | `http://localhost:5173` | Comma-separated browser origins allowed by CORS. |
| `COOKIE_NAME` | No | `dayline_token` | Name of the httpOnly auth cookie. |
| `COOKIE_SAMESITE` | No | `lax` | Cookie `SameSite` policy: `lax`, `strict` or `none` (needed for cross-site hosting). |
| `COOKIE_SECURE` | No | `true` in production | Force the `Secure` cookie flag; defaults to `NODE_ENV=production`. |
| `FRONTEND_URL` | No | first `CLIENT_ORIGIN` | Where users are redirected after Google Sign-In. |
| `GOOGLE_CLIENT_ID` | No | — | Google OAuth Web client ID. Leave blank to disable Google Sign-In. |
| `GOOGLE_CLIENT_SECRET` | No | — | Google OAuth Web client secret (server-side only). |
| `GOOGLE_REDIRECT_URI` | No | — | Must exactly match an Authorized redirect URI on the Google OAuth client, e.g. `http://localhost:4000/api/auth/google/callback`. |
| `CLOUDINARY_CLOUD_NAME` | No | — | Cloudinary cloud name for signed avatar uploads. Leave blank to disable avatar uploads. |
| `CLOUDINARY_API_KEY` | No | — | Cloudinary API key (server-side only). |
| `CLOUDINARY_API_SECRET` | No | — | Cloudinary API secret (server-side only). |
| `SMTP_HOST` | No in dev / **Yes** in prod | — | SMTP server host. In development leave blank to disable email and print OTP codes to the API console; production requires `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` and `SMTP_FROM`. |
| `SMTP_PORT` | No | `587` | SMTP port (465 uses implicit TLS). |
| `SMTP_USER` | No | — | SMTP username. |
| `SMTP_PASS` | No | — | SMTP password / app password. |
| `SMTP_FROM_NAME` | No | `DAYLINE` | Display name on outgoing OTP emails. |
| `SMTP_FROM` | No | — | From address for outgoing OTP emails. All of `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` and `SMTP_FROM` must be set to enable email delivery. |
| `OTP_LENGTH` | No | `6` | Number of digits in OTP codes (4–10). |
| `OTP_EXPIRES_IN_MINUTES` | No | `10` | How long an OTP code remains valid. |
| `OTP_MAX_ATTEMPTS` | No | `5` | Failed verification attempts allowed per code. |
| `OTP_RESEND_COOLDOWN_SECONDS` | No | `60` | Minimum wait between code requests for the same email (0 disables). |
| `OTP_MAX_PER_HOUR` | No | `10` | Maximum OTP codes issued to one email in a rolling hour. |
| `VAPID_PUBLIC_KEY` | No | — | Web Push VAPID public key. Generate a pair with `npx web-push generate-vapid-keys` and set both keys so push subscriptions survive restarts; if omitted, temporary keys are generated at startup and subscriptions expire on restart. |
| `VAPID_PRIVATE_KEY` | No | — | Web Push VAPID private key (server-side only). |
| `VAPID_EMAIL` | No | `admin@dayline.app` | Contact email for VAPID push requests (the API adds the `mailto:` prefix when needed). |
| `MONGODB_URI_TEST` | No | `mongodb://127.0.0.1:27017/dayline_test` | Dedicated database used by the automated API tests (collections are cleared between tests — never point this at real data). |
| `SERVE_STATIC` | No | `true` | In production, serve `frontend/dist` from Express. Set `false` to disable. |

### Frontend — `frontend/.env` (optional)

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | _(empty → `/api`)_ | Base URL of the API when it is hosted on a different origin than the frontend. |
| `VITE_API_PROXY_TARGET` | `http://localhost:4000` | Backend target for the Vite dev-server `/api` proxy. |

---

## Project structure

```text
DAYLINE/
├─ package.json                 # npm workspaces + root scripts
├─ scripts/setup-env.mjs        # creates backend/.env with a random JWT secret
├─ backend/
│  ├─ .env.example
│  ├─ vitest.config.ts
│  └─ src/
│     ├─ server.ts / app.ts     # process entry + Express app (also used by tests)
│     ├─ config/                # validated env + database connection
│     ├─ constants.ts           # shared categories, priorities, widget ids, labels
│     ├─ models/                # User, UserSettings, Task, Project, CalendarEvent,
│     │                         # FocusSession, DailyStatistics, Note, Notification, OtpCode
│     ├─ validators/            # Zod schemas for bodies, queries and params
│     ├─ middleware/            # auth, validation, sanitisation, rate limits, errors
│     ├─ services/              # business logic (auth, otp, tasks, focus, analytics, …)
│     ├─ controllers/           # thin HTTP adapters
│     ├─ routes/                # /api/* routers
│     ├─ utils/                 # date helpers, JWT/cookie helpers, Cloudinary config, responses, errors
│     ├─ scripts/               # opt-in demo seeder + duplicate-active-session migration
│     └─ tests/                 # Supertest integration tests + helpers/setup
└─ frontend/
   ├─ .env.example
   ├─ index.html
   ├─ vite.config.ts            # dev proxy, build chunks, Vitest config
   └─ src/
      ├─ main.tsx / App.tsx     # providers + router
      ├─ pages/                 # Overview, Tasks, Calendar, Focus, Analytics, Settings, Auth
      ├─ components/
      │  ├─ layout/             # AppShell, navigation, theme toggle, notifications, TimerEngine, ReminderWatcher
      │  ├─ dashboard/          # dashboard widgets + customize dialog
      │  ├─ tasks/              # TaskCard, TaskDialog, ProjectManagerDialog
      │  ├─ calendar/           # DayTimeline, EventDialog
      │  ├─ notes/              # NoteDialog
      │  └─ ui/                 # Button, Badge, Dialog, Form, StatCard, ProgressRing, Skeleton, …
      ├─ stores/                # Zustand: auth, theme, persistent focus timer
      ├─ hooks/                 # TanStack Query hooks, useNow, useThemeMode
      ├─ lib/                   # API client, dates, constants, audio, timeline layout, summary, query client
      ├─ types/                 # shared TypeScript interfaces
      └─ test/                  # jsdom setup
```

---

## Pages

### Overview (`/`)
- Time-of-day greeting, date and a quick summary of today's workload.
- Widgets: Today's Progress, Today's Schedule, Focus Timer, Productivity score, Upcoming, Quick Actions, Daily Summary, Notes.
- `Customise` opens a dialog to show/hide and reorder widgets; the order is persisted to the account settings.
- Loading skeletons, error retry states and helpful empty states throughout.

### Tasks (`/tasks`)
- Views: **Today**, **Upcoming**, **Overdue**, **Completed** and **All**, computed per user timezone, plus a **List / Board** toggle. The board groups tasks into To do / In progress / Done columns and moves them with drag-and-drop or quick buttons (stage stays in sync with completion).
- **Quick add** parses natural language: dates (`today`, `tomorrow`, `friday`, `next monday`, `in 3d`, `@YYYY-MM-DD`), times (`at 14:00`, `@HH:mm`), priority (`!high`, `p1`–`p4`), tags (`#tag`), estimates (`~45m`, `~1h`, `est:90m`) and recurrence (`!daily`, `!weekdays`, `!weekly`, `!monthly`). A preview endpoint (`POST /api/tasks/quick-add/preview`) returns the parsed result without saving.
- **Templates** can be saved from the task dialog and applied from the toolbar; **habits** live on their own page (below).
- Search by title, description, tags or subtask titles, filter by tag, priority, category and project, sort by due date, priority, title, created/updated time or **manual order** (with up/down reordering), and paginate.
- Multi-select tasks for **bulk actions**: complete, reopen, set priority, delete.
- Tasks show **estimate vs actual focus** (focus minutes aggregate completed focus sessions linked to the task) and dependency counts. Dependencies gate completion (returns `409 DEPENDENCIES_INCOMPLETE` until prerequisites are done) and cycles are rejected.
- Create/edit dialog with title, description, due date/time, priority, category, project, tags, estimate, board stage, dependencies, optional `reminderAt`, recurrence and subtasks; can save the current shape as a reusable template.
- Complete/reopen/delete with confirmations and toasts. Completing a recurring task creates the next occurrence once; reopening never duplicates it.
- Project manager dialog for creating, renaming, recolouring, archiving and deleting projects (tasks are kept and unassigned on deletion).

### Habits (`/habits`)
- Create daily, weekday or weekly habits with a weekly target and category.
- Check in/uncheck any of the last seven days or today; each card shows current and best streaks plus weekly progress.
- Delete a habit with confirmation. Streaks and check-ins are computed per user from stored `completedDates`.

### Calendar & Timeline (`/calendar`)
- Month grid with event indicators; selecting a day opens the day timeline.
- Timeline renders events from 00:00–24:00 in 56 px hour rows with overlap lanes, and a task-deadline strip for that day.
- A pending-task palette above the timeline lets you **drag a task onto the timeline** to create a focus block (using its estimate or 30 minutes, snapped to 15 minutes) and immediately start a focus timer for it.
- Click an empty slot to add an event at that time; drag an event vertically (15-minute snapping) to reschedule it via `PATCH /api/events/:id`.
- Event dialog supports title, description, date, start/end times, category, location and reminder lead time.

### Focus Room (`/focus`)
- Three session types (focus, short break, long break) sized from the user's saved focus defaults.
- Optionally link a task to the session so focus minutes roll up into that task's category in Analytics.
- Large progress ring, remaining time, absolute end time, pause/resume/complete/cancel, and automatic break suggestions.
- **Ambience mixer** built with the Web Audio API (procedural sound, no audio files to download): rain, brown noise and a deep focus pad, with volume control and an optional completion chime. Audio only starts after a user gesture.
- Fullscreen zen overlay (with `?autostart=1` support from quick actions) and recent session history.
- Reaching the daily focus goal creates exactly one "Daily focus goal reached" notification.

### Analytics (`/analytics`)
- Presets and custom date ranges, capped at 366 days.
- KPIs: tasks completed, focus minutes, sessions, scheduled time, average score, streaks, global task completion rate and comparison with the immediately preceding equal-length period.
- Charts: daily productivity score + tasks completed + focus minutes (composed chart), scheduled vs focus minutes, and a category breakdown with minutes per category.
- **Phase 5 additions**: activity heatmap with daily intensity levels, per-project statistics with focus minutes and completion rates, custom period comparisons with delta metrics, goal adherence trends (daily & weekly), and CSV/PDF export.
- Insights: most productive day, average daily focus minutes, task completion rate, best focus streak, most active category and active days.
- Everything is derived from the database for the signed-in user. If there is not enough data, the page shows a clear empty state and narrative copy explains what will appear.

### Weekly Review (`/review`)
- Dedicated reflection page with period presets (week/month/quarter) and custom range.
- Key metrics: tasks completed, focus time, productivity score, focus streak.
- Focus trend chart across the selected period.
- Insights cards with data-driven observations.
- Goal adherence summary (daily/weekly progress, streaks).
- Export buttons for CSV and PDF reports.

### Settings (`/settings`)
- Profile (name, timezone), theme (light / dark / system / **Sunrise / Ocean / Midnight**), **accent colour picker**, **accessibility options** (reduced motion, high contrast, font scale), **timezone auto-sync**, week start, time format, focus durations, daily/weekly focus goals and reminder preferences.
- Dashboard widget visibility/order with **size options** (small, medium, large, full-width), **Mini Calendar** and **Goal Progress** widgets, project management.
- Data export as a JSON download (account profile, settings, projects, tasks, events, focus sessions, notes, analytics, task/focus stats) and **full server-side data export** (`/api/export/full`).
- Log out, and delete account (password accounts confirm their password; Google-only accounts use a final explicit confirmation).
- Settings changes are persisted to MongoDB and reflected immediately across the app (theme, accent colour, accessibility options, clock format, week start, focus timer defaults, reminders).
- **Security & sign-in** — set or change a password, change the account email with OTP confirmation, link/unlink Google (server-side OAuth redirect), review active sessions (device, IP, last activity) and sign out one device or all others, and see recent authentication activity. Account deletion lives at the bottom of this section.
- **Command palette (⌘K)** — instant keyboard navigation to any page, action or help topic.

### Authentication
- `/login` and `/register` with client + server validation, show/hide password, helpful error messages and safe redirect back to the originally requested page. Login supports **password** or **email one-time code** modes; `/forgot-password` resets a password with an emailed code (and signs out every session); `/verify-email` confirms the address for legacy accounts that sign in with `EMAIL_NOT_VERIFIED`.
- **Continue with Google / Sign up with Google** starts the server-side Google OAuth 2.0 authorization-code flow. The backend verifies the returned Google ID token, then issues the same httpOnly JWT cookie used by email/password login.
- A new Google user gets default settings, a light theme and a welcome notification, with no password set and a verified email. If an email/password account already exists for the same **verified** Google email, the Google identity is linked to that account (its data and password login are kept, and its email is marked verified). Linking a different Google account to an already-linked email is rejected. Signed-in users can also start the link flow from Settings; linking requires the Google account's email to match the account email.
- Google-only accounts can sign in only with Google and can delete their account with one explicit confirmation instead of a password. Unlinking Google requires a password to be set first.
- Email/password registration is two-step: `POST /api/auth/register` validates the details and emails an OTP without creating a user or session; `POST /api/auth/verify-otp` consumes the code, creates the account with a welcome notification and light theme, and sets the session cookie. `POST /api/auth/send-otp` resends the code (subject to the resend cooldown), and the UI reads the active OTP policy from the public `GET /api/auth/config` endpoint.
- Existing accounts created before email verification was introduced are grandfathered by `markLegacyUsersVerified` on server boot. Accounts that are still unverified are prompted to verify rather than being locked out.
- With SMTP unconfigured, OTP codes are printed to the API server console instead of being emailed. In production configure the `SMTP_*` variables so codes reach real inboxes.

---

## How the focus timer stays reliable

The timer never depends on a JavaScript interval "counting down" in memory:

1. **Server is the source of truth.** Starting a session stores `startedAt`, `plannedMinutes`, `totalPausedMs`, `status` and a timezone-derived `date` in MongoDB. The API returns the absolute `endsAt` and `remainingSeconds`.
2. **Persistent client state.** The Zustand timer store is persisted to `localStorage` (`dayline:timer`) with the session id, `endsAt`, mode and task link. Reloading the page, navigating between routes or closing and reopening the browser restores the running timer immediately.
3. **Recovery.** On load the client calls `GET /api/focus/active` and adopts the active session. The server auto-completes running sessions whose end time has passed (with a small 2-second grace window) and returns the authoritative state.
4. **Pause/resume correctness.** Pausing stores `pausedAt`; resuming folds the paused duration into `totalPausedMs` and shifts the absolute end time. Completing a paused session excludes paused time from `durationMinutes`.
5. **Exactly-once completion.** Completion is an atomic `findOneAndUpdate` guarded by `status: { $in: ['running', 'paused'] }`. Retries return the existing completed record (`alreadyCompleted: true`) and never create duplicate session records or double-count minutes. The client also ignores concurrent duplicate finish requests, keeps running state on transient network failures and retries with a throttled guard.
6. **Single active session per user.** Attempting to start another session returns `409 CONFLICT` with the existing active payload in `error.details`, which the client adopts instead of creating a second timer. On boot, the server first runs a one-time cleanup (`fixDuplicateActiveSessions`) that cancels older duplicate active sessions, then creates a unique partial index on `{ userId }` for `running`/`paused` sessions so the database enforces the invariant even under races.

---

## Analytics rules

- All numbers come from the user's stored tasks, events and completed focus sessions; nothing is randomly generated or estimated.
- Daily productivity score (0–100):
  - When tasks are due that day: `round((0.6 × completedDue / tasksDue + 0.4 × min(focusMinutes / goal, 1)) × 100)`.
  - When no tasks are due: `round(min(focusMinutes / goal, 1) × 100)`.
- Only completed sessions of type `focus` count toward focus minutes and streaks; breaks, cancelled sessions and running sessions are excluded.
- Weekly series (`granularity=week`) bucket days according to the user's saved `weekStartsOn` setting (Monday by default, or Sunday).
- `GET /api/analytics/daily?date=` refreshes and returns a materialised daily snapshot (`DailyStatistics`) for lightweight daily summaries.
- Demo data is confined to the explicitly seeded `demo@dayline.app` account and is always labelled as demo data.

---

## API overview

All responses use a consistent envelope:

```jsonc
// success
{ "success": true, "data": { /* … */ } }

// paginated success
{ "success": true, "data": { "items": [], "pagination": { "page": 1, "limit": 30, "total": 0, "pages": 1 } } }

// error
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "…", "details": [ /* optional */ ] } }
```

| Group | Endpoints |
| --- | --- |
| Auth | `GET /api/auth/config`, `POST /api/auth/register`, `POST /api/auth/send-otp`, `POST /api/auth/verify-otp`, `POST /api/auth/login`, `POST /api/auth/login/otp`, `POST /api/auth/login/otp/verify`, `POST /api/auth/password/forgot`, `POST /api/auth/password/reset`, `POST /api/auth/email/verify/send`, `POST /api/auth/email/verify/confirm`, `POST /api/auth/logout`, `GET /api/auth/google`, `GET /api/auth/google/callback`, `GET /api/auth/google/link`, `POST /api/auth/google/unlink`, `GET/PATCH/DELETE /api/auth/me`, `PATCH /api/auth/password`, `POST /api/auth/email/change/request`, `POST /api/auth/email/change/confirm`, `GET /api/auth/sessions`, `DELETE /api/auth/sessions`, `DELETE /api/auth/sessions/:id`, `GET /api/auth/activity` |
| Settings | `GET /api/settings`, `PATCH /api/settings` |
| Tasks | `GET /api/tasks` (`view`, `today`, `dueDate`, `search`, `priority`, `category`, `projectId`, `tag`, `stage`, `sort`, `direction`, `page`, `limit`), `GET /api/tasks/stats`, `GET/POST /api/tasks`, `GET/PATCH/DELETE /api/tasks/:id`, `POST /api/tasks/:id/complete`, `POST /api/tasks/:id/reopen`, `POST /api/tasks/quick-add`, `POST /api/tasks/quick-add/preview`, `POST /api/tasks/bulk`, `PATCH /api/tasks/reorder`, `POST /api/tasks/:id/dependencies`, `DELETE /api/tasks/:id/dependencies/:dependsOnId` |
| Task templates | `GET/POST /api/task-templates`, `GET/PATCH/DELETE /api/task-templates/:id`, `POST /api/task-templates/:id/apply` |
| Habits | `GET/POST /api/habits`, `PATCH/DELETE /api/habits/:id`, `POST /api/habits/:id/toggle` |
| Calendar | `GET /api/events?from=&to=`, `POST /api/events`, `PATCH/DELETE /api/events/:id` |
| Focus | `GET /api/focus/active`, `GET /api/focus/stats?today=`, `GET /api/focus/sessions`, `POST /api/focus/sessions`, `PATCH /api/focus/sessions/:id/pause`, `PATCH /api/focus/sessions/:id/resume`, `POST /api/focus/sessions/:id/complete`, `POST /api/focus/sessions/:id/cancel` |
| Analytics | `GET /api/analytics/overview`, `/summary`, `/series` (`granularity=day\|week`), `/categories`, `/insights`, `/daily?date=` |
| Projects | `GET/POST /api/projects`, `PATCH/DELETE /api/projects/:id` |
| Notes | `GET/POST /api/notes`, `PATCH/DELETE /api/notes/:id` |
| Notifications | `GET /api/notifications` (`unreadOnly`, `page`, `limit`), `PATCH /api/notifications/:id/read`, `POST /api/notifications/read-all` |
| Health | `GET /api/health` |

All routes except health, OTP config, register/login/OTP endpoints and the Google OAuth handshake require authentication. Dates are stored as timezone-free `YYYY-MM-DD` strings and interpreted in the user's configured timezone; timestamps are stored as UTC instants.

---

## Security

- Passwords hashed with **bcrypt** (12 rounds); hashes are never returned by any endpoint. Google-only accounts have no password hash.
- **OTP codes** (registration, passwordless sign-in, password reset, email change and email verification) are generated with `crypto.randomInt`, stored only as bcrypt hashes, expire after `OTP_EXPIRES_IN_MINUTES`, allow at most `OTP_MAX_ATTEMPTS` failed attempts, and are limited atomically per email (resend cooldown + `OTP_MAX_PER_HOUR` hourly cap) and per IP (auth limiter). Pending registration data is stored with the OTP and the `User` row is only created after successful verification. Unknown or ineligible emails receive the same generic response and consume the same rate-limit slot, preventing account enumeration.
- Sessions use a signed **JWT in an httpOnly, SameSite=Lax cookie** (Secure in production, 7-day expiry by default). Each JWT carries a `jti` matched to an `AuthSession` record, so devices can be listed and revoked individually or all at once; password resets and password changes revoke other sessions. No tokens are stored in `localStorage`.
- **CSRF protection** uses a double-submit cookie: a readable `dayline_csrf` cookie plus an `X-CSRF-Token` header on every state-changing request. The check is enforced for cookie-authenticated requests and exempts safe methods, Bearer-token API clients and unauthenticated requests (such as login/register).
- **Auth audit log** records sign-in, OTP, password, email, Google, session and account events per user for the Settings activity feed.
- **Google Sign-In** uses the server-side authorization-code flow with a random, single-use `state` value stored in a short-lived httpOnly cookie (CSRF protection). The code is exchanged server-side and the returned Google ID token is verified against `GOOGLE_CLIENT_ID`; only verified Google emails are accepted. The client secret never reaches the browser, and OAuth callback query strings are redacted from request logs. Linking is only available through the server redirect flow (no client-supplied Google IDs are accepted).
- **Zod** validation on every body, query and route parameter; unknown/invalid data is rejected with structured `422` errors.
- Request payloads are sanitised to strip keys starting with `$` or containing `.` (defence in depth against operator injection).
- **Helmet** security headers with a strict Content Security Policy (self-only scripts, Cloudinary images, no framing/objects, HTTPS upgrade in production), **CORS allowlist** from `CLIENT_ORIGIN`, body size limits, and **rate limiting** (stricter on auth endpoints).
- **Per-user isolation** on every query and mutation: accessing another user's task, event, focus session, project, note or notification returns `404`.
- Account deletion requires the password for password accounts, while Google-only accounts use an explicit confirmation; it removes all of the user's data (tasks, projects, events, focus sessions, statistics, notes, notifications, settings and OTP records) and destroys the user's Cloudinary avatar asset if present.
- Secrets live only in `backend/.env`, which is git-ignored. No credentials are hardcoded in application code (the demo seeder is opt-in and uses a dedicated demo account).

---

## Testing

```bash
npm test
```

- **Backend** (`backend/src/tests`, 103 integration tests): Supertest against the real Express app and a dedicated MongoDB database (`MONGODB_URI_TEST`, default `mongodb://127.0.0.1:27017/dayline_test`). Each test starts from a clean database. The test environment blanks `SMTP_*` variables so OTP codes are captured from the console during the real two-step registration flow. Coverage includes OTP registration/verification, the public OTP config endpoint, auth/session/account lifecycle, CSRF enforcement and Bearer exemption, active session listing/revocation, password change/reset, passwordless OTP login, email change/verification, Google OAuth redirect/state/error handling and account link/unlink, validation, task CRUD/views/filters/sorting/pagination/stats/recurrence, natural-language quick-add parsing, estimates vs focus minutes, manual reordering, bulk actions, kanban stage sync, dependencies/cycle detection, task templates, habits/streaks, event/project/note CRUD, focus lifecycle (start, duplicate 409 payload, pause/resume, completion idempotency, cancellation, auto-expiry, goal notifications, history filters, streaks), settings/widget normalisation, notifications and analytics math (including `weekStartsOn=0` weekly buckets), empty states and cross-user isolation.
- **Frontend** (Vitest + jsdom, 64 tests): date/utility helpers, API client CSRF header handling, the persistent focus timer store state machine (start/404/409/500 handling, pause/resume/reset, completion retries, reload recovery, throttling), the `ProgressRing` component and guest routing/Google button rendering.

> The backend test suite requires a running MongoDB instance. It uses `dayline_test` by default and will not touch your development database.

---

## Production build & deployment

```bash
npm run build
NODE_ENV=production npm start
```

- `npm run build` compiles the backend to `backend/dist` and builds the frontend to `frontend/dist` (vendor chunks for React, charts and motion). Production builds register the service worker and point the manifest/favicon at the generated DAYLINE icons.
- With `NODE_ENV=production` and `SERVE_STATIC=true` (default), Express serves `frontend/dist` and falls back to `index.html` for client-side routes, so a single process on `PORT` (default 4000) serves both API and UI. Hashed `/assets/*` files are cached immutably; `index.html`, `sw.js`, `manifest.json` and `logo.svg` revalidate; missing static assets return `404` instead of the SPA shell. Make sure `frontend/.env` is not pointing `VITE_API_URL` at a different host unless you intend a split deployment.
- Serve the app over **HTTPS** in production so the `Secure` auth cookie and service worker/push APIs work; configure a reverse proxy (Nginx, Caddy, a PaaS router) in front of Express as needed.
- Required production variables: `MONGODB_URI`, `JWT_SECRET` (32+ characters), `CLIENT_ORIGIN` set to your real frontend origin(s), `FRONTEND_URL` set to your real frontend URL, and the `SMTP_*` variables (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` - the API exits with a clear error in production if mail is not configured). Optionally set `PORT`, `JWT_EXPIRES_IN`, `COOKIE_NAME`, `COOKIE_SAMESITE=none` with `COOKIE_SECURE=true` for cross-site hosting, `CLOUDINARY_*` (avatar uploads), `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` / `VAPID_EMAIL` (persistent Web Push keys; run `npx web-push generate-vapid-keys`), and `OTP_*` (code length/expiry/attempts/cooldown).

### Deploying the backend on Render

`backend/.env` is git-ignored and is not present on Render, so production configuration must be added to the Render service's **Environment** tab:

- Set `MONGODB_URI` to your MongoDB Atlas SRV URI. If the logs show `127.0.0.1:27017`, the Render environment variable is still pointing to the old local database - replace it with the Atlas URI.
- In MongoDB Atlas, add Render under **Network Access** (allow Render's outbound IPs or `0.0.0.0/0` if using a standard Render service).
- URL-encode special characters in the Atlas database password (for example `@` becomes `%40`).
- Use build command `npm install && npm run build` and start command `npm start` from the repository root (or build/run the provided `backend/Dockerfile`).
- Set `JWT_SECRET`, `CLIENT_ORIGIN`, `FRONTEND_URL`, and the required production `SMTP_*` variables in the same Environment tab.

The API fails fast with a clear configuration error if `MONGODB_URI` still points to localhost in production or on Render.
- For Google Sign-In in production, add `https://<your-backend-domain>/api/auth/google/callback` (matching `GOOGLE_REDIRECT_URI`) to the Google OAuth client's Authorized redirect URIs, and set `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` on the server. Do not leave `GOOGLE_REDIRECT_URI=http://localhost:4000/...` in the Render environment.
- To host the frontend separately on a different site, build with `VITE_API_URL=https://api.example.com/api` (the bare origin `https://api.example.com` is also accepted and gets `/api` appended), set `SERVE_STATIC=false` on the API, add the frontend origin to `CLIENT_ORIGIN`, set `FRONTEND_URL` to the frontend origin, and set `COOKIE_SAMESITE=none` + `COOKIE_SECURE=true` so the auth cookie works cross-site.
- `npm run seed` is intentionally blocked when `NODE_ENV=production` unless `--force` is passed.

### Deploying the frontend on Vercel

- Import the repository into Vercel with **Root Directory** set to `frontend` (the included `frontend/vercel.json` configures the Vite build and the SPA rewrite so routes such as `/login` and `/settings` do not return Vercel's `404 NOT_FOUND`). A root-level `vercel.json` is also provided if the project is deployed from the repository root.
- Add `VITE_API_URL=https://<your-backend-domain>/api` in the Vercel project's Environment Variables and **redeploy** — Vite embeds this value at build time. Without it, production requests such as `/api/auth/google` hit the Vercel domain and return `404 NOT_FOUND`.
- On the backend, set `FRONTEND_URL` and `CLIENT_ORIGIN` to the Vercel production origin (for example `https://dayline.vercel.app`), set `COOKIE_SAMESITE=none` and `COOKIE_SECURE=true`, and set `GOOGLE_REDIRECT_URI=https://<your-backend-domain>/api/auth/google/callback`. Register that exact callback URL in Google Cloud Console.
- Avatar uploads require a Cloudinary API key with **upload/create** permission (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` set on the backend). A restricted key returns `403 ... missing permissions (actions=["create"])` from Cloudinary, which the API reports as `502 AVATAR_UPLOAD_FAILED`; create an unrestricted key in Cloudinary and update the backend environment.

### Notes and intentional boundaries

- **Reminders & Push Notifications** — in-app reminders for tasks and events with browser notification support; Web Push notifications via VAPID (persistent keys recommended); background scheduler with timezone handling and retry logic; clicking a notification opens the relevant task, event or focus view.
- Registration requires email OTP verification; existing sessions without a `jti` remain valid, while new logins are tracked as revocable sessions.
- Calendar events do not recur; recurring tasks support daily, weekdays, weekly and monthly schedules.
- The app includes a production-only PWA service worker (offline shell, static caching, push handling) and intentionally contains no Windows/PC monitoring, remote desktop, companion agent, WebSocket layer or real-time sync server.
