# DAYLINE - Architecture Assessment & Implementation Plan

## 1. Current State
- Empty repository (git initialized, no commits)
- No existing code, dependencies, or configuration
- Clean slate for implementation

## 2. Proposed Repository Structure

```
DAYLINE/
├── frontend/                    # React + Vite + TypeScript + Tailwind
│   ├── public/
│   ├── src/
│   │   ├── components/          # Reusable UI components
│   │   │   ├── ui/              # Base design system components
│   │   │   ├── layout/          # Layout components (nav, sidebar, etc.)
│   │   │   ├── widgets/         # Dashboard widgets
│   │   │   └── charts/          # Chart components
│   │   ├── pages/               # Page components (5 main pages)
│   │   │   ├── Overview/
│   │   │   ├── Tasks/
│   │   │   ├── Calendar/
│   │   │   ├── Focus/
│   │   │   └── PCControl/
│   │   ├── layouts/             # Page layouts
│   │   ├── hooks/               # Custom React hooks
│   │   ├── services/            # API services, Socket.IO client
│   │   ├── stores/              # Zustand stores
│   │   ├── utils/               # Utilities, helpers
│   │   ├── styles/              # Global styles, Tailwind config
│   │   ├── types/               # TypeScript types
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── vite-env.d.ts
│   ├── index.html
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   └── .env.example
│
├── backend/                     # Express + TypeScript + MongoDB + Socket.IO
│   ├── src/
│   │   ├── config/              # Configuration (DB, env, etc.)
│   │   ├── controllers/         # Route controllers
│   │   ├── middleware/          # Express middleware
│   │   ├── models/              # Mongoose models
│   │   ├── routes/              # API routes
│   │   ├── services/            # Business logic services
│   │   ├── socket/              # Socket.IO handlers
│   │   ├── integrations/        # Google Calendar, Microsoft To Do
│   │   ├── utils/               # Utilities
│   │   ├── types/               # TypeScript types
│   │   ├── app.ts
│   │   └── server.ts
│   ├── package.json
│   ├── tsconfig.json
│   └── .env.example
│
├── windows-agent/               # Windows Companion Agent (Node.js)
│   ├── src/
│   │   ├── collectors/          # System metric collectors
│   │   ├── services/            # Agent services
│   │   ├── communication/       # Backend communication
│   │   ├── config/              # Configuration
│   │   ├── utils/               # Utilities
│   │   ├── types/               # TypeScript types
│   │   └── index.ts             # Entry point
│   ├── package.json
│   ├── tsconfig.json
│   ├── .env.example
│   └── installer/               # Installation scripts
│
├── shared/                      # Shared types & schemas
│   ├── types/
│   └── schemas/
│
├── docs/                        # Documentation
├── design/                      # Design assets, references
├── .gitignore
├── README.md
├── docker-compose.yml           # For local development
└── turbo.json                   # Turborepo config (optional)
```

## 3. Implementation Phases

### Phase 1: Foundation & Design System (Week 1)
- [ ] Initialize monorepo structure
- [ ] Set up frontend (Vite + React + TS + Tailwind)
- [ ] Set up backend (Express + TS + MongoDB + Socket.IO)
- [ ] Set up Windows agent project
- [ ] Create shared types package
- [ ] Build design system (colors, typography, spacing, base components)
- [ ] Configure ESLint, Prettier, TypeScript strict mode
- [ ] Set up Git hooks (husky)

### Phase 2: Frontend Core & Five Pages (Week 2)
- [ ] Routing & navigation (bottom nav + sidebar)
- [ ] Page 1: Overview (widgets, greeting, clock, connection status)
- [ ] Page 2: Task Manager (CRUD, categories, priority, drag-drop)
- [ ] Page 3: Calendar & Timeline (month/week/day, events, timeline)
- [ ] Page 4: Focus Room (timer, sessions, analytics, persistence)
- [ ] Page 5: PC Control Center (metrics, charts, quick actions)
- [ ] Responsive layouts (mobile, tablet, desktop, extended display)
- [ ] Dark/Light theme with persistence
- [ ] PWA configuration (manifest, service worker)

### Phase 3: Backend API & Real-time (Week 3)
- [ ] MongoDB models & indexes
- [ ] Authentication (JWT, device pairing)
- [ ] Task CRUD API
- [ ] Calendar CRUD API
- [ ] Focus session API
- [ ] Settings API
- [ ] Socket.IO server (events, rooms, auth)
- [ ] System metrics ingestion API
- [ ] Notification system
- [ ] Rate limiting, Helmet, CORS

### Phase 4: Windows Companion Agent (Week 4)
- [ ] System metric collectors (CPU, RAM, disk, network, battery)
- [ ] Secure backend communication (WebSocket + REST fallback)
- [ ] Device pairing flow
- [ ] Heartbeat & reconnection logic
- [ ] Safe action handler (approved actions only)
- [ ] Background service installation (Windows service / startup)
- [ ] Auto-update capability

### Phase 5: External Integrations (Week 5)
- [ ] Google Calendar OAuth & sync
- [ ] Microsoft To Do (Microsoft Graph) OAuth & sync
- [ ] Token refresh & error handling
- [ ] Conflict resolution (local vs remote)
- [ ] Graceful degradation when unconfigured

### Phase 6: PWA, Testing & Polish (Week 6)
- [ ] PWA installation & offline support
- [ ] Local HTTPS for Android testing (mkcert)
- [ ] spacedesk integration docs
- [ ] Android Chrome testing (portrait/landscape/fullscreen)
- [ ] Extended display testing
- [ ] Performance optimization (bundle size, lazy loading)
- [ ] Accessibility audit
- [ ] E2E tests (Playwright)
- [ ] Unit/Integration tests (Vitest)

### Phase 7: Documentation & Deployment (Week 7)
- [ ] Complete README with all commands
- [ ] Environment variable documentation
- [ ] Database setup instructions
- [ ] Windows agent installation guide
- [ ] Android PWA installation guide
- [ ] Local network HTTPS setup
- [ ] Production deployment guides
- [ ] Troubleshooting guide

## 4. Key Dependencies

### Frontend
```json
{
  "react": "^18.2.0",
  "react-dom": "^18.2.0",
  "react-router-dom": "^6.22.0",
  "typescript": "^5.3.0",
  "vite": "^5.0.0",
  "tailwindcss": "^3.4.0",
  "framer-motion": "^11.0.0",
  "lucide-react": "^0.300.0",
  "zustand": "^4.5.0",
  "@tanstack/react-query": "^5.17.0",
  "socket.io-client": "^4.7.0",
  "date-fns": "^3.2.0",
  "recharts": "^2.10.0",
  "zod": "^3.22.0",
  "react-hook-form": "^7.49.0",
  "@hookform/resolvers": "^3.3.0",
  "clsx": "^2.1.0",
  "tailwind-merge": "^2.2.0"
}
```

### Backend
```json
{
  "express": "^4.18.0",
  "typescript": "^5.3.0",
  "mongoose": "^8.1.0",
  "socket.io": "^4.7.0",
  "jsonwebtoken": "^9.0.0",
  "bcryptjs": "^2.4.0",
  "zod": "^3.22.0",
  "cors": "^2.8.0",
  "helmet": "^7.1.0",
  "express-rate-limit": "^7.1.0",
  "dotenv": "^16.3.0",
  "googleapis": "^130.0.0",
  "@microsoft/microsoft-graph-client": "^3.0.0",
  "node-cron": "^3.0.0",
  "winston": "^3.11.0"
}
```

### Windows Agent
```json
{
  "systeminformation": "^5.22.0",
  "socket.io-client": "^4.7.0",
  "axios": "^1.6.0",
  "dotenv": "^16.3.0",
  "winston": "^3.11.0",
  "node-machine-id": "^1.1.12"
}
```

## 5. Technical Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| **Local HTTPS for Android PWA** | High | Use `mkcert` for trusted local certs; document ngrok/Cloudflare Tunnel alternatives |
| **spacedesk display scaling** | Medium | Test extensively; use CSS viewport units; provide zoom controls |
| **Windows agent permissions** | High | Run as user service (not SYSTEM); request minimal privileges; code-sign for production |
| **Socket.IO reconnection storms** | Medium | Exponential backoff; heartbeat intervals; connection state management |
| **OAuth token storage** | High | Encrypt at rest; short-lived access tokens; secure refresh token rotation |
| **Timezone handling** | Medium | Store UTC; use `date-fns-tz` for display; test DST transitions |
| **Offline-first PWA** | Medium | Service worker caching strategy; IndexedDB for pending mutations; background sync |
| **Android background limitations** | Medium | Foreground service not needed (PWA); use Page Visibility API for timer persistence |
| **MongoDB connection pooling** | Low | Configure pool size; connection retry logic; health checks |
| **Bundle size on mobile** | Medium | Code splitting; dynamic imports for heavy pages; tree shaking; analyze with `vite-bundle-analyzer` |

## 6. Design System Decisions

- **Colors**: As specified in requirements (light/dark themes)
- **Typography**: Inter (via Google Fonts / self-hosted)
- **Icons**: Lucide React (consistent, tree-shakeable)
- **Radius**: Cards 20px, Buttons 14px, Inputs 10px
- **Shadows**: 3 elevation levels (subtle, medium, elevated)
- **Spacing**: 4px base unit (Tailwind default)
- **Transitions**: 150-200ms ease-out for micro-interactions
- **Breakpoints**: Mobile-first (320px, 640px, 768px, 1024px, 1280px)

## 7. Next Steps

1. Create monorepo structure with package.json workspaces
2. Initialize frontend with Vite + React + TS + Tailwind
3. Initialize backend with Express + TS
4. Initialize windows-agent
5. Create shared types package
6. Build design system foundation
7. Begin Phase 2 implementation