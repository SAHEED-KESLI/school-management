# Lighthouse Schools — Architecture (High-Level Design)

**Status:** Draft for approval (no code is built before approval)
**Scale:** Single school · ~500 students · ~30 teachers · ~5 admins · ~500 parents
**Style:** Modular monolith. One Django service, one PostgreSQL, one Redis.

---

## 1. Design Goals

1. **Right-sized** for a single school — no microservices, no Kubernetes.
2. **Correctness first** for money (Paystack webhook) and grades (publish & lock).
3. **Cheap phones, low data** — small bundle, lazy routes, server-side pagination, stacked cards on mobile.
4. **One contract** — backend publishes OpenAPI; one typed frontend client.

---

## 2. Components (Qudra stack)

| # | Component | Technology | Responsibility |
| --- | --- | --- | --- |
| 1 | `apps/web` (frontend) | Vite 6+ · React Router 7 · TypeScript strict · Tailwind v4 · shadcn/ui | Role-scoped SPA; all screens; single API client; TanStack Query + react-hook-form/zod. |
| 2 | Reverse proxy | Nginx / platform proxy | Serve SPA; proxy `/api/*` + `/media/*` same-origin (no CORS in critical path). |
| 3 | `services/api` (backend) | Python 3.13 · Django 6 · DRF · simplejwt · drf-spectacular | HTTP-only views → serializers (validate) → services (writes/transactions) → selectors (reads). |
| 4 | Primary DB | PostgreSQL 16 (`psycopg` 3) | Single source of truth: users, students, parents, teachers, classes, subjects, attendance, grades, fees/invoices/payments, timetable, announcements. |
| 5 | Cache / broker | Redis | Dashboard aggregates + hot lists cache; Celery broker. |
| 6 | Async tasks | Celery 5 (worker + beat) | Report-card & receipt PDF generation, SMS/email dispatch, invoice generation, reminders. |
| 7 | Object storage | S3-compatible (`django-storages` + `boto3`) | Report-card and receipt PDFs — DB stores only keys/URLs. |
| 8 | External — Paystack | Paystack API + webhook | Payment initiation; **webhook is the only authority for marking a payment paid**. |

---

## 3. Backend modular monolith

```text
services/api/
├── config/            # settings, urls, celery, wsgi
├── users/             # User (role), Parent, auth
├── students/
├── teachers/          # Teacher (private salary)
├── classes/           # SchoolClass, Subject, ClassSubject, Enrollment
├── attendance/
├── grades/            # Grade (state: draft→submitted→published→locked), ReportCard
├── payments/          # FeeItem, Invoice, Payment, Paystack client, webhook
├── timetable/
├── announcements/
├── notifications/
└── common/            # envelope, pagination, renderers, permissions, storage
```

Layering: **Views** (HTTP only) → **Serializers** (validate/shape; never expose salary to non-admin) → **Services** (writes, transactions) → **Selectors** (reads, role-scoped).

---

## 4. API conventions

- Base `/api/v1/`; ops `/health`, `/api/schema/`, `/api/docs/`.
- Envelope `{ "success": true, "message": "...", "data": {...} }`.
- Pagination `?page=` → `{ total_count, next, previous, results }`.
- Auth `Authorization: Bearer <access>`; `POST /auth/refresh` rotates.
- Role check on every endpoint; student/parent scoped to own/linked-child records server-side.

---

## 5. Screen → Route Mapping (apps/web)

> Every Stitch screen maps to a React Router 7 route. Shells: `AdminShell` (sidebar + top bar), `TeacherShell`, `ParentShell`, `StudentShell` (top bar + bottom nav on mobile).

| # | Stitch screen (reference) | Route in `apps/web` |
| --- | --- | --- |
| 1 | Login (`auth-login/Login.html`) | `/login` |
| 2 | Forgot / Reset Password (`auth-forgot-password/ForgotPassword.html`) | `/forgot-password` · `/reset-password` |
| 3 | Notifications (`shared-states/NotificationsAndErrors.html`) | `/notifications` |
| 4 | 404 Error (`shared-states/…`) | `*` (catch-all) |
| 5 | Access Denied (`shared-states/…`) | `/access-denied` |
| 6 | Admin Dashboard (`admin-dashboard/AdminDashboard.html`) | `/admin/dashboard` |
| 7 | Students — Directory (`admin-students/Students.html`) | `/admin/students` |
| 8 | Students — Multi-step Enroll | `/admin/students/new` |
| 9 | Students — Profile | `/admin/students/:id` |
| 10 | Teachers & Classes (`admin-teachers-classes/TeachersAndClasses.html`) | `/admin/teachers-classes` |
| 11 | Fees & Paystack (`admin-fees-payments/FeesAndPayments.html`) | `/admin/fees` |
| 12 | Results & Timetable (`admin-results-timetable/ResultsAndTimetable.html`) | `/admin/results-timetable` |
| 13 | Announcements (`admin-announcements/Announcements.html`) | `/admin/announcements` |
| 14 | Teacher Dashboard (`teacher-dashboard/TeacherDashboard.html`) | `/teacher/dashboard` |
| 15 | Attendance Entry (`teacher-attendance/AttendanceEntry.html`) | `/teacher/attendance` |
| 16 | Grades Entry (`teacher-grades/GradesEntry.html`) | `/teacher/grades` |
| 17 | Teacher Schedule & Announcements (`teacher-schedule/TeacherSchedule.html`) | `/teacher/schedule` |
| 18 | Parent Dashboard (`parent-dashboard/ParentDashboard.html`) | `/parent/dashboard` |
| 19 | Parent School Fees (`parent-fees/ParentFees.html`) | `/parent/fees` |
| 20 | Parent Academics (`parent-academics/ParentAcademics.html`) | `/parent/academics` |
| 21 | Student Dashboard (`student-dashboard/StudentDashboard.html`) | `/student/dashboard` |
| 22 | Student Academics (`student-academics/StudentAcademics.html`) | `/student/academics` |

---

## 6. Component interactions

```
Browser (React SPA)
   │  HTTPS /api/v1 (same-origin via proxy)
   ▼
Django + DRF ── auth (simplejwt) + role check
   │  ├── SELECT (selectors) → PostgreSQL 16
   │  ├── cache → Redis
   │  ├── enqueue → Redis broker → Celery worker
   │  │        └── PDF render → S3 (key/URL stored in DB)
   │  │        └── email/SMS dispatch
   │  └── payments: initialize → Paystack; webhook (verified) → mark paid
   ▼
External: Paystack · S3 · Email/SMS
```

---

## 7. Data flows (traced from Stitch)

### 7.1 Attendance (Teacher)
1. `GET /attendance?class=&date=` → selector reads roster (cached).
2. Teacher toggles Present/Absent/Late/Excused chips → `POST /attendance` (service enforces teacher-owns-class, UNIQUE student+date).
3. Transactional write; invalidate cache; success toast.

### 7.2 Fees payment (Paystack)
1. Parent `POST /payments/initialize` → Payment in `pending`, Paystack returns authorization URL.
2. Parent completes payment on Paystack.
3. **Paystack calls `POST /payments/webhook`** → verify signature + server-side status → idempotent (UNIQUE `reference`) mark `success` → update invoice → enqueue receipt PDF.
4. Failed webhook leaves `failed`/`pending` — never `paid`. Client callback is informational only.

### 7.3 Results publish & report cards
1. Teacher `POST /grades` (CA1+CA2+Exam) → state `submitted`.
2. Admin `POST /results/publish` → state `published` → `Publish & Lock` → `locked`.
3. Admin `POST /report-cards/generate` → Celery renders PDFs → upload to S3 → write key back.
4. Parent/student `GET /report-cards/:id/download` → short-lived signed URL → direct PDF download.

---

## 8. Tradeoffs

| Decision | Chosen | Alternative | Why |
| --- | --- | --- | --- |
| Architecture | Modular monolith | Microservices | Single school; transactions + simple ops. |
| Frontend | Vite SPA | Next SSR | Authenticated tool, no SEO; smaller & no server. |
| DB | PostgreSQL 16 | SQLite/MySQL | Transactions, UNIQUE constraints, `SELECT … FOR UPDATE`; SQLite banned. |
| Payments | Mark paid only on verified webhook | Trust client callback | Prevents "failed marked paid"; webhook is single source of truth. |
| Files | Object storage (key/URL) | BLOBs in DB | "Never store files in DB"; signed URLs. |
| Async | Celery + Redis | In-request threads | PDF/SMS must not block web requests. |
| Salary privacy | Private field + admin/self serializer | UI-only hiding | NFR-2 requires server-side enforcement. |
| Grade state | `draft→submitted→published→locked` | Single boolean | Matches Stitch: Draft / Submit / Publish / Lock. |

---

## 9. Security

- HTTPS; `DEBUG=False`; explicit `ALLOWED_HOSTS`/CORS; JWT rotation + blacklist.
- Every endpoint checks role (admin/teacher/student/parent) in permissions and services.
- Salary never serialized except for admin or the owner; student/parent scoping by linked records, never client IDs.
- Secrets (Paystack keys, DB URL, SMTP) in server env; never in code/images/logs.
- Migrations run once at deploy; workers `RUN_MIGRATIONS=False`.

---

## 10. Deployment shape

- Containers: `web` (static SPA), `api` (Gunicorn), `worker` + `beat` (Celery, same image).
- One managed Postgres 16 + one Redis + one object-storage bucket.
- `/health` → `{"status":"ok","database":"ok"}` (503 when DB down).
- Local dev via `infra/compose`.
