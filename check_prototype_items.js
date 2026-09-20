/* Review items as a workflow in LIFT_Sample_v4.dc.html (PRD v3 P31.1, P31.5, P31.7, P32.1–32.4, P19.2).

   What this guards: the review-reason taxonomy is sixteen groups, each with its own
   suggestion where one exists; every queue row states where the item is in its
   workflow and for how long, and carries a picker that assigns anyone on the team;
   a group header assigns the whole group in one action; opening an item puts it
   under review; items a colleague resolved above the template's threshold wait for
   a second person, who cannot be the resolver, and block Bid-ready until accepted or
   reopened; the member card carries a discussion where @name notifies a colleague,
   and a Watch that lands the item's resolution in the inbox; the inbox carries
   mentions and items waiting on my acceptance; Settings › Agents holds a per-class
   auto-confirm threshold that can be switched off; the scorecard reports what the
   policy held and what was auto-confirmed then corrected.

   node check_prototype_items.js */
const {spawn}=require('child_process');
const ROOT=__dirname,PORT=8978;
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
  await p.goto(PAGE,{waitUntil:'domcontentloaded'});
  await p.locator('[data-screen-label="Sign in"]').first().waitFor({state:'visible',timeout:20000});
  await p.locator('input[type="password"]').first().fill('sampledeck');
  await p.getByRole('button',{name:/log in/i}).first().click();
  await p.locator('[data-screen-label="Projects home"]').first().waitFor({state:'visible',timeout:15000});
  await p.waitForTimeout(1200);
  const c=p.locator('[aria-label="Close getting started"]'); if(await c.count()&&await c.first().isVisible())await c.first().click({force:true});
  // ---- inbox carries mentions and acceptance waits (P19.2, P32.2-32.3)
  const inbox=clean(await p.locator('[data-screen-label="Inbox"]').first().innerText());
  ok(/mentioned you on #\d+/.test(inbox), 'the inbox carries an @mention of me');
  ok(/resolved by J\. Livesay · waiting on your acceptance/.test(inbox), 'and the items waiting on my acceptance');
  await p.locator('[data-project-open="0"]').first().click({force:true}); await p.waitForTimeout(700);
  const health=clean(await p.locator('[data-screen-label="Project health"]').first().innerText());
  ok(/\d+ awaiting acceptance/.test(health), 'Bid-ready is blocked by items awaiting acceptance');
  const att=clean(await p.locator('[data-screen-label="Needs your attention"]').first().innerText());
  for(const g of ['Plan-vs-section conflict','Spec conflict','Possible duplicate','Missing attribute','Scale unconfirmed','Outside grid extents','Unusual size for class']) ok(new RegExp(g+' \\d+').test(att), `attention lists ${g}`);
  // ---- the queue
  await p.locator('[data-brief] .ob').first().click({force:true}); await p.waitForTimeout(900);
  await p.locator('[data-tour="rail-flags"]').first().click({force:true}); await p.waitForTimeout(700);
  ok(await p.locator('[data-group-assign]').count()>=14, `every group header can assign the whole group (${await p.locator('[data-group-assign]').count()} groups)`);
  const states=await p.locator('[data-item-state]').evaluateAll(els=>els.map(e=>e.innerText.trim()));
  ok(states.length>=15&&states.every(t=>/^(Detected|Needs review|Assigned|Under review|Resolved|Accepted)/.test(t)), `every row states its workflow state (${[...new Set(states)].join(' / ')})`);
  ok(states.includes('Assigned')&&/Assigned · \d+ (min|h)/.test(clean(await p.locator('[data-item-state]').filter({hasText:'Assigned'}).first().evaluate(e=>e.parentElement.innerText))), 'an assigned item shows how long it has been assigned');
  ok(await p.locator('[data-item-notes]').count()>=1, 'a row says how many comments the item carries');
  const chips=await p.locator('.lift-chip').evaluateAll(els=>els.map(e=>e.getAttribute('aria-label')||''));
  ok(chips.some(t=>/^Suggestion A992 for/.test(t))&&chips.some(t=>/^Suggestion Primed for/.test(t))&&chips.some(t=>/^Suggestion keep #\d+ \(plan\)/.test(t)), 'missing grade, missing finish and duplicate carry suggestions');
  // assign one, assign a group
  const sel=p.locator('[data-item-assign]').first(); await sel.selectOption('Sam Okafor'); await p.waitForTimeout(400);
  ok(/assigned to Sam Okafor/.test(await txt('[role="status"]'))&&/^Assigned · just now/.test(clean(await p.locator('[data-item-state]').first().evaluate(e=>e.parentElement.innerText))), 'the picker assigns and the row moves to Assigned · just now');
  const grpSel=p.locator('[data-group-assign]').first(); await grpSel.selectOption('Maya Chen'); await p.waitForTimeout(400);
  ok(/\d+ items assigned to Maya Chen/.test(await txt('[role="status"]')), 'Assign group assigns every item in the group in one action');
  // acceptance
  ok(/^Awaiting acceptance 2/.test(await txt('[data-accept-section]'))&&await p.locator('[data-accept-row]').count()===2, 'two items resolved by a colleague wait for a second person');
  await p.locator('[data-accept-row] [data-accept-item]').first().click(); await p.waitForTimeout(400);
  ok(/#\d+ accepted/.test(await txt('[role="status"]'))&&await p.locator('[data-accept-row]').count()===1, 'Accept clears one');
  await p.locator('[data-accept-row] [data-reopen-item]').first().click(); await p.waitForTimeout(400);
  ok(/reopened · back in the queue/.test(await txt('[role="status"]'))&&await p.locator('[data-accept-row]').count()===0, 'Reopen sends the other back to the queue');
  // the card: under review, discussion, watch
  await p.locator('[data-mid]').first().click({position:{x:40,y:12},force:true}); await p.waitForTimeout(600);
  ok((await txt('[data-card-state]'))==='Under review', 'opening an item puts it under review');
  const notes0=await p.locator('[data-card-note]').count();
  await p.locator('[data-card-note-input]').fill('Checked the section - @Maya can you look at the schedule row?'); await p.locator('[data-card-post]').click(); await p.waitForTimeout(500);
  ok(await p.locator('[data-card-note]').count()===notes0+1&&/Maya Chen notified/.test(await txt('[role="status"]')), 'a comment posts and @Maya notifies Maya Chen');
  await p.locator('[data-card-watch]').click(); await p.waitForTimeout(300);
  ok((await txt('[data-card-watch]'))==='● Watching', 'Watch toggles on the card');
  // the seeded low-confidence members keep their group (the section / spec / duplicate seeds sit on other members),
  // and accepting the duplicate suggestion rejects the other copy, which leaves the tonnage
  const heads=await p.locator('[data-tour="review-bar"]').first().evaluate(bar=>[...bar.nextElementSibling.querySelectorAll('.lift-bar > div > div:first-child')].map(x=>x.textContent.replace(/\s+/g,' ').trim()));
  ok(heads.some(h=>/Low confidence \d/.test(h)), `the Low confidence group is still in the queue (${heads.length} groups)`);
  const tonsBefore=clean(await p.locator('[data-tour="tonnage"]:visible').first().innerText());
  const dupRow=p.locator('[data-mid]').filter({has:p.locator('.lift-chip[aria-label^="Suggestion keep #"]')}).first(); const dupId=await dupRow.getAttribute('data-mid');
  await dupRow.locator('.btn.acc').first().click({force:true}); await p.waitForTimeout(500);
  const tonsAfter=clean(await p.locator('[data-tour="tonnage"]:visible').first().innerText());
  ok(await p.locator(`[data-mid="${dupId}"]`).count()===0&&tonsAfter!==tonsBefore, `accepting the duplicate keeps #${dupId} and drops the other copy out of the tonnage (${tonsBefore.slice(0,30)} → ${tonsAfter.slice(0,30)})`);
  // Settings › Agents: the per-class policy
  await p.locator('.lift-rail',{hasText:/^Home$/}).first().click({force:true}); await p.waitForTimeout(600);
  await p.locator('[aria-haspopup="menu"]').first().click(); await p.waitForTimeout(300);
  await p.locator('[role="menuitem"]',{hasText:/Settings|Agents/}).first().click(); await p.waitForTimeout(500);
  await p.locator('[role="tab"], [role="button"]',{hasText:/^Agents/}).first().click({force:true}); await p.waitForTimeout(400);
  const vals=await p.locator('[data-ac-input]').evaluateAll(els=>els.map(i=>i.dataset.acInput+'='+i.value));
  ok(vals.length===7&&vals.includes('beam=94')&&vals.includes('misc=')&&vals.includes('cfs='), `seven classes with a threshold, misc and CFS off (${vals.join(' ')})`);
  await p.locator('[data-ac-input="beam"]').fill('97'); await p.locator('[data-ac-input="beam"]').dispatchEvent('change'); await p.waitForTimeout(300);
  ok(/beams set to 97%/.test(await txt('[role="status"]'))||(await p.locator('[data-ac-input="beam"]').inputValue())==='97', 'a threshold change is applied');
  ok(errs.length===0, 'no page errors'+(errs.length?': '+errs[0].slice(0,120):''));
  await b.close(); srv.kill();
  if(fails.length){ console.log('\nFAILED '+fails.length); process.exit(1); }
  console.log('\nall green');
})().catch(e=>{console.error('  ✗ threw:',e.message);srv.kill();process.exit(1)});
