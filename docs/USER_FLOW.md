# Lighthouse Schools — User Flow Guide

A complete walkthrough of how the application is meant to be used, role by role,
from a **fresh install** (no seeded demo data). This mirrors the live behavior of
the fixed code in this repository.

---

## 0. How a fresh system boots

On first boot the backend runs `python manage.py bootstrap`, which creates only the
**master records** a school needs to operate:

| Record | Default |
|---|---|
| School | `Lighthouse Schools` (Lagos, Nigeria) |
| Admin (superuser) | `admin@lighthouse.ng` / `Admin@12345` |
| Curriculum subjects | Mathematics, English, Basic Science, Physics, Chemistry, Biology, Economics, Geography, History, Civic Education, Computer Studies, Business Studies |

> Override via env: `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD`,
> `BOOTSTRAP_ADMIN_NAME`, `BOOTSTRAP_SCHOOL_NAME`, `BOOTSTRAP_SCHOOL_LOCATION`.

**Everything else — teachers, students, parents, classes, fees, results — is created
by the admin through the UI.** The old demo seed (`seed_demo`) is opt-in only
(`SEED_DEMO_DATA=true`), OFF by default.

### First-run sequence (the "wiring")

1. Sign in as the admin.
2. **Teachers & Classes** → add teachers (private salary) → create classes → assign
   a class teacher and subject teachers per class.
3. **Students** → enroll students (3-step: Bio → Class & Parent → Review). A parent
   account is auto-created from the guardian's email/phone.
4. **Fees & Payments** → create fee items, then **Generate Term Invoices** for a class.
5. **Results & Timetable** → build the weekly timetable (conflict warnings), then
   **Publish & Lock Results** after teachers submit scores.
6. **Announcements** → publish to Whole School / Parents Only / Specific Class.

---

## 1. Authentication & onboarding

| Path | Who | What happens |
|---|---|---|
| `/login` | everyone | Email + password. On success you are routed by role: Admin → `/admin/dashboard`, Teacher → `/teacher/dashboard`, Parent → `/parent/dashboard`, Student → `/student/dashboard`. |
| `/signup` | public | Parent/Student self-registration → account is **Pending approval**. |
| `/enroll` | public | Pick a school + role + email → enrollment **request** goes to the admin for approval. |
| `/invite/:token` | invited user | Admin-sent invitation → set password → account activates. |
| `/forgot-password` | public | Email → 6-digit OTP (console email in dev) → set new password. |
| `/pending-account` | pending user | "Your account is awaiting admin approval." |

### How accounts are created (no seeded data)

- **Teachers** — the admin **invites** them (`/admin/invitations`) or adds them
  directly in *Teachers & Classes*. They set their password via the invite link.
- **Parents / Students** — they **self-enroll** (`/signup` or `/enroll`) and the
  admin **approves or rejects** the request in `/admin/approvals`; OR the admin
  enrolls a student directly (which auto-creates the linked parent account).

---

## 2. Admin journey (`/admin/*`)

Admin is the only role with full CRUD across the school.

### 2.1 Dashboard
Live stats (students, teachers, classes, attendance, fees collected/outstanding,
recent payments) pulled from real endpoints.

### 2.2 Students
- **Enroll student** — 3-step modal: Bio → Class & Parent link → Review & Save.
  Creates the student + links/creates the parent + optional student portal login.
- **Search + class filter** on the rows.
- **Student profile** — Overview / Attendance / Results / Fees tabs.
- **Edit** class/parent, and **Deactivate** (destructive, with confirmation).

### 2.3 Teachers & Classes
- **Teachers tab** — staff directory (salary is NEVER returned here).
- **Add Teacher** — private **Salary (₦)** masked by default with a reveal toggle;
  assign subjects + class-teacher role.
- **Classes & Subjects tab** — create a class, assign its class teacher, and
  assign subject teachers per class (the class–subject–teacher matrix).

### 2.4 Fees & Payments
- **Fee Items** — create tuition/levy items (amount, term, session, class).
- **Invoices** — **Generate Term Invoices** (batch) for a class + term; send
  payment reminders.
- **Payments & Receipts** — see every payment (verified by Paystack webhook),
  view/download a receipt on paid rows.

### 2.5 Results & Timetable
- **Results Review** — see per-class submission status; **Approve/Publish & Lock**
  a class's scores. Locked results cannot be edited by teachers.
- **Timetable Builder** — interactive period grid with **Amber conflict warning**
  when a teacher is double-booked (same day + period); Save Timetable.

### 2.6 Announcements
Audience selector (Whole School / Parents Only / Specific Class) with a live
recipient-count chip; publish → prepends to Sent History + success toast.

### 2.7 Invitations, Approvals & Schools
- `/admin/invitations` — invite teachers/parents/students by email; revoke pending.
- `/admin/approvals` — approve / reject / delete self-enrollment requests.
- `/admin/schools` — create / deactivate schools (multi-school).

---

## 3. Teacher journey (`/teacher/*`)

- **Dashboard** — quick actions + **own salary only** (eye toggle). Never sees
  other teachers' salaries.
- **Attendance** — pick class + date → roster loads (even for a fresh day);
  one-tap **Present / Absent / Late / Excused** chips, Mark all Present, Submit.
- **Grades Entry** — pick class + subject + term → the class roster loads even
  when no scores exist yet; CA1(20) + CA2(20) + Exam(60) auto-compute
  **Total(100) → Grade(A–F) → Position**. Save Draft, then **Submit for Approval**.
  Once the admin locks results, inputs become read-only.
- **Schedule** — weekly timetable + **Class Announcements** to that class's parents.

---

## 4. Parent journey (`/parent/*`)

- **Dashboard** — child switcher; next payment due, latest results, attendance,
  announcements.
- **Fees** — see the invoice + breakdown → **Pay via Paystack** → transaction
  reference + **Download PDF Receipt**. A payment is **only marked paid after
  Paystack webhook verification** (`payments.reference` is unique).
- **Academics** — Results & Report Card / Attendance History / Announcements;
  download PDF report card.

---

## 5. Student journey (`/student/*`)

- **Dashboard** — today's timetable, latest results summary, attendance rate,
  recent announcements.
- **Academics** — Timetable / My Results / My Attendance / My Profile; download
  report card (read-only).

---

## 6. Grades workflow (enforced in the backend)

```
draft → submitted → published → locked
```

- Teacher saves **draft** → **submit** for approval.
- Admin **publishes & locks** (locks term scores, enables report cards).
- Once **locked**, teachers cannot edit.

Grade math (backend, never client-trusted):
`CA1(20) + CA2(20) + Exam(60) = Total(100) → Grade (A–F) → Position`.

---

## 7. Fees & Paystack flow (end to end)

1. Admin creates fee item(s) → generates invoices for a class + term.
2. Parent sees the invoice (amount due, due date, breakdown).
3. Parent initiates payment → a **pending** `Payment` row is created with a unique
   reference and a Paystack `authorization_url`.
4. On `charge.success`, Paystack calls `/api/v1/payments/webhook/` — the signature
   is verified **before** the payment is marked paid and the invoice updated.
5. A receipt PDF is generated (stored as a URL, not in the DB) and the parent is
   notified.

> Local/dev note: with placeholder Paystack keys the checkout is a **simulation** —
> the payment is initialized with a unique reference and shown as "initiated". A
> real secret key turns on live Paystack checkout + webhook verification.

---

## 8. Security guarantees

- Every endpoint checks role: admin, teacher, student, parent.
- Teacher **salary** is never in the teacher list; only the teacher themself sees it.
- `payments.reference` is UNIQUE; payment is never paid before webhook verification.
- Attendance statuses are ONLY Present | Absent | Late | Excused.
- Grades lifecycle + backend math prevent client tampering.
- No `.env`, keys, or secrets are committed; files are stored by key/URL only.

---

## 9. How to run & test it

### Local (Docker, recommended)

```bash
docker compose up --build
# web      → http://localhost:5173
# api      → http://localhost:8000/api/v1
# /health  → http://localhost:8000/health
```

First boot auto-runs migrations + `bootstrap`. Then:

1. Sign in as **admin@lighthouse.ng / Admin@12345**.
2. Run through §0 first-run sequence.

### Optional demo data

```bash
docker compose exec api python manage.py seed_demo
# admin@lighthouse.ng, teacher@lighthouse.ng, parent@lighthouse.ng, student@lighthouse.ng — password123
```

### Frontend checks

```bash
pnpm install
pnpm typecheck
pnpm build
```

### Backend checks

```bash
cd services/api
python manage.py check
python manage.py migrate
```
