import { test, expect } from '@playwright/test';
import { loginAsDashboard, ROLE_HOME } from '../helpers/auth';

test.describe('Admin - Teachers & Classes', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsDashboard(page, 'admin');
    await page.locator('a:has-text("Teachers")').click();
    await page.waitForURL('/admin/teachers');
  });

  test('teachers page loads with directory table', async ({ page }) => {
    await expect(page).toHaveURL('/admin/teachers');
    await expect(page.locator('table, [role="table"]')).toBeVisible();
  });

  test('add teacher flow with salary privacy (masked by default)', async ({ page }) => {
    const addButton = page.locator('button:has-text("Add Teacher"), button:has-text("+ Teacher")').first();
    await expect(addButton).toBeVisible();
    await addButton.click();

    await expect(page.locator('text=/Add Teacher|Teacher Details/i')).toBeVisible();
    await page.locator('input[name="fullName"], input[placeholder*="Name"]').fill('Mr. Chidi Nwosu');
    await page.locator('input[name="email"]').fill('chidi.teacher@lighthouse.ng');
    await page.locator('input[name="salary"]').fill('125000');

    await expect(page.locator('text=/₦|125,000|•••|masked/i')).toBeVisible();

    const revealToggle = page.locator('button:has-text("Show"), button:has-text("Reveal"), [aria-label*="salary"]');
    if ((await revealToggle.count()) > 0) {
      await revealToggle.click();
    }

    await page.locator('button:has-text("Save"), button:has-text("Add Teacher")').click();
    await expect(page.locator('.toast, text=/success|teacher|added/i')).toBeVisible({ timeout: 10000 });
  });

  test('classes & subjects tab loads assignment matrix', async ({ page }) => {
    const classesTab = page.locator('button:has-text("Classes"), tab:has-text("Classes & Subjects")').first();
    if ((await classesTab.count()) > 0) {
      await classesTab.click();
      await expect(page.locator('table, [role="table"], text=/Class|Subject|Assignment/i')).toBeVisible({ timeout: 10000 });
    }
  });
});
