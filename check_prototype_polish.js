/* The smaller PRD gaps closed together in LIFT_Sample_v4.dc.html (PRD v3 P8.4,
   P10.3, P13.4, P14.3, P16.4, P22.4, P54.2, P56.2, P56.3, P63.4, P64.3).

   What this guards: every member carries a piece mark on its card and in the
   export preview; the Quantities and Review panels detach to a second window
   whose rows select in the main window and which follows the selection here;
   right-click on a project row opens that row's quick actions; the deadline
   reminder days are configurable and the inbox follows them; every notification
   class routes to a channel and a webhook can be set and tested, and a lead can
   subscribe to team-wide events; Needs your attention puts the reasons with
   your assignments first and counts them; the memory and smart-tag proposals
   carry a confidence dot and an Accept all; the difference heat layer paints the
   changed members; the Reports tab exports any view as CSV or Excel, schedules
   it, documents the BI connector and toggles the executive digest; Security
   offers the three audit exports.

   node check_prototype_polish.js */
const {spawn}=require('child_process');
const ROOT=__dirname,PORT=8982;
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

  // ---- P13.4 right-click on a project row
  await p.locator('[data-nav="projects"]').first().click({force:true}); await p.waitForTimeout(500);
  const row0=p.locator('[data-project-row]').first(); const rowName=clean(await row0.locator('[data-project-open]').first().innerText());
  await row0.click({button:'right',position:{x:200,y:10}}); await p.waitForTimeout(400);
  const menu=await txt('[data-pt-context]');
  ok(await p.locator('[data-pt-context]').count()===1&&menu.startsWith(rowName)&&/Open Sheets Review Assign Tag (Archive|Unarchive)/.test(menu),`right-click opens the row's quick actions (${menu.slice(0,60)})`);
  await p.locator('[data-pt-context] [role="menuitem"]',{hasText:/^Sheets$/}).first().click({force:true}); await p.waitForTimeout(600);
  ok(await p.locator('[data-pt-context]').count()===0&&await p.locator('[role="tab"][aria-selected="true"]').filter({hasText:/Drawings/}).count()===1,'a menu item acts and the menu closes');

  // ---- P16.4 attention: your assignments first
  await p.locator('[data-nav="work"]').first().click({force:true}); await p.waitForTimeout(400);   // Riverside carries the seeded assignments
  await p.locator('[data-project-open="0"]').first().click({force:true}); await p.waitForTimeout(800);
  const att=await p.locator('[data-screen-label="Needs your attention"]').first().innerText();
  ok(/\d+ assigned to you/.test(clean(att))&&/· \d+ yours/.test(clean(att)),`Needs your attention counts your assignments and puts those reasons first (${(clean(att).match(/\d+ assigned to you/)||[''])[0]})`);
  const firstRow=clean(await p.locator('[data-screen-label="Needs your attention"] [role="button"]').first().innerText());
  ok(/yours/.test(firstRow),`the first reason is one with your items (${firstRow.slice(0,40)})`);

  // ---- the workspace: piece marks, heat layer, detach, proposals
  await p.locator('[data-brief] .ob').first().click({force:true}).catch(()=>null); await p.waitForTimeout(700);
  if(!(await p.locator('[data-tour="rail-flags"]').count())){ const tab=p.locator('[role="tab"]').filter({hasText:/Drawings/}).first(); if(await tab.count()){await tab.click({force:true}); await p.waitForTimeout(400);} await p.locator('[data-sheet-open="S2.03"]').first().click({force:true}).catch(()=>null); await p.waitForTimeout(800); }
  await p.locator('[data-tour="rail-quantities"]').first().click({force:true}); await p.waitForTimeout(500);
  await p.locator('[data-mid="1005"] td').nth(1).click({force:true}); await p.waitForTimeout(500);
  ok((await txt('[data-card-mark]'))==='#1005 · B-5','the card carries the member number and its piece mark');
  // heat layer: turn it on with the layers menu
  const heatBefore=await p.locator('[data-heat]').count();
  await p.locator('[aria-haspopup="menu"][aria-label*="ayers"]').first().click({force:true}); await p.waitForTimeout(300);
  const heatItem=p.locator('[data-layers-menu] label[data-layer="heat"]').first();
  ok(await heatItem.count()===1&&/Difference heat/.test(clean(await heatItem.innerText())),'the layers menu offers Difference heat');
  await heatItem.locator('input[type="checkbox"]').first().click({force:true}); await p.waitForTimeout(400); await p.locator('.lift-menu-scrim').first().click({force:true}).catch(()=>null); await p.waitForTimeout(200);
  const heatAfter=await p.locator('[data-heat]').count();
  ok(heatBefore===0&&heatAfter>=3,`the heat layer paints the changed members (${heatAfter} washes)`);
  // proposals: confidence dot + accept all (a brace carries a memory proposal)
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);
  await p.locator('[role="button"]').filter({hasText:/^All pages/}).first().click({force:true}); await p.waitForTimeout(500);   // braces live on S2.14, outside the selected pages
  await p.locator('[aria-label="Member type"][aria-haspopup="menu"]').first().click({force:true}); await p.waitForTimeout(400);
  await p.locator('[role="menu"][aria-label="Member type options"] [role="menuitemradio"],[role="menu"][aria-label="Member type options"] [role="menuitem"]').filter({hasText:/^Bracing/}).first().click({force:true}); await p.waitForTimeout(600);
  await p.locator('[data-mid]').first().locator('td').nth(1).click({force:true}); await p.waitForTimeout(500);
  ok(await p.locator('[data-memory-dot]').count()>=1&&/Proposal confidence · \d+%/.test(await p.locator('[data-memory-dot]').first().getAttribute('title')),'a proposal chip carries a confidence dot that says its confidence');
  // detach: the panel opens a second window; a click there selects here; the selection here follows there
  const popupP=ctx.waitForEvent('page',{timeout:6000}).catch(()=>null);
  await p.locator('[data-detach]').first().click({force:true}); const pop=await popupP; await p.waitForTimeout(600);
  ok(!!pop&&/detached to a second window · selection stays in sync/.test(await toast()),'Quantities detaches to a second window');
  if(pop){ await pop.waitForLoadState('domcontentloaded').catch(()=>null); await pop.waitForTimeout(300);
    const popRows=await pop.locator('tr[data-id]').count();
    const target=await pop.locator('tr[data-id]').nth(1).getAttribute('data-id');
    await pop.locator('tr[data-id]').nth(1).click(); await p.waitForTimeout(500);
    ok(popRows>=3&&(await p.locator('[data-card-mark]').first().innerText()).indexOf('#'+target)===0,`a row clicked in the detached window is selected here (#${target})`);
    const other=await p.locator('[data-mid]').nth(2).getAttribute('data-mid'); await p.locator('[data-mid]').nth(2).locator('td').nth(1).click({force:true}); await p.waitForTimeout(500);
    ok((await pop.locator('tr.on').first().getAttribute('data-id'))===other,`the selection here is highlighted there (#${other})`);
    await pop.close().catch(()=>null); await p.bringToFront(); }

  // ---- Reports: data exports; Settings: channels, webhook, deadline days, audit exports
  await p.locator('.lift-rail',{hasText:/^Home$/}).first().click({force:true}); await p.locator('[data-screen-label="Projects home"]').first().waitFor({state:'visible',timeout:8000}); await p.waitForTimeout(400);
  await p.locator('[data-project-open="0"]').first().click({force:true}).catch(()=>null); await p.waitForTimeout(500);
  const rep=p.locator('[role="tab"]').filter({hasText:/Reports/}).first(); if(await rep.count()){ await rep.click({force:true}); await p.waitForTimeout(500); }
  ok(await p.locator('[data-screen-label="Data export"]').count()===1,'the Reports tab carries Data export');
  await p.locator('[data-data-export="excel"]').first().click({force:true}); await p.waitForTimeout(300);
  ok(/Excel export of this view · one sheet per entity/.test(await toast()),'Excel exports the view');
  await p.locator('[data-export-schedule]').selectOption('weekly'); await p.waitForTimeout(300);
  ok(/Scheduled export · weekly · CSV/.test(await toast())&&/scheduled weekly/.test(await txt('[data-screen-label="Data export"]')),'a scheduled export is set and shown');
  await p.locator('[data-data-export="bi"]').first().click({force:true}); await p.waitForTimeout(300);
  ok(/BI connector · read-only tables · projects · estimates · snapshots · members · review_items · activity · knowledge_records · every field documented · refreshes hourly/.test(await toast()),'the BI connector documents its tables');
  await p.locator('[data-exec-digest]').first().click({force:true}); await p.waitForTimeout(300);
  ok(/Executive digest off/.test(await toast()),'the executive digest is a switch');
  // export preview: piece mark column
  { const ov=p.locator('[role="tab"]').filter({hasText:/Overview/}).first(); if(await ov.count()){ await ov.click({force:true}); await p.waitForTimeout(400); } }
  await p.locator('[data-brief] .ob').first().click({force:true}).catch(()=>null); await p.waitForTimeout(700);
  await p.locator('[data-tour="rail-export"]').first().click({force:true}); await p.waitForTimeout(600);
  await p.locator('details summary:has-text("Preview first rows")').first().click({force:true}); await p.waitForTimeout(200);
  ok(/^1001 B-1 S2\.03/.test(clean(await p.locator('details:has-text("Preview first rows") tbody tr').first().innerText())),'the export preview carries the piece mark beside the ID');
  await p.locator('.lift-rail',{hasText:/^Home$/}).first().click({force:true}); await p.locator('[data-screen-label="Projects home"]').first().waitFor({state:'visible',timeout:8000}); await p.waitForTimeout(400);
  await p.locator('[aria-haspopup="menu"]').first().click(); await p.waitForTimeout(300);
  await p.locator('[role="menuitem"]',{hasText:/Settings|Agents/}).first().click(); await p.waitForTimeout(500);
  await p.locator('[role="tab"], [role="button"]',{hasText:/^Notifications/}).first().click({force:true}); await p.waitForTimeout(400);
  ok(await p.locator('[data-notify-chan]').count()>=15&&(await p.locator('[data-notify-chan="deadline"] option').allInnerTexts()).join('|')==='In-app|Email · immediately|Email · hourly digest|Email · daily digest|Webhook','every notification class routes to a channel');
  await p.locator('[data-notify-chan="export"]').selectOption('webhook'); await p.waitForTimeout(300);
  ok((await p.locator('[data-notify-chan="export"]').inputValue())==='webhook','a class can route to the webhook');
  await p.locator('[data-webhook-test]').first().click({force:true}); await p.waitForTimeout(300);
  ok(/Set a webhook URL first/.test(await toast()),'a test without a URL is refused');
  await p.locator('[data-webhook-url]').first().fill('https://hooks.kingsteel.com/lift'); await p.waitForTimeout(200); await p.locator('[data-webhook-test]').first().click({force:true}); await p.waitForTimeout(300);
  ok(/Test event sent to https:\/\/hooks\.kingsteel\.com\/lift · processing\.complete · 200 OK/.test(await toast()),'a test event posts to the webhook');
  ok(await p.locator('[data-team-wide]').count()===1,'a lead can subscribe to team-wide events');
  const days=await p.locator('[data-deadline-day]').evaluateAll(els=>els.map(e=>e.dataset.deadlineDay+':'+e.checked));
  ok(days.join()==='14:false,7:true,2:true,1:true','the reminder days default to T-7 · T-2 · T-1 and T-14 is offered');
  await p.locator('[data-deadline-day="14"]').first().click({force:true}); await p.waitForTimeout(300);
  ok((await p.locator('[data-deadline-day="14"]').first().isChecked())===true,'T-14 can be switched on');
  await p.locator('[role="tab"], [role="button"]',{hasText:/^Security/}).first().click({force:true}); await p.waitForTimeout(400);
  ok(await p.locator('[data-audit-export]').count()===3,'Security offers the three audit exports');
  await p.locator('[data-audit-export="share"]').first().click({force:true}); await p.waitForTimeout(300);
  ok(/Share-link access history · every open of every link · who, when, from where · CSV/.test(await toast()),'an audit export says what it carries');

  ok(errs.length===0, 'no page errors'+(errs.length?': '+errs[0].slice(0,120):''));
  await b.close(); srv.kill();
  if(fails.length){ console.log('\nFAILED '+fails.length); process.exit(1); }
  console.log('\nall green');
})().catch(e=>{console.error(e);srv.kill();process.exit(1)});
