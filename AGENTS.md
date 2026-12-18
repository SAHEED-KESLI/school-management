# PROJECT RULES - ALWAYS FOLLOW

## 1. GIT RULE - MOST IMPORTANT

- NEVER run `git commit` or `git push` unless user says "commit now" or "push now"
- After writing code, STOP. Leave changes unstaged.
- Show: `git status` + `git diff --stat` + summary
- Say: "Ready for your review. I have NOT committed."

## 2. DESIGN - SOURCE OF TRUTH

- Design is in `design/stitch-reference/` - Real Stitch HTML download from Google Stitch, Lighthouse Schools, 19 screens.
- DO NOT use that HTML as app code. DO NOT copy it into apps/web.
- REBUILD it in apps/web with Vite + React + Tailwind v4 + shadcn/ui to LOOK like it.
- Colors: Navy #0F2A4A, Emerald #10B981, Amber #F59E0B, BG #F8FAFC, Font Inter
- Mobile-first. Desktop = Sidebar, Mobile = Bottom Nav. Touch >=44px.
- Animations: 120ms state, 200ms surface enter, 150ms exit.

## 3. QUDRA STACK - DO NOT CHANGE

- Frontend: apps/web = Vite 6+ + React Router 7 + TypeScript strict + Tailwind v4 + shadcn/ui
- Backend: services/api = Django 6 + DRF + PostgreSQL 16 + Celery + Redis
- API: /api/v1/ + /health + OpenAPI. Envelope: { success, message, data }
- NEVER use: Node/Express backend, Supabase, Firebase, Mongo, Next.js, SQLite

## 4. SECURITY - FROM DESIGN

- Teacher sees ONLY own salary, never other teacher salary. Never return salary in teacher list API.
- Grades workflow: draft -> submitted -> published -> locked. Once locked, teacher cannot edit.
- Attendance statuses ONLY: Present | Absent | Late | Excused
- Grades: CA1(20) + CA2(20) + Exam(60) = Total(100) -> Grade A-F -> Position. Calculate in backend.
- Never mark payment paid before Paystack webhook verification. payments.reference must be UNIQUE.
- Every endpoint must check role: admin, teacher, student, parent
- Never commit .env, keys, secrets

## 5. WORKFLOW

- Never build code until docs/ARCHITECTURE.md is approved
- Build ONE flow at a time
- Follow Qudra §5: Views = HTTP only, Serializers = validate/shape, Services = writes, Selectors = reads
- No hardcoded API URLs. All transport in src/api/client.ts
