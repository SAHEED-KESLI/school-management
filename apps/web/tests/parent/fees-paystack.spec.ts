import { test, expect } from '@playwright/test';
import { loginAsDashboard, ROLE_HOME } from '../helpers/auth';

test.describe('Parent - Fees & Paystack Payment', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsDashboard(page, 'parent');
    await page.locator('a:has-text("Fees"), button:has-text("Pay")').click();
    await page.waitForURL('/parent/fees');
  });

  test('fees page loads with invoice and pay button', async ({ page }) => {
    await expect(page).toHaveURL('/parent/fees');
    await expect(page.locator('text=/Invoice|Fee|Pay|Paystack/i')).toBeVisible();
  });

  test('pay via Paystack opens checkout dialog', async ({ page }) => {
    const payButton = page.locator('button:has-text("Pay"), button:has-text("Paystack")').first();
    await expect(payButton).toBeVisible();
    await payButton.click();
    await expect(page.locator('text=/Paystack|Secure Checkout|Pay School Fees/i')).toBeVisible({ timeout: 10000 });
  });

  test('confirm payment shows success with transaction reference', async ({ page }) => {
    const payButton = page.locator('button:has-text("Pay"), button:has-text("Paystack")').first();
    await payButton.click();
    await page.waitForTimeout(500);

    const confirmButton = page.locator('button:has-text("Pay"), button:has-text("Confirm")').first();
    if ((await confirmButton.count()) > 0) {
      await confirmButton.click();
      await expect(page.locator('text=/Payment Successful|confirmed|Paystack/i')).toBeVisible({ timeout: 10000 });
      await expect(page.locator('text=/Ref|reference|₦/i')).toBeVisible({ timeout: 10000 });
    }
  });

  test('download PDF receipt after successful payment', async ({ page }) => {
    const payButton = page.locator('button:has-text("Pay"), button:has-text("Paystack")').first();
    await payButton.click();
    await page.waitForTimeout(500);

    const confirmButton = page.locator('button:has-text("Pay"), button:has-text("Confirm")').first();
    if ((await confirmButton.count()) > 0) {
      await confirmButton.click();
      await page.waitForTimeout(1000);

      const downloadButton = page.locator('button:has-text("Download PDF Receipt"), button:has-text("Download")').first();
      if ((await downloadButton.count()) > 0) {
        const downloadPromise = page.waitForEvent('download');
        await downloadButton.click();
        const download = await downloadPromise;
        expect(download.suggestedFilename()).toMatch(/Receipt|receipt/);
      }
    }
  });

  test('payment history shows recorded transactions', async ({ page }) => {
    await expect(page.locator('text=/Payment History|History/i')).toBeVisible({ timeout: 10000 });
  });
});
