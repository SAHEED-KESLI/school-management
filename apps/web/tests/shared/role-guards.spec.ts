import { test, expect } from '@playwright/test';
import { loginAsDashboard, ROLE_HOME } from '../helpers/auth';

test.describe('Role-Based Access Control', () => {
  test('teacher cannot access admin routes', async ({ page }) => {
    await loginAsDashboard(page, 'teacher');

    await page.goto('/admin/dashboard');
    await expect(page.getByRole('heading', { name: 'Access Denied' })).toBeVisible({ timeout: 10000 });
    await expect(page.url()).not.toContain('/admin/dashboard');
  });

  test('parent cannot access admin routes', async ({ page }) => {
    await loginAsDashboard(page, 'parent');

    await page.goto('/admin/students');
    await expect(page.getByRole('heading', { name: 'Access Denied' })).toBeVisible({ timeout: 10000 });
  });

  test('student cannot access teacher routes', async ({ page }) => {
    await loginAsDashboard(page, 'student');

    await page.goto('/teacher/attendance');
    await expect(page.getByRole('heading', { name: 'Access Denied' })).toBeVisible({ timeout: 10000 });
  });

  test('unauthenticated user redirected to login', async ({ page }) => {
    await page.goto('/admin/dashboard');
    await expect(page).toHaveURL('/login');
  });

  test('404 page shows for unknown routes', async ({ page }) => {
    await loginAsDashboard(page, 'admin');

    await page.goto('/nonexistent-route');
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible({ timeout: 10000 });
  });
});
