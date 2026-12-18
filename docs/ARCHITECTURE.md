# Lighthouse Schools — Architecture (High-Level Design)

**Stack (Qudra — DO NOT CHANGE):**
- Frontend: `apps/web` = Vite 6+ + React Router 7 + TypeScript strict + Tailwind v4 + shadcn/ui
- Backend: `services/api` = Django 6 + DRF + PostgreSQL 16 + Celery + Redis
- API: `/api/v1/` + `/health` + OpenAPI. Envelope: `{ success, message, data }`
- DB: PostgreSQL 16 only (never SQLite)

---

## 1. High-Level Diagram (text)

```
┌─────────────────┐      HTTPS /api/v1      ┌──────────────────────┐
│   apps/web      │◄───────────────────────►│  services/api        │
│  (React Router) │                           │  (Django + DRF)      │
│  Vite + Tailwind│                           │  PostgreSQL 16     │
│  shadcn/ui      │                           │  Celery + Redis    │
└─────────────────┘                           └──────────────────────┘
        ▲                                             ▲
        │                                             │
Paystack Webhook (async)                      Paystack API (verify)
```

---

## 2. Route Map — every Stitch screen → apps/web route

All routes are role-guarded. Role checked on every route/endpoint.

| # | Stitch Screen | Role | apps/web Route | Layout |
|---|---------------|------|----------------|--------|
| 1 | Login | All (public) | `/login` | Auth (no sidebar) |
| 2 | Forgot Password | All (public) | `/forgot-password` | Auth (no sidebar) |
| 3 | Notifications & Errors (404 / Access Denied) | All | `/notifications` | Sidebar (desktop) / Bottom nav (mobile) |
| 4 | Admin Dashboard | Admin | `/admin` | Sidebar + Top bar |
| 5 | Students | Admin | `/admin/students` | Sidebar + Top bar |
| 6 | Teachers & Classes | Admin | `/admin/teachers` | Sidebar + Top bar |
| 7 | Fees & Payments | Admin | `/admin/fees` | Sidebar + Top bar |
| 8 | Results & Timetable | Admin | `/admin/results` | Sidebar + Top bar |
| 9 | Announcements | Admin | `/admin/announcements` | Sidebar + Top bar |
| 10 | Teacher Dashboard | Teacher | `/teacher` | Sidebar (desktop) / Bottom nav (mobile) |
| 11 | Attendance Entry | Teacher | `/teacher/attendance` | Sidebar / Bottom nav |
| 12 | Grades Entry | Teacher | `/teacher/grades` | Sidebar / Bottom nav |
| 13 | Teacher Timetable & Announcements | Teacher | `/teacher/schedule` | Sidebar / Bottom nav |
| 14 | Parent Dashboard | Parent | `/parent` | Sidebar (desktop) / Bottom nav (mobile) |
| 15 | Parent Fees (Paystack) | Parent | `/parent/fees` | Sidebar / Bottom nav |
| 16 | Parent Academics | Parent | `/parent/academics` | Sidebar / Bottom nav |
| 17 | Student Dashboard | Student | `/student` | Sidebar (desktop) / Bottom nav (mobile) |
| 18 | Student Academics | Student | `/student/academics` | Sidebar / Bottom nav |

**Layout rule:** Desktop (≥1024px) = fixed left Navy sidebar (240px) + sticky top bar (64px) + centered `max-w-[1200px]` content. Mobile (<1024px) = top app bar + fixed bottom navigation (64px, ≥44px touch targets). Tables collapse into stacked single-column cards.

---

## 3. Layered Responsibility (Qudra §5)

| Layer | Technology | Responsibility |
|-------|-----------|----------------|
| Views | Django views / DRF viewsets | HTTP only — request/response, status codes, role checks |
| Serializers | DRF Serializers | Validate input, shape output (envelope `{success, message, data}`) |
| Services | Python service layer | Writes / business logic (grades calc, publish/lock, payment verification) |
| Selectors | Python read functions | Reads only — query building, filtering, pagination |

**Transport:** No hardcoded API URLs. All transport in `src/api/client.ts`.

---

## 4. Async / Background (Celery + Redis)

- Paystack webhook verification → Celery task marks invoice paid only after webhook confirms.
- Generate PDF Report Cards / Receipts → Celery task.
- Invoice batch generation → Celery task with confirmation toast.

---

## 5. Security Boundaries

- Every endpoint checks role: admin, teacher, student, parent.
- Teacher salary never returned in teacher list API; teacher sees only own salary.
- `payments.reference` UNIQUE; payment marked paid only after Paystack webhook verification.
- Grades: draft → submitted → published → locked; locked = teacher cannot edit.
- Attendance statuses ONLY: Present | Absent | Late | Excused.
- Never commit `.env`, keys, secrets. Never store files in DB (keys/URLs only).
