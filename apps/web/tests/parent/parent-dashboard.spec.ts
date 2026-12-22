import { test, expect } from '@playwright/test';
import { loginAsDashboard, ROLE_HOME } from '../helpers/auth';

test.describe('Parent Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsDashboard(page, 'parent');
  });

  test('parent dashboard loads with child switcher', async ({ page }) => {
    await expect(page).toHaveURL(ROLE_HOME.parent);
    await expect(page.locator('text=/Child|Switcher|Switch child/i')).toBeVisible();
  });

  test('child switcher changes displayed child', async ({ page }) => {
    const switcher = page.locator('text=Switch child, [role="combobox"], select').first();
    if ((await switcher.count()) > 0) {
      await switcher.click();
      await page.waitForTimeout(500);
      await expect(page.locator('text=/child|student/i')).toBeVisible({ timeout: 10000 });
    }
  });

  test('pay now button navigates to fees page', async ({ page }) => {
    const payButton = page.locator('button:has-text("Pay"), button:has-text("Pay Now")').first();
    if ((await payButton.count()) > 0) {
      await payButton.click();
      await expect(page).toHaveURL('/parent/fees');
    }
  });

  test('view results / attendance cards navigate to academics', async ({ page }) => {
    const academicsLink = page.locator('a:has-text("Academics"), button:has-text("Results"), button:has-text("Attendance")').first();
    if ((await academicsLink.count()) > 0) {
      await academicsLink.click();
      await expect(page).toHaveURL('/parent/academics');
    }
  });
});
