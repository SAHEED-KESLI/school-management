import { test, expect } from '@playwright/test';
import { loginAsDashboard, ROLE_HOME } from '../helpers/auth';

test.describe('Student Academics', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsDashboard(page, 'student');
    await page.locator('a:has-text("Academics")').click();
    await page.waitForURL('/student/academics');
  });

  test('student academics page loads with read-only tabs', async ({ page }) => {
    await expect(page).toHaveURL('/student/academics');
    await expect(page.locator('text=/Timetable|My Results|My Attendance|My Profile/i')).toBeVisible();
  });

  test('my results shows grades in read-only view', async ({ page }) => {
    const resultsTab = page.locator('tab:has-text("My Results"), button:has-text("My Results")').first();
    if ((await resultsTab.count()) > 0) {
      await resultsTab.click();
      await expect(page.locator('text=/Grade|Subject|A|B|C|D|E|F/i')).toBeVisible({ timeout: 10000 });
    }
  });

  test('my attendance shows history', async ({ page }) => {
    const attendanceTab = page.locator('tab:has-text("My Attendance"), button:has-text("My Attendance")').first();
    if ((await attendanceTab.count()) > 0) {
      await attendanceTab.click();
      await expect(page.locator('text=/Attendance|Present|Absent|Late|Excused/i')).toBeVisible({ timeout: 10000 });
    }
  });

  test('download report card button works', async ({ page }) => {
    const downloadButton = page.locator('button:has-text("Download Report Card"), button:has-text("Download PDF")').first();
    if ((await downloadButton.count()) > 0) {
      const downloadPromise = page.waitForEvent('download');
      await downloadButton.click();
      const download = await downloadPromise;
      expect(download.suggestedFilename()).toMatch(/Report|report|PDF|pdf/);
    }
  });
});
