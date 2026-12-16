FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY bin ./bin
COPY src ./src
COPY tsconfig.json ./
RUN npm run build:mcp && npm prune --omit=dev

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production MCP_AUDIT_LOG=true
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/bin ./bin
COPY package.json ./
USER node
ENTRYPOINT ["node", "bin/mcp-server.js"]
