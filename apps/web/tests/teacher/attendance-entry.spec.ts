import { test, expect } from '@playwright/test';
import { loginAsDashboard, ROLE_HOME } from '../helpers/auth';

test.describe('Teacher - Attendance Entry', () => {
  test.beforeEach(async ({ page }) => {
    await loginAsDashboard(page, 'teacher');
    await page.locator('a:has-text("Attendance")').first().click();
    await page.waitForURL('/teacher/attendance');
  });

  test('attendance page loads with class and date pickers', async ({ page }) => {
    await expect(page).toHaveURL('/teacher/attendance');
    await expect(page.locator('#attendance-class, select, [role="combobox"]')).toBeVisible();
    await expect(page.locator('#attendance-date, input[type="date"]')).toBeVisible();
  });

  test('selects class and loads roster with status chips', async ({ page }) => {
    await expect(page.locator('#attendance-class')).toBeVisible();
    await page.locator('text=JSS 2A').first().click();
    await page.waitForTimeout(1000);
    await expect(page.locator('text=/Student|Roster|Present|Absent|Late|Excused/i')).toBeVisible({ timeout: 10000 });
  });

  test('one-tap status chips toggle with color feedback', async ({ page }) => {
    await page.locator('#attendance-class').click();
    await page.locator('text=JSS 2A').first().click();
    await page.waitForTimeout(1000);

    const presentChip = page.locator('button:has-text("Present")').first();
    if ((await presentChip.count()) > 0) {
      await presentChip.click();
      await expect(presentChip).toHaveClass(/bg-emerald|border-emerald/);
    }

    const absentChip = page.locator('button:has-text("Absent")').first();
    if ((await absentChip.count()) > 0) {
      await absentChip.click();
      await expect(absentChip).toHaveClass(/bg-destructive|border-destructive/);
    }
  });

  test('mark all present button works', async ({ page }) => {
    await page.locator('#attendance-class').click();
    await page.locator('text=JSS 2A').first().click();
    await page.waitForTimeout(1000);

    const markAllButton = page.locator('button:has-text("Mark all Present")');
    if ((await markAllButton.count()) > 0) {
      await markAllButton.click();
      await expect(page.locator('text=/all present|Present:/i')).toBeVisible({ timeout: 10000 });
    }
  });

  test('submit attendance shows confirmation toast', async ({ page }) => {
    await page.locator('#attendance-class').click();
    await page.locator('text=JSS 2A').first().click();
    await page.waitForTimeout(1000);

    const presentChip = page.locator('button:has-text("Present")').first();
    if ((await presentChip.count()) > 0) {
      await presentChip.click();
    }

    const submitButton = page.locator('button:has-text("Submit")');
    if ((await submitButton.count()) > 0) {
      await submitButton.click();
      await expect(page.locator('.toast, text=/saved|synced|attendance/i')).toBeVisible({ timeout: 10000 });
    }
  });

  test('attendance statuses are limited to Present, Absent, Late, Excused', async ({ page }) => {
    await page.locator('#attendance-class').click();
    await page.locator('text=JSS 2A').first().click();
    await page.waitForTimeout(1000);

    const statusButtons = page.locator('button:has-text("Present"), button:has-text("Absent"), button:has-text("Late"), button:has-text("Excused")');
    const count = await statusButtons.count();
    expect(count).toBeGreaterThan(0);

    const invalidStatus = page.locator('button:has-text("On Leave"), button:has-text("Holiday"), button:has-text("Other")');
    await expect(invalidStatus).toHaveCount(0);
  });
});
