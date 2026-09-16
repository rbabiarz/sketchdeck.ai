#!/usr/bin/env node
/* Runtime checks for LIFT_Case_Study.html: serves the folder, loads the page in
   headless Chromium and verifies what the static --check in build_case_study.py
   cannot: no horizontal scroll at four widths, no console errors, every image
   loads, the contents rail follows the scroll, print and dark media apply, and
   the skip link is first in the tab order. Exit code 1 on any failure. */
'use strict';
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const ROOT = __dirname;
const PORT = 8813;
const BASE = `http://127.0.0.1:${PORT}`;
const PAGE = 'LIFT_Case_Study.html';

function loadPlaywright() {
  for (const c of [process.env.PLAYWRIGHT_CORE, 'playwright-core', '/Users/rbabiarz/.npm/_npx/361ceb562f3b3235/node_modules/playwright-core'].filter(Boolean)) {
    try { return require(c); } catch (e) { /* next */ }
  }
  throw new Error('playwright-core not found');
}
function startServer() {
  const proc = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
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
  const fails = [];
  const ok = (cond, msg) => { if (!cond) fails.push(msg); console.log((cond ? '  ✓ ' : '  ✗ ') + msg); };
  try {
    for (const width of [1440, 900, 700, 400]) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 } });
      const page = await ctx.newPage();
      const errors = []; page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); }); page.on('pageerror', e => errors.push(e.message));
      await page.goto(`${BASE}/${PAGE}`, { waitUntil: 'load' });
      await page.evaluate(async () => { const imgs = [...document.images]; imgs.forEach(i => { i.loading = 'eager'; }); await Promise.all(imgs.map(i => i.complete ? null : new Promise(r => { i.onload = i.onerror = r; }))); });
      const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, broken: [...document.images].filter(i => !i.naturalWidth).map(i => i.getAttribute('src')), wide: [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1 && getComputedStyle(e).position !== 'fixed').slice(0, 5).map(e => e.tagName + (e.className ? '.' + String(e.className).split(' ')[0] : '')) }));
      ok(m.sw <= m.cw, `${width}px: no horizontal scroll (scrollWidth ${m.sw} vs ${m.cw}) ${m.wide.length ? 'wide: ' + m.wide.join(', ') : ''}`);
      ok(m.broken.length === 0, `${width}px: all images load${m.broken.length ? ' (broken: ' + m.broken.slice(0, 3).join(', ') + ')' : ''}`);
      ok(errors.length === 0, `${width}px: no console errors/warnings${errors.length ? ' (' + errors[0].slice(0, 120) + ')' : ''}`);
      // The contents rail stops being its own scroll container below 980px, so
      // anything that scrolls it can escape to the document and trap the page.
      await page.evaluate(() => { window.__sl = []; addEventListener('scroll', () => window.__sl.push(Math.round(scrollY)), { passive: true }); window.scrollTo(0, 0); });
      for (let i = 0; i < 40; i++) { await page.mouse.wheel(0, 300); await page.waitForTimeout(45); }
      await page.waitForTimeout(400);
      const sc = await page.evaluate(() => {
        const L = window.__sl; let back = 0;
        for (let i = 1; i < L.length; i++) if (L[i] < L[i - 1] - 40) back++;
        return { back, last: L.length ? L[L.length - 1] : 0, want: Math.min(12000, document.documentElement.scrollHeight - innerHeight) };
      });
      ok(sc.back === 0, `${width}px: scrolling down never jumps backwards (${sc.back} reversals)`);
      ok(sc.last > sc.want * 0.8, `${width}px: 12000px of wheel actually travels (reached ${sc.last} of ~${sc.want})`);
      await page.evaluate(() => window.scrollTo(0, 0));
      if (width === 1440) {
        const h2s = await page.$$eval('main h2[id]', els => els.slice(0, 6).map(e => e.id));
        let spyOk = true;
        for (const id of h2s) {
          await page.evaluate(id => document.getElementById(id).scrollIntoView({ block: 'start' }), id);
          await page.waitForTimeout(350);
          const cur = await page.$$eval('.toc a[aria-current="true"]', a => a.map(x => x.getAttribute('href')));
          if (cur.length !== 1 || cur[0] !== '#' + id) spyOk = false;
        }
        ok(spyOk, 'contents rail follows the scroll (aria-current on the visible section)');
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.keyboard.press('Tab');
        const first = await page.evaluate(() => document.activeElement && document.activeElement.className);
        ok(first === 'skip', 'skip link is the first tab stop');
        await page.emulateMedia({ media: 'print' });
        const pr = await page.evaluate(() => ({ toc: getComputedStyle(document.querySelector('.toc')).display, h2: getComputedStyle(document.querySelector('main section:nth-of-type(3) h2')).breakBefore }));
        ok(pr.toc === 'none', 'print: contents rail hidden');
        ok(pr.h2 === 'page', 'print: sections start on a new page');
        await page.emulateMedia({ media: 'screen', colorScheme: 'dark' });
        const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
        ok(bg === 'rgb(15, 20, 26)', `dark mode: body background is the dark paper token (${bg})`);
        await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
        const sb = await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior);
        ok(sb === 'auto', 'reduced motion: smooth scroll off');
        const pdf = path.join(ROOT, 'assets', 'case-study', 'print-smoke.pdf');
        await page.emulateMedia({ media: 'print', reducedMotion: 'no-preference' });
        await page.pdf({ path: pdf, format: 'A4', printBackground: true }).catch(e => fails.push('pdf: ' + e.message));
        ok(require('fs').existsSync(pdf), 'print: page.pdf() succeeds (assets/case-study/print-smoke.pdf)');
        require('fs').unlinkSync(pdf);
      }
      await ctx.close();
    }
  } finally { await browser.close(); server.kill(); }
  if (fails.length) { console.error('\nFAILED:\n' + fails.join('\n')); process.exit(1); }
  console.log('\nall checks passed');
})().catch(e => { console.error(e); process.exit(1); });
