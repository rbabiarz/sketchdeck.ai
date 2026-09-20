/* The audit's remaining findings, closed: ⌘J opens the Assistant without a
   page error; the tonnage strip and the export summary follow the view scope
   and say so; a modal dialog traps focus and returns it; the guardrails are
   enforced on an auto run and shown on held proposals; the export Contents are
   read by the preview, the summary card and the toasts; PRD §37 Unable to
   identify and Misaligned sit in the queue with their own ways out; a PDF can
   be dropped on the upload dialog; ⌘Z undoes the last edit; a finished run
   says where it was emailed and the Processing Centre logs it. --dark runs
   the same flow in dark; a directory argument writes screenshots. */
const {spawn}=require('child_process');
const ROOT=__dirname,PORT=8965,OUT=process.argv.slice(2).find(a=>!a.startsWith('--')),DARK=process.argv.includes('--dark');
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'/Users/rbabiarz/.npm/_npx/361ceb562f3b3235/node_modules/playwright-core');
const srv=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1'],{cwd:ROOT,stdio:'ignore'});
const fails=[]; const ok=(c,m)=>{if(!c)fails.push(m);console.log((c?'  ✓ ':'  ✗ ')+m)};
const KNOWN=/\{\{ |Expected (number|length)/; const clean=t=>(t||'').replace(/\s+/g,' ').trim();
(async()=>{
  await new Promise(r=>setTimeout(r,1700));
  const b=await chromium.launch({headless:true}); const ctx=await b.newContext({viewport:{width:1440,height:950}}); const p=await ctx.newPage();
  const errs=[]; p.on('pageerror',e=>{if(!KNOWN.test(e.message))errs.push(e.message)}); p.on('console',m=>{if(m.type()==='error'&&!KNOWN.test(m.text()))errs.push(m.text())});
  const shot=async f=>{if(!OUT)return; await p.mouse.move(1439,949); await p.screenshot({path:`${OUT}/${DARK?f.replace(/\.png$/,'-dark.png'):f}`});};
  const settle=async(ms=250)=>{const deadline=Date.now()+9000; let quiet=0; while(Date.now()<deadline){const busy=await p.evaluate(()=>{if(document.querySelector('.lift-skel'))return true; const pr=document.querySelector('.lift-progress'); return !!(pr&&pr.offsetParent!==null&&getComputedStyle(pr).opacity!=='0')}).catch(()=>false); if(!busy){if(++quiet>=3)break}else quiet=0; await p.waitForTimeout(120)} await p.waitForTimeout(ms)};
  const toast=async()=>clean(await p.locator('[role="status"]').last().innerText().catch(()=>''));
  const active=async()=>p.evaluate(()=>{const a=document.activeElement; return a?{label:a.getAttribute('aria-label'),text:(a.textContent||'').trim().slice(0,30),inSnap:!!a.closest('[role="dialog"][aria-label="Snapshots"]')}:null});
  await p.goto(`http://127.0.0.1:${PORT}/LIFT_Sample_v4.dc.html`,{waitUntil:'domcontentloaded'});
  await p.locator('[data-screen-label="Sign in"]').first().waitFor({state:'visible',timeout:20000});
  await p.locator('input[type="password"]').first().fill('sampledeck'); await p.getByRole('button',{name:/log in/i}).first().click();
  await p.locator('[data-screen-label="Projects home"]').first().waitFor({state:'visible',timeout:15000}); await p.waitForTimeout(1200);
  const gs=p.locator('[aria-label="Close getting started"]'); if(await gs.count()&&await gs.first().isVisible())await gs.first().click({force:true}); await p.waitForTimeout(300);
  if(DARK){ await p.locator('[aria-label="Switch to dark mode"]').first().click({force:true}); await settle(); ok((await p.evaluate(()=>document.documentElement.getAttribute('data-theme')))==='dark','the app is in dark before the run starts'); }
  await p.locator('[data-project-open="0"]').first().click({force:true}); await settle();

  // ---------------- focus stays in a modal dialog and comes back
  const snapBtn=p.locator('[role="button"][aria-label="Snapshots"]').first(); await snapBtn.focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
  const DLG='[role="dialog"][aria-label="Snapshots"]';
  ok(await p.locator(DLG).count()===1,'Enter on the Snapshots button opens the dialog');
  ok((await active()).inSnap,'focus moves into the dialog when it opens');
  const nCtl=await p.evaluate(D=>document.querySelector(D).querySelectorAll('[role="button"],input,[role="link"]').length,DLG);
  for(let i=0;i<nCtl+2;i++){ await p.keyboard.press('Tab'); }
  ok((await active()).inSnap,`Tab past the last control wraps inside the dialog (${nCtl} controls)`);
  await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Shift+Tab');
  ok((await active()).inSnap,'Shift+Tab stays inside too');
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  ok(await p.locator(DLG).count()===0&&(await active()).label==='Snapshots','Escape closes it and focus returns to the Snapshots button');

  // ---------------- guardrails: Review Agent to Auto, the size guard off
  await p.locator('[aria-label="Account menu"]').first().click({force:true}); await p.waitForTimeout(400);
  await p.locator('[role="menuitem"],[role="menu"] [role="button"]').filter({hasText:/Settings|Profile/}).first().click({force:true}); await settle();
  await p.getByRole('tab',{name:/Agents/}).first().click({force:true}); await settle();
  // the Review Agent is the first autonomy row; its modes are role=radio cells
  await p.locator('[role="radio"]').filter({hasText:/^Auto$/}).first().click({force:true}); await p.waitForTimeout(300);
  ok((await p.locator('[role="radio"]').filter({hasText:/^Auto$/}).first().getAttribute('aria-checked'))==='true','the Review Agent is set to Auto');
  await p.locator('label').filter({hasText:/^Member size$/}).locator('input').first().click({force:true}); await p.waitForTimeout(300);
  ok(clean(await p.locator('[data-guard-stats]').innerText())==='This session: 0 applied on their own · 0 held for a person.','the guardrails card starts at zero for the session');
  await p.getByRole('button',{name:/back to projects/i}).first().click({force:true}); await settle();
  { let riv=p.locator('[data-project-open="0"]'); if(!(await riv.count())){ await p.locator('[data-nav="projects"]').first().click({force:true}); await settle(); riv=p.locator('[data-project-row]').filter({hasText:/Riverside/}).locator('[data-project-open]'); } await riv.first().click({force:true}); await settle(); }

  // ---------------- into the workspace
  await p.locator('[role="tab"]').filter({hasText:/Drawings/}).first().click({force:true}); await settle();
  await p.locator('[data-sheet-open="S2.03"]').first().click({force:true});
  await p.locator('[data-screen-label="Confirm Detection"]').first().waitFor({state:'visible',timeout:15000}); await settle(600);
  const tour=p.getByRole('dialog',{name:'Guided tour'}); if(await tour.count()){const sk=tour.getByRole('button',{name:/^skip$/i}); if(await sk.count()) await sk.first().click({force:true});} await p.waitForTimeout(400);
  await p.locator('[data-tour="rail-quantities"]').first().click({force:true}); await settle(300);

  // ⌘J
  const errsBefore=errs.length;
  await p.keyboard.press('Meta+j'); await p.waitForTimeout(700);
  ok(await p.locator('[data-screen-label="Assistant panel"]').count()===1&&errs.length===errsBefore,'⌘J opens the Assistant with no page error');
  await p.keyboard.press('Meta+j'); await p.waitForTimeout(400);
  ok(await p.locator('[data-screen-label="Assistant panel"]').count()===0,'⌘J again closes it');

  // tonnage follows the view
  const scopeCap=clean(await p.locator('[data-tonnage-scope]').first().innerText());
  const origAt=async()=>clean(await p.locator('[data-tour="tonnage"] > div').first().innerText());
  const o1=await origAt();
  ok(/^Selected pages · 4 · Structural, Misc, Deck$/.test(scopeCap),`the strip says what it counts (${scopeCap})`);
  const allBtn=p.locator('[role="button"]').filter({hasText:/^All pages/}).first(); await allBtn.click({force:true});
  for(let i=0;i<20&&(await allBtn.getAttribute('aria-pressed'))!=='true';i++){ await p.waitForTimeout(100); if(i===9) await allBtn.click({force:true}); } await p.waitForTimeout(300);
  const o2=await origAt(), cap2=clean(await p.locator('[data-tonnage-scope]').first().innerText());
  ok(/^All pages · 8/.test(cap2)&&o2!==o1,`All pages changes the strip and its caption (${o1} → ${o2} · ${cap2})`);
  await p.locator('[role="button"]').filter({hasText:/^Selected pages/}).first().click({force:true}); await p.waitForTimeout(400);
  ok((await origAt())===o1,'and Selected pages brings the first figure back');
  await shot('audit-strip-1440.png');

  // export contents are read
  await p.locator('[data-tour="rail-export"]').first().click({force:true}); await settle(300);
  const sumText=async()=>clean(await p.locator('details summary').filter({hasText:/Preview first rows/}).first().innerText());
  ok(await p.locator('[data-export-summary]').count()===1&&/Selected pages · 4/.test(clean(await p.locator('[data-export-summary]').innerText())),'the export summary carries the same scope as the strip');
  ok(/\d+ rows · all members · grouped BOM · \d+ groups · paired delta rows · tonnage summary/.test(await sumText()),`the preview names what is in it (${await sumText()})`);
  await p.locator('label').filter({hasText:/^Tonnage summary/}).locator('input').first().click({force:true}); await p.waitForTimeout(300);
  ok(await p.locator('[data-export-summary]').count()===0&&await p.locator('[data-export-nosummary]').count()===1,'unticking Tonnage summary removes the card and says so');
  await p.locator('label').filter({hasText:/^Delta \(paired rows\)/}).locator('input').first().click({force:true}); await p.waitForTimeout(300);
  ok(/single rows/.test(await sumText())&&!/paired/.test(await sumText()),'unticking Delta turns paired rows into single rows in the preview');
  await p.getByRole('button',{name:/^Export BOM$/}).first().click({force:true}); await p.waitForTimeout(300);
  ok(/BOM exported · .* · single rows/.test(await toast()),`the export toast says what went out (${await toast()})`);
  await p.getByRole('button',{name:/Export marked-up PDF/}).first().click({force:true}); await p.waitForTimeout(300);
  ok(/PDF exported · member IDs printed · colour-coded/.test(await toast()),'the PDF toast reads the two PDF options');

  // ⌘Z
  await p.locator('[data-tour="rail-quantities"]').first().click({force:true}); await settle(300);
  const fin=p.locator('select[aria-label="Finish for member 1001"]').first(); const was=await fin.inputValue();
  await fin.selectOption('Galvanized'); await p.waitForTimeout(300); await fin.evaluate(el=>el.blur()); await p.waitForTimeout(150);
  await p.keyboard.press('Meta+z'); await p.waitForTimeout(400);
  ok((await fin.inputValue())===was&&/Undid #1001/.test(await toast()),`⌘Z puts the finish back and says so (${await toast()})`);
  await p.keyboard.press('Meta+z'); await p.waitForTimeout(300);
  ok(/Nothing to undo/.test(await toast()),'a second ⌘Z with nothing left says so');

  // §37 in the queue
  { const tile=p.locator('[data-tour="rail-flags"]').first(); const bb=await tile.boundingBox();
    console.log('    review tile at:',JSON.stringify(bb),'hit:',await p.evaluate(([x,y])=>{const e=document.elementFromPoint(x,y); return e?(e.closest('[data-tour="rail-flags"]')?'inside the tile: ':'OUTSIDE the tile: ')+e.outerHTML.replace(/\s+/g,' ').slice(0,140):'none'},[bb.x+bb.width/2,bb.y+bb.height/2]));
    await tile.click({force:true}); await settle(300);
    ok(await p.locator('[data-tour="review-bar"]').count()===1,'the Review tile opens the queue with a pointer click'); }
  for(let i=0;i<40&&!(await p.locator('[data-tour="review-bar"]').count());i++) await p.waitForTimeout(150); await p.waitForTimeout(700);
  if(!(await p.locator('[data-tour="review-bar"]').count())) console.log('    queue diagnostics:',JSON.stringify(await p.evaluate(()=>({title:(document.querySelector('[aria-label^="Close "][role="button"]')||{}).getAttribute?.('aria-label'), stats:(document.querySelector('[data-review-stats]')||{}).textContent, scorecard:document.querySelectorAll('[data-screen-label="Review scorecard"]').length, rows:document.querySelectorAll('[data-mid][aria-label^="Review "]').length, flagsTile:(document.querySelector('[data-tour="rail-flags"]')||{}).getAttribute?.('aria-disabled'), body:document.body.innerText.replace(/\s+/g,' ').slice(0,300)}))));
  const heads=await p.locator('[data-tour="review-bar"]').first().evaluate(bar=>{ const list=bar.nextElementSibling; return [...list.querySelectorAll('.lift-bar > div > div:first-child')].map(x=>x.textContent.replace(/\s+/g,' ').trim()); });
  const idx=re=>heads.findIndex(h=>re.test(h)); const iC=idx(/Schedule conflict/), iU=idx(/Unable to identify/), iM=idx(/Misaligned/), iL=idx(/Low confidence/);
  ok(iC>=0&&iU>iC&&iM>iU&&iL>iM,`the queue groups Unable to identify and Misaligned after conflicts and before low confidence (${heads.map(h=>h.slice(0,24)).join(' | ')})`);
  const enter=p.locator('[data-review-action]').filter({hasText:/^Enter the size$/}); const align=p.locator('[data-review-action]').filter({hasText:/^Open Page alignment$/});
  ok(await enter.count()===2&&await align.count()===2,`each has its own way out on every row (${await enter.count()} / ${await align.count()})`);
  const unkRow=p.locator('[data-mid]').filter({has:enter.first()}).first();
  await unkRow.locator('[title^="Enter the size first"]').first().click({force:true}); await p.waitForTimeout(300);
  ok(/Enter the size first/.test(await toast()),'confirming an unidentified member is refused with the reason');
  await align.first().click({force:true}); await p.waitForTimeout(500);
  ok(await p.locator('[role="dialog"][aria-label="Page alignment"]').count()===1,'Open Page alignment opens the alignment dialog');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.locator('[title^="Accept as read"]').first().click({force:true}); await p.waitForTimeout(400);
  ok(await align.count()===1,'Accept as read clears one misaligned row');
  await shot('audit-queue-1440.png');

  // an auto run under the guardrails
  console.log('    assistant tiles in the DOM:',await p.locator('[aria-label="Assistant"][role="button"]').count(),'· visible:',await p.locator('[aria-label="Assistant"][role="button"]:visible').count());
  await p.keyboard.press('Meta+j'); await p.waitForTimeout(800);
  await p.locator('[data-screen-label="Assistant panel"] [role="tab"]').filter({hasText:/Agents/}).first().click({force:true}); await p.waitForTimeout(300);
  await p.locator('[data-screen-label="Assistant panel"] [role="button"]').filter({hasText:/^Run$/}).first().click({force:true}); await p.waitForTimeout(1900);
  ok(/Review Agent finished · 1 applied on its own · 2 held for you/.test(await toast()),`an auto run applies what clears the guardrails and holds the rest (${await toast()})`);
  ok(await p.locator('[data-guard]').count()>=2&&/below 98%/.test(await p.locator('[data-guard]').first().innerText()),`held proposals say which guardrail held them (${await p.locator('[data-guard]').count()} held across both agents)`);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  ok(errs.length===0,'no page errors so far'+(errs.length?': '+errs.slice(0,2).join(' | '):''));

  // ---------------- drop a PDF, and the finish says where it was emailed
  await p.getByRole('button',{name:/^Home$/}).first().click({force:true}); await settle(400);
  if(!(await p.locator('[role="button"][aria-label="Snapshots"]').count())){ let riv=p.locator('[data-project-open="0"]'); if(!(await riv.count())){ await p.locator('[data-nav="projects"]').first().click({force:true}); await settle(); riv=p.locator('[data-project-row]').filter({hasText:/Riverside/}).locator('[data-project-open]'); } await riv.first().click({force:true}); await settle(); }
  console.log('    home lands on:',JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll('[data-screen-label]')].filter(e=>e.offsetParent).map(e=>e.getAttribute('data-screen-label')).slice(0,6))));
  // the upload dialog from the palette, so the route does not depend on which home view the rail lands on
  await p.keyboard.press('Meta+k'); await p.waitForTimeout(300); await p.keyboard.type('Upload PDF'); await p.waitForTimeout(300); await p.keyboard.press('Enter'); await p.waitForTimeout(500);
  ok(await p.locator('[role="dialog"][aria-modal="true"]').filter({hasText:/Upload/}).count()===1,'⌘K · Upload PDF opens the upload dialog');
  const dz=p.locator('[data-dropzone]').first();
  await dz.evaluate(el=>el.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:new DataTransfer()}))); await p.waitForTimeout(200);
  ok(/Drop to upload/.test(clean(await dz.innerText())),'dragging a file over the dropzone invites the drop');
  await dz.evaluate(el=>{const dt=new DataTransfer(); dt.items.add(new File(['%PDF'],'S2_Framing_Rev04_ASI-07.pdf',{type:'application/pdf'})); el.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));}); await p.waitForTimeout(300);
  ok(/S2_Framing_Rev04_ASI-07\.pdf · 8 pages/.test(clean(await dz.innerText())),'dropping it picks it by name');
  const mail=p.locator('input[aria-label="Email me when analysis finishes"]').first();
  ok(await mail.isChecked(),'Email me when analysis finishes is on by default');
  await mail.click({force:true}); await p.waitForTimeout(150); ok(!(await mail.isChecked()),'and it toggles'); await mail.click({force:true}); await p.waitForTimeout(150);
  await p.getByRole('button',{name:/upload & analyze/i}).first().click({force:true}); await p.waitForTimeout(500);
  await p.locator('[role="status"]').filter({hasText:/is ready/}).first().waitFor({state:'visible',timeout:20000}).catch(()=>{});
  const done=await toast();
  ok(/is ready · emailed to robert\.bell@kingsteel\.com/.test(done),`the finish says where it was emailed (${done})`);
  await p.getByRole('button',{name:/Processing Centre|processing/i}).first().click({force:true}); await p.waitForTimeout(500);
  const log=clean(await p.locator('[role="log"][aria-label="Events"]').first().innerText().catch(()=>''));
  ok(/Email sent to robert\.bell@kingsteel\.com · Processing complete/.test(log),'and the Processing Centre logs the email as an event');
  await shot('audit-centre-1440.png'); await p.keyboard.press('Escape');
  ok(errs.length===0,'no page errors'+(errs.length?': '+errs.slice(0,2).join(' | '):''));
  await b.close(); srv.kill();
  if(fails.length){console.log('\n'+fails.length+' failed:\n - '+fails.join('\n - '));process.exit(1)} console.log('\nall green'); process.exit(0);
})().catch(e=>{console.error(e);srv.kill();process.exit(1)});
