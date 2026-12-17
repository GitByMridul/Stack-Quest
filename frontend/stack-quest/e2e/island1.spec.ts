import { Page, expect, test } from '@playwright/test';

/** Answers whatever creature is on screen (badly, on purpose) until the results screen shows. */
async function playThrough(page: Page) {
  const results = page.getByRole('heading', { name: /Level complete|Interview over/ });
  const next = page.getByRole('button', { name: /Next creature|See results/ });
  for (let i = 0; i < 40; i++) {
    await page.locator('.encounter .hint-row, .results h2').first().waitFor(); // hint-row only exists while answering
    if (await results.isVisible()) return;
    const answer = page.getByLabel(/Your answer|Your explanation/);
    if (await answer.isVisible()) {
      await answer.fill('no idea');
      await page.getByRole('button', { name: 'Cast', exact: true }).click();
      await page.locator('.options, .rating').first().waitFor(); // a failed recall on a Choice Golem reveals options
      if (await page.locator('.options').isVisible()) await page.locator('.options button').first().click();
    } else if (await page.locator('.code-lines').isVisible()) {
      await page.locator('.code-lines button').first().click();
    } else if (await page.getByRole('button', { name: 'Cast order' }).isVisible()) {
      await page.getByRole('button', { name: 'Cast order' }).click();
    } else if (await page.getByRole('button', { name: 'Give up' }).isVisible()) {
      await page.getByRole('button', { name: 'Give up' }).click();
    }
    await next.click();
  }
}

test('Island 1 L1 is playable end-to-end in 2D mode and misses come back for review', async ({ page }) => {
  const t0 = new Date('2026-03-01T10:00:00');
  await page.clock.setFixedTime(t0);
  await page.addInitScript(() => localStorage.setItem('sq-3d', '0'));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'The Full-Stack Citadel' })).toBeVisible();
  await page.getByRole('link', { name: /Component Grove/ }).first().click();
  await page.getByRole('button', { name: /L1 · Roots of TypeScript/ }).click();

  // Codex first, then encounters
  await expect(page.locator('.codex')).toBeVisible();
  await page.getByRole('button', { name: 'Skip codex' }).click();

  // free recall comes first: the right answer scores a critical hit
  const prompt = page.locator('.prompt');
  await expect(prompt).toBeVisible();
  await playThrough(page);
  await expect(page.getByText('Recall accuracy')).toBeVisible();
  await expect(page.locator('.result-list li').filter({ hasNotText: '(second chance)' })).toHaveCount(9);
  await expect(page.locator('.result-list li').filter({ hasText: '(second chance)' }).first()).toBeVisible(); // misses returned in-run

  // L2 unlocked
  await page.getByRole('link', { name: 'Back to the island' }).click();
  await expect(page.getByRole('button', { name: /L2 · Template Canopy/ })).toBeEnabled();

  // 5 minutes later the missed creatures are due again
  await page.clock.setFixedTime(new Date(t0.getTime() + 5 * 60_000));
  await page.getByRole('link', { name: /Daily Review/ }).click();
  await expect(page.locator('.hud')).toContainText('Creature 1 /');
});

test('a correct recall is a critical hit', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('sq-3d', '0'));
  await page.goto('/play/component-grove/1');
  await page.getByRole('button', { name: 'Skip codex' }).click();
  // one answer that names every L1 key idea, so whichever text creature comes first is recalled
  const all = 'unknown erased narrowing discriminated union generics bootstrapApplication emulated encapsulation NgModule imports dependencies lazy';
  for (let i = 0; i < 9; i++) {
    await page.locator('.encounter .hint-row').waitFor();
    const answer = page.getByLabel(/Your answer|Your explanation/);
    if (await answer.isVisible()) {
      await answer.fill(all);
      await page.getByRole('button', { name: 'Cast', exact: true }).click();
      await expect(page.locator('.verdict')).toHaveText(/Critical hit/);
      return;
    }
    if (await page.locator('.code-lines').isVisible()) await page.locator('.code-lines button').first().click();
    else await page.getByRole('button', { name: 'Cast order' }).click();
    await page.getByRole('button', { name: /Next creature/ }).click();
  }
  throw new Error('no text creature found');
});

test('3D world renders a canvas without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await expect(page.locator('sq-world-map canvas')).toBeVisible();
  await page.goto('/island/component-grove');
  await expect(page.locator('sq-island-hub canvas')).toBeVisible();
  expect(errors).toEqual([]);
});

test('progress syncs across two browsers for one user (needs the .NET API on :5180)', async ({ browser, request }) => {
  const up = await request.get('/api/health').then((r) => r.ok(), () => false);
  test.skip(!up, 'API not running');
  const email = `e2e-${Date.now()}@example.com`;
  const a = await (await browser.newContext()).newPage();
  await a.addInitScript(() => localStorage.setItem('sq-3d', '0'));
  await a.goto('/account');
  await a.getByLabel('Email').fill(email);
  await a.getByLabel('Password').fill('Passw0rd!');
  await a.getByRole('button', { name: 'Create account' }).click();
  await expect(a.getByText(`Signed in as ${email}`)).toBeVisible();
  await a.goto('/play/component-grove/1');
  await a.getByRole('button', { name: 'Skip codex' }).click();
  await playThrough(a);
  await expect(a.getByText('Recall accuracy')).toBeVisible();
  await a.waitForTimeout(500); // let the post-run sync finish

  const b = await (await browser.newContext()).newPage();
  await b.addInitScript(() => localStorage.setItem('sq-3d', '0'));
  await b.goto('/account');
  await b.getByLabel('Email').fill(email);
  await b.getByLabel('Password').fill('Passw0rd!');
  await b.getByRole('button', { name: 'Sign in' }).click();
  await expect(b.getByText(`Signed in as ${email}`)).toBeVisible();
  await b.goto('/island/component-grove');
  await expect(b.getByRole('button', { name: /L1 · Roots of TypeScript/ })).toContainText('cleared');
});
