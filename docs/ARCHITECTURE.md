# School Management System — Architecture (High-Level Design)

**Status:** Draft for approval (per project rule: no code is built before this document is approved)
**Scale:** Single school · ~500 students · ~30 teachers · ~5 admins · ~500 parents
**Style:** Modular Monolith, not microservices.

---

## 1. Design Goals

1. **Right-sized.** One Django service, one PostgreSQL 16, one Redis. This is not a multi-tenant SaaS and should not carry its cost or complexity.
2. **Correctness over cleverness.** Money and grades are integrity-critical: webhook-verified payments and role-gated writes are non-negotiable.
3. **Cheap phones, low data.** Small SPA bundle, server-side pagination, lazy routes, compressed assets.
4. **One contract.** The backend publishes OpenAPI; the frontend is a single typed client against it.

---

## 2. System Components

| # | Component | Technology | Responsibility |
| --- | --- | --- | --- |
| 1 | **Client** (web/mobile) | Vite 6+ · React Router 7 · TypeScript strict · Tailwind v4 · shadcn/ui | Renders role-specific dashboards; holds no business rules; all transport via one API client. |
| 2 | **Reverse proxy** (same-origin) | Nginx / platform proxy | Serves the SPA and proxies `/api/*` + `/media/*` to the API, so the browser is always same-origin (no CORS in the critical path). |
| 3 | **API** | Python 3.13 · Django 6 · DRF · simplejwt · drf-spectacular | HTTP-only views; role enforcement; request validation; response envelope. |
| 4 | **Primary DB** | PostgreSQL 16 (`psycopg` 3) | Single source of truth for users, students, teachers, classes, attendance, grades, fees. |
| 5 | **Cache / Broker** | Redis | Django cache (dashboard aggregates, hot lists) and Celery broker. |
| 6 | **Async workers** | Celery 5 (worker + beat) | Report-card PDF generation, email/SMS dispatch, invoice generation, scheduled reminders. |
| 7 | **Object storage** | S3-compatible (`django-storages` + `boto3`) | Report-card and receipt PDFs. Only keys/URLs are stored in the DB. |
| 8 | **External — Payments** | Paystack | Card/bank payment initiation + **webhook** that is the only authority for marking a payment paid. |
| 9 | **External — Notifications** | SMTP email + SMS gateway | Parent announcements and payment receipts (dispatched by Celery, never blocking a request). |

> See `docs/diagram.mmd` for the numbered 1–8 flow diagram.

---

## 3. Backend Structure (Modular Monolith)

One Django project, one app per bounded context (Qudra §5 styleguide):

```text
services/api/
├── config/            # settings.py, urls.py, celery.py, wsgi.py
├── users/             # User, roles, auth, profiles (student/teacher/parent)
├── students/
├── teachers/
├── classes/           # SchoolClass, Subject, ClassSubject, Enrollment
├── attendance/
├── grades/            # Grade, ReportCard, publishing
├── payments/          # FeeItem, Invoice, Payment, Paystack client, webhook
├── timetable/
├── announcements/
├── notifications/
└── common/            # envelope, pagination, renderers, permissions, storage
```

Layering (Qudra §5.1): **Views** (HTTP only) → **Serializers** (validate/shape) → **Services** (writes, transactions) → **Selectors** (reads). No business logic in views or serializers.

---

## 4. API Conventions

- Base path: `/api/v1/`. Ops: `/health` (DB-aware), `/api/schema/`, `/api/docs/`.
- Response envelope: `{ "success": true, "message": "...", "data": { ... } }`.
- Pagination: `?page=` → `{ "total_count", "next", "previous", "results" }`.
- Auth: `Authorization: Bearer <access>`; `POST /auth/refresh` rotates the pair.
- Errors: HTTP status + envelope; field errors as `"field": "message"`; never leak stack traces.
- Full endpoint list: `docs/API_CONTRACT.md`.

---

## 5. Data Flows

### 5.1 Attendance (teacher marks a class)
1. Teacher opens attendance for a class/date; SPA calls `GET /attendance?class=&date=` (selector reads Postgres, cached in Redis for 60s).
2. Teacher submits marks → `POST /attendance` (service enforces teacher-owns-class and unique (student, date)).
3. Service writes rows transactionally; invalidates Redis cache for that class/date.
4. Parent later reads `GET /attendance/my-child` (read-only, scoped by guardian link).

### 5.2 Fee payment (Paystack) — integrity-critical
1. Parent calls `POST /payments/initialize` with an invoice → service creates a `Payment` in `pending` and asks Paystack for a transaction reference/URL.
2. Parent completes payment on Paystack.
3. **Paystack calls `POST /payments/webhook`**. The service verifies the request signature **and** re-queries Paystack server-side for the authoritative status.
4. Only on verified `success` does the service (idempotently, keyed on the reference) mark the payment `success`, update the invoice, and enqueue receipt generation.
5. Failed/cancelled webhooks leave the payment `failed`/`pending` — never `paid`. The client redirect/callback (`FR-8.4`) is informational only and cannot change state.

### 5.3 Report card generation (async)
1. Admin publishes results for a term → results locked; `POST /report-cards/generate` enqueues a Celery task (payload = student IDs + term).
2. Worker renders the PDF (server-side template → WeasyPrint/ReportLab), uploads to object storage, and writes back the **key + signed URL** to `ReportCard`.
3. Student/parent requests `GET /report-cards/{id}/download` → API returns a short-lived signed URL; the browser fetches the PDF directly from storage.

---

## 6. Tech Stack Mapping (Qudra)

| Concern | Qudra choice | Used here |
| --- | --- | --- |
| Language (FE) | TypeScript `strict: true` | Yes |
| SPA runtime | Vite 6+ + React Router 7 | Yes (authenticated dashboard — no SSR needed) |
| Styling | Tailwind v4 (CSS-first) + shadcn/ui | Yes |
| Server state | TanStack Query | Yes |
| Forms | react-hook-form + zod | Yes |
| Language (BE) | Python 3.13 | Yes |
| Framework | Django 6 + DRF | Yes |
| Auth | djangorestframework-simplejwt | Yes (rotating refresh + blacklist) |
| API docs | drf-spectacular | Yes |
| DB | PostgreSQL 16 | Yes (never SQLite) |
| Async | Celery 5 + Redis | Yes (worker + beat, same image) |
| Files | S3-compatible (django-storages + boto3) | Yes (report cards, receipts) |
| Server | Gunicorn (+ WhiteNoise) | Yes |
| Lint / test | ruff · pytest (+pytest-django) | Yes |
| Packaging | uv + pyproject (BE) · pnpm + Turborepo (FE) | Yes |

**Never used:** Node/Express backend, Supabase, Firebase, MongoDB, Next.js, SQLite.

---

## 7. Monorepo Layout

```text
school-management/
├── apps/web/                # Vite + React Router 7 SPA
├── services/api/            # Django 6 project
├── packages/
│   ├── ui/                  # shared shadcn primitives + design tokens
│   ├── api-client/          # typed client, envelope, JWT refresh
│   └── contracts/           # zod schemas / OpenAPI-derived types
├── infra/
│   ├── docker/              # Dockerfiles, entrypoints
│   └── compose/             # local dev compose (Postgres, Redis, api, web, worker, beat)
├── docs/
├── turbo.json
├── pnpm-workspace.yaml
└── README.md
```

- Python is **not** a pnpm workspace: `services/api` owns its `uv.lock`.
- `packages/*` are source-only, consumed via workspace protocol.
- Path-filtered CI: UI-only changes don't rebuild the API.

---

## 8. Tradeoffs & Decisions

| Decision | Chosen | Alternative | Why |
| --- | --- | --- | --- |
| Architecture | Modular monolith | Microservices / serverless | 500 students needs one well-built service; monolith gives transactions and simpler ops. |
| Frontend | Vite SPA | Next.js SSR | Authenticated, low-SEO internal tool; smaller, no server needed. |
| DB | PostgreSQL | SQLite / MySQL | Transactions, `UNIQUE` constraints, `SELECT ... FOR UPDATE` for payment idempotency; SQLite is banned by project rules. |
| Payments | Mark paid only on **verified webhook** | Trust client callback | Prevents "failed payment marked paid" (NFR-4); webhook is the single source of truth. |
| Files | Object storage (key/URL) | Store PDFs as BLOBs in DB | "Never store files in DB" rule; signed URLs keep storage cheap and downloads fast. |
| Async | Celery + Redis | In-request threads | PDF rendering and bulk email must not block or time out web requests. |
| Identity | JWT (simplejwt) | Server sessions | Stateless, works cleanly with a mobile-first SPA; refresh rotation limits blast radius. |
| Salary privacy | Admin-scoped serializer + role-gated endpoint | Hide in UI only | NFR-2 requires server-side enforcement, not just UI hiding. |
| Envelope | `{ success, message, data }` | Bare JSON | Project rule; one shape the client unwraps. |

---

## 9. Security

- HTTPS only; `DEBUG=False`; explicit `ALLOWED_HOSTS`/`CORS_ALLOWED_ORIGINS`.
- Short-lived access token + rotating refresh (blacklist on logout).
- **Every endpoint checks role** (admin / teacher / student / parent) in permissions and again in services/selectors.
- Student/parent read scoping enforced by the linked guardian/student relationships, not by client-provided IDs.
- Secrets (Paystack keys, DB URL, SMTP) in the server env store, never in code, images, or logs.
- Uploads validated; private PDFs served via short-lived signed URLs.
- Rate limiting on auth and payment endpoints; audit trail for admin writes.
- Migrations run once at deploy (`RUN_MIGRATIONS=False` on workers).

---

## 10. Scale & Performance Notes

- Single Django API (2–3 Gunicorn workers) and a small Postgres/Redis comfortably handle 500 students; no caching complexity beyond dashboard aggregates and hot lists.
- Under-2s dashboards (NFR-1) come from: indexed queries (see `DATA_MODEL.md`), server-side pagination, Redis-cached aggregates, and a small, code-split SPA bundle.
- Low-data phones (NFR-5) come from: lazy-loaded routes, compressed assets, paginated lists, and signed-URL downloads that bypass the API for large PDFs.

---

## 11. Deployment Shape (single school)

- **Containers:** `web` (static SPA behind proxy), `api` (Gunicorn), `worker`, `beat` (Celery, same image as api, different command).
- **Infra:** one managed Postgres 16, one Redis, one object-storage bucket.
- **Health:** `/health` returns `{"status":"ok","database":"ok"}` and 503 when the DB is down.
- Local dev via `infra/compose` (Postgres + Redis + api + web + worker + beat); production via Docker/DO Swarm per the Qudra playbook.
