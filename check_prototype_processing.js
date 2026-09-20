/* The Processing Centre (brief §4 supporting pattern, PRD R11.1, §36): the
   file card's progress bar is a stage table with status and counts; the Jobs
   drawer is the Centre - the run as a record with duration and compute, the
   stage table, and an event log filterable by level; one page fails on the
   low-resolution sheet so the failure path exists with its two ways out.
   Pass a directory as the first argument to also write screenshots there. */
const {spawn}=require('child_process');
const ROOT=__dirname,PORT=8969,OUT=process.argv.slice(2).find(a=>!a.startsWith('--')),DARK=process.argv.includes('--dark');   // --dark: same run, app switched to dark at login
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'/Users/rbabiarz/.npm/_npx/361ceb562f3b3235/node_modules/playwright-core');
const srv=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1'],{cwd:ROOT,stdio:'ignore'});
const fails=[]; const ok=(c,m)=>{if(!c)fails.push(m);console.log((c?'  ✓ ':'  ✗ ')+m)};
const KNOWN=/\{\{ |Expected (number|length)/; const clean=t=>(t||'').replace(/\s+/g,' ').trim();
const CENTRE='[role="dialog"][aria-label="Processing Centre"]';
(async()=>{
  await new Promise(r=>setTimeout(r,1700));
  const b=await chromium.launch({headless:true});
  const ctx=await b.newContext({viewport:{width:1440,height:950}}); const p=await ctx.newPage();
  const errs=[]; p.on('pageerror',e=>{if(!KNOWN.test(e.message))errs.push(e.message)}); p.on('console',m=>{if(m.type()==='error'&&!KNOWN.test(m.text()))errs.push(m.text())});
  const shot=async f=>{if(!OUT)return; await p.mouse.move(1439,949); await p.screenshot({path:`${OUT}/${DARK?f.replace(/\.png$/,'-dark.png'):f}`});};
  const settle=async(ms=250)=>{const deadline=Date.now()+9000; let quiet=0;
    while(Date.now()<deadline){const busy=await p.evaluate(()=>{if(document.querySelector('.lift-skel'))return true; const pr=document.querySelector('.lift-progress'); return !!(pr&&pr.offsetParent!==null&&getComputedStyle(pr).opacity!=='0')}).catch(()=>false);
      if(!busy){if(++quiet>=3)break}else quiet=0; await p.waitForTimeout(120)} await p.waitForTimeout(ms)};
  await p.goto(`http://127.0.0.1:${PORT}/LIFT_Sample_v4.dc.html`,{waitUntil:'domcontentloaded'});
  await p.locator('[data-screen-label="Sign in"]').first().waitFor({state:'visible',timeout:20000});
  await p.locator('input[type="password"]').first().fill('sampledeck');
  await p.getByRole('button',{name:/log in/i}).first().click();
  await p.locator('[data-screen-label="Projects home"]').first().waitFor({state:'visible',timeout:15000});
  await p.waitForTimeout(1200);
  const gs=p.locator('[aria-label="Close getting started"]'); if(await gs.count()&&await gs.first().isVisible())await gs.first().click({force:true});
  await p.waitForTimeout(300);
  if(DARK){ await p.locator('[aria-label="Switch to dark mode"]').first().click({force:true}); await settle();
    ok((await p.evaluate(()=>document.documentElement.getAttribute('data-theme')))==='dark','the app is in dark before the run starts'); }
  // a project, its drawings, an upload
  await p.locator('[data-project-open]').first().click({force:true}); await p.waitForTimeout(900);
  const tab=p.locator('[role="tab"]').filter({hasText:/Drawings/}).first(); if(await tab.count()) { await tab.click({force:true}); await p.waitForTimeout(500); }
  await p.getByRole('button',{name:/upload pdf/i}).first().click({force:true}); await p.waitForTimeout(500);
  const drop=p.locator('[role="dialog"] [role="button"]').filter({hasText:/PDF|drop|choose|browse/i}).first();
  if(await drop.count()) await drop.click({force:true}); else await p.locator('[role="dialog"] div').filter({hasText:/PDF, up to 500 pages/}).first().click({force:true});
  await p.waitForTimeout(300);
  await p.getByRole('button',{name:/upload & analyze/i}).first().click({force:true}); await p.waitForTimeout(1600);

  // ---- the card: a stage table, not a bar
  const card=await p.evaluate(()=>{const t=document.querySelector('[role="table"][aria-label="Processing stages"]'); if(!t)return null;
    const rows=[...t.querySelectorAll('[role="row"]')].map(r=>[...r.querySelectorAll('[role="cell"]')].filter(c=>!c.getAttribute('aria-hidden')).map(c=>c.textContent.trim()));
    const bar=t.closest('[data-file], article, li, div')?.querySelector('div[style*="width:"][style*="%"]');
    return {rows, bars:document.querySelectorAll('[role="progressbar"]').length, link:!!document.querySelector('[role="button"]:is(span,div)') && !![...document.querySelectorAll('[role="button"]')].find(e=>/Open Processing Centre/.test(e.textContent))}});
  console.log('    card rows:',JSON.stringify(card&&card.rows));
  ok(card&&card.rows.length===5,'the card shows five stages');
  ok(card&&card.rows.every(r=>/^(Done|Running|Queued|Failed)/.test(r[1])),'every stage carries a status word, not a colour alone');
  ok(card&&card.rows.some(r=>/^\d+ \/ 12$/.test(r[2])),'the running stage counts pages (n / 12)');
  ok(card&&card.link,'the card links to the Processing Centre');
  await shot('pc-card-1440.png');

  // ---- while it is still running: narrow, and reduced motion
  await p.setViewportSize({width:400,height:800}); await p.waitForTimeout(700);
  await shot('pc-card-400.png');
  const l400=p.locator('[role="button"]').filter({hasText:/^Open Processing Centre$/}).first();
  const link400=(await l400.count())?((await l400.boundingBox())?'clicked':'hidden'):'missing';
  if(link400==='clicked'){ await l400.scrollIntoViewIfNeeded(); await l400.click({force:true}); }
  await p.waitForTimeout(600);
  ok(link400==='clicked',`at 400 wide the card still offers the link (${link400})`);
  const nw=await p.evaluate(([C])=>{const d=document.querySelector(C); return d?{w:d.getBoundingClientRect().width, right:d.getBoundingClientRect().right, ok:document.documentElement.scrollWidth<=400}:null},[CENTRE]);
  ok(nw&&nw.right<=400&&nw.ok,`at 400 wide the Centre fits (${nw&&Math.round(nw.w)}px, no horizontal scroll)`);
  await shot('pc-centre-400.png');
  await p.emulateMedia({reducedMotion:'reduce'}); await p.waitForTimeout(200);
  const anim=await p.evaluate(()=>{const sp=[...document.querySelectorAll('span[style*="lift-spin"]')][0]; return sp?getComputedStyle(sp).animationName:'(no spinner on screen)'});
  ok(anim==='none',`prefers-reduced-motion stops the spinner (${anim})`);
  await p.emulateMedia({reducedMotion:'no-preference'});
  await p.keyboard.press('Escape'); await p.setViewportSize({width:1440,height:950}); await p.waitForTimeout(500);

  // ---- the Centre
  await p.locator('[role="button"]').filter({hasText:/^Open Processing Centre$/}).first().click({force:true}); await p.waitForTimeout(600);
  ok(await p.locator(CENTRE).count()===1,'Open Processing Centre opens the Centre');
  const rec=await p.evaluate(([C])=>{const d=document.querySelector(C); const t=d.innerText;
    return {run:/Run\s+run-\d+-\d{5}/.test(t), started:/Started\s+\d{1,2}:\d{2}/.test(t), duration:/Duration\s+\d+:\d{2}/.test(t), compute:/Compute\s+2 workers · \d\.\d\d vCPU-h · detector v2\.4/.test(t), status:/Running/.test(t),
      tabs:[...d.querySelectorAll('[role="tablist"][aria-label="Event level"] [role="tab"]')].map(e=>e.textContent.trim()), events:d.querySelectorAll('[role="log"] > div:not(:last-child)').length,
      stages:d.querySelectorAll('[role="table"][aria-label="Stages"] [role="row"]').length}},[CENTRE]);
  console.log('    record:',JSON.stringify(rec));
  ok(rec.run&&rec.started&&rec.duration&&rec.compute,'the run is a record: id, started, duration, compute');
  ok(rec.stages===5,'the Centre repeats the five-stage table');
  ok(rec.tabs.join()==='All,Info,Warning,Error',`the event log filters by level (${rec.tabs.join(' · ')})`);
  ok(rec.events>=2,`events have accrued (${rec.events})`);
  await shot('pc-centre-1440.png');

  // ---- level filter, by mouse and by keyboard
  const nAll=rec.events;
  await p.locator(`${CENTRE} [role="tab"]`).filter({hasText:/^Warning$/}).first().click({force:true}); await p.waitForTimeout(400);
  const warnRows=await p.evaluate(([C])=>[...document.querySelectorAll(C+' [role="log"] > div')].map(e=>e.textContent).filter(t=>/Warning|No events/.test(t)).length,[CENTRE]);
  ok(warnRows>=1&&warnRows<nAll,`Warning narrows the log (${nAll} -> ${warnRows})`);
  await p.locator(`${CENTRE} [role="tab"]`).filter({hasText:/^All$/}).first().focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  ok((await p.locator(`${CENTRE} [role="tab"][aria-selected="true"]`).innerText()).trim()==='All','Enter on a focused level tab selects it (keyboard path)');

  // ---- the failure on page 9, with its two ways out
  await p.waitForFunction(C=>/couldn't be analysed/.test((document.querySelector(C)||{}).innerText||''),CENTRE,{timeout:12000});
  const fail=await p.evaluate(([C])=>{const d=document.querySelector(C); const t=d.innerText;
    return {row:/Page 9 couldn't be analysed · low resolution \(150 dpi\)/.test(t), retry:!![...d.querySelectorAll('[role="button"]')].find(e=>/^Retry page$/.test(e.textContent.trim())), cont:!![...d.querySelectorAll('[role="button"]')].find(e=>/Continue with completed pages/.test(e.textContent)), stage:[...d.querySelectorAll('[role="table"][aria-label="Stages"] [role="row"]')].map(r=>r.textContent.replace(/\s+/g,' ').trim()).find(r=>/Failed/.test(r))||''}},[CENTRE]);
  console.log('    failure:',JSON.stringify(fail));
  ok(fail.row,'the log names the failed page and why, never "Something went wrong"');
  ok(fail.retry&&fail.cont,'it offers Retry page and Continue with completed pages (§36)');
  ok(/^Analyzing Failed · 1 page/.test(fail.stage||''),`the stage that was running says Failed · 1 page (${fail.stage})`);
  await shot('pc-failure-1440.png');
  await p.locator(`${CENTRE} [role="button"]`).filter({hasText:/^Retry page$/}).first().click({force:true}); await p.waitForTimeout(500);
  ok(await p.locator(`${CENTRE} [role="button"]`).filter({hasText:/^Retry page$/}).count()===0,'Retry clears the failure');
  ok(/retried/.test(clean(await p.locator('[role="status"]').last().innerText().catch(()=>''))),'and says so in a toast');

  // ---- completion: the run stays as a record
  await p.waitForFunction(C=>/Completed/.test((document.querySelector(C)||{}).innerText||''),CENTRE,{timeout:15000});
  const done=await p.evaluate(([C])=>{const d=document.querySelector(C); const t=d.innerText; return {status:/Completed/.test(t)&&!/1 page not analysed/.test(t), count:(t.match(/(\d+) running · (\d+) completed/)||[]).slice(1), detect:/Detection complete/.test(t), stages:[...d.querySelectorAll('[role="table"][aria-label="Stages"] [role="row"]')].map(r=>r.textContent.replace(/\s+/g,' ').trim())}},[CENTRE]);
  console.log('    done:',JSON.stringify(done));
  ok(done.status,'the run completes as Completed, with the retried page counted');
  ok(done.count[0]==='0'&&done.count[1]==='1',`the Centre keeps the finished run as a record (${done.count.join(' running · ')} completed)`);
  ok(done.stages.every(r=>/Done/.test(r)),'all five stages read Done');
  ok(done.detect,'the log closes with Detection complete');
  ok(await p.locator('[role="status"]').filter({hasText:/couldn't be analysed/}).count()===0,'no failure notice on the card after the retry');
  await shot('pc-complete-1440.png');

  // ---- Esc closes; the door stays open once the run has finished
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  ok(await p.locator(CENTRE).count()===0,'Escape closes the Centre');
  const pill=p.getByRole('button',{name:/^Processing Centre$/}).first();   // accessible name is whitespace-normalised; textContent is not
  ok(await pill.count()===1,'with nothing running, the header pill reads Processing Centre - the record stays reachable');
  await pill.click({force:true}); await p.waitForTimeout(500);
  ok(/0 running · 1 completed/.test(await p.locator(CENTRE).innerText().catch(()=>'')),'and opens the Centre on the completed record');
  await p.keyboard.press('Escape'); await settle();
  // Observation, not an assertion: the theme *toggle* on this screen raises the
  // route skeleton and it outlasts a 9s settle (pre-existing, outside this change).
  if(!DARK){ await p.locator('[aria-label="Switch to dark mode"]').first().click({force:true}); await settle();
  console.log('    observation: theme toggle on the project screen ->',JSON.stringify(await p.evaluate(()=>({theme:document.documentElement.getAttribute('data-theme')||'light',skeleton:!!document.querySelector('.lift-skel'),progress:!!document.querySelector('.lift-progress')}))));
  await p.locator('[aria-label^="Switch to"]').first().click({force:true}).catch(()=>null); await p.waitForTimeout(300);
  }
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  const src=await p.evaluate(()=>fetch(location.href).then(r=>r.text()).then(t=>/Nothing is processing\.<br>Runs appear here/.test(t)&&/pcEmpty: jobs\.length === 0/.test(t)));
  ok(src,'the empty state is in the template with its binding (reachable only before any run has started - the UI cannot show it once one has)');

  ok(errs.length===0,'no page errors'+(errs.length?': '+errs.slice(0,2).join(' | '):''));
  await b.close(); srv.kill();
  console.log(fails.length?'\nFAILED '+fails.length:'\nall green'); process.exit(fails.length?1:0);
})().catch(e=>{console.error(e);srv.kill();process.exit(1)});
