# Build on the Pi itself so better-sqlite3's native binding matches the CPU.
FROM node:22-bookworm-slim AS build
WORKDIR /app

RUN apt-get update \
	&& apt-get install -y --no-install-recommends python3 make g++ ca-certificates \
	&& rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production \
	PORT=3000 \
	DATABASE_PATH=/data/clockin.db \
	BODY_SIZE_LIMIT=1M

COPY --from=build /app/build ./build
COPY --from=build /app/node_modules ./node_modules
COPY package.json docker-entrypoint.sh ./
RUN chmod +x docker-entrypoint.sh

VOLUME ["/data"]
EXPOSE 3000

HEALTHCHECK --interval=60s --timeout=5s --start-period=20s \
	CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/login').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

# Starts as root (to fix /data ownership on a bind mount) then drops to `node`.
ENTRYPOINT ["./docker-entrypoint.sh"]
