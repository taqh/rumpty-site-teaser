// Records the site's own animations frame by frame at 30 fps.
// The page runs on a fake clock (Playwright's page.clock fakes timers, rAF and performance.now),
// and every Web Animation is held at the same fake time, so each capture is exactly 1/30 s later.
// Usage: node capture/record.mjs [name ...]   (no names records every shot)
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import { OUT_DIR, SITE_URL, launchArgs } from './config.mjs';

const FPS = 30;
const ONLY = process.argv.slice(2);
const browser = await chromium.launch(launchArgs);

/** Holds every Web Animation (CSS and motion's accelerated ones) at fake time `ms`; ones past their end are finished so their promises resolve. */
const syncAnimations = (page) =>
  page.evaluate(() => {
    const now = performance.now();
    for (const a of document.getAnimations()) {
      a.__t0 ??= now - (a.currentTime ?? 0);
      const t = now - a.__t0;
      const end = a.effect?.getComputedTiming().endTime ?? Infinity;
      if (Number.isFinite(end) && t >= end) { if (a.playState !== 'finished') a.finish(); continue; }
      a.pause();
      a.currentTime = t;
    }
  });

/**
 * One shot: load `route`, run `setup` (scroll, extra CSS), then advance the clock a frame at a time
 * and capture `frames` frames. `lead` frames run before the first capture. `speed` below 1 records in slow motion
 * (the page's clock moves `speed` x 1/30 s per frame), so the animation is smooth, not held frames.
 */
const shot = async (name, { route = '/', frames, lead = 0, setup, step, theme = 'dark', height = 900, jpeg = false, scale = 2, clip, speed = 1 }) => {
  if (ONLY.length && !ONLY.includes(name)) return;
  const dir = `${OUT_DIR}/${name}`;
  fs.rmSync(dir, { force: true, recursive: true });
  fs.mkdirSync(dir, { recursive: true });
  const ctx = await browser.newContext({ colorScheme: theme, deviceScaleFactor: scale, viewport: { height, width: 1440 } });
  await ctx.addInitScript((t) => localStorage.setItem('theme', t), theme);
  // Web Animations made by script start on the fake clock: stamp each with the fake time it was made, and hold it there.
  await ctx.addInitScript(() => {
    const animate = Element.prototype.animate;
    Element.prototype.animate = function (...args) {
      const a = animate.apply(this, args);
      a.__t0 = performance.now();
      a.pause();
      a.currentTime = 0;
      return a;
    };
  });
  await ctx.route(/rumptycloud\.com/, (r) => r.abort());
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 200)));
  await page.clock.install({ time: new Date('2026-12-21T10:00:00Z') });
  await page.clock.pauseAt(new Date('2026-12-21T10:00:00Z'));
  await page.goto(SITE_URL + route, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: 'nextjs-portal, [data-nextjs-toast] { display: none !important; } ::-webkit-scrollbar { display: none; }' });
  if (setup) await setup(page);
  const tick = async () => { await page.clock.runFor((1000 / FPS) * speed); await syncAnimations(page); };
  for (let i = 0; i < lead; i++) await tick();
  for (let i = 0; i < frames; i++) {
    if (step) await step(page, i);
    await tick();
    const f = `${String(i).padStart(4, '0')}.${jpeg ? 'jpg' : 'png'}`;
    await page.screenshot({ clip, path: `${dir}/${f}`, ...(jpeg ? { quality: 94, type: 'jpeg' } : {}) });
  }
  await ctx.close();
  console.log(name, frames, 'frames');
};

/** Scrolls so the element matching `selector` has its top `offset` px below the viewport top. */
const scrollTo = (selector, offset = 0) => async (page) => {
  await page.evaluate(([s, o]) => {
    const el = document.querySelector(s);
    window.scrollTo({ behavior: 'instant', top: el.getBoundingClientRect().top + window.scrollY - o });
  }, [selector, offset]);
  await page.waitForTimeout(300);
};

// The hero from the first paint: heading blurs in, the underline draws, the sprout grows and the butterfly lands.
// Captured at 3x and only the top 620 px, so the camera can sit close on "eco".
await shot('hero', { clip: { height: 620, width: 1440, x: 0, y: 0 }, frames: 230, scale: 3 });

/** Scrolls the window to `y`. */
const scrollY = (y) => async (page) => { await page.evaluate((v) => window.scrollTo({ behavior: 'instant', top: v }), y); await page.waitForTimeout(300); };

// The hero demo: the green dither slab rises in and the terminal runs its script.
await shot('terminal', { frames: 360, jpeg: true, setup: scrollY(170) });

// The building blocks: both rows of product cards and their loops, in one tall capture.
await shot('products', { frames: 240, height: 1300, jpeg: true, setup: scrollTo('#products', 40) });

// Closer to your users: the latency bars.
await shot('lagos', { frames: 120, jpeg: true, setup: scrollTo('#lagos', 40) });

// Sun by day, batteries by night: the power mix chart rises and splits, at 0.4x so it reads slowly.
await shot('energy', { frames: 170, jpeg: true, setup: scrollTo('#energy', 40), speed: 0.4 });

// The NDPC registration in the footer.
await shot('footer', { frames: 1, setup: scrollY(100000) });

await browser.close();
