// The live-demo script as an automated browser test. Each test is one step
// of the story and they run in order against the same database.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

test.describe.configure({ mode: 'serial' });

const PASSWORD = 'test-password'; // set by the test seed, see server/tests/helpers.js
const sampleData = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../sample-data');
const sample = (name) => path.join(sampleData, name);

let alphaProjectPath; // e.g. /projects/1, captured in the first step

async function submitLogin(page, email, password) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Log in' }).click();
}

// Logs in and waits until the app shell is showing.
async function login(page, email) {
  await submitLogin(page, email, PASSWORD);
  await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible();
}

async function upload(page, filePath) {
  await page.getByLabel('Document file').setInputFiles(filePath);
  await page.getByRole('button', { name: 'Upload' }).click();
}

const changeCard = (page, fieldName) =>
  page.getByTestId('change-card').filter({ has: page.getByRole('heading', { name: fieldName }) });

test('login rejects a wrong password and protects pages', async ({ page }) => {
  await page.goto('/projects');
  await expect(page).toHaveURL(/\/login$/);

  await submitLogin(page, 'designer@alpha.test', 'wrong-password');
  await expect(page.getByRole('alert')).toHaveText('Invalid email or password.');
  await expect(page).toHaveURL(/\/login$/);
});

test('designer uploads two versions; an AI timeout is shown and retry succeeds', async ({ page }) => {
  await login(page, 'designer@alpha.test');
  await expect(page.getByRole('heading', { name: 'Alpha projects' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Maple Court/ })).toHaveCount(0);

  await page.getByRole('link', { name: /Cedar Heights/ }).click();
  await expect(page.getByRole('heading', { name: 'Cedar Heights' })).toBeVisible();
  alphaProjectPath = new URL(page.url()).pathname;

  // An invalid file is refused with a clear message and nothing is stored.
  await page.getByLabel('Document file').setInputFiles({
    name: 'floorplan.png',
    mimeType: 'image/png',
    buffer: Buffer.from('not a document'),
  });
  await page.getByRole('button', { name: 'Upload' }).click();
  await expect(page.getByRole('alert')).toHaveText('Only .txt and text-based .pdf files are accepted.');
  await expect(page.getByText('No documents have been uploaded for this project yet.')).toBeVisible();

  await upload(page, sample('alpha-project-a-v1.txt'));
  await expect(page.getByRole('status')).toHaveText('Uploaded alpha-project-a-v1.txt as version 1.');
  await upload(page, sample('alpha-project-a-v2.txt'));
  await expect(page.getByRole('status')).toHaveText('Uploaded alpha-project-a-v2.txt as version 2.');

  // Both versions are kept, with uploader, and the original text is stored.
  const history = page.locator('section.card', { has: page.getByRole('heading', { name: 'Version history' }) });
  await expect(history.getByRole('row')).toHaveCount(3); // header + 2 versions
  await expect(history.getByRole('row', { name: /Version 1/ })).toContainText('Alpha Designer');
  await history.getByRole('row', { name: /Version 1/ }).getByRole('button', { name: 'View' }).click();
  await expect(history.locator('pre')).toContainText('Entrance facade: limestone.');

  // First AI run times out: the failure is shown, the uploads are untouched.
  await page.getByRole('button', { name: 'Run AI comparison' }).click();
  await expect(page.getByRole('alert')).toHaveText('AI request timed out after 20 seconds.');
  const comparisons = page.locator('section.card', { has: page.getByRole('heading', { name: 'AI comparison' }) });
  await expect(comparisons.getByRole('row', { name: /Version 1 → 2/ })).toContainText('Failed');
  await expect(history.getByRole('row')).toHaveCount(3);
  await expect(page.getByTestId('change-card')).toHaveCount(0);

  // Retry succeeds and produces three pending changes.
  await comparisons.getByRole('button', { name: 'Retry' }).click();
  await expect(comparisons.getByRole('row', { name: /Version 1 → 2/ })).toContainText('Completed');
  await expect(comparisons.getByRole('row', { name: /Version 1 → 2/ })).toContainText('3 change(s) found');
  await expect(page.getByTestId('change-card')).toHaveCount(3);
  await expect(comparisons.getByRole('button', { name: 'Retry' })).toHaveCount(0);

  const facade = changeCard(page, 'Entrance facade');
  await expect(facade).toContainText('limestone');
  await expect(facade).toContainText('terracotta');
  await expect(facade).toContainText('Entrance facade: terracotta.');
  await expect(facade.getByText('AI-inferred')).toHaveCount(1); // marketing impact only
  await expect(facade.getByText('Pending', { exact: true })).toBeVisible();

  // A designer can watch the review queue but has no way to approve.
  await page.getByRole('link', { name: 'Pending review' }).click();
  await expect(page.getByTestId('change-card')).toHaveCount(3);
  await expect(page.getByRole('button', { name: 'Approve' })).toHaveCount(0);

  // Calling the API directly as a designer is refused by the server.
  const changeId = await page.evaluate(async () => {
    const res = await fetch('/api/changes?status=pending');
    return (await res.json()).changes[0].id;
  });
  const direct = await page.request.post(`/api/changes/${changeId}/decision`, {
    data: { decision: 'approved', comment: 'self-approval' },
  });
  expect(direct.status()).toBe(403);
});

test('marketing sees nothing before approval and cannot open the review page', async ({ page }) => {
  await login(page, 'marketing@alpha.test');
  await expect(page.getByRole('link', { name: 'Pending review' })).toHaveCount(0);

  await page.getByRole('link', { name: 'Approved changes' }).click();
  await expect(page.getByText('No changes have been approved yet.')).toBeVisible();

  await page.getByRole('link', { name: 'Alerts' }).click();
  await expect(page.getByText('No alerts for your department yet.')).toBeVisible();

  await page.goto('/review');
  await expect(page.getByRole('alert')).toHaveText('You do not have permission to view this page.');
  await expect(page.getByTestId('change-card')).toHaveCount(0);

  // The project page shows no versions or pending changes to Marketing.
  await page.goto(alphaProjectPath);
  await expect(page.getByRole('heading', { name: 'Cedar Heights' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Version history' })).toHaveCount(0);
  await expect(page.getByText('No changes have been approved for this project yet.')).toBeVisible();
});

test('reviewer must comment to reject, then approves one change', async ({ page }) => {
  await login(page, 'reviewer@alpha.test');
  await page.getByRole('link', { name: 'Pending review' }).click();
  await expect(page.getByTestId('change-card')).toHaveCount(3);

  // Alpha's settings require a comment on rejection.
  const area = changeCard(page, 'Clubhouse area');
  await area.getByRole('button', { name: 'Reject' }).click();
  await expect(area.getByRole('alert')).toHaveText('A comment is required when rejecting a change.');
  await area.getByLabel('Reviewer comment').fill('Area not yet confirmed by the architect.');
  await area.getByRole('button', { name: 'Reject' }).click();
  await expect(page.getByRole('status')).toHaveText('Clubhouse area was rejected.');
  await expect(page.getByTestId('change-card')).toHaveCount(2);

  const facade = changeCard(page, 'Entrance facade');
  await facade.getByLabel('Reviewer comment').fill('Confirmed with design lead.');
  await facade.getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByRole('status')).toHaveText('Entrance facade was approved.');
  await expect(page.getByTestId('change-card')).toHaveCount(1); // gallery opening still pending

  // Both decisions are in the history with their comments.
  await page.getByRole('link', { name: 'Decision history' }).click();
  await expect(page.getByRole('row', { name: /Entrance facade/ })).toContainText('Approved');
  await expect(page.getByRole('row', { name: /Entrance facade/ })).toContainText('Confirmed with design lead.');
  await expect(page.getByRole('row', { name: /Clubhouse area/ })).toContainText('Rejected');
});

test('marketing sees only the approved change and gets an alert', async ({ page }) => {
  await login(page, 'marketing@alpha.test');
  await expect(page.getByTestId('alert-badge')).toHaveText('1');

  await page.getByRole('link', { name: 'Approved changes' }).click();
  await expect(page.getByTestId('change-card')).toHaveCount(1);
  const facade = changeCard(page, 'Entrance facade');
  await expect(facade).toContainText('Approved by Alpha Reviewer');
  await expect(facade).toContainText('Confirmed with design lead.');
  await expect(page.getByText('Clubhouse area')).toHaveCount(0); // rejected
  await expect(page.getByText('Sales gallery opening')).toHaveCount(0); // still pending

  await page.getByRole('link', { name: /Alerts/ }).click();
  await expect(page.getByTestId('alert')).toHaveCount(1);
  await expect(page.getByTestId('alert')).toContainText('Entrance facade changed from "limestone" to "terracotta"');
  await page.getByRole('button', { name: 'Mark as read' }).click();
  await expect(page.getByTestId('alert-badge')).toHaveCount(0);

  // Still read after a reload: the state is stored on the server.
  await page.reload();
  await expect(page.getByTestId('alert')).toContainText('Read');
  await expect(page.getByTestId('alert-badge')).toHaveCount(0);
});

test('sales gets no alert for a change that does not affect sales', async ({ page }) => {
  await login(page, 'sales@alpha.test');
  await page.getByRole('link', { name: 'Alerts' }).click();
  await expect(page.getByText('No alerts for your department yet.')).toBeVisible();
});

test('Beta Reviewer cannot reach Alpha data by URL or API', async ({ page }) => {
  await login(page, 'reviewer@beta.test');
  await expect(page.getByRole('heading', { name: 'Beta projects' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Maple Court/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Cedar Heights/ })).toHaveCount(0);

  // Direct URL to the Alpha project.
  await page.goto(alphaProjectPath);
  await expect(page.getByRole('alert')).toHaveText('Project not found.');
  await expect(page.getByRole('heading', { name: 'Cedar Heights' })).toHaveCount(0);

  // Beta's own queues contain nothing from Alpha.
  await page.getByRole('link', { name: 'Pending review' }).click();
  await expect(page.getByText('Nothing is waiting for review.')).toBeVisible();
  await page.getByRole('link', { name: 'Approved changes' }).click();
  await expect(page.getByText('No changes have been approved yet.')).toBeVisible();

  // Direct API calls with Beta's session.
  const alphaProjectId = alphaProjectPath.split('/').pop();
  expect((await page.request.get(`/api/projects/${alphaProjectId}`)).status()).toBe(404);
  expect((await page.request.get(`/api/projects/${alphaProjectId}/versions`)).status()).toBe(404);
  const decision = await page.request.post('/api/changes/3/decision', {
    data: { decision: 'approved', comment: 'cross-organisation attempt' },
  });
  expect(decision.status()).toBe(404);
});

test('logging out ends the session', async ({ page }) => {
  await login(page, 'reviewer@alpha.test');
  await expect(page.getByRole('heading', { name: 'Alpha projects' })).toBeVisible();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL(/\/login$/);

  await page.goto('/review');
  await expect(page).toHaveURL(/\/login$/);
  expect((await page.request.get('/api/projects')).status()).toBe(401);
});
