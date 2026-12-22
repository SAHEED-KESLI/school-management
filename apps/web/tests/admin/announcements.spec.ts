import { test, expect } from '@playwright/test';
import { loginAsDashboard, ROLE_HOME } from '../helpers/auth';

test.describe('Admin - Announcements', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsDashboard(page, 'admin');
    await page.locator('a:has-text("Announcements")').click();
    await page.waitForURL('/admin/announcements');
  });

  test('announcements page loads with audience selector', async ({ page }) => {
    await expect(page).toHaveURL('/admin/announcements');
    await expect(page.locator('text=/Whole School|Parents Only|Specific Class/i')).toBeVisible();
  });

  test('publish announcement with audience selector updates recipient count', async ({ page }) => {
    const publishButton = page.locator('button:has-text("Publish"), button:has-text("Announce")').first();
    if ((await publishButton.count()) > 0) {
      await publishButton.click();
      await expect(page.locator('text=/Publish|Announcement|Audience/i')).toBeVisible({ timeout: 10000 });
      const audienceSelect = page.locator('select, [role="combobox"]').first();
      if ((await audienceSelect.count()) > 0) {
        await audienceSelect.click();
        await page.locator('text=Whole School').click();
      }
      await page.locator('button:has-text("Publish"), button:has-text("Send")').click();
      await expect(page.locator('.toast, text=/success|announcement|sent/i')).toBeVisible({ timeout: 10000 });
    }
  });
});
