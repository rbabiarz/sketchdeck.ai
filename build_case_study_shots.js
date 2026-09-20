#!/usr/bin/env node
/* Captures the screenshots for LIFT_Case_Study.html from the running prototype.

   node build_case_study_shots.js [--only <regex>] [--list] [--port 8811] [--base <url>] [--headed] [--report]

   Serves this folder over HTTP (the prototype cannot run from file://), drives
   LIFT_Sample_v4.dc.html headlessly, and writes assets/case-study/<file> plus
   assets/case-study/manifest.json. Every shot overwrites its file, so the run
   is idempotent. --only filters sessions by name. Each session is a linear
   script from a fresh page; a session that throws is retried once from scratch
   (shots already saved are kept).

   Driving rules learnt from the prototype:
   - The dc runtime rewrites inline styles into generated classes, so selectors
     use roles, aria-labels, titles and text - never style attributes.
   - A route change shows a progress bar (.lift-progress) and a skeleton
     (.lift-skel) for up to ~1 s; settle() waits for both to go.
   - The toast is one slot that dies after 4,200 ms; a new toast kills the old
     one, so toast shots are taken within 3.5 s and sessions wait 4.4 s between
     toasts.
   - The assistant must be opened from its rail tile: the keyboard shortcut
     throws (this.state.proposals is undefined). Escape is the only key used.
   - The tour auto-starts only in the sandbox, on desktop, once per page load.
   - The guided tour, checklist and panel hints do not exist on phones.
   - Viewports get their own browser context and are never resized mid-session
     (winW has hysteresis and the tour ends on resize). */
'use strict';
const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');

const ROOT = __dirname;
const OUT = path.join(ROOT, 'assets', 'case-study');
const PAGE = 'LIFT_Sample_v4.dc.html';
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const flag = k => args.includes(k);
const ONLY = opt('--only') ? new RegExp(opt('--only')) : null;
const PORT = +opt('--port', 8811);
const BASE = opt('--base') || `http://127.0.0.1:${PORT}`;
const HEADED = flag('--headed');

function loadPlaywright() {
  const candidates = [process.env.PLAYWRIGHT_CORE, 'playwright-core',
    '/Users/rbabiarz/.npm/_npx/361ceb562f3b3235/node_modules/playwright-core'].filter(Boolean);
  for (const c of candidates) { try { return require(c); } catch (e) { /* next */ } }
  throw new Error('playwright-core not found; set PLAYWRIGHT_CORE');
}

const VIEWPORTS = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  tall:    { viewport: { width: 1440, height: 1400 }, deviceScaleFactor: 1 },
  phone:   { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};

/* ---------- server ---------- */
function startServer() {
  if (opt('--base')) return Promise.resolve(null);
  const proc = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  return new Promise((resolve, reject) => {
    const t0 = Date.now();
    (function poll() {
      http.get(`${BASE}/${PAGE}`, res => { res.resume(); res.statusCode === 200 ? resolve(proc) : setTimeout(poll, 150); })
        .on('error', () => Date.now() - t0 > 8000 ? reject(new Error('server did not start')) : setTimeout(poll, 150));
    })();
  });
}

/* ---------- manifest ---------- */
const manifestPath = path.join(OUT, 'manifest.json');
let manifest = {};
try { manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); } catch (e) { manifest = {}; }
function pngSize(buf) {
  if (buf.slice(1, 4).toString() === 'PNG') return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  // JPEG: walk markers to SOF0/SOF2
  let i = 2; while (i < buf.length) { if (buf[i] !== 0xFF) { i++; continue; } const m = buf[i + 1]; const len = buf.readUInt16BE(i + 2);
    if (m === 0xC0 || m === 0xC2) return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) }; i += 2 + len; }
  return { width: 0, height: 0 };
}

/* ---------- helpers ---------- */
function helpers(page, ctxName, session) {
  const h = {};
  const rec = { session, viewport: ctxName };
  h.shot = async (file, extra = {}) => {
    const full = path.join(OUT, file);
    const type = file.endsWith('.jpg') ? 'jpeg' : 'png';
    await page.mouse.move(VIEWPORTS[ctxName].viewport.width - 1, 1);
    await page.screenshot({ path: full, type, ...(type === 'jpeg' ? { quality: 85 } : {}), animations: 'disabled', caret: 'hide', ...(extra.clip ? { clip: extra.clip } : {}) });
    const buf = fs.readFileSync(full); const dim = pngSize(buf);
    manifest[file] = { file, ...rec, ...dim, bytes: buf.length, type, notes: extra.notes || '', capturedAt: new Date().toISOString() };
    process.stdout.write(`  ✓ ${file} ${dim.width}×${dim.height} ${(buf.length / 1024).toFixed(0)} KB${extra.notes ? ' · ' + extra.notes : ''}\n`);
  };
  /* The route skeleton mounts one frame after a navigation and stays up to
     ~1 s, so a single "no skeleton" check passes too early. Require three
     consecutive quiet checks 120 ms apart before counting the page as settled. */
  h.settle = async (ms = 220) => {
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
  h.esc = async (ms = 250) => { await page.keyboard.press('Escape'); await page.waitForTimeout(ms); };
  h.boot = async () => {
    await page.goto(`${BASE}/${PAGE}`, { waitUntil: 'domcontentloaded' });
    await page.locator('[data-screen-label="Sign in"]').first().waitFor({ state: 'visible', timeout: 20000 });
    await page.evaluate(() => document.fonts.ready.then(() => null)).catch(() => null);
    await page.addStyleTag({ content: '*{caret-color:transparent!important}' });
    await page.waitForTimeout(600);
  };
  h.login = async () => {
    await page.locator('input[type="password"]').first().fill('sampledeck');
    await page.getByRole('button', { name: /log in/i }).first().click();
    await page.locator('[data-screen-label="Projects home"]').first().waitFor({ state: 'visible', timeout: 15000 });
    await h.settle(500);
    await page.waitForTimeout(4400);   // let the "Logged in" toast expire so it appears in no figure
  };
  h.dismissOnboarding = async () => {
    const c = page.locator('[aria-label="Close getting started"]');
    if (await c.count() && await c.first().isVisible()) { await c.first().click({ force: true }); await h.settle(300); }
  };
  h.skipTour = async () => {
    const d = page.getByRole('dialog', { name: 'Guided tour' });
    if (await d.count()) { const s = d.getByRole('button', { name: /^skip$/i }); if (await s.count()) { await s.first().click({ force: true }); await page.waitForTimeout(350); } }
  };
  h.openWorkspace = async (text = 'S2 Framing Set') => {
    let card = page.locator('[data-screen-label="Projects home"] [role="button"]').filter({ hasText: text }).first();
    if (!(await card.count())) card = page.locator('[role="button"]').filter({ hasText: text }).first();
    if (!(await card.count())) {
      { const _w=page.locator('[data-screen-label="My work"]'); if(await _w.count()){ await page.locator('[data-project-open="0"]').first().click({force:true}); await page.waitForTimeout(700); } }   // the landing is My Work now; the project view is one row away
      { const _t=page.getByRole('tab',{name:/^drawings/i}); if(await _t.count()) await _t.first().click({force:true}); await page.waitForTimeout(350); }   // Overview is the landing now; the takeoff card lives on Drawings
      const hnd = await page.evaluateHandle(() => [...document.querySelectorAll('[role="button"]')].find(el => { const b = el.getBoundingClientRect(); return b.height >= 100 && b.height <= 220 && b.width > 150; }));
      await hnd.asElement().click({ force: true });
    } else await card.click({ force: true });
    await page.locator('[data-screen-label="Confirm Detection"]').first().waitFor({ state: 'visible', timeout: 15000 });
    await h.settle(400);
    await h.skipTour();
  };
  h.expandSetup = async () => {
    const t = page.locator('.lift-bar[role="button"]').filter({ hasText: /setup/i }).first();
    if (await t.count() && (await t.getAttribute('aria-expanded')) !== 'true') { await t.click({ force: true }); await page.waitForTimeout(300); }
  };
  const PANEL_TITLE = { QUANTITIES: 'Quantities', REVIEW: 'Review queue', 'CONNECT.': 'Connections', BOM: 'Bill of materials', PRICING: 'Pricing', EXPORT: 'Export', SCALE: 'Scale', SCHEDULES: 'Schedules', LEVELS: 'Levels' };
  h.openPanel = async (tile) => {
    if (['SCALE', 'SCHEDULES', 'LEVELS'].includes(tile)) await h.expandSetup();
    const t = page.locator('.lift-rail[role="button"]').filter({ hasText: new RegExp('^\\s*' + tile.replace('.', '\\.') + '(\\s|\\d|$)') }).first();
    await t.click({ force: true });
    await page.locator(`[aria-label="Close ${PANEL_TITLE[tile]}"]`).first().waitFor({ state: 'visible', timeout: 8000 });
    await h.settle(300);
  };
  h.closePanel = async (title) => { const c = page.locator(`[aria-label="Close ${title}"]`).first(); if (await c.count()) { await c.click({ force: true }); await h.settle(250); } };
  h.homeTab = async (label, screen) => {
    await page.locator('[role="tablist"][aria-label="Project sections"] [role="tab"]').filter({ hasText: label }).first().click({ force: true });
    if (screen) await page.locator(`[data-screen-label="${screen}"]`).first().waitFor({ state: 'visible', timeout: 8000 });
    await h.settle(400);
  };
  h.accountMenu = async () => { await page.locator('[aria-label="Account menu"]').first().click({ force: true }); await page.locator('[role="menu"]').first().waitFor({ state: 'visible', timeout: 5000 }); await page.waitForTimeout(250); };
  h.menuItem = async (text) => { await page.locator('[role="menu"]').first().getByText(text, { exact: false }).first().click({ force: true }); await h.settle(400); };
  h.settingsPage = async (label) => { await page.locator('[data-screen-label="Settings"] [role="tab"]').filter({ hasText: label }).first().click({ force: true }); await h.settle(350); };
  h.openAssistant = async () => { await page.locator('.lift-rail[title^="Assistant"]').first().click({ force: true }); };
  h.openHelp = async () => { await page.locator('.lift-rail[title^="Help"]').first().click({ force: true }); await page.locator('[data-screen-label="Help drawer"]').first().waitFor({ state: 'visible', timeout: 8000 }); await page.waitForTimeout(400); };
  h.btn = (name) => page.getByRole('button', { name }).first();
  h.toastLoc = () => page.locator('[role="status"][aria-live="polite"]').last();
  h.shotToast = async (trigger, file, expect) => {
    const t0 = Date.now();
    await trigger();
    const loc = expect ? page.locator('[role="status"][aria-live="polite"]').filter({ hasText: expect }).last() : h.toastLoc();
    await loc.waitFor({ state: 'visible', timeout: 3000 });
    await page.waitForTimeout(260);
    if (Date.now() - t0 > 3500) throw new Error('toast window missed for ' + file);
    await h.shot(file);
    await page.waitForTimeout(4400);
  };
  h.tab = async (label, tablistLabel) => { const root = tablistLabel ? page.locator(`[role="tablist"][aria-label="${tablistLabel}"]`) : page; await root.locator('[role="tab"]').filter({ hasText: label }).first().click({ force: true }); await h.settle(350); };
  return h;
}

/* ---------- sessions (linear scripts) ---------- */
const SESSIONS = [
  ['public', 'tall', async (p, h) => {
    await h.boot();
    await h.settle(300); await h.shot('signin-default.jpg');
    await p.locator('input[type="password"]').first().fill('wrong');
    await h.btn(/log in/i).click();
    await p.locator('[role="alert"]').first().waitFor({ state: 'visible', timeout: 4000 });
    await h.shot('signin-error.jpg');
    await p.getByText('Start free', { exact: true }).first().click({ force: true });
    await p.locator('[data-screen-label="Signup & sandbox"]').first().waitFor({ state: 'visible', timeout: 8000 }); await h.settle(300);
    await h.shot('public-signup.png');
    await p.getByText('Pricing', { exact: true }).first().click({ force: true });
    await p.locator('[data-screen-label="Pricing"]').first().waitFor({ state: 'visible', timeout: 8000 }); await h.settle(300);
    await h.shot('public-pricing-project.png');
    await p.getByText('Per ton processed', { exact: true }).first().click({ force: true }); await p.waitForTimeout(300);
    await h.shot('public-pricing-ton.png');
    await p.getByText('ROI calculator', { exact: true }).first().click({ force: true });
    await p.locator('[data-screen-label="ROI calculator"]').first().waitFor({ state: 'visible', timeout: 8000 }); await h.settle(300);
    await h.shot('public-roi.png');
    await p.getByText('Accuracy benchmark', { exact: true }).first().click({ force: true });
    await p.locator('[data-screen-label="Accuracy benchmark"]').first().waitFor({ state: 'visible', timeout: 8000 }); await h.settle(300);
    await h.shot('public-benchmark.png');
  }],
  ['home', 'tall', async (p, h) => {
    await h.boot(); await h.login();
    await p.locator('[aria-label="Getting started"]').first().waitFor({ state: 'visible', timeout: 5000 }).catch(() => null);
    await h.settle(400);
    await h.shot('dlg-getting-started.png');
    await h.dismissOnboarding();
    await h.shot('home-drawings.png');
    await h.accountMenu(); await h.shot('home-account-menu.png'); await h.esc();
    await h.homeTab('BOM', 'Project BOM'); await h.shot('home-bom.png');
    await h.homeTab('Carbon', 'Project carbon'); await h.shot('home-carbon.png');
    await h.homeTab('Insights', 'Project insights'); await h.shot('home-insights-accuracy.png');
    await p.locator('[data-screen-label="Project insights"] [role="tab"]').filter({ hasText: 'Shop hours' }).first().click({ force: true }); await h.settle(300); await h.shot('home-insights-hours.png');
    await p.locator('[data-screen-label="Project insights"] [role="tab"]').filter({ hasText: 'Bid-fit' }).first().click({ force: true }); await h.settle(300); await h.shot('home-insights-bidfit.png');
    await h.homeTab('Reports', 'Project reports');
    await h.btn(/^preview$/i).click({ force: true }); await h.settle(300); await h.shot('home-reports-preview.png');
    await h.homeTab('Activity', 'Project activity'); await h.shot('home-activity.png');
  }],
  ['dialogs', 'desktop', async (p, h) => {
    await h.boot(); await h.login(); await h.dismissOnboarding();
    await h.btn(/add project/i).click({ force: true });
    await p.locator('[data-screen-label="New project"]').first().waitFor({ state: 'visible', timeout: 6000 }); await p.waitForTimeout(300);
    await h.shot('dlg-new-project-empty.png');
    await h.btn(/create project/i).click({ force: true }); await p.waitForTimeout(300);
    await h.shot('dlg-new-project-invalid.png');
    await h.esc(400);
    await p.locator('[aria-label="Edit project details"]').first().click({ force: true }); await p.waitForTimeout(400);
    await h.shot('dlg-edit-project.png'); await h.esc(400);
    await h.btn(/upload pdf/i).click({ force: true });
    await p.locator('[data-screen-label="Upload modal"]').first().waitFor({ state: 'visible', timeout: 6000 }); await p.waitForTimeout(300);
    await h.shot('dlg-upload-empty.png');
    await p.getByText(/Drag & drop or click/).first().click({ force: true }); await p.waitForTimeout(350);
    await h.shot('dlg-upload-picked.png'); await h.esc(400);
    await p.locator('[aria-label="File actions"]').first().click({ force: true }); await p.waitForTimeout(300);
    await h.shot('home-file-menu.png');
    await p.locator('[role="menu"]').first().getByText('Add version', { exact: false }).first().click({ force: true }); await p.waitForTimeout(400);
    await h.shot('dlg-upload-version.png');
    // Escape does not reset the picked-file flag, so the dropzone may already show the file name
    const dz = p.getByText(/Drag & drop or click/); if (await dz.count()) { await dz.first().click({ force: true }); await p.waitForTimeout(250); }
    await h.btn(/continue to sheet pairing/i).click({ force: true });
    await p.locator('[aria-label="Create a new version"]').first().waitFor({ state: 'visible', timeout: 6000 }); await p.waitForTimeout(350);
    await h.shot('dlg-version.png');
    await h.shotToast(async () => { await p.locator('select[aria-label="Reanalysis mode for S2.03"]').selectOption('reanalyze'); }, 'toast-reanalyze.png', /Reanalyze will discard/);
    await h.esc(400);
    await p.locator('input[aria-label="Search or type a command"]').first().focus();
    await p.locator('[role="dialog"][aria-label="Command palette"]').first().waitFor({ state: 'visible', timeout: 5000 }); await p.waitForTimeout(300);
    await h.shot('dlg-palette.png'); await h.esc();
  }],
  ['upload', 'desktop', async (p, h) => {
    await h.boot(); await h.login(); await h.dismissOnboarding();
    await h.btn(/upload pdf/i).click({ force: true });
    await p.locator('[data-screen-label="Upload modal"]').first().waitFor({ state: 'visible', timeout: 6000 }); await p.waitForTimeout(200);
    await p.getByText(/Drag & drop or click/).first().click({ force: true }); await p.waitForTimeout(200);
    const t0 = Date.now();
    await h.btn(/upload & analyze/i).click({ force: true });
    await p.waitForTimeout(Math.max(0, 2400 - (Date.now() - t0)));
    await h.shot('home-drawings-processing.png');
    await p.locator('[role="button"]').filter({ hasText: /processing/ }).first().click({ force: true });
    await p.locator('[role="dialog"][aria-label="Processing jobs"]').first().waitFor({ state: 'visible', timeout: 4000 }); await p.waitForTimeout(200);
    await h.shot('dlg-jobs.png');
    await h.esc();
    await p.locator('[role="status"][aria-live="polite"]').filter({ hasText: /is ready/ }).last().waitFor({ state: 'visible', timeout: 12000 }); await p.waitForTimeout(200);
    await h.shot('toast-file-ready.png');
  }],
  ['align', 'desktop', async (p, h) => {
    await h.boot(); await h.login(); await h.dismissOnboarding(); await h.openWorkspace();
    await h.btn(/page alignment/i).click({ force: true });
    await p.locator('[data-screen-label="Page Alignment"]').first().waitFor({ state: 'visible', timeout: 6000 }); await p.waitForTimeout(400);
    await h.shot('dlg-align.jpg');
  }],
  ['settings', 'tall', async (p, h) => {
    await h.boot(); await h.login(); await h.dismissOnboarding();
    await h.accountMenu(); await h.menuItem('Profile');
    await p.locator('[data-screen-label="Settings"]').first().waitFor({ state: 'visible', timeout: 8000 }); await h.settle(300);
    const pages = [['profile', 'Profile'], ['org', 'Organization'], ['rules', 'Automation rules'], ['agents', 'Agents'], ['team', 'Team'], ['notify', 'Notifications'], ['integrations', 'Integrations'], ['api', 'API'], ['security', 'Security']];
    for (const [k, label] of pages) { await h.settingsPage(label); await h.shot(`settings-${k}.png`); }
  }],
  ['ws-panels', 'desktop', async (p, h) => {
    await h.boot(); await h.login(); await h.dismissOnboarding(); await h.openWorkspace();
    await h.shot('ws-quantities.jpg');
    await p.locator('[aria-label="Select all visible members"]').first().click({ force: true }); await p.waitForTimeout(300);
    await h.shot('ws-quantities-bulk.jpg');
    await h.btn(/^clear$/i).click({ force: true }).catch(() => null); await p.waitForTimeout(250);
    await p.locator('[aria-label^="Columns"]').first().click({ force: true }); await p.waitForTimeout(300);
    await h.shot('ws-quantities-columns.jpg');
    await h.btn(/^cancel$/i).click({ force: true }).catch(async () => h.esc()); await p.waitForTimeout(250);
    await h.openPanel('REVIEW'); await h.shot('ws-review.jpg');
    // a low/review member that is not overridden shows the agent suggestion on its card
    const rows = p.locator('[data-mid]');
    const n = Math.min(await rows.count(), 12); let got = false;
    for (let i = 0; i < n && !got; i++) {
      await rows.nth(i).click({ force: true }); await p.waitForTimeout(500);
      if (await p.getByRole('button', { name: /^dismiss$/i }).count()) got = true;
      else { const c = p.locator('[aria-label="Close member details"]'); if (await c.count()) await c.first().click({ force: true }); }
    }
    await p.waitForTimeout(400);
    await h.shot('ws-member-card.jpg', { notes: got ? 'agent suggestion visible' : 'no suggestion row found' });
    const close = p.locator('[aria-label="Close member details"]'); if (await close.count()) { await close.first().click({ force: true }); await p.waitForTimeout(250); }
    await h.openPanel('CONNECT.'); await h.shot('ws-connections.jpg');
    await h.openPanel('BOM'); await h.shot('ws-bom.jpg');
    await h.openPanel('PRICING'); await h.shot('ws-pricing.jpg');
    await h.openPanel('EXPORT'); await h.shot('ws-export.jpg');
    await h.openPanel('SCALE'); await h.shot('ws-scale.jpg');
    await h.btn(/calibrate with 2 points/i).click({ force: true }); await p.waitForTimeout(400);
    await h.shot('ws-ribbon-calibrate.jpg'); await h.esc();
    await h.openPanel('SCHEDULES'); await h.shot('ws-schedules.jpg');
    await h.openPanel('LEVELS'); await h.shot('ws-levels.jpg');
    await h.openPanel('QUANTITIES');
    await p.locator('[aria-label="Stack the panel under the drawing"]').first().click({ force: true }); await h.settle(400);
    await h.shot('ws-dock-bottom.jpg');
    await p.locator('[aria-label="Place the panel beside the drawing"]').first().click({ force: true }); await h.settle(300);
  }],
  ['ws-canvas', 'desktop', async (p, h) => {
    await h.boot(); await h.login(); await h.dismissOnboarding(); await h.openWorkspace(); await h.closePanel('Quantities');
    await h.shot('ws-canvas.jpg');
    await p.locator('.lift-trigger').filter({ hasText: /display/i }).first().click({ force: true }); await p.waitForTimeout(300);
    await h.shot('ws-canvas-display-menu.jpg'); await h.esc();
    await p.locator('[title^="Section standard"]').first().click({ force: true }); await p.waitForTimeout(300);
    await h.shot('ws-canvas-standard-menu.jpg'); await h.esc();
    await p.locator('[title="Add a member by clicking two points"]').first().click({ force: true }); await p.waitForTimeout(350);
    await h.shot('ws-ribbon-add.jpg'); await h.esc();
    await h.tab('3D', 'View');
    try {
      await p.locator('three-d-stage canvas').first().waitFor({ state: 'attached', timeout: 12000 }); await p.waitForTimeout(1800);
      await h.shot('ws-canvas-3d.jpg');
    } catch (e) { await h.shot('ws-canvas-3d.jpg', { notes: '3D did not render (network/WebGL)' }); }
  }],
  ['ws-toasts', 'desktop', async (p, h) => {
    await h.boot(); await h.login(); await h.dismissOnboarding(); await h.openWorkspace(); await h.openPanel('EXPORT');
    await p.getByRole('button', { name: /all pages/i }).first().click({ force: true }); await p.waitForTimeout(300);
    await h.shotToast(async () => { await h.btn(/^export bom$/i).click({ force: true }); }, 'toast-scale-block.jpg', /no scale/);
    await h.shotToast(async () => { await h.btn(/^bid pack$/i).click({ force: true }); }, 'toast-bidpack-draft.jpg', /Bid pack/);
    await p.getByText('Not bid-ready', { exact: false }).first().hover({ force: true }); await p.waitForTimeout(700);
    await h.shot('ws-bidchip-hover.jpg');
  }],
  ['assistant', 'desktop', async (p, h) => {
    await h.boot(); await h.login(); await h.dismissOnboarding(); await h.openWorkspace();
    await h.openAssistant(); await p.waitForTimeout(150);
    await h.shot('assistant-skeleton.jpg', { notes: 'captured at ~150 ms of a 480 ms skeleton' });
    await p.locator('[role="tablist"][aria-label="Assistant"]').first().waitFor({ state: 'visible', timeout: 6000 }); await p.waitForTimeout(400);
    const trace = p.getByText('Show how it got here', { exact: false }).first(); if (await trace.count()) { await trace.click({ force: true }); await p.waitForTimeout(300); }
    await h.shot('assistant-proposals-trace.jpg');
    await h.tab('Ask', 'Assistant'); await h.shot('assistant-ask.jpg');
    await h.tab('Agents', 'Assistant'); await h.shot('assistant-agents.jpg');
  }],
  ['help', 'desktop', async (p, h) => {
    await h.boot(); await h.login(); await h.dismissOnboarding(); await h.openWorkspace();
    await h.openHelp();
    await h.shot('help-this-screen.jpg');
    await p.locator('[aria-label="Search help"]').first().fill('what are levels'); await p.waitForTimeout(500);
    await h.shot('help-search.jpg');
    await p.locator('[aria-label="Search help"]').first().fill(''); await p.waitForTimeout(300);
    await h.tab('Manual', 'Help sections'); await h.shot('help-manual.jpg');
    await h.tab('Shortcuts', 'Help sections'); await h.shot('help-shortcuts.jpg');
    await h.tab('Support', 'Help sections'); await h.shot('help-support.jpg');
  }],
  ['sandbox', 'desktop', async (p, h) => {
    await h.boot();
    await p.getByText('Start free', { exact: true }).first().click({ force: true });
    await p.locator('[data-screen-label="Signup & sandbox"]').first().waitFor({ state: 'visible', timeout: 8000 }); await h.settle(300);
    await h.btn(/open the sandbox/i).click({ force: true });
    await p.locator('[aria-label="Guided tour"]').first().waitFor({ state: 'visible', timeout: 8000 }); await p.waitForTimeout(500);
    await h.shot('sandbox-tour.jpg');
    await h.skipTour(); await p.waitForTimeout(300);
    let hint = p.locator('[role="note"][aria-label="About this panel"]');
    if (!(await hint.count())) { await h.openPanel('REVIEW'); }
    await p.waitForTimeout(300);
    await h.shot('sandbox-banner-hint.jpg');
  }],
  ['dark', 'desktop', async (p, h) => {
    await h.boot(); await h.login(); await h.dismissOnboarding(); await h.openWorkspace();
    await p.locator('.lift-rail[aria-label="Switch to dark mode"]').first().click({ force: true }); await p.waitForTimeout(500);
    await h.shot('ws-dark.jpg');
  }],
  ['phone-home', 'phone', async (p, h) => {
    await h.boot(); await h.login();
    await h.shot('phone-home.png');
    await h.openWorkspace();
    await h.shot('phone-ws-quantities.png');
    await p.locator('nav[aria-label="Modules"]').getByText('Drawing', { exact: true }).first().click({ force: true }); await h.settle(400);
    await h.shot('phone-ws-canvas.png');
    await p.locator('nav[aria-label="Modules"]').getByText('More', { exact: true }).first().click({ force: true }); await p.waitForTimeout(400);
    await h.shot('phone-ws-more.png');
  }],
  ['phone-settings', 'phone', async (p, h) => {
    await h.boot(); await h.login();
    await h.accountMenu(); await h.menuItem('Profile');
    await p.locator('[data-screen-label="Settings"]').first().waitFor({ state: 'visible', timeout: 8000 }); await h.settle(300);
    await h.shot('phone-settings-profile.png');
    await p.locator('[data-screen-label="Settings"] nav').getByText('More', { exact: true }).first().click({ force: true }); await p.waitForTimeout(400);
    await h.shot('phone-settings-more.png');
  }],
];

/* ---------- main ---------- */
(async () => {
  if (flag('--list')) { SESSIONS.forEach(([n, v]) => console.log(n.padEnd(16), v)); return; }
  fs.mkdirSync(OUT, { recursive: true });
  const { chromium } = loadPlaywright();
  const server = await startServer();
  const browser = await chromium.launch({ headless: !HEADED, args: ['--enable-unsafe-swiftshader', '--use-gl=swiftshader'] });
  const failures = [];
  try {
    for (const [name, ctxName, run] of SESSIONS) {
      if (ONLY && !ONLY.test(name)) continue;
      for (let attempt = 1; attempt <= 2; attempt++) {
        process.stdout.write(`▶ ${name} (${ctxName})${attempt > 1 ? ' · retry' : ''}\n`);
        const ctx = await browser.newContext({ ...VIEWPORTS[ctxName], colorScheme: 'light', reducedMotion: 'no-preference', locale: 'en-US', timezoneId: 'America/New_York' });
        const page = await ctx.newPage();
        const errs = []; page.on('pageerror', e => errs.push(e.message));
        try { await run(page, helpers(page, ctxName, name)); if (errs.length) process.stdout.write(`  ! page errors: ${errs.join(' | ').slice(0, 300)}\n`); await ctx.close(); break; }
        catch (e) { process.stdout.write(`  ✗ ${name}: ${e.message.split('\n')[0]}\n`); await ctx.close(); if (attempt === 2) failures.push(name + ': ' + e.message.split('\n')[0]); }
      }
    }
  } finally {
    await browser.close(); if (server) server.kill();
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 1));
  }
  if (flag('--report')) { const rows = Object.values(manifest).sort((a, b) => a.file.localeCompare(b.file)); let total = 0; for (const r of rows) { total += r.bytes; console.log(r.file.padEnd(34), String(r.width + '×' + r.height).padEnd(10), (r.bytes / 1024).toFixed(0).padStart(6) + ' KB'); } console.log('total', (total / 1048576).toFixed(1), 'MB in', rows.length, 'files'); }
  if (failures.length) { console.error('FAILED:\n' + failures.join('\n')); process.exit(1); }
})().catch(e => { console.error(e); process.exit(1); });
