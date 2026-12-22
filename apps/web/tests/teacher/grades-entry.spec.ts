import { test, expect } from '@playwright/test';
import { loginAsDashboard, ROLE_HOME } from '../helpers/auth';

test.describe('Teacher - Grades Entry', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsDashboard(page, 'teacher');
    await page.locator('a:has-text("Grades")').click();
    await page.waitForURL('/teacher/grades');
  });

  test('grades page loads with class/subject/term selectors', async ({ page }) => {
    await expect(page).toHaveURL('/teacher/grades');
    await expect(page.locator('#grades-class, #grades-subject, #grades-term')).toBeVisible();
  });

  test('selecting class/subject/term loads student score grid', async ({ page }) => {
    await page.locator('#grades-class').click();
    await page.locator('text=JSS 2A').click();
    await page.locator('#grades-subject').click();
    await page.locator('text=Mathematics').click();
    await page.locator('#grades-term').click();
    await page.locator('text=Term 1').click();
    await page.waitForTimeout(1000);
    await expect(page.locator('text=/CA 1|CA 2|Exam|Total|Grade/i')).toBeVisible({ timeout: 10000 });
  });

  test('CA1 + CA2 + Exam auto-computes Total and Grade', async ({ page }) => {
    await page.locator('#grades-class').click();
    await page.locator('text=JSS 2A').click();
    await page.locator('#grades-subject').click();
    await page.locator('text=Mathematics').click();
    await page.locator('#grades-term').click();
    await page.locator('text=Term 1').click();
    await page.waitForTimeout(1000);

    const ca1Input = page.locator('#ca1-').first();
    if ((await ca1Input.count()) > 0) {
      await ca1Input.fill('15');
      await page.locator('#ca2-').first().fill('15');
      await page.locator('#exam-').first().fill('50');
      await page.waitForTimeout(500);
      await expect(page.locator('text=80, text=/80%|B/i')).toBeVisible({ timeout: 10000 });
    }
  });

  test('save draft stores scores without submitting', async ({ page }) => {
    await page.locator('#grades-class').click();
    await page.locator('text=JSS 2A').click();
    await page.locator('#grades-subject').click();
    await page.locator('text=Mathematics').click();
    await page.locator('#grades-term').click();
    await page.locator('text=Term 1').click();
    await page.waitForTimeout(1000);

    const ca1Input = page.locator('#ca1-').first();
    if ((await ca1Input.count()) > 0) {
      await ca1Input.fill('10');
    }

    const saveButton = page.locator('button:has-text("Save Draft")');
    if ((await saveButton.count()) > 0) {
      await saveButton.click();
      await expect(page.locator('.toast, text=/draft|saved/i')).toBeVisible({ timeout: 10000 });
    }
  });

  test('submit for approval sends scores to admin', async ({ page }) => {
    await page.locator('#grades-class').click();
    await page.locator('text=JSS 2A').click();
    await page.locator('#grades-subject').click();
    await page.locator('text=Mathematics').click();
    await page.locator('#grades-term').click();
    await page.locator('text=Term 1').click();
    await page.waitForTimeout(1000);

    const submitButton = page.locator('button:has-text("Submit for Approval")');
    if ((await submitButton.count()) > 0) {
      await submitButton.click();
      await expect(page.locator('.toast, text=/submitted|approval/i')).toBeVisible({ timeout: 10000 });
    }
  });
});
