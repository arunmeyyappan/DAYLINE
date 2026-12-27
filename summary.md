# DAYLINE — Project Summary (AI Handoff Document)

> Generated from the current repository state (branch `main`, latest commit `0198c0e`).
> Use this document as context when proposing or implementing new features.
> The existing `README.md` is mostly accurate but **out of date in a few places** (OTP email verification, avatars, extra themes, onboarding tour, calendar week view). See **Known Issues & Stale Docs** at the end.

---

## 1. What Is DAYLINE?

**DAYLINE** is a full-stack personal productivity and time-management web app ("Own your time"). It combines:

- **Tasks** — projects, subtasks, tags, priorities, categories, due dates/times, reminders, recurring tasks.
- **Calendar & timeline** — month / week / day views, 15-minute drag-and-drop timeline, overlap layout, per-day deadline strip.
- **Focus Room** — server-authoritative Pomodoro-style timer (focus / short break / long break), task linking, procedural Web Audio ambience, fullscreen zen mode, session history, streak tracking.
- **Analytics** — real data only, 0–100 productivity score, charts, category breakdown, insights, period comparison, up to 366-day range.
- **Overview dashboard** — customizable, reorderable widgets persisted per account.
- **Notes** — pinned/unpinned quick notes shown on dashboard.
- **Notifications** — welcome, focus-goal reached, bell inbox; reminders are client-side.
- **Accounts** — email/password with **OTP email verification on registration**, optional **Google OAuth**, profile photo upload via **Cloudinary**, account deletion, JSON data export.
- **Personalization** — 6 themes (Light, Dark, System, Sunrise, Ocean, Midnight), 12h/24h clock, week start, focus defaults, onboarding product tour.

It is a standalone SPA + REST API. Deliberately **no** desktop agent, WebSocket, PWA/service worker, push/email reminder service, or third-party tracking.

---

## 2. Tech Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 18, TypeScript 5.7, Vite 6, Tailwind CSS 3, Framer Motion 11, Lucide React, React Router 6, Zustand 5 (persist middleware), TanStack Query 5, Recharts 2, React Hot Toast, date-fns 4, Zod 3, clsx + tailwind-merge, `@fontsource-variable/inter` |
| Backend | Node.js ≥ 20, TypeScript, Express 4, MongoDB + Mongoose 8, Zod validation, JWT (`jsonwebtoken`) in httpOnly cookie or Bearer header, bcryptjs (12 rounds), `google-auth-library` (OAuth 2.0 code flow), Cloudinary + multer + multer-storage-cloudinary (avatars), nodemailer (OTP email via SMTP), Helmet, express-rate-limit, cookie-parser, CORS allowlist |
| Tests | Vitest, Supertest (backend integration against real MongoDB test DB), Testing Library + jsdom (frontend) |
| Tooling | npm workspaces (`backend`, `frontend`), ESLint 8, `tsx`, `concurrently`, Vite dev proxy |

---

## 3. Repository Layout

```text
DAYLINE/
├─ package.json                  # npm workspaces + root scripts
├─ package-lock.json
├─ README.md                     # user-facing docs (partially stale)
├─ summary.md                    # this handoff document
├─ scripts/setup-env.mjs         # copies backend/.env.example -> backend/.env, injects random JWT_SECRET
├─ .kilo/agents/data.md          # unrelated Kilo agent config (not part of app)
├─ backend/
│  ├─ .env.example               # env template (NOTE: SMTP placeholders are non-empty — see issues)
│  ├─ package.json
│  ├─ tsconfig.json              # CommonJS, strict, outDir dist
│  ├─ vitest.config.ts           # node env, no file parallelism, 20s timeout
│  └─ src/
│     ├─ server.ts               # boots DB, listens on PORT, graceful shutdown
│     ├─ app.ts                  # Express app factory (also used by tests)
│     ├─ constants.ts            # categories, priorities, recurrences, focus types, widget ids, labels/colors
│     ├─ config/env.ts           # Zod-validated env + derived flags (google/cloudinary/smtp/otp configured)
│     ├─ config/database.ts      # connect/disconnect mongoose
│     ├─ models/                 # User, UserSettings, Project, Task, CalendarEvent, FocusSession,
│     │                          # DailyStatistics, Note, Notification, OtpCode, index.ts, schemaOptions.ts
│     ├─ validators/             # Zod schemas (auth, task, event, focus, project/note, settings, analytics, common)
│     ├─ middleware/             # auth, validate, errorHandler, rateLimit, sanitize, requestLogger
│     ├─ services/               # business logic (auth, otp, googleAuth, task, event, focus, project, note,
│     │                          # notification, settings, stats, analytics)
│     ├─ controllers/            # thin HTTP adapters
│     ├─ routes/                 # Express routers mounted under /api/*
│     ├─ utils/                  # AppError, asyncHandler, auth (JWT/cookies), date, response, cloudinaryConfig
│     ├─ scripts/seed.ts         # opt-in demo data seeder
│     ├─ types/express.d.ts      # Request.user augmentation
│     └─ tests/                  # 7 test files + setup/helpers (uses real MongoDB test database)
└─ frontend/
   ├─ public/.htaccess           # Apache SPA rewrite/cache/security/MIME/compression config
   ├─ index.html
   ├─ vite.config.ts             # dev proxy /api -> :4000, manual chunks (react/charts/motion), Vitest config
   ├─ tsconfig.json
   ├─ tailwind.config.js
   └─ src/
      ├─ main.tsx                # React root: QueryClientProvider + BrowserRouter + App
      ├─ App.tsx                 # lazy routes gated by auth status
      ├─ index.css               # CSS variables, light/dark + sunrise/ocean/midnight themes, component utilities
      ├─ types/index.ts          # all shared API/domain TypeScript types
      ├─ pages/                  # Landing, Login, Register, Overview, Tasks, Calendar, Focus, Analytics, Settings, NotFound
      ├─ components/
      │  ├─ layout/              # AppShell, AuthLayout, ProtectedRoute, TimerEngine, ReminderWatcher,
      │  │                       # NotificationsBell, ThemeToggle, Logo, AppErrorBoundary
      │  ├─ dashboard/           # DashboardWidgets (8 widgets), CustomizeDashboardDialog
      │  ├─ tasks/               # TaskDialog, TaskCard, ProjectManagerDialog
      │  ├─ calendar/            # DayTimeline, EventDialog
      │  ├─ notes/               # NoteDialog
      │  ├─ ui/                  # Button, Badge, Card, Dialog, ConfirmDialog, Form, Popover, ProgressRing,
      │  │                       # SegmentedControl, Skeleton, StatCard, PageHeader, EmptyState, GoogleIcon
      │  └─ TutorialStepper.tsx  # first-run product tour modal (6 steps)
      ├─ stores/                 # authStore, themeStore, timerStore (+ tests)
      ├─ hooks/                  # queries.ts (TanStack Query hooks), useNow, useThemeMode
      ├─ lib/                    # api.ts, dates.ts, constants.ts, audio.ts, timeline.ts, summary.ts,
      │                          # queryClient.ts, utils.ts
      └─ test/setup.ts
```

`backend/dist` and `frontend/dist` may exist locally from builds; both are git-ignored.

---

## 4. Setup, Scripts & Environment

### Root scripts (`package.json`)

| Command | What it does |
| --- | --- |
| `npm run setup` | Creates `backend/.env` from `.env.example` if missing; fills a random 48-byte hex `JWT_SECRET`. Idempotent. |
| `npm run dev` | Runs backend (`tsx watch src/server.ts`) + frontend (`vite`) concurrently. Web `:5173`, API `:4000`. Vite proxies `/api`. |
| `npm run seed` | Seeds only demo account `demo@dayline.app` / `DaylineDemo123!` (18 tasks, 9 events, 23 focus sessions, 4 notes, 3 projects, 2 notifications, focus goal 60m). **Deletes/recreates only that account's data.** Refuses in production unless `--force`. |
| `npm run build` | `tsc` backend -> `backend/dist`, frontend `tsc --noEmit && vite build` -> `frontend/dist`. |
| `npm start` | `node dist/server.js` (production API; also serves `frontend/dist` when `NODE_ENV=production`, `SERVE_STATIC=true`). |
| `npm run typecheck` | `tsc --noEmit` both workspaces. |
| `npm run lint` | ESLint both workspaces (frontend `--max-warnings 0`). |
| `npm test` | Backend Vitest + frontend Vitest. |

Backend-only scripts: `dev`, `build`, `start`, `typecheck`, `lint`, `test`, `test:watch`, `seed`.

### Backend env (`backend/.env`) — validated in `backend/src/config/env.ts`

| Variable | Required | Default | Notes |
| --- | --- | --- | --- |
| `NODE_ENV` | No | `development` | `development` / `test` / `production` |
| `PORT` | No | `4000` | |
| `MONGODB_URI` | **Yes** | - | MongoDB Atlas connection string |
| `JWT_SECRET` | **Yes** | — | Min 32 chars |
| `JWT_EXPIRES_IN` | No | `7d` | JWT lifetime; cookie maxAge is hardcoded 7 days |
| `CLIENT_ORIGIN` | No | `http://localhost:5173` | Comma-separated CORS allowlist |
| `COOKIE_NAME` | No | `dayline_token` | |
| `COOKIE_SAMESITE` | No | `lax` | `lax` / `strict` / `none` |
| `COOKIE_SECURE` | No | `true` in prod | `"true"` / `"false"` |
| `FRONTEND_URL` | No | first `CLIENT_ORIGIN` | OAuth redirect target |
| `SERVE_STATIC` | No | `true` | Serve `frontend/dist` in prod |
| `GOOGLE_CLIENT_ID/SECRET/REDIRECT_URI` | Optional | — | Google Sign-In disabled unless all 3 set |
| `CLOUDINARY_CLOUD_NAME/API_KEY/API_SECRET` | Optional | — | Avatar uploads disabled without all 3 (currently missing from `.env.example`!) |
| `SMTP_HOST/PORT/USER/PASS/FROM_NAME/FROM` | Optional | port 587, name `DAYLINE` | OTP email; if incomplete, OTP is printed to console |
| `OTP_LENGTH` | No | `6` | 4–10 |
| `OTP_EXPIRES_IN_MINUTES` | No | `10` | |
| `OTP_MAX_ATTEMPTS` | No | `5` | |
| `OTP_RESEND_COOLDOWN_SECONDS` | No | `60` | |
| `MONGODB_URI_TEST` | No | `mongodb://127.0.0.1:27017/dayline_test` | Used by tests; collections wiped between tests |

### Frontend env (`frontend/.env`, optional)

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | empty → `/api` | API base URL for split hosting |
| `VITE_API_PROXY_TARGET` | `http://localhost:4000` | Vite dev proxy target |

---

## 5. Backend Architecture

Layered pattern: **route → middleware (auth / validate / rate limit) → controller → service → Mongoose model**. Controllers are thin and wrap with `asyncHandler`; all responses use `sendSuccess` / `sendPaginated`:

```jsonc
// success
{ "success": true, "data": { ... } }
// paginated
{ "success": true, "data": { "items": [...], "pagination": { "page": 1, "limit": 30, "total": 0, "pages": 1 } } }
// error (handled centrally)
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [{ "path": "email", "message": "..." }] } }
```

- `AppError` factory methods: `badRequest` (400), `unauthorized` (401), `forbidden` (403), `notFound` (404), `conflict` (409), `unprocessable` (422), `tooManyRequests` (429).
- `requireAuth` (`middleware/auth.ts`) reads JWT from `env.COOKIE_NAME` cookie **or** `Authorization: Bearer <token>`, verifies it, re-loads user (`name email timezone`) so deleted accounts lose access, attaches `req.user`.
- `validate()` (`middleware/validate.ts`) replaces `req.params/query/body` with parsed Zod output; failures become 422 with field details.
- `sanitizeRequest` strips keys starting with `$` or containing `.` from `req.body` only.
- `errorHandler` maps AppError, ZodError, Mongoose ValidationError/CastError, MulterError (413/422), JSON syntax error, duplicate key (409), fallback 500.
- Rate limits: `authLimiter` 30 req / 15 min on auth routes; `apiLimiter` 2000 req / 15 min on all `/api`; both skipped in `NODE_ENV=test`.
- Request logger skips tests; redacts query string for `/api/auth/google/callback`.
- Helmet with `crossOriginResourcePolicy: same-site`; CORS credentials true; JSON/urlencoded limit 2 MB.
- Production static serving: if `NODE_ENV=production && SERVE_STATIC !== 'false'`, serves `../../frontend/dist` and SPA fallback to `index.html`.

### Data Models (`backend/src/models/`)

All schemas use `baseSchemaOptions` (timestamps, no `__v`, JSON transform `_id` → `id`, deletes `passwordHash`). Dates that represent calendar days are **timezone-free `YYYY-MM-DD` strings**; timestamps are UTC `Date`s.

| Model | Collection / key fields |
| --- | --- |
| **User** | `name`, `email` (unique lowercase), `emailVerified` (default false), `passwordHash` (`select:false`), `googleId` (unique sparse), `avatarUrl`, `avatarPublicId`, `timezone` (default UTC) |
| **UserSettings** | one per user (`userId` unique): `theme` (light/dark/system/sunrise/ocean/midnight), `weekStartsOn` (0/1, default 1), `timeFormat` (12h/24h, default 24h), `focus {focusMinutes 25, shortBreakMinutes 5, longBreakMinutes 15, longBreakInterval 4}`, `dailyFocusGoalMinutes` (15–720, default 120), `notifications {taskReminders, eventReminders, focusReminders, browserNotifications}`, `dashboardWidgets [{id, visible, order}]`, `onboardingCompleted` (default false) |
| **Project** | `userId`, `name` (unique per user), `color` hex (default `#8B78F6`), `archived` (default false) |
| **Task** | `userId`, `projectId?`, `title`, `description`, `dueDate?` `YYYY-MM-DD`, `dueTime?` `HH:mm`, `priority` low/medium/high/urgent, `priorityRank` 0–3, `category` (8 categories), `tags[]`, `reminderAt?` Date, `recurrence` none/daily/weekdays/weekly/monthly, `status` pending/completed, `completedAt?`, `completedOn?` date string, `subtasks [{_id, title, completed}]`. Indexes on userId+status+dueDate, userId+dueDate, userId+completedOn, userId+updatedAt |
| **CalendarEvent** | `userId`, `title`, `description`, `date` `YYYY-MM-DD`, `startTime`, `endTime` (`HH:mm`), `location`, `category`, `reminderMinutes` (0–10080 or null) |
| **FocusSession** | `userId`, `taskId?`, `type` focus/short_break/long_break, `plannedMinutes` (1–180), `startedAt`, `endedAt?`, `pausedAt?`, `totalPausedMs`, `durationMinutes`, `status` running/paused/completed/cancelled, `date` (local date at start), `note`. Indexes on userId+startedAt, userId+date+status, userId+status |
| **DailyStatistics** | materialised snapshot per (userId, date) unique: `tasksDue`, `tasksCompleted`, `focusMinutes`, `focusSessions`, `scheduledMinutes`, `productivityScore` |
| **Note** | `userId`, `title` (default "Untitled note", max 120), `content` (max 10000), `pinned` |
| **Notification** | `userId`, `type` system/focus/task/event, `title`, `body`, `link`, `read`. Index userId+read+createdAt |
| **OtpCode** | `email`, `code` (bcrypt hash), `purpose` register/login/email_verification, `attempts`, `usedAt`, `expiresAt`, `pendingName`, `pendingPasswordHash`, `pendingTimezone`; TTL index on `expiresAt` |

### API Endpoints

Envelope & auth rules as above. All `/api/*` except `GET /api/health`, `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/send-otp`, `POST /api/auth/verify-otp`, `GET /api/auth/google`, `GET /api/auth/google/callback` require auth.

| Group | Endpoints |
| --- | --- |
| **Health** | `GET /api/health` |
| **Auth** | `POST /api/auth/register` (starts OTP registration — returns `{ email, expiresInMinutes, otpSent: true, emailVerified: false }`, **no user/cookie yet**), `POST /api/auth/send-otp` (resend registration code), `POST /api/auth/verify-otp` (consumes code, creates account, sets cookie, returns `{user, settings, emailVerified:true}`), `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/google`, `GET /api/auth/google/callback`, `GET /api/auth/me`, `PATCH /api/auth/me` (`{name?, timezone?}`), `DELETE /api/auth/me` (`{password?}`) |
| **Avatar** | `POST /api/avatar/upload` (multipart field `image`, JPEG/PNG/WebP/GIF ≤ 5 MB, stored in Cloudinary folder `dayline/avatars`, 512×512 face crop), `DELETE /api/avatar` |
| **Settings** | `GET /api/settings`, `PATCH /api/settings` (partial: theme, weekStartsOn, timeFormat, focus, dailyFocusGoalMinutes, notifications, dashboardWidgets, onboardingCompleted) |
| **Tasks** | `GET /api/tasks` (`view=today\|upcoming\|overdue\|completed\|all`, `today`, `dueDate`, `search`, `priority`, `category`, `projectId`, `sort`, `direction`, `page`, `limit`), `GET /api/tasks/stats?today=`, `GET/POST /api/tasks`, `GET/PATCH/DELETE /api/tasks/:id`, `POST /api/tasks/:id/complete`, `POST /api/tasks/:id/reopen` |
| **Events** | `GET /api/events?from=&to=` (max 366 days), `POST /api/events`, `PATCH/DELETE /api/events/:id` |
| **Focus** | `GET /api/focus/active`, `GET /api/focus/stats?today=`, `GET /api/focus/sessions?page=&limit=&type=&status=&from=&to=`, `POST /api/focus/sessions` (`{type, plannedMinutes 1-180, taskId?}`), `PATCH /api/focus/sessions/:id/pause`, `PATCH /api/focus/sessions/:id/resume`, `POST /api/focus/sessions/:id/complete`, `POST /api/focus/sessions/:id/cancel` |
| **Analytics** | `GET /api/analytics/overview?from=&to=`, `/summary`, `/series?granularity=day\|week`, `/categories`, `/insights`, `/daily?date=` |
| **Projects** | `GET/POST /api/projects`, `PATCH/DELETE /api/projects/:id` (delete unassigns tasks) |
| **Notes** | `GET /api/notes?page=&limit=`, `POST /api/notes`, `PATCH/DELETE /api/notes/:id` |
| **Notifications** | `GET /api/notifications?unreadOnly=&page=&limit=`, `PATCH /api/notifications/:id/read`, `POST /api/notifications/read-all` |

---

## 6. Key Backend Business Logic

### Auth, OTP, Google OAuth
- **Registration is now two-step OTP verification** (`authService.ts`, `otpService.ts`, `authController.ts`):
  1. `POST /auth/register`: validates email is free (conflict if verified account or Google-linked exists), bcrypt-hashes password (12 rounds), stores pending name/email/passwordHash/timezone inside an `OtpCode` document (`purpose: register`), hashes OTP with bcrypt (10 rounds), emails code via nodemailer (or logs `[DAYLINE OTP] ...` when SMTP unconfigured). No User created yet. Resend cooldown enforced by querying latest OTP.
  2. `POST /auth/verify-otp`: checks record exists, not expired, attempts < max, increments attempts, compares code. On success marks `usedAt`, calls `completeRegistration` which creates the User (emailVerified: true), defaults settings, welcome notification, and sets auth cookie. Legacy unverified accounts are upgraded. `purpose` validator currently only allows `'register'`.
- **Login** does not check `emailVerified`, rejects Google-only accounts without password, returns generic "Email or password is incorrect".
- **Google OAuth** (`googleAuthController.ts`, `googleAuthService.ts`): server-side authorization-code flow; 32-byte random state in httpOnly cookie (`dayline_oauth_state`, 10-min max age, path `/api/auth/google`, constant-time compare), exchanges code with `OAuth2Client`, verifies ID token audience, requires `email_verified === true`. Links to existing email account, rejects conflicting Google ID, or creates new Google-only user (default settings, timezone UTC, welcome notification). Redirects to FRONTEND_URL `/` or `/login?error=<code>` (`google_cancelled|google_unavailable|google_email_unverified|google_conflict|google_failed`).
- Cookies: httpOnly, SameSite configurable, Secure per config, 7-day maxAge, path `/`. JWT payload `{sub, email, name}`.
- `deleteAccount`: requires password for password accounts; Google-only can delete without password; deletes all user collections + settings + user. **Does not delete Cloudinary avatar asset.**

### Focus Timer (server source of truth)
- Starting a session checks for an existing active (`running`/`paused`) session first: if exists returns `409 CONFLICT` with full active payload in `error.details` so client can adopt it. Also auto-completes expired running sessions before checking.
- `endsAt = startedAt + plannedMinutes + totalPausedMs`. `remainingSeconds` computed from server time. Paused session remaining computed from focused time until `pausedAt`.
- Pause: sets `status: paused`, `pausedAt = now` (idempotent if already paused). Resume: folds `now - pausedAt` into `totalPausedMs`, clears `pausedAt`, sets running.
- Complete: atomic `findOneAndUpdate` guarded by `status ∈ {running, paused}`; computes focused ms excluding pauses; `durationMinutes = clamp(round(focusedMs / 60000), 0, plannedMinutes)`. Idempotent — repeated calls return `{ alreadyCompleted: true }` and don't re-count. Cancelled → 409. Updates `DailyStatistics` via `recomputeDay`.
- If completed focus session pushes day's total ≥ `dailyFocusGoalMinutes`, creates exactly one notification (`type: focus`, link `/focus?goal=<date>`, dedup via Notification.exists).
- **Auto-complete**: `getActiveSession`, `startSession`, `getFocusStats` call `autoCompleteExpired`, which finishes `running` sessions whose end passed by > 2s. (Paused sessions are not auto-completed.)
- One active session per user by query, not by unique index (race window possible).
- `getFocusStats`: today/week completed `focus` sessions only (breaks excluded), current/best streak from distinct completed focus dates over last 400 days using `calculateStreak` (today or yesterday anchors current streak).

### Tasks
- `listTasks` computes views from `today` string (client passes local today or server uses user timezone): today (`dueDate = today`), upcoming (pending + dueDate > today), overdue (pending + dueDate < today), completed, all. Search regex-escaped over title/description/tags. Sorting: dueDate (then time, priorityRank desc), priority (`priorityRank` then due date/time), createdAt/updatedAt/title; pending-first for today/all; stable `_id` tiebreak.
- `getTaskStats`: today totals/percent, pending, overdue, completed today/this week, due/completed-due this week (week bounds from user's `weekStartsOn`), total/completedAll.
- Tags normalised (trim, dedupe case-insensitive). Project ownership validated on create/update. `dueTime` requires `dueDate`.
- **Complete recurring task**: if recurrence ≠ none and dueDate exists, computes next date (`addDays(1)`, next weekday skipping Sat/Sun, `+7d`, `addMonths(1)` clamping to month end), creates next pending task copying fields (subtasks reset incomplete, reminderAt null) unless a pending task with same title + next dueDate exists. Reopen does not delete next occurrence. Completion sets `completedOn` in user timezone. Mutations recompute affected `DailyStatistics` days.
- `recomputeDay` refreshes snapshot (tasks due/completed, focus minutes/sessions, scheduled event minutes, productivity score).
- `priorityRank` is stored redundantly (low 0, medium 1, high 2, urgent 3) for sorting.

### Calendar Events
- `listEvents` validates range ≤ 366 days, sorted date/time. Create/update validate `endTime > startTime`. Mutations recompute daily snapshots for affected dates.

### Projects / Notes / Notifications
- Projects: list excludes archived, includes aggregated `pendingCount`/`completedCount`; unique name per user enforced in service (and index); delete unassigns tasks (`projectId = null`); update can rename/recolour/archive.
- Notes: sorted pinned first then updatedAt desc; paginated; title defaults to "Untitled note".
- Notifications: paginated desc, optional unreadOnly, unreadCount; mark read scoped to userId.

### Analytics (`analyticsService.ts`, `statsService.ts`)
- Range validation: `from <= to`, span ≤ 366 days. Builds full day series map for every day (zero-filled). Looks at tasks due in range OR completed in range, completed focus sessions in range (joined to task category via aggregation `$lookup`, fallback `other`), and events in range. Also computes all-time task counts and previous equal-length period counts/minutes.
- **Productivity score (0–100)** per day:
  - tasks due > 0: `round((0.6 * completedDue/tasksDue + 0.4 * min(focusMinutes/goal, 1)) * 100)`
  - tasks due = 0: `round(min(focusMinutes/goal, 1) * 100)`
  - Same formula duplicated in frontend `lib/utils.ts`.
- Overview `summary`: totals (tasks completed, focus minutes, sessions, scheduled minutes), `averageScore` over active days (any task due/completed or focus), streaks, global task counts (total/completed/pending/overdue/completionRate nullable), comparison `percentChange` vs previous period (null when previous 0 and current > 0; 0 when both 0).
- Categories: union of categories with focus or scheduled minutes > 0, sorted total minutes desc; fields focusMinutes, scheduledMinutes, totalMinutes, label/color from constants.
- Insights: mostProductiveDay (max score among productive days), averageDailyFocusMinutes (over all days in span), taskCompletionRate, bestFocusStreak, mostActiveCategory, activeDays. `hasData` flag used by UI to show honest empty state.
- `series?granularity=week`: buckets by `startOfWeek(day.date, 1)` — **hardcoded Monday** (bug: ignores user `weekStartsOn`).
- `analytics/daily?date=`: recomputes and returns the stored `DailyStatistics` snapshot.

### Date utilities (`backend/src/utils/date.ts`)
Timezone-free helpers: `isValidDateString`, `localDateString(date, tz)` via Intl `en-CA`, `addDays`, `addMonths` (clamp), `diffInDays`, `startOfWeek(date, weekStartsOn)`, `endOfWeek`, `eachDay(from,to,maxDays=400)`, `timeToMinutes`, `minutesToTime`, `nextWeekday`, `nextRecurrenceDate`, `calculateStreak(dates, today)`, `clamp`, `percentChange`.

---

## 7. Frontend Architecture

### Routing (`App.tsx`)
Auth status comes from `authStore.status` (`loading` → `authenticated` | `guest`) bootstrapped via `GET /auth/me`.

- **Authenticated** (inside `RequireAuth` + `AppShell`):
  - `/` Overview
  - `/tasks`, `/calendar`, `/focus`, `/analytics`, `/settings`
  - `/overview` → redirect `/`
- **Guest** (`RequireGuest`): `/` LandingPage, `/login`, `/register`
- `*` NotFoundPage.
- All pages are `React.lazy`; Suspense fallback `RouteFallback` / `FullPageLoader`.

### State & Data
- **`authStore`** (Zustand): `user`, `settings`, `status`; `bootstrap()` (deduped promise), `setAuth` (sets theme, clears query cache), `setUser`, `setSettings`, `clear`, `logout` (calls API, clears cache/state even on failure).
- **`themeStore`** (Zustand, local persistence key `dayline:theme`): themes light/dark/system/sunrise/ocean/midnight. `resolveTheme` maps sunrise/ocean → light, midnight → dark, system → matchMedia. Applies `.dark` class, `data-theme`, `color-scheme`, meta `theme-color`. `useThemeMode(sync)` hook reads/writes theme and syncs to server settings with optimistic rollback.
- **`timerStore`** (Zustand + persist key `dayline:timer`, version 1): status idle/running/paused, mode, durationSec, endsAt epoch ms, pausedRemainingSec, sessionId, taskId, startedAt, busy, completing, lastCompleted; actions configure, setTaskId, start, pause, resume, reset, tick, recover. Persists only status/mode/duration/endsAt/pausedRemainingSec/sessionId/taskId/startedAt. Completion guarded by module-level `completingInFlight` + 4s retry throttle; network errors keep state for retry; 400/404/409 clear local state; 409 on start adopts server session. `recover()` calls `/focus/active`, adopts active or reconciles expired local timer with a "recovered" completion toast/chime. Invalidates `['focus']`, `['analytics']`, `['notifications']`, `['daily']` query keys.
- **TanStack Query** (`lib/queryClient.ts`): staleTime 20s, gcTime 5m, refetchOnWindowFocus; no retry on 4xx or mutations; retry up to 2 for 5xx/network. `queryKeys` centralised. `hooks/queries.ts` exposes hooks for settings update, projects CRUD, tasks list/stats/create/update/delete/complete/reopen, events list/create/update/delete, focus stats/history (infinite), analytics overview, notes list/create/update/delete, notifications list/mark read/mark all. Mutations invalidate related keys (`tasks`, `task-stats`, `projects`, `analytics`, `daily`, `events`, `notes`, `notifications`).
- **API client** (`lib/api.ts`): `API_BASE = VITE_API_URL || '/api'`, `credentials: 'include'`, JSON or FormData uploads (`api.upload`), parses envelope, throws `ApiError(message, status, code, details)`; helpers `getFieldErrors`, `getErrorMessage`, `googleAuthUrl`, `googleAuthErrorMessage`.

### Global Layout & Hooks
- **`AppShell`**: desktop fixed sidebar (logo, nav Overview/Tasks/Calendar/Focus/Analytics, Settings, user card with avatar/initials + sign out), mobile sticky glass header (logo, ThemeToggle, NotificationsBell, settings avatar link) and bottom nav; skip-to-content link; animated page transitions; `<TimerEngine />` + `<ReminderWatcher />` mounted globally; shows `TutorialStepper` when `settings && !settings.onboardingCompleted`; `completeTutorial` patches settings `{onboardingCompleted: true}`.
- **`TutorialStepper`**: 6-step modal (Welcome, Tasks, Calendar, Focus, Analytics, Personalise), animated progress bar, step dots, Prev/Next/Skip, keyboard ←/→/Esc, `onComplete` on skip/esc/finish. Replayable via Settings → About (`onboardingCompleted: false`).
- **`TimerEngine`** (invisible): calls `timerStore.recover()` once authenticated; 500ms tick + tick on `visibilitychange`/`focus`/`online`; keeps idle durations in sync with saved focus prefs.
- **`ReminderWatcher`** (invisible): polls every 30s while app open; checks today's events with `reminderMinutes` (fires within 15-min grace before start) and today's pending tasks with `reminderAt` (within 15-min grace after trigger); shows custom toast; also browser `Notification` if `browserNotifications` enabled and permission granted. Dedupes via `localStorage` key `dayline:reminders-fired` pruned to 2 days. Respects `eventReminders` / `taskReminders` prefs.
- **`NotificationsBell`**: popover with unread badge, list, mark one/all read, click navigates to `link`; refetch every 60s.
- **`ProtectedRoute`**: `RequireAuth` redirects guests to `/login` with `state.from`; `RequireGuest` redirects authenticated to `/`; `FullPageLoader`, `RouteFallback` skeletons.
- **`Logo` / `LogoLink`**: navigate to `/` if authenticated else `/login`. (Note: `Logo` uses clickable `<div>` without keyboard handling; `LogoMark` gets overridden by `h-6 w-6` classes.)
- **`AuthLayout`**: split brand panel (desktop) + form panel.

### Pages

#### LandingPage (`/` for guests)
Marketing page with custom scoped CSS, animated hero with `HeroScene` (CSS 3D cubes), nav anchors Features / How it flows / Get started, marquee chips, feature cards with Tilt effect, "Continue with Google" (currently navigates to `/login`, **not** OAuth), "Sign up with email", theme toggle (local state `dayline_theme` + direct `.dark` toggle — **conflicts with themeStore key/state**), also checks `localStorage.dayline_token` to redirect signed-in users (cookie is httpOnly so this never triggers; `RequireGuest` handles it anyway).

#### LoginPage / RegisterPage
- Login: email/password validation, show/hide password, Google button → `window.location.assign('/api/auth/google')`, redirect back to `state.from`, OAuth error message mapping.
- Register: two-step flow:
  1. Form: name, email, password (strength meter in 4 segments, show/hide), auto-detected timezone sent with register; Google signup button.
  2. OTP step: 6-digit numeric input (autoComplete one-time-code), verify calls `/auth/verify-otp`, sets auth and navigates `/`; resend button with 60s cooldown calling `/auth/send-otp`; "Change email" resets step. UI hardcodes 6 digits / 10-min expiry text (not driven by env).

#### OverviewPage (`/`)
Greeting + full date + clock + subtitle; buttons Customize (opens `CustomizeDashboardDialog`) and Add task. Widget order/visibility read from `settings.dashboardWidgets` (falls back to `DEFAULT_WIDGETS`, filters unknown/dupes/invisible). Grid 1/2/3 cols; `summary` spans full width. Dialogs for Task, Event, Note, Customize, Confirm delete note. Widgets (`components/dashboard/DashboardWidgets.tsx`):
- `ProgressWidget` — today's task completion ring + counts, add task
- `ScheduleWidget` — today's events/next activity with countdown, add/edit event
- `TimerWidget` — timer controls + link to Focus
- `ProductivityWidget` — focus time, sessions, score, streak
- `UpcomingWidget` — upcoming events chronological, add/edit
- `QuickActionsWidget` — shortcuts add task/event/note/customize
- `SummaryWidget` — `buildDailySummaryText(...)` data-driven sentence summary
- `NotesWidget` — recent/pinned notes with add/edit/delete
- `CustomizeDashboardDialog`: toggle visibility + reorder (up/down) widgets, saves `dashboardWidgets` via settings patch.

#### TasksPage (`/tasks`)
URL-synced `view` (`?view=`); default Today. Views: Today, Upcoming, Overdue, Completed, All (from `VIEW_OPTIONS`). Local state for debounced search (300ms), priority, category, project filters, sort (`dueDate`, `priority`, `title`, `createdAt`, `updatedAt`), direction toggle, incremental "load more" (`visibleCount` increments by 20; query passes `limit: visibleCount`). Task list via `useTasks`, stats via `useTaskStats`. TaskCard shows checkbox/status, priority/category badges, project chip, due description, tags, subtasks progress, recurrence/reminder indicators, edit/delete actions. `TaskDialog` fields: title, description, due date, due time, priority, category, project, tags (comma-separated ≤10, each ≤24), reminder (datetime-local), recurrence, subtasks (add/remove/toggle, title ≤200). `ProjectManagerDialog`: create/rename/recolour/archive/delete projects. Confirm dialog for delete. Toast feedback.

#### CalendarPage (`/calendar`)
Views: **Month / Week / Day** segmented control. Reads `?date=` search param for initial date (`isValidDateKey`). Fetches events for visible range (month grid 42 cells, week 7 days, day single). Month grid shows event indicator dots/chips and add button per cell; Week view columns per day with events and add; selecting a day shows day panel with `DaySummaryStrip` (event count, scheduled time, deadlines) and `DayTimeline` (00:00–24:00, 56px/hour, events laid out in overlap lanes via `layoutDayEvents`, click empty slot to add event at that time, vertical pointer drag with 15-min snapping calls update event; shows current time line, past events dimmed, task deadline strip from today's tasks due selected date). Day/week navigation Prev/Next/Today; add/edit event dialogs (`EventDialog`: title, description, date, start/end time, location, category, reminder lead options). Uses `useEvents`, `useTasks` (dueDate filter for deadline strip), create/update/delete event hooks.

#### FocusPage (`/focus`)
- Header with stats strip (today focus, sessions, streak, goal %), Focus settings dialog (focus/short/long durations, long break interval, daily goal, saved via settings patch).
- Mode segmented control (Focus / Short break / Long break) locked while active. Large `ProgressRing`, remaining clock, absolute end time, start/pause/resume/complete/reset controls. Optional task selector (pending tasks) shown when idle so focus minutes link to task category. Handles `?autostart=1` (auto-starts focus once, then strips param) and `?goal=` param toast/effect. Auto-suggests break after focus completion (state driven by `lastCompleted`).
- Ambience mixer (`lib/audio.ts` singleton `AmbienceEngine`): Off / Rain / Brown noise / Deep focus, procedural Web Audio API only, volume slider, starts on user gesture; completion chime (C major arpeggio) on timer complete/recovered.
- Fullscreen zen overlay (`FullscreenTimer`) with large clock/ring, ambience controls, exit.
- Session history: infinite query with type filters (All / Focus / Short break / Long break), status pills (completed/running/paused/cancelled), time range, duration; "Load more".
- Completion toasts respect `settings.notifications.focusReminders`.

#### AnalyticsPage (`/analytics`)
- Range presets: This week, This month, Last 30 days, Last 90 days, Custom (validated ≤ 366 days, date inputs, quick buttons 7/30/90/365). Range summary text.
- Empty state when `!data.hasData` with explanation; error state with retry; skeletons while loading.
- KPI cards: tasks completed, focus minutes, sessions/focus time, scheduled time, average productivity score, streaks, completion rate, period-over-period trend percentages (prev period comparison).
- Charts (Recharts): composed chart (daily score + tasks completed + focus minutes), scheduled vs focus minutes bar/area, category pie/bar breakdown with minutes, plus additional bar chart(s) (range dependent), custom legend chips and tooltips.
- Insights grid: most productive day, average daily focus minutes, task completion rate, best focus streak, most active category, active days.
- Uses `useAnalytics(from, to)` single overview endpoint.

#### SettingsPage (`/settings`)
Section cards with anchors/side nav (sections: Profile, Appearance, Focus, Notifications, Dashboard, Projects, Data, Account, About):
- **Profile**: avatar upload (file picker, validates JPEG/PNG/WebP/GIF ≤ 5 MB, `POST /api/avatar/upload` multipart `image`, updates user), remove avatar (`DELETE /api/avatar`), name, timezone select (stored user timezone + detected + fallbacks), save via `PATCH /auth/me` then invalidates queries.
- **Appearance**: 6 theme cards with mini previews (Light/Dark/System/Sunrise/Ocean/Midnight) via `useThemeMode`, week start (Monday/Sunday), time format (24h/12h).
- **Focus preferences**: focus/short break/long break/long break interval, daily focus goal; validation + save button.
- **Notifications**: toggles for taskReminders, eventReminders, focusReminders, browserNotifications; browser permission status/request button.
- **Dashboard**: widget visibility/order controls (managed via `CustomizeDashboardDialog` or inline order toggles) persisted to settings.
- **Projects**: project manager dialog/button.
- **Data**: export all data as JSON by concurrently fetching profile/settings, projects, all tasks (paginated), events ±2y, all focus sessions, all notes, analytics overview (last 365 days), task stats, focus stats — builds blob download `dayline-export-YYYY-MM-DD.json`.
- **Account**: sign out; delete account flow (currently always asks for password then final confirm → `DELETE /auth/me` with password; clears auth store; redirect login).
- **About**: app version `1.0.0`, description, "Replay product tour" button patching `onboardingCompleted: false`.

#### NotFoundPage
Simple 404 with link home/login.

### Theming & Design System
- CSS variables in `index.css` (`:root` light, `.dark`, `html[data-theme='sunrise'|'ocean'|'midnight']` overrides); Tailwind classes reference tokens (`bg-bg`, `bg-surface`, `text-ink`, `text-muted`, `border-line`, `text-accent`, etc.) and custom radii/shadows. Supports reduced motion (LandingPage checks `useReducedMotion`). Glass utility, safe-area padding, custom scrollbar/selection, focus-visible rings.
- UI primitives: accessible `Dialog` (portal, AnimatePresence, focus trap, Esc, body scroll lock, focus restore, `layer` prop for stacked dialogs), `ConfirmDialog`, `Popover` (outside click/Esc), `Form` (`Field`, `Input`, `Select`, `Textarea` with label/error/hint), `Button` variants, `Badge`, `Card`, `StatCard`, `ProgressRing` (SVG), `SegmentedControl`, `Skeleton`, `EmptyState`, `PageHeader`, `GoogleIcon`.

### Frontend Helpers
- `lib/dates.ts`: local `toDateKey`/`parseDateKey`/`todayKey`, add days/months, diff, week/month bounds, `monthGrid` (42 cells), `weekDays`, labels, `formatLongDate`/`formatFullDate`, `describeDue`, `combineDateTime`, `minutesToTimeValue`, `relativeTime`, `describeRemaining`, datetime-local converters.
- `lib/constants.ts`: `CATEGORY_META`/options, priorities, recurrences, focus mode meta, widget meta/`DEFAULT_WIDGETS`, reminder options, project colors, `formatMinutes`, `formatClock`, `formatTimeValue/Range`, `formatReminderLabel`, chart palettes light/dark, timezone fallbacks.
- `lib/timeline.ts`: `HOUR_HEIGHT=56`, `SNAP_MINUTES=15`, `layoutDayEvents` cluster/lane assignment.
- `lib/summary.ts`: `buildDailySummaryText` for dashboard summary widget.
- `lib/utils.ts`: `cn` (clsx+twMerge), `initials`/`firstName` (null-safe), `clamp`, `computeProductivityScore` (mirrors backend), `wait`, `nextId`.
- `hooks/useNow.ts`: ticking clock hook; `useThemeMode.ts` described above.
- `lib/audio.ts`: singleton `ambience` (play/stop/setVolume/getKind/chime), lazy AudioContext.

---

## 8. Testing

- **Backend** (`backend/src/tests`, **73 test cases**): Vitest node env, sequential (`fileParallelism: false`), real MongoDB at `MONGODB_URI_TEST`/`dayline_test`, collections cleared before each test. Files: `auth.test.ts`, `google.test.ts`, `tasks.test.ts`, `focus.test.ts`, `events-projects-notes.test.ts`, `settings-notifications.test.ts`, `analytics.test.ts`, plus `helpers.ts` (`registerTestUser`, `dateKeyNow`, `addDaysToKey`) and `setup.ts` (sets env, real Google test credentials, `SERVE_STATIC=false`).
- **Frontend** (`55 test cases`): `lib/dates.test.ts`, `lib/utils.test.ts`, `stores/timerStore.test.ts` (timer state machine, 404/409/500, retries, reload recovery, throttling), `components/ui/ProgressRing.test.tsx`, `App.test.tsx` (guest routing + Google button).
- **Important:** Backend test helper `registerTestUser` and `auth.test.ts` still expect `/api/auth/register` to immediately create a user/cookie (old behavior). With the new OTP flow, these tests are stale and will fail unless updated to verify OTP (or invoke `completeRegistration` / seed a verified user). Frontend test count in README says 58, actual is 55.

---

## 9. Deployment

- Build: `npm run build`. Run: `NODE_ENV=production npm start` on `PORT` (4000).
- Express serves `frontend/dist` + SPA fallback when `NODE_ENV=production && SERVE_STATIC=true`. Frontend `.htaccess` is copied into `dist/` for Apache hosting (SPA rewrite, 1-year immutable asset cache, no-cache index.html, security headers, MIME, deflate).
- HTTPS required for `Secure` auth cookies. Production env needs `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN`, `FRONTEND_URL`; Google requires redirect URI `https://<domain>/api/auth/google/callback`; OTP email requires real SMTP; avatars require Cloudinary vars.
- Split hosting: build frontend with `VITE_API_URL=https://api.example.com/api`, API `SERVE_STATIC=false`, add frontend origin to `CLIENT_ORIGIN`, set `COOKIE_SAMESITE=none` + `COOKIE_SECURE=true`.
- Seeder blocked in production without `--force`.

---

## 10. Known Issues, Stale Docs & Improvement Opportunities

These are deliberate observations from the current codebase — useful starting points for an AI asked to "improve features".

### Bugs / inconsistencies to fix first
1. **Default SMTP config breaks fresh registration.** `backend/.env.example` ships non-empty placeholder `SMTP_HOST=smtp.example.com`, `SMTP_USER=your-smtp-user`, `SMTP_PASS=your-smtp-password`, `SMTP_FROM=noreply@dayline.app`. `env.ts` treats any non-empty values as `smtp.configured = true`, so `npm run setup` produces a config that attempts real SMTP to `smtp.example.com`, causing `502 EMAIL_SEND_FAILED` on register instead of console OTP fallback. Fix: leave placeholders blank by default (or detect placeholder values), and add `CLOUDINARY_*` variables to `.env.example`.
2. **Backend auth tests/helpers are stale** vs the new OTP registration flow (expect immediate user + cookie from `/auth/register`). Update helpers to complete OTP verification or create verified users directly.
3. **Google-only users cannot delete their account via UI.** `SettingsPage` `AccountSection` always requires a password (and `handleConfirmDelete` blocks when `password` is empty); backend already supports password-less deletion for Google accounts. UI should branch on `user.hasPassword`.
4. **Landing page auth/theme glitches:** checks non-existent `localStorage.dayline_token` (JWT is httpOnly cookie); uses localStorage key `dayline_theme` while `themeStore` uses `dayline:theme`; directly toggles `.dark` instead of themeStore; "Continue with Google" navigates to `/login` rather than `/api/auth/google`.
5. **RegisterPage hardcodes OTP assumptions** (6 digits, 60s cooldown, 10-minute expiry copy) despite env-configurable `OTP_LENGTH`, `OTP_RESEND_COOLDOWN_SECONDS`, `OTP_EXPIRES_IN_MINUTES`. Backend only exposes expiry in register response; could expose OTP config via a small endpoint or health/config payload.
6. **Weekly analytics series ignores user's `weekStartsOn`** (`startOfWeek(day.date, 1)` hardcoded in `analyticsService.getWeeklySeries`).
7. **Cloudinary config inconsistency + orphaned assets:** `utils/cloudinaryConfig.ts` reads `process.env` directly instead of validated `env.cloudinary`; README/env comment says missing Cloudinary returns 503, but the route actually lets multer/Cloudinary fail and maps to 502; deleting account does not destroy the user's Cloudinary avatar; old asset cleanup is fire-and-forget.
8. **README out of date:** says password reset/email verification not included (OTP registration verification now exists), doesn't mention avatars/Cloudinary/SMTP, new themes (sunrise/ocean/midnight), onboarding tour, calendar week view, `.htaccess`, avatar endpoint, OTP endpoints, config env vars; frontend test count off (58 → 55); `settings` model/README mentions default 2 themes only.
9. **OTP security hardening:** codes generated with `Math.random()` (should use `crypto.randomInt`); `OtpPurpose` includes `login`/`email_verification` but validators/controllers only support `register`; login does not check `emailVerified`; Google-created users leave `emailVerified` false (should be true); resend lookup relies on latest OTP record regardless of `usedAt`; unique/race protection for pending registrations not atomic; `OtpCode` cleanup TTL index is good but could also cap per-email records.
10. **Focus timer edge cases:** paused sessions never auto-expire on the server (only running sessions do); "one active session per user" enforced by query rather than unique partial index (double-start race possible); `completeSession` computes `endedAt = now` even if user completes early/late (intentional), but scheduled duration vs actual could be clearer; no pause auto-complete on page reopen other than `recover` -> `/active`.
11. **`LandingPage` / `Logo` accessibility small issues:** clickable `<div>` in `Logo` (not button/link, no keyboard), `LogoMark` width/height overridden by `h-6 w-6` classes in `Logo`/`LogoLink`, decorative emoji spans in reminders popover.
12. **Data export limits:** events export ±2 years, analytics last 365 days, tasks/notes/sessions paginated up to 100/page (`collectPages`) — very old events beyond 2 years are omitted; document or add server-side export endpoint.
13. **`ThemeToggle` only toggles light/dark** (resets special themes to dark/light) — maybe fine but worth noting in UX.
14. **Minor:** unused npm deps (`uploader`, maybe others); unrelated `.kilo/agents/data.md` file; `frontend/src/pages/FocusPage.tsx` is very large (55 KB) and `SettingsPage.tsx` (~59 KB), `DashboardWidgets.tsx` (~41 KB), `AnalyticsPage.tsx` (~41 KB) — candidates for component extraction.

### Feature improvement ideas (high value)
- **Real reminders:** backend scheduler/worker + email/push (web push/PWA) delivery for task/event reminders, currently only client-side while tab open.
- **Password reset & email change flows** using the existing OTP infrastructure (`OtpPurpose` already has `login`/`email_verification`), plus login with OTP/magic link and "verify email" banner for legacy accounts.
- **Calendar:** recurring events, drag-to-resize event duration, multi-day/all-day events, timezone-aware event reminders, ICS import/export, drag between days in week view.
- **Tasks:** kanban/list toggle, drag reorder/manual ordering, natural-language quick add (parse due dates/tags), bulk actions, task templates, habit tracking, dependencies, time estimates vs actual focus time, full-text search (Mongo text index) vs regex.
- **Focus:** configurable auto-start next break, session notes editing, session pause auto-expiry, focus sounds per user preset, clickable task completion from focus page, weekly focus goal, more ambience layers, browser tab title countdown, idle detection.
- **Analytics:** user-configurable weekly start in weekly series, export CSV/PDF, custom date comparisons, heatmap calendar view, per-project analytics, goal trend lines, keyboard navigation.
- **Dashboard:** add calendar mini-widget, drag-and-drop widget reorder (currently up/down), per-widget size span, more widgets (streaks, habit, upcoming deadlines, recent focus sessions).
- **Settings:** per-section routing/anchors/nav highlighting, change password (password accounts), connected accounts (Google link/unlink), sessions/devices management, timezone auto-sync toggle, theme accent customization, accessibility (font size, reduced motion toggle).
- **Platform/engineering:** add PWA/service worker for offline shell & notifications, rate-limit store for multi-instance (Redis), structured logging/metrics, CI workflow (typecheck/lint/tests/build), Docker compose with MongoDB, API OpenAPI spec, backend test updates for OTP/avatar/email, frontend tests for register OTP/theme/landing, shared type/constants package to avoid backend/frontend drift (`TaskCategory`, `CATEGORY_COLORS`, productivity score formula are duplicated).
- **Security/polish:** CSRF token or double-submit for cookie auth on state-changing routes, stricter CSP, email enumeration considerations, delete Cloudinary asset on account deletion, audit log for auth events, `CORS` per-route handling if split hosting.

---

## 11. Conventions for Contributors / AI Agents

- **TypeScript strict** in both workspaces; backend `noUnusedLocals`/`noUnusedParameters`; frontend lint `--max-warnings 0`.
- Backend layering: keep controllers thin; put domain rules in `services/`; add Zod validators for every new param/query/body; use `AppError` static helpers; use `getUser(req)` for auth context; always scope DB queries by `userId` (cross-user access returns 404).
- Dates: store day-level dates as `YYYY-MM-DD` strings interpreted in the user's timezone; store instants as UTC. Use `utils/date.ts` helpers server-side and `lib/dates.ts` client-side (avoid raw UTC conversions for local calendar dates).
- Responses: wrap with `sendSuccess` / `sendPaginated`; frontend uses the `api` client and TanStack Query hooks in `hooks/queries.ts` with invalidation of related keys.
- Frontend styling: Tailwind utility classes with CSS token names (`bg-bg`, `bg-surface`, `bg-surface2`, `text-ink`, `text-muted`, `border-line`, `text-accent`, etc.) — don't hardcode light/dark colors. Keep theme variables in `index.css`.
- Accessibility: dialogs use the shared `Dialog` component (focus trap/Esc), forms use `Field`+`Input` with labels/errors, buttons have `aria-label` where icon-only.
- When adding features: update `README.md` (or note stale sections), env `.env.example` + `config/env.ts`, validators, tests, and types in `frontend/src/types/index.ts`.
- The app intentionally uses no external media files; audio is procedural via Web Audio API.

---

*End of summary.*
