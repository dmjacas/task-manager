# syntax=docker/dockerfile:1
# Build context: repository root (see sources/deploy/README.md)
FROM node:26-alpine AS deps
WORKDIR /app
COPY sources/gateway/package.json sources/gateway/package-lock.json* ./
RUN npm ci --omit=dev

FROM node:26-alpine AS build
WORKDIR /app
COPY sources/gateway/package.json sources/gateway/package-lock.json* ./
RUN npm ci
COPY sources/gateway/tsconfig.json ./
COPY sources/gateway/src ./src
RUN npm run build

FROM node:26-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY sources/gateway/package.json ./
COPY oas ./oas
ENV OAS_PATH=/app/oas/openapi.yaml
ENV PORT=8080
EXPOSE 8080
USER node
CMD ["node", "dist/server.js"]
