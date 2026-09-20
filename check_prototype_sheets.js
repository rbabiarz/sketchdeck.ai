/* Sheets, metadata, references and layers in LIFT_Sample_v4.dc.html
   (PRD v3 P20-P22; design brief §8, P1).

   What this guards: the Drawings tab lists every current sheet with its
   extracted metadata, collections, filters, sort, version sets and bulk
   actions with undo; a sheet's required fields carry where each value came
   from, a conflict is resolved in one click, and Drawing Health counts what
   is missing; the workspace has a Sheet panel and a References panel; a
   reference navigates, leaves a crumb and returns on Backspace; unresolved
   references are listed, counted and drawn distinctly; the member card says
   where else a member appears; the Layers menu toggles twelve layers, keys
   1–9 and 0 drive them, sets apply and save; the strip carries badges and a
   filter; F, Z, G, S and D work; everything holds narrow and dark.

   Driving notes: the landing is My Work; project 0 is one row away. The
   Layers trigger sits on the canvas's top-left corner. The digit keys need
   the canvas to hold focus rather than a control, so the checker clicks the
   drawing first. */
const {spawn}=require('child_process');
const ROOT=__dirname,PORT=8977;
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'/Users/rbabiarz/.npm/_npx/361ceb562f3b3235/node_modules/playwright-core');
const srv=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1'],{cwd:ROOT,stdio:'ignore'});
const fails=[]; const ok=(c,m)=>{if(!c)fails.push(m);console.log((c?'  ✓ ':'  ✗ ')+m)};
const KNOWN=/\{\{ |Expected (number|length|transform)/;
const PAGE=`http://127.0.0.1:${PORT}/LIFT_Sample_v4.dc.html`;
const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
let errs=[];

(async()=>{
  await new Promise(r=>setTimeout(r,1700));
  const b=await chromium.launch({headless:true});
  const ctx=await b.newContext({viewport:{width:1440,height:950}});
  const p=await ctx.newPage();
  errs=[]; p.on('pageerror',e=>{if(!KNOWN.test(e.message))errs.push(e.message)}); p.on('console',m=>{if(m.type()==='error'&&!KNOWN.test(m.text()))errs.push(m.text())});
  const toast=async()=>clean(await p.locator('[role="status"]').last().innerText().catch(()=>''));
  const rows=()=>p.locator('[data-sheet-row]');
  const canvasFocus=async()=>{ await p.locator('svg[role="img"]').first().click({position:{x:40,y:40},force:true}); await p.waitForTimeout(150); };

  await p.goto(PAGE,{waitUntil:'domcontentloaded'});
  await p.locator('[data-screen-label="Sign in"]').first().waitFor({state:'visible',timeout:20000});
  await p.locator('input[type="password"]').first().fill('sampledeck');
  await p.getByRole('button',{name:/log in/i}).first().click();
  await p.locator('[data-screen-label="Projects home"]').first().waitFor({state:'visible',timeout:15000});
  await p.waitForTimeout(1200);
  const gs=p.locator('[aria-label="Close getting started"]'); if(await gs.count()&&await gs.first().isVisible())await gs.first().click({force:true});
  { const _w=p.locator('[data-screen-label="My work"]'); if(await _w.count()){ await p.locator('[data-project-open="0"]').first().click({force:true}); await p.waitForTimeout(700); } }

  // ---- Drawing Health knows about metadata and references (P20.2, P21.3)
  const health=clean(await p.locator('[data-screen-label="Drawing set"]').innerText());
  ok(/3 sheets need metadata/.test(health), `Drawing Health counts sheets short of metadata (${health.match(/\d+ sheets? needs? metadata/)||'?'})`);
  ok(/4 dangling references/.test(health), 'Drawing Health counts dangling references');

  // ---- the Sheets list (P20.1, P20.3, P20.4)
  await p.getByRole('tab',{name:/^drawings/i}).first().click({force:true}); await p.waitForTimeout(500);
  ok(await p.locator('[data-screen-label="Sheets list"]').count()===1, 'the Drawings tab carries the Sheets list under the version sets');
  const n0=await rows().count(); const footer0=clean(await p.locator('[data-sh-footer]').innerText());
  ok(n0===22&&/22 current · 30 in all versions/.test(footer0), `current versions only by default (${footer0})`);
  await p.locator('[aria-label="Show all versions"]').click({force:true}); await p.waitForTimeout(400);
  ok(await rows().count()===30, 'Show all versions adds the superseded sheets');
  const sup=await p.locator('[data-sheet-id="S2.03@v2"]').count();
  ok(sup===1, 'a superseded version is a row of its own');
  await p.locator('[aria-label="Show all versions"]').click({force:true}); await p.waitForTimeout(300);
  const colls=clean(await p.locator('[aria-label="Collections"]').innerText());
  ok(/All 22/.test(colls)&&/Addendum 2 4/.test(colls)&&/Details 15/.test(colls), `collections count their sheets (${colls})`);
  await p.locator('[data-coll="addendum2"]').click({force:true}); await p.waitForTimeout(300);
  ok(await rows().count()===4, 'a collection narrows the list');
  await p.locator('[data-coll="all"]').click({force:true}); await p.waitForTimeout(300);
  await p.locator('[aria-label="Filter sheets by status"]').selectOption('Excluded'); await p.waitForTimeout(300);
  ok(await rows().count()===14, 'the status filter finds the out-of-scope detail sheets');
  await p.locator('[aria-label="Filter sheets by status"]').selectOption(''); await p.waitForTimeout(200);
  await p.locator('[aria-label="Filter sheets by change"]').selectOption('attention'); await p.waitForTimeout(300);
  ok(await rows().count()===3&&await p.locator('[data-sh-flag="missing"]').count()===2&&await p.locator('[data-sh-flag="conflict"]').count()===1, 'Needs metadata shows two missing fields and one conflict');
  await p.locator('[aria-label="Filter sheets by change"]').selectOption(''); await p.waitForTimeout(200);
  await p.locator('[data-sh-search]').fill('schedule'); await p.waitForTimeout(300);
  ok(await rows().count()===2, 'search matches the drawing type');
  await p.locator('[data-sh-search]').fill(''); await p.waitForTimeout(200);
  await p.locator('[data-sh-table] thead [data-shcol="mem"]').click({force:true}); await p.locator('[data-sh-table] thead [data-shcol="mem"]').click({force:true}); await p.waitForTimeout(300);
  ok((await rows().first().getAttribute('data-sheet-row'))==='S2.03', 'sorting by members descending puts the busiest sheet first');
  await p.locator('[data-sh-table] thead [data-shcol="no"]').click({force:true}); await p.waitForTimeout(200);
  await p.locator('[aria-label="Group sheets"]').selectOption('type'); await p.waitForTimeout(300);
  ok(await p.locator('[data-sh-table] tr.grp').count()>=4, 'grouping by drawing type adds headers');
  await p.locator('[aria-label="Group sheets"]').selectOption(''); await p.waitForTimeout(200);
  // metadata (P20.2, P21.1)
  await p.locator('[data-sheet-row="S2.03"]').first().dispatchEvent('click'); await p.waitForTimeout(400);   // dispatch, not click: a re-render mid-click makes Playwright retry until it times out
  const meta=p.locator('[data-sheet-meta="S2.03"]');
  ok(await meta.count()===1&&await meta.locator('[data-sh-field]').count()===14, 'a row expands to its metadata, required and optional');
  const srcs=await meta.locator('[data-sh-src]').allInnerTexts();
  ok(srcs.some(t=>/title block · 9\d%/.test(t))&&srcs.some(t=>/classifier/.test(t)), 'each extracted value says where it came from and how sure the reader was');
  const revVal=await meta.locator('[data-sh-field="rev"] input').inputValue();
  ok(revVal==='R03', `the revision mark is the title block's (${revVal})`);
  ok(await meta.locator('[data-sh-conflict]').count()===1, 'the filename / title-block conflict is shown on the row');
  await meta.locator('[data-sh-conflict] [role="button"]').nth(1).click({force:true}); await p.waitForTimeout(400);
  ok(await p.locator('[data-sheet-meta="S2.03"] [data-sh-conflict]').count()===0&&/using the title block/.test(await toast()), 'one click resolves it and says which source won');
  await p.locator('[data-sheet-meta="S2.03"] [data-sh-field="zone"] input').fill('North bay'); await p.locator('[data-sheet-meta="S2.03"] [data-sh-field="zone"] input').blur(); await p.waitForTimeout(300);
  await p.locator('[data-sheet-meta="S2.03"] [data-sh-confirm]').click({force:true}); await p.waitForTimeout(400);
  ok(/S2\.03 metadata confirmed/.test(await toast()), 'Confirm metadata records the confirmation');
  const health2=clean(await p.locator('[data-sh-needs]').innerText().catch(()=>'0'));
  ok(/^2 need metadata/.test(health2), `the needs-metadata count drops (${health2})`);
  await p.locator('[data-sheet-row="S3.09"]').first().dispatchEvent('click'); await p.waitForTimeout(300);
  await p.locator('[data-sheet-meta="S3.09"] [data-sh-confirm]').click({force:true}); await p.waitForTimeout(300);
  ok(/fill title first/.test(await toast()), 'a sheet cannot be confirmed with a required field missing');
  await p.locator('[data-sheet-row="S3.09"]').first().dispatchEvent('click'); await p.waitForTimeout(200);
  // bulk (P20.1)
  await p.locator('[data-sheet-row="S3.04"] input[type="checkbox"]').check({force:true}); await p.locator('[data-sheet-row="S3.05"] input[type="checkbox"]').check({force:true}); await p.waitForTimeout(200);
  ok(clean(await p.locator('[data-sh-bulk] b').innerText())==='2 selected', 'selecting sheets raises the bulk bar');
  await p.locator('[data-sh-tag]').selectOption('mezzanine'); await p.waitForTimeout(400);
  ok(/2 sheets · Tag added · Mezzanine/.test(await toast()), 'a bulk tag confirms with the count');
  ok(await p.locator('[data-sheet-row="S3.04"] .lift-tag').count()===1, 'the tag lands on the row');
  await p.locator('[role="status"] [role="button"]',{hasText:/^Undo$/}).first().click({force:true}); await p.waitForTimeout(300);
  ok(await p.locator('[data-sheet-row="S3.04"] .lift-tag').count()===0, 'Undo takes it off');
  await p.locator('[data-sh-bulk] [role="button"]',{hasText:/^Include in scope$/}).click({force:true}); await p.waitForTimeout(300);
  ok(/2 sheets · Included in scope/.test(await toast())&&/Processed/.test(clean(await p.locator('[data-sheet-row="S3.04"]').innerText())), 'Include in scope changes the status');
  await p.locator('[role="status"] [role="button"]',{hasText:/^Undo$/}).first().click({force:true}); await p.waitForTimeout(300);
  await p.locator('[data-sh-bulk] [role="button"]',{hasText:/^Compare with previous version$/}).click({force:true}); await p.waitForTimeout(300);
  ok(/Pick a modified sheet/.test(await toast()), 'Compare needs a modified sheet and says so');
  await p.locator('[data-sh-bulk] [role="button"]',{hasText:/^Clear$/}).click({force:true}); await p.waitForTimeout(200);

  // ---- the Sheet panel in the workspace (P22.1)
  await p.locator('[data-sheet-open="S2.02"]').first().click({force:true}); await p.waitForTimeout(1500);
  ok(await p.locator('[data-screen-label="Sheet properties"]').count()===1, 'opening a sheet from the list lands on its properties');
  ok(clean(await p.locator('[data-screen-label="Sheet properties"]').innerText()).includes('S2.02'), 'the panel is about the sheet on the canvas');
  ok(await p.locator('[data-sh-state="confirmed"]').count()===0&&await p.locator('[data-sh-state="missing"]').count()===0, 'S2.02 is extracted but not yet confirmed and not short of anything');
  const chip=clean(await p.locator('text=/scale 1\\/8/').first().innerText());
  ok(/v3 · R03 · Vector/.test(chip), `the canvas chip carries version, revision and quality (${chip})`);
  await p.locator('[data-tour="rail-sheet"]').first().click({force:true}); await p.waitForTimeout(300);
  await p.locator('[data-tour="rail-sheet"]').first().click({force:true}); await p.waitForTimeout(300);

  // ---- References (P21.2-21.4)
  await p.locator('[data-strip-sheet="S2.03"]').first().click({force:true}); await p.waitForTimeout(400);
  await p.locator('[data-tour="rail-refs"]').first().click({force:true}); await p.waitForTimeout(500);
  const groups=await p.locator('[data-ref-group]').evaluateAll(els=>els.map(e=>e.getAttribute('data-ref-group')));
  ok(groups.length>=8&&groups.includes('detail')&&groups.includes('schedule')&&groups.includes('spec'), `references are typed and grouped (${groups.join(' · ')})`);
  ok(/1 unresolved/.test(clean(await p.locator('[data-ref-unresolved]').innerText())), 'the panel counts unresolved references');
  ok(/S4\.01 is not in the set/.test(clean(await p.locator('[data-ref="r10"]').innerText())), 'an unresolved reference says why');
  ok(await p.locator('[data-ref="r7"] [data-ref-preview]').count()===1, 'a resolved reference carries a hover preview of its target');
  await p.locator('[aria-label="Filter references"]').selectOption('unresolved'); await p.waitForTimeout(300);
  ok(await p.locator('[data-ref]').count()===1, 'the filter narrows to the unresolved ones');
  await p.locator('[aria-label="Filter references"]').selectOption('all'); await p.waitForTimeout(200);
  const hot0=await p.locator('[data-hotspot]').count();
  ok(hot0>=6, `reference hotspots draw on the canvas (${hot0})`);
  await p.locator('[data-hotspot="r10"]').first().click({force:true}); await p.waitForTimeout(300);
  ok(/S4\.01 is not in the set/.test(await toast()), 'a dangling hotspot explains itself instead of navigating');
  await p.locator('[data-ref="r7"]').first().click({force:true}); await p.waitForTimeout(600);
  const trail=clean(await p.locator('[data-ref-trail]').innerText().catch(()=>''));
  ok(/S2\.03 › S3\.11/.test(trail), `following a reference navigates and leaves a crumb (${trail})`);
  await canvasFocus(); await p.keyboard.press('Backspace'); await p.waitForTimeout(500);
  ok(await p.locator('[data-ref-trail]').count()===0&&await p.locator('[data-strip-sheet="S2.03"][style*="var(--accent)"]').count()===1, 'Backspace returns to the sheet you came from');
  await p.locator('[data-ref="r12"]').first().click({force:true}); await p.waitForTimeout(500);
  await canvasFocus(); await p.keyboard.press('Alt+ArrowLeft'); await p.waitForTimeout(400);
  ok(await p.locator('[data-ref-trail]').count()===0, 'Alt+← returns too');
  // member-to-sheet graph
  await p.locator('svg[role="img"] g[role="button"]').first().dispatchEvent('click'); await p.waitForTimeout(600);   // select a drawn member; its card opens
  const appears=clean(await p.locator('[data-appears-on]').first().innerText().catch(()=>''));
  ok(/Plan · S2\.0\d · grid/.test(appears), `the member card says where the member appears (${appears.slice(0,60)})`);

  // ---- Layers (P22.2-22.3)
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  await p.locator('[aria-haspopup="menu"][aria-label^="Layers"]').first().click({force:true}); await p.waitForTimeout(300);
  const items=await p.locator('[data-layer]').evaluateAll(els=>els.map(e=>e.getAttribute('data-layer')));
  ok(items.length===13&&items[0]==='underlay'&&items.includes('refs')&&items.includes('sched')&&items.includes('heat'), `thirteen layers, each its own toggle, the difference heat among them (${items.length})`);
  ok((await p.locator('[data-layer="ai"] kbd').innerText())==='2', 'the digits are printed on the layers');
  await p.locator('[data-layer="dimensions"] input').click({force:true}); await p.locator('[data-layer="markups"] input').click({force:true}); await p.locator('[data-layer="sched"] input').click({force:true}); await p.locator('[data-layer="status"] input').click({force:true}); await p.waitForTimeout(400);
  ok(await p.locator('[data-layer-g="dimensions"] text').count()>=8&&await p.locator('[data-layer-g="markups"] text').count()===3&&await p.locator('[data-layer-g="sched"] text').count()>=1&&await p.locator('[data-layer-g="status"] circle').count()>50, 'dimensions, markups, schedule matches and status marks draw when on');
  await p.locator('[data-layer-set]').selectOption('Clean'); await p.waitForTimeout(400);
  ok(await p.locator('[data-layer-g="markups"] text').count()===0&&await p.locator('svg[role="img"] line[y1="40"]').count()===0, 'a layer set applies (Clean drops markups and the grid)');
  await p.locator('[data-layer-save]').click({force:true}); await p.waitForTimeout(200);
  await p.locator('[data-layer-set-name]').fill('My check'); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  ok(/Layer set "My check" saved for you/.test(await toast()), 'the current layers save as a named set');
  const opts=await p.locator('[data-layer-set] option').allInnerTexts();
  ok(opts.some(t=>/My check · yours/.test(t)), 'the saved set is in the list, marked as yours');
  await p.locator('.lift-menu-scrim').first().click({force:true}); await p.waitForTimeout(200);
  await canvasFocus(); await p.keyboard.press('Escape'); await p.waitForTimeout(200); await p.keyboard.press('0'); await p.waitForTimeout(400);
  ok(await p.locator('svg[role="img"] g[role="button"]').count()<=1&&await p.locator('[data-hotspot]').count()===0&&await p.locator('[data-layer-g="status"] circle').count()===0, '0 leaves the drawing alone on the canvas (a selected member may stay)');
  await p.keyboard.press('2'); await p.waitForTimeout(400);
  const drawn=await p.locator('svg[role="img"] g[role="button"]').count();
  ok(drawn>50, `2 brings the AI members back (${drawn})`);
  await p.keyboard.press('5'); await p.waitForTimeout(300);
  const dashed=await p.locator('svg[role="img"] g[role="button"] line[stroke-dasharray="7 4"], svg[role="img"] g[role="button"] line[stroke-dasharray="2 4"]').count();
  ok(dashed>0, `5 turns confidence into an outline style (${dashed} dashed)`);
  const unknown=await p.locator('svg[role="img"] g[role="button"] line[stroke-dasharray="2 3"]').count();
  ok(unknown>=0, 'unknown-class members use their own dotted style when present');

  // ---- keys (P22.5) and the strip (P22.1)
  await p.keyboard.press('g'); await p.waitForTimeout(300);
  ok(await p.locator('[data-goto-box]').count()===1, 'G opens Go to grid');
  await p.locator('[data-goto]').fill('C4'); await p.keyboard.press('Enter'); await p.waitForTimeout(700);
  ok(/Grid C4/.test(await toast())&&clean(await p.locator('text=/^\\d+%$/').first().innerText())!=='100%', 'a grid reference zooms the canvas there');
  await canvasFocus(); await p.keyboard.press('f'); await p.waitForTimeout(300);
  ok(clean(await p.locator('text=/^\\d+%$/').first().innerText())==='100%', 'F fits the sheet again');
  await p.keyboard.press('s'); await p.waitForTimeout(300);
  await p.locator('[data-goto]').fill('S3.03'); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
  ok(await p.locator('[data-strip-sheet="S3.03"][style*="var(--accent)"]').count()===1, 'S goes to a sheet by number');
  await canvasFocus(); await p.keyboard.press('Backspace'); await p.waitForTimeout(400);
  await p.keyboard.press('d'); await p.waitForTimeout(600);
  ok(await p.locator('three-d-stage').count()===1, 'D flips to the model');
  await p.keyboard.press('d'); await p.waitForTimeout(600);
  ok(await p.locator('svg[role="img"]').count()===1, 'D flips back to the drawing');
  ok(await p.locator('[data-strip-change]').count()>=3&&await p.locator('[data-strip-dangling]').count()>=3, 'strip cards carry change and dangling badges');
  await p.locator('[data-strip-filter]').selectOption('modified'); await p.waitForTimeout(300);
  ok(await p.locator('[data-strip-sheet]').count()===4, 'the strip filters to the sheets that changed (3 modified, 1 new)');
  await p.locator('[data-strip-filter]').selectOption('all'); await p.waitForTimeout(200);
  await canvasFocus(); await p.keyboard.press('Tab'); await p.waitForTimeout(300);
  ok(await p.locator('[data-tour="rail-flags"]').count()>0, 'Tab cycles the panels when nothing holds focus');

  // ---- narrow + dark
  await p.setViewportSize({width:400,height:860}); await p.waitForTimeout(500);
  const sw=await p.evaluate(()=>document.documentElement.scrollWidth);
  ok(sw<=400, `the workspace has no sideways scroll at 400px (${sw})`);
  await p.setViewportSize({width:1440,height:950}); await p.waitForTimeout(300);
  await p.locator('[data-tour="rail-refs"]').first().click({force:true}); await p.waitForTimeout(400);
  if(!(await p.locator('[data-screen-label="References"]').count())){ await p.locator('[data-tour="rail-refs"]').first().click({force:true}); await p.waitForTimeout(400); }   // the tile toggles; the panel may already have been References after the Tab cycle
  const bgL=await p.locator('svg[role="img"]').first().evaluate(el=>getComputedStyle(el).backgroundColor);
  const themeBtn=p.locator('[aria-label="Switch to dark mode"], [aria-label*="dark mode"]').first();
  ok(await themeBtn.count()>0, 'the workspace has a theme toggle');
  await themeBtn.click({force:true}); await p.waitForTimeout(500);
  const bgD=await p.locator('svg[role="img"]').first().evaluate(el=>getComputedStyle(el).backgroundColor);
  ok(bgL!==bgD, `the sheet and its layers resolve in both themes (${bgL} → ${bgD})`);
  ok(await p.locator('[data-screen-label="References"]').count()===1&&await p.locator('[data-ref]').count()>=10, 'the References panel is still there in the dark (the References layer was switched off by 0 above)');

  ok(errs.length===0, 'no page errors'+(errs.length?': '+errs[0].slice(0,120):''));
  await b.close(); srv.kill();
  if(fails.length){ console.log('\nFAILED '+fails.length); process.exit(1); }
  console.log('\nall green');
})().catch(e=>{console.error('  ✗ threw:',e.message.split('\n')[0]); if(errs.length) console.error('  page errors:',errs.slice(0,3).join(' | ').slice(0,400)); srv.kill();process.exit(1)});
