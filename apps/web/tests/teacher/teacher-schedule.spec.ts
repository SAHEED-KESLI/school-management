import { test, expect } from '@playwright/test';
import { loginAsDashboard, ROLE_HOME } from '../helpers/auth';

test.describe('Teacher - Schedule & Announcements', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsDashboard(page, 'teacher');
    await page.locator('a:has-text("Schedule"), a:has-text("Timetable")').click();
    await page.waitForURL('/teacher/schedule');
  });

  test('teacher schedule page loads with timetable and announcements tabs', async ({ page }) => {
    await expect(page).toHaveURL('/teacher/schedule');
    await expect(page.locator('text=/Timetable|Announcements/i')).toBeVisible();
  });

  test('my timetable shows read-only weekly grid', async ({ page }) => {
    await expect(page.locator('table, grid, text=/Mon|Tue|Wed|Thu|Fri|Period/i')).toBeVisible({ timeout: 10000 });
  });

  test('class announcements compose tab works', async ({ page }) => {
    const announcementsTab = page.locator('tab:has-text("Announcements"), button:has-text("Announcements")').first();
    if ((await announcementsTab.count()) > 0) {
      await announcementsTab.click();
      await expect(page.locator('textarea, text=/compose|announcement|class/i')).toBeVisible({ timeout: 10000 });
    }
  });
});
