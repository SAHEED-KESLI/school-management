import { test as base, expect } from '@playwright/test';

export const ROLE_HOME: Record<string, string> = {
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

export async function setAuthSession(page, role: string) {
  await page.goto('/login');
  const user = ROLE_USER[role];
  await page.evaluate(({ accessToken, user }) => {
    localStorage.setItem('lighthouse.access_token', accessToken);
    localStorage.setItem('lighthouse.user', JSON.stringify(user));
  }, { accessToken: `mock-access-${role}-${Date.now()}`, user });
}

export async function loginAsDashboard(page, role: string) {
  await setAuthSession(page, role);
  await page.goto(ROLE_HOME[role]);
  await expect(page).toHaveURL(ROLE_HOME[role]);
}

export const test = base;
