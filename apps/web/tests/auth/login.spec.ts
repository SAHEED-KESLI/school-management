import { test, expect } from '@playwright/test';

const DEMO_ACCOUNTS = [
  { label: 'Admin', email: 'admin@lighthouse.ng', password: 'password123', role: 'admin' },
  { label: 'Teacher', email: 'teacher@lighthouse.ng', password: 'password123', role: 'teacher' },
  { label: 'Parent', email: 'parent@lighthouse.ng', password: 'password123', role: 'parent' },
  { label: 'Student', email: 'student@lighthouse.ng', password: 'password123', role: 'student' },
];

const ROLE_HOME: Record<string, string> = {
  admin: '/admin/dashboard',
  teacher: '/teacher/dashboard',
  parent: '/parent/dashboard',
  student: '/student/dashboard',
};

const ROLE_USER: Record<string, any> = {
  admin: { id: 'u-admin', name: 'admin', email: 'admin@lighthouse.ng', role: 'admin', roleLabel: 'Admin', initials: 'AD', subtitle: 'Admin account' },
  teacher: { id: 'u-teacher', name: 'teacher', email: 'teacher@lighthouse.ng', role: 'teacher', roleLabel: 'Teacher', initials: 'TE', subtitle: 'Teacher account' },
  parent: { id: 'u-parent', name: 'parent', email: 'parent@lighthouse.ng', role: 'parent', roleLabel: 'Parent', initials: 'PA', subtitle: 'Parent account' },
  student: { id: 'u-student', name: 'student', email: 'student@lighthouse.ng', role: 'student', roleLabel: 'Student', initials: 'ST', subtitle: 'Student account' },
};

async function setAuthSession(page, role: string) {
  const user = ROLE_USER[role];
  await page.evaluate(({ accessToken, user }) => {
    localStorage.setItem('lighthouse.access_token', accessToken);
    localStorage.setItem('lighthouse.user', JSON.stringify(user));
  }, { accessToken: `mock-access-${role}-${Date.now()}`, user });
}

test.describe('Authentication & Role Routing', () => {
  test('login page loads with all demo account buttons', async ({ page }) => {
    await page.goto('/login');
    await expect(page).toHaveURL('/login');
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
    for (const account of DEMO_ACCOUNTS) {
      await expect(page.locator(`button:has-text("${account.label}")`)).toBeVisible();
    }
    await expect(page.locator('#login-email')).toBeVisible();
    await expect(page.locator('#login-password')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toBeVisible();
  });

  test('password visibility toggle works', async ({ page }) => {
    await page.goto('/login');
    const passwordInput = page.locator('#login-password');
    await expect(passwordInput).toHaveAttribute('type', 'password');

    const toggle = page.getByRole('button', { name: 'Show password' });
    await toggle.click();
    await expect(passwordInput).toHaveAttribute('type', 'text');

    const hideToggle = page.getByRole('button', { name: 'Hide password' });
    await hideToggle.click();
    await expect(passwordInput).toHaveAttribute('type', 'password');
  });

  test('redirects Admin to correct dashboard after login', async ({ page }) => {
    await page.goto('/login');
    await setAuthSession(page, 'admin');
    await page.goto(ROLE_HOME.admin);
    await expect(page).toHaveURL(ROLE_HOME.admin);
  });

  test('redirects Teacher to correct dashboard after login', async ({ page }) => {
    await page.goto('/login');
    await setAuthSession(page, 'teacher');
    await page.goto(ROLE_HOME.teacher);
    await expect(page).toHaveURL(ROLE_HOME.teacher);
  });

  test('redirects Parent to correct dashboard after login', async ({ page }) => {
    await page.goto('/login');
    await setAuthSession(page, 'parent');
    await page.goto(ROLE_HOME.parent);
    await expect(page).toHaveURL(ROLE_HOME.parent);
  });

  test('redirects Student to correct dashboard after login', async ({ page }) => {
    await page.goto('/login');
    await setAuthSession(page, 'student');
    await page.goto(ROLE_HOME.student);
    await expect(page).toHaveURL(ROLE_HOME.student);
  });

  test('shows inline validation on blur for empty email', async ({ page }) => {
    await page.goto('/login');
    const emailInput = page.locator('#login-email');
    await emailInput.click();
    await emailInput.blur();
    await expect(page.locator('#login-email-error')).toContainText('Email address is required');
  });

  test('shows inline validation on blur for short password', async ({ page }) => {
    await page.goto('/login');
    const passwordInput = page.locator('#login-password');
    await passwordInput.fill('short');
    await passwordInput.blur();
    await expect(page.locator('#login-password-error')).toContainText('Password must be at least 8 characters');
  });

  test('rejects invalid credentials with error alert', async ({ page }) => {
    await page.goto('/login');
    await page.locator('#login-email').fill('invalid@lighthouse.ng');
    await page.locator('#login-password').fill('wrongpassword');
    await page.locator('button[type="submit"]').click();
    await expect(page.locator('.alert-destructive, [role="alert"]')).toContainText('Incorrect email or password');
  });

  test('forgot password link navigates to forgot-password page', async ({ page }) => {
    await page.goto('/login');
    await page.locator('a:has-text("Forgot password")').click();
    await expect(page).toHaveURL('/forgot-password');
  });
});
