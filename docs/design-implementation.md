# Design → Implementation Map

**Source of truth:** `design/stitch-reference/` (19 Stitch HTML screens, Google Stitch).
**Rule:** Do NOT copy HTML into `apps/web`. Rebuild each screen in Vite + React + Tailwind v4 + shadcn/ui to LOOK like the reference.
**Palette:** Navy #0F2A43, Emerald #0E7C5A, Amber #F2A93B, BG #F8FAFC (off-white #F7F9FB), Font Inter. Mobile-first. Touch ≥44px.

**Animation tokens:** state-change 120ms ease-out; surface-enter 200ms; surface-exit 150ms.

---

## shadcn/ui Component Reference (use only these in components/ui)

- Button, Card, Input, Label, Tabs (TabsTrigger/TabsContent), Sheet (bottom sheet on mobile / dialog on desktop), Dialog, Alert, Badge, Separator, Table, TableCell/TableHead/TableRow/TableBody, ScrollArea, Select, Switch, Toggle, Avatar, Popover, Tooltip, Skeleton, Toast, Breadcrumb, Pagination, Command (search), DropdownMenu.

---

## Screen-by-screen mapping

| # | Stitch Screen (dir) | Role | Route | shadcn/ui Components | Mobile Layout | Desktop Layout |
|---|---------------------|------|-------|----------------------|---------------|----------------|
| 1 | login_lighthouse_schools | All (public) | `/login` | Card, Input, Label, Button, Alert, Toggle (eye) | Centered card, full-bleed BG | Centered card, max-w-md |
| 2 | forgot_reset_password | All (public) | `/forgot-password` | Card, Input, Label, Button, Sheet (OTP step), Alert | Bottom sheet for OTP | Dialog for OTP |
| 3 | shared_notifications_404_access_denied | All | `/notifications` | Tabs, Alert, Button, Badge (unread dot), Empty state | Bottom nav | Sidebar + main |
| 4 | admin_dashboard | Admin | `/admin` | Sidebar, Card (KPI tiles), Button, Avatar, Badge, Sheet | Bottom nav (5 items) | Fixed sidebar 240px |
| 5 | admin_students_create_profile | Admin | `/admin/students` | Table (collapsible cards on mobile), Button, Sheet (3-step), Dialog (confirm), Search (Command) | Stacked cards, bottom sheet | Table + sidebar |
| 6 | admin_teachers_classes | Admin | `/admin/teachers` | Tabs (Teachers \| Classes & Subjects), Table, Button, Dialog (Add Teacher w/ salary mask), Select | Tabs → stacked cards | Sidebar + matrix table |
| 7 | admin_fees_invoices_payments | Admin | `/admin/fees` | Tabs (Fee Items \| Invoices \| Payments & Receipts), Table, Button, Dialog (receipt PDF), Badge (status) | Stacked cards | Sidebar + table |
| 8 | admin_results_timetable_builder | Admin | `/admin/results` | Tabs (Results Review & Publish \| Timetable Builder), Button (Publish & Lock), Grid (period grid), Alert/Amber banner (conflict), Dialog | Stacked cards | Sidebar + grid |
| 9 | admin_announcements | Admin | `/admin/announcements` | Select (Audience), Button (Publish), Table/List, Badge (recipient count), Toast | Stacked cards | Sidebar + list |
| 10 | teacher_dashboard_profile | Teacher | `/teacher` | Card (quick actions), Avatar, Button, Badge, Dialog (salary reveal) | Bottom nav | Sidebar + dashboard cards |
| 11 | teacher_attendance_entry | Teacher | `/teacher/attendance` | Select (class/date), Table/Grid (one-tap chips ≥44px), Button, Badge (Present/Emerald, Absent/Red, Late/Amber, Excused/Slate), Toast | Stacked cards | Sidebar + grid |
| 12 | teacher_grades_entry_grid | Teacher | `/teacher/grades` | Select (class/subject/term), Table (score grid), Input (CA1/CA2/Exam), Button (Save Draft / Submit), Badge (Grade A-F) | Stacked cards | Sidebar + grid |
| 13 | teacher_timetable_announcements | Teacher | `/teacher/schedule` | Tabs (My Timetable \| Class Announcements), Table (weekly), Textarea, Button | Bottom nav | Sidebar + table |
| 14 | parent_dashboard | Parent | `/parent` | Select (Child Switcher), Card, Button (Pay now), Badge | Bottom nav | Sidebar + cards |
| 15 | parent_school_fees_paystack | Parent | `/parent/fees` | Card (amount), Button (Pay via Paystack), Dialog (receipt PDF), Alert (success) | Stacked cards | Sidebar + card |
| 16 | parent_results_report_card_attendance | Parent | `/parent/academics` | Tabs (Results \| Attendance \| Announcements), Select (term), Table/Card (grades), Button (Download PDF), Calendar (attendance) | Stacked cards | Sidebar + table |
| 17 | student_dashboard | Student | `/student` | Card (timetable preview, results, attendance rate, announcements), Bottom nav | Bottom nav | Sidebar + cards |
| 18 | student_timetable_results_profile | Student | `/student/academics` | Tabs (Timetable \| My Results \| My Attendance \| My Profile), Table/Card, Button (Download PDF) | Stacked cards | Sidebar + table |

---

## Component → Screen usage notes

- **Sheet:** Use for mobile bottom sheets (attendance entry, grades entry, announcements compose, OTP step). On desktop, render as Dialog.
- **Tabs:** Admin announcements audience selector; teacher schedule (Timetable \| Announcements); parent academics (Results \| Attendance \| Announcements).
- **Badge:** Status chips — Present (Emerald), Absent (Red), Late (Amber), Excused (Slate); Grade (A–F); Invoice status; Payment status.
- **Table → Cards:** On mobile, every data table collapses into stacked single-column cards — never horizontal scroll.
- **Toast:** Confirmation toasts for Submit Attendance, Publish & Lock, Publish Announcement, Generate Invoices.
- **Skeleton:** Shimmer skeletons on all list/data views during loading.
- **Empty state:** Calm empty state with single next action on every data view.

---

## Role-based route guards (all routes check role)

| Route | Allowed Roles |
|-------|---------------|
| /login, /forgot-password | All (public) |
| /admin/* | Admin only |
| /teacher/* | Teacher only |
| /parent/* | Parent only |
| /student/* | Student only |
| /notifications | All |

---

## Out of scope (do not build yet)

- No React code yet.
- No Django code yet.
- Do not edit files in `design/stitch-reference/`.
- Leave all docs unstaged for review.
