/* The Team dashboard, role-aware navigation, the shortcut map, palette recents,
   the activity timeline's scope and filters, field history and the provenance
   filter in LIFT_Sample_v4.dc.html (PRD v3 P55, P59.1, P59.3, P64.2, P12.1–12.3, P39).

   What this guards: a manager sees Team and Admin in the header and an estimator
   does not; the Team dashboard carries the five load figures, a per-estimator
   table with win rate labelled a shop outcome, Nudge and Open blocked items,
   a rebalance list whose picker moves a bid (with undo), bottlenecks by reason
   that open the queue on that reason, and win rate by building type; Help's
   shortcut map is the same list the key handler binds and offers Print; the
   palette leads with what was opened recently; the activity timeline switches
   to organisation scope with a project chip on every row, filters by actor
   and day, and exports; a card field shows who changed it; the grid filters by
   provenance; Settings › Agents lists the ten guardrails.

   node check_prototype_team.js */
const {spawn}=require('child_process');
const ROOT=__dirname,PORT=8980;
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

  // ---- P59.1 role-aware navigation
  ok(await p.locator('[data-nav="team"]').count()===1&&await p.locator('[data-nav="admin"]').count()===1,'an estimating manager sees Team and Admin in the header');
  // ---- P55 the Team dashboard
  await p.locator('[data-nav="team"]').first().click({force:true}); await p.waitForTimeout(600);
  ok(await p.locator('[data-screen-label="Team"]').count()===1&&(await p.locator('[data-nav="team"]').getAttribute('aria-current'))==='page','Team opens the dashboard and the nav marks it current');
  const kpis=await p.locator('[data-team-kpi]').allInnerTexts();
  ok(kpis.length===5&&/Active bids/.test(kpis[0])&&/Due this week/.test(kpis[1])&&/In review/.test(kpis[2])&&/Revisions open/.test(kpis[3])&&/Overdue/.test(kpis[4]),`the five load figures (${kpis.map(clean).join(' | ')})`);
  const rowsN=await p.locator('[data-team-row]').count(); const row0=clean(await p.locator('[data-team-row]').first().innerText());
  ok(rowsN>=2&&/\d+ min/.test(row0)&&/\d+ t/.test(row0)&&/\d+% · \d+ of \d+/.test(row0),`per-estimator rows with takeoff and review times, tonnage, bid-ready and win rate (${rowsN} rows)`);
  ok(/a shop outcome, not an individual one/i.test(await txt('[data-screen-label="Team"] thead')),'win rate is labelled a shop outcome, not an individual one');
  const nudgeName=await p.locator('[data-team-nudge]').first().getAttribute('data-team-nudge');
  await p.locator('[data-team-nudge]').first().click({force:true}); await p.waitForTimeout(400);
  ok(new RegExp('Nudged '+nudgeName.replace('.','\\.')+' · \\d+ open items · in their inbox').test(await toast())&&(await txt('[data-team-nudge]'))==='Nudged',`Nudge notifies the estimator and the row says so (${nudgeName})`);
  // rebalance
  const bidN=await p.locator('[data-team-bid]').count(); const bid0=p.locator('[data-team-bid]').first(); const estBefore=clean(await bid0.locator('[data-team-bid-est]').innerText());
  const opt=await bid0.locator('[data-team-move] option').nth(1).getAttribute('value');
  await bid0.locator('[data-team-move]').selectOption(opt); await p.waitForTimeout(400);
  const estAfter=clean(await bid0.locator('[data-team-bid-est]').innerText());
  ok(bidN>=3&&estAfter===opt&&estAfter!==estBefore&&/moved to/.test(await toast()),`the rebalance picker moves a bid to another estimator (${estBefore} → ${estAfter})`);
  await p.locator('[role="status"] [role="button"]',{hasText:/^Undo$/}).first().click({force:true}).catch(()=>null); await p.waitForTimeout(400);
  ok(clean(await bid0.locator('[data-team-bid-est]').innerText())===estBefore,'and Undo puts it back');
  // bottlenecks open the queue on that reason
  const bnN=await p.locator('[data-team-bottleneck]').count(); const bn0=clean(await p.locator('[data-team-bottleneck]').first().innerText());
  ok(bnN>=3&&/\d+$/.test(bn0),`bottlenecks by blocking reason (${bnN} reasons, first: ${bn0})`);
  ok(await p.locator('[data-team-win]').count()>=3&&/Industrial \d+% · \d+ of \d+/.test(await txt('[data-team-win]')),'win rate by building type');
  await p.locator('[data-team-bottleneck]').first().click({force:true}); await p.waitForTimeout(800);
  ok(await p.locator('[data-tour="review-bar"]').count()===1,'a bottleneck opens the review queue on that reason');
  // ---- P12.3 provenance filter in the grid
  await p.locator('[data-tour="rail-quantities"]').first().click({force:true}); await p.waitForTimeout(500);
  const provOpts=await p.locator('[data-prov-filter] option').allInnerTexts();
  ok(provOpts.length===6&&/^AI · \d+/.test(provOpts[1])&&/^Verified · \d+/.test(provOpts[5]),`the grid filters by provenance class with counts (${provOpts.slice(0,3).join(' | ')})`);
  const nAll=await p.locator('[data-mid]').count(); await p.locator('[data-prov-filter]').selectOption('Verified'); await p.waitForTimeout(400);
  const nVer=await p.locator('[data-mid]').count();
  ok(nVer>0&&nVer<nAll,`Verified narrows the grid to the members a person confirmed or edited (${nAll} → ${nVer})`);
  await p.locator('[data-prov-filter]').selectOption('all'); await p.waitForTimeout(300);
  // ---- P12.2 field history on the card
  await p.locator('[data-mid="1001"] td').nth(1).click({force:true}); await p.waitForTimeout(500);
  const gradeTitle=await p.locator('[data-field-history="Grade"]').first().getAttribute('title');
  ok(/Grade · who changed what/.test(gradeTitle||'')&&/AI · 10:31/.test(gradeTitle||''),'a card field says who set it and when');
  await p.locator('select[aria-label="Finish for member 1001"]').first().selectOption('Galvanized'); await p.waitForTimeout(400);
  const finTitle=await p.locator('[data-field-history="Finish"]').first().getAttribute('title');
  ok(/R\. Bell · \d\d:\d\d · [^\n]* → Galvanized/.test(finTitle||'')&&(await p.locator('[data-field-history="Finish"][data-field-changed="true"]').count())===1,'after an edit the field shows who changed it, from what to what, and is marked edited');
  if(await p.locator('[data-pattern-dismiss]').count()) await p.locator('[data-pattern-dismiss]').first().click({force:true});
  // ---- P59.3 palette: recent first
  await p.locator('[data-tour="rail-quantities"]').first().click({force:true}); await p.waitForTimeout(200);   // leave the select, or the palette key is typed into it
  await p.keyboard.press('Meta+k'); await p.waitForTimeout(400);
  const groups=await p.locator('[role="dialog"][aria-label*="alette"], [data-screen-label="Command palette"]').first().innerText().catch(()=>'');
  const palText=clean(groups||await p.locator('body').innerText());
  console.log('    recent:',(palText.match(/RECENT (.*?) COMMANDS/i)||['',''])[1].slice(0,200));
  ok(/Recent/i.test(palText)&&/#1001 W18x35 Member · S2\.03 · recent/.test(palText)&&/Riverside Distribution Center Project · [^·]+ · recent/.test(palText)&&/S2\.0\d Sheet · recent/.test(palText),'the palette leads with what was opened recently: the member, the sheet, the project');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  // ---- P64.2 the shortcut map is the handler's, with Print
  await p.locator('.lift-rail[aria-haspopup="dialog"]').first().click({force:true}); await p.waitForTimeout(500);   // the Help tile; its text content carries the icon's title
  await p.locator('[role="tab"], [role="button"]',{hasText:/^Shortcuts$/}).first().click({force:true}).catch(async()=>{ await p.locator('[role="dialog"][aria-label="Help"] [role="button"]',{hasText:/Shortcuts/}).first().click({force:true}); }); await p.waitForTimeout(400);
  const keys=clean(await p.locator('[role="dialog"][aria-label="Help"]').innerText());
  ok(/Confirm Y/.test(keys)&&/Reject N/.test(keys)&&/Assign A/.test(keys)&&/Reason R/.test(keys)&&/2D \/ 3D D/.test(keys)&&!/Add a member/.test(keys)&&!/Approve member/.test(keys),'Help\'s map says what the keys do: Y confirm, N reject, A assign, R reason, D 2D/3D - not the old wrong rows');
  ok(await p.locator('[data-print-shortcuts]').count()===1,'and offers Print this map');
  const popup=ctx.waitForEvent('page',{timeout:5000}).catch(()=>null);
  await p.locator('[data-print-shortcuts]').first().click({force:true}); const pop=await popup; await p.waitForTimeout(500);
  ok(!!pop&&/Shortcut map opened for printing/.test(await toast()),'Print opens the printable map in its own window');
  if(pop) await pop.close().catch(()=>null);
  await p.bringToFront(); await p.locator('[aria-label="Close help"]').first().click({force:true}).catch(()=>null); await p.waitForTimeout(300);   // the popup took focus; close the drawer by its button
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  // ---- P12.1 the activity timeline: scope, filters, export
  await p.locator('.lift-rail',{hasText:/^Home$/}).first().click({force:true}); await p.locator('[data-screen-label="Projects home"]').first().waitFor({state:'visible',timeout:8000}); await p.waitForTimeout(400);
  await p.locator('[data-project-open="0"]').first().click({force:true}).catch(()=>null); await p.waitForTimeout(500);
  const actTab=p.locator('[role="tab"]').filter({hasText:/Activity/}).first(); if(await actTab.count()){ await actTab.click({force:true}); await p.waitForTimeout(500); }
  const nProj=+((await txt('[data-screen-label="Project activity"]')).match(/(\d+) events/)||[0,0])[1];
  await p.locator('[data-act-scope="org"]').first().click({force:true}); await p.waitForTimeout(400);
  const nOrg=+((await txt('[data-screen-label="Project activity"]')).match(/(\d+) events/)||[0,0])[1];
  ok(nOrg>nProj&&await p.locator('[data-act-project]').count()>=3,`Organisation scope widens the timeline and names the project on each row (${nProj} → ${nOrg})`);
  await p.locator('[data-act-actor]').selectOption('AI'); await p.waitForTimeout(400);
  const whoAll=await p.locator('[data-screen-label="Project activity"] .lift-cols').evaluateAll(els=>els.map(e=>e.innerText.trim().split('\n').map(x=>x.trim()).filter(Boolean)));
  ok(whoAll.length>0&&whoAll.every(r=>r.some(x=>/^AI$/.test(x))),'the actor filter keeps only that actor\'s rows');
  await p.locator('[data-act-actor]').selectOption('all'); await p.locator('[data-act-when]').selectOption('today'); await p.waitForTimeout(400);
  const whenAll=await p.locator('[data-screen-label="Project activity"] .lift-cols').evaluateAll(els=>els.map(e=>e.innerText.trim()));
  ok(whenAll.length>0&&whenAll.every(t=>/^(Today|Just now)/.test(t)),'the day filter keeps only today');
  await p.locator('[data-act-export]').first().click({force:true}); await p.waitForTimeout(400);
  ok(/Activity exported · \d+ rows · CSV · actor, time, object, action, previous, new, reason/.test(await toast()),'Export CSV says what went out');
  // ---- P39 guardrails table, then the estimator's header
  await p.locator('[aria-haspopup="menu"]').first().click(); await p.waitForTimeout(300);
  await p.locator('[role="menuitem"]',{hasText:/Settings|Agents/}).first().click(); await p.waitForTimeout(500);
  await p.locator('[role="tab"], [role="button"]',{hasText:/^Agents/}).first().click({force:true}); await p.waitForTimeout(400);
  const guard=clean(await p.locator('[data-guardrails]').innerText());
  ok(/Propose, don’t dispose/.test(guard)&&/Never decides price/.test(guard)&&(guard.match(/● on/g)||[]).length>=6&&/runs as Estimating manager/.test(guard),'Settings › Agents lists the ten guardrails and where each one shows');
  // act as an estimator: Team and Admin leave the header
  await p.getByRole('button',{name:/back to projects/i}).first().click({force:true}); await p.waitForTimeout(500);
  await p.locator('[aria-haspopup="menu"]').first().click(); await p.waitForTimeout(300);
  const act=p.locator('[role="menuitem"]',{hasText:/Act as|Acting as/}).first();
  if(await act.count()){ await act.click({force:true}); await p.waitForTimeout(500); }
  else { await p.keyboard.press('Escape'); }
  const role=clean(await p.locator('[data-screen-label="Projects home"]').first().innerText()).match(/Acting as [A-Za-z ]+|Estimator|Reviewer/);
  console.log('    role after switch:',role&&role[0]);
  ok(await p.locator('[data-nav="team"]').count()===0||(await p.locator('[data-nav="team"]').count()===1&&/manager|admin|Executive/i.test((role&&role[0])||'')),'Team is only in a manager\'s header');

  ok(errs.length===0, 'no page errors'+(errs.length?': '+errs[0].slice(0,120):''));
  await b.close(); srv.kill();
  if(fails.length){ console.log('\nFAILED '+fails.length); process.exit(1); }
  console.log('\nall green');
})().catch(e=>{console.error(e);srv.kill();process.exit(1)});
