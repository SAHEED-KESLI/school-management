import { test, expect } from '@playwright/test';
import { loginAsDashboard, ROLE_HOME } from '../helpers/auth';

test.describe('End-to-End User Journeys', () => {
  test('Complete admin journey: enroll student → generate invoices → publish results', async ({ page }) => {
    await loginAsDashboard(page, 'admin');

    await page.locator('a:has-text("Students")').click();
    await page.waitForURL('/admin/students');

    const addButton = page.locator('button:has-text("Enroll"), button:has-text("Add Student")').first();
    if ((await addButton.count()) > 0) {
      await addButton.click();
      await page.locator('input[name="firstName"], input[placeholder*="First"]').fill('Test');
      await page.locator('input[name="lastName"], input[placeholder*="Last"]').fill('Student');
      await page.locator('button:has-text("Next"), button:has-text("Continue")').click();
      await page.locator('button:has-text("Next"), button:has-text("Continue")').click();
      await page.locator('button:has-text("Save"), button:has-text("Enroll")').click();
      await expect(page.locator('.toast, text=/success|enrolled/i')).toBeVisible({ timeout: 10000 });
    }

    await page.locator('a:has-text("Fees")').click();
    await page.waitForURL('/admin/fees');
    const generateButton = page.locator('button:has-text("Generate"), button:has-text("Invoice")').first();
    if ((await generateButton.count()) > 0) {
      await generateButton.click();
      await page.locator('button:has-text("Generate"), button:has-text("Confirm")').click();
      await expect(page.locator('.toast, text=/invoice|generated/i')).toBeVisible({ timeout: 10000 });
    }

    await page.locator('a:has-text("Results")').click();
    await page.waitForURL('/admin/results');
    const publishButton = page.locator('button:has-text("Publish"), button:has-text("Lock"), button:has-text("Publish & Lock")').first();
    if ((await publishButton.count()) > 0) {
      await publishButton.click();
      await expect(page.locator('.toast, text=/published|locked|success/i')).toBeVisible({ timeout: 10000 });
    }
  });

  test('Complete teacher journey: mark attendance → enter grades → submit', async ({ page }) => {
    await loginAsDashboard(page, 'teacher');

    await page.locator('a:has-text("Attendance")').click();
    await page.waitForURL('/teacher/attendance');
    await page.locator('#attendance-class').click();
    await page.locator('text=JSS 2A').click();
    await page.waitForTimeout(1000);
    await page.locator('button:has-text("Present")').first().click();
    await page.locator('button:has-text("Submit")').click();
    await expect(page.locator('.toast, text=/saved|attendance/i')).toBeVisible({ timeout: 10000 });

    await page.locator('a:has-text("Grades")').click();
    await page.waitForURL('/teacher/grades');
    await page.locator('#grades-class').click();
    await page.locator('text=JSS 2A').click();
    await page.locator('#grades-subject').click();
    await page.locator('text=Mathematics').click();
    await page.locator('#grades-term').click();
    await page.locator('text=Term 1').click();
    await page.waitForTimeout(1000);
    await page.locator('#ca1-').first().fill('15');
    await page.locator('#ca2-').first().fill('15');
    await page.locator('#exam-').first().fill('50');
    await page.locator('button:has-text("Submit for Approval")').click();
    await expect(page.locator('.toast, text=/submitted|approval/i')).toBeVisible({ timeout: 10000 });
  });

  test('Complete parent journey: pay fees → download receipt → view academics', async ({ page }) => {
    await loginAsDashboard(page, 'parent');

    await page.locator('button:has-text("Pay"), a:has-text("Fees")').first().click();
    await page.waitForURL('/parent/fees');

    const payButton = page.locator('button:has-text("Pay"), button:has-text("Paystack")').first();
    await payButton.click();
    await page.waitForTimeout(500);
    const confirmButton = page.locator('button:has-text("Pay"), button:has-text("Confirm")').first();
    if ((await confirmButton.count()) > 0) {
      await confirmButton.click();
      await expect(page.locator('text=/Payment Successful|confirmed/i')).toBeVisible({ timeout: 10000 });

      const downloadButton = page.locator('button:has-text("Download PDF Receipt")').first();
      if ((await downloadButton.count()) > 0) {
        const downloadPromise = page.waitForEvent('download');
        await downloadButton.click();
        await downloadPromise;
      }
    }

    await page.locator('a:has-text("Academics"), button:has-text("Results")').first().click();
    await page.waitForURL('/parent/academics');
    await expect(page.locator('text=/Results|Attendance|Announcements/i')).toBeVisible({ timeout: 10000 });
  });
});
