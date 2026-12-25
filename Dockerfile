# syntax=docker/dockerfile:1
# =============================================================================
# Single-image full-stack build for Lighthouse Schools
#   Stage 1: build the Vite/React frontend (apps/web)
#   Stage 2: Django API (gunicorn) serving the built SPA via WhiteNoise
# Used by Render (runtime: docker) and for local production-parity testing.
# =============================================================================

# ---------- Stage 1: frontend build ----------
FROM node:24-alpine AS web-build

WORKDIR /app

# pnpm matches the version pinned in the repo
RUN npm install -g pnpm@12.29.0

# Copy workspace manifests first for better layer caching
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json ./apps/web/package.json

RUN pnpm install --frozen-lockfile

COPY apps/web ./apps/web

# Same-origin API: the frontend calls relative /api/v1 (served by Django)
ARG VITE_API_BASE_URL=/api/v1
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

RUN pnpm --filter web build

# ---------- Stage 2: Django API + built SPA ----------
FROM python:3.13-slim AS runtime

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DJANGO_SETTINGS_MODULE=config.settings

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    libpq-dev \
    curl \
    && rm -rf /var/lib/apt/lists/*

COPY services/api/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

COPY services/api/ ./

# Copy the built frontend into Django's static root for WhiteNoise + SPA views
COPY --from=web-build /app/apps/web/dist ./frontend_dist

# Collect Django admin / static assets for WhiteNoise
RUN python manage.py collectstatic --noinput

EXPOSE 8000

# Migrate on boot, bootstrap the admin + school + curriculum catalog, then start
# gunicorn. Optional demo data (SEED_DEMO_DATA=true) is opt-in and OFF by default.
# Render provides $PORT; locally it falls back to 8000.
CMD ["sh", "-c", "python manage.py migrate --noinput && python manage.py bootstrap && if [ \"${SEED_DEMO_DATA:-false}\" = \"true\" ]; then python manage.py seed_demo; fi && exec gunicorn config.wsgi:application --bind 0.0.0.0:${PORT:-8000} --workers 2 --timeout 120"]
