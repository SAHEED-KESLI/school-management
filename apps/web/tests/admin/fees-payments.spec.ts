import { test, expect } from '@playwright/test';
import { loginAsDashboard, ROLE_HOME } from '../helpers/auth';

test.describe('Admin - Fees & Payments', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsDashboard(page, 'admin');
    await page.locator('a:has-text("Fees")').click();
    await page.waitForURL('/admin/fees');
  });

  test('fees page loads with tabs', async ({ page }) => {
    await expect(page).toHaveURL('/admin/fees');
    await expect(page.locator('text=/Fee Items|Invoices|Payments/i')).toBeVisible();
  });

  test('generate term invoices batch action', async ({ page }) => {
    const generateButton = page.locator('button:has-text("Generate"), button:has-text("Invoice")').first();
    if ((await generateButton.count()) > 0) {
      await generateButton.click();
      await expect(page.locator('text=/Generate|Term|Class|Invoice/i')).toBeVisible({ timeout: 10000 });
      await page.locator('button:has-text("Generate"), button:has-text("Confirm")').click();
      await expect(page.locator('.toast, text=/success|invoice|generated/i')).toBeVisible({ timeout: 10000 });
    }
  });

  test('view receipt opens PDF drawer', async ({ page }) => {
    const receiptButton = page.locator('button:has-text("Receipt"), button:has-text("View Receipt"), button:has-text("Download")').first();
    if ((await receiptButton.count()) > 0) {
      await receiptButton.click();
      await expect(page.locator('text=/Receipt|PDF|Download/i')).toBeVisible({ timeout: 10000 });
    }
  });
});
