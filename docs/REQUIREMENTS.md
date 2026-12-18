# School Management System — Requirements

**Product:** School Management System (SMS)
**Target:** A single school in Lagos, Nigeria
**Scale:** ~500 students · ~30 teachers · ~5 admins · ~500 parent/guardian accounts
**Audience:** Admin, Teacher, Student, Parent
**Constraint:** This is a small, single-tenant system. It must be cheap to run and easy to use on low-end Android phones with limited data. No microservices, no horizontal scale-out.

---

## 1. Functional Requirements (FR)

> Each requirement is numbered and ordered by dependency. A requirement is complete only when every sub-item under it is satisfied.

### FR-1 — Authentication & Role-Based Access Control
- FR-1.1 Users sign in with **email + password** and receive a short-lived JWT access token plus a rotating refresh token (simplejwt).
- FR-1.2 The system supports exactly **four roles**: `admin`, `teacher`, `student`, `parent`.
- FR-1.3 Every API endpoint must verify the caller's role **on the server**; the UI hides nothing that the API does not also block.
- FR-1.4 A user may hold only one role. A student is linked to one or more parent accounts; a parent may link to one or more students.
- FR-1.5 Password reset by email; refresh-token rotation; logout revokes the refresh token (blacklist).
- FR-1.6 On sign-in the system returns the user's role, linked student(s) (for parents) and profile summary so the SPA can route to the correct dashboard.

### FR-2 — Student Management
- FR-2.1 Admins create, update, deactivate, and reactivate student records (name, admission number, date of birth, gender, guardian, current class).
- FR-2.2 Admission numbers are system-generated, unique, and immutable after assignment.
- FR-2.3 A student belongs to exactly **one class at a time**; past placements are retained as enrollment history.
- FR-2.4 A student's guardian (parent account) is linked at creation and can be changed by an admin.
- FR-2.5 Admins search/filter students by name, admission number, or class; list results are paginated.

### FR-3 — Teacher Management
- FR-3.1 Admins create, update, and deactivate teacher records (name, staff number, subjects taught, class assignment).
- FR-3.2 Staff numbers are unique. Salary is stored on the teacher record but is **admin-only** (see NFR-2).
- FR-3.3 A teacher is assigned to subjects and classes (subject-teacher-class mapping) for a given academic year.

### FR-4 — Class Management
- FR-4.1 Admins create classes (e.g. `JSS 1A`, `JSS 1B`, `SS 2A`) with a level and a class teacher (form master).
- FR-4.2 Admins assign subjects to a class and designate the subject teacher for each.
- FR-4.3 Admins promote/move students between classes at the end of a term/academic year.

### FR-5 — Daily Attendance
- FR-5.1 A teacher marks **daily attendance** for their class: `present`, `absent`, `late`, `excused` (one record per student per day).
- FR-5.2 Attendance is captured per class on a date; the system prevents duplicate entries for the same student on the same date.
- FR-5.3 Teachers can edit a record made on the same day; later edits require admin approval (audit).
- FR-5.4 Admins view attendance summaries and absentee reports per class/term.
- FR-5.5 Parents view their child's attendance record (read-only).

### FR-6 — Results & Grades
- FR-6.1 A teacher enters scores for students in their subject: continuous assessment (CA) and exam, per term.
- FR-6.2 The system computes the total, percentage, grade letter, and class position from entered scores.
- FR-6.3 Only the **assigned subject teacher** or an **admin** can create/edit scores; students and parents are read-only (see NFR-3).
- FR-6.4 Results can be drafted, then **published** by an admin; published results are locked from further edits unless reopened by an admin.
- FR-6.5 Students view their own results; parents view their child's results.

### FR-7 — Report Card Generation (PDF)
- FR-7.1 The system generates a **report card PDF** per student per term (asynchronous job).
- FR-7.2 The PDF is stored in object storage (key/URL only — never in the database); download uses a short-lived signed URL.
- FR-7.3 Students and parents download only their own report cards; admins download any.

### FR-8 — Fee & Payment Management (Paystack)
- FR-8.1 Admins define fee items (tuition, uniform, PTA levy, etc.) per class and term with amounts and optional due dates.
- FR-8.2 The system generates an **invoice** per student per term, itemizing fee items.
- FR-8.3 Parents pay online via **Paystack**; the system initializes the transaction and returns a payment link.
- FR-8.4 A payment is marked **paid only after the Paystack webhook is verified** (signature + server-side status check). Never from the client callback alone (see NFR-4).
- FR-8.5 On verified payment the system updates the invoice (paid/partial), records the payment, and generates a **receipt (PDF)**.
- FR-8.6 Admins view payment reports and outstanding balances; parents view their own invoices, payments, and receipts.

### FR-9 — Timetable Management
- FR-9.1 Admins create the timetable: periods with day, start/end time, class, subject, and teacher, for a term.
- FR-9.2 The system detects conflicts (same class double-booked, or same teacher double-booked at the same time) and rejects them.
- FR-9.3 Teachers view their personal timetable; students view their class timetable (read-only).

### FR-10 — Announcements to Parents
- FR-10.1 Admins and teachers publish announcements (title + body) targeted to the **whole school**, a **specific class**, or **all parents**.
- FR-10.2 Parents see announcements in-app; delivery to email/SMS is dispatched asynchronously via Celery.
- FR-10.3 Announcements support publish dates and optional expiry; admins can edit or retract.

### FR-11 — Role-Specific Dashboards
- FR-11.1 **Admin**: school stats (enrollment, attendance rate, fees collected vs outstanding, recent payments).
- FR-11.2 **Teacher**: today's timetable, my classes, quick attendance entry, pending result entry.
- FR-11.3 **Student**: timetable, latest results, recent announcements, attendance rate.
- FR-11.4 **Parent**: child's attendance, results, report cards, invoices/payments, announcements.

### FR-12 — Notifications & Audit
- FR-12.1 In-app notifications for payments, announcements, and published results, per user.
- FR-12.2 An audit trail records admin writes (who changed what, when) for sensitive operations (grades, fees, student records).

---

## 2. Non-Functional Requirements (NFR)

| ID | Category | Requirement |
| --- | --- | --- |
| NFR-1 | Performance | The dashboard (and primary list screens) render server data in **under 2 seconds** at the 95th percentile on a 4G connection. |
| NFR-2 | Privacy | **Teachers cannot view other teachers' salaries.** Salary is exposed only through admin-scoped endpoints; the teacher's own salary may be shown to that teacher only. |
| NFR-3 | Integrity | **Students (and parents) cannot modify grades.** Grade write endpoints require the assigned subject teacher or admin; read endpoints are immutable for student/parent roles. |
| NFR-4 | Payment correctness | **A failed fee payment must never be marked paid.** Payment state changes only on a signature-verified Paystack webhook with a successful server-side status; idempotent handling prevents double-credit. |
| NFR-5 | Low-end compatibility | The app must run on **cheap Android phones** (≤2 GB RAM, small screens) with **low data usage**: lightweight bundle (<200 KB initial critical JS), lazy-loaded routes, compressed images, minimal re-renders, and tolerant of intermittent connectivity. |
| NFR-6 | Security | HTTPS only; JWT with rotation and short expiry; role checks enforced server-side on every endpoint; secrets kept out of code, images, and logs. |
| NFR-7 | Consistency | Multi-step writes (invoice + payment, promotion) run in database transactions; webhooks are idempotent. |
| NFR-8 | Availability | 99.5% uptime during school term; `/health` proves DB connectivity and returns 503 when the DB is down. |
| NFR-9 | Maintainability | Modular monolith (one Django app per bounded context); single documented API contract; typed frontend. |
| NFR-10 | Accessibility | WCAG 2.1 AA: keyboard navigable, labelled inputs, colour contrast ≥ 4.5:1, never rely on colour alone. |
| NFR-11 | Backup & retention | Nightly automated backups; attendance/grade/payment history retained for at least 3 academic years. |

---

## 3. User Stories

### Admin
- As an admin, I want to create student and teacher records so the school roster is accurate and searchable.
- As an admin, I want to assign students and teachers to classes and subjects so each class has a complete, correct roll.
- As an admin, I want to define fee items and generate invoices per term so billing is consistent and auditable.
- As an admin, I want a dashboard of enrollment, attendance, and fee collection so I can monitor the school at a glance.
- As an admin, I want to publish and lock results so grade integrity is protected.
- As an admin, I want to download any student's report card so records can be shared on request.

### Teacher
- As a teacher, I want to mark daily attendance for my class quickly (even offline-tolerant) so it is recorded without friction.
- As a teacher, I want to enter CA and exam scores only for my assigned subjects so my grading stays within my remit.
- As a teacher, I want to see my timetable and class lists so I know where and whom I am teaching.
- As a teacher, I want to publish announcements to my class's parents so they stay informed.
- As a teacher, I want to view my own salary/payroll without seeing any other teacher's salary so my privacy is respected.

### Student
- As a student, I want to view my timetable and results so I know my schedule and performance.
- As a student, I want to download my report card so I can share it with my guardian.
- As a student, I want to see my attendance record so I can track my own attendance.
- As a student, I want to read announcements so I am aware of school events.

### Parent
- As a parent, I want to see my child's attendance, results, and report card so I can monitor their progress.
- As a parent, I want to pay school fees online via Paystack and receive a receipt so payment is convenient and provable.
- As a parent, I want to see outstanding invoices and payment history so I know what is owed and what is settled.
- As a parent, I want to receive announcements (in-app, email, or SMS) so I never miss important school news.

---

## 4. Out of Scope (for this scale)

- Multi-school / multi-tenancy (only one school in Lagos).
- Public-facing marketing site or online admissions.
- Real-time chat or video.
- Native mobile apps (the SPA is responsive and mobile-first).
