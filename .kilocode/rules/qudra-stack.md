## 1. QUDRA STACK - DO NOT CHANGE

- Frontend: Vite 6+ + React Router 7 + TypeScript strict + Tailwind v4 + shadcn/ui
- Backend: Python 3.13 + Django 6 + DRF + simplejwt
- DB: PostgreSQL 16. NEVER SQLite.
- Async: Celery + Redis
- Monorepo: apps/web, services/api, packages/\*
- API: /api/v1/ + /health + OpenAPI. Envelope: { success, message, data }
- NEVER use: Node/Express backend, Supabase, Firebase, Mongo, Next.js

## 2. SECURITY

- Never commit .env, keys, secrets
- Never mark payment paid before Paystack webhook verification
- Every endpoint must check role: admin, teacher, student, parent
- Never store files in DB, only keys/URLs
