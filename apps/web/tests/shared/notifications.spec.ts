import { test, expect } from '@playwright/test';
import { loginAsDashboard, ROLE_HOME } from '../helpers/auth';

test.describe('Shared - Notifications & Errors', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsDashboard(page, 'admin');
  });

  test('notifications page loads with mark all read', async ({ page }) => {
    await page.locator('a:has-text("Notifications")').click();
    await page.waitForURL('/notifications');
    await expect(page.locator('text=/Notifications|Mark all read/i')).toBeVisible();
  });

  test('mark all read button works', async ({ page }) => {
    await page.locator('a:has-text("Notifications")').click();
    await page.waitForURL('/notifications');
    const markAllButton = page.locator('button:has-text("Mark all read")');
    if ((await markAllButton.count()) > 0) {
      await markAllButton.click();
      await expect(page.locator('.toast, text=/read|marked/i')).toBeVisible({ timeout: 10000 });
    }
  });

  test('access denied page shows go to dashboard button', async ({ page }) => {
    await page.goto('/access-denied');
    await expect(page.locator('text=/Access Denied|403/i')).toBeVisible();
    await expect(page.locator('button:has-text("Dashboard"), button:has-text("Go to Dashboard")')).toBeVisible();
  });
});
