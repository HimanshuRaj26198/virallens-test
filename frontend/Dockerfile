# syntax=docker/dockerfile:1
# DocLens web app (Next.js, standalone server). The /api rewrite target and the CSP are fixed at
# build time, so they are build arguments. No secrets live in this image.

FROM node:24-alpine AS build
WORKDIR /app
ARG BACKEND_URL=http://backend:4000
ARG HTTPS_ONLY=false
ENV BACKEND_URL=$BACKEND_URL \
    HTTPS_ONLY=$HTTPS_ONLY \
    NEXT_OUTPUT=standalone \
    NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
# Dev dependencies are needed to build (Tailwind's Turbopack loader, TypeScript), so NODE_ENV is
# set only after installing: with NODE_ENV=production, `npm ci` would skip them. The runtime
# image doesn't keep this node_modules anyway (the standalone server bundles what it needs).
RUN npm ci
ENV NODE_ENV=production
COPY . .
# public/ is empty and untracked, so a fresh clone may not have it; the runtime stage copies it.
RUN mkdir -p public && npm run build

FROM node:24-alpine AS runtime
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:3000/').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "server.js"]
