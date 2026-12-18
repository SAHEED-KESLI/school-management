# Lighthouse Schools - Stitch Design - SOURCE OF TRUTH

Stitch Project: Lighthouse Schools
Canvas: 19 screens + UX_JOURNEY_FLOW.md
Brand: Deep Navy #0F2A4A, Emerald #10B981, Amber #F59E0B, BG #F8FAFC, Font Inter
Tokens: State change 120ms ease-out, Surface enter 200ms cubic-bezier(0.2,0,0,1), Surface exit 150ms
Rule: ALL pages in apps/web MUST match these screens. Use shadcn/ui primitives only. Do NOT copy Stitch HTML directly. Rebuild with React + Tailwind v4.
Rule: Mobile-first. Desktop = Sidebar. Mobile = Bottom Nav. Touch targets >=44px.
Rule: Teacher NEVER sees other teacher salary. Only own salary with eye toggle.
Rule: Parent pays via Paystack, then Download PDF Receipt.

## Screens Map - Screen -> Route in apps/web

### Auth / Shared

- Login — Lighthouse Schools -> /login
- Forgot & Reset Password -> /forgot-password
- Shared — Notifications, 404 & Access Denied -> /notifications, /404, /access-denied

### Admin - Desktop Sidebar

- Admin Dashboard -> /admin/dashboard
- Admin — Students, Create & Profile -> /admin/students
- Admin — Teachers & Classes -> /admin/teachers, /admin/classes
- Admin — Fees, Invoices & Payments -> /admin/fees
- Admin — Results & Timetable Builder -> /admin/results, /admin/timetable
- Admin — Announcements -> /admin/announcements

### Teacher - Mobile-First

- Teacher — Dashboard & Profile -> /teacher/dashboard
- Teacher — Attendance Entry -> /teacher/attendance
- Teacher — Grades Entry Grid -> /teacher/grades
- Teacher — Timetable & Announcements -> /teacher/schedule

### Parent - Mobile-First + Paystack

- Parent — Dashboard -> /parent/dashboard
- Parent — School Fees & Paystack -> /parent/fees
- Parent — Results, Report Card & Attendance -> /parent/academics

### Student - Read-Only

- Student — Dashboard -> /student/dashboard
- Student — Timetable, Results & Profile -> /student/academics

## Key Interactions - Agent MUST implement these

1. Login: Email/Password, eye toggle, inline validation on blur, spinner "Signing in…", then route by role: Admin->/admin/dashboard, Teacher->/teacher/dashboard, Parent->/parent/dashboard, Student->/student/dashboard
2. Admin Students: Search + Class Filter live filter 120ms, Enroll Student = 3-step modal (Step1 Bio, Step2 Class & Parent Link, Step3 Review & Save), View Profile = 4 tabs Overview|Attendance|Results|Fees, Deactivate with confirmation
3. Admin Teachers: Tabs Teachers|Classes & Subjects, Add Teacher modal with private Salary (₦) masked + eye toggle, Create Class / Assign Teacher per arm e.g. JSS 2A
4. Admin Fees: Tabs Fee Items|Invoices|Payments & Receipts, Generate Term Invoices batch, View Receipt = drawer with printable PDF
5. Admin Results: Tabs Results Review & Publish|Timetable Builder, Publish & Lock Results locks scores, Generate PDF Report Cards, Timetable Builder conflict warning Amber when teacher double-booked
6. Admin Announcements: Audience selector Whole School|Parents Only|Specific Class, recipient count chip updates, Publish prepends to Sent History + toast
7. Teacher Attendance: Class & Date pickers, One-tap chips Present|Absent|Late|Excused, Mark all Present, Submit Attendance = toast
8. Teacher Grades: Class/Subject/Term selectors, CA1(20)+CA2(20)+Exam(60) = Total(100) auto, Grade A-F auto, Position auto, Save Draft / Submit for Approval
9. Parent Fees: Child Switcher, Pay ₦125,000 via Paystack -> Paystack Success + ref + Download PDF Receipt
10. Parent Academics: Tabs Results & Report Card|Attendance History|Announcements, Download PDF Report Card
11. Student: Read-only only. Cannot edit grades, attendance, fees. Tabs Timetable|My Results|My Attendance|My Profile
12. Shared: Notifications tabs, Mark all read clears badges, Go to Dashboard / Return Home
