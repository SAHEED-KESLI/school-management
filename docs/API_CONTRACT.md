# Lighthouse Schools — API Contract

**Base:** `/api/v1/` + `/health`  
**Envelope:** `{ success: boolean, message: string, data: object|array|null }`  
**Auth:** simplejwt (access + refresh tokens)  
**Role enforcement:** Every endpoint checks role: admin, teacher, student, parent  
**DB:** PostgreSQL 16 (never SQLite)

---

## 1. Authentication

| Endpoint | Method | Role | Description |
|----------|--------|------|-------------|
| `/api/v1/auth/login` | POST | All (public) | Email/password login. Returns access + refresh tokens + user role. Redirects by role. |
| `/api/v1/auth/refresh` | POST | All | Refresh access token. |
| `/api/v1/auth/forgot-password` | POST | All (public) | Send reset link / 6-digit OTP. |
| `/api/v1/auth/reset-password` | POST | All (public) | Validate OTP + set new password. |

---

## 2. Users / Roles

| Endpoint | Method | Role | Description |
|----------|--------|------|-------------|
| `/api/v1/users/me` | GET | All | Current user profile (role-specific fields). Teacher sees own salary only. |
| `/api/v1/users` | GET | Admin | List all users. |
| `/api/v1/users/{id}` | GET/PATCH/DELETE | Admin | User detail / update / deactivate. |

---

## 3. Students

| Endpoint | Method | Role | Description |
|----------|--------|------|-------------|
| `/api/v1/students` | GET | Admin, Teacher, Parent | List students (Admin: all; Teacher: own class; Parent: linked children). Search + class filter. |
| `/api/v1/students` | POST | Admin | Enroll student (3-step: bio, class & parent link, review). |
| `/api/v1/students/{id}` | GET | Admin, Teacher, Parent | Student profile (tabs: Overview, Attendance, Results, Fees). |
| `/api/v1/students/{id}` | PATCH/DELETE | Admin | Update / deactivate student (destructive, confirmation). |

---

## 4. Teachers

| Endpoint | Method | Role | Description |
|----------|--------|------|-------------|
| `/api/v1/teachers` | GET | Admin | Teacher directory. **Salary NEVER returned.** |
| `/api/v1/teachers` | POST | Admin | Add teacher (private salary field masked by default + reveal toggle + subject/class assignment). |
| `/api/v1/teachers/{id}` | GET/PATCH | Admin, Teacher(self) | Teacher detail. Teacher sees own salary only. |

---

## 5. Classes & Subjects

| Endpoint | Method | Role | Description |
|----------|--------|------|-------------|
| `/api/v1/classes` | GET/POST | Admin | List/create classes (level + arm, e.g. JSS 2A). Assign class teacher. |
| `/api/v1/subjects` | GET/POST | Admin | List/create subjects. |
| `/api/v1/class-subjects` | GET/POST | Admin | Class-subject assignment matrix. |

---

## 6. Attendance

| Endpoint | Method | Role | Description |
|----------|--------|------|-------------|
| `/api/v1/attendance` | GET | Admin, Teacher, Parent | Attendance records (Teacher: own class; Parent: linked children). Statuses ONLY: Present \| Absent \| Late \| Excused. |
| `/api/v1/attendance` | POST | Teacher | Submit attendance for class + date (one-tap chips, ≥44px targets). |
| `/api/v1/attendance/{id}` | PATCH | Teacher | Update attendance status before submission. |

---

## 7. Grades

| Endpoint | Method | Role | Description |
|----------|--------|------|-------------|
| `/api/v1/grades` | GET | Admin, Teacher, Parent, Student | List grades (Teacher: own class/subject; Parent/Student: linked/own). Backend math: CA1(20)+CA2(20)+Exam(60)=Total(100)→Grade→Position. |
| `/api/v1/grades` | POST | Teacher | Save draft (CA1/CA2/Exam inputs auto-compute total/grade/position). |
| `/api/v1/grades/{id}/submit` | POST | Teacher | Submit for approval (draft → submitted). |
| `/api/v1/grades/{id}` | PATCH | Teacher | Edit only while status is draft/submitted (not locked). |
| `/api/v1/grades/publish` | POST | Admin | **Publish & Lock** — locks term scores, enables Generate PDF Report Cards. |

- Lifecycle: draft → submitted → published → locked. Locked = teacher cannot edit.

---

## 8. Fees & Invoices

| Endpoint | Method | Role | Description |
|----------|--------|------|-------------|
| `/api/v1/fee-items` | GET/POST | Admin | Fee items (amount, term, session, class). |
| `/api/v1/invoices` | GET | Admin, Parent | List invoices (Admin: all; Parent: linked children). Status: pending/partial/paid/overdue. |
| `/api/v1/invoices` | POST | Admin | Generate term invoices (batch for selected class + term). |
| `/api/v1/invoices/{id}` | GET | Admin, Parent | Invoice detail + View Receipt → PDF receipt drawer. |

---

## 9. Payments (Paystack)

| Endpoint | Method | Role | Description |
|----------|--------|------|-------------|
| `/api/v1/payments/initialize` | POST | Parent | Initialize Paystack payment. Returns authorization URL + reference. |
| `/api/v1/payments/webhook` | POST | System (Paystack) | **Webhook — never mark paid before verification.** Verifies reference, updates invoice status, marks `payments.reference` UNIQUE. |
| `/api/v1/payments` | GET | Admin, Parent | Payment history. `payments.reference` UNIQUE. |
| `/api/v1/payments/{id}/receipt` | GET | Admin, Parent | Download PDF receipt (URL only, file not stored in DB). |

---

## 10. Timetable

| Endpoint | Method | Role | Description |
|----------|--------|------|-------------|
| `/api/v1/timetable` | GET | Admin, Teacher, Parent, Student | Timetable entries (class/day/period/term/session). Conflict warning when teacher double-booked. |
| `/api/v1/timetable` | POST/PATCH | Admin | Save timetable (interactive period grid). |
| `/api/v1/timetable/conflicts` | GET | Admin | List teacher double-booking conflicts (Amber banner). |

---

## 11. Announcements

| Endpoint | Method | Role | Description |
|----------|--------|------|-------------|
| `/api/v1/announcements` | GET | All | List announcements (audience-filtered: whole school / parents only / specific class). |
| `/api/v1/announcements` | POST | Admin, Teacher | Publish announcement (audience selector updates recipient count). |
| `/api/v1/announcements/{id}` | PATCH/DELETE | Admin | Update / delete announcement. |

---

## 12. Shared States

| Endpoint | Method | Role | Description |
|----------|--------|------|-------------|
| `/api/v1/notifications` | GET | All | Notifications list. Mark all read. |
| `/api/v1/health` | GET | Public | Health check. |
