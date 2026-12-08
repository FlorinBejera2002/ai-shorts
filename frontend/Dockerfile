# syntax=docker/dockerfile:1
FROM node:22-bookworm-slim AS base
RUN corepack enable && corepack prepare pnpm@10 --activate

FROM base AS deps
WORKDIR /app
COPY package.json pnpm-lock.yaml .npmrc ./
RUN --mount=type=cache,target=/root/.local/share/pnpm/store pnpm install --frozen-lockfile

FROM deps AS dev
WORKDIR /app
ENV NODE_ENV=development
COPY . .
CMD ["pnpm", "dev", "--host"]

FROM base AS builder
WORKDIR /app
ARG VITE_API_URL=
ARG VITE_APP_URL=http://localhost:5173
ARG VITE_STUDIO_URL=
ARG VITE_CONTACT_EMAIL=
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_APP_URL=$VITE_APP_URL
ENV VITE_STUDIO_URL=$VITE_STUDIO_URL
ENV VITE_CONTACT_EMAIL=$VITE_CONTACT_EMAIL
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm build

FROM nginx:stable-alpine AS runner
COPY --from=builder /app/dist /usr/share/nginx/html
COPY <<'CONF' /etc/nginx/conf.d/default.conf
server {
    # The local gateway uses port 80; production Caddy uses port 8080.
    listen 80;
    listen 8080;
    root /usr/share/nginx/html;
    index index.html;
    location / {
        add_header Cache-Control "no-cache";
        try_files $uri $uri/ /index.html;
    }
    # Missing files (/foo.txt, /.well-known/...) are real 404s, not the app shell.
    location ~ \.[A-Za-z0-9]+$ {
        add_header Cache-Control "no-cache";
        try_files $uri =404;
    }
    location ^~ /assets/ {
        try_files $uri =404;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }
}
CONF
EXPOSE 80 8080
CMD ["nginx", "-g", "daemon off;"]
