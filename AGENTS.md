# PROJECT RULES - ALWAYS FOLLOW, NO EXCEPTIONS

## 1. GIT RULE - MOST IMPORTANT

- NEVER run `git commit` or `git push` unless user explicitly says "commit now" or "push now"
- NEVER auto-commit after finishing a feature
- After writing code, STOP. Leave changes unstaged.
- Show: `git status` + `git diff --stat` + summary
- Say: "Ready for your review. I have NOT committed."
- Wait for user to review in VS Code Source Control tab.

## 2. QUDRA STACK - DO NOT CHANGE

- Frontend: Vite 6+ + React Router 7 + TypeScript strict + Tailwind v4 + shadcn/ui
- Backend: Python 3.13 + Django 6 + DRF + simplejwt
- DB: PostgreSQL 16. NEVER SQLite.
- Async: Celery + Redis
- Monorepo: apps/web, services/api, packages/\*
- API: /api/v1/ + /health + OpenAPI. Envelope: { success, message, data }
- NEVER use: Node/Express backend, Supabase, Firebase, Mongo, Next.js

## 3. WORKFLOW

- Never build code until docs/ARCHITECTURE.md is approved
- Build ONE flow at a time
- Do not install new library without asking why
- Follow Qudra §5: Views = HTTP only, Serializers = validate/shape, Services = writes, Selectors = reads

## 4. SECURITY

- Never commit .env, keys, secrets
- Never mark payment paid before Paystack webhook verification
- Every endpoint must check role: admin, teacher, student, parent
- Never store files in DB, only keys/URLs

## 5. UI

- UI must match Google Stitch design in docs/stitch-design.md
- Use shadcn/ui primitives only in components/ui
- No hardcoded API URLs. All transport in src/api/client.ts
