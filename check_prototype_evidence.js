/* Pattern actions, evidence everywhere, provenance in exports and confidence
   per attribute in LIFT_Sample_v4.dc.html (PRD v3 P31.4, P33.1, P33.3, P34.1, P34.3, P34.4).

   What this guards: an attribute edit on one member offers the same edit to the
   members that share its pattern - the pattern is stated as chips that narrow or
   widen it, the list is previewed and any member can be left out, and the
   acceptance is one activity entry with n children; the evidence card opens with
   one click from the BOM (home and panel), the Revision pivots, the change impact
   graph and the bid pack's appendix, and carries a By attribute row; the member
   card shows confidence per attribute with the band as the lowest; the export
   preview gains Source and Confidence columns when the option is on, the bid pack
   names its appendix; the Projects table's Confidence column shows the share of
   tonnage by band; the AI Quality dashboard carries the bands, a trend and a
   calibration note.

   node check_prototype_evidence.js */
const {spawn}=require('child_process');
const ROOT=__dirname,PORT=8979;
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'/Users/rbabiarz/.npm/_npx/361ceb562f3b3235/node_modules/playwright-core');
const srv=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1'],{cwd:ROOT,stdio:'ignore'});
const fails=[]; const ok=(c,m)=>{if(!c)fails.push(m);console.log((c?'  ✓ ':'  ✗ ')+m)};
const KNOWN=/\{\{ |Expected (number|length)/;
const PAGE=`http://127.0.0.1:${PORT}/LIFT_Sample_v4.dc.html`;
const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
const EV='[role="dialog"][aria-label^="Evidence for"]';

(async()=>{
  await new Promise(r=>setTimeout(r,1700));
  const b=await chromium.launch({headless:true});
  const ctx=await b.newContext({viewport:{width:1440,height:950}});
  const p=await ctx.newPage();
  const errs=[]; p.on('pageerror',e=>{if(!KNOWN.test(e.message))errs.push(e.message)}); p.on('console',m=>{if(m.type()==='error'&&!KNOWN.test(m.text()))errs.push(m.text())});
  const txt=async sel=>clean(await p.locator(sel).first().innerText().catch(()=>''));
  const toast=async()=>clean(await p.locator('[role="status"]').last().innerText().catch(()=>''));
  const evOpen=async()=>await p.locator(EV).count()===1;
  const closeEv=async()=>{ await p.keyboard.press('Escape'); await p.waitForTimeout(250); };
  await p.goto(PAGE,{waitUntil:'domcontentloaded'});
  await p.locator('[data-screen-label="Sign in"]').first().waitFor({state:'visible',timeout:20000});
  await p.locator('input[type="password"]').first().fill('sampledeck');
  await p.getByRole('button',{name:/log in/i}).first().click();
  await p.locator('[data-screen-label="Projects home"]').first().waitFor({state:'visible',timeout:15000});
  await p.waitForTimeout(1200);
  const c=p.locator('[aria-label="Close getting started"]'); if(await c.count()&&await c.first().isVisible())await c.first().click({force:true});

  // ---- P34.4 the Projects table: Confidence is the share of tonnage by band
  await p.locator('[data-nav="projects"]').first().click({force:true}); await p.waitForTimeout(500);
  await p.locator('[aria-haspopup="menu"]',{hasText:/^Columns$/}).first().click({force:true}); await p.waitForTimeout(300);
  await p.locator('[aria-label="Show Confidence"]').check({force:true}); await p.waitForTimeout(400);
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  const confCells=await p.locator('[data-pt-table] tbody td').evaluateAll(els=>els.map(e=>e.innerText.trim()).filter(t=>/^●\d+ ◐\d+ ○\d+$/.test(t)));
  ok(confCells.length>=3,`the Projects table's Confidence column shows the share of tonnage by band (${confCells.slice(0,3).join(' | ')})`);
  ok(confCells.every(t=>{const m=t.match(/●(\d+) ◐(\d+) ○(\d+)/); return m && (+m[1]+ +m[2]+ +m[3])>=99 && (+m[1]+ +m[2]+ +m[3])<=101;}),'the three bands sum to the whole');

  // ---- evidence from the home BOM
  await p.locator('[data-project-open="0"]').first().click({force:true}); await p.waitForTimeout(800);
  const bomTab=p.locator('[role="tab"]').filter({hasText:/^BOM/}).first(); if(await bomTab.count()){ await bomTab.click({force:true}); await p.waitForTimeout(500); }
  ok(await p.locator('[data-bom-ev]').count()>=10&&/\d+ to check|evidence/.test(await txt('[data-bom-ev]')),`every BOM group opens its evidence with one click (${await p.locator('[data-bom-ev]').count()} rows, first says "${await txt('[data-bom-ev]')}")`);
  await p.locator('[data-bom-ev]').first().click({force:true}); await p.waitForTimeout(500);
  ok(await evOpen(),'the evidence drawer opens from the home BOM');
  const evText=clean(await p.locator(EV).innerText());
  ok(/By attribute/i.test(evText)&&/Size \d+%/.test(evText)&&/Grade \d+% \(/.test(evText)&&/band = lowest: [A-Z][a-z]+/.test(evText),'the evidence card carries a By attribute row with each attribute\'s confidence and source, and names the lowest');
  await closeEv();

  // ---- the workspace: card, pattern actions
  await p.locator('[data-brief] .ob').first().click({force:true}).catch(()=>null); await p.waitForTimeout(700);
  if(!(await p.locator('[data-tour="rail-flags"]').count())){ const tab=p.locator('[role="tab"]').filter({hasText:/Drawings/}).first(); if(await tab.count()){await tab.click({force:true}); await p.waitForTimeout(400);} await p.locator('[data-sheet-open="S2.03"]').first().click({force:true}).catch(()=>null); await p.waitForTimeout(800); }
  await p.locator('[data-tour="rail-quantities"]').first().click({force:true}); await p.waitForTimeout(500);
  await p.locator('[data-mid="1005"] td').nth(1).click({force:true}); await p.waitForTimeout(500);
  const cardConf=await txt('[data-card-attr-conf]');
  ok(/^Confidence/.test(cardConf)&&/Size \d+%/.test(cardConf)&&/Grade \d+%/.test(cardConf)&&/Length \d+%/.test(cardConf)&&/band = lowest \(/.test(cardConf),`the member card shows confidence per attribute with the band as the lowest (${cardConf.slice(0,90)})`);
  await p.locator('select[aria-label="Finish for member 1005"]').first().selectOption('Galvanized'); await p.waitForTimeout(500);
  const strip=await txt('[data-pattern-offer]');
  ok(await p.locator('[data-pattern-offer]').count()===1&&/^Apply finish → Galvanized to \d+ similar members\?/.test(strip),`an attribute edit offers the same edit to similar members (${strip.slice(0,60)})`);
  const crit=await p.locator('[data-pattern-crit]').evaluateAll(els=>els.map(e=>e.dataset.patternCrit+':'+e.getAttribute('aria-checked')));
  ok(crit.join()==='type:true,fam:true,sheet:true,conf:true'&&/same class · beams/.test(strip)&&/same size family · W18/.test(strip)&&/same sheet · S2\.03/.test(strip)&&/confidence > 85%/.test(strip),`the pattern is stated as four chips (${crit.join(' ')})`);
  const n0=+(clean(await txt('[data-pattern-apply]')).match(/\d+/)||[0])[0];
  await p.locator('[data-pattern-crit="sheet"]').first().click({force:true}); await p.waitForTimeout(300);
  const n1=+(clean(await txt('[data-pattern-apply]')).match(/\d+/)||[0])[0];
  ok(n1>n0&&(await p.locator('[data-pattern-crit="sheet"]').getAttribute('aria-checked'))==='false',`switching a chip off widens the pattern (${n0} → ${n1})`);
  await p.locator('[data-pattern-preview] summary').first().click({force:true}); await p.waitForTimeout(200);
  const rowsN=await p.locator('[data-pattern-preview] input[type="checkbox"]').count();
  ok(rowsN===Math.min(n1,12),`the preview lists the members (${rowsN})`);
  await p.locator('[data-pattern-preview] input[type="checkbox"]').first().click({force:true}); await p.waitForTimeout(300);
  const n2=+(clean(await txt('[data-pattern-apply]')).match(/\d+/)||[0])[0];
  ok(n2===n1-1,`unticking one leaves it out (${n1} → ${n2})`);
  await p.locator('[data-pattern-apply]').first().click({force:true}); await p.waitForTimeout(600);
  ok(new RegExp('Applied to '+n2+' members · one action, '+n2+' children').test(await toast())&&await p.locator('[data-pattern-offer]').count()===0,'Apply says it is one action with n children, and the offer goes');
  const gal=await p.locator('select[aria-label^="Finish for member 10"]').evaluateAll(els=>els.filter(e=>e.value==='Galvanized').length);
  ok(gal>=n2+1,`the members took the value (${gal} galvanized in the table)`);
  await p.locator('[data-pattern-offer]').count();   // no second offer from the pattern's own writes
  ok(await p.locator('[data-pattern-offer]').count()===0,'the pattern\'s own writes do not raise another offer');

  // ---- evidence from the BOM panel, the Revision pivots and the change impact graph
  await p.locator('[data-tour="rail-bom"]').first().click({force:true}); await p.waitForTimeout(600);
  ok(await p.locator('[data-bom-ev]').count()>=10,'the BOM panel rows carry the evidence link too');
  await p.locator('[data-bom-ev]').first().click({force:true}); await p.waitForTimeout(500);
  ok(await evOpen(),'and open the drawer'); await closeEv();
  await p.locator('[data-tour="rail-delta"]').first().click({force:true}); await p.waitForTimeout(700);
  ok(await p.locator('[data-rev-ev]').count()>=1&&await p.locator('[data-ov-ev]').count()===1,'the Revision pivots and the change impact graph link to evidence');
  await p.locator('[data-rev-ev]').first().click({force:true}); await p.waitForTimeout(500);
  ok(await evOpen(),'a pivot row opens the evidence of its first change'); await closeEv();
  await p.locator('[data-ov-ev]').first().click({force:true}); await p.waitForTimeout(500);
  ok(await evOpen(),'the graph\'s members node opens evidence'); await closeEv();

  // ---- P33.3 provenance in exports; the bid pack's evidence appendix
  await p.locator('[data-tour="rail-export"]').first().click({force:true}); await p.waitForTimeout(600);
  const summary0=await txt('details summary:has-text("Preview first rows")');
  ok(await p.locator('[data-export-prov]').count()===0&&!/provenance/.test(summary0),'provenance columns are off by default');
  await p.locator('label',{hasText:/Provenance and confidence columns/}).first().click({force:true}); await p.waitForTimeout(400);
  const summary1=await txt('details summary:has-text("Preview first rows")');
  ok(await p.locator('[data-export-prov]').count()===1&&/provenance \+ confidence columns/.test(summary1),'switching it on adds Source and Confidence to the preview and to Contents');
  await p.locator('details summary:has-text("Preview first rows")').first().click({force:true}); await p.waitForTimeout(200);
  const row0=clean(await p.locator('details:has-text("Preview first rows") tbody tr').first().innerText());
  ok(/ (AI|OCR|Schedule|User)( · (edited|auto))? \d+% (High|Review|Low)$/.test(row0),`each row says where the value came from and its band (${row0})`);
  const appx=await txt('[data-pack-appendix] summary');
  ok(await p.locator('[data-pack-appendix]').count()===1&&/Evidence appendix · \d+ items · low-band and edited members/.test(appx),`the bid pack lists its evidence appendix (${appx.slice(0,40)})`);
  await p.locator('[data-pack-appendix] summary').first().click({force:true}); await p.waitForTimeout(200);
  ok(await p.locator('[data-pack-ev]').count()>=5,'each appendix item links to its evidence');
  await p.locator('[data-pack-ev]').first().click({force:true}); await p.waitForTimeout(400);
  ok(await evOpen(),'and opens the drawer'); await closeEv();
  await p.locator('[role="button"]').filter({hasText:/^Bid pack$/}).first().click({force:true}); await p.waitForTimeout(400);
  ok(/evidence appendix \(\d+ crops\)/.test(await toast())&&/provenance columns/.test(await toast()),`the bid pack toast names the appendix and the provenance columns (${(await toast()).slice(0,80)})`);
  await p.locator('label',{hasText:/Evidence appendix/}).first().click({force:true}); await p.waitForTimeout(300);
  ok(await p.locator('[data-pack-appendix]').count()===0,'the appendix is optional');

  // ---- the activity log: one action, n children
  await p.locator('.lift-rail',{hasText:/^Home$/}).first().click({force:true}); await p.waitForTimeout(600);
  await p.locator('[data-project-open="0"]').first().click({force:true}).catch(()=>null); await p.waitForTimeout(500);
  const actTab=p.locator('[role="tab"]').filter({hasText:/Activity/}).first(); if(await actTab.count()){ await actTab.click({force:true}); await p.waitForTimeout(500); }
  const entry=clean(await p.locator('[data-activity-children]').first().evaluate(e=>e.parentElement.innerText).catch(()=>''));
  ok(new RegExp('Applied finish → Galvanized to '+n2+' similar members').test(entry)&&/same class · beams/.test(entry)&&new RegExp(n2+' members in this action').test(entry),'the activity log holds the pattern as one entry with the pattern stated');
  await p.locator('[data-activity-children] summary').first().click({force:true}); await p.waitForTimeout(200);
  ok(await p.locator('[data-activity-children] div').count()===n2,`and lists its ${n2} children`);

  // ---- AI Quality: bands, trend, calibration
  await p.locator('[aria-haspopup="menu"]').first().click(); await p.waitForTimeout(300);
  await p.locator('[role="menuitem"]',{hasText:/Settings|Agents/}).first().click(); await p.waitForTimeout(500);
  await p.locator('[role="tab"], [role="button"]',{hasText:/^AI quality/}).first().click({force:true}); await p.waitForTimeout(400);
  const bands=await txt('[data-aiq-bands]');
  ok(/Beams ●\d+ ◐\d+ ○\d+/.test(bands)&&/Trend · high band/.test(bands)&&/Corrections landing in the bottom two bands [\d.]+% \(target ≥ 70%\)/.test(bands)&&/Calibration · joists/.test(bands),'AI Quality shows the bands per class, the trend and the calibration change');

  ok(errs.length===0, 'no page errors'+(errs.length?': '+errs[0].slice(0,120):''));
  await b.close(); srv.kill();
  if(fails.length){ console.log('\nFAILED '+fails.length); process.exit(1); }
  console.log('\nall green');
})().catch(e=>{console.error(e);srv.kill();process.exit(1)});
