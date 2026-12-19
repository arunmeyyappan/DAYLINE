# DAYLINE - Next Steps Implementation Plan

## Phase 1: Fix TypeScript Issues (Immediate)

### 1.1 Fix Demo Data Types
- [ ] Add `reminders: []` to all demo Task objects
- [ ] Add `isCancelled: false` to all demo CalendarEvent objects
- [ ] Fix OverviewPage demo data
- [ ] Fix TasksPage demo data
- [ ] Fix CalendarPage demo data (already partially done)

### 1.2 Fix Missing Imports
- [ ] Add `AnimatePresence`, `motion` from framer-motion in PCControlPage
- [ ] Add `btnIcon`, `btnPrimary`, `btnSecondary`, `badgeNeutral`, `btnSm` to SettingsPage imports
- [ ] Fix `UserSettings` type import in SettingsPage

### 1.3 Fix Settings Page Issues
- [ ] Add index signature to notifications object type
- [ ] Fix notification toggle handlers with proper typing

### 1.4 Fix Socket Service
- [ ] Remove duplicate `emit` method
- [ ] Fix event typing for custom events (connected, disconnected, etc.)

## Phase 2: Complete Backend API Routes (Week 1)

### 2.1 Calendar Routes
- [ ] Calendar CRUD (create, read, update, delete)
- [ ] CalendarEvent CRUD with recurrence
- [ ] Calendar sync endpoints
- [ ] Event filters and pagination

### 2.2 Focus Routes
- [ ] FocusSession CRUD
- [ ] Focus stats endpoint
- [ ] Focus state persistence

### 2.3 Notifications Routes
- [ ] List notifications with filters
- [ ] Mark as read/unread
- [ ] Delete notifications

### 2.4 PC Control Routes
- [ ] Device registration
- [ ] System metrics history
- [ ] Action execution endpoints

### 2.5 Settings Routes
- [ ] User settings CRUD
- [ ] Device management

## Phase 3: External Integrations (Week 2)

### 3.1 Google Calendar
- [ ] OAuth2 flow implementation
- [ ] Token storage with encryption
- [ ] Event sync (pull/push)
- [ ] Conflict resolution

### 3.2 Microsoft To Do
- [ ] Microsoft Graph OAuth
- [ ] Task sync
- [ ] Token refresh handling

## Phase 4: Testing & Quality (Week 3)

### 4.1 Unit Tests
- [ ] Frontend: Component tests (Vitest + React Testing Library)
- [ ] Backend: Controller/service tests (Vitest)
- [ ] Shared: Schema validation tests

### 4.2 Integration Tests
- [ ] API endpoint tests
- [ ] WebSocket event tests
- [ ] Database operation tests

### 4.3 E2E Tests
- [ ] Playwright tests for critical flows
- [ ] PWA installation flow
- [ ] Auth flow

## Phase 5: Production Hardening (Week 4)

### 5.1 Security
- [ ] Rate limiting per endpoint
- [ ] Helmet CSP configuration
- [ ] CORS strict origins
- [ ] Input sanitization
- [ ] JWT token rotation

### 5.2 Performance
- [ ] Database indexes optimization
- [ ] Query optimization
- [ ] Caching strategy (Redis)
- [ ] Bundle size optimization

### 5.3 Monitoring
- [ ] Health checks
- [ ] Error tracking (Sentry)
- [ ] Logging aggregation
- [ ] Metrics collection

## Phase 6: Documentation & Deployment (Week 5)

### 6.1 Documentation
- [ ] API documentation (OpenAPI/Swagger)
- [ ] Architecture decision records
- [ ] Deployment guides
- [ ] Troubleshooting guide

### 6.2 Deployment
- [ ] Docker compose for local dev
- [ ] Production Dockerfiles
- [ ] CI/CD pipeline (GitHub Actions)
- [ ] Environment configs

---

## Immediate Action Items (Start Here)

### 1. Fix OverviewPage Demo Data
```typescript
// Add to each task in demoTasks:
reminders: []

// Add to each event in demoEvents:
isCancelled: false
```

### 2. Fix TasksPage Demo Data
```typescript
// Add to each task in demoTasks:
reminders: []
```

### 3. Fix PCControlPage Imports
```typescript
import { motion, AnimatePresence } from 'framer-motion';
```

### 4. Fix SettingsPage Imports
```typescript
import { btn, btnPrimary, btnSecondary, btnGhost, btnSm, btnIcon, badge, badgeNeutral, section, pageTitle, pageSubtitle, cardTitle, cardSubtitle, label, input } from '../../components/ui/styles';
import { UserSettings } from '@dayline/shared';
```

### 5. Fix SettingsPage Notification Toggle
```typescript
const notifications = useState<Record<string, boolean>>({
  enabled: true,
  taskReminders: true,
  calendarAlerts: true,
  focusComplete: true,
  pcAlerts: true,
});
```

Let me start implementing these fixes now.