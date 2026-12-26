# Build stage (run with the repository root as build context)
FROM node:20-alpine AS builder

WORKDIR /app

# Install workspace dependencies from the root lockfile
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
RUN npm ci

# Copy source code
COPY backend ./backend
COPY frontend ./frontend

# Build backend and frontend (Express serves frontend/dist in production)
RUN npm run build -w backend && npm run build -w frontend

# Production stage
FROM node:20-alpine AS runner

WORKDIR /app

# dumb-init for proper signal handling
RUN apk add --no-cache dumb-init \
  && addgroup -g 1001 -S nodejs \
  && adduser -S nodejs -u 1001

# Install production workspace dependencies only
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
RUN npm ci --omit=dev && npm cache clean --force

# Copy built artifacts
COPY --from=builder /app/backend/dist ./backend/dist
COPY --from=builder /app/frontend/dist ./frontend/dist

RUN chown -R nodejs:nodejs /app

USER nodejs
WORKDIR /app/backend

EXPOSE 4000

ENV NODE_ENV=production
ENV SERVE_STATIC=true

ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "dist/server.js"]
