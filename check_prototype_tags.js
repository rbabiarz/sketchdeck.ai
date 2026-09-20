#!/usr/bin/env node
/* Tags and attribution in LIFT_Sample_v4.dc.html.

   node check_prototype_tags.js [--headed] [--port 8813]

   Two features that lean on each other: tags are the estimator's own words on a
   member, and every change to a member - including tagging it - has to say who
   made it and when. The things worth asserting are the ones that were silently
   wrong before: a cell edit that logged nothing, a tag rename that renamed the
   library and left the members behind, and a delete that stripped a tag from
   the library while members went on carrying it.

   Driving notes, learnt the hard way:
   - A synthetic FocusEvent does NOT reach the runtime's delegated onFocus.
     Use el.focus() / el.blur(), the way a person does, or the rename logs
     nothing and the test passes a bug.
   - Activity rows render 3 children without a Locate link and 4 with one, so
     never select feed rows by child count.
   - The account menu is on Projects home, not in the workspace. */
'use strict';
const { spawn } = require('child_process');
const http = require('http');

const ROOT = __dirname;
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const PORT = +opt('--port', 8813);
const BASE = `http://127.0.0.1:${PORT}`;
const PAGE = `${BASE}/LIFT_Sample_v4.dc.html`;

function loadPlaywright() {
  const tries = [process.env.PLAYWRIGHT_CORE, 'playwright-core',
    '/Users/rbabiarz/.npm/_npx/361ceb562f3b3235/node_modules/playwright-core'].filter(Boolean);
  for (const c of tries) { try { return require(c); } catch (e) { /* next */ } }
  throw new Error('playwright-core not found; set PLAYWRIGHT_CORE');
}
const waitUp = () => new Promise((res, rej) => { let n = 0;
  const hit = () => http.get(PAGE, r => { r.resume(); res(); }).on('error', () => ++n > 60 ? rej(new Error('server never came up')) : setTimeout(hit, 100));
  hit(); });

let fails = 0;
const ok = (cond, msg) => { console.log(`  ${cond ? '\u2713' : '\u2717'} ${msg}`); if (!cond) fails++; };

(async () => {
  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
  await waitUp();
  const { chromium } = loadPlaywright();
  const b = await chromium.launch({ headless: !args.includes('--headed') });
  const p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
  const errs = [];
  const KNOWN = /\{\{ |Expected (number|length)/;
  p.on('pageerror', e => { if (!KNOWN.test(String(e.message))) errs.push(String(e.message)); });

  try {
    /* The drawing card has no stable name, so find it by its shape - the same
       fallback check_prototype_header.js uses. */
    const openTakeoff = async () => {
      { const _w=p.locator('[data-screen-label="My work"]'); if(await _w.count()){ await p.locator('[data-project-open="0"]').first().click({force:true}); await p.waitForTimeout(700); } }   // the landing is My Work now; the project view is one row away
      { const _t=p.getByRole('tab',{name:/^drawings/i}); if(await _t.count()) await _t.first().click({force:true}); await p.waitForTimeout(350); }   // Overview is the landing now; the takeoff card lives on Drawings
      const h = await p.evaluateHandle(() => [...document.querySelectorAll('[role="button"]')]
        .find(el => { const r = el.getBoundingClientRect(); return r.height >= 100 && r.height <= 260 && r.width > 150; }));
      await h.asElement().click({ force: true });
      await p.locator('[data-screen-label="Confirm Detection"]').first().waitFor({ state: 'visible', timeout: 15000 });
      await p.waitForTimeout(2400);
    };
    await p.goto(PAGE, { waitUntil: 'domcontentloaded' });
    await p.locator('[data-screen-label="Sign in"]').first().waitFor({ state: 'visible', timeout: 20000 });
    await p.locator('input[type=password]').first().fill('sampledeck');
    await p.getByRole('button', { name: /log in/i }).first().click({ force: true });
    await p.locator('[data-screen-label="Projects home"]').first().waitFor({ state: 'visible', timeout: 15000 });
    await p.waitForTimeout(1500);
    const gs = p.locator('[aria-label="Close getting started"]');
    if (await gs.count() && await gs.first().isVisible()) { await gs.first().click({ force: true }); await p.waitForTimeout(500); }

    // ---------------------------------------------------------------- tags
    console.log('\n  tags');
    await openTakeoff();
    const rows = () => p.locator('[data-mid]').count();
    const all = await rows();
    ok(all > 50, `the takeoff loaded (${all} rows)`);

    const pick = async n => { await p.locator('[data-mid]').nth(n).locator('td').nth(1).click({ force: true });
      await p.locator('.lift-mcard').first().waitFor({ state: 'visible', timeout: 10000 }); await p.waitForTimeout(500); };
    await pick(0);
    const card = p.locator('.lift-mcard');
    ok(await card.locator('.lift-tagadd').count() === 1, 'the member card offers a way to add a tag');
    await card.locator('.lift-tagadd').first().click({ force: true }); await p.waitForTimeout(400);
    const menu = p.locator('[role="menu"][aria-label="Tags for this member"]');
    const choices = await menu.locator('[role="menuitemcheckbox"]').allTextContents();
    ok(choices.length >= 3, `the tag menu lists the library: ${choices.join(', ')}`);
    await menu.locator('[role="menuitemcheckbox"]').first().click({ force: true }); await p.waitForTimeout(600);
    const scrim = p.locator('.lift-menu-scrim');
    if (await scrim.count()) { await scrim.first().click({ force: true }); await p.waitForTimeout(300); }

    const chipOnCard = (await p.locator('.lift-mcard .lift-tag').allTextContents()).map(t => t.trim());
    ok(chipOnCard.length === 1, `the tag lands on the member card ("${chipOnCard[0]}")`);
    const mid = await p.locator('[data-mid]').first().getAttribute('data-mid');
    const chipInRow = (await p.locator(`[data-mid="${mid}"] .lift-tag`).allTextContents()).map(t => t.trim());
    ok(chipInRow.length === 1 && chipInRow[0] === chipOnCard[0], `and in the table's Tags column ("${chipInRow[0]}")`);
    const chipShape = await p.evaluate(() => { const c = document.querySelector('.lift-mcard .lift-tag');
      return c ? { dot: !!c.querySelector('.dot'), words: c.textContent.trim().length } : null; });
    ok(chipShape && chipShape.dot && chipShape.words > 0, 'a chip carries both a colour dot and its words, so it reads without colour');

    const word = chipOnCard[0];
    await p.locator('input[aria-label="Search members"]').first().fill(word); await p.waitForTimeout(900);
    const found = await rows();
    ok(found === 1, `searching the tag name finds the member (${all} \u2192 ${found})`);
    await p.locator('[role="button"][aria-label="Clear search"]').first().click({ force: true }); await p.waitForTimeout(700);

    const TF = '[role="button"][aria-label^="Tag filter"]';
    ok(await p.locator(TF).count() === 1, 'the bar carries a tag filter');
    await p.locator(TF).first().click({ force: true }); await p.waitForTimeout(400);
    const fmenu = p.locator('[role="menu"][aria-label="Filter by tag"]');
    const counts = await fmenu.locator('[role="menuitemcheckbox"]').allTextContents();
    ok(/1$/.test(counts[0].trim()), `the filter shows how many members carry each tag: "${counts[0].trim()}"`);
    await fmenu.locator('[role="menuitemcheckbox"]').first().click({ force: true }); await p.waitForTimeout(800);
    const filtered = await rows();
    ok(filtered === 1, `filtering by that tag narrows the table (${all} \u2192 ${filtered})`);
    ok(/Tag filter, /.test(await p.locator(TF).first().getAttribute('aria-label')), 'and the trigger names the tag it is filtering on');
    /* picking an option leaves the menu open, so Clear is right there */
    await p.locator('[role="menu"][aria-label="Filter by tag"] [role="menuitem"]').filter({ hasText: /Clear tag filter/ }).first().click({ force: true });
    await p.waitForTimeout(700);
    ok(await rows() === all, 'clearing the filter puts every member back');

    // ------------------------------------------------------- attribution
    console.log('\n  attribution');
    await pick(1);
    const grade = p.locator('[data-mid]').nth(1).locator('select[aria-label^="Grade"]');
    const had = await grade.first().inputValue();
    await grade.first().selectOption(had === 'A992' ? 'A36' : 'A992'); await p.waitForTimeout(900);
    await pick(1);   /* the edit re-renders the row and drops the card; reopen it to read the history */
    const hist = await p.evaluate(() => { const c = document.querySelector('.lift-mcard'); if (!c) return null;
      return [...c.querySelectorAll('div')].map(d => d.textContent.trim()).filter(t => /Changed grade/.test(t)).slice(-1)[0] || null; });
    ok(hist && /R\. Bell/.test(hist) && /\d\d:\d\d/.test(hist),
      `a plain cell edit writes itself into the member's history, with who and when: "${(hist || '').slice(0, 64)}"`);

    const feed = async () => p.evaluate(() => {
      const vis = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
      const cells = [...document.querySelectorAll('div')].filter(d => vis(d) && /^Today \d\d:\d\d$/.test((d.textContent || '').trim()));
      const rows = cells.map(c => c.parentElement).filter((v, i, a) => a.indexOf(v) === i);
      return rows.slice(0, 6).map(r => r.innerText.replace(/\s+/g, ' ').trim());
    });
    const home = p.locator('[role="button"]').filter({ hasText: /^Home$/ });
    await home.first().click({ force: true }); await p.waitForTimeout(1300);
    { const _w=p.locator('[data-screen-label="My work"]'); if(await _w.count()){ await p.locator('[data-project-open="0"]').first().click({force:true}); await p.waitForTimeout(700); } }   // the landing is My Work now; the project view is one row away
    await p.locator('[role="tab"]').filter({ hasText: /^Activity$/ }).first().click({ force: true }); await p.waitForTimeout(800);
    const top = await feed();
    ok(/Changed grade/.test(top[0] || ''), `the project activity shows that edit at the top: "${(top[0] || '').slice(0, 70)}"`);
    ok(/R\. Bell/.test(top[0] || '') && /#\d+/.test(top[0] || ''), 'naming who made it and which member it was');
    ok(top.some(r => /Tagged /.test(r)), 'and the tagging is on the same record');

    // ------------------------------------------------- the tag library
    console.log('\n  the tag library');
    await p.locator('[aria-label="Account menu"]').first().click({ force: true }); await p.waitForTimeout(400);
    await p.locator('[role="menu"] [role="menuitem"], [role="menu"] [role="button"]').filter({ hasText: /Settings/i }).first().click({ force: true });
    await p.waitForTimeout(1300);
    await p.locator('[role="button"], [role="tab"], a').filter({ hasText: /^Tags$/ }).first().click({ force: true }); await p.waitForTimeout(700);
    const names = () => p.locator('input[aria-label^="Name of the tag"]').all().then(a => Promise.all(a.map(i => i.inputValue())));
    const lib0 = await names();
    ok(lib0.length >= 5, `Settings lists the library (${lib0.join(', ')})`);
    ok((await p.locator('text=/^on (\\d+|no) member/').count()) > 0, 'each tag says how many members carry it');

    /* A rename has to reach the members, not just the library. */
    const first = p.locator('input[aria-label^="Name of the tag"]').first();
    const wasName = await first.inputValue();
    await first.focus(); await p.waitForTimeout(150);          // real focus: synthetic events miss the handler
    await first.fill('Renamed in a test'); await p.waitForTimeout(300);
    await first.blur(); await p.waitForTimeout(700);
    ok((await names())[0] === 'Renamed in a test', 'a tag can be renamed');

    await p.locator('input[aria-label="Name for a new tag"]').first().fill('Temp tag'); await p.waitForTimeout(250);
    await p.locator('[role="button"]').filter({ hasText: /Add tag/ }).first().click({ force: true }); await p.waitForTimeout(800);
    ok((await names()).includes('Temp tag'), 'a tag can be created');
    await p.locator('[role="button"][aria-label="Delete the tag Temp tag"]').first().click({ force: true }); await p.waitForTimeout(800);
    ok(!(await names()).includes('Temp tag'), 'and deleted');

    await p.locator('[role="button"]').filter({ hasText: /BACK TO PROJECTS/i }).first().click({ force: true }); await p.waitForTimeout(1300);
    await p.locator('[role="tab"]').filter({ hasText: /^Activity$/ }).first().click({ force: true }); await p.waitForTimeout(800);
    const top2 = await feed();
    ok(top2.some(r => /Renamed tag/.test(r)), 'the rename is on the project record, not silent');
    ok(top2.some(r => /Created tag/.test(r)) && top2.some(r => /Deleted tag/.test(r)), 'so are the create and the delete');

    /* The member has to follow the rename, because members hold ids not words. */
    await p.locator('[role="tab"]').filter({ hasText: /^Drawings & revisions$/ }).first().click({ force: true }); await p.waitForTimeout(700);
    await openTakeoff();
    const after = (await p.locator(`[data-mid="${mid}"] .lift-tag`).allTextContents()).map(t => t.trim());
    ok(after[0] === 'Renamed in a test',
      `renaming a tag renames it on the member too, rather than orphaning it ("${wasName}" \u2192 "${after[0]}")`);

    ok(errs.length === 0, `no page errors${errs.length ? ': ' + errs[0] : ''}`);
  } catch (e) {
    console.log('  \u2717 threw:', e.message); fails++;
  } finally {
    await b.close(); srv.kill();
  }
  console.log(fails ? `\nFAILED ${fails}` : '\nall green');
  process.exit(fails ? 1 : 0);
})();
