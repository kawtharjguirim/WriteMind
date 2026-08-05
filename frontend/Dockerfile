# syntax=docker/dockerfile:1

# --- deps: installe uniquement node_modules, mise en cache separement du code ---
FROM node:20-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# --- builder: build Next.js avec les deps deja installees ---
FROM node:20-slim AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# NEXT_PUBLIC_* doit etre connu AU BUILD (Next.js les inline dans le bundle
# client) — passe-le en build-arg depuis docker-compose.yml, pas seulement
# en variable d'environnement au runtime.
ARG NEXT_PUBLIC_API_URL=http://localhost:8003
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL
RUN npm run build

# --- runner: image finale minimale, juste le serveur standalone ---
FROM node:20-slim AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY --from=builder /app/pub[l]ic ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

EXPOSE 3000
CMD ["node", "server.js"]
