# Kaho Kirana — one image serves the API and the built PWA on a single port (no CORS).
# Stage 1: build the frontend
FROM node:22-alpine AS web
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Stage 2: production backend dependencies only
FROM node:22-alpine AS api
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev

# Stage 3: runtime
FROM node:22-alpine
ENV NODE_ENV=production \
    PORT=8787 \
    SHOP_TZ_OFFSET_MIN=330
WORKDIR /app

COPY backend/package.json ./backend/
COPY --from=api /app/backend/node_modules ./backend/node_modules
COPY backend/src ./backend/src
COPY backend/db ./backend/db
COPY --from=web /app/frontend/dist ./frontend/dist

USER node
EXPOSE 8787

# Node 22 ships fetch, so no curl/wget is needed in the image.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||8787)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "backend/src/server.js"]
