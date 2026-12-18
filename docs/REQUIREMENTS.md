# Lighthouse Schools — Requirements Specification

**Source of truth:** `design/stitch-reference/` (Real Stitch HTML download from Google Stitch, Lighthouse Schools, 19 screens).
**Status:** Design reference only — do NOT copy HTML into `apps/web`. Rebuild in Vite + React + Tailwind v4 + shadcn/ui.
**Roles (4):** Admin, Teacher, Student, Parent

---

## 1. Functional Requirements (FR)

### FR-1: Authentication & Role Routing
| ID | Requirement | Roles | Screen |
|----|-------------|-------|--------|
| FR-1.1 | Email/password login with inline validation on blur; password visibility toggle | All | Login |
| FR-1.2 | Post-login redirect by role: Admin → Admin Dashboard, Teacher → Teacher Dashboard, Parent → Parent Dashboard, Student → Student Dashboard | All | Login |
| FR-1.3 | Forgot password: send reset link → 6-digit OTP → new password → return to sign in | All | Forgot Password |
| FR-1.4 | Every endpoint/screen must check user role (admin, teacher, student, parent) before rendering or returning data | All | All |
| FR-1.5 | Shared notifications, 404 error, and access-denied states with "Mark all read", "Go to Dashboard", "Return Home" | All | Notifications & Errors |

### FR-2: Admin Journey
| ID | Requirement | Roles | Screen |
|----|-------------|-------|--------|
| FR-2.1 | Dashboard with sidebar navigation to Students, Teachers & Classes, Fees & Payments, Results & Timetable, Announcements | Admin | Admin Dashboard |
| FR-2.2 | Enroll Student via 3-step modal/sheet: Step 1 Bio, Step 2 Class & Parent Link, Step 3 Review & Save; search + class filter live on student rows | Admin | Students |
| FR-2.3 | Student Profile with 4 tabs (Overview, Attendance, Results, Fees) + Deactivate Student (destructive, with confirmation) | Admin | Students |
| FR-2.4 | Teachers tab (staff directory) + Classes & Subjects tab (class-subject assignment matrix); Add Teacher with **private Salary (₦)** field (masked by default, reveal toggle) + subject/class assignment; Create Class / Assign Class Teacher & Subject Teachers per arm (e.g., JSS 2A) | Admin | Teachers & Classes |
| FR-2.5 | Fee Items | Invoices | Payments & Receipts tabs; Generate Term Invoices (batch-create for selected class & term) with confirmation toast; View Receipt on Paid row → printable/downloadable PDF Receipt drawer | Admin | Fees & Payments |
| FR-2.6 | Results Review & Publish tab + Timetable Builder tab; **Publish & Lock Results** locks term scores and enables Generate PDF Report Cards | Admin | Results & Timetable |
| FR-2.7 | Timetable Builder: interactive period grid with **Conflict Warning** (Amber banner) when a teacher is double-booked; Save Timetable primary button | Admin | Results & Timetable |
| FR-2.8 | Announcements: Audience Selector (Whole School | Parents Only | Specific Class) updating recipient count chip; Publish Announcement prepends to Sent History + success toast | Admin | Announcements |

### FR-3: Teacher Journey
| ID | Requirement | Roles | Screen |
|----|-------------|-------|--------|
| FR-3.1 | Dashboard quick actions: Mark Attendance, Enter Scores; Profile tab/avatar showing **teacher's own salary only** (eye toggle); never shows other teachers' salaries | Teacher | Teacher Dashboard |
| FR-3.2 | Attendance Entry: Class & Date native pickers load class roster; One-tap status chips (Present | Absent | Late | Excused), ≥44px touch targets, instant color feedback; Mark all Present; Submit Attendance with confirmation toast | Teacher | Attendance Entry |
| FR-3.3 | Grades Entry: Class / Subject / Term selectors load student score grid; CA1 (20) + CA2 (20) + Exam (60) inputs auto-compute Total (100), Grade (A–F), Position live; Save Draft (secondary) / Submit for Approval (primary) | Teacher | Grades Entry |
| FR-3.4 | Teacher Schedule: My Timetable (read-only weekly) + Class Announcements (compose for own class parents) tabs | Teacher | Teacher Timetable & Announcements |

### FR-4: Parent Journey
| ID | Requirement | Roles | Screen |
|----|-------------|-------|--------|
| FR-4.1 | Dashboard: Child Switcher between linked children; Pay ₦... Now primary → Fees; View Results / Attendance cards → Academics | Parent | Parent Dashboard |
| FR-4.2 | Fees: Pay ₦... via Paystack primary → Paystack success screen with transaction reference + Download PDF Receipt | Parent | Parent Fees (Paystack) |
| FR-4.3 | Academics: Tabs (Results & Report Card | Attendance History | Announcements); Term selector; subject grades table/cards; Download PDF Report Card (primary); monthly attendance calendar/history | Parent | Parent Academics |

### FR-5: Student Journey
| ID | Requirement | Roles | Screen |
|----|-------------|-------|--------|
| FR-5.1 | Dashboard: Today's Timetable preview, Latest Results summary, Attendance Rate, Recent Announcements; Bottom Nav: Home | Timetable | Results | Attendance | Profile | Student | Student Dashboard |
| FR-5.2 | Academics: Tabs (Timetable | My Results | My Attendance | My Profile); read-only views; Download Report Card (PDF) | Student | Student Academics |

### FR-6: Grades Workflow & Calculation (Backend-enforced)
| ID | Requirement |
|----|-------------|
| FR-6.1 | Grade status lifecycle: **draft → submitted → published → locked**. Once locked, teacher cannot edit. |
| FR-6.2 | Grade math (backend-calculated): CA1(20) + CA2(20) + Exam(60) = Total(100) → Grade (A–F) → Position. |
| FR-6.3 | Publish & Lock action (Admin only) locks term scores and enables Generate PDF Report Cards. |

### FR-7: Attendance
| ID | Requirement |
|----|-------------|
| FR-7.1 | Attendance statuses ONLY: Present | Absent | Late | Excused. No other values allowed. |
| FR-7.2 | Teacher submits per class per day; one-tap chips with ≥44px touch targets. |

### FR-8: Fees & Payments (Paystack)
| ID | Requirement |
|----|-------------|
| FR-8.1 | Parent pays school fees via Paystack; success screen shows transaction reference. |
| FR-8.2 | **Never mark payment paid before Paystack webhook verification.** |
| FR-8.3 | `payments.reference` must be UNIQUE. |
| FR-8.4 | Download PDF Receipt after successful payment. |

### FR-9: Timetable Conflict
| ID | Requirement |
|----|-------------|
| FR-9.1 | Timetable Builder shows Amber Conflict Warning banner when a teacher is double-booked (same period, same day). |

### FR-10: Salary Privacy
| ID | Requirement |
|----|-------------|
| FR-10.1 | Teacher sees ONLY own salary, never other teachers' salaries. Never return salary in teacher list API. |
| FR-10.2 | Salary field masked by default with reveal toggle on Add Teacher / Teacher Profile. |

### FR-11: Animation & Motion Tokens
| ID | Token | Duration | Timing | Usage |
|----|-------|----------|--------|-------|
| FR-11.1 | state-change | 120ms | ease-out | Button hover, active press (scale 0.99), focus ring, attendance chip toggle, tab selection |
| FR-11.2 | surface-enter | 200ms | cubic-bezier(0.2,0,0,1) | Mobile bottom sheets, modal dialogs, toasts, multi-step form transitions |
| FR-11.3 | surface-exit | 150ms | cubic-bezier(0.3,0,1,1) | Dismissing modals, toasts, alert banners |
| FR-11.4 | reduced-motion | — | — | Respect `prefers-reduced-motion: reduce`; no layout-thrashing |

---

## 2. Non-Functional Requirements (NFR)

| ID | Category | Requirement |
|----|----------|-------------|
| NFR-1 | Performance | Fast and legible on budget Android phones over slow data connections; shimmer skeletons during loading; subtle "Reconnecting…" on slow networks. |
| NFR-2 | Responsive | Mobile-first (360–390px Android); Desktop ≥1024px with fixed left Navy sidebar (240px) + sticky top bar (64px). Mobile uses fixed bottom nav (64px). Data tables collapse into stacked single-column cards (no horizontal scroll). |
| NFR-3 | Accessibility | Touch targets ≥44px; status colors always paired with text labels or icons (never color alone); focus-visible ring (ring-2 ring-primary); sentence case labels. |
| NFR-4 | Security | Never commit .env/keys/secrets; role check on every endpoint; payments.reference UNIQUE; salary never in teacher list; Paystack webhook verification before marking paid. |
| NFR-5 | Database | PostgreSQL 16 only. Never SQLite. |
| NFR-6 | API | /api/v1/ + /health + OpenAPI. Envelope: `{ success, message, data }`. |
| NFR-7 | Currency/Format | Nigerian Naira `₦` with comma separators (`₦125,000`); tabular numerals; dates `18 Dec 2026`. |

---

## 3. Screen Inventory (19 screens across 4 roles + shared)

**Auth & Shared (3):** Login, Forgot Password, Notifications & Errors (404 / Access Denied)

**Admin (6):** Admin Dashboard, Students, Teachers & Classes, Fees & Payments, Results & Timetable, Announcements

**Teacher (4):** Teacher Dashboard, Attendance Entry, Grades Entry, Teacher Timetable & Announcements

**Parent (3):** Parent Dashboard, Parent Fees (Paystack), Parent Academics

**Student (3):** Student Dashboard, Student Academics

---

## 4. Out of Scope
- Copying Stitch HTML into `apps/web` (reference only).
- Node/Express, Supabase, Firebase, Mongo, Next.js, SQLite.
- Storing files in DB (only keys/URLs).
- Marking payment paid before Paystack webhook verification.
