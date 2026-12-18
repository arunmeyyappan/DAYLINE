# DAYLINE

**Personal Productivity Dashboard & Windows Command Center**

A standalone personal productivity ecosystem that connects your Android smartphone with your Windows PC. Transform your smartphone into a beautiful productivity dashboard, an extended-screen workspace, and a live control center for your Windows computer.

## Features

- 📊 **Overview Dashboard** - Daily productivity snapshot with tasks, calendar, focus timer, and PC status
- ✅ **Task Manager** - Complete task management with categories, priorities, tags, projects, and recurrence
- 📅 **Calendar & Timeline** - Monthly/weekly/daily views with event management and chronological timeline
- ⏱️ **Focus Room** - Pomodoro timer with session tracking, analytics, and ambient sounds
- 💻 **PC Control Center** - Real-time Windows system monitoring (CPU, RAM, disk, network, battery) with quick actions
- 🔄 **Real-time Sync** - WebSocket-based synchronization across devices
- 📱 **PWA Support** - Installable on Android with offline capability
- 🔐 **Secure** - JWT authentication, device pairing, encrypted token storage
- 🌙 **Dark/Light Theme** - Automatic system preference detection

## Architecture

```
DAYLINE/
├── frontend/          # React + Vite + TypeScript + Tailwind CSS
├── backend/           # Node.js + Express + TypeScript + MongoDB + Socket.IO
├── windows-agent/     # Windows Companion Agent (Node.js + systeminformation)
├── shared/            # Shared TypeScript types and Zod schemas
└── docs/              # Documentation
```

## Prerequisites

- Node.js 20+
- MongoDB 6+
- Windows 10/11 (for companion agent)
- Android device with Chrome (for PWA)

## Quick Start

### 1. Clone and Install

```bash
git clone <repository-url>
cd DAYLINE
npm install
```

### 2. Configure Environment

```bash
# Backend
cp backend/.env.example backend/.env
# Edit backend/.env with your configuration

# Windows Agent
cp windows-agent/.env.example windows-agent/.env
# Edit windows-agent/.env with your backend URL
```

### 3. Start Development

```bash
# Start all services (frontend + backend)
npm run dev

# Or start individually
npm run dev:frontend  # http://localhost:3000
npm run dev:backend   # http://localhost:4000
npm run dev:agent     # Windows agent
```

### 4. Build for Production

```bash
npm run build
```

## Android Setup (PWA + Extended Display)

### Using spacedesk (Recommended)

1. **Install spacedesk on Windows:**
   - Download from [spacedesk.net](https://spacedesk.net)
   - Install the Windows driver
   - Start spacedesk server

2. **Install spacedesk Viewer on Android:**
   - Install from Google Play Store
   - Connect to same WiFi network
   - Connect to your Windows PC

3. **Configure Extended Display:**
   - Windows: Settings → Display → Extend display
   - Move browser window to Android screen
   - Open `http://<your-pc-ip>:3000` on Android browser
   - Install as PWA (browser menu → "Install app")
   - Enable fullscreen mode

### Local HTTPS for Android (Required for PWA)

```bash
# Install mkcert
# Windows: choco install mkcert
# Or download from https://github.com/FiloSottile/mkcert

# Create local CA
mkcert -install

# Generate certificates for your local IP
mkcert <your-pc-ip> localhost 127.0.0.1

# Configure Vite to use certificates
# Edit frontend/vite.config.ts server.https option
```

### Firewall Configuration

```powershell
# Allow frontend (3000) and backend (4000) through Windows Firewall
New-NetFirewallRule -DisplayName "DAYLINE Frontend" -Direction Inbound -LocalPort 3000 -Protocol TCP -Action Allow
New-NetFirewallRule -DisplayName "DAYLINE Backend" -Direction Inbound -LocalPort 4000 -Protocol TCP -Action Allow
```

## Windows Agent Installation

### Development

```bash
cd windows-agent
npm install
npm run dev
```

### Production (Auto-start)

```bash
npm run build
npm run install:service
```

The agent will start automatically on Windows login.

### Manual Start

```bash
node dist/index.js
```

## API Documentation

### Authentication

- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login
- `POST /api/auth/refresh` - Refresh access token
- `POST /api/auth/logout` - Logout
- `GET /api/auth/me` - Get current user
- `PATCH /api/auth/me` - Update profile
- `PATCH /api/auth/me/settings` - Update settings
- `POST /api/auth/me/password` - Change password

### Tasks

- `GET /api/tasks` - List tasks (with filters, pagination)
- `GET /api/tasks/stats` - Get task statistics
- `POST /api/tasks` - Create task
- `GET /api/tasks/:id` - Get task
- `PATCH /api/tasks/:id` - Update task
- `DELETE /api/tasks/:id` - Delete task
- `POST /api/tasks/:id/complete` - Toggle completion
- `POST /api/tasks/reorder` - Reorder tasks

### WebSocket Events

Connect to `ws://localhost:4000` with JWT token in auth:

```javascript
const socket = io('http://localhost:4000', {
  auth: { token: 'your-jwt-token' }
});
```

**Client → Server:**
- `focus:start` - Start focus session
- `focus:pause` - Pause session
- `focus:resume` - Resume session
- `focus:complete` - Complete session
- `pc:action-execute` - Execute PC action
- `pc:request-metrics` - Request system metrics

**Server → Client:**
- `system:metrics` - Real-time system metrics
- `task:created/updated/completed/deleted` - Task changes
- `calendar:event-created/updated/deleted` - Calendar changes
- `focus:started/paused/resumed/completed` - Focus events
- `notification:new` - New notification
- `device:connected/disconnected` - Device status

## Integrations

### Google Calendar

1. Create project in Google Cloud Console
2. Enable Calendar API
3. Create OAuth 2.0 credentials
4. Add to `backend/.env`:
   ```
   GOOGLE_CLIENT_ID=your-client-id
   GOOGLE_CLIENT_SECRET=your-client-secret
   GOOGLE_REDIRECT_URI=http://localhost:4000/api/integrations/google/callback
   ```

### Microsoft To Do

1. Register app in Azure Portal
2. Configure Microsoft Graph permissions (Tasks.ReadWrite)
3. Add to `backend/.env`:
   ```
   MICROSOFT_CLIENT_ID=your-client-id
   MICROSOFT_CLIENT_SECRET=your-client-secret
   MICROSOFT_REDIRECT_URI=http://localhost:4000/api/integrations/microsoft/callback
   MICROSOFT_TENANT_ID=common
   ```

## Project Structure

### Frontend (`/frontend`)
```
src/
├── components/
│   ├── ui/           # Base components (Button, Input, Card, etc.)
│   ├── layout/       # Header, Sidebar, BottomNavigation
│   ├── widgets/      # Dashboard widgets
│   └── charts/       # Chart components
├── pages/
│   ├── Overview/     # Dashboard home
│   ├── Tasks/        # Task management
│   ├── Calendar/     # Calendar & timeline
│   ├── Focus/        # Focus room
│   └── PCControl/    # PC monitoring
├── layouts/          # Page layouts
├── hooks/            # Custom React hooks
├── services/         # API, Socket.IO
├── stores/           # Zustand state management
├── utils/            # Helpers (date, cn, etc.)
└── styles/           # Global styles, Tailwind
```

### Backend (`/backend`)
```
src/
├── config/           # Configuration, database
├── controllers/      # Route controllers
├── middleware/       # Auth, validation, error handling
├── models/           # Mongoose models
├── routes/           # API routes
├── services/         # Business logic
├── socket/           # Socket.IO handlers
├── integrations/     # Google Calendar, Microsoft To Do
└── utils/            # Helpers, validation schemas
```

### Windows Agent (`/windows-agent`)
```
src/
├── collectors/       # System metric collectors
├── communication/    # Backend communication
├── config/           # Configuration
├── utils/            # Helpers (device ID, etc.)
└── installer/        # Windows service installation
```

## Development

### Code Quality

```bash
# Lint all packages
npm run lint

# Type check all packages
npm run typecheck

# Run tests
npm run test
```

### Database

```bash
# Setup database (create indexes, etc.)
npm run db:setup

# Seed with sample data
npm run db:seed
```

## Production Deployment

### Backend

```bash
cd backend
npm run build
NODE_ENV=production npm start
```

### Frontend

```bash
cd frontend
npm run build
# Serve dist/ with nginx or similar
```

### Windows Agent

```bash
cd windows-agent
npm run build
npm run install:service
```

## Environment Variables

### Backend

| Variable | Description | Default |
|----------|-------------|---------|
| `NODE_ENV` | Environment | `development` |
| `PORT` | Server port | `4000` |
| `MONGODB_URI` | MongoDB connection string | `mongodb://localhost:27017/dayline` |
| `JWT_SECRET` | JWT signing secret | Required |
| `JWT_ACCESS_EXPIRY` | Access token expiry | `15m` |
| `JWT_REFRESH_EXPIRY` | Refresh token expiry | `7d` |
| `CORS_ORIGIN` | Frontend URL | `http://localhost:3000` |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID | - |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret | - |
| `MICROSOFT_CLIENT_ID` | Microsoft OAuth client ID | - |
| `MICROSOFT_CLIENT_SECRET` | Microsoft OAuth client secret | - |
| `ENCRYPTION_KEY` | 32-char key for token encryption | Required |

### Windows Agent

| Variable | Description | Default |
|----------|-------------|---------|
| `BACKEND_URL` | Backend API URL | `http://localhost:4000` |
| `WS_URL` | WebSocket URL | `http://localhost:4000` |
| `DEVICE_NAME` | Display name | `Windows PC` |
| `METRICS_INTERVAL` | Metrics collection interval (ms) | `5000` |
| `HEARTBEAT_INTERVAL` | Heartbeat interval (ms) | `30000` |

## Troubleshooting

### Android can't connect to backend

1. Check both devices on same network
2. Verify Windows Firewall allows ports 3000, 4000
3. Use PC's local IP (not localhost) on Android
4. Ensure HTTPS for PWA features

### Windows Agent won't connect

1. Verify `BACKEND_URL` in `.env`
2. Check backend is running
3. Check Windows Firewall
4. Run as administrator if needed

### PWA not installing

1. Must use HTTPS or localhost
2. Check manifest.json is served correctly
3. Check service worker registration in DevTools

### Real-time updates not working

1. Verify WebSocket connection in browser DevTools
2. Check JWT token is valid
3. Ensure Socket.IO versions match

## License

MIT License - see LICENSE file for details.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests and linting
5. Submit a pull request

## Acknowledgments

- [spacedesk](https://spacedesk.net) for extended display
- [systeminformation](https://github.com/sebhildebrandt/systeminformation) for Windows metrics
- [Lucide](https://lucide.dev) for icons
- [Tailwind CSS](https://tailwindcss.com) for styling