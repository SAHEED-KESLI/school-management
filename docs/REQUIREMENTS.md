# Lighthouse Schools — Requirements

**Product:** School Management System (single school, Lagos, Nigeria)
**Source of truth:** `design/stitch-reference/` — 18 reference screens + `full_ux_journey_prototype_spec.md` + `lighthouse_schools_design_system.md`.
**Scale:** ~500 students (504 in reference data) · ~30 teachers · ~5 admins · ~500 parents.
**Roles:** Admin, Teacher, Parent, Student (plus Shared views).

---

## 1. Functional Requirements (FR)

### FR-1 — Authentication & Role-Based Access Control
- FR-1.1 Users sign in with **email + password** and receive a JWT access token + rotating refresh token.
- FR-1.2 Four roles: `admin`, `teacher`, `parent`, `student`. Sign-in performs **role-based redirect**: Admin → Admin Dashboard, Teacher → Teacher Dashboard, Parent → Parent Dashboard, Student → Student Dashboard.
- FR-1.3 Forgot/reset password is a multi-step flow: Request email → enter **6-digit OTP** + new password → success → "Return to Sign In".
- FR-1.4 Password input has a **toggle visibility** (eye) control; inline validation on blur with `focus-visible` ring.
- FR-1.5 A parent may link multiple children (child switcher); a teacher sees only their own salary (see FR-3.3).

### FR-2 — Student Management (Admin)
- FR-2.1 Search by name or admission number + **filter by class** (live, `120ms`).
- FR-2.2 Enroll Student is a **3-step flow**: Step 1 Bio & Class (surname, first/middle name, class, gender) → Step 2 Guardian & Medical (guardian name, phone, medical notes) → Step 3 Fee Plan & confirmation.
- FR-2.3 Admission number is system-generated and unique (e.g. `LHS/2025/0218`).
- FR-2.4 Student Profile shows **4 tabs**: Overview, Attendance, Results, Fees — with attendance %, average/position, and fee balance.
- FR-2.5 Deactivate Student is a destructive action with confirmation; keeps historical grades/receipts archived.
- FR-2.6 Directory count (e.g. "504") is displayed and updates after enrollment.

### FR-3 — Teacher & Class Management (Admin)
- FR-3.1 Teachers view + "Classes & Subjects" assignment matrix; "Add Teacher" with Full Name, School Email, Primary Subject, and a **private Monthly Gross Salary (₦)** field.
- FR-3.2 Class view shows class teacher, student count, and subject–teacher mapping (e.g. "Mathematics (N. Okafor) • English (F. Adewale)").
- FR-3.3 **Salary privacy**: salary is stored as a private field; only Admin and the teacher themself can view it (teacher's own is masked with a reveal toggle `₦••••••`). Never shown to other teachers, students, or parents.

### FR-4 — Daily Attendance (Teacher)
- FR-4.1 Teacher selects **Class + Date**, loads the roster.
- FR-4.2 Four one-tap status chips per student, ≥44px: **Present | Absent | Late | Excused** (Emerald/Red/Amber/Slate feedback, `120ms`).
- FR-4.3 Live summary counts (Present/Absent/Late) + **"Mark all Present"** quick action.
- FR-4.4 Submit Attendance (single primary action) → confirmation toast, synced to school register.
- FR-4.5 One attendance record per student per date (UNIQUE student+date).

### FR-5 — Results & Grades (Teacher + Admin)
- FR-5.1 Teacher selects Class / Subject / Term, loads the score grid.
- FR-5.2 Score entry uses **CA1 (max 20) + CA2 (max 20) + Exam (max 60)** → auto-computed **Total (100)**, **Grade (A–F)**, and **Position** live.
- FR-5.3 Grade thresholds (from reference): ≥80 A, ≥70 B, ≥60 C, ≥50 D, <50 F.
- FR-5.4 Grade **state** lifecycle: `draft` → `submitted` (Submit for Approval) → `published` (admin approves) → `locked` (Publish & Lock).
- FR-5.5 Only the assigned subject teacher or admin can enter/edit scores; students and parents are read-only.

### FR-6 — Publish & Lock Workflow (Admin)
- FR-6.1 Results Review lists each class with submission status (e.g. "8/9 subjects submitted • Awaiting Chemistry", "Pending Review", "Published").
- FR-6.2 **Publish & Lock Term** (primary action) locks scores for all parents; unlock re-opens teacher edits.
- FR-6.3 After lock, **Generate PDF Report Cards** becomes available per class (e.g. "Generate 38 PDFs").

### FR-7 — Report Cards (PDF)
- FR-7.1 Report card PDF generated per student per term; downloadable by parent and student ("Download PDF Report Card").
- FR-7.2 PDF stored in object storage (key/URL), never in the DB; downloaded via short-lived signed URL.

### FR-8 — Fees, Invoices & Payments (Admin + Parent, Paystack)
- FR-8.1 Admin tabs: **Payments & Receipts** and **Fee Items & Invoices**.
- FR-8.2 **Generate Term Invoices** batch-creates invoices for a class/term (e.g. "504 Term 1 students").
- FR-8.3 Fee schedule per level: Primary 1–6 ₦110,000 · JSS 1–3 ₦125,000 · SS 1–3 ₦145,000.
- FR-8.4 Parent views an invoice with itemized breakdown (Tuition, Science Lab & ICT Levy, Exam & Stationery) + total due + due date.
- FR-8.5 Parent pays via **Paystack** (Card / Bank Transfer / USSD). Payment is marked **paid only after Paystack webhook verification** (see NFR-4).
- FR-8.6 Payment **receipt (PDF)** with reference (e.g. `PSK-LHS-994821`), amount, channel, date; downloadable.
- FR-8.7 Payment history list with status chips: Paid / Partial / Overdue.

### FR-9 — Timetable Management (Admin + Teacher/Student read)
- FR-9.1 **Timetable Builder** shows the weekly period grid per class (day, time, subject, teacher).
- FR-9.2 **Conflict detection**: amber warning banner when a teacher is double-booked (e.g. "Mrs. Ngozi Okafor is assigned to both JSS 2A and JSS 2B on Monday Period 2"), with Resolve action.
- FR-9.3 Teachers view their own weekly timetable (read-only); students view their class timetable (read-only).

### FR-10 — Announcements (Admin + Teacher, Parent view)
- FR-10.1 Admin **Compose Announcement** with Target Audience selector (Whole School / All Parents / Specific Class) that updates a recipient-count chip.
- FR-10.2 **Publish Announcement** prepends to Sent History and queues SMS/Push delivery; history shows audience badge + delivery count ("492 delivered").
- FR-10.3 Teachers can "Message [class] Parents" (e.g. "Send to 38 Parents") for their own class.

### FR-11 — Role-Specific Dashboards
- FR-11.1 **Admin**: KPI tiles (Active Students 504, Today's Attendance 94.8%, Fees Collected ₦52.4M, Outstanding ₦9.6M), fee-collection bar chart, recent activity, recent payments table.
- FR-11.2 **Teacher**: greeting + role, quick actions (Mark Attendance / Enter Scores), Today's Classes, private own salary card.
- FR-11.3 **Parent**: child overview, Next Payment Due CTA ("Pay ₦125,000 via Paystack"), Latest Results + Attendance summary cards, announcements preview.
- FR-11.4 **Student**: attendance rate, term average, Today's Timetable, "View My Report Card" action.

### FR-12 — Notifications & Shared States
- FR-12.1 Global Notifications with unread badge ("2 unread"), per-item unread dots, "Mark all read".
- FR-12.2 Full-page **404** and **Access Denied** (unauthorized role) screens with "Return to Portal" / "Go to My Dashboard".

### FR-13 — UI States (all data views)
- FR-13.1 Loading = shimmer **skeleton** loaders mirroring layout; empty state with a single next action; error banner with Retry; offline "Reconnecting…" indicator with cached data; success toast.

---

## 2. Non-Functional Requirements (NFR)

| ID | Category | Requirement |
| --- | --- | --- |
| NFR-1 | Performance | Dashboard (and primary lists) render server data in **under 2 seconds** (p95) on a 4G connection. |
| NFR-2 | Privacy | **Teachers cannot view other teachers' salaries.** Salary is a private field, admin/self-only, masked by default. |
| NFR-3 | Integrity | **Students (and parents) cannot modify grades.** Grade writes require the assigned subject teacher or admin; publish & lock finalizes results. |
| NFR-4 | Payment correctness | **A failed fee payment must never be marked paid.** Payment state changes only on a signature-verified Paystack webhook; `reference` is UNIQUE (idempotent). |
| NFR-5 | Low-end compatibility | Works on cheap Android phones (≤2 GB RAM, 360–390px viewport) with low data usage; ≥44px touch targets; data tables collapse to stacked cards. |
| NFR-6 | Security | HTTPS; JWT rotation; role check on every endpoint; secrets out of code; private PDFs via signed URLs. |
| NFR-7 | Consistency | Multi-step writes (enrollment, invoice+payment, promotion) in DB transactions; idempotent webhook. |
| NFR-8 | Availability | 99.5% during term; `/health` proves DB (503 when down). |
| NFR-9 | Maintainability | Modular monolith; one API contract (`/api/v1/`); typed frontend. |
| NFR-10 | Accessibility | WCAG 2.1 AA: contrast ≥4.5:1, keyboard focus, labelled inputs, never color-only. |
| NFR-11 | Backup | Nightly backups; retain attendance/grades/payments ≥3 academic years. |

### Animation / motion tokens (from design system)
- **State change** `120ms ease-out` — button hover/press (`active:scale-[0.99]`), focus ring, chip toggle, tab selection.
- **Surface enter** `200ms cubic-bezier(0.2, 0, 0, 1)` — bottom sheets, modals/dialogs, toasts, multi-step transitions.
- **Surface exit** `150ms cubic-bezier(0.3, 0, 1, 1)` — dismissing modals/toasts/alert banners.
- Respect `prefers-reduced-motion: reduce`; no layout-thrashing animations.

---

## 3. Screen Inventory (from Stitch reference)

**Auth & Shared (5):** Login · Forgot/Reset Password · Notifications · 404 Error · Access Denied.
**Admin (6):** Admin Dashboard · Students (Directory + 3-step Enroll + Profile) · Teachers & Classes · Fees & Paystack · Results & Timetable · Announcements.
**Teacher (4):** Teacher Dashboard (+ own salary) · Attendance Entry · Grades Entry · Schedule & Class Announcements.
**Parent (3):** Parent Dashboard · School Fees (Paystack + receipt) · Academics (Results/Report Card/Attendance).
**Student (2):** Student Dashboard · My Academics (Timetable/Results/Profile).

> The reference contains **18 screen files**; the shared file `shared_notifications_404_access_denied` bundles 3 distinct screens (Notifications, 404, Access Denied). All are enumerated above so none are skipped.

---

## 4. User Stories

### Admin
- As an admin, I want to enroll a student in a 3-step flow so records are complete and consistent.
- As an admin, I want to search and filter students by class so I can find anyone quickly.
- As an admin, I want to add teachers with a private salary field so payroll stays confidential.
- As an admin, I want to generate term invoices in bulk so billing is consistent.
- As an admin, I want to publish & lock results and generate PDF report cards so grades are final and shareable.
- As an admin, I want the timetable builder to flag double-booked teachers so schedules never clash.
- As an admin, I want to publish announcements to a chosen audience so parents are informed.

### Teacher
- As a teacher, I want one-tap attendance chips (Present/Absent/Late/Excused) so marking is fast on a phone.
- As a teacher, I want to enter CA1/CA2/Exam with live total/grade/position so scoring is transparent.
- As a teacher, I want to save a draft and submit scores for approval so I can review before publishing.
- As a teacher, I want to see my own salary (masked, with a reveal toggle) and never another teacher's salary.

### Parent
- As a parent, I want to pay school fees via Paystack and download a receipt so payment is provable.
- As a parent, I want to see my child's results, report card, and attendance so I can monitor progress.
- As a parent, I want to switch between my children and read school announcements.

### Student
- As a student, I want to see my timetable, results, and attendance (read-only).
- As a student, I want to download my own report card.
