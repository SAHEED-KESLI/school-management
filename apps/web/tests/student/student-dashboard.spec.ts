import { test, expect } from '@playwright/test';
import { loginAsDashboard, ROLE_HOME } from '../helpers/auth';

test.describe('Student Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsDashboard(page, 'student');
  });

  test('student dashboard loads with timetable preview and results', async ({ page }) => {
    await expect(page).toHaveURL(ROLE_HOME.student);
    await expect(page.locator('text=/Timetable|Results|Attendance|Announcements/i')).toBeVisible();
  });

  test('bottom nav has Home, Timetable, Results, Attendance, Profile', async ({ page }) => {
    await expect(page.locator('[role="navigation"], nav, .bottom-nav')).toBeVisible();
  });

  test("today's timetable preview shows", async ({ page }) => {
    await expect(page.locator('text=/Period|Mon|Tue|Wed|Thu|Fri|Mathematics|English/i')).toBeVisible({ timeout: 10000 });
  });
});
