import { test, expect } from '@playwright/test';

test.describe('EMS ENKONIX Application', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('Login page loads and redirects to login when not authenticated', async ({ page }) => {
    await expect(page).toHaveURL(/.*login/);
    await expect(page.locator('text=Welcome to ENKONIX')).toBeVisible();
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
  });

  test('Login fails with invalid credentials', async ({ page }) => {
    await page.fill('input[type="email"]', 'wrong@email.com');
    await page.fill('input[type="password"]', 'wrongpassword');
    await page.click('button[type="submit"]');
    await expect(page.locator('text=Invalid email or password')).toBeVisible();
  });

  test('Login succeeds with admin email', async ({ page }) => {
    await page.fill('input[type="email"]', 'hr@enkonix.in');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/$/, { timeout: 10000 });
    await expect(page.locator('text=Attendance Dashboard')).toBeVisible({ timeout: 10000 });
  });

  test('Navigation sidebar contains all expected routes', async ({ page }) => {
    await page.fill('input[type="email"]', 'hr@enkonix.in');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/$/, { timeout: 10000 });
    
    // Open sidebar if mobile
    const menuButton = page.locator('button:has-text("Menu"), button[aria-label="Menu"]').first();
    if (await menuButton.isVisible()) {
      await menuButton.click();
    }
    
    const expectedRoutes = [
      'Dashboard',
      'Projects',
      'Tasks',
      'Org Chart',
      'User Management',
      'Work Location',
      'Shift Assign',
      'Salary Form',
      'Generate Payslip',
      'My Payslip',
      'Attendance',
      'Manage Employees',
      'Leave Approvals',
      'Chat & Meeting Room',
      'Office IPs',
      'Check Device',
      'Chatbot',
      'Complaints',
      'Voting',
      'AI Analytics',
      'Settings'
    ];
    
    for (const route of expectedRoutes) {
      await expect(page.locator(`text=${route}`).first()).toBeVisible();
    }
  });

  test('Dashboard loads attendance data', async ({ page }) => {
    await page.fill('input[type="email"]', 'hr@enkonix.in');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/$/, { timeout: 10000 });
    
    await expect(page.locator('text=Attendance Dashboard')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('text=Work From Home')).toBeVisible();
    await expect(page.locator('text=Work From Office')).toBeVisible();
    await expect(page.locator('text=Online Users')).toBeVisible();
    await expect(page.locator('text=Offline Users')).toBeVisible();
  });

  test('Calendar view renders correctly', async ({ page }) => {
    await page.fill('input[type="email"]', 'hr@enkonix.in');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/$/, { timeout: 10000 });
    
    await expect(page.locator('text=SMTWTFS').first()).toBeVisible();
    await expect(page.locator('button:has-text("Prev")')).toBeVisible();
    await expect(page.locator('button:has-text("Next")')).toBeVisible();
  });

  test('Add Event modal opens', async ({ page }) => {
    await page.fill('input[type="email"]', 'hr@enkonix.in');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/$/, { timeout: 10000 });
    
    await page.click('button:has-text("Add Event")');
    await expect(page.getByRole('button', { name: 'Add Event' }).nth(1)).toBeVisible();
  });

  test('Department filter works', async ({ page }) => {
    await page.fill('input[type="email"]', 'hr@enkonix.in');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/$/, { timeout: 10000 });
    
    const departmentSelect = page.locator('select').first();
    await expect(departmentSelect).toBeVisible();
    const options = await departmentSelect.locator('option').allTextContents();
    expect(options).toContain('All');
  });

  test('View mode toggle works', async ({ page }) => {
    await page.fill('input[type="email"]', 'hr@enkonix.in');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/$/, { timeout: 10000 });
    
    await page.locator('button:has([data-testid="layout-grid"]), button:has(.lucide-layout-grid)').first().click();
    await page.locator('button:has([data-testid="list"]), button:has(.lucide-list)').first().click();
  });

  test('Theme toggle works', async ({ page }) => {
    await page.fill('input[type="email"]', 'hr@enkonix.in');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/$/, { timeout: 10000 });
    
    const themeButton = page.locator('button:has([data-testid="moon"]), button:has(.lucide-moon), button:has(.lucide-sun)').first();
    await themeButton.click();
    await expect(page.locator('html.dark')).toHaveClass(/dark/);
  });

  test('Notifications panel opens', async ({ page }) => {
    await page.fill('input[type="email"]', 'hr@enkonix.in');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/$/, { timeout: 10000 });
    
    const notificationButton = page.locator('button:has([data-testid="bell"]), button:has(.lucide-bell)').first();
    await notificationButton.click();
    await expect(page.locator('text=No new notifications').or(page.locator('text=Mark all as viewed'))).toBeVisible();
  });

  test('Sign out works', async ({ page }) => {
    await page.fill('input[type="email"]', 'hr@enkonix.in');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/$/, { timeout: 10000 });
    
    // Open sidebar if needed
    const menuButton = page.locator('button:has-text("Menu"), button[aria-label="Menu"]').first();
    if (await menuButton.isVisible()) {
      await menuButton.click();
    }
    
    await page.click('button:has-text("Sign out")');
    await expect(page).toHaveURL(/.*login/);
  });

  test('Calendar month navigation works', async ({ page }) => {
    await page.fill('input[type="email"]', 'hr@enkonix.in');
    await page.fill('input[type="password"]', 'password123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/\/$/, { timeout: 10000 });
    
    await page.click('button:has-text("Next")');
    await page.click('button:has-text("Prev")');
  });

  test('Forgot password flow works', async ({ page }) => {
    await page.click('text=Forgot Password?');
    await expect(page.getByText('Reset Email', { exact: true })).toBeVisible();
    await page.fill('input[type="email"]', 'test@test.com');
    await page.click('button:has-text("Send Reset Email")');
  });
});