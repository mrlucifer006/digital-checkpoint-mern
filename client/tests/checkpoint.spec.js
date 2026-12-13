import { once } from 'node:events';
import { createRequire } from 'node:module';
import { test as base, expect } from '@playwright/test';
import { preview } from 'vite';

const require = createRequire(import.meta.url);
require('../../server/tests/setupEnv.js');
const db = require('../../server/tests/helpers/testDb.js');
const app = require('../../server/src/app.js');

// Each browser test gets the production client, the real API and its own seeded database.
const test = base.extend({
  // Playwright reads fixture dependencies from this destructuring, so it must stay `{}`.
  // eslint-disable-next-line no-empty-pattern
  baseURL: async ({}, use) => {
    let api;
    let client;
    try {
      await db.startDb();
      await db.resetDb();
      api = app.listen(0, '127.0.0.1');
      await once(api, 'listening');
      client = await preview({
        preview: {
          host: '127.0.0.1',
          port: 0,
          proxy: { '/api': 'http://127.0.0.1:' + api.address().port },
        },
      });
      await use('http://127.0.0.1:' + client.httpServer.address().port);
    } finally {
      if (client) await client.close();
      if (api) await new Promise((resolve) => api.close(resolve));
      await db.stopDb();
    }
  },
});

async function signIn(page) {
  await page.goto('/officer');
  await page.getByLabel('Username').fill(db.TEST_OFFICER.username);
  await page.getByLabel('Password').fill(db.TEST_OFFICER.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Checkpoint dashboard' })).toBeVisible();
}

test('a visitor receives a pass and an officer records entry and exit', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Get my pass' }).click();
  await expect(page.getByText('Please choose a route')).toBeVisible();
  await page.getByLabel('Route', { exact: true }).selectOption({ index: 1 });
  await page.getByLabel('Group leader name').fill('Visitor One');
  await page.getByLabel('Phone').fill('+91 98765 43210');
  await page.getByLabel('Group size').fill('4');
  await page.getByRole('button', { name: 'Get my pass' }).click();
  const passCode = await page.getByText(/^DCP-\w{4}-\w{4}$/).innerText();
  await page.reload();
  await expect(page.getByText(passCode)).toBeVisible();
  await expect(page.getByRole('img', { name: 'Pass code QR' })).toBeVisible();

  await signIn(page);
  await page.getByLabel('Pass code').fill(passCode);
  await page.getByRole('button', { name: 'Look up' }).click();
  await page.getByPlaceholder(/Optional note/).fill('Checked group at entry');
  await page.getByRole('button', { name: 'Approve entry' }).click();
  await page.getByRole('button', { name: 'Record exit' }).click();
  await expect(page.getByText('No further actions: this visit is exited.')).toBeVisible();
  await page.reload();
  await page.getByRole('row', { name: /Visitor One.*Exited/ }).click();
  await expect(page.getByText(/Checked group at entry/)).toBeVisible();
});

test('a delayed approval respects the current filter and selected group', async ({ page }) => {
  await db.createVisit(app, { leaderName: 'First group' });
  await db.createVisit(app, { leaderName: 'Second group' });
  await signIn(page);
  const row = (name) => page.getByRole('row', { name });
  await row(/First group/).click();

  let resume;
  const held = new Promise((resolve) => {
    resume = resolve;
  });
  let saved;
  const persisted = new Promise((resolve) => {
    saved = resolve;
  });
  await page.route('**/api/visits/*/status', async (route) => {
    const response = await route.fetch();
    saved(response.status());
    await held;
    await route.fulfill({ response });
  });
  try {
    await page.getByRole('button', { name: 'Approve entry' }).click();
    expect(await persisted).toBe(200);
    const pending = page.getByRole('button', { name: /^Pending / });
    await pending.click();
    await row(/Second group/).click();
    await expect(row(/First group/)).toHaveCount(0);
    await pending.click();
    expect(await row(/Second group/).isVisible()).toBe(true);

    const refreshed = page.waitForRequest((req) => new URL(req.url()).pathname === '/api/visits');
    resume();
    expect(new URL((await refreshed).url()).searchParams.get('status')).toBe('pending');
    await expect(page.locator('dd').filter({ hasText: 'Second group' })).toBeVisible();
    await expect(row(/First group/)).toHaveCount(0);
  } finally {
    resume();
  }
});
