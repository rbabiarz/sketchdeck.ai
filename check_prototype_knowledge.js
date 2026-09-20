/* Backfill, the Precedent Finder's mix, global search facets, the query grammar
   and snapshot compare / restore in LIFT_Sample_v4.dc.html (PRD v3 P47, P11.1, P11.3, P18).

   What this guards: Import history on the Knowledge base loads an outcome CSV,
   maps its columns, validates every row (invalid rows named with the reason,
   duplicates update the outcome only) and imports the valid ones at metadata
   resolution, unreviewed; a BOM export attached to a record raises it to BOM;
   drawing sets queue for backfill and are labelled full, unreviewed, queued;
   every record shows its resolution; the Precedent Finder discloses the mix in
   n; the palette answers a query with type facets and counts and a facet
   narrows the list; the Projects table's filters read as a query, copy, and
   the same grammar typed into search becomes the filters; a snapshot compares
   against the estimate now or another snapshot, carries revision, open items
   and rate library, and restores as a new version without overwriting.

   node check_prototype_knowledge.js */
const {spawn}=require('child_process');
const ROOT=__dirname,PORT=8981;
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
  const toast=async()=>clean(await p.locator('[role="status"]').last().innerText().catch(()=>''));
  await p.goto(PAGE,{waitUntil:'domcontentloaded'});
  await p.locator('[data-screen-label="Sign in"]').first().waitFor({state:'visible',timeout:20000});
  await p.locator('input[type="password"]').first().fill('sampledeck');
  await p.getByRole('button',{name:/log in/i}).first().click();
  await p.locator('[data-screen-label="Projects home"]').first().waitFor({state:'visible',timeout:15000});
  await p.waitForTimeout(1200);
  const c=p.locator('[aria-label="Close getting started"]'); if(await c.count()&&await c.first().isVisible())await c.first().click({force:true});

  // ---- P11.3 the query grammar on the Projects table
  await p.locator('[data-nav="projects"]').first().click({force:true}); await p.waitForTimeout(500);
  const q0=await txt('[data-pt-query]');
  ok(/^status:bid-preparation,estimating,internal-review estimator:me/.test(q0),`the filters read as a query (${q0.slice(0,60)})`);
  const rows0=await p.locator('[data-pt-table] tbody tr').count();
  const search=p.locator('input[placeholder^="Search projects"]').first();
  await search.fill('status:estimating,internal-review deadline:<7d riverside'); await p.waitForTimeout(500);
  const q1=await txt('[data-pt-query]');
  ok(/Query applied · status, deadline/.test(await toast())&&/^status:estimating,internal-review estimator:me deadline:<7d "riverside"/.test(q1)&&(await search.inputValue())==='riverside',`typed grammar becomes the filters and the free text stays (${q1.slice(0,70)})`);
  ok(await p.locator('[data-pt-table] tbody tr').count()<rows0,'and the table narrows');
  await p.locator('[data-pt-query-copy]').first().click({force:true}); await p.waitForTimeout(300);
  ok(/^Query copied · status:estimating,internal-review/.test(await toast()),'Copy query puts the query on the clipboard and says so');
  await search.fill(''); await p.waitForTimeout(300);

  // ---- P11.1 facets in the palette
  await p.locator('[data-nav="work"]').first().click({force:true}); await p.waitForTimeout(400);
  await p.keyboard.press('Meta+k'); await p.waitForTimeout(300); await p.keyboard.type('W18'); await p.waitForTimeout(500);
  const facets=await txt('[data-palette-facets]');
  ok(/“W18” → \d+ projects \d+ sheets \d+ members \d+ review items? \d+ reports?/.test(facets),`the palette answers with type facets and counts (${facets})`);
  const nMembers=+((facets.match(/(\d+) members/)||[0,0])[1]);
  const before=await p.locator('[role="dialog"][aria-label="Command palette"] [role="button"]').count();
  await p.locator('[data-palette-facet="members"]').first().click({force:true}); await p.waitForTimeout(400);
  const after=await p.locator('[role="dialog"][aria-label="Command palette"] [role="button"]').count();
  ok(nMembers>=5&&after<before&&(await p.locator('[data-palette-facet="members"]').getAttribute('aria-pressed'))==='true',`a facet narrows the list to that type (${before} → ${after} rows)`);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);

  // ---- P47 backfill
  await p.locator('[data-nav="knowledge"]').first().click({force:true}); await p.waitForTimeout(500);
  const kb0=await p.locator('[data-kb-row]').count();
  ok(kb0>=10&&(await txt('[data-kb-res]'))==='full · reviewed','every knowledge record shows its resolution; the live ones are full · reviewed');
  await p.locator('[data-kb-import]').first().click({force:true}); await p.waitForTimeout(400);
  ok(await p.locator('[data-kb-import-dialog]').count()===1&&await p.locator('[data-kb-level]').count()===3,'Import history opens with the three levels');
  await p.locator('[data-kb-load="messy"]').first().click({force:true}); await p.waitForTimeout(400);
  ok(await p.locator('[data-kb-map] span').count()>=9&&/Validation · 8 rows · 5 valid · 2 invalid · 1 duplicate/.test(await txt('[data-kb-report]')),`a real file maps its columns and validates every row (${await txt('[data-kb-report]')})`);
  const notes=(await p.locator('[data-kb-row-check]').allInnerTexts()).map(clean);
  ok(notes.some(t=>/tonnage "n\/a" is not a number/.test(t))&&notes.some(t=>/outcome "Pending" is not Won, Lost or No-bid/.test(t))&&notes.some(t=>/duplicate of 26031 · outcome will be updated/.test(t)),'invalid rows are named with the reason and the duplicate says what will happen');
  await p.locator('[data-kb-import-go]').first().click({force:true}); await p.waitForTimeout(600);
  ok(/Imported 5 records at metadata resolution · 2 rows rejected · 1 duplicates updated/.test(await toast())&&await p.locator('[data-kb-row]').count()===kb0+5,'Import adds the valid rows as records');
  const res=(await p.locator('[data-kb-res]').allInnerTexts()).map(clean);
  ok(res.filter(t=>t==='metadata · unreviewed').length===5,'the imported records are metadata · unreviewed');
  await p.locator('[data-kb-import]').first().click({force:true}); await p.waitForTimeout(300);
  await p.locator('[data-kb-level="2"]').first().click({force:true}); await p.waitForTimeout(300);
  await p.locator('[data-kb-bom-record]').selectOption({index:1}); await p.waitForTimeout(300);
  ok(/PowerFab export · standard layout · [\d,]+ members · beams \d+%/.test(await txt('[data-kb-bom-parse]'))&&/columns mapped without manual work/.test(await txt('[data-kb-bom-parse]')),'a BOM export parses into members by class, family and grade without manual column work');
  await p.locator('[data-kb-attach-bom]').first().click({force:true}); await p.waitForTimeout(500);
  ok(/BOM attached · [\d,]+ members parsed · resolution now BOM/.test(await toast()),'attaching it raises the record to BOM resolution');
  await p.locator('[data-kb-level="3"]').first().click({force:true}); await p.waitForTimeout(300);
  const bf=await p.locator('[data-kb-backfill]').count();
  ok(bf>=5&&/won or recurring customer · first/.test(clean(await p.locator('[data-kb-backfill]').first().evaluate(e=>e.parentElement.innerText))),`drawing-set backfill lists the records, won and recurring customers first (${bf})`);
  await p.locator('[data-kb-backfill]').nth(2).click({force:true}); await p.locator('[data-kb-backfill]').nth(3).click({force:true}); await p.waitForTimeout(300);   // not the record the BOM was attached to
  ok((await txt('[data-kb-queue]'))==='Queue 2 sets for backfill','the button counts the selection');
  await p.locator('[data-kb-queue]').first().click({force:true}); await p.waitForTimeout(500);
  const res2=(await p.locator('[data-kb-res]').allInnerTexts()).map(clean);
  ok(/reduced backfill rate · auto-confirm at policy · labelled backfilled, unreviewed/.test(await toast())&&res2.filter(t=>t==='full · unreviewed · queued').length===2&&res2.filter(t=>t==='bom · unreviewed').length===1,'queued sets are labelled full · unreviewed · queued; the BOM record reads bom · unreviewed');
  // the Precedent Finder discloses the mix
  await p.locator('[data-nav="work"]').first().click({force:true}); await p.waitForTimeout(400);
  await p.locator('[data-project-open="0"]').first().click({force:true}); await p.waitForTimeout(700);
  const prec=p.locator('[role="tab"]').filter({hasText:/Precedents/}).first(); if(await prec.count()){ await prec.click({force:true}); await p.waitForTimeout(600); }
  const mix=(clean(await p.locator('body').innerText()).match(/candidates ranked · (n = \d+ · \d+ full · \d+ BOM · \d+ metadata[^…]{0,40})/)||['',''])[1];
  ok(/^n = \d+ · \d+ full · \d+ BOM · \d+ metadata/.test(mix),`Find similar says what its n is made of (${mix.slice(0,60)})`);

  // ---- P18 snapshots: what they keep, compare against a baseline, restore as a new version
  const snapBtn=p.locator('[role="button"][aria-label="Snapshots"]').first();
  await snapBtn.click({force:true}); await p.waitForTimeout(600);
  ok(await p.locator('[data-snap-b]').count()===1&&/the estimate now/.test(await txt('[data-snap-b] option')),'the snapshot dialog compares against a baseline that starts as the estimate now');
  const snapN=await p.locator('[data-snapshot]').count();
  await p.locator('[data-snap-b]').selectOption({index:1}); await p.waitForTimeout(400);
  const summary=clean(await p.locator('[data-snap-b]').evaluate(el=>el.closest('[role="dialog"]').innerText));
  ok(snapN>=2&&/snapshot to snapshot/.test(summary),`another snapshot as the baseline reads snapshot to snapshot (${snapN} snapshots)`);
  await p.locator('[data-snap-b]').selectOption('now'); await p.waitForTimeout(300);
  await p.locator('[aria-label="Snapshot name"]').first().fill('Before the client call'); await p.locator('[role="dialog"] [role="button"]',{hasText:/Save snapshot/i}).first().click({force:true}).catch(async()=>{ await p.keyboard.press('Enter'); }); await p.waitForTimeout(500);
  const meta=await txt('[data-snapshot] [data-snap-meta]');
  ok(await p.locator('[data-snapshot]').count()===snapN+1&&/Rev \d\d · \d+ open items · Rate library 2026-09/.test(meta),`a saved snapshot keeps the revision, the open review items and the rate library (${meta})`);
  await p.locator('[data-snapshot]').first().click({force:true}); await p.waitForTimeout(300);
  const filesBefore=await p.evaluate(()=>document.querySelectorAll('[data-file-card], [aria-label="File actions"]').length);
  await p.locator('[data-snap-restore-version]').first().click({force:true}); await p.waitForTimeout(700);
  ok(/Restored "[^"]+" as Rev \d\d · the estimate before it is a snapshot now/.test(await toast()),`Restore as a new version says so (${(await toast()).slice(0,70)})`);
  const tab=p.locator('[role="tab"]').filter({hasText:/Drawings/}).first(); if(await tab.count()){ await tab.click({force:true}); await p.waitForTimeout(500); }
  const cards=clean(await p.locator('[data-screen-label="Projects home"]').innerText());
  ok(/Restored from snapshot "/.test(cards)&&await p.evaluate(()=>document.querySelectorAll('[aria-label="File actions"]').length)>filesBefore,'a new version card appears on the Drawings tab; nothing was overwritten');
  await snapBtn.click({force:true}); await p.waitForTimeout(500);
  ok((await p.locator('[data-snapshot]').allInnerTexts()).map(clean).some(t=>/Before restoring/.test(t)),'and the estimate before the restore is kept as a snapshot');
  await p.locator('[data-snap-export]').first().click({force:true}); await p.waitForTimeout(300);
  ok(/exported · BOM, priced BOM, tonnage · CSV/.test(await toast()),'Export writes the snapshot');
  await p.locator('[data-snap-share]').first().click({force:true}); await p.waitForTimeout(300);
  ok(/attached to the share link scope · read-only/.test(await toast()),'Attach puts it in a share link\'s scope');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);

  ok(errs.length===0, 'no page errors'+(errs.length?': '+errs[0].slice(0,120):''));
  await b.close(); srv.kill();
  if(fails.length){ console.log('\nFAILED '+fails.length); process.exit(1); }
  console.log('\nall green');
})().catch(e=>{console.error(e);srv.kill();process.exit(1)});
