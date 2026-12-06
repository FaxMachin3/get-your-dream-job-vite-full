import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('**/health', (route) =>
    route.fulfill({ json: { status: 'ok' } })
  );
});

test('lazy auth routes, history and protected redirects survive the router upgrade', async ({
  page
}) => {
  await page.goto('/login');
  await expect(
    page.getByRole('heading', { name: 'Login', exact: true })
  ).toBeVisible();
  await page.getByRole('link', { name: 'Sign-up', exact: true }).click();
  await expect(page).toHaveURL(/\/candidate-sign-up$/);
  await expect(page.getByLabel('Github Username')).toBeVisible();
  await page
    .getByRole('link', { name: 'Recruiter Sign-up', exact: true })
    .click();
  await expect(page).toHaveURL(/\/recruiter-sign-up$/);
  await expect(page.getByLabel('Your Company Name')).toBeVisible();
  await page.goBack();
  await expect(page.getByLabel('Github Username')).toBeVisible();
  await page.goto('/job-listing');
  await expect(page).toHaveURL(/\/login$/);
  await expect(
    page.getByRole('heading', { name: 'Login', exact: true })
  ).toBeVisible();
});

test('the upgraded Axios browser adapter sends login JSON', async ({
  page
}) => {
  await page.route('**/api/v1/auth', (route) =>
    route.fulfill({
      status: 401,
      json: { errors: [{ msg: 'Invalid credentials' }] }
    })
  );
  await page.goto('/login');
  await page.getByLabel('Email', { exact: true }).fill('smoke@example.test');
  await page.getByLabel('Password', { exact: true }).fill('test-password');
  const pending = page.waitForRequest((request) =>
    request.url().endsWith('/api/v1/auth')
  );
  await page.getByRole('button', { name: 'Login', exact: true }).click();
  const request = await pending;
  expect(request.method()).toBe('POST');
  expect(request.postDataJSON()).toEqual({
    email: 'smoke@example.test',
    password: 'test-password'
  });
});
