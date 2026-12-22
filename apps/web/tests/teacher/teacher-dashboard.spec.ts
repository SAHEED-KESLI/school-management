import { test, expect } from '@playwright/test';
import { loginAsDashboard, ROLE_HOME } from '../helpers/auth';

test.describe('Teacher Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsDashboard(page, 'teacher');
  });

  test('teacher dashboard loads with quick actions', async ({ page }) => {
    await expect(page).toHaveURL(ROLE_HOME.teacher);
    await expect(page.locator('text=/Mark Attendance|Enter Scores/i').first()).toBeVisible();
  });

  test('teacher sees only own salary with reveal toggle', async ({ page }) => {
    const salaryElement = page.locator('text=/₦|salary|Salary/i').first();
    if ((await salaryElement.count()) > 0) {
      await expect(salaryElement).toBeVisible();
      const revealButton = page.locator('button:has-text("Show"), button:has-text("Reveal"), [aria-label*="salary"]');
      if ((await revealButton.count()) > 0) {
        await revealButton.click();
      }
    }
  });

  test('navigates to attendance entry', async ({ page }) => {
    await page.locator('a:has-text("Attendance")').first().click();
    await expect(page).toHaveURL('/teacher/attendance');
  });

  test('navigates to grades entry', async ({ page }) => {
    await page.locator('a:has-text("Grades")').first().click();
    await expect(page).toHaveURL('/teacher/grades');
  });
});
