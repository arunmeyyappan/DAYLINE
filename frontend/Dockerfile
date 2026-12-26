# Build stage (run with the repository root as build context)
FROM node:20-alpine AS builder

WORKDIR /app

# Install workspace dependencies from the root lockfile
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
RUN npm ci

# Copy frontend source and build
COPY frontend ./frontend
RUN npm run build -w frontend

# Production stage - Nginx
FROM nginx:alpine AS runner

# Copy built assets and server config
COPY --from=builder /app/frontend/dist /usr/share/nginx/html
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
