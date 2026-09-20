/* Revision Intelligence in LIFT_Sample_v4.dc.html (PRD v3 Part V: P25.1–25.4, P26.2–26.3,
   P27.1–27.3, P28, P24.1, P23.2, P29.2).

   What this guards: every sheet in a revision carries a state, a change class and a
   diff magnitude, and the recommended mode follows from them with its reason printed;
   comparison is refused where the change is annotation or title-block only, a removed
   sheet takes only Do nothing; the change impact graph's sheet rows run by magnitude;
   member changes pivot by class, sheet, grid, level, size family and connection with a
   tonnage floor and a priced-only cut, and a pivot row narrows the Quantities grid and
   says so; every tonnage delta carries its own price; the price node breaks out
   hardware, labor code and section family; a spec change is a node with the members it
   reaches; the revision queue lists modified and new sheets by magnitude, opens compare
   mode, accepts a sheet with Undo and reports progress; a stale export regenerates in
   one click; receiving a revision snapshots the estimate first; RFIs carry crops; the
   Reports tab lists every markup on the project; the share-link open log carries an IP.

   node check_prototype_revision.js */
const {spawn}=require('child_process');
const ROOT=__dirname,PORT=8977;
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'/Users/rbabiarz/.npm/_npx/361ceb562f3b3235/node_modules/playwright-core');
const srv=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1'],{cwd:ROOT,stdio:'ignore'});
const fails=[]; const ok=(c,m)=>{if(!c)fails.push(m);console.log((c?'  ✓ ':'  ✗ ')+m)};
const KNOWN=/\{\{ |Expected (number|length)/;
const PAGE=`http://127.0.0.1:${PORT}/LIFT_Sample_v4.dc.html`;
const clean=s=>String(s||'').replace(/\s+/g,' ').trim();

(async()=>{
  await new Promise(r=>setTimeout(r,1700));
  const b=await chromium.launch({headless:true});
  const ctx=await b.newContext({viewport:{width:1440,height:950}});
  const p=await ctx.newPage();
  const errs=[]; p.on('pageerror',e=>{if(!KNOWN.test(e.message))errs.push(e.message)}); p.on('console',m=>{if(m.type()==='error'&&!KNOWN.test(m.text()))errs.push(m.text())});
  const txt=async sel=>clean(await p.locator(sel).first().innerText().catch(()=>''));
  const login=async()=>{
    await p.goto(PAGE,{waitUntil:'domcontentloaded'});
    await p.locator('[data-screen-label="Sign in"]').first().waitFor({state:'visible',timeout:20000});
    await p.locator('input[type="password"]').first().fill('sampledeck');
    await p.getByRole('button',{name:/log in/i}).first().click();
    await p.locator('[data-screen-label="Projects home"]').first().waitFor({state:'visible',timeout:15000});
    await p.waitForTimeout(1200);
    const c=p.locator('[aria-label="Close getting started"]'); if(await c.count()&&await c.first().isVisible())await c.first().click({force:true});
    await p.locator('[data-project-open="0"]').first().click({force:true}); await p.waitForTimeout(700);
  };
  const toRevision=async()=>{ await p.locator('[data-brief] .ob').first().click({force:true}); await p.waitForTimeout(900); if(!(await p.locator('[data-screen-label="Revision panel"]').count())){ await p.locator('[data-tour="rail-delta"]').first().click({force:true}); await p.waitForTimeout(700); } };
  const home=async()=>{ await p.locator('.lift-rail',{hasText:/^Home$/}).first().click({force:true}); await p.waitForTimeout(700); await p.locator('[data-project-open="0"]').first().click({force:true}); await p.waitForTimeout(600); };

  await login();
  // ---- P25.1 on the Overview: the drawing-set strip reads the sheet states, the brief names the spec change
  const strip=clean(await p.locator('[data-screen-label="Drawing set"]').first().innerText());
  ok(/\d+ modified/.test(strip)&&/\d+ new/.test(strip)&&/\d+ removed/.test(strip)&&/\d+ unchanged/.test(strip), `drawing set strip reads modified / new / removed / unchanged (${strip.slice(0,90)})`);
  const brief=await txt('[data-brief]');
  ok(/\(\d+ structural\)/.test(brief)&&/spec change/.test(brief)&&/reaches \d+ members/.test(brief), 'the brief counts structural sheets and names the spec change with the members it reaches');
  const att=clean(await p.locator('[data-screen-label="Needs your attention"]').first().innerText());
  ok(/Revision conflict \d+/.test(att), 'Needs your attention carries the Revision conflict reason');

  // ---- the graph: sheet states and rows by magnitude; pivots; price by driver; spec node
  await toRevision();
  const g=p.locator('[data-screen-label="Change impact graph"]');
  const gt=clean(await g.innerText());
  ok(/\d+ sheets changed → \d+ structural · .*\d+ new · \d+ removed · \d+ unchanged/.test(gt), 'the sheets node reads class counts, new and removed');
  const sheetRows=await g.locator('li li li span.n').evaluateAll(els=>els.map(e=>e.innerText.replace(/\s+/g,' ').trim()).filter(t=>/^▸ S\d/.test(t)));
  ok(sheetRows.length>=5&&/^▸ S2\.05/.test(sheetRows[0])&&/^▸ S2\.03/.test(sheetRows[1])&&/Δ \d\.\d\d/.test(sheetRows[0]), `sheet rows run by change magnitude with class and Δ (${sheetRows.slice(0,2).join(' | ')})`);
  ok(await p.locator('[data-rev-pivot]').count()===6&&await p.locator('[data-rev-pivot="class"]').getAttribute('aria-selected')==='true', 'six pivots, class selected by default');
  const classRows=await p.locator('[data-rev-pivot-row]').count();
  await p.locator('[data-rev-pivot="grid"]').click(); await p.waitForTimeout(300);
  const gridRows=await p.locator('[data-rev-pivot-row]').evaluateAll(els=>els.map(e=>e.dataset.revPivotRow));
  ok(gridRows.length>classRows&&gridRows.every(k=>/^[A-F]\/\d/.test(k)), `pivot by grid lists grid references (${gridRows.slice(0,3).join(', ')})`);
  await p.locator('[data-rev-toggle="minT"]').click(); await p.waitForTimeout(300);
  const floored=await p.locator('[data-rev-pivot-row]').count();
  ok(floored>0&&floored<gridRows.length, `the 0.5 t floor drops small rows (${gridRows.length} → ${floored})`);
  await p.locator('[data-rev-toggle="minT"]').click(); await p.waitForTimeout(200);
  await p.locator('[data-rev-pivot="family"]').click(); await p.waitForTimeout(300);
  const famRows=await p.locator('[data-rev-pivot-row]').evaluateAll(els=>els.map(e=>e.dataset.revPivotRow));
  ok(famRows.length>0&&famRows.every(k=>/^(W\d+|HSS|K|S|misc|deck)/.test(k)), `pivot by size family (${famRows.join(', ')})`);
  const famN=+clean(await p.locator('[data-rev-pivot-row]').first().locator('.cnt').innerText());
  await p.locator('[data-rev-pivot-row]').first().click(); await p.waitForTimeout(800);
  const chip=await txt('[data-rev-sel]'); const narrowed=await p.locator('[data-mid]').count();
  ok(/^Δ family · /.test(chip)&&narrowed===famN, `a pivot row opens Quantities narrowed to it and a chip says so (${chip} · ${narrowed} rows)`);
  await p.locator('[data-rev-sel]').click(); await p.waitForTimeout(400);
  ok(await p.locator('[data-rev-sel]').count()===0&&await p.locator('[data-mid]').count()>narrowed, 'clearing the chip restores the grid');
  // ---- P27.1 price beside every tonnage delta
  const cells=await p.locator('[data-tour="tonnage"] > div').evaluateAll(els=>els.map(e=>e.innerText.replace(/\s+/g,' ').trim()));
  ok(await p.locator('[data-ton-price]').count()>=4&&/^Added \+[\d.]+ tons\+\$/.test(cells[1]||'')&&/^Deducted −[\d.]+ tons−\$/.test(cells[2]||''), `each tonnage delta carries its own price (${(cells[1]||'').slice(0,40)})`);
  // ---- P27.2 drivers, P28 spec node
  await p.locator('[data-tour="rail-delta"]').first().click({force:true}); await p.waitForTimeout(700);
  const gt2=clean(await g.innerText());
  ok(/material [+−]\$[\d,]+ · coating [+−]\$[\d,]+ · labor [+−]\$[\d,]+ · hardware [+−]\$[\d,]+/.test(gt2), 'the price node breaks the delta into material, coating, labor and hardware');
  ok(/LC-\d{3}/.test(await txt('[data-rev-by-lc]'))&&/\b(W|HSS|K|S)\b/.test(await txt('[data-rev-by-fam]')), 'and by labor code and section family');
  const spec=await txt('[data-rev-spec]');
  ok(/^1 spec change → 09 96 00 .* → \d+ members · [+−]\$[\d,]+ coating/.test(spec), `a spec change is a node with the members it reaches (${spec.slice(0,70)})`);
  // ---- P25.4 the revision queue
  ok(/^0 of 6 sheets reviewed/.test(await txt('[data-rev-progress]')), 'the queue starts at 0 of 6 reviewed');
  const q0=await p.locator('[data-rev-sheet]').evaluateAll(els=>els.map(e=>e.dataset.revSheet));
  ok(q0[0]==='S2.05'&&q0[1]==='S2.03'&&q0.length===6, `six sheets by magnitude (${q0.join(' ')})`);
  await p.locator('[data-rev-sheet="S2.03"] [data-rev-open]').click(); await p.waitForTimeout(600);
  ok(await p.locator('[data-screen-label="Page Alignment"]').count()===1, 'Open in compare opens Page alignment');
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  if(!(await p.locator('[data-screen-label="Revision panel"]').count())){ await p.locator('[data-tour="rail-delta"]').first().click({force:true}); await p.waitForTimeout(600); }
  await p.locator('[data-rev-sheet="S2.03"] [data-rev-accept]').click(); await p.waitForTimeout(500);
  const q1=await p.locator('[data-rev-sheet]').evaluateAll(els=>els.map(e=>e.dataset.revSheet));
  ok(!q1.includes('S2.03')&&/^1 of 6/.test(await txt('[data-rev-progress]'))&&/accepted · \d+ changes confirmed/.test(await txt('[role="status"]')), 'accepting a sheet drops it out, moves progress and toasts with Undo');
  await p.locator('[data-rev-show-done]').click(); await p.waitForTimeout(300);
  ok(await p.locator('[data-rev-sheet="S2.03"][data-rev-accepted="yes"]').count()===1, 'Show accepted lists it as accepted');
  await p.locator('[data-rev-show-done]').click(); await p.waitForTimeout(200);
  await p.locator('[role="status"] [role="button"]',{hasText:/Undo/}).click(); await p.waitForTimeout(500);
  ok(/^0 of 6/.test(await txt('[data-rev-progress]'))&&(await p.locator('[data-rev-sheet]').evaluateAll(els=>els.map(e=>e.dataset.revSheet))).includes('S2.03'), 'Undo puts the sheet back');
  // ---- P28 / P31.1 the review reason
  await p.locator('[data-tour="rail-flags"]').first().click({force:true}); await p.waitForTimeout(600);
  ok(/Revision conflict/.test(clean(await p.locator('[data-screen-label="Confirm Detection"]').first().innerText())), 'the review queue has a Revision conflict group');
  // ---- P24.1 crops
  await p.locator('[data-tour="rail-rfi"]').first().click({force:true}); await p.waitForTimeout(600);
  ok(await p.locator('[data-rfi-crop]').count()>=3&&/S\d\.\d\d · (grid|row) /.test(await txt('[data-rfi-crop]')), 'RFIs carry sheet crops with a region');
  // ---- P26.3 regenerate
  await p.locator('[data-tour="rail-delta"]').first().click({force:true}); await p.waitForTimeout(600);
  ok(await g.locator('.stale').count()===1, 'the exports node marks the stale bid pack');
  await g.locator('.stale').first().click(); await p.waitForTimeout(600);
  ok(/regenerated/i.test(await txt('[role="status"]'))&&await g.locator('.stale').count()===0, 'one click regenerates it');
  // ---- P23.2 project-level markups, P29.2 IP
  await home(); await p.getByRole('tab',{name:/^Reports/}).first().click({force:true}); await p.waitForTimeout(500);
  ok(await p.locator('[data-proj-markup]').count()===5&&/^5 on 2 sheets · \d open/.test(await txt('[data-proj-markups-text]')), 'Reports lists every markup on the project');
  ok(/203\.0\.113\.42/.test(clean(await p.locator('[data-screen-label="Project reports"]').first().innerText())), 'the share-link open log carries the IP');
  await p.locator('[data-proj-markup]').first().click(); await p.waitForTimeout(800);
  ok(await p.locator('[data-screen-label="Markups"]').count()===1, 'a markup row opens the Markups panel on its sheet');
  // ---- P25.1 / P25.2 in the dialog, P27.3 on receipt
  await home();
  await p.keyboard.press('Meta+k'); await p.waitForTimeout(400); await p.keyboard.type('Add version'); await p.waitForTimeout(400);
  await p.locator('[role="dialog"] [role="option"], [role="dialog"] [role="button"], [role="dialog"] [role="menuitem"]',{hasText:/Add version/}).first().click(); await p.waitForTimeout(500);
  await p.locator('[data-dropzone]').click(); await p.waitForTimeout(300);
  await p.locator('[role="button"]',{has:p.locator('text=/Upload|Continue|Next/')}).last().click({force:true}).catch(()=>null); await p.waitForTimeout(600);
  ok(await p.locator('[data-screen-label="Create a New Version"]').count()===1, 'the version dialog opens');
  const states=await p.locator('[data-pair-state]').evaluateAll(els=>els.map(e=>e.innerText.trim()));
  ok(states.length===10&&states.some(t=>/^Modified · structural · Δ 0\.\d\d/.test(t))&&states.some(t=>/^New sheet/.test(t))&&states.some(t=>/^Removed/.test(t))&&states.some(t=>/^Unchanged/.test(t)), `every pair carries state, class and Δ (${states.length} rows)`);
  const rec=clean(await p.locator('select[aria-label="Reanalysis mode for S2.03"]').evaluate(s=>s.parentElement.innerText));
  ok(/Recommended: /.test(rec), 'the recommendation prints its reason');
  await p.locator('select[aria-label="Reanalysis mode for S2.14"]').selectOption('compare'); await p.waitForTimeout(500);
  ok(await p.locator('select[aria-label="Reanalysis mode for S2.14"]').inputValue()==='transfer'&&/annotation only/.test(await txt('[role="status"]')), 'AI comparison is refused on an annotation-only sheet and Transfer offered');
  await p.locator('select[aria-label="Reanalysis mode for S3.12"]').selectOption('transfer'); await p.waitForTimeout(400);
  ok(await p.locator('select[aria-label="Reanalysis mode for S3.12"]').inputValue()==='nothing', 'a removed sheet takes only Do nothing');
  ok(/6 of 10 sheets reanalyzed · 3 AI comparison/.test(clean(await p.locator('[data-screen-label="Create a New Version"]').innerText())), 'the mix counts ten sheets');
  await p.locator('[data-screen-label="Create a New Version"] [role="button"]',{hasText:/Create version/i}).last().click({force:true}); await p.waitForTimeout(900);
  ok(/Before ASI-07/.test(await p.evaluate(()=>document.body.innerText)), 'receiving the revision snapshots the estimate first');

  ok(errs.length===0, 'no page errors'+(errs.length?': '+errs[0].slice(0,120):''));
  await b.close(); srv.kill();
  if(fails.length){ console.log('\nFAILED '+fails.length); process.exit(1); }
  console.log('\nall green');
})().catch(e=>{console.error('  ✗ threw:',e.message);srv.kill();process.exit(1)});
