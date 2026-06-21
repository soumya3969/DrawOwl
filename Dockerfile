# ============================================================
# DrawFlow Multi-stage Dockerfile
# ============================================================

# ---- Stage 1: Dependencies ----
FROM node:20-alpine AS deps
WORKDIR /app

# Copy package files
COPY package.json ./
COPY packages/shared/package.json ./packages/shared/
COPY packages/server/package.json ./packages/server/
COPY packages/web/package.json ./packages/web/

# Install dependencies
RUN npm ci --ignore-scripts

# ---- Stage 2: Build Shared ----
FROM node:20-alpine AS build-shared
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY packages/shared ./packages/shared
RUN cd packages/shared && npm run build

# ---- Stage 3: Build Server ----
FROM node:20-alpine AS build-server
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build-shared /app/packages/shared/dist ./packages/shared/dist
COPY packages/server ./packages/server
RUN cd packages/server && npm run build

# ---- Stage 4: Build Web ----
FROM node:20-alpine AS build-web
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build-shared /app/packages/shared/dist ./packages/shared/dist
COPY packages/web ./packages/web
RUN cd packages/web && npm run build

# ---- Stage 5: Production Server ----
FROM node:20-alpine AS server-prod
WORKDIR /app

ENV NODE_ENV=production

COPY --from=deps /app/node_modules ./node_modules
COPY --from=build-shared /app/packages/shared/dist ./packages/shared/dist
COPY --from=build-server /app/packages/server/dist ./packages/server/dist
COPY packages/server/package.json ./packages/server/

EXPOSE 4000

CMD ["node", "packages/server/dist/main.js"]

# ---- Stage 6: Production Web ----
FROM node:20-alpine AS web-prod
WORKDIR /app

ENV NODE_ENV=production

COPY --from=deps /app/node_modules ./node_modules
COPY --from=build-shared /app/packages/shared/dist ./packages/shared/dist
COPY --from=build-web /app/packages/web/.next ./packages/web/.next
COPY --from=build-web /app/packages/web/public ./packages/web/public
COPY packages/web/package.json ./packages/web/
COPY packages/web/next.config.ts ./packages/web/

EXPOSE 3000

CMD ["npm", "--prefix", "packages/web", "start"]
