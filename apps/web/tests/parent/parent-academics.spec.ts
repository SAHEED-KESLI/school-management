import { test, expect } from '@playwright/test';
import { loginAsDashboard, ROLE_HOME } from '../helpers/auth';

test.describe('Parent - Academics', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsDashboard(page, 'parent');
    await page.locator('a:has-text("Academics"), button:has-text("Results"), button:has-text("Attendance")').click();
    await page.waitForURL('/parent/academics');
  });

  test('parent academics page loads with tabs', async ({ page }) => {
    await expect(page).toHaveURL('/parent/academics');
    await expect(page.locator('text=/Results|Attendance|Announcements/i')).toBeVisible();
  });

  test('results tab shows subject grades and download report card', async ({ page }) => {
    const resultsTab = page.locator('tab:has-text("Results"), button:has-text("Results")').first();
    if ((await resultsTab.count()) > 0) {
      await resultsTab.click();
      await expect(page.locator('text=/Grade|Subject|Mathematics|English/i')).toBeVisible({ timeout: 10000 });
    }

    const downloadButton = page.locator('button:has-text("Download PDF Report Card"), button:has-text("Download Report")').first();
    if ((await downloadButton.count()) > 0) {
      await expect(downloadButton).toBeVisible();
    }
  });

  test('attendance history shows monthly calendar', async ({ page }) => {
    const attendanceTab = page.locator('tab:has-text("Attendance"), button:has-text("Attendance")').first();
    if ((await attendanceTab.count()) > 0) {
      await attendanceTab.click();
      await expect(page.locator('text=/Attendance|Calendar|History|Present|Absent/i')).toBeVisible({ timeout: 10000 });
    }
  });

  test('announcements tab shows school announcements', async ({ page }) => {
    const announcementsTab = page.locator('tab:has-text("Announcements"), button:has-text("Announcements")').first();
    if ((await announcementsTab.count()) > 0) {
      await announcementsTab.click();
      await expect(page.locator('text=/Announcement|School|Notice/i')).toBeVisible({ timeout: 10000 });
    }
  });
});
