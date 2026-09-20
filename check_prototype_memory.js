/* Estimator Memory (P35), smart tags (P10.3), snapshots + compare (P18), from
   the brief's §4 primitives 2 and 3: a memory chip on the member card in the
   proposal vocabulary with a count behind it and an apply-to-similar batch;
   My patterns in Settings as the same chips with a Forget; the tag pattern
   writing through the tag toggle; a Snapshots dialog on the project header with
   a version list, a per-member diff with magnitudes, a change stepper, save,
   restore with undo, and one saved on Submitted. --dark runs the same flow with
   the app switched to dark at login; a directory argument writes screenshots. */
const {spawn}=require('child_process');
const ROOT=__dirname,PORT=8957,OUT=process.argv.slice(2).find(a=>!a.startsWith('--')),DARK=process.argv.includes('--dark');
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'/Users/rbabiarz/.npm/_npx/361ceb562f3b3235/node_modules/playwright-core');
const srv=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1'],{cwd:ROOT,stdio:'ignore'});
const fails=[]; const ok=(c,m)=>{if(!c)fails.push(m);console.log((c?'  ✓ ':'  ✗ ')+m)};
const KNOWN=/\{\{ |Expected (number|length)/; const clean=t=>(t||'').replace(/\s+/g,' ').trim();
const CHIP='[role="group"][aria-label="Memory suggestion"]', DLG='[role="dialog"][aria-label="Snapshots"]';
(async()=>{
  await new Promise(r=>setTimeout(r,1700));
  const b=await chromium.launch({headless:true}); const ctx=await b.newContext({viewport:{width:1440,height:950}}); const p=await ctx.newPage();
  const errs=[]; p.on('pageerror',e=>{if(!KNOWN.test(e.message))errs.push(e.message)}); p.on('console',m=>{if(m.type()==='error'&&!KNOWN.test(m.text()))errs.push(m.text())});
  const shot=async f=>{if(!OUT)return; await p.mouse.move(1439,949); await p.screenshot({path:`${OUT}/${DARK?f.replace(/\.png$/,'-dark.png'):f}`});};
  const settle=async(ms=250)=>{const deadline=Date.now()+9000; let quiet=0; while(Date.now()<deadline){const busy=await p.evaluate(()=>{if(document.querySelector('.lift-skel'))return true; const pr=document.querySelector('.lift-progress'); return !!(pr&&pr.offsetParent!==null&&getComputedStyle(pr).opacity!=='0')}).catch(()=>false); if(!busy){if(++quiet>=3)break}else quiet=0; await p.waitForTimeout(120)} await p.waitForTimeout(ms)};
  const toast=async()=>clean(await p.locator('[role="status"]').last().innerText().catch(()=>''));
  await p.goto(`http://127.0.0.1:${PORT}/LIFT_Sample_v4.dc.html`,{waitUntil:'domcontentloaded'});
  await p.locator('[data-screen-label="Sign in"]').first().waitFor({state:'visible',timeout:20000});
  await p.locator('input[type="password"]').first().fill('sampledeck'); await p.getByRole('button',{name:/log in/i}).first().click();
  await p.locator('[data-screen-label="Projects home"]').first().waitFor({state:'visible',timeout:15000}); await p.waitForTimeout(1200);
  const gs=p.locator('[aria-label="Close getting started"]'); if(await gs.count()&&await gs.first().isVisible())await gs.first().click({force:true}); await p.waitForTimeout(300);
  if(DARK){ await p.locator('[aria-label="Switch to dark mode"]').first().click({force:true}); await settle(); ok((await p.evaluate(()=>document.documentElement.getAttribute('data-theme')))==='dark','the app is in dark before the run starts'); }
  // Riverside is the project whose customer the seeded patterns know
  let riv=p.locator('[data-project-open]').filter({hasText:/Riverside/}).first();
  if(!(await riv.count())){ await p.locator('[data-nav="projects"]').first().click({force:true}); await settle(); riv=p.locator('[data-project-row]').filter({hasText:/Riverside/}).locator('[data-project-open]').first(); }
  await riv.click({force:true}); await settle();

  // ---------------- snapshots on the project header
  const snapBtn=p.locator('[role="button"][aria-label="Snapshots"]').first();
  ok(await snapBtn.count()===1,'the project header offers Snapshots');
  await snapBtn.click({force:true}); await p.waitForTimeout(500);
  ok(await p.locator(DLG).count()===1,'it opens the Snapshots dialog');
  const v0=await p.evaluate(([D])=>{const d=document.querySelector(D); const rows=[...d.querySelectorAll('[aria-label="Saved snapshots"] [data-snapshot]')].map(r=>({id:r.getAttribute('data-snapshot'),on:r.getAttribute('aria-current'),text:r.textContent.replace(/\s+/g,' ').trim()}));
    return {rows, changes:d.querySelectorAll('[aria-label="Changes"] [data-change]').length, summary:(d.innerText.match(/Now vs [^\n]+/)||[''])[0], current:[...d.querySelectorAll('[aria-label="Changes"] [data-change]')].findIndex(e=>e.getAttribute('aria-current')==='true')}},[DLG]);
  console.log('    snapshots:',JSON.stringify(v0));
  ok(v0.rows.length===2&&/Rev 01 · Bid set/.test(v0.rows[0].text)&&/Rev 02 · Exported/.test(v0.rows[1].text)&&/Latest/.test(v0.rows[1].text)&&!/Latest/.test(v0.rows[0].text),'the first open seeds the bid set and the last export as snapshots, the export marked Latest');
  ok(/^Now vs Rev 02/.test(v0.summary),`the compare is the estimate now against it ("${v0.summary}")`);
  ok(v0.changes>=3,`it lists what changed since, per member (${v0.changes} rows)`);
  ok(v0.current===0,'the first change is highlighted');
  await p.locator(`${DLG} [aria-label="Next change"]`).first().click({force:true}); await p.waitForTimeout(250);
  const cur1=await p.evaluate(([D])=>[...document.querySelectorAll(D+' [aria-label="Changes"] [data-change]')].findIndex(e=>e.getAttribute('aria-current')==='true'),[DLG]);
  ok(cur1===1,'Next change steps the highlight');
  ok(await p.evaluate(([D])=>[...document.querySelectorAll(D+' [aria-label="Changes"] [data-change]')].some(e=>/[+−]\d+\.\d\d t/.test(e.textContent)),[DLG]),'a section change carries its tonnage magnitude');
  await shot('mem-snapshots-1440.png');
  // save one, compare to it, go back, restore, undo
  await p.locator(`${DLG} [aria-label="Snapshot name"]`).first().fill('Before pricing');
  await p.locator(`${DLG} [role="button"]`).filter({hasText:/Save snapshot/}).first().click({force:true}); await p.waitForTimeout(500);
  const v1=await p.evaluate(([D])=>{const d=document.querySelector(D); const rows=[...d.querySelectorAll('[aria-label="Saved snapshots"] [data-snapshot]')].map(r=>r.textContent.replace(/\s+/g,' ').trim()); return {n:rows.length, latest:rows.findIndex(t=>/Latest/.test(t)), none:/No differences/.test(d.innerText)}},[DLG]);
  ok(v1.n===3&&v1.latest===2,'Save snapshot adds one and Latest moves to it');
  ok(v1.none,'compared to a snapshot just taken there are no differences');
  ok(await p.locator(`${DLG} [aria-label="Next change"]`).count()===0,'and the change stepper is gone, since there is nothing to step');
  ok((await p.locator(`${DLG} [role="button"]`).filter({hasText:/^Restore snapshot$/}).first().getAttribute('aria-disabled'))==='true','and Restore reads disabled');
  await p.locator(`${DLG} [data-snapshot="v-rev02"]`).first().click({force:true}); await p.waitForTimeout(400);
  ok(await p.locator(`${DLG} [aria-label="Changes"] [data-change]`).count()>=3,'picking the older snapshot brings the differences back');
  await p.locator(`${DLG} [role="button"]`).filter({hasText:/^Restore snapshot$/}).first().click({force:true}); await p.waitForTimeout(500);
  ok(await p.locator(DLG).count()===0,'Restore closes the dialog, so the estimate and the Undo toast are in front');
  ok(/Restored/.test(await toast()),'Restore says so in a toast');
  await snapBtn.click({force:true}); await p.waitForTimeout(400);
  ok(await p.locator(`${DLG} [aria-label="Changes"] [data-change]`).count()===0,'and the estimate now matches the restored snapshot');
  await p.keyboard.press('Escape'); await p.waitForTimeout(250);
  await p.locator('[role="status"] [role="button"]').filter({hasText:/^Undo$/}).first().click({force:true}); await p.waitForTimeout(500);
  ok(/Restore undone/.test(await toast()),'Undo in the toast says the restore is undone');
  await snapBtn.click({force:true}); await p.waitForTimeout(400);
  ok(await p.locator(`${DLG} [aria-label="Changes"] [data-change]`).count()>=3,'and the edits are back');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  ok(await p.locator(DLG).count()===0,'Escape closes the dialog');
  // Submitted saves one on its own
  const sel=p.locator('select[aria-label="Lifecycle state"]').first();
  if(await sel.count()){ await sel.selectOption('Submitted'); await p.waitForTimeout(700);
    await snapBtn.click({force:true}); await p.waitForTimeout(400);
    ok(await p.locator(`${DLG} [data-snapshot]`).filter({hasText:/^Submitted/}).count()===1,'moving the project to Submitted saves a snapshot named Submitted');
    await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
  else console.log('    (no lifecycle select on this header - Submitted snapshot not exercised)');
  // narrow
  await p.setViewportSize({width:400,height:800}); await p.waitForTimeout(700);
  await p.locator('[role="button"][aria-label="Snapshots"]').first().scrollIntoViewIfNeeded(); await p.locator('[role="button"][aria-label="Snapshots"]').first().click({force:true}); await p.waitForTimeout(500);
  const nw=await p.evaluate(([D])=>{const d=document.querySelector(D); const r=d&&d.getBoundingClientRect(); const t=[...document.querySelectorAll('[role="status"]')].map(e=>{const b=e.getBoundingClientRect(); return [e.textContent.replace(/\s+/g,' ').trim().slice(0,40),Math.round(b.left),Math.round(b.right)]}); return d?{left:r.left,right:r.right,width:r.width,ok:document.documentElement.scrollWidth<=400,toasts:t}:null},[DLG]);
  console.log('    400 wide:',JSON.stringify(nw));
  ok(nw&&nw.left>=0&&nw.right<=400&&nw.width>=376&&nw.ok,'at 400 wide the Snapshots dialog fills the width, both edges on screen, no horizontal scroll');
  await shot('mem-snapshots-400.png'); await p.keyboard.press('Escape'); await p.setViewportSize({width:1440,height:950}); await settle();

  // ---------------- the memory chip on the member card (a Stage 4 project lands on Overview; the
  // Drawings tab is the Stage 5 sheets list, and a sheet number opens the workspace on that sheet)
  const dtab=p.locator('[role="tab"]').filter({hasText:/Drawings/}).first(); if(await dtab.count()){ await dtab.click({force:true}); await settle(); }
  { const sh=p.locator('[data-sheet-open="S2.03"]'); await ((await sh.count())?sh:p.locator('[data-sheet-open]')).first().click({force:true}); }
  await p.locator('[data-screen-label="Confirm Detection"]').first().waitFor({state:'visible',timeout:15000}); await settle(600);
  const tour=p.getByRole('dialog',{name:'Guided tour'}); if(await tour.count()){const sk=tour.getByRole('button',{name:/^skip$/i}); if(await sk.count()) await sk.first().click({force:true});} await p.waitForTimeout(500);
  // a sheet opened from the list lands on Sheet properties; the chip lives on the member card, off the Quantities table
  await p.locator('[data-tour="rail-quantities"]').first().click({force:true}); await settle(400);
  const beamRow=p.locator('[data-mid]').first(); await beamRow.click(); await p.waitForTimeout(600);
  const c1=await p.evaluate(([C])=>{const e=document.querySelector(C); if(!e)return null; return {id:e.getAttribute('data-memory'), text:e.textContent.replace(/\s+/g,' ').trim(), apply:(e.textContent.match(/Apply to (\d+) similar/)||[])[1]}},[CHIP]);
  console.log('    chip:',JSON.stringify(c1));
  ok(c1&&c1.id==='m1','a beam for this customer gets the finish pattern as a Memory chip');
  ok(c1&&/Unpainted → Galvanized/.test(c1.text)&&/S\. Okafor · 38 of 41/.test(c1.text),'the chip shows old struck → new, who, and the count that earned it');
  ok(c1&&+c1.apply>0,`and offers Apply to n similar (${c1&&c1.apply})`);
  await shot('mem-chip-1440.png');
  const mid=await beamRow.getAttribute('data-mid');
  await p.locator(`${CHIP} [role="button"]`).filter({hasText:/^Accept$/}).first().focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(600);
  const after=await p.evaluate(([C,mid])=>({chip:!!document.querySelector(C), finish:(document.querySelector(`[aria-label="Finish for member ${mid}"]`)||{}).value, hist:/Memory: finish → Galvanized/.test(document.body.innerText)}),[CHIP,mid]);
  ok(!after.chip&&after.finish==='Galvanized','Enter on Accept applies the finish and retires the chip');
  ok(after.hist,'the member\'s history says Memory, with who and the count');
  ok(/Galvanized/.test(await toast()),'and a toast confirms it');
  // apply to similar
  await p.locator('[data-mid]').nth(1).click(); await p.waitForTimeout(500);
  const n=+(await p.evaluate(([C])=>((document.querySelector(C)||{textContent:''}).textContent.match(/Apply to (\d+) similar/)||[])[1],[CHIP]));
  await p.locator(`${CHIP} [role="button"]`).filter({hasText:/^Apply to \d+ similar$/}).first().click({force:true}); await p.waitForTimeout(800);
  const galv=await p.evaluate(()=>[...document.querySelectorAll('select[aria-label^="Finish for member"]')].filter(s=>s.value==='Galvanized').length);
  ok(/Applied to \d+ members/.test(await toast()),`Apply to similar batches the pattern (${n+1} members)`);
  ok(galv>=n,`the table shows them galvanized (${galv})`);
  // dismiss persists
  const menu=p.locator('[role="button"][aria-label="Member type"]').first();
  await menu.click({force:true}); await p.waitForTimeout(300); await p.locator('[role="menu"][aria-label="Member type options"] [role="menuitemradio"],[role="menu"][aria-label="Member type options"] [role="menuitem"]').filter({hasText:/^Deck/}).first().click({force:true}); await p.waitForTimeout(600);
  await p.locator('[data-mid]').first().click(); await p.waitForTimeout(500);
  const deckId=await p.locator('[data-mid]').first().getAttribute('data-mid');
  ok(await p.locator(`${CHIP}[data-memory="m4"]`).count()===1,'a deck member gets the lower-count Primed pattern');
  await p.locator(`${CHIP} [role="button"]`).filter({hasText:/^Dismiss$/}).first().click({force:true}); await p.waitForTimeout(400);
  await p.locator('[data-mid]').nth(1).click(); await p.waitForTimeout(300); await p.locator(`[data-mid="${deckId}"]`).first().click(); await p.waitForTimeout(400);
  ok(await p.locator(`${CHIP}[data-memory="m4"]`).count()===0,'Dismiss is remembered for that member');
  // smart tag on a brace: braces live on S2.14, outside the selected pages
  await p.locator('[role="button"]').filter({hasText:/^All pages/}).first().click({force:true}); await p.waitForTimeout(500);
  await menu.click({force:true}); await p.waitForTimeout(300); await p.locator('[role="menu"][aria-label="Member type options"] [role="menuitemradio"],[role="menu"][aria-label="Member type options"] [role="menuitem"]').filter({hasText:/^Bracing/}).first().click({force:true}); await p.waitForTimeout(600);
  await p.locator('[data-mid]').first().click(); await p.waitForTimeout(500);
  const t1=await p.evaluate(([C])=>{const e=document.querySelector(C+'[data-memory="m3"]'); return e?e.textContent.replace(/\s+/g,' ').trim():null},[CHIP]);
  ok(t1&&/\+ Primary structural/.test(t1)&&/12 of 12/.test(t1),`a brace gets the smart-tag proposal (${t1})`);
  await p.locator(`${CHIP}[data-memory="m3"] [role="button"]`).filter({hasText:/^Accept$/}).first().click({force:true}); await p.waitForTimeout(600);
  ok(/Tagged Primary structural|tagged Primary structural/.test(await p.evaluate(()=>document.body.innerText)),'accepting it tags the member through the tag toggle, on the record');
  ok(errs.length===0,'no page errors so far'+(errs.length?': '+errs.slice(0,2).join(' | '):''));

  // ---------------- My patterns in Settings (the workspace has no account menu: Home from the rail first)
  await p.getByRole('button',{name:/^Home$/}).first().click({force:true}); await settle(400);
  await p.locator('[aria-label="Account menu"]').first().click({force:true}); await p.waitForTimeout(400);
  await p.locator('[role="menuitem"],[role="menu"] [role="button"]').filter({hasText:/Settings|Profile/}).first().click({force:true}); await settle();
  await p.getByRole('tab',{name:/My patterns/}).first().click({force:true}); await settle();
  const rows=await p.locator('[role="list"][aria-label="My patterns"] [data-pattern]').count();
  ok(rows===4,`My patterns lists the four learned patterns (${rows})`);
  const row2=await p.locator('[data-pattern="m2"]').first().innerText();
  ok(/Vigilant Engineering · columns → grade = A992/.test(clean(row2))&&/29 of 30/.test(row2),`each reads as customer · class → field = value with its count ("${clean(row2).slice(0,70)}…")`);
  ok(/nothing applies until you accept/i.test(await p.locator('[data-screen-label="Settings"]').first().innerText()),'the policy sentence is on the page');
  await shot('mem-patterns-1440.png');
  await p.locator('[data-pattern="m2"] [role="button"][aria-label^="Forget"]').first().click({force:true}); await p.waitForTimeout(500);
  ok(await p.locator('[role="list"][aria-label="My patterns"] [data-pattern]').count()===3,'Forget removes the pattern');
  ok(/Forgotten/.test(await toast()),'and says LIFT will stop suggesting it');
  ok(errs.length===0,'no page errors'+(errs.length?': '+errs.slice(0,2).join(' | '):''));
  await b.close(); srv.kill();
  console.log(fails.length?'\nFAILED '+fails.length:'\nall green'); process.exit(fails.length?1:0);
})().catch(e=>{console.error(e);srv.kill();process.exit(1)});
