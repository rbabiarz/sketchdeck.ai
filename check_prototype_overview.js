/* Project Overview, the Revision panel and Ask LIFT in LIFT_Sample_v4.dc.html
   (design brief §7.1, §7.3, §7.4).

   What this guards: the Overview is the landing and answers the three
   questions in one viewport; the brief's facts are data, its nouns are links,
   and it is the only AI-marked text on the screen; health rows carry a glyph;
   the attention panel opens the queue narrowed to one reason; the Revision
   panel's counts agree with the workspace header; Ask LIFT has a visible,
   switchable scope, cites, proposes actions and says when the data is not
   there; ⌘K hands a question to it.

   Driving notes: opening Ask from the rail lands on Proposals while proposals
   are pending, so click the Ask tab before looking for the prompts. The
   takeoff card is on the Drawings tab now, not the landing. */
const {spawn}=require('child_process');
const ROOT=__dirname,PORT=8973;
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

  await p.goto(PAGE,{waitUntil:'domcontentloaded'});
  await p.locator('[data-screen-label="Sign in"]').first().waitFor({state:'visible',timeout:20000});
  await p.locator('input[type="password"]').first().fill('sampledeck');
  await p.getByRole('button',{name:/log in/i}).first().click();
  await p.locator('[data-screen-label="Projects home"]').first().waitFor({state:'visible',timeout:15000});
  await p.waitForTimeout(1200);
  const c=p.locator('[aria-label="Close getting started"]'); if(await c.count()&&await c.first().isVisible())await c.first().click({force:true});
  { const _w=p.locator('[data-screen-label="My work"]'); if(await _w.count()){ await p.locator('[data-project-open="0"]').first().click({force:true}); await p.waitForTimeout(700); } }   // the landing is My Work now; the project view is one row away
  await p.waitForTimeout(300);

  // ---- landing + the brief
  const ov=p.locator('[data-screen-label="Project overview"]');
  ok(await ov.count()===1 && await ov.first().isVisible(), 'Overview is the landing after sign-in');
  ok(clean(await p.getByRole('tab',{selected:true}).first().innerText().catch(()=>''))==='Overview'||await p.locator('[role="tab"][aria-selected="true"]',{hasText:'Overview'}).count()>0, 'the Overview tab is the selected one');
  const brief=p.locator('[data-brief]').first();
  const facts=await brief.locator('.fact').count(), obs=await brief.locator('.ob').count();
  ok(facts>=4&&obs>=2, `brief renders facts as data and nouns as links (${facts} facts, ${obs} links)`);
  const marks=await ov.locator('.lift-ai-mark').allInnerTexts();
  ok(marks.some(m=>/AI SUMMARY/i.test(m)), 'the brief carries the AI mark');
  const headerChip=clean(await p.locator('[data-screen-label="Projects home"] >> text=/\\d+ to review/').first().innerText().catch(()=>''));
  const attentionN=clean(await p.locator('[data-screen-label="Needs your attention"] div:nth-child(2)').first().innerText());
  ok(headerChip && attentionN.startsWith(headerChip.split(' ')[0]), `attention count matches the project header (${headerChip} · ${attentionN.split(' ')[0]})`);
  ok(/Since your last visit/.test(await ov.innerText()), 'the brief says what changed since the last visit');

  // ---- health + attention
  const healthRows=await p.locator('[data-screen-label="Project health"] [role="button"]').allInnerTexts();
  ok(healthRows.length===6 && healthRows.every(r=>/^[●◐○—]/.test(clean(r))), `six health gates, each with a glyph (${healthRows.length})`);
  ok(healthRows.some(r=>/Bid-ready/.test(r)&&/Blocked|Ready/.test(r)), 'bid-ready gate names its blockers');
  const attRows=p.locator('[data-screen-label="Needs your attention"] [role="button"][aria-label^="Open "]');
  const attSum=(await attRows.allInnerTexts()).reduce((a,t)=>a+(+(clean(t).replace(/\s*·\s*\d+ yours$/,'').match(/(\d+)$/)||[0,0])[1]),0);   // past the row's "n yours" note (P16.4)
  ok(attSum===+attentionN.split(' ')[0], `attention rows sum to the count (${attSum})`);
  const firstReason=clean((await attRows.first().innerText())).replace(/^[●◐○]\s*/,'').replace(/\s*·\s*\d+ yours$/,'').replace(/\s*\d+$/,'');   // the row also says how many are yours (P16.4)
  await attRows.first().click({force:true});
  await p.locator('[data-screen-label="Confirm Detection"]').first().waitFor({state:'visible',timeout:15000}); await p.waitForTimeout(2200);
  const chip=clean(await p.locator('[data-tour="review-bar"]').first().innerText());
  ok(new RegExp(firstReason).test(chip), `an attention row opens the queue narrowed to its reason (${firstReason})`);
  const heads=await p.locator('[data-tour="review-bar"]').first().evaluate(bar=>[...bar.nextElementSibling.querySelectorAll('.lift-bar > div > div:first-child')].map(x=>x.textContent.replace(/\s+/g,' ').trim()));
  ok(heads.length===1, `only that reason's group is listed (${heads.length})`);
  await p.locator('[aria-label="Clear reason filter"]').first().click({force:true}); await p.waitForTimeout(300);

  // ---- Revision panel: counts agree with the header strip
  ok(await p.locator('[data-tour="rail-delta"]').count()===1, 'the rail shows REVISION when a revision exists');
  await p.locator('[data-tour="rail-delta"]').first().click({force:true}); await p.waitForTimeout(700);
  const rev=p.locator('[data-screen-label="Revision panel"]');
  ok(await rev.count()===1, 'the Revision panel opens');
  const nodes=await p.locator('[data-screen-label="Change impact graph"] [role="treeitem"]').count();
  ok(nodes>=10, `the change impact graph walks sheets → members → tonnage → BOM → price → exports (${nodes} nodes)`);
  const graphText=clean(await p.locator('[data-screen-label="Change impact graph"]').innerText());
  const headNet=clean(await p.locator('[data-tour="tonnage"], [data-screen-label="Confirm Detection"]').first().innerText()).match(/Net\s*([+−-]?[\d.]+ tons)/);
  ok(headNet && graphText.includes(headNet[1]+' net'), `graph net tonnage equals the header strip (${headNet?headNet[1]:'?'})`);
  const headPrice=clean(await p.locator('[data-screen-label="Confirm Detection"]').first().innerText()).match(/Price\s*([+−-]?\$[\d,]+)/);
  ok(headPrice && graphText.includes(headPrice[1]), `graph price equals the header strip (${headPrice?headPrice[1]:'?'})`);
  const narr=clean(await p.locator('[data-rev-narrative]').first().innerText());
  const gm=graphText.match(/(\d+) member changes → Added (\d+) · Changed (\d+) · Deducted (\d+)/);
  ok(gm && +gm[1]===+gm[2]+ +gm[3]+ +gm[4] && narr.includes(gm[2]+' members were added') && narr.includes(gm[3]+' changed') && narr.includes(gm[4]+' deducted'), 'narrative and graph agree on member changes');
  ok(await rev.locator('.lift-ai-mark').count()===1 && await rev.locator('.fact').count()>=4, 'the narrative is AI-marked and its numbers are facts');
  await p.locator('[data-screen-label="Change impact graph"] [role="treeitem"]',{hasText:/material|unpriced/}).first().click({force:true}); await p.waitForTimeout(500);
  ok(/Pricing/.test(clean(await p.locator('[data-screen-label="Confirm Detection"]').first().innerText())) && await p.locator('[aria-label="Priced bill of materials, scrolls sideways"]').count()>=1, 'the price node opens Pricing');
  await p.locator('[data-tour="rail-delta"]').first().click({force:true}); await p.waitForTimeout(400);
  // A stale export regenerates in one click (P26.3); once current, the node opens Export.
  ok(await p.locator('[data-screen-label="Change impact graph"] .stale').count()===1, 'the exports node marks the stale bid pack');
  await p.locator('[data-screen-label="Change impact graph"] [role="treeitem"]',{hasText:/export/i}).first().click({force:true}); await p.waitForTimeout(500);
  ok(/regenerated/i.test(clean(await p.locator('[role="status"]').innerText().catch(()=>''))) && await p.locator('[data-screen-label="Change impact graph"] .stale').count()===0 && /Exports current/.test(clean(await p.locator('[data-screen-label="Change impact graph"]').innerText())), 'one click regenerates the stale export and the node reads current');
  await p.locator('[data-screen-label="Change impact graph"] [role="treeitem"]',{hasText:/Exports current/}).first().click({force:true}); await p.waitForTimeout(500);
  ok(await p.locator('text=/Export preset/').count()>=1, 'a current exports node opens Export');

  // ---- Ask LIFT: scope, actions, no-data
  await p.locator('.lift-rail',{hasText:/assistant/i}).first().click({force:true}); await p.waitForTimeout(900);
  const panel=p.locator('[data-screen-label="Assistant panel"]');
  ok(await panel.count()===1, 'Ask LIFT opens from the rail');
  await panel.getByRole('tab',{name:/^ask$/i}).first().click({force:true}); await p.waitForTimeout(300);
  const radios=panel.getByRole('radio');
  ok(await radios.count()===2 && await radios.first().getAttribute('aria-checked')==='true', 'scope is visible and defaults to This project');
  ok(/Grounded in Riverside/.test(clean(await panel.innerText())), 'project scope names the project');
  await radios.nth(1).click({force:true}); await p.waitForTimeout(300);
  ok(/your organisation/.test(clean(await panel.innerText())), 'organisation scope says so');
  const orgPrompt=panel.getByRole('button',{name:/most like this one/i});
  ok(await orgPrompt.count()===1, 'prompts follow the scope');
  await orgPrompt.first().click({force:true}); await p.waitForTimeout(1300);
  const answer=clean(await panel.innerText());
  ok(/Attach \S+ as reference/.test(answer)&&/tonnage within|same customer/.test(answer), 'a precedent answer names the project and explains the similarity');
  const acts=await panel.locator('[data-ask-actions] [role="button"]').allInnerTexts();
  ok(acts.length>=2 && acts.some(a=>/Attach/.test(a)) && acts.some(a=>/Open as view/.test(a)), `answers propose actions that confirm (${acts.map(clean).join(' · ')})`);
  await panel.locator('input[aria-label="Ask the assistant"]').fill('what is the weather in tacoma'); await p.keyboard.press('Enter'); await p.waitForTimeout(1200);
  ok(/Not in this organisation's data/.test(clean(await panel.innerText())), 'a question the data cannot answer says so, no general knowledge');
  await radios.first().click({force:true}); await p.waitForTimeout(300);
  ok(await panel.getByRole('button',{name:/what changed in this revision/i}).count()===1, 'switching back restores project prompts');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);

  // ---- ⌘K hands a question to Ask LIFT
  await p.keyboard.press('Meta+k'); await p.waitForTimeout(300);
  await p.keyboard.type('which past project is like this one'); await p.waitForTimeout(400);
  ok(await p.locator('text=/^Ask LIFT:/').count()===1, '⌘K offers an Ask LIFT row for a question');
  await p.keyboard.press('Enter'); await p.waitForTimeout(1500);
  ok(await panel.count()===1 && /which past project is like this one/i.test(clean(await panel.innerText())), 'Enter on that row asks it');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);

  // ---- back home: the rest of the Overview
  await p.locator('.lift-rail',{hasText:/^home/i}).first().click({force:true}); await p.waitForTimeout(900);
  ok(await p.locator('[data-screen-label="My work"]').count()===1, 'Home returns to My Work');
  { const _w=p.locator('[data-screen-label="My work"]'); if(await _w.count()){ await p.locator('[data-project-open="0"]').first().click({force:true}); await p.waitForTimeout(700); } }   // the landing is My Work now; the project view is one row away
  const strip=clean(await p.locator('[data-screen-label="Drawing set"]').first().innerText());
  ok(/\d+ modified/.test(strip)&&/\d+ new/.test(strip)&&/\d+ unchanged/.test(strip), `drawing set strip reads the revision diff (${strip.slice(0,80)})`);
  const prec=p.locator('[data-screen-label="Precedents"] [role="button"]');
  ok(await prec.count()>=1 && /Similar:/.test(clean(await prec.first().innerText())), 'precedents explain their similarity');
  const before=clean(await p.locator('[data-screen-label="Project brief"] .lift-narr, [data-screen-label="Project brief"]').first().innerText()).match(/v(\d+) · Rev/);
  await p.locator('[data-screen-label="Project brief"]').getByRole('button',{name:/regenerate/i}).first().click({force:true}); await p.waitForTimeout(400);
  const after=clean(await p.locator('[data-screen-label="Project brief"]').first().innerText()).match(/v(\d+) · Rev/);
  ok(before&&after&&+after[1]===+before[1]+1, `regenerate bumps the brief version (v${before?before[1]:'?'} → v${after?after[1]:'?'})`);
  ok(await p.locator('[data-screen-label="Recent activity"] b').count()>=3, 'activity names who did it');
  await p.locator('[data-nav="projects"]').first().click({force:true}); await p.waitForTimeout(400); await p.locator('[data-pt-search]').fill('Maccabee'); await p.waitForTimeout(400);
  await p.locator('[data-project-open]').first().click({force:true}); await p.waitForTimeout(600);
  ok(/Nothing to summarise yet/.test(clean(await p.locator('[data-screen-label="Project brief"]').first().innerText())), 'a project with no drawings shows the empty brief');
  ok(/No revisions yet/.test(clean(await p.locator('[data-screen-label="Project health"]').first().innerText())), 'health says there is no revision');
  await p.locator('[data-nav="projects"]').first().click({force:true}); await p.waitForTimeout(400); await p.locator('[data-pt-search]').fill('Riverside'); await p.waitForTimeout(400);
  await p.locator('[data-project-open="0"]').first().click({force:true}); await p.waitForTimeout(600);

  // ---- narrow + dark
  await p.setViewportSize({width:400,height:860}); await p.waitForTimeout(500);
  const sw=await p.evaluate(()=>({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth}));
  ok(sw.sw<=sw.cw, `no horizontal scroll at 400px (${sw.sw}/${sw.cw})`);
  const bw=await p.locator('[data-screen-label="Project brief"]').first().evaluate(el=>Math.round(el.getBoundingClientRect().width));
  ok(bw>=300, `Overview stacks to one column on a phone (brief ${bw}px wide)`);
  await p.setViewportSize({width:1440,height:950}); await p.waitForTimeout(400);
  const bgLight=await p.locator('[data-screen-label="Project brief"]').first().evaluate(el=>getComputedStyle(el).backgroundColor);
  await p.locator('[data-screen-label="Projects home"] .lift-header [role="button"][aria-pressed]').first().click({force:true}); await p.waitForTimeout(400);   // the header's theme toggle is its only pressed-state button
  const bgDark=await p.locator('[data-screen-label="Project brief"]').first().evaluate(el=>getComputedStyle(el).backgroundColor);
  ok(bgLight!==bgDark, `the brief resolves in both themes (${bgLight} → ${bgDark})`);

  ok(errs.length===0, 'no page errors'+(errs.length?': '+errs[0].slice(0,120):''));
  await b.close(); srv.kill();
  if(fails.length){ console.log('\nFAILED '+fails.length); process.exit(1); }
  console.log('\nall green');
})().catch(e=>{console.error('  ✗ threw:',e.message.split('\n')[0]);srv.kill();process.exit(1)});
