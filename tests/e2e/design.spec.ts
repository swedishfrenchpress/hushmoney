import { expect, test } from '@playwright/test';
import { CAPTURE_AUDIO, phoneBrowser, phonePage, writeWav } from './support';

// The design branch's own promises: a pixel payphone on the listener that pulls off
// its hook through every state of a catch, stays still under reduced motion, and
// machines that sing with warped words beside them.

test('the payphone loads, and a sung song takes it through heard, catching and caught', async ({ page: laptop }) => {
  await laptop.addInitScript(CAPTURE_AUDIO);
  await laptop.goto('/');
  await laptop.getByRole('button', { name: 'Modem' }).click();
  await laptop.waitForFunction(() => (window as unknown as { __sung: unknown[] }).__sung.length > 0);
  const sung = await laptop.evaluate(() => (window as unknown as { __sung: { rate: number; data: number[] }[] }).__sung[0]);
  const pad = new Array(Math.round(sung.rate * 1)).fill(0);
  const wav = writeWav('design-song', [...pad, ...sung.data, ...pad], sung.rate);

  const browser = await phoneBrowser({ wav });
  try {
    const phone = await phonePage(browser);
    await expect(phone.locator('.ear.payphone-on canvas.payphone')).toBeAttached({ timeout: 15_000 });
    await phone.evaluate(() => {
      const w = window as unknown as { __states: string[] };
      w.__states = [];
      new MutationObserver(() => w.__states.push(document.querySelector<HTMLElement>('.ear')!.dataset.state!)).observe(document.querySelector('.ear')!, { attributes: true, attributeFilter: ['data-state'] });
    });
    await phone.getByRole('button', { name: 'Tap to listen' }).click();
    await expect(phone.locator('.ear')).toHaveAttribute('data-state', 'caught', { timeout: 30_000 });
    const states = await phone.evaluate(() => (window as unknown as { __states: string[] }).__states);
    const order = ['listening', 'heard', 'catching', 'caught'].map((s) => states.indexOf(s));
    expect(order.every((i) => i >= 0), `states seen: ${states.join(' ')}`).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    await expect(phone.locator('.face.amount')).toContainText(/\d+ sats/);
  } finally {
    await browser.close();
  }
});

test('with reduced motion the pixel payphone renders still without WebGL', async () => {
  const browser = await phoneBrowser({});
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', baseURL: 'http://localhost:5193' });
    const phone = await context.newPage();
    await phone.goto('/listen');
    await phone.waitForTimeout(800);
    await expect(phone.locator('.ear.payphone-on canvas.payphone')).toBeVisible();
    await expect(phone.locator('canvas.orb')).toHaveCount(0);
  } finally {
    await browser.close();
  }
});

test('listening sends rings out to the edges and the glow follows the room; reduced motion sends none', async () => {
  // A room: soft noise that swells and falls, so the level moves.
  const room = Array.from({ length: 48_000 * 12 }, (_, i) => (Math.random() * 2 - 1) * 0.08 * (0.6 + 0.4 * Math.sin(i / 9000)));
  const browser = await phoneBrowser({ wav: writeWav('room', room, 48_000) });
  try {
    const phone = await phonePage(browser);
    await phone.getByRole('button', { name: 'Tap to listen' }).click();
    await expect.poll(() => phone.locator('.ear .ring').count(), { timeout: 5_000 }).toBeGreaterThan(0);
    // A ring reaches past the orb, at least twice its width.
    const reach = await phone.locator('.ear .ring').first().evaluate((r) => Number(getComputedStyle(r).getPropertyValue('--reach')));
    expect(reach).toBeGreaterThanOrEqual(2);
    await expect
      .poll(() => phone.locator('.ear .disc').evaluate((el) => Number((el as HTMLElement).style.getPropertyValue('--level') || 0)), { timeout: 10_000 })
      .toBeGreaterThan(0);
    // Stopping clears the room.
    await phone.locator('.ear').click();
    await expect(phone.locator('.ear')).toHaveAttribute('data-state', 'idle');
    expect(await phone.locator('.ear .disc').evaluate((el) => (el as HTMLElement).style.getPropertyValue('--level'))).toBe('0');

    const still = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', baseURL: 'http://localhost:5193' });
    const calm = await still.newPage();
    await calm.goto('/listen');
    await calm.getByRole('button', { name: 'Tap to listen' }).click();
    await calm.waitForTimeout(2500);
    await expect(calm.locator('.ear .ring')).toHaveCount(0);
  } finally {
    await browser.close();
  }
});

test('the laptop page links to its own How it works page', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'How it works' }).click();
  await expect(page).toHaveURL(/\/how$/);
  await expect(page.getByRole('heading', { name: 'How it works' })).toBeVisible();
  await page.getByRole('link', { name: 'Hush Money' }).click();
  await expect(page.locator('.title')).toBeVisible();
});

test('How it works is a picture book you can play: the notes, and a tune made from the song bytes', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/how');
  await expect(page.locator('.chap')).toHaveCount(4);
  await expect(page.locator('.bar')).toHaveCount(17);
  const heights = () => page.locator('.bar').evaluateAll((bars) => bars.map((b) => (b as SVGElement).style.height).join());
  const before = await heights();
  await page.getByRole('button', { name: 'Roll another' }).click();
  expect(await heights()).not.toBe(before);
  await expect(page.locator('.tdot')).toHaveCount(9);
  await page.getByRole('button', { name: 'F♯' }).first().click();
  await page.getByRole('button', { name: 'Play the tune' }).click();
  // Simple is the default; Advanced adds the technical detail, and its link opens that way.
  await expect(page.locator('.deep').first()).toBeHidden();
  await page.getByRole('button', { name: 'Advanced' }).click();
  await expect(page.locator('#c1 .deep').first()).toContainText('NUT-13');
  await expect(page.locator('.hex')).toHaveText(/^32( [0-9a-f]{2}){16}$/);
  await expect(page).toHaveURL(/#advanced$/);
  await page.getByRole('button', { name: 'Simple' }).click();
  await expect(page.locator('.deep').first()).toBeHidden();
  expect(errors).toEqual([]);
});

test('the sound check rings the chime and the letters, without a song', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?air');
  await page.waitForFunction(() => !document.querySelector('#sing')!.hasAttribute('data-intro'), null, { timeout: 15_000 });
  await page.locator('.title').click();
  await page.locator('.title').click();
  // The letters are each in their own mask, so they can move one at a time.
  await expect(page.locator('.title .ch:not(.sp) > span')).toHaveCount(9);
  expect(errors).toEqual([]);
});

test('tap a machine: it takes the screen and sings with rings round it, and Stop or Escape gives the page back', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(CAPTURE_AUDIO);
  await page.goto('/?air');
  await page.waitForFunction(() => !document.querySelector('#sing')!.hasAttribute('data-intro'), null, { timeout: 15_000 });
  // Every machine has its picture.
  const painted = (selector: string) =>
    page.evaluate(
      (sel) =>
        [...document.querySelectorAll<HTMLCanvasElement>(sel)].map((c) => {
          const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
          let n = 0;
          for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
          return n;
        }),
      selector,
    );
  const row = await painted('.machine canvas');
  expect(row).toHaveLength(3);
  for (const n of row) expect(n).toBeGreaterThan(800);

  await page.getByRole('button', { name: 'Modem' }).click();
  await expect(page.locator('.stop')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.show-note')).toHaveText('Money’s talking. Hold your phone close.');
  // It has the screen: its picture is large, on the left, with the words to its right, and the strip can't be reached.
  const box = (await page.locator('.singer').boundingBox())!;
  const words = (await page.locator('.show-note').boundingBox())!;
  const size = page.viewportSize()!;
  expect(box.width).toBeGreaterThanOrEqual(320);
  expect(box.width % 80).toBe(0); // a whole number of screen pixels to each of its own
  expect(box.x + box.width).toBeLessThanOrEqual(size.width / 2);
  expect(words.x).toBeGreaterThanOrEqual(size.width / 2);
  await expect(page.locator('.steps')).toHaveAttribute('inert', '');
  // The code is still there for a phone that isn't listening yet, up in the corner.
  await expect(page.locator('.show-scan .qr svg')).toBeVisible();
  await expect(page.locator('.show-hint')).toHaveText('No phone listening yet? Scan this to catch the bitcoin.');
  // One song is playing, and its sound is drawn leaving the machine.
  expect(await page.evaluate(() => (window as unknown as { __sung: unknown[] }).__sung.length)).toBe(1);
  await expect.poll(async () => (await painted('.waves'))[0]!, { timeout: 5_000 }).toBeGreaterThan(200);

  await page.locator('.stop').click();
  await expect(page.locator('.show')).toBeHidden();
  await expect(page.locator('.steps')).not.toHaveAttribute('inert');
  // The same song again, on another machine, and Escape stops it.
  await page.getByRole('button', { name: 'Payphone' }).click();
  await expect(page.locator('.stop')).toBeVisible({ timeout: 30_000 });
  await page.keyboard.press('Escape');
  await expect(page.locator('.show')).toBeHidden();
  await expect(page.locator('.status')).toHaveText('Volume up, no headphones.');
  expect(errors).toEqual([]);
});

test('on a developer machine a refused song is still sung, as practice with nothing to catch', async ({ page }) => {
  await page.route('**/api/song', (route) => route.fulfill({ status: 429, json: { error: "That's all the singing for today. Come back tomorrow." } }));
  await page.addInitScript(CAPTURE_AUDIO);
  await page.goto('/?air');
  await page.getByRole('button', { name: 'Computer' }).click();
  await expect(page.locator('.show-note')).toHaveText('Practice. No coins in this one.', { timeout: 30_000 });
  await expect.poll(() => page.evaluate(() => (window as unknown as { __sung: unknown[] }).__sung.length)).toBe(1);
  await page.locator('.stop').click();
  await expect(page.locator('.status')).toHaveText('Volume up, no headphones.');
});

test('the pictures wait for the sound: with a speaker two seconds late, the rings start two seconds late', async ({ page }) => {
  // An AirPlay speaker plays about two seconds after the browser's audio clock says it does.
  await page.addInitScript(() => Object.defineProperty(AudioContext.prototype, 'outputLatency', { get: () => 2 }));
  await page.route('**/api/song', (route) => route.fulfill({ status: 429, json: { error: 'no' } }));
  await page.goto('/?air');
  const rings = () =>
    page.evaluate(() => {
      const c = document.querySelector<HTMLCanvasElement>('.waves')!;
      const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
      let n = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
      return n;
    });
  await page.getByRole('button', { name: 'Payphone' }).click();
  await expect(page.locator('.stop')).toBeVisible({ timeout: 30_000 });
  // The song has been playing for a second and none of it has reached the speaker yet.
  await page.waitForTimeout(1000);
  expect(await rings()).toBe(0);
  // Then it has, and the rings go out.
  await expect.poll(rings, { timeout: 6_000 }).toBeGreaterThan(200);
});
