# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: admin\student-enrollment.spec.ts >> Admin - Student Enrollment (3-Step) >> opens enrollment modal and completes 3-step flow
- Location: apps\web\tests\admin\student-enrollment.spec.ts:11:3

# Error details

```
Error: locator.click: Error: strict mode violation: locator('a:has-text("Students")') resolved to 2 elements:
    1) <a data-discover="true" href="/admin/students" class="transition-state relative flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-emerald text-white/70 hover:bg-white/10 hover:text-white">…</a> aka getByRole('link', { name: 'Students' })
    2) <a data-discover="true" href="/admin/students" class="transition-state relative flex min-h-16 w-full flex-col items-center justify-center gap-1 px-1 text-[11px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring text-muted-foreground hover:text-navy">…</a> aka getByLabel('Mobile navigation').locator('a').filter({ hasText: 'Students' })

Call log:
  - waiting for locator('a:has-text("Students")')

```

# Page snapshot

```yaml
- generic [ref=f1e3]:
  - complementary "Primary navigation" [ref=f1e5]:
    - link "Lighthouse Schools home" [ref=f1e7] [cursor=pointer]:
      - /url: /
      - generic [ref=f1e14]:
        - generic [ref=f1e15]: Lighthouse
        - generic [ref=f1e16]: Lagos • Term 1
    - navigation [ref=f1e17]:
      - link "Dashboard" [ref=f1e18] [cursor=pointer]:
        - /url: ""
      - link "Students" [ref=f1e26] [cursor=pointer]:
        - /url: /admin/students
      - link "Teachers & Classes" [ref=f1e33] [cursor=pointer]:
        - /url: /admin/teachers
      - link "Fees & Paystack" [ref=f1e38] [cursor=pointer]:
        - /url: /admin/fees
      - link "Results & Timetable" [ref=f1e43] [cursor=pointer]:
        - /url: /admin/results
      - link "Announcements" [ref=f1e49] [cursor=pointer]:
        - /url: /admin/announcements
      - link "Invitations" [ref=f1e54] [cursor=pointer]:
        - /url: /admin/invitations
      - link "Approvals" [ref=f1e61] [cursor=pointer]:
        - /url: /admin/approvals
    - generic [ref=f1e67]:
      - generic [ref=f1e68]:
        - generic [ref=f1e69]: AD
        - generic [ref=f1e71]:
          - paragraph [ref=f1e72]: admin
          - paragraph [ref=f1e73]: Admin
      - button "Switch Role / Sign Out" [ref=f1e74]
  - generic [ref=f1e78]:
    - banner [ref=f1e79]:
      - generic [ref=f1e81]:
        - paragraph [ref=f1e82]: Admin Dashboard
        - paragraph [ref=f1e83]: Admin Portal · 2026/2027 Academic Session · First Term
      - generic [ref=f1e84]:
        - generic [ref=f1e85]: 2026/2027 · Term 1
        - link "Notifications" [ref=f1e87] [cursor=pointer]:
          - /url: /notifications
        - button "Account menu" [ref=f1e91]:
          - generic [ref=f1e92]: AD
          - generic [ref=f1e94]:
            - generic [ref=f1e95]: admin
            - generic [ref=f1e96]: Admin
    - main [ref=f1e97]:
      - generic "Loading content" [ref=f1e98]
```

# Test source

```ts
  1  | import { test, expect } from '@playwright/test';
  2  | import { loginAsDashboard, ROLE_HOME } from '../helpers/auth';
  3  | 
  4  | test.describe('Admin - Student Enrollment (3-Step)', () => {
  5  |   test.beforeEach(async ({ page }) => {
  6  |     await loginAsDashboard(page, 'admin');
> 7  |     await page.locator('a:has-text("Students")').click();
     |                                                  ^ Error: locator.click: Error: strict mode violation: locator('a:has-text("Students")') resolved to 2 elements:
  8  |     await page.waitForURL('/admin/students');
  9  |   });
  10 | 
  11 |   test('opens enrollment modal and completes 3-step flow', async ({ page }) => {
  12 |     const addButton = page.locator('button:has-text("Enroll"), button:has-text("Add Student"), button:has-text("+")').first();
  13 |     await expect(addButton).toBeVisible();
  14 |     await addButton.click();
  15 | 
  16 |     await expect(page.locator('text=/Bio|Personal|Student Details/i')).toBeVisible();
  17 |     await page.locator('input[name="firstName"], input[placeholder*="First"]').fill('Zainab');
  18 |     await page.locator('input[name="lastName"], input[placeholder*="Last"]').fill('Adebayo');
  19 |     await page.locator('button:has-text("Next"), button:has-text("Continue")').click();
  20 | 
  21 |     await expect(page.locator('text=/Class|Parent/i')).toBeVisible();
  22 |     await page.locator('select, [role="combobox"]').first().selectOption({ label: /JSS/ });
  23 |     await page.locator('input[name="parentName"], input[placeholder*="Parent"]').fill('Mrs. Adebayo');
  24 |     await page.locator('input[name="parentPhone"]').fill('08012345678');
  25 |     await page.locator('input[name="parentEmail"]').fill('adebayo.parent@lighthouse.ng');
  26 |     await page.locator('button:has-text("Next"), button:has-text("Continue")').click();
  27 | 
  28 |     await expect(page.locator('text=/Review|Confirm|Save/i')).toBeVisible();
  29 |     await expect(page.locator('text=Zainab Adebayo')).toBeVisible();
  30 |     await page.locator('button:has-text("Save"), button:has-text("Enroll")').click();
  31 | 
  32 |     await expect(page.locator('.toast, [role="status"], text=/success|enrolled|saved/i')).toBeVisible({ timeout: 10000 });
  33 |   });
  34 | 
  35 |   test('search and class filter work on student list', async ({ page }) => {
  36 |     await expect(page.locator('input[type="search"], input[placeholder*="search"], [role="searchbox"]')).toBeVisible({ timeout: 10000 });
  37 |     const search = page.locator('input[type="search"], input[placeholder*="search"], [role="searchbox"]').first();
  38 |     await search.fill('Zainab');
  39 |     await page.waitForTimeout(500);
  40 |   });
  41 | });
  42 | 
```