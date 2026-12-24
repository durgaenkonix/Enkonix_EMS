import { test, expect } from '@playwright/test';

const AUTH_EMU = 'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1';
const FS_EMU = 'http://127.0.0.1:8082/v1/projects/enkonix-6dd6c/databases/(default)/documents';

async function ensureEmulatorUser(email: string, password: string, role: string, name: string) {
  // Sign up (ignore if already exists)
  const signUpRes = await fetch(`${AUTH_EMU}/accounts:signUp?key=fake-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, returnSecureToken: true }),
  });
  let localId: string | undefined;
  if (signUpRes.ok) {
    const d = await signUpRes.json();
    localId = d.localId;
  } else {
    const signInRes = await fetch(`${AUTH_EMU}/accounts:signInWithPassword?key=fake-key`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    });
    const d = await signInRes.json();
    localId = d.localId;
  }

  if (localId) {
    // Seed users/{uid} in Firestore Emulator using emulator admin header
    const userRes = await fetch(`${FS_EMU}/users/${localId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer owner',
      },
      body: JSON.stringify({
        fields: {
          uid: { stringValue: localId },
          email: { stringValue: email },
          role: { stringValue: role },
          fullName: { stringValue: name },
          status: { stringValue: 'active' },
        },
      }),
    });
    if (!userRes.ok) {
      throw new Error(`Failed to seed users/${localId}: ${userRes.status} ${await userRes.text()}`);
    }
    // Seed chatDirectory/{uid} so Private Chat contact list shows the user
    const dirRes = await fetch(`${FS_EMU}/chatDirectory/${localId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer owner',
      },
      body: JSON.stringify({
        fields: {
          uid: { stringValue: localId },
          email: { stringValue: email },
          name: { stringValue: name },
          online: { booleanValue: true },
        },
      }),
    });
    if (!dirRes.ok) {
      throw new Error(`Failed to seed chatDirectory/${localId}: ${dirRes.status} ${await dirRes.text()}`);
    }
  }
}

test.describe('RBAC Role Scopes (Live Server)', () => {
  test.beforeAll(async () => {
    await ensureEmulatorUser('emp.rbac@enkonix.com', 'password123', 'employee', 'RBAC Employee');
    await ensureEmulatorUser('hr@enkonix.in', 'password123', 'admin', 'HR Admin');
    await ensureEmulatorUser('peer.rbac@enkonix.com', 'password123', 'employee', 'Peer Employee');
  });

  test('Employee can log in and only sees & accesses employee-scoped routes', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[type="email"]', 'emp.rbac@enkonix.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/$/, { timeout: 10000 });

    // Employee-scoped links ARE visible
    await expect(page.locator('nav >> text=Dashboard')).toBeVisible();
    await expect(page.locator('nav >> text=Projects')).toBeVisible();
    await expect(page.locator('nav >> text=Tasks')).toBeVisible();
    await expect(page.locator('nav >> text=My Payslip')).toBeVisible();
    await expect(page.locator('nav >> text=Attendance')).toBeVisible();
    await expect(page.locator('nav >> text=Leave Request')).toBeVisible();
    await expect(page.locator('nav >> text=Submit Complaint')).toBeVisible();

    // Employee does NOT see Add Event on Dashboard
    await expect(page.locator('button:has-text("Add Event")')).toHaveCount(0);

    // Employee sees own login log on CheckDevice
    await page.goto('/CheckDevice');
    await expect(page.locator('text=emp.rbac@enkonix.com').first()).toBeVisible({ timeout: 10000 });

    // Employee can submit Leave Request
    await page.goto('/leave-request');
    await page.fill('textarea[placeholder="Enter reason for leave..."]', 'Doctor appointment');
    await page.click('button:has-text("Submit Leave Request")');
    await expect(page.locator('text=Doctor appointment').first()).toBeVisible({ timeout: 10000 });

    // Employee can submit Complaint
    await page.goto('/bug-report');
    await page.fill('input[placeholder="Enter bug title"]', 'AC issue');
    await page.fill('textarea[placeholder="Describe the bug in detail..."]', 'AC not cooling');
    await page.click('button:has-text("Submit")');

    // Admin-only links are NOT visible in sidebar
    for (const forbidden of ['User Management', 'Leave Approvals', 'Salary Form', 'Generate Payslip', 'Manage Employees', 'Office IPs', 'Settings']) {
      await expect(page.locator(`nav >> text=${forbidden}`)).toHaveCount(0);
    }

    // Direct navigation to restricted routes redirects back to /
    for (const restrictedPath of ['/LeaveApprovalPage', '/SalaryForm', '/GeneratePayslip', '/ManageEmployes', '/OfficeIPConfig', '/settings']) {
      await page.goto(restrictedPath);
      await expect(page).toHaveURL(/\/$/, { timeout: 5000 });
    }
  });

  test('Legacy manager role is consolidated into employee (no Leave Approvals, SalaryForm, or Settings)', async ({ page }) => {
    await ensureEmulatorUser('legacy.mgr.rbac@enkonix.com', 'password123', 'manager', 'Legacy Manager');
    await page.goto('/login');
    await page.fill('input[type="email"]', 'legacy.mgr.rbac@enkonix.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/$/, { timeout: 10000 });

    await expect(page.locator('nav >> text=Leave Approvals')).toHaveCount(0);
    await expect(page.locator('nav >> text=Salary Form')).toHaveCount(0);
    await expect(page.locator('nav >> text=Settings')).toHaveCount(0);
    await expect(page.locator('nav >> text=My Payslip')).toBeVisible();

    for (const restrictedPath of ['/LeaveApprovalPage', '/SalaryForm', '/settings']) {
      await page.goto(restrictedPath);
      await expect(page).toHaveURL(/\/$/, { timeout: 5000 });
    }
  });

  test('Admin (hr@enkonix.in) sees and can access Leave Approvals, SalaryForm, Office IPs, and Settings', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[type="email"]', 'hr@enkonix.in');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/$/, { timeout: 10000 });

    await expect(page.locator('nav >> text=Leave Approvals')).toBeVisible();
    await expect(page.locator('nav >> text=Salary Form')).toBeVisible();
    await expect(page.locator('nav >> text=Office IPs')).toBeVisible();
    await expect(page.locator('nav >> text=Settings')).toBeVisible();

    for (const allowedPath of ['/LeaveApprovalPage', '/SalaryForm', '/settings']) {
      await page.goto(allowedPath);
      await expect(page).toHaveURL(new RegExp(allowedPath), { timeout: 5000 });
    }
  });

  test('Employee can message in Global Chat, Private Chats, and create Group Chats', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input[type="email"]', 'emp.rbac@enkonix.com');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/$/, { timeout: 10000 });

    await page.goto('/ChatMeetingPage');
    await expect(page.locator('text=Global Chat').first()).toBeVisible({ timeout: 10000 });

    // 1. Global Chat message
    const globalMsg = `Hello Global ${Date.now()}`;
    await page.fill('input[placeholder="Type a message..."]', globalMsg);
    await page.click('button:has-text("Send")');
    await expect(page.locator(`text=${globalMsg}`)).toBeVisible({ timeout: 10000 });

    // 2. Private Chat with Peer Employee
    await page.click('button:has-text("Peer Employee")');
    const privateMsg = `Hello Private ${Date.now()}`;
    await page.fill('input[placeholder="Type a message..."]', privateMsg);
    await page.click('button:has-text("Send")');
    await expect(page.locator(`text=${privateMsg}`)).toBeVisible({ timeout: 10000 });

    // 3. Create Group Chat and send message
    await page.click('button:has-text("New Group")');
    const groupName = `Team Sync ${Date.now()}`;
    await page.fill('input[placeholder="e.g. Engineering Sync"]', groupName);
    await page.click('button:has-text("Create Group")');
    await expect(page.locator(`h2:has-text("${groupName}")`)).toBeVisible({ timeout: 10000 });
    const groupMsg = `Hello Group ${Date.now()}`;
    await page.fill('input[placeholder="Type a message..."]', groupMsg);
    await page.click('button:has-text("Send")');
    await expect(page.locator(`text=${groupMsg}`)).toBeVisible({ timeout: 10000 });
  });
});
