# ---------- Stage 1: build the React app ----------
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci -w frontend
COPY frontend/ frontend/
RUN npm run build -w frontend

# ---------- Stage 2: serve with nginx (non-root) ----------
FROM nginxinc/nginx-unprivileged:alpine
# patch OS packages (needs root for a moment), then back to the nginx user
USER root
RUN apk upgrade --no-cache
USER 101
ENV API_URL=http://api:8080
COPY frontend/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/frontend/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
