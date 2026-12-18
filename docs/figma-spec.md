# Lighthouse Schools - Figma / Canva Spec - SAME AS STITCH, DO NOT TREAT AS DIFFERENT DESIGN

Figma / Canva Link: [https://stitch.google.com/u/1/projects/10775088019127729204?pli=1]
Stitch Link: [https://stitch.google.com/u/1/projects/10775088019127729204?pli=1]
Status: APPROVED v1 - This spec + Stitch spec are identical. If they disagree, Figma wins for VISUAL, Stitch wins for INTERACTION.

Brand: Navy #0F2A4A, Emerald #10B981, Amber #F59E0B, BG #F8FAFC, Font Inter
Tokens: 120ms state change, 200ms surface enter, 150ms surface exit, prefers-reduced-motion

# Lighthouse Schools — Full UX Journey & Prototype Specification

This specification maps every screen, button interaction, navigation target, state transition, and micro-animation across all four roles (**Admin**, **Teacher**, **Parent**, **Student**) and **Shared** views.

---

## Global Micro-Animation & Transition Tokens

- **Interactive State Change (`duration-state-change ease-state-change` — `120ms ease-out`):** Button hover, active press (`active:scale-[0.99]`), focus-visible ring (`ring-2 ring-primary`), attendance chip toggle, and tab selection.
- **Surface Enter (`duration-surface-enter ease-surface-enter` — `200ms cubic-bezier(0.2, 0, 0, 1)`):** Mobile bottom sheets, modal dialogs, toast notifications, and multi-step form transitions.
- **Surface Exit (`duration-surface-exit ease-surface-exit` — `150ms cubic-bezier(0.3, 0, 1, 1)`):** Dismissing modals, toasts, and alert banners.
- **Reduced Motion:** All transitions respect `prefers-reduced-motion: reduce`. No layout-thrashing animations.

---

## 1. Authentication & Shared Screens

### `Login.html` (`screens/auth-login/Login.html`)

- **Email / Password inputs:** Inline validation on blur; `focus-visible:ring-2 focus-visible:ring-primary`.
- **Eye icon button (`Toggle password visibility`):** Toggles `type="password"` ↔ `type="text"` (`120ms ease-out`).
- **`Forgot password?` link:** Navigates to `../auth-forgot-password/ForgotPassword.html`.
- **`Sign in to Lighthouse` (Primary):** Shows inline spinner (`Signing in…`), disables button, then routes by role:
  - Admin → `../admin-dashboard/AdminDashboard.html`
  - Teacher → `../teacher-dashboard/TeacherDashboard.html`
  - Parent → `../parent-dashboard/ParentDashboard.html`
  - Student → `../student-dashboard/StudentDashboard.html`

### `ForgotPassword.html` (`screens/auth-forgot-password/ForgotPassword.html`)

- **`Send Reset Link` (Primary):** Transitions from Request Email step → Check Inbox / Enter 6-digit OTP & New Password step (`200ms` surface enter).
- **`Reset Password` (Primary):** Validates password match, displays success banner, and offers `Return to Sign In` → `../auth-login/Login.html`.

### `NotificationsAndErrors.html` (`screens/shared-states/NotificationsAndErrors.html`)

- **Segment tabs (`Notifications` | `404 Error` | `Access Denied`):** Switches active panel (`120ms`).
- **`Mark all read` (Secondary):** Clears unread badge dots across notifications.
- **`Go to Dashboard` / `Return Home` (Primary):** Routes user back to their role's dashboard.

---

## 2. Admin Journey (Desktop Sidebar + Mobile Bottom Nav)

### `AdminDashboard.html` (`screens/admin-dashboard/AdminDashboard.html`)

- **Sidebar links:** Navigate directly to `Students.html`, `TeachersAndClasses.html`, `FeesAndPayments.html`, `ResultsAndTimetable.html`, `Announcements.html`.
- **Notification Bell (Icon button):** Navigates to `../shared-states/NotificationsAndErrors.html`.
- **`Enroll Student` (Primary):** Navigates to `../admin-students/Students.html` (opens Multi-step Create drawer).
- **`Send Announcement` (Secondary):** Navigates to `../admin-announcements/Announcements.html`.
- **`View all payments` link:** Navigates to `../admin-fees-payments/FeesAndPayments.html`.

### `Students.html` (`screens/admin-students/Students.html`)

- **Search & Class Filter:** Live filters student rows/cards (`120ms`).
- **`Enroll Student` (Primary):** Opens 3-step Create Student modal/sheet (Step 1: Bio, Step 2: Class & Parent Link, Step 3: Review & Save).
- **Student Row / `View Profile`:** Opens Student Profile view with 4 tabs (`Overview` | `Attendance` | `Results` | `Fees`) and `Deactivate Student` (Destructive) with confirmation.

### `TeachersAndClasses.html` (`screens/admin-teachers-classes/TeachersAndClasses.html`)

- **View Tabs (`Teachers` | `Classes & Subjects`):** Switches between staff directory and class-subject assignment matrix.
- **`Add Teacher` (Primary):** Opens Create Teacher modal with **private Salary (₦)** field (masked by default with reveal toggle) + subject/class assignment.
- **`Create Class` / `Assign Teacher`:** Assigns Class Teacher and Subject Teachers per arm (e.g., JSS 2A).

### `FeesAndPayments.html` (`screens/admin-fees-payments/FeesAndPayments.html`)

- **Tabs (`Fee Items` | `Invoices` | `Payments & Receipts`):**
- **`Generate Term Invoices` (Primary):** Batch-creates invoices for selected class & term with confirmation toast.
- **`View Receipt` on any Paid row:** Opens Payment Detail & printable/downloadable PDF Receipt drawer.

### `ResultsAndTimetable.html` (`screens/admin-results-timetable/ResultsAndTimetable.html`)

- **Tabs (`Results Review & Publish` | `Timetable Builder`):**
- **`Publish & Lock Results` (Primary):** Locks term scores and enables **Generate PDF Report Cards** action.
- **Timetable Builder:** Interactive period grid with **Conflict Warning** banner (Amber) when a teacher is double-booked, plus `Save Timetable` primary button.

### `Announcements.html` (`screens/admin-announcements/Announcements.html`)

- **Audience Selector (`Whole School` | `Parents Only` | `Specific Class`):** Updates recipient count chip dynamically.
- **`Publish Announcement` (Primary):** Prepends new announcement to the Sent History list and triggers success toast.

---

## 3. Teacher Journey (Mobile-First 360px+ & Desktop Responsive)

### `TeacherDashboard.html` (`screens/teacher-dashboard/TeacherDashboard.html`)

- **`Mark Attendance` (Primary Quick Action):** Navigates to `../teacher-attendance/AttendanceEntry.html`.
- **`Enter Scores` (Secondary Quick Action):** Navigates to `../teacher-grades/GradesEntry.html`.
- **Profile Tab / Avatar:** Shows Teacher's own details and **private own salary** (with eye toggle; never shows other teachers' salaries).

### `AttendanceEntry.html` (`screens/teacher-attendance/AttendanceEntry.html`)

- **Class & Date native pickers:** Loads class roster.
- **One-Tap Status Chips (`Present` | `Absent` | `Late` | `Excused`):** ≥44px touch targets, instant Emerald/Red/Amber/Slate feedback (`120ms`).
- **`Mark all Present`:** Sets all rows to Present in one tap.
- **`Submit Attendance` (Primary):** Displays confirmation toast.

### `GradesEntry.html` (`screens/teacher-grades/GradesEntry.html`)

- **Class / Subject / Term selectors:** Loads student score grid.
- **CA1 (20) + CA2 (20) + Exam (60) inputs:** Auto-computes Total (100), Grade (A–F), and Position live.
- **`Save Draft` (Secondary) / `Submit for Approval` (Primary):** Saves locally or submits to Admin for review.

### `TeacherSchedule.html` (`screens/teacher-schedule/TeacherSchedule.html`)

- **Tabs (`My Timetable` | `Class Announcements`):** Read-only weekly schedule + compose announcement for own class parents.

---

## 4. Parent Journey (Mobile-First & Paystack)

### `ParentDashboard.html` (`screens/parent-dashboard/ParentDashboard.html`)

- **Child Switcher:** Switches between linked children (e.g., Folake Balogun, JSS 2A).
- **`Pay ₦125,000 Now` (Primary):** Navigates to `../parent-fees/ParentFees.html`.
- **`View Results` / `Attendance` cards:** Navigates to `../parent-academics/ParentAcademics.html`.

### `ParentFees.html` (`screens/parent-fees/ParentFees.html`)

- **`Pay ₦125,000 via Paystack` (Primary):** Transitions to Paystack Payment Success screen with transaction reference and **`Download PDF Receipt`** button.

### `ParentAcademics.html` (`screens/parent-academics/ParentAcademics.html`)

- **Tabs (`Results & Report Card` | `Attendance History` | `Announcements`):** Term selector, subject grades table/cards, **`Download PDF Report Card`** (Primary), and monthly attendance calendar/history.

---

## 5. Student Journey (Read-Only Personal Portal)

### `StudentDashboard.html` (`screens/student-dashboard/StudentDashboard.html`)

- **Today's Timetable preview, Latest Results summary, Attendance Rate, Recent Announcements.**
- **Bottom Nav:** `Home`, `Timetable`, `Results`, `Attendance`, `Profile` → `../student-academics/StudentAcademics.html`.

### `StudentAcademics.html` (`screens/student-academics/StudentAcademics.html`)

- **Tabs (`Timetable` | `My Results` | `My Attendance` | `My Profile`):** Read-only views plus **`Download Report Card (PDF)`**.
