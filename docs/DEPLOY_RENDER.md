# Deploying Lighthouse Schools to Render (free tier, no credit card)

This guide deploys the entire app — Django API + React frontend + PostgreSQL —
as **one Docker web service on Render's free plan** plus a **free Neon Postgres
database**. No credit card is required for either service.

## Architecture (MVP)

```
Browser
   │
   ▼
Render Web Service (Docker, free)  https://<service>.onrender.com
   ├── Django 6 + gunicorn  (/api/v1/*, /django-admin/, /api/docs/, /health)
   ├── Built React SPA      (/, /login, /admin/*, /teacher/*, ...)
   └── Celery tasks run eagerly (CELERY_TASK_ALWAYS_EAGER=True)
   │
   ▼
Neon PostgreSQL (free)  ← DATABASE_URL
```

Why no Redis/worker: Render's free web plan has no free background worker, and
Upstash's free tier is REST-only (Celery needs TCP Redis). Running Celery in
eager mode keeps every feature working (receipt emails, report cards,
announcement delivery) without a broker. In eager mode `.delay()` executes
synchronously in the request.

## Files added for deployment

| File | Purpose |
|------|---------|
| `Dockerfile` (repo root) | Multi-stage build: Vite frontend → Django + gunicorn image, serving the SPA via WhiteNoise |
| `.dockerignore` | Keeps the build context small and excludes `.env`/secrets |
| `render.yaml` | Render Blueprint: one free Docker web service with env vars |
| `services/api/config/settings.py` | WhiteNoise, Render host/CSRF handling, `FRONTEND_DIST_DIR` |
| `services/api/config/urls.py` | Serves the SPA (`index.html`) and media in production |
| `services/api/requirements.txt` | Adds `gunicorn` + `whitenoise` |

## Prerequisites

1. **Neon** (https://neon.tech) — sign in with Google, create a project, copy
   the **pooled** connection string. It looks like:
   ```
   postgresql://USER:PASSWORD@ep-xxx-pooler.REGION.aws.neon.tech/DB?sslmode=require
   ```
   Do **not** commit this string anywhere.
2. **GitHub repo** — Render deploys from Git. Push this repository to GitHub
   (the `render.yaml` + `Dockerfile` must be on the branch you deploy).

## Deploy with the Blueprint (recommended, one click)

1. Go to https://dashboard.render.com → **New** → **Blueprint**.
2. Connect your GitHub account and select this repository.
3. Select the branch that contains `render.yaml` (e.g. `main` or `kilocode`).
4. Render reads `render.yaml` and shows the `lighthouse-schools-mvp` service.
5. When prompted for **`DATABASE_URL`**, paste your Neon pooled connection
   string (including `?sslmode=require`).
6. Click **Apply** / **Deploy**. Render builds the Docker image and starts the
   service. First build takes a few minutes.
7. Watch the deploy logs. On first boot the container runs:
   - `python manage.py migrate`
   - `python manage.py bootstrap` (creates the admin + school + curriculum)
   - `gunicorn config.wsgi:application --bind 0.0.0.0:$PORT`

> **Service name is global on `onrender.com`.** If `lighthouse-schools-mvp` is
> already taken, Render will ask you to change it. If you rename it, update
> these env vars in the Render dashboard:
> - `CORS_ALLOWED_ORIGINS` → `https://<new-name>.onrender.com`
> - `PAYSTACK_CALLBACK_URL` → `https://<new-name>.onrender.com/parent/fees`
>
> (`DJANGO_ALLOWED_HOSTS` already includes `.onrender.com`, so any subdomain
> works.)

## After the deploy

Your app is live at `https://<service-name>.onrender.com`.

Useful URLs:
- App: `https://<service-name>.onrender.com/`
- API health: `https://<service-name>.onrender.com/health`
- Swagger docs: `https://<service-name>.onrender.com/api/docs/`
- Django admin: `https://<service-name>.onrender.com/django-admin/`

### Admin sign-in (created by `bootstrap` on first boot)

| Role | Email | Password |
|------|-------|----------|
| Admin | `admin@lighthouse.ng` | `Admin@12345` |

> Change this password after first sign-in, or set `BOOTSTRAP_ADMIN_EMAIL` /
> `BOOTSTRAP_ADMIN_PASSWORD` before the first deploy.

## Deploy with the Render CLI (already installed on this machine)

Render CLI `v2.46.0` is installed globally via WinGet (`Render.CLI`) and its
package directory is added to the user PATH. Restart your terminal so `render`
resolves on PATH.

```cmd
render --version
```

### 1. Authenticate and pick a workspace

```cmd
render login
```
A browser opens the Render device-authorization page — click **Authorize CLI**.
The token is saved under `%USERPROFILE%\.render\cli.yaml`.

```cmd
render whoami
render workspace set          # choose the workspace interactively
```

For CI/CD instead of browser login, set `RENDER_API_KEY` (an account API key).

### 2. Push the repo to GitHub first

`render blueprints create` reads the **pushed** repository from the `origin`
remote — local uncommitted changes are ignored. Ensure `origin` points at your
GitHub repo and the branch containing `render.yaml`, `Dockerfile`, and the
production settings is pushed (e.g. `kilocode` or `main`).

### 3. Validate the blueprint

```cmd
render blueprints validate ./render.yaml
```

### 4. Create the Blueprint and plan the first sync

```cmd
render blueprints create --branch kilocode --path render.yaml --output json
```

This creates the Blueprint (`exs-...`) and plans its first sync. Since
`render.yaml` marks `DATABASE_URL` as `sync: false`, the CLI writes a manual
env-vars file at:

```
%USERPROFILE%\.render\state\manual-env-vars\<blueprintId>.json
```

It is a JSON array of objects with `serviceType`, `serviceName`, `key`, and
`value`. Fill in your Neon connection string for `DATABASE_URL`:

```json
[
  {
    "serviceType": "web",
    "serviceName": "lighthouse-schools-mvp",
    "key": "DATABASE_URL",
    "value": "postgresql://USER:PASSWORD@ep-xxx-pooler.REGION.aws.neon.tech/neondb?sslmode=require"
  }
]
```

Then approve the planned sync (this applies the service creation):

```cmd
render blueprints approve <blueprintId>
```

`approve` deletes the manual-env-vars file after applying it. If service name
`lighthouse-schools-mvp` is already taken on `onrender.com`, Render asks for a
new name — update `CORS_ALLOWED_ORIGINS` and `PAYSTACK_CALLBACK_URL` in
`render.yaml` and plan again.

### 5. Check status, logs, and redeploy

```cmd
render services --output json
render blueprints list
render logs <serviceId>
render deploys create <serviceId> --wait --confirm
```

`render deploys create --wait` blocks until the deploy finishes and exits
non-zero on failure (useful in scripts/CI).

> The Blueprint CLI commands (`blueprints create/plan/approve`) are in Render's
> public alpha. The Dashboard Blueprint flow below is the fallback if anything
> changes.

## Manual deploy (if you prefer not to use the Blueprint)

1. Render Dashboard → **New** → **Web Service** → connect the repo.
2. **Runtime:** Docker.
3. **Dockerfile Path:** `./Dockerfile`; **Docker Context:** `.`.
4. **Plan:** Free; **Region:** Ohio (closest to Neon `us-east-2`).
5. **Health Check Path:** `/health`.
6. Add the environment variables from `render.yaml` (at minimum
   `DATABASE_URL`, `DJANGO_SECRET_KEY`, `DJANGO_DEBUG=False`,
   `DJANGO_ALLOWED_HOSTS`, `JWT_SECRET`, `CELERY_TASK_ALWAYS_EAGER=True`).
7. Deploy.

## Important free-tier notes

- **Cold starts:** Render's free web service sleeps after ~15 minutes of
  inactivity. The first request after idle takes ~30–60 seconds to wake.
- **Ephemeral disk:** Generated receipt PDFs and report cards are written to
  `media/` inside the container and are lost on redeploy/restart. Fine for a
  demo; for durable files move them to object storage later.
- **Email:** `EMAIL_BACKEND` is the console backend, so emails (receipt,
  announcement) print to the Render logs instead of being delivered. Swap in
  SMTP/Resend/SendGrid for real delivery.
- **Payments:** Replace the Paystack placeholder keys with real test keys in
  the dashboard. Never mark a payment paid before webhook verification.
- **Migrations** run automatically on every boot before gunicorn starts.
- **Bootstrapping** is idempotent (`update_or_create`), so restarts don't
  duplicate the school, admin or curriculum subjects.

## Optional: Upstash Redis

You created an Upstash Redis database. It is **not required** for this MVP
setup (Celery runs eagerly). If you later want true background workers:

1. Render's free plan does not include background workers (0.5c-512mb minimum),
   so a worker would be a paid service.
2. Celery needs a **TCP** Redis connection (`rediss://...`). Upstash's free
   tier is REST-only, so you would need Upstash's paid TCP plan or another
   Redis provider that supports TCP on a free tier (e.g. Redis Cloud free).
3. Then set `CELERY_TASK_ALWAYS_EAGER=False`, add `REDIS_URL=rediss://...`,
   and add a Render `worker` service running:
   `celery -A lighthouse worker -l info`.

## Local production-parity test (optional)

Build and run the same image locally (requires Docker). Use a local Postgres
or a Neon connection string:

```cmd
docker build -t lighthouse-schools .
```

```cmd
docker run --rm -p 8000:8000 -e DATABASE_URL="postgresql://USER:PASSWORD@HOST/DB?sslmode=require" -e DJANGO_SECRET_KEY=dev-secret-change-me -e DJANGO_DEBUG=False -e DJANGO_ALLOWED_HOSTS=localhost,127.0.0.1 -e JWT_SECRET=dev-jwt-secret -e CELERY_TASK_ALWAYS_EAGER=True lighthouse-schools
```

Then open http://localhost:8000.

## Troubleshooting

- **Build fails at `pnpm install --frozen-lockfile`:** lockfile is out of sync
  with `apps/web/package.json`. Run `pnpm install` locally and commit the
  updated `pnpm-lock.yaml`.
- **App returns 502 / health check fails:** open the Render logs. Usually a bad
  `DATABASE_URL` (Neon password/sslmode) or a missing migration. Confirm the
  Neon connection string includes `?sslmode=require`. If Neon rejects the
  connection with a `channel_binding` error, remove `&channel_binding=require`
  from the connection string.
- **Login fails:** the admin account is created by `bootstrap` on first boot
  (default `admin@lighthouse.ng` / `Admin@12345`, overridable via
  `BOOTSTRAP_ADMIN_*` env vars), or create a user in the Django admin
  (`/django-admin/`).
- **CORS error (only if you split the frontend onto another domain later):**
  add that domain to `CORS_ALLOWED_ORIGINS` and redeploy.
