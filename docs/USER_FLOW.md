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
by the admin through the UI.** There is no demo/seed dataset.

### First-run sequence (the "wiring")

1. Sign in as the admin.
2. **Teachers & Classes** → add teachers (private salary) — each teacher is emailed
   a profile-setup link → create classes → assign a class teacher and subject
   teachers per class.
3. **Students** → enroll students (3-step: Bio → Class & Parent → Review). A parent
   account is auto-created from the guardian's email/phone and the guardian is
   emailed a profile-setup link.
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
| `/invite/:token` | invited user | Admin-sent invitation → the invited user **sets up their profile** (first name, last name, phone) and creates a password → account activates. |
| `/forgot-password` | public | Email → 6-digit OTP (console email in dev) → set new password. |
| `/pending-account` | pending user | "Your account is awaiting admin approval." |

### How accounts are created (no seeded data)

- **Email is the source of truth.** Every account is identified by its email.
  When the admin adds a teacher/student/parent, the system creates the account in a
  **`pending`** state and emails a **profile-setup invitation** to that email — no
  temporary password is generated or shared by the admin.
- **Teachers** — the admin adds them in *Teachers & Classes* (or `/admin/invitations`).
  The teacher receives an email with a link to set up their profile + password.
  Until they complete it, they appear as **"Pending setup"**.
- **Parents / Students** — they **self-enroll** (`/signup` or `/enroll`) and the
  admin **approves or rejects** the request in `/admin/approvals`; OR the admin
  enrolls a student directly, which auto-creates the linked parent account and
  emails the guardian a profile-setup invitation.

### Profile-setup status (admin visibility)

Every user added by the admin has a profile-setup state the admin can track:

| Where | What the admin sees |
|---|---|
| `/admin/invitations` | Every invitation and its state: **Pending** (link sent, not set up) / **Profile set up** (accepted) / **Expired** / **Revoked**, plus the name of the person who completed setup. |
| `/admin/teachers` | Each teacher shows **Active**, **Pending setup**, or **Inactive** in the Status column. |
| `/admin/students` | The student row and profile sheet flag **"Guardian profile not set up"** when the guardian has not yet accepted their invitation. |

### Invitation → profile setup (end to end)

1. Admin adds a **teacher** (Teachers & Classes), **enrolls a student** (Students),
   or sends an invite (`/admin/invitations`), supplying an email.
2. The account is created in a **`pending`** state with **no password** and the
   system emails a one-time link (`{FRONTEND_URL}/invite/:token`) to that email.
3. The recipient opens the link and **completes their profile** — first name, last
   name, phone, and a password.
4. On submit, the account is **activated** (`status = active`), the role profile
   (teacher/parent/student) is linked, and the invitation is marked **accepted**.
5. The admin immediately sees the change in the Status column, the student/guardian
   flag, or `/admin/invitations`.

The invitation link **expires after 7 days** and can be revoked by the admin.

---

## 2. Admin journey (`/admin/*`)

Admin is the only role with full CRUD across the school.

### 2.1 Dashboard
Live stats (students, teachers, classes, attendance, fees collected/outstanding,
recent payments) pulled from real endpoints.

### 2.2 Students
- **Enroll student** — 3-step modal: Bio → Class & Parent link → Review & Save.
  Creates the student + links/creates the parent + optional student portal login.
  The guardian is emailed a **profile-setup invitation**; the row shows
  **"Guardian profile not set up"** until they complete it.
- **Search + class filter** on the rows.
- **Student profile** — Overview / Attendance / Results / Fees tabs.
- **Edit** class/parent, and **Deactivate** (destructive, with confirmation).

### 2.3 Teachers & Classes
- **Teachers tab** — staff directory (salary is NEVER returned here) with a
  **Status** column: **Active** / **Pending setup** / **Inactive**.
- **Add Teacher** — private **Salary (₦)** masked by default with a reveal toggle;
  assign subjects + class-teacher role. The teacher is emailed a **profile-setup
  invitation** and appears as **"Pending setup"** until they complete it.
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
- `/admin/invitations` — the canonical view of **who has set up their profile**.
  Invite teachers/parents/students by email; each row shows **Pending** /
  **Profile set up** / **Expired** / **Revoked** and (once completed) who set it
  up. Revoke any pending invitation.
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
