import { expect, test, type Page } from '@playwright/test';

const watch = (page: Page) => { const bad: string[] = []; page.on('pageerror', (e) => bad.push(e.message)); page.on('console', (m) => m.type() === 'error' && bad.push(m.text())); return bad; };
const ready = (page: Page) => page.waitForFunction(() => '__world' in window, undefined, { timeout: 60_000 });

test('every page opens cleanly, fits the screen and has one heading @phone', async ({ page }) => {
  const bad = watch(page); await page.goto('/'); await ready(page);
  for (const [hash, h1] of [['home', 'Your voice'], ['speak', ''], ['circles', 'Which kite'], ['partner', 'Bring your'], ['community', 'crowd']]) {
    await page.goto(`/#/${hash}`); await expect(page.locator('h1')).toHaveCount(1); await expect(page.locator('h1')).toContainText(h1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
  expect(bad).toEqual([]);
});

test('scrolling climbs the well', async ({ page }) => {
  await page.goto('/'); await ready(page); await expect(page.locator('.gauge span')).toHaveText('21.6 m below ground');
  await page.evaluate(() => scrollTo(0, 1e6)); await expect(page.locator('.gauge span')).toHaveText('Ground level');
});

test('every home panel is solid when centred', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 640 }); await page.goto('/'); const n = await page.locator('section .panel').count(); expect(n).toBeGreaterThan(3);
  for (let i = 0; i < n; i++) {
    const p = page.locator('section .panel').nth(i); await p.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await expect.poll(() => p.evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
  }
});

test('a spoken take is heard, scored, saved and exported', async ({ page }) => {
  const bad = watch(page); await page.goto('/#/speak'); await ready(page);
  await page.getByRole('button', { name: 'Start speaking' }).click(); await expect(page.locator('.booth.live')).toBeVisible({ timeout: 15_000 });
  await expect.poll(() => page.evaluate(() => (window as unknown as { __world: { bus: { level: number } } }).__world.bus.level), { timeout: 10_000 }).toBeGreaterThan(0.1);
  await page.waitForTimeout(7000); await page.getByRole('button', { name: 'Finish now' }).click();
  await expect(page.getByRole('heading', { name: 'The well heard you.' })).toBeVisible({ timeout: 15_000 });
  expect(Number(await page.locator('.score strong').innerText())).toBeGreaterThan(20); await expect(page.locator('.tag')).toHaveCount(0);
  await expect(page.getByText('1 speech so far')).toBeVisible();
  await page.getByRole('button', { name: 'Hear it echo' }).click(); await expect(page.getByRole('button', { name: 'Stop the echo' })).toBeVisible(); await page.getByRole('button', { name: 'Stop the echo' }).click();
  for (const [b, f] of [['Save as picture', /png$/], ['Save for 3D printing', /stl$/]] as const) { const d = page.waitForEvent('download'); await page.getByRole('button', { name: b }).click(); expect((await d).suggestedFilename()).toMatch(f); }
  expect(bad).toEqual([]);
});

test('a take started before the 3D has loaded still finishes', async ({ page }) => {
  let release = () => {}; const gate = new Promise<void>((ok) => { release = ok; });
  await page.route('**/*.glb', async (r) => { await gate; await r.continue(); });
  await page.goto('/#/speak'); await page.getByRole('button', { name: 'Watch a sample' }).click(); await expect(page.locator('.booth.live')).toBeVisible();
  release(); await ready(page); await page.waitForTimeout(3000);
  await page.getByRole('button', { name: 'Finish now' }).click(); await expect(page.locator('.score strong')).toBeVisible();
});

test('the topic holds still while the voice moves', async ({ page }) => {
  await page.goto('/#/speak'); await ready(page); await page.getByRole('button', { name: /sample/i }).click();
  await expect(page.locator('.said')).not.toBeEmpty({ timeout: 40_000 }); const seen = new Set<string>();
  for (let i = 0; i < 12; i++) { const r = await page.locator('.topic h1').boundingBox(); seen.add([r!.x, r!.y, r!.width, r!.height].map(Math.round).join()); await page.waitForTimeout(150); }
  expect(seen.size).toBe(1);
});

test('a blocked microphone explains itself and leaves a way on', async ({ page }) => {
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError')); });
  await page.goto('/#/speak'); await page.getByRole('button', { name: 'Start speaking' }).click();
  await expect(page.getByRole('alert')).toContainText('microphone is blocked'); await expect(page.getByRole('button', { name: 'Watch a sample' })).toBeEnabled();
});

test('three answers bring three groups, with working links @phone', async ({ page }) => {
  await page.goto('/#/circles');
  for (const n of ['Starting something up', 'Help with my idea', 'Every week']) await page.getByRole('button', { name: n }).click();
  await expect(page.locator('.matches li')).toHaveCount(3); await expect(page.locator('.matches li').first()).toContainText('Start-up group');
  await expect(page.locator('.matches a').first()).toHaveAttribute('href', /^https:\/\/forms\.gle\//);
  await page.getByRole('button', { name: 'See all thirteen' }).click(); await expect(page.locator('.list li')).toHaveCount(13);
  await page.getByRole('button', { name: 'Building and startups' }).click(); await expect(page.locator('.list li')).toHaveCount(2);
});

test('a new step opens at its top', async ({ page }) => {
  await page.goto('/#/circles');
  for (const n of ['Undergraduate', 'Nerve on a stage', 'Every week']) await page.getByRole('button', { name: n }).click();
  await page.locator('.panel').evaluate((e) => { e.scrollTop = 1e6; }); await page.getByRole('button', { name: 'See all thirteen' }).click();
  await expect(page.locator('.list li')).toHaveCount(13); expect(await page.locator('.panel').evaluate((e) => e.scrollTop)).toBe(0);
});

test('a kite can be picked out of the sky', async ({ page }) => {
  await page.goto('/#/circles'); await ready(page); await page.waitForTimeout(6000);
  const at = await page.evaluate(() => { const w = (window as any).__world; const v = w.kites[8].group.position.clone().project(w.camera); return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight]; }); // eslint-disable-line @typescript-eslint/no-explicit-any
  await page.mouse.click(at[0], at[1]); await expect(page.locator('.list button[aria-expanded=true]')).toHaveCount(1);
});

test('a college brief validates, prices and becomes a WhatsApp message', async ({ page }) => {
  await page.goto('/#/partner'); await page.getByRole('button', { name: 'Write my brief' }).click();
  await expect(page.getByText('Pick at least one thing')).toBeVisible(); await expect(page.getByText('Add a city.')).toBeVisible();
  await page.getByRole('button', { name: 'New Delhi immersion' }).click(); await expect(page.getByText('From ₹5,40,000')).toBeVisible();
  await page.getByLabel('College', { exact: true }).fill('Test College'); await page.getByLabel('City').fill('Pune'); await page.getByLabel('Your name').fill('Asha');
  await page.getByRole('button', { name: 'Write my brief' }).click();
  const href = await page.getByRole('link', { name: 'Send on WhatsApp' }).getAttribute('href'); expect(new URL(href!).searchParams.get('text')).toContain('Asha from Test College, Pune');
  await page.getByRole('button', { name: 'Copy text' }).click(); await expect(page.getByText('Copied.')).toBeVisible();
});

test('the companies door opens the company form', async ({ page }) => { await page.goto('/'); await page.getByRole('link', { name: 'Brief a team' }).click(); await expect(page.locator('h1')).toHaveText('Brief a student team.'); });

test('without WebGL the site still works over a still picture', async ({ page }) => {
  await page.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, t: string, ...a: unknown[]) { return /webgl/.test(t) ? null : g.call(this, t as '2d', ...(a as [])); } as typeof g; });
  await page.goto('/#/circles'); await expect(page.locator('.backdrop.none')).toBeAttached(); await expect(page.getByRole('button', { name: 'Undergraduate' })).toBeVisible();
});
