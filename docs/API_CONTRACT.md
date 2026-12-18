# Lighthouse Schools — API Contract

- Base path: `/api/v1/`. Ops: `/health`, `/api/schema/`, `/api/docs/`.
- Envelope: `{ "success": true, "message": "...", "data": { ... } }`.
- Auth: `Authorization: Bearer <access-token>` (simplejwt). `Public` = no token required.
- Roles: `admin`, `teacher`, `student`, `parent`. "own" = scoped to that user's own records (parent → linked children).
- Every endpoint checks role server-side. Grade writes require the assigned subject teacher or admin; salary is admin/self only.

## 1. Auth

| Method | Endpoint | Role | Purpose |
| --- | --- | --- | --- |
| POST | `/api/v1/auth/login` | Public | Email + password → `{ access, refresh, user: { id, role, name } }`. Role drives redirect. |
| POST | `/api/v1/auth/refresh` | Authenticated | Rotate refresh token → new `{ access, refresh }`. |
| POST | `/api/v1/auth/logout` | Authenticated | Blacklist refresh token. |
| POST | `/api/v1/auth/password/reset` | Public | Request reset → sends 6-digit OTP. |
| POST | `/api/v1/auth/password/reset/confirm` | Public | OTP + new password → reset. |
| GET | `/api/v1/auth/me` | Authenticated | Current user + role + (parent) linked children. |

## 2. Students

| Method | Endpoint | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/api/v1/students` | Admin | List/search/filter (`?search=&class=`), paginated. |
| POST | `/api/v1/students` | Admin | Enroll a student (3-step payload: bio, class, gender, guardian, phone, medical notes, fee plan). |
| GET | `/api/v1/students/{id}` | Admin, Teacher, Parent (own), Student (self) | Profile + attendance%/average/fee balance. |
| PATCH | `/api/v1/students/{id}` | Admin | Edit class/guardian; deactivate (`is_active=false`). |
| POST | `/api/v1/students/{id}/enroll` | Admin | Enroll/promote into a class for an academic year. |

## 3. Teachers

| Method | Endpoint | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/api/v1/teachers` | Admin | List/search teachers (no salary in list). |
| POST | `/api/v1/teachers` | Admin | Create teacher (name, email, subject, **private salary**). |
| GET | `/api/v1/teachers/{id}` | Admin, Teacher (self) | Profile; **salary returned only to admin or the teacher themself**. |
| PATCH | `/api/v1/teachers/{id}` | Admin | Update teacher, subjects, class assignment. |

## 4. Classes & Subjects

| Method | Endpoint | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/api/v1/classes` | Admin, Teacher | List classes (level, class teacher, student count). |
| POST | `/api/v1/classes` | Admin | Create class. |
| GET | `/api/v1/classes/{id}` | Admin, Teacher, Student (own), Parent (child's) | Class detail + subject–teacher mapping. |
| PATCH | `/api/v1/classes/{id}` | Admin | Update class / class teacher. |
| POST | `/api/v1/classes/{id}/assign-subject` | Admin | Assign subject + teacher for an academic year. |

## 5. Attendance

| Method | Endpoint | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/api/v1/attendance` | Admin, Teacher | List by `?class=&date=` (teacher: own classes only). |
| POST | `/api/v1/attendance` | Teacher, Admin | Mark daily attendance (status: `present`\|`absent`\|`late`\|`excused`); one per student/day. |
| PATCH | `/api/v1/attendance/{id}` | Teacher (same day), Admin | Correct a record. |
| GET | `/api/v1/attendance/my-child` | Parent | Child's attendance (read-only). |
| GET | `/api/v1/attendance/mine` | Student | Own attendance (read-only). |
| GET | `/api/v1/attendance/summary` | Admin | Absentee/summary report per class/term. |

## 6. Grades & Results

| Method | Endpoint | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/api/v1/grades` | Admin, Teacher | List by `?class=&subject=&term=` (teacher: own subject). |
| POST | `/api/v1/grades` | Teacher (own subject), Admin | Enter `ca1_score` (≤20) + `ca2_score` (≤20) + `exam_score` (≤60); service computes `total`/`grade_letter`/`position`. |
| PATCH | `/api/v1/grades/{id}` | Teacher (own subject, draft/submitted), Admin | Edit scores before publish/lock. |
| POST | `/api/v1/grades/submit` | Teacher (own subject) | Transition grade(s) `draft → submitted`. |
| GET | `/api/v1/grades/mine` | Student | Own results (read-only). |
| GET | `/api/v1/grades/my-child` | Parent | Child's results (read-only). |
| POST | `/api/v1/results/publish` | Admin | Approve a class/term: `submitted → published`. |
| POST | `/api/v1/results/lock` | Admin | **Publish & Lock** a term: `published → locked` (freezes edits). |

**Grade payload (write):** `{ student_id, subject_id, school_class_id, term, academic_year, ca1_score, ca2_score, exam_score }` → response `{ …, total, grade_letter, position, state }`.

## 7. Report Cards

| Method | Endpoint | Role | Purpose |
| --- | --- | --- | --- |
| POST | `/api/v1/report-cards/generate` | Admin | Enqueue PDF generation for a class/term (e.g. "Generate 38 PDFs"). |
| GET | `/api/v1/report-cards` | Admin, Student (own), Parent (child's) | List available report cards. |
| GET | `/api/v1/report-cards/{id}/download` | Admin, Student (own), Parent (child's) | Return short-lived signed URL to the PDF. |

## 8. Fees, Invoices & Payments (Paystack)

| Method | Endpoint | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/api/v1/fee-items` | Admin, Parent | List fee items by class/term. |
| POST | `/api/v1/fee-items` | Admin | Create a fee item. |
| GET | `/api/v1/fees/invoices` | Admin, Parent (own) | List invoices (status: unpaid/partial/paid/overdue). |
| POST | `/api/v1/fees/invoices/generate` | Admin | Batch-generate invoices for class/term. |
| GET | `/api/v1/fees/invoices/{id}` | Admin, Parent (own) | Invoice detail + itemized breakdown + total due. |
| POST | `/api/v1/payments/initialize` | Parent | Start Paystack transaction for an invoice → `{ authorization_url, reference }`. |
| POST | `/api/v1/payments/webhook` | Public (Paystack, signature-verified) | Verify + mark payment `success`; idempotent on `reference`. |
| GET | `/api/v1/payments` | Admin, Parent (own) | List payments + statuses. |
| GET | `/api/v1/payments/{id}/receipt` | Admin, Parent (own) | Download receipt (signed URL). |

**Payment response:** `{ reference, amount, channel, status, paid_at, receipt_url }`. `status` becomes `success` **only** via the verified webhook.

## 9. Timetable

| Method | Endpoint | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/api/v1/timetable` | Authenticated | Role-scoped: teacher → own slots; student → own class; admin → all. |
| POST | `/api/v1/timetable` | Admin | Create a slot; server rejects teacher/class double-booking (conflict). |
| PATCH | `/api/v1/timetable/{id}` | Admin | Update a slot. |
| DELETE | `/api/v1/timetable/{id}` | Admin | Remove a slot. |

## 10. Announcements

| Method | Endpoint | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/api/v1/announcements` | Authenticated | List visible announcements (role/class scoped). |
| POST | `/api/v1/announcements` | Admin, Teacher | Publish (audience: `all`\|`parents`\|`class` + `target_class_id`); queues SMS/email. |
| PATCH | `/api/v1/announcements/{id}` | Admin, Teacher (author) | Edit. |
| DELETE | `/api/v1/announcements/{id}` | Admin | Retract. |

## 11. Dashboard & Notifications

| Method | Endpoint | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/api/v1/dashboard` | Authenticated | Role-specific aggregates (KPIs, chart, activity) — cached, <2s. |
| GET | `/api/v1/notifications` | Authenticated | In-app notifications + unread count. |
| POST | `/api/v1/notifications/read-all` | Authenticated | Mark all read. |

## 12. Ops

| Method | Endpoint | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | Public | Liveness + DB check (503 if DB down). |
| GET | `/api/schema/`, `/api/docs/` | Admin (or dev) | OpenAPI schema + docs (drf-spectacular). |
