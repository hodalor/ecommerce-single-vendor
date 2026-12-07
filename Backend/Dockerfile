# EBK API — Cloud Run
FROM node:22-bookworm-slim

WORKDIR /app

# sharp needs these libs for image processing (product uploads + combo collages)
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json* ./
RUN if [ -f package-lock.json ]; then npm ci --omit=dev; else npm install --omit=dev; fi

COPY src ./src
COPY .env.example ./

ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080

# Cloud Run injects PORT; we listen on 0.0.0.0 in server.js
CMD ["node", "src/server.js"]
