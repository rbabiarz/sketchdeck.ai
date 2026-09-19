#!/usr/bin/env node
/* Re-captures the five walkthrough plates that only existed as tall (1440x1400)
   full-page shots.

   The walkthrough lays its plates out in a two-column grid and forces
   `aspect-ratio:16/10` with `object-fit:cover`, so a 1440x1400 source loses
   about 36% of its height off the bottom — on the Getting started modal that
   swallowed the LATER button and the checkbox row. Cropping is not the answer
   either: four of the five have real content all the way down to ~1390px.

   These states are therefore re-shot at a true 1440x900 viewport, where the app
   reflows to fit and nothing is lost. They are written alongside the originals
   with a -16x10 suffix; the tall files stay exactly as they are because
   LIFT_Case_Study.html displays them at their natural ratio. */
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const ROOT = __dirname;
const OUT = path.join(ROOT, 'assets', 'case-study');
const PORT = 8851;
const BASE = `http://127.0.0.1:${PORT}`;
const PAGE = 'LIFT_Sample_v3.dc.html';
const VIEWPORT = { width: 1440, height: 900 };

function loadPlaywright() {
  for (const c of [process.env.PLAYWRIGHT_CORE, 'playwright-core',
    '/Users/rbabiarz/.npm/_npx/361ceb562f3b3235/node_modules/playwright-core'].filter(Boolean)) {
    try { return require(c); } catch (e) { /* next */ }
  }
  throw new Error('playwright-core not found');
}

function startServer() {
  const proc = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'],
    { cwd: ROOT, stdio: 'ignore' });
  return new Promise((resolve, reject) => {
    const t0 = Date.now();
    (function poll() {
      http.get(`${BASE}/${PAGE}`, res => { res.resume(); res.statusCode === 200 ? resolve(proc) : setTimeout(poll, 150); })
        .on('error', () => Date.now() - t0 > 8000 ? reject(new Error('server did not start')) : setTimeout(poll, 150));
    })();
  });
}

(async () => {
  const { chromium } = loadPlaywright();
  const server = await startServer();
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));

  /* The route skeleton mounts one frame after a navigation and stays up to ~1s,
     so a single "no skeleton" check passes too early. Require three consecutive
     quiet checks before counting the page as settled. */
  const settle = async (ms = 250) => {
    const deadline = Date.now() + 9000; let quiet = 0;
    while (Date.now() < deadline) {
      const busy = await page.evaluate(() => {
        if (document.querySelector('.lift-skel')) return true;
        const p = document.querySelector('.lift-progress');
        return !!(p && p.offsetParent !== null && getComputedStyle(p).opacity !== '0');
      }).catch(() => false);
      if (!busy) { if (++quiet >= 3) break; } else quiet = 0;
      await page.waitForTimeout(120);
    }
    await page.waitForTimeout(ms);
  };

  const shot = async (file) => {
    const full = path.join(OUT, file);
    const type = file.endsWith('.jpg') ? 'jpeg' : 'png';
    await page.mouse.move(VIEWPORT.width - 1, 1);
    await page.screenshot({ path: full, type, ...(type === 'jpeg' ? { quality: 85 } : {}),
      animations: 'disabled', caret: 'hide' });
    const kb = (fs.statSync(full).size / 1024).toFixed(0);
    console.log(`  ✓ ${file}  ${VIEWPORT.width}×${VIEWPORT.height}  ${kb} KB`);
  };

  const boot = async () => {
    await page.goto(`${BASE}/${PAGE}`, { waitUntil: 'domcontentloaded' });
    await page.locator('[data-screen-label="Sign in"]').first().waitFor({ state: 'visible', timeout: 20000 });
    await page.evaluate(() => document.fonts.ready.then(() => null)).catch(() => null);
    await page.addStyleTag({ content: '*{caret-color:transparent!important}' });
    await page.waitForTimeout(600);
  };

  const login = async () => {
    await page.locator('input[type="password"]').first().fill('sampledeck');
    await page.getByRole('button', { name: /log in/i }).first().click();
    await page.locator('[data-screen-label="Projects home"]').first().waitFor({ state: 'visible', timeout: 15000 });
    await settle(500);
    await page.waitForTimeout(4400);  // let the "Logged in" toast expire so it taints no plate
  };

  try {
    // --- public pair
    await boot();
    await settle(300);
    await shot('signin-default-16x10.jpg');

    await page.getByText('Start free', { exact: true }).first().click({ force: true });
    await page.locator('[data-screen-label="Signup & sandbox"]').first().waitFor({ state: 'visible', timeout: 8000 });
    await settle(300);
    await shot('public-signup-16x10.png');

    // --- home trio
    await boot();
    await login();
    await page.locator('[aria-label="Getting started"]').first()
      .waitFor({ state: 'visible', timeout: 5000 }).catch(() => null);
    await settle(400);
    await shot('dlg-getting-started-16x10.png');

    const close = page.locator('[aria-label="Close getting started"]');
    if (await close.count() && await close.first().isVisible()) {
      await close.first().click({ force: true }); await settle(300);
    }
    await shot('home-drawings-16x10.png');

    await page.locator('[role="tab"]').filter({ hasText: 'Reports' }).first().click({ force: true });
    await page.locator('[data-screen-label="Project reports"]').first().waitFor({ state: 'visible', timeout: 8000 });
    await settle(350);
    await page.getByRole('button', { name: /^preview$/i }).first().click({ force: true });
    await settle(350);
    await shot('home-reports-preview-16x10.png');
  } finally {
    await browser.close();
    server.kill();
  }

  if (errors.length) { console.error('\nconsole errors:\n' + errors.join('\n')); process.exit(1); }
  console.log('\nall five plates captured at a true 16:10');
})().catch(e => { console.error(e); process.exit(1); });
