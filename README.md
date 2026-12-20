# DAYLINE

**Own your time.** DAYLINE is a standalone personal productivity workspace that brings tasks, a visual day planner, a reliable focus timer and real progress analytics into one calm interface — available in light and dark themes on desktop and mobile.

It is a complete full-stack application: a React + TypeScript single-page app backed by a secured Node.js REST API and MongoDB.

---

## Highlights

- **Overview dashboard** — daily progress, next-up schedule, a quick-start focus timer, productivity score, upcoming deadlines/tasks, quick actions, a short daily summary and notes. Widgets can be shown, hidden and reordered, and the layout is saved per account.
- **Task manager** — create, edit, complete, reopen and delete tasks; views for Today, Upcoming, Overdue, Completed and All; search, priority/category/project filters, sorting, pagination, subtasks, tags, projects, optional due times and reminders, and recurring tasks (daily, weekdays, weekly, monthly) that generate their next occurrence exactly once on completion.
- **Calendar & timeline** — month view, day timeline with 15-minute snapping, click an empty slot to add an event, drag vertically to reschedule, overlap-aware event layout, per-day summary strip, and a daily deadline strip fed by tasks due that day.
- **Focus Room** — a persistent Pomodoro-style timer with focus / short break / long break modes, task linking, focus goal notifications, procedural Web Audio ambience (no external media files), session history and a distraction-free fullscreen mode.
- **Analytics** — real charts computed only from stored data: productivity scores, tasks completed, focus minutes and scheduled time over presets (`This week`, `This month`, `Last 30 days`, `Last 90 days`) or a custom range of up to a year, category breakdowns and data-driven insights. Sparse or empty accounts get explicit empty states instead of invented numbers.
- **Settings** — profile and timezone, light/dark/system theme, week start, 12h/24h clock, focus defaults, daily focus goal, reminder preferences, dashboard layout, project management, JSON data export, and password-confirmed account deletion (which removes the account's data).
- **Accounts & security** — email/password registration and login, httpOnly cookie sessions, protected API and client routes, and strict per-user data isolation.

---

## Tech stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 18, TypeScript, Vite 6, Tailwind CSS 3, Framer Motion, Lucide icons, React Router 6, Zustand 5, TanStack Query 5, Recharts, React Hot Toast, date-fns, Zod |
| Backend | Node.js 20+, TypeScript, Express 4, MongoDB, Mongoose 8, Zod validation, JWT (`jsonwebtoken`), bcryptjs, Helmet, `express-rate-limit`, `cookie-parser`, CORS allowlist |
| Tests | Vitest, Supertest (API integration tests against MongoDB), Testing Library + jsdom (frontend unit tests) |
| Tooling | npm workspaces, ESLint, `tsx`, `concurrently` |

---

## Prerequisites

- **Node.js 20 or newer** and npm 10+
- **MongoDB** running locally (e.g. `mongodb://127.0.0.1:27017`) or a MongoDB Atlas connection string

No other services, external APIs or background workers are required. DAYLINE has no PWA/service-worker layer, no WebSocket layer and no third-party integrations.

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

`npm run setup` copies `backend/.env.example` to `backend/.env` (never overwriting an existing file) and fills `JWT_SECRET` with 48 random bytes. Review `MONGODB_URI` and `CLIENT_ORIGIN` in `backend/.env` if your setup differs from the defaults.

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
| `MONGODB_URI` | **Yes** | — | MongoDB connection string, e.g. `mongodb://127.0.0.1:27017/dayline`. |
| `JWT_SECRET` | **Yes** | — | At least 32 characters. Generated by `npm run setup`. |
| `JWT_EXPIRES_IN` | No | `7d` | Session token lifetime. |
| `CLIENT_ORIGIN` | No | `http://localhost:5173` | Comma-separated browser origins allowed by CORS. |
| `COOKIE_NAME` | No | `dayline_token` | Name of the httpOnly auth cookie. |
| `MONGODB_URI_TEST` | No | `mongodb://127.0.0.1:27017/dayline_test` | Database used by the automated API tests. |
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
│     │                         # FocusSession, DailyStatistics, Note, Notification
│     ├─ validators/            # Zod schemas for bodies, queries and params
│     ├─ middleware/            # auth, validation, sanitisation, rate limits, errors
│     ├─ services/              # business logic (auth, tasks, focus, analytics, …)
│     ├─ controllers/           # thin HTTP adapters
│     ├─ routes/                # /api/* routers
│     ├─ utils/                 # date helpers, JWT/cookie helpers, responses, errors
│     ├─ scripts/seed.ts        # explicit opt-in demo seeder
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
- Views: **Today**, **Upcoming**, **Overdue**, **Completed** and **All**, computed per user timezone.
- Search by title/description/tags, filter by priority, category and project, sort by due date, priority, title or creation/update date, and paginate.
- Create/edit dialog with title, description, due date/time, priority, category, project, tags, optional `reminderAt`, recurrence and subtasks.
- Complete/reopen/delete with confirmations and toasts. Completing a recurring task creates the next occurrence once; reopening never duplicates it.
- Project manager dialog for creating, renaming, recolouring, archiving and deleting projects (tasks are kept and unassigned on deletion).

### Calendar & Timeline (`/calendar`)
- Month grid with event indicators; selecting a day opens the day timeline.
- Timeline renders events from 00:00–24:00 in 56 px hour rows with overlap lanes, and a task-deadline strip for that day.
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
- Insights: most productive day, average daily focus minutes, task completion rate, best focus streak, most active category and active days.
- Everything is derived from the database for the signed-in user. If there is not enough data, the page shows a clear empty state and narrative copy explains what will appear.

### Settings (`/settings`)
- Profile (name, timezone), theme (light / dark / system), week start, time format, focus durations, daily focus goal and reminder preferences.
- Dashboard widget visibility/order, project management.
- Data export as a JSON download (account profile, settings, projects, tasks, events, focus sessions, notes, analytics, task/focus stats).
- Log out, and delete account with password confirmation.
- Settings changes are persisted to MongoDB and reflected immediately across the app (theme, clock format, week start, focus timer defaults, reminders).

### Authentication
- `/login` and `/register` with client + server validation, show/hide password, helpful error messages and safe redirect back to the originally requested page.
- Registration starts with clean defaults, a welcome notification and a light theme.

---

## How the focus timer stays reliable

The timer never depends on a JavaScript interval "counting down" in memory:

1. **Server is the source of truth.** Starting a session stores `startedAt`, `plannedMinutes`, `totalPausedMs`, `status` and a timezone-derived `date` in MongoDB. The API returns the absolute `endsAt` and `remainingSeconds`.
2. **Persistent client state.** The Zustand timer store is persisted to `localStorage` (`dayline:timer`) with the session id, `endsAt`, mode and task link. Reloading the page, navigating between routes or closing and reopening the browser restores the running timer immediately.
3. **Recovery.** On load the client calls `GET /api/focus/active` and adopts the active session. The server auto-completes running sessions whose end time has passed (with a small 2-second grace window) and returns the authoritative state.
4. **Pause/resume correctness.** Pausing stores `pausedAt`; resuming folds the paused duration into `totalPausedMs` and shifts the absolute end time. Completing a paused session excludes paused time from `durationMinutes`.
5. **Exactly-once completion.** Completion is an atomic `findOneAndUpdate` guarded by `status: { $in: ['running', 'paused'] }`. Retries return the existing completed record (`alreadyCompleted: true`) and never create duplicate session records or double-count minutes. The client also ignores concurrent duplicate finish requests, keeps running state on transient network failures and retries with a throttled guard.
6. **Single active session per user.** Attempting to start another session returns `409 CONFLICT` with the existing active payload in `error.details`, which the client adopts instead of creating a second timer.

---

## Analytics rules

- All numbers come from the user's stored tasks, events and completed focus sessions; nothing is randomly generated or estimated.
- Daily productivity score (0–100):
  - When tasks are due that day: `round((0.6 × completedDue / tasksDue + 0.4 × min(focusMinutes / goal, 1)) × 100)`.
  - When no tasks are due: `round(min(focusMinutes / goal, 1) × 100)`.
- Only completed sessions of type `focus` count toward focus minutes and streaks; breaks, cancelled sessions and running sessions are excluded.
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
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET/PATCH/DELETE /api/auth/me` |
| Settings | `GET /api/settings`, `PATCH /api/settings` |
| Tasks | `GET /api/tasks` (`view`, `today`, `dueDate`, `search`, `priority`, `category`, `projectId`, `sort`, `direction`, `page`, `limit`), `GET /api/tasks/stats`, `GET/POST /api/tasks`, `GET/PATCH/DELETE /api/tasks/:id`, `POST /api/tasks/:id/complete`, `POST /api/tasks/:id/reopen` |
| Calendar | `GET /api/events?from=&to=`, `POST /api/events`, `PATCH/DELETE /api/events/:id` |
| Focus | `GET /api/focus/active`, `GET /api/focus/stats?today=`, `GET /api/focus/sessions`, `POST /api/focus/sessions`, `PATCH /api/focus/sessions/:id/pause`, `PATCH /api/focus/sessions/:id/resume`, `POST /api/focus/sessions/:id/complete`, `POST /api/focus/sessions/:id/cancel` |
| Analytics | `GET /api/analytics/overview`, `/summary`, `/series` (`granularity=day\|week`), `/categories`, `/insights`, `/daily?date=` |
| Projects | `GET/POST /api/projects`, `PATCH/DELETE /api/projects/:id` |
| Notes | `GET/POST /api/notes`, `PATCH/DELETE /api/notes/:id` |
| Notifications | `GET /api/notifications` (`unreadOnly`, `page`, `limit`), `PATCH /api/notifications/:id/read`, `POST /api/notifications/read-all` |
| Health | `GET /api/health` |

All routes except health and login/register require authentication. Dates are stored as timezone-free `YYYY-MM-DD` strings and interpreted in the user's configured timezone; timestamps are stored as UTC instants.

---

## Security

- Passwords hashed with **bcrypt** (12 rounds); hashes are never returned by any endpoint.
- Sessions use a signed **JWT in an httpOnly, SameSite=Lax cookie** (Secure in production, 7-day expiry by default). No tokens are stored in `localStorage`.
- **Zod** validation on every body, query and route parameter; unknown/invalid data is rejected with structured `422` errors.
- Request payloads are sanitised to strip keys starting with `$` or containing `.` (defence in depth against operator injection).
- **Helmet** security headers, **CORS allowlist** from `CLIENT_ORIGIN`, body size limits, and **rate limiting** (stricter on auth endpoints).
- **Per-user isolation** on every query and mutation: accessing another user's task, event, focus session, project, note or notification returns `404`.
- Account deletion requires password confirmation and removes the user's data.
- Secrets live only in `backend/.env`, which is git-ignored. No credentials are hardcoded in application code (the demo seeder is opt-in and uses a dedicated demo account).

---

## Testing

```bash
npm test
```

- **Backend** (`backend/src/tests`, 65 integration tests): Supertest against the real Express app and a dedicated MongoDB database (`MONGODB_URI_TEST`, default `mongodb://127.0.0.1:27017/dayline_test`). Each test starts from a clean database. Coverage includes auth/session/account lifecycle, validation, task CRUD/views/filters/sorting/pagination/stats/recurrence, event/project/note CRUD, focus lifecycle (start, duplicate 409 payload, pause/resume, completion idempotency, cancellation, auto-expiry, goal notifications, history filters, streaks), settings/widget normalisation, notifications and analytics math, empty states and cross-user isolation.
- **Frontend** (Vitest + jsdom, 58 tests): date/utility helpers, the persistent focus timer store state machine (start/404/409/500 handling, pause/resume/reset, completion retries, reload recovery, throttling) and the `ProgressRing` component.

> The backend test suite requires a running MongoDB instance. It uses `dayline_test` by default and will not touch your development database.

---

## Production build & deployment

```bash
npm run build
NODE_ENV=production npm start
```

- `npm run build` compiles the backend to `backend/dist` and builds the frontend to `frontend/dist` (vendor chunks for React, charts and motion).
- With `NODE_ENV=production` and `SERVE_STATIC=true` (default), Express serves `frontend/dist` and falls back to `index.html` for client-side routes, so a single process on `PORT` (default 4000) serves both API and UI. Make sure `frontend/.env` is not pointing `VITE_API_URL` at a different host unless you intend a split deployment.
- Serve the app over **HTTPS** in production so the `Secure` auth cookie is sent; configure a reverse proxy (Nginx, Caddy, a PaaS router) in front of Express as needed.
- Required production variables: `MONGODB_URI`, `JWT_SECRET` (32+ characters), `CLIENT_ORIGIN` set to your real frontend origin(s), and optionally `PORT`, `JWT_EXPIRES_IN`, `COOKIE_NAME`.
- To host the frontend separately, build with `VITE_API_URL=https://api.example.com/api`, set `SERVE_STATIC=false` on the API, and add the frontend origin to `CLIENT_ORIGIN` so CORS + credentials work.
- `npm run seed` is intentionally blocked when `NODE_ENV=production` unless `--force` is passed.

### Notes and intentional boundaries

- Reminders (events and task `reminderAt`) and browser notifications are evaluated client-side by `ReminderWatcher` while the app is open in a browser tab; there is no email/push delivery service.
- Password reset / email verification flows are not included; registration and login are immediate.
- Calendar events do not recur; recurring tasks support daily, weekdays, weekly and monthly schedules.
- The app deliberately contains no Windows/PC monitoring, remote desktop, companion agent, WebSocket or PWA/service-worker functionality.
