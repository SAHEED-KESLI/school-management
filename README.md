# Lighthouse Schools — School Management System

Full-stack school management portal. 4 roles — **Admin, Teacher, Student, Parent** —
with enrollment, attendance, grades, fees (Paystack), timetable and announcements.

## Stack (Qudra)

- **Frontend** `apps/web` — Vite 6 + React Router 7 + TypeScript (strict) + Tailwind v4 + shadcn/ui
- **Backend** `services/api` — Django 6 + DRF + simplejwt + Celery + Redis
- **DB** — PostgreSQL 16 (never SQLite)
- **API** — `/api/v1/` + `/health` + OpenAPI; envelope `{ success, message, data }`

## Quick start (Docker)

```bash
docker compose up --build
```

| Service | URL |
|---|---|
| Web (Vite) | http://localhost:5173 |
| API | http://localhost:8000/api/v1 |
| Health | http://localhost:8000/health |
| API docs | http://localhost:8000/api/docs/ |

On first boot the API migrates and runs `manage.py bootstrap`, which creates a
**school + admin + curriculum subjects** (no demo data). Sign in and build the
school from the UI:

```
admin@lighthouse.ng / Admin@12345
```

(Override with `BOOTSTRAP_ADMIN_EMAIL` / `BOOTSTRAP_ADMIN_PASSWORD` / etc.)

Optional demo dataset (opt-in):

```bash
docker compose exec api python manage.py seed_demo
# admin@ / teacher@ / parent@ / student@ lighthouse.ng — password123
```

## Local dev (no Docker)

```bash
pnpm install
pnpm dev            # frontend on :5173
# backend: configure DATABASE_URL (Postgres) + REDIS_URL, then
cd services/api && python manage.py migrate && python manage.py bootstrap && python manage.py runserver
```

## Scripts

```bash
pnpm typecheck
pnpm build
```

## Documentation

- `docs/USER_FLOW.md` — complete role-by-role walkthrough
- `docs/ARCHITECTURE.md`, `docs/REQUIREMENTS.md`, `docs/DATA_MODEL.md`, `docs/API_CONTRACT.md`
- `docs/DEPLOY_RENDER.md` — production deploy

## Security

Role checks on every endpoint, private teacher salary, Paystack webhook
verification before marking payments paid, unique payment references, and
backend-enforced grades (draft → submitted → published → locked).
