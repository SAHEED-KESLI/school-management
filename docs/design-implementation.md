# Lighthouse Schools — Design Implementation Map

**Source of truth:** 18 Stitch HTML files in `design/stitch-reference/stitch_lighthouse_schools_management_portal/` + `full_ux_journey_prototype_spec.md` + `lighthouse_schools_design_system.md`.

**Conventions:**
- Routes per `ARCHITECTURE.md` screen→route mapping (22 routes).
- Shells: `AdminShell` (sidebar + top bar), `TeacherShell`, `ParentShell`, `StudentShell` (top bar + bottom nav on mobile).
- Components: shadcn/ui primitives (Button, Card, Table, Tabs, Dialog, Sheet, Select, Input, Label, Badge, Avatar, Tooltip, Toast, Skeleton, ScrollArea, Separator, DropdownMenu, Popover, Progress, RadioGroup, Checkbox, Switch, Textarea, Form, Accordion, Sheet, Drawer, NavigationMenu, Breadcrumb, Pagination, DataTable, Calendar, DatePicker, Command).
- Mobile-first: all touch targets ≥44px; tables collapse to stacked cards on `<1024px`; desktop sidebar (240px) vs mobile bottom nav (64px).
- Animations: `state-change` 120ms ease-out, `surface-enter` 200ms cubic-bezier(0.2,0,0,1), `surface-exit` 150ms cubic-bezier(0.3,0,1,1); respect `prefers-reduced-motion`.

---

## 1. Auth & Shared Screens (5 routes)

### `/login` — Login.html
**shadcn/ui:** `Card`, `Input` (email, password), `Button` (primary, full-width mobile), `Label`, `Separator` (or divider), `Tooltip` (eye toggle), `Alert` (error toast).
**Mobile:** Single centered card, max-w-sm, stacked inputs, button full-width.
**Desktop:** Same card, centered, max-w-md.
**Interactions:** Inline validation on blur; eye icon toggles password type (120ms); "Forgot password?" link → `/forgot-password`; Submit shows spinner, disables button, role-based redirect.

### `/forgot-password` — ForgotPassword.html (Step 1: Request Email)
**shadcn/ui:** `Card`, `Input` (email), `Button` (primary), `Label`, `Alert` (success/info).
**Mobile/Desktop:** Same centered card.
**Interaction:** "Send Reset Link" → surface-enter (200ms) to Step 2.

### `/reset-password` — ForgotPassword.html (Step 2: OTP + New Password)
**shadcn/ui:** `Card`, `Input` (6-digit OTP, `inputMode="numeric"`), `Input` (new password + confirm, eye toggles), `Button` (primary), `Label`, `Alert`.
**Mobile/Desktop:** Same centered card.
**Interaction:** Validates match; success banner → "Return to Sign In" link → `/login`.

### `/notifications` — NotificationsAndErrors.html (Notifications tab)
**shadcn/ui:** `Tabs` (Notifications | 404 | Access Denied), `List`/`ScrollArea` with `Badge` (unread dot), `Button` (icon, "Mark all read"), `Avatar`, `DropdownMenu` (per-item actions), `Toast`.
**Shell:** Authenticated shell (role-specific top bar + sidebar/bottom-nav).
**Mobile:** Bottom nav active; list as stacked cards.
**Desktop:** Sidebar active; list in main content with scroll.

### `/access-denied` — NotificationsAndErrors.html (Access Denied tab)
**shadcn/ui:** `Card`, `Typography` (headline + body), `Button` (primary "Go to My Dashboard"), `Icon` (lock/shield).
**Mobile/Desktop:** Centered card with illustration.

### Catch-all `*` — NotificationsAndErrors.html (404 tab)
**shadcn/ui:** Same as Access Denied, "Return to Portal" button.

---

## 2. Admin Screens (6 routes, AdminShell)

### `/admin/dashboard` — AdminDashboard.html
**shadcn/ui:** `Card` (KPI tiles: 4 grid), `Progress`/`Chart` (fee-collection bar — use `recharts` or simple `div` bars), `Table`/`DataTable` (recent payments), `Badge` (status chips), `Button` (quick actions), `Avatar` + `DropdownMenu` (user menu), `Command` (global search), `Sonner`/`Toast` (notifications).
**Mobile:** KPI cards stack 1-col; chart full-width; payments table → stacked cards (student, amount, status, date); bottom nav highlights "Dashboard".
**Desktop:** 4-col KPI grid; sidebar + top bar; chart + table side-by-side (grid lg: 2/1).
**Interactions:** "Enroll Student" → `/admin/students/new`; "Send Announcement" → `/admin/announcements`; "View all payments" → `/admin/fees`; notification bell → `/notifications`.

### `/admin/students` — Students.html (Directory)
**shadcn/ui:** `Input` (search, debounced), `Select` (class filter), `Button` (primary "Enroll Student"), `DataTable` (columns: Admission #, Name, Class, Guardian, Phone, Status), `Badge` (Active/Inactive), `DropdownMenu` (View Profile / Deactivate), `Pagination`, `Skeleton` (loading), `Alert` (empty state).
**Mobile:** Search + filter stacked; table → stacked cards per row (Name, Class, Guardian, Status badge, actions dropdown); FAB for "Enroll Student".
**Desktop:** Toolbar row (search | filter | button); full DataTable with hover row; sidebar navigation.
**Interactions:** Row click / "View Profile" → `/admin/students/:id`; "Enroll Student" → `/admin/students/new`; "Deactivate" → confirm Dialog (destructive).

### `/admin/students/new` — Students.html (3-step Enroll Modal/Sheet)
**shadcn/ui:** `Dialog` (desktop) / `Sheet` (mobile) with `Tabs` or `Stepper` (Step 1 Bio, Step 2 Guardian & Medical, Step 3 Fee Plan & Review), `Form` (react-hook-form + zod), `Input`, `Select` (class, gender), `DatePicker` (DOB), `RadioGroup` (gender), `Textarea` (medical notes), `Button` (Next/Back, primary Submit on Step 3), `Alert` (validation errors), `Separator`.
**Mobile:** Full-screen Sheet, swipeable steps, bottom sticky Next/Back.
**Desktop:** Centered Dialog, max-w-2xl, vertical stepper.
**Interactions:** Step 1 → Step 2 (surface-enter); Step 3 shows summary; Submit → POST `/api/v1/students` → toast → close → refresh list.

### `/admin/students/:id` — Students.html (Profile — 4 tabs)
**shadcn/ui:** `Tabs` (Overview | Attendance | Results | Fees), `Card` (each tab), `Avatar`, `Badge`, `Table`/`DataTable` (attendance history, results grid, fee invoices), `Button` (Download Report Card, Pay Fees), `Progress` (attendance %), `Alert` (empty states), `Tooltip`.
**Mobile:** Tabs scroll horizontally; each tab content as stacked cards; bottom nav.
**Desktop:** Tabs in card header; content area with tables; sidebar.
**Data:** Overview shows bio + attendance% + average + fee balance; Attendance tab = history table; Results tab = subject grades table; Fees tab = invoice list with status.

### `/admin/teachers-classes` — TeachersAndClasses.html
**shadcn/ui:** `Tabs` (Teachers | Classes & Subjects), `DataTable` (Teachers: Name, Email, Primary Subject, Actions), `Button` (Add Teacher), `Dialog` (Create Teacher: name, email, subject, **salary** — `Input` type=password with eye toggle), `Table` (Classes: Name, Level, Class Teacher, Student Count, Subject–Teacher mapping), `Button` (Create Class, Assign Teacher), `Select` (teacher, subject), `Badge`.
**Mobile:** Tabs scroll; Teachers table → cards; "Add Teacher" FAB; Create Teacher Sheet; Classes table → accordion per class with subject list.
**Desktop:** Full tables; sidebar; Dialog for Add Teacher.
**Interactions:** "Add Teacher" → Dialog with salary masked (`₦••••••`) + eye toggle; "Assign Teacher" → select class + subject + teacher; conflict detection handled server-side.

### `/admin/fees` — FeesAndPayments.html (3 tabs)
**shadcn/ui:** `Tabs` (Fee Items | Invoices | Payments & Receipts), `DataTable` per tab, `Button` (Generate Term Invoices — primary), `Dialog` (Generate: select class + term, confirm), `Badge` (Unpaid/Partial/Paid/Overdue), `Button` (View Receipt — icon), `Drawer` (Receipt detail: reference, amount, channel, date, download PDF), `Pagination`, `Skeleton`.
**Mobile:** Tabs scroll; tables → cards; "Generate" button in header; Receipt Drawer full-screen Sheet.
**Desktop:** Full tables; Receipt Drawer side panel (w-96).
**Interactions:** Generate Invoices → POST `/api/v1/fees/invoices/generate` → toast with count; "View Receipt" → GET `/api/v1/payments/:id/receipt` → signed URL → open/download.

### `/admin/results-timetable` — ResultsAndTimetable.html (2 tabs)
**shadcn/ui:** `Tabs` (Results Review & Publish | Timetable Builder).
**Tab 1 (Results):** `DataTable` (Class, Submitted Subjects / Total, Status badge: Pending Review / Published / Locked), `Button` (Publish & Lock — primary), `Button` (Generate PDF Report Cards — secondary, enabled only when Locked), `Dialog` (Confirm Publish/Lock), `Alert` (warning banner for incomplete).
**Tab 2 (Timetable):** `DataTable`/`Grid` (Period grid: Day × Period, cells show Subject + Teacher), `Button` (Save Timetable), `Alert` (Amber conflict banner: "Mrs. Ngozi Okafor double-booked Mon P2"), `Tooltip` (cell details), `Select` (teacher, subject per cell).
**Mobile:** Tabs scroll; Results table → cards per class; Timetable → accordion per day with period cards; conflict banner sticky top.
**Desktop:** Full grid; sidebar; conflict banner inline.
**Interactions:** Publish & Lock → POST `/api/v1/results/publish` + `/lock`; Generate PDFs → POST `/api/v1/report-cards/generate` → toast "Generating 38 PDFs…"; Timetable cell edit → PATCH `/api/v1/timetable/:id`; conflict check server-side.

### `/admin/announcements` — Announcements.html
**shadcn/ui:** `Card` (Compose: `Textarea` title, `Textarea` body, `Select` Audience (Whole School / All Parents / Specific Class) with `Badge` recipient count), `Button` (Publish Announcement), `DataTable` (Sent History: Title, Audience badge, Delivered count, Date), `Pagination`, `Skeleton`.
**Mobile:** Compose as Sheet; History as cards.
**Desktop:** Compose card left, History table right (lg: 1/2).
**Interactions:** Audience selector updates recipient chip live; Publish → POST `/api/v1/announcements` → prepends to history + success toast.

---

## 3. Teacher Screens (4 routes, TeacherShell)

### `/teacher/dashboard` — TeacherDashboard.html
**shadcn/ui:** `Card` (Greeting + role), `Card` (Quick Actions: 2 buttons — "Mark Attendance" primary, "Enter Scores" secondary), `Card` (Today's Classes: list with time, subject, class), `Card` (Private Salary: masked `₦••••••` + eye toggle, `Tooltip` "Your monthly gross"), `Avatar` + `DropdownMenu`, `Sonner`.
**Mobile:** Stacked cards; bottom nav highlights "Dashboard"; salary card collapsible.
**Desktop:** Grid 2-col (Quick Actions + Today's Classes); Salary card in sidebar or bottom.
**Interactions:** "Mark Attendance" → `/teacher/attendance`; "Enter Scores" → `/teacher/grades`; salary eye toggle (120ms).

### `/teacher/attendance` — AttendanceEntry.html
**shadcn/ui:** `Select` (Class), `DatePicker` (Date, native), `Button` (Load Roster), `DataTable`/`ScrollArea` (Student rows: Name, 4 status `Button` chips — Present/Emerald, Absent/Red, Late/Amber, Excused/Slate), `Button` (Mark all Present), `Button` (Submit Attendance — primary), `Badge` (live counts: Present/Absent/Late), `Skeleton` (loading), `Toast` (confirmation).
**Mobile:** Class + Date stacked; roster as stacked cards per student (Name + 4 large chips ≥44px); "Mark all Present" + "Submit" sticky bottom.
**Desktop:** Toolbar row; full table with chip columns; sticky header; summary counts top-right.
**Interactions:** Chip tap → 120ms color feedback; "Mark all Present" sets all; Submit → POST `/api/v1/attendance` (batch) → toast.

### `/teacher/grades` — GradesEntry.html
**shadcn/ui:** `Select` (Class), `Select` (Subject), `Select` (Term), `Button` (Load Grid), `DataTable` (Student rows: Name, CA1 input (≤20), CA2 input (≤20), Exam input (≤60), Total (computed), Grade (A-F), Position), `Button` (Save Draft — secondary), `Button` (Submit for Approval — primary), `Alert` (validation: scores in range), `Skeleton`, `Toast`.
**Mobile:** Selectors stacked; grid → stacked cards per student (Name + 3 inputs + computed readouts); actions sticky bottom.
**Desktop:** Full spreadsheet-style table; inline editing; live compute on blur; sticky header.
**Interactions:** Input blur → compute total/grade/position (client + server sync); Save Draft → state `draft`; Submit → state `submitted`; server enforces teacher owns subject.

### `/teacher/schedule` — TeacherSchedule.html
**shadcn/ui:** `Tabs` (My Timetable | Class Announcements).
**Tab 1:** `DataTable`/Grid (Day × Period, read-only Subject + Class).
**Tab 2:** `Textarea` (Announcement), `Button` (Send to [N] Parents), `DataTable` (History: Title, Date, Delivered count).
**Mobile:** Tabs scroll; Timetable → accordion per day; Announcements → card list.
**Desktop:** Side-by-side or tabbed full width.
**Interactions:** "Send to Parents" → POST `/api/v1/announcements` (audience=class, target_class_id) → toast with delivered count.

---

## 4. Parent Screens (3 routes, ParentShell)

### `/parent/dashboard` — ParentDashboard.html
**shadcn/ui:** `Select`/`DropdownMenu` (Child Switcher: avatar + name + class), `Card` (Next Payment Due: amount, due date, "Pay ₦125,000 via Paystack" — primary Button), `Card` (Latest Results: subject + grade chips), `Card` (Attendance: rate + mini calendar/chart), `Card` (Announcements preview: title, date, truncate), `Button` (View All → `/parent/academics`), `Skeleton`, `Sonner`.
**Mobile:** Stacked cards; child switcher in top bar; bottom nav highlights "Dashboard"; Pay button full-width.
**Desktop:** Grid 2-col (Payment + Results) / (Attendance + Announcements); child switcher in top bar.
**Interactions:** Child switcher → refetches all cards; Pay button → `/parent/fees`; View All → `/parent/academics`.

### `/parent/fees` — ParentFees.html
**shadcn/ui:** `Card` (Invoice detail: itemized `Table` — Tuition, Science Lab & ICT Levy, Exam & Stationery, Total Due, Due Date), `Button` (Pay ₦125,000 via Paystack — primary, full-width mobile), `Alert` (payment status: Pending/Success/Failed), `Button` (Download PDF Receipt — enabled after success), `Skeleton`.
**Mobile:** Single stacked card; Pay button sticky bottom until paid.
**Desktop:** Card centered max-w-2xl; Pay button in card footer.
**Interactions:** Pay → POST `/api/v1/payments/initialize` → redirect to Paystack; on return (callback) → poll `/api/v1/payments` → show receipt download; receipt → GET `/api/v1/payments/:id/receipt` → signed URL.

### `/parent/academics` — ParentAcademics.html
**shadcn/ui:** `Tabs` (Results & Report Card | Attendance History | Announcements), `Select` (Term), `DataTable`/`Card` (Results: Subject, CA1, CA2, Exam, Total, Grade, Position), `Button` (Download PDF Report Card — primary), `Calendar`/`Table` (Attendance: month view with Present/Absent/Late/Excused dots), `DataTable` (Announcements: Title, Date, Body preview), `Skeleton`, `Badge`.
**Mobile:** Tabs scroll; Results → stacked cards per subject; Attendance → month calendar with color dots; Announcements → card list.
**Desktop:** Full tables; Report Card download prominent.
**Interactions:** Term selector refetches tabs; Download Report Card → GET `/api/v1/report-cards/:id/download` → signed URL.

---

## 5. Student Screens (2 routes, StudentShell)

### `/student/dashboard` — StudentDashboard.html
**shadcn/ui:** `Card` (Attendance Rate: Progress circle + %), `Card` (Term Average: Grade letter + position), `Card` (Today's Timetable: list of periods with Subject, Teacher, Time), `Card` (Recent Announcements: title, date), `Button` (View My Report Card → `/student/academics`), `Skeleton`, `Sonner`.
**Mobile:** Stacked cards; bottom nav highlights "Home"; Report Card button full-width.
**Desktop:** Grid 2-col; top bar with avatar.
**Interactions:** Bottom nav: Home, Timetable, Results, Attendance, Profile → `/student/academics` (tabbed).

### `/student/academics` — StudentAcademics.html
**shadcn/ui:** `Tabs` (Timetable | My Results | My Attendance | My Profile).
**Timetable:** `DataTable`/Grid (Day × Period, read-only).
**My Results:** `Select` (Term), `DataTable` (Subject, CA1, CA2, Exam, Total, Grade, Position), `Button` (Download Report Card).
**My Attendance:** `Calendar`/`Table` (Month view, color dots).
**My Profile:** `Card` (Bio: name, admission #, class, DOB, guardian), `Button` (Download Report Card).
**Mobile:** Tabs scroll; each tab as cards/accordion; bottom nav.
**Desktop:** Full tables; profile card sidebar.
**Interactions:** Download Report Card → GET `/api/v1/report-cards/:id/download` → signed URL.

---

## 6. Cross-Cutting Components & Patterns

| Pattern | shadcn/ui Primitive | Notes |
|---------|---------------------|-------|
| Role-based shell | Layout components (Sidebar, TopBar, BottomNav) | `AdminShell`/`TeacherShell`/`ParentShell`/`StudentShell`; mobile bottom nav = `NavigationMenu` vertical on mobile, `Sidebar` on desktop |
| Data fetching | TanStack Query + `src/api/client.ts` | All transport in client; no hardcoded URLs |
| Forms | `react-hook-form` + `zod` + `Form`/`FormField`/`FormItem` | Validate on blur; inline errors |
| Loading | `Skeleton` matching layout | Every list/table/card |
| Empty state | `Card` + `Alert` + single `Button` action | "No students yet. Enroll one." |
| Error banner | `Alert` (destructive) + `Button` (Retry) | Dismissible |
| Offline indicator | Fixed bottom `Alert` (warning) "Reconnecting…" | Uses `navigator.onLine` + SW |
| Success toast | `Sonner` / `Toast` (top-right) | Auto-dismiss 3s |
| Confirm destructive | `AlertDialog` (shadcn) | "Deactivate student?" / "Delete?" |
| Multi-step | `Dialog` (desktop) / `Sheet` (mobile) + stepper | Surface-enter/exit tokens |
| PDF download | `Button` → fetch signed URL → `window.open` | Never blob in DB |
| Color-only status | Never — always `Badge` + text/icon | WCAG 2.1 AA |
| Touch targets | `Button` size `h-11` min (44px) | Mobile chips `min-w-[44px] h-[44px]` |
| Reduced motion | `@media (prefers-reduced-motion: reduce)` → `transition-none` | All `transition-*` wrapped |

---

## 7. Mobile vs Desktop Layout Summary

| Area | Mobile (<1024px) | Desktop (≥1024px) |
|------|------------------|-------------------|
| Navigation | Fixed bottom nav (64px, 4-5 icons) + top bar (hamburger, title, avatar) | Fixed left sidebar (240px, collapsible) + sticky top bar (64px, search, notifications, avatar) |
| Tables | Collapse to stacked single-column cards; no horizontal scroll | Full `DataTable` with hover, sort, pagination |
| Forms/Modals | `Sheet` (full-screen, swipeable) | `Dialog` (centered, max-w-2xl/3xl/4xl) |
| KPI / Dashboard | 1-col card stack | Grid (2-4 cols) |
| Charts | Full-width, simplified | Side-by-side with tables |
| Touch targets | ≥44px (all buttons, chips, tabs) | Standard (32px+); hover states |
| Sheets/Drawers | Full-screen bottom `Sheet` | Side `Drawer` (w-96) or `Dialog` |
| Tabs | Horizontal scroll (`TabsList` + `overflow-x-auto`) | Visible all, or `TabsTrigger` row |

---

## 8. Animation Token Mapping (Tailwind v4)

```css
/* In globals.css or tailwind config */
@theme {
  --duration-state-change: 120ms;
  --ease-state-change: ease-out;
  --duration-surface-enter: 200ms;
  --ease-surface-enter: cubic-bezier(0.2, 0, 0, 1);
  --duration-surface-exit: 150ms;
  --ease-surface-exit: cubic-bezier(0.3, 0, 1, 1);
}

/* Utility classes */
.transition-state { transition: all var(--duration-state-change) var(--ease-state-change); }
.transition-surface-enter { transition: all var(--duration-surface-enter) var(--ease-surface-enter); }
.transition-surface-exit { transition: all var(--duration-surface-exit) var(--ease-surface-exit); }

@media (prefers-reduced-motion: reduce) {
  .transition-state,
  .transition-surface-enter,
  .transition-surface-exit {
    transition: none !important;
    animation: none !important;
  }
}
```

**Usage:**
- Button hover/press, chip toggle, tab switch → `transition-state`
- Dialog/Sheet open, Toast enter, Multi-step next → `transition-surface-enter`
- Dialog/Sheet close, Toast exit, Alert dismiss → `transition-surface-exit`

---

## 9. File/Component Structure (apps/web)

```
apps/web/src/
├── components/
│   ├── ui/                    # shadcn/ui primitives (auto-generated)
│   ├── layout/
│   │   ├── AdminShell.tsx
│   │   ├── TeacherShell.tsx
│   │   ├── ParentShell.tsx
│   │   ├── StudentShell.tsx
│   │   ├── Sidebar.tsx
│   │   ├── TopBar.tsx
│   │   └── BottomNav.tsx
│   ├── auth/
│   │   ├── LoginForm.tsx
│   │   ├── ForgotPasswordForm.tsx
│   │   └── ResetPasswordForm.tsx
│   ├── admin/
│   │   ├── StudentsTable.tsx
│   │   ├── StudentEnrollSheet.tsx
│   │   ├── StudentProfileTabs.tsx
│   │   ├── TeachersClassesTabs.tsx
│   │   ├── FeesTabs.tsx
│   │   ├── ResultsTimetableTabs.tsx
│   │   └── AnnouncementsCompose.tsx
│   ├── teacher/
│   │   ├── AttendanceEntry.tsx
│   │   ├── GradesEntryGrid.tsx
│   │   └── ScheduleTabs.tsx
│   ├── parent/
│   │   ├── ChildSwitcher.tsx
│   │   ├── FeesInvoiceCard.tsx
│   │   └── AcademicsTabs.tsx
│   ├── student/
│   │   └── AcademicsTabs.tsx
│   └── shared/
│       ├── DataTable.tsx
│       ├── StatusBadge.tsx
│       ├── EmptyState.tsx
│       ├── ErrorBanner.tsx
│       ├── OfflineIndicator.tsx
│       └── PdfDownloadButton.tsx
├── hooks/
│   ├── useAuth.ts
│   ├── useRole.ts
│   └── useChildren.ts
├── lib/
│   ├── api/client.ts          # Single transport layer
│   ├── utils.ts               # cn(), formatCurrency(), formatDate()
│   └── validations/           # zod schemas per form
├── routes/
│   ├── admin.tsx
│   ├── teacher.tsx
│   ├── parent.tsx
│   ├── student.tsx
│   └── auth.tsx
└── app.tsx                    # Router + providers (QueryClient, Auth)
```

---

## 10. Color Token Mapping (Tailwind v4)

```css
@theme {
  --color-navy: #0F2A43;
  --color-on-navy: #FFFFFF;
  --color-emerald: #0E7C5A;
  --color-on-emerald: #FFFFFF;
  --color-amber: #F2A93B;
  --color-on-amber: #2A1800;
  --color-off-white: #F7F9FB;
  --color-slate-body: #1E293B;
  --color-slate-muted: #64748B;
  --color-primary: #0E7C5A;
  --color-primary-container: #D9F5EC;
  --color-secondary: #0F2A43;
  --color-secondary-container: #D0E4FF;
  --color-warning: #F2A93B;
  --color-warning-container: #FFEEDD;
  --color-error: #DC2626;
  --color-error-container: #FFEDEA;
  --color-surface: #FFFFFF;
  --color-on-surface: #1E293B;
  --color-surface-dim: #F7F9FB;
  --color-outline: #C3C6CE;
  --color-outline-variant: #E0E2EA;
}
```

**Semantic usage:**
- `bg-primary` / `text-on-primary` → Primary buttons, Paid/Present badges
- `bg-secondary` / `text-on-secondary` → Sidebar, headings
- `bg-warning` / `text-on-warning` → Pending/Partial/Late badges
- `bg-error` / `text-on-error` → Failed/Absent/Destructive
- `bg-surface` / `border-outline-variant` → Cards, inputs
- `bg-surface-dim` → App background

---

## 11. Typography Token Mapping (Tailwind v4)

```css
@theme {
  --font-sora: "Sora", sans-serif;
  --font-inter: "Inter", sans-serif;
  --text-display-lg: 36px/44px --font-sora -0.5px font-bold;
  --text-display-lg-mobile: 28px/36px --font-sora -0.25px font-bold;
  --text-headline-lg: 28px/36px --font-sora -0.25px font-bold;
  --text-headline-md: 22px/28px --font-sora -0.15px font-semibold;
  --text-headline-sm: 18px/24px --font-sora font-semibold;
  --text-title-lg: 16px/22px --font-inter font-semibold;
  --text-title-md: 15px/20px --font-inter font-semibold;
  --text-body-lg: 15px/22px --font-inter font-normal;
  --text-body-md: 14px/20px --font-inter font-normal;
  --text-label-lg: 14px/20px --font-inter font-medium;
  --text-label-md: 12px/16px --font-inter font-medium 0.1px;
  --text-label-sm: 12px/14px --font-inter font-semibold 0.2px;
}
```

**Usage:**
- Page titles → `text-headline-lg` (mobile `text-headline-md`)
- Card titles → `text-title-lg`
- Table headers → `text-label-md uppercase tracking-wider`
- Body copy → `text-body-md`
- Form labels → `text-label-md`
- Numeric/financial → `font-sora tabular-nums` (e.g. `text-body-lg font-sora tabular-nums`)

---

## 12. Spacing & Radius Tokens (Tailwind v4)

```css
@theme {
  --spacing-xs: 4px;
  --spacing-sm: 8px;
  --spacing-md: 12px;
  --spacing-lg: 16px;  /* p-4 mobile */
  --spacing-xl: 20px;  /* p-5 desktop */
  --spacing-2xl: 24px;
  --spacing-3xl: 32px;
  --spacing-section: 40px;

  --radius-sm: 4px;
  --radius-md: 6px;    /* inputs, buttons */
  --radius-lg: 10px;
  --radius-xl: 12px;   /* cards, modals */
  --radius-2xl: 16px;
  --radius-full: 9999px; /* badges, avatars */
}
```

**Usage:**
- Card padding: `p-4 md:p-5` (16px mobile, 20px desktop)
- Input/Button radius: `rounded-md` (6px)
- Card/Modal radius: `rounded-xl` (12px)
- Badge/Avatar: `rounded-full`

---

This document is the single source for frontend implementation. Every screen, component, route, and token is derived from the Stitch reference and design system. No invention — only translation.