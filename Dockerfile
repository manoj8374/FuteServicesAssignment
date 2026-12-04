# One image containing the API and the built frontend.

# ---- Stage 1: build the React frontend -------------------------------------
FROM node:22-alpine AS client-build
WORKDIR /build/client
COPY client/package.json client/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY client/ ./
RUN npm run build

# ---- Stage 2: the server, with production dependencies only ----------------
FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app/server

COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

COPY server/src ./src
COPY server/migrations ./migrations
COPY server/config ./config
# app.js serves this folder when it exists (resolved as ../../client/dist).
COPY --from=client-build /build/client/dist /app/client/dist

# Folder for uploads when no S3 bucket is configured; writable by the app user.
RUN mkdir -p /app/server/uploads && chown node:node /app/server/uploads

# Run as the unprivileged user that the Node image provides.
USER node
EXPOSE 4000

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD wget -qO- http://localhost:4000/api/health || exit 1

# Bring the database schema up to date, then start the server.
CMD ["sh", "-c", "node src/db/migrate.js && node src/index.js"]
