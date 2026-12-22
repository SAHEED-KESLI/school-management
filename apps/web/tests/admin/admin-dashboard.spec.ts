import { test, expect } from '@playwright/test';
import { loginAsDashboard, ROLE_HOME } from '../helpers/auth';

test.describe('Admin Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsDashboard(page, 'admin');
  });

  test('admin dashboard loads with KPI tiles and sidebar navigation', async ({ page }) => {
    await expect(page).toHaveURL(ROLE_HOME.admin);
    await expect(page.locator('text=/Students|Teachers|Fees|Results|Announcements/i')).toBeVisible();
    await expect(page.locator('[role="navigation"], aside, nav')).toBeVisible();
  });

  test('navigates to Students page from dashboard', async ({ page }) => {
    await page.locator('a:has-text("Students"), nav a:has-text("Students")').click();
    await expect(page).toHaveURL('/admin/students');
  });

  test('navigates to Teachers & Classes page', async ({ page }) => {
    await page.locator('a:has-text("Teachers")').click();
    await expect(page).toHaveURL('/admin/teachers');
  });

  test('navigates to Fees & Payments page', async ({ page }) => {
    await page.locator('a:has-text("Fees")').click();
    await expect(page).toHaveURL('/admin/fees');
  });

  test('navigates to Results & Timetable page', async ({ page }) => {
    await page.locator('a:has-text("Results")').click();
    await expect(page).toHaveURL('/admin/results');
  });

  test('navigates to Announcements page', async ({ page }) => {
    await page.locator('a:has-text("Announcements")').click();
    await expect(page).toHaveURL('/admin/announcements');
  });
});
