---
name: "Lighthouse Schools Design System"
description: "Trustworthy, calm, mobile-first school management design system for Lighthouse Schools in Lagos, Nigeria."
---

## Overview

Lighthouse Schools is a logged-in web application for a single K-12 school in Lagos, Nigeria, serving four distinct roles: Admins (5), Teachers (30), Students (500), and Parents (~500). The interface must feel safe for financial transactions (Paystack school fee payments) and private for academic records and staff salaries, while remaining fast and legible on budget Android phones over slow data connections.

The design follows a **Corporate / Modern** minimalism: generous whitespace, a restrained navy-and-emerald palette, crisp hairline borders, and whisper-soft card elevation. No heavy gradients, no glassmorphism, and no decorative text shadows.

## Colors

The palette pairs deep **Navy** (`#0F2A43`) for institutional authority and navigation surfaces with **Emerald** (`#0E7C5A`) for primary actions and verified/paid states, set against a calm **Off-white** (`#F7F9FB`) canvas.

- **Primary (Emerald `#0E7C5A`):** Primary action buttons, active states, "Paid" and "Present" indicators.
- **Secondary (Navy `#0F2A43`):** Brand identity, desktop sidebar navigation, primary headings, and high-trust headers.
- **Warning (Amber `#F2A93B`):** Attention states, "Pending", "Partial", and "Late" indicators.
- **Error (Red `#DC2626`):** Destructive actions, "Failed", "Absent", and "Overdue" indicators.
- **Neutrals (Off-white `#F7F9FB` & Slate `#1E293B` / `#64748B`):** App background, crisp white card surfaces, and high-contrast readable text.

Status colors are always paired with text labels or icons—never rely on color alone.

```yaml
colors:
  navy: "#0F2A43"
  on-navy: "#FFFFFF"
  emerald: "#0E7C5A"
  on-emerald: "#FFFFFF"
  amber: "#F2A93B"
  on-amber: "#2A1800"
  off-white: "#F7F9FB"
  slate-body: "#1E293B"
  slate-muted: "#64748B"
  primary: "#0E7C5A"
  on-primary: "#FFFFFF"
  primary-container: "#D9F5EC"
  on-primary-container: "#002115"
  secondary: "#0F2A43"
  on-secondary: "#FFFFFF"
  secondary-container: "#D0E4FF"
  on-secondary-container: "#001D35"
  warning: "#F2A93B"
  on-warning: "#2A1800"
  warning-container: "#FFEEDD"
  on-warning-container: "#452B00"
  error: "#DC2626"
  on-error: "#FFFFFF"
  error-container: "#FFEDEA"
  on-error-container: "#410002"
  surface: "#FFFFFF"
  on-surface: "#1E293B"
  surface-dim: "#F7F9FB"
  surface-container: "#EEF1F8"
  on-surface-variant: "#64748B"
  outline: "#C3C6CE"
  outline-variant: "#E0E2EA"
```

## Typography

**Sora** handles display headings, page titles, and financial/academic numerals (`tabular-nums`), giving metrics and Naira (`₦`) amounts crisp authority. **Inter** handles all body copy, form labels, table cells, and navigation items for maximum legibility at small sizes on low-resolution Android screens.

```yaml
typography:
  display-lg:
    fontFamily: "Sora"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Sora"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Sora"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Sora"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.15px
  headline-sm:
    fontFamily: "Sora"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  title-md:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.2px
```

## Layout & Spacing

Designed **mobile-first** for 360px–390px Android viewports and expanding cleanly to desktop (`≥1024px`).

- **Desktop (`≥1024px`):** Fixed left Navy sidebar (`240px`, collapsible, icon + label pairs) and sticky top bar (`64px`, page title, global search, notification bell, user avatar + role chip). Main content sits in a centered `max-w-[1200px]` grid.
- **Mobile (`<1024px`):** Top app bar with page title, hamburger menu, and user avatar; fixed bottom navigation bar (`64px`, 4–5 primary destinations) with ≥44px touch targets. Data tables collapse into stacked single-column cards—never force horizontal scroll.
- **Spacing Scale:** Strict 4px base unit. Card internal padding is `16px` (`p-4`) on mobile and `20px` (`p-5`) on desktop.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 20px
  2xl: 24px
  3xl: 32px
  section: 40px
```

## Elevation & Depth

Surface hierarchy relies on clear tonal separation (`#F7F9FB` app background vs `#FFFFFF` cards) paired with `1px` hairline borders (`outline-variant` `#E0E2EA`) and whisper-soft card shadows (`0 1px 3px rgba(15, 42, 67, 0.06)`). Inputs and data tables remain flat with hairline borders. Never use heavy drop shadows, glassmorphism (`backdrop-blur`), or decorative text shadows.

## Shapes

- **Cards & Panels:** `rounded-xl` (`12px`) for containers, KPI tiles, and modals.
- **Inputs & Buttons:** `rounded-md` (`6px`) for form controls, primary/secondary buttons, and action chips.
- **Badges, Tags & Avatars:** `rounded-full` (`9999px`) for status chips, role pills, and user avatars.

```yaml
rounded:
  sm: 4px
  md: 6px
  DEFAULT: 8px
  lg: 10px
  xl: 12px
  2xl: 16px
  full: 9999px
```

## Motion & Micro-interaction

Motion is brisk and functional so the app feels responsive even on budget devices. No decorative loops or layout-thrashing animations.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone:** Trustworthy, calm, and efficient. Clear, plain English suited to Lagos school administrators, teachers, parents, and students.
- **Capitalisation:** Sentence case for headings, buttons, and form labels; Title Case only for proper nouns (e.g., "Lighthouse Schools", "JSS 2A", "Paystack").
- **Action Labels:** Specific verb-first labels (`Pay ₦85,000 via Paystack`, `Save Attendance`, `Download Report Card`, `Generate Invoices`)—never vague labels like `Submit` or `OK`.
- **Numbers & Currency:** Nigerian Naira formatted with `₦` and comma separators (`₦125,000`), tabular numerals (`tabular-nums`), and clear dates (`18 Dec 2026`).
- **Global States:** Every data view supports calm, informative empty states with a single next action, shimmer skeletons during loading, clear retry banners on error, and subtle "Reconnecting…" indicators for slow networks.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
