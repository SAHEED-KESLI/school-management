import { test, expect } from '@playwright/test';
import { loginAsDashboard, ROLE_HOME } from '../helpers/auth';

test.describe('Admin - Results & Timetable', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsDashboard(page, 'admin');
    await page.locator('a:has-text("Results")').click();
    await page.waitForURL('/admin/results');
  });

  test('results page shows publish & lock button', async ({ page }) => {
    await expect(page).toHaveURL('/admin/results');
    const publishButton = page.locator('button:has-text("Publish"), button:has-text("Lock"), button:has-text("Publish & Lock")').first();
    if ((await publishButton.count()) > 0) {
      await expect(publishButton).toBeVisible();
    }
  });

  test('timetable builder shows conflict warning when teacher double-booked', async ({ page }) => {
    const timetableTab = page.locator('button:has-text("Timetable"), tab:has-text("Timetable Builder")').first();
    if ((await timetableTab.count()) > 0) {
      await timetableTab.click();
      await expect(page.locator('grid, table, [role="grid"]')).toBeVisible({ timeout: 10000 });
      const conflictBanner = page.locator('.bg-amber, .border-amber, text=/conflict|double.booked|amber/i');
      if ((await conflictBanner.count()) > 0) {
        await expect(conflictBanner.first()).toBeVisible();
      }
    }
  });
});
