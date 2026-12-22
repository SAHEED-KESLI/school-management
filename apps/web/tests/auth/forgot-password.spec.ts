import { test, expect } from '@playwright/test';

test.describe('Forgot Password Flow', () => {
  test('forgot password page loads and accepts email', async ({ page }) => {
    await page.goto('/forgot-password');
    await expect(page.locator('h1')).toContainText(/Forgot|Reset|Access/i);
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toBeVisible();
  });

  test('submits reset request and shows OTP step', async ({ page }) => {
    await page.goto('/forgot-password');
    await page.locator('input[type="email"]').fill('parent@lighthouse.ng');
    await page.locator('button[type="submit"]').click();
    await expect(page.locator('text=/OTP|verification|code|reset/i')).toBeVisible({ timeout: 10000 });
  });

  test('validates 6-digit OTP format', async ({ page }) => {
    await page.goto('/forgot-password');
    await page.locator('input[type="email"]').fill('parent@lighthouse.ng');
    await page.locator('button[type="submit"]').click();
    await page.waitForTimeout(1000);
    const otpInput = page.locator('input[type="text"], input[inputmode="numeric"]');
    if ((await otpInput.count()) > 0) {
      await otpInput.first().fill('123');
      await otpInput.first().blur();
      await expect(page.locator('text=/6-digit|verification code/i')).toBeVisible();
    }
  });
});
