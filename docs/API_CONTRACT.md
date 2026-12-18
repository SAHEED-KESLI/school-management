# School Management System — API Contract

- Base path: `/api/v1/`. Ops: `/health`, `/api/schema/`, `/api/docs/`.
- Envelope: `{ "success": true, "message": "...", "data": { ... } }`.
- Auth: `Authorization: Bearer <access-token>` (simplejwt). Public endpoints are called out explicitly.
- Roles: `admin`, `teacher`, `student`, `parent`. The **required role** column states the minimum/role gate; where a role lists "own", the endpoint is scoped to that user's own records (or, for a parent, their linked child's records).
- Every endpoint checks role server-side. Read endpoints for students/parents are immutable by construction.

## 1. Auth

| Method | Endpoint | Role | Purpose |
| --- | --- | --- | --- |
| POST | `/api/v1/auth/login` | Public | Email + password → `{ access, refresh, user }`. |
| POST | `/api/v1/auth/refresh` | Authenticated | Rotate the refresh token → new `{ access, refresh }`. |
| POST | `/api/v1/auth/logout` | Authenticated | Blacklist the refresh token. |
| POST | `/api/v1/auth/password/reset` | Public | Request a password-reset email. |
| POST | `/api/v1/auth/password/reset/confirm` | Public | Set a new password with the emailed token. |
| GET | `/api/v1/auth/me` | Authenticated | Current user profile + role + linked students (parents). |

## 2. Students

| Method | Endpoint | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/api/v1/students` | Admin | List/search/filter (name, admission number, class), paginated. |
| POST | `/api/v1/students` | Admin | Create a student + link guardian. |
| GET | `/api/v1/students/{id}` | Admin, Teacher, Parent (own), Student (self) | Read a student profile. |
| PATCH | `/api/v1/students/{id}` | Admin | Update/deactivate/reactivate. |
| POST | `/api/v1/students/{id}/enroll` | Admin | Enroll/promote a student into a class for an academic year. |

## 3. Teachers

| Method | Endpoint | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/api/v1/teachers` | Admin | List/search teachers, paginated. |
| POST | `/api/v1/teachers` | Admin | Create a teacher (salary included here only). |
| GET | `/api/v1/teachers/{id}` | Admin, Teacher (self) | Read a teacher profile; salary returned to admin and the teacher themself only. |
| PATCH | `/api/v1/teachers/{id}` | Admin | Update teacher, subjects, class assignment. |

## 4. Classes

| Method | Endpoint | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/api/v1/classes` | Admin, Teacher | List classes (with level + class teacher). |
| POST | `/api/v1/classes` | Admin | Create a class. |
| GET | `/api/v1/classes/{id}` | Admin, Teacher, Student (own), Parent (child's) | Class detail + subjects. |
| PATCH | `/api/v1/classes/{id}` | Admin | Update class (name, class teacher). |
| POST | `/api/v1/classes/{id}/assign-subject` | Admin | Assign a subject + teacher to the class for a year. |

## 5. Attendance

| Method | Endpoint | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/api/v1/attendance` | Admin, Teacher | List by `?class=&date=`; teacher restricted to their own classes. |
| POST | `/api/v1/attendance` | Teacher, Admin | Mark daily attendance for a class/date (one per student/day). |
| PATCH | `/api/v1/attendance/{id}` | Teacher (same day), Admin | Correct a record. |
| GET | `/api/v1/attendance/my-child` | Parent | Read a child's attendance (read-only). |
| GET | `/api/v1/attendance/summary` | Admin | Absentee/summary report per class/term. |

## 6. Grades

| Method | Endpoint | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/api/v1/grades` | Admin, Teacher | List results by `?class=&term=&subject=` (teacher: own subject only). |
| POST | `/api/v1/grades` | Teacher (own subject), Admin | Enter CA + exam scores (computes total/grade). |
| PATCH | `/api/v1/grades/{id}` | Teacher (own subject), Admin | Edit scores before publication. |
| GET | `/api/v1/grades/mine` | Student | Read own results (read-only). |
| GET | `/api/v1/grades/my-child` | Parent | Read a child's results (read-only). |
| POST | `/api/v1/grades/publish` | Admin | Publish + lock a term's results. |

## 7. Report Cards

| Method | Endpoint | Role | Purpose |
| --- | --- | --- | --- |
| POST | `/api/v1/report-cards/generate` | Admin | Enqueue PDF generation for a student/class/term. |
| GET | `/api/v1/report-cards` | Admin, Student (own), Parent (child's) | List available report cards. |
| GET | `/api/v1/report-cards/{id}/download` | Admin, Student (own), Parent (child's) | Return a short-lived signed URL to the PDF. |

## 8. Fees & Payments (Paystack)

| Method | Endpoint | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/api/v1/fee-items` | Admin, Parent | List fee items by class/term. |
| POST | `/api/v1/fee-items` | Admin | Create a fee item. |
| GET | `/api/v1/invoices` | Admin, Parent (own) | List invoices; parent sees own child's invoices. |
| POST | `/api/v1/invoices/generate` | Admin | Generate invoices for a class/term. |
| POST | `/api/v1/payments/initialize` | Parent | Start a Paystack transaction for an invoice → payment URL. |
| POST | `/api/v1/payments/webhook` | Public (Paystack, signature-verified) | Verify + mark payment `success`; idempotent on reference. |
| GET | `/api/v1/payments` | Admin, Parent (own) | List payments and statuses. |
| GET | `/api/v1/payments/{id}/receipt` | Admin, Parent (own) | Download the payment receipt (signed URL). |

## 9. Timetable

| Method | Endpoint | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/api/v1/timetable` | Authenticated | Role-scoped: teacher → own slots; student → own class; admin → all. |
| POST | `/api/v1/timetable` | Admin | Create a slot (conflict-checked). |
| PATCH | `/api/v1/timetable/{id}` | Admin | Update a slot. |
| DELETE | `/api/v1/timetable/{id}` | Admin | Remove a slot. |

## 10. Announcements

| Method | Endpoint | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/api/v1/announcements` | Authenticated | List announcements visible to the caller (role/class-scoped). |
| POST | `/api/v1/announcements` | Admin, Teacher | Publish an announcement (whole school / class / parents). |
| PATCH | `/api/v1/announcements/{id}` | Admin, Teacher (author) | Edit. |
| DELETE | `/api/v1/announcements/{id}` | Admin | Retract. |

## 11. Dashboard & Notifications

| Method | Endpoint | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/api/v1/dashboard` | Authenticated | Role-specific dashboard aggregates (under 2s, cached). |
| GET | `/api/v1/notifications` | Authenticated | In-app notifications. |
| POST | `/api/v1/notifications/{id}/read` | Authenticated | Mark one notification read. |

## 12. Ops

| Method | Endpoint | Role | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | Public | Liveness + DB check (`{"status":"ok","database":"ok"}`, 503 if DB down). |
| GET | `/api/schema/`, `/api/docs/` | Admin (or dev) | OpenAPI schema + docs (drf-spectacular). |
