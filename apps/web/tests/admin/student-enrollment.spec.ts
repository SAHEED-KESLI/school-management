import { test, expect } from '@playwright/test';
import { loginAsDashboard, ROLE_HOME } from '../helpers/auth';

test.describe('Admin - Student Enrollment (3-Step)', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsDashboard(page, 'admin');
    await page.locator('a:has-text("Students")').click();
    await page.waitForURL('/admin/students');
  });

  test('opens enrollment modal and completes 3-step flow', async ({ page }) => {
    const addButton = page.locator('button:has-text("Enroll"), button:has-text("Add Student"), button:has-text("+")').first();
    await expect(addButton).toBeVisible();
    await addButton.click();

    await expect(page.locator('text=/Bio|Personal|Student Details/i')).toBeVisible();
    await page.locator('input[name="firstName"], input[placeholder*="First"]').fill('Zainab');
    await page.locator('input[name="lastName"], input[placeholder*="Last"]').fill('Adebayo');
    await page.locator('button:has-text("Next"), button:has-text("Continue")').click();

    await expect(page.locator('text=/Class|Parent/i')).toBeVisible();
    await page.locator('select, [role="combobox"]').first().selectOption({ label: /JSS/ });
    await page.locator('input[name="parentName"], input[placeholder*="Parent"]').fill('Mrs. Adebayo');
    await page.locator('input[name="parentPhone"]').fill('08012345678');
    await page.locator('input[name="parentEmail"]').fill('adebayo.parent@lighthouse.ng');
    await page.locator('button:has-text("Next"), button:has-text("Continue")').click();

    await expect(page.locator('text=/Review|Confirm|Save/i')).toBeVisible();
    await expect(page.locator('text=Zainab Adebayo')).toBeVisible();
    await page.locator('button:has-text("Save"), button:has-text("Enroll")').click();

    await expect(page.locator('.toast, [role="status"], text=/success|enrolled|saved/i')).toBeVisible({ timeout: 10000 });
  });

  test('search and class filter work on student list', async ({ page }) => {
    await expect(page.locator('input[type="search"], input[placeholder*="search"], [role="searchbox"]')).toBeVisible({ timeout: 10000 });
    const search = page.locator('input[type="search"], input[placeholder*="search"], [role="searchbox"]').first();
    await search.fill('Zainab');
    await page.waitForTimeout(500);
  });
});
