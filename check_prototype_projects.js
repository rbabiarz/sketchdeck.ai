/* The Projects table, lifecycle states, bulk actions and My Work in
   LIFT_Sample_v4.dc.html (PRD v3 P13, P14, P19, P61.1; design brief §8).

   What this guards: the morning starts on My Work, role-aware and
   collapsible, with an inbox; the header carries the primary nav; the table
   is the project surface with saved views, filters, multi-sort, grouping,
   density, a columns menu, hover actions, an inline summary, paging and a
   keyboard; bulk actions confirm with a count and undo; the lifecycle has
   its gates (Lost needs a reason, Archived refuses open review items,
   Submitted logs a snapshot); deadlines say T-n and overdue in words;
   classic cards are one checkbox away; everything holds at 400px and in
   the dark theme.

   Driving notes: the landing is My Work now. Riverside (project 0) is the
   live project, so its review count and health come from the takeoff; the
   other 49 rows are seeded. The first row of All projects is whichever was
   modified last, so search for a name rather than trusting an index. */
const {spawn}=require('child_process');
const ROOT=__dirname,PORT=8975;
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
  const rows=()=>p.locator('[data-project-row]');
  const cellText=async(row,col)=>clean(await row.locator('td').nth(1+col).innerText());
  const colIndex=async(key)=>{ const keys=await p.locator('[data-pt-table] thead [data-col]').evaluateAll(els=>els.map(e=>e.getAttribute('data-col'))); return keys.indexOf(key); };

  await p.goto(PAGE,{waitUntil:'domcontentloaded'});
  await p.locator('[data-screen-label="Sign in"]').first().waitFor({state:'visible',timeout:20000});
  await p.locator('input[type="password"]').first().fill('sampledeck');
  await p.getByRole('button',{name:/log in/i}).first().click();
  await p.locator('[data-screen-label="Projects home"]').first().waitFor({state:'visible',timeout:15000});
  await p.waitForTimeout(1200);
  const gs=p.locator('[aria-label="Close getting started"]'); if(await gs.count()&&await gs.first().isVisible())await gs.first().click({force:true});
  await p.waitForTimeout(300);

  // ---- My Work is the landing (P19)
  ok(await p.locator('[data-screen-label="My work"]').count()===1, 'signing in lands on My Work, not a project');
  ok(await p.locator('[data-nav="work"]').getAttribute('aria-current')==='page', 'the header nav marks My Work as current');
  const panels=await p.locator('[data-work-panel]').evaluateAll(els=>els.map(e=>e.getAttribute('data-work-panel')));
  ok(panels.join(',')==='due,review,revisions,assigned,processing,week', `six panels in the default order (${panels.join(' · ')})`);
  const dueN=await p.locator('[data-work-panel="due"] [data-project-open]').count();
  ok(dueN>=5, `Due lists my open bids by deadline (${dueN} rows)`);
  const firstDue=clean(await p.locator('[data-work-panel="due"] [data-deadline]').first().innerText());
  ok(/^Overdue \d+d/.test(firstDue), `the earliest deadline reads in words, not colour alone (${firstDue})`);
  const tminus=await p.locator('[data-work-panel="due"] [data-deadline]').evaluateAll(els=>els.map(e=>e.textContent.trim()));
  ok(tminus.some(t=>/^T-\d/.test(t))&&tminus.some(t=>/^Due today/.test(t)), 'T-n and Due today both appear in the Due panel');
  ok(clean(await p.locator('[data-work-panel="assigned"]').innerText()).includes('review items from J. Livesay'), 'Assigned to me names who assigned the items');
  ok((await p.locator('[data-work-panel="week"] [style*="grid"] > div').count())>=4, 'This week shows the team numbers for a manager');
  // collapse and reorder persist
  await p.locator('[data-work-panel="due"] .hd').first().click({force:true}); await p.waitForTimeout(250);
  ok(await p.locator('[data-work-panel="due"] [data-project-open]').count()===0, 'a panel collapses on its header');
  await p.locator('[data-work-panel="due"] .hd').first().click({force:true}); await p.waitForTimeout(250);
  await p.locator('[data-work-panel="review"] [aria-label="Move Needs your review up"]').first().click({force:true}); await p.waitForTimeout(250);
  const panels2=await p.locator('[data-work-panel]').evaluateAll(els=>els.map(e=>e.getAttribute('data-work-panel')));
  ok(panels2[0]==='review'&&panels2[1]==='due', 'a panel moves up and the order sticks');
  // inbox
  const unread0=clean(await p.locator('[data-unread]').innerText());
  ok(/^[1-9]\d* unread$/.test(unread0), `the inbox counts unread (${unread0})`);
  await p.locator('[data-screen-label="Inbox"] [data-inbox-unread="true"]').first().click({force:true}); await p.waitForTimeout(500);
  ok(await p.locator('[data-screen-label="My work"]').count()===0, 'an inbox row opens the thing it is about');
  await p.locator('[data-nav="work"]').first().click({force:true}); await p.waitForTimeout(400);
  ok(clean(await p.locator('[data-unread]').innerText())!==unread0, 'the opened notification is now read');
  await p.locator('[data-screen-label="Inbox"] [role="button"]',{hasText:/^Mark all read$/}).first().click({force:true}); await p.waitForTimeout(250);
  ok(clean(await p.locator('[data-unread]').innerText())==='0 unread', 'Mark all read clears the count');

  // ---- the table (P13)
  await p.locator('[data-nav="projects"]').first().click({force:true}); await p.waitForTimeout(600);
  ok(await p.locator('[data-pt-table]').count()===1&&await p.locator('[data-nav="projects"]').getAttribute('aria-current')==='page', 'Projects opens the table and the nav follows');
  ok(await p.locator('[data-view="mine"]').getAttribute('aria-selected')==='true', 'My Active Bids is the default saved view');
  const mineN=await rows().count(); const footer0=clean(await p.locator('[data-pt-footer]').innerText());
  ok(mineN>=5&&mineN<=25&&/50 in the organisation/.test(footer0), `the default view is the signed-in person's open bids (${mineN} of 50)`);
  const stateCol=await colIndex('state'); const states=[]; for(let i=0;i<mineN;i++) states.push(await cellText(rows().nth(i),stateCol));
  ok(states.every(t=>/Bid preparation|Estimating|Internal review/.test(t)), 'every row of My Active Bids is in an open lifecycle state');
  const dueCol=await colIndex('due'); const due0=await cellText(rows().first(),dueCol);
  ok(/^Overdue/.test(due0), `sorted by deadline, the overdue bid is first (${due0})`);
  ok(await p.locator('[data-project-row] .lift-prov',{hasText:'rev'}).count()>=1, 'a project with a waiting revision carries the rev mark');
  await p.locator('[data-view="all"]').first().click({force:true}); await p.waitForTimeout(500);
  const footerAll=clean(await p.locator('[data-pt-footer]').innerText());
  ok(/1–25 of 46/.test(footerAll)&&/1 of 2/.test(footerAll), `All projects pages 25 at a time and hides archived (${footerAll})`);
  await p.locator('[aria-label="Next page"]').first().click({force:true}); await p.waitForTimeout(300);
  ok(/26–46 of 46/.test(clean(await p.locator('[data-pt-footer]').innerText())), 'the second page picks up where the first stopped');
  await p.locator('[aria-label="Previous page"]').first().click({force:true}); await p.waitForTimeout(300);
  await p.locator('[aria-label="Include archived"]').check({force:true}); await p.waitForTimeout(400);
  ok(/of 50/.test(clean(await p.locator('[data-pt-footer]').innerText())), 'Include archived brings the count to 50');
  await p.locator('[aria-label="Include archived"]').uncheck({force:true}); await p.waitForTimeout(300);
  // decided bids do not shout overdue
  await p.locator('[aria-label="Filter by status"]').selectOption('Won'); await p.waitForTimeout(400);
  const wonN=await rows().count(); const wonStates=[]; const wonDue=[]; for(let i=0;i<wonN;i++){ wonStates.push(await cellText(rows().nth(i),stateCol)); wonDue.push(await cellText(rows().nth(i),dueCol)); }
  ok(wonN>0&&wonStates.every(t=>/Won/.test(t)), `the status filter narrows to Won (${wonN})`);
  ok(wonDue.every(t=>!/Overdue|T-/.test(t)), 'a decided bid shows its date, not an overdue alarm');
  await p.locator('[aria-label="Filter by status"]').selectOption(''); await p.waitForTimeout(300);
  // sorting
  await p.locator('[data-pt-table] thead [data-col="tons"]').click({force:true}); await p.waitForTimeout(300);
  await p.locator('[data-pt-table] thead [data-col="tons"]').click({force:true}); await p.waitForTimeout(300);
  const tonsCol=await colIndex('tons'); const t0=parseFloat((await cellText(rows().nth(0),tonsCol)).replace(/,/g,'')), t1=parseFloat((await cellText(rows().nth(1),tonsCol)).replace(/,/g,''));
  ok(t0>=t1&&/▼/.test(clean(await p.locator('[data-pt-table] thead [data-col="tons"]').innerText())), `a second click on a header reverses the sort (${t0} ≥ ${t1})`);
  await p.locator('[data-pt-table] thead [data-col="client"]').click({force:true,modifiers:['Shift']}); await p.waitForTimeout(300);
  const hdrTons=clean(await p.locator('[data-pt-table] thead [data-col="tons"]').innerText()), hdrClient=clean(await p.locator('[data-pt-table] thead [data-col="client"]').innerText());
  ok(/1$/.test(hdrTons)&&/2$/.test(hdrClient), `shift-click adds a second sort key and numbers them (${hdrTons} · ${hdrClient})`);
  // group, density, columns
  await p.locator('[aria-label="Group by"]').selectOption('client'); await p.waitForTimeout(400);
  const grpN=await p.locator('[data-pt-table] tr.grp').count();
  ok(grpN>=2&&/t$/.test(clean(await p.locator('[data-pt-table] tr.grp').first().innerText())), `grouping by customer adds headers with a tonnage subtotal (${grpN})`);
  await p.locator('[aria-label="Group by"]').selectOption(''); await p.waitForTimeout(300);
  const hDefault=await rows().first().evaluate(el=>el.getBoundingClientRect().height);
  await p.locator('[aria-label="Row density"]').selectOption('compact'); await p.waitForTimeout(300);
  const hCompact=await rows().first().evaluate(el=>el.getBoundingClientRect().height);
  ok(hCompact<hDefault, `compact density shortens rows (${Math.round(hDefault)} → ${Math.round(hCompact)}px)`);
  await p.locator('[aria-label="Row density"]').selectOption('default'); await p.waitForTimeout(200);
  const colsBefore=await p.locator('[data-pt-table] thead [data-col]').count();
  await p.locator('[aria-haspopup="menu"]',{hasText:/^Columns$/}).first().click({force:true}); await p.waitForTimeout(300);
  await p.locator('[aria-label="Show Customer"]').uncheck({force:true}); await p.waitForTimeout(300);
  ok(await p.locator('[data-pt-table] thead [data-col]').count()===colsBefore-1, 'the columns menu hides a column');
  await p.locator('[aria-label="Show Customer"]').check({force:true}); await p.waitForTimeout(200);
  await p.locator('[aria-label="Move Status left"]').click({force:true}); await p.waitForTimeout(300);
  const order=await p.locator('[data-pt-table] thead [data-col]').evaluateAll(els=>els.map(e=>e.getAttribute('data-col')));
  ok(order.indexOf('state')<order.indexOf('client'), `a column moves in the menu (${order.slice(0,4).join(' · ')})`);
  await p.locator('.lift-menu-scrim').first().click({force:true}); await p.waitForTimeout(200);
  // search, expand, hover actions
  await p.locator('[data-pt-search]').fill('Riverside'); await p.waitForTimeout(400);
  ok(await rows().count()===1, 'search narrows by name');
  await rows().first().click({force:true}); await p.waitForTimeout(300);
  const sum=clean(await p.locator('[data-project-summary]').first().innerText());
  ok(/of 5 gates/.test(sum)&&/Next/.test(sum), `a click expands an inline summary (${sum.slice(0,60)}…)`);
  await rows().first().hover(); await p.waitForTimeout(250);
  const qaOpacity=await p.locator('[data-pt-actions] .qa').first().evaluate(el=>getComputedStyle(el).opacity);
  ok(qaOpacity==='1', 'quick actions appear on hover');
  await p.locator('[data-pt-actions] .qa [role="button"]',{hasText:/^Archive$/}).first().click({force:true}); await p.waitForTimeout(400);
  ok(/open review items · archive anyway\?/.test(await toast()), 'archiving the live project is refused while review items are open, with an override');
  await p.locator('[data-pt-search]').fill(''); await p.waitForTimeout(400);

  // ---- bulk actions with undo (P13.6)
  await p.locator('[data-pt-search]').fill('Bellevue'); await p.waitForTimeout(300); await rows().first().locator('input[type="checkbox"]').check({force:true});
  await p.locator('[data-pt-search]').fill('Olympic'); await p.waitForTimeout(300); await rows().first().locator('input[type="checkbox"]').check({force:true});
  await p.locator('[data-pt-search]').fill(''); await p.waitForTimeout(300);
  ok(clean(await p.locator('[data-pt-bulk] b').innerText())==='2 selected', 'selection survives a search change and the bar counts it');
  await p.locator('[data-pt-assign]').selectOption('S. Okafor'); await p.waitForTimeout(400);
  ok(/2 projects · Estimator set to S\. Okafor/.test(await toast())&&await p.locator('[role="status"] [role="button"]',{hasText:/^Undo$/}).count()>0, 'bulk assign confirms with the count and offers Undo');
  await p.locator('[data-pt-search]').fill('Bellevue'); await p.waitForTimeout(300); const estCol=await colIndex('estimator');
  ok((await cellText(rows().first(),estCol))==='S. Okafor', 'the row shows the new estimator');
  await p.locator('[role="status"] [role="button"]',{hasText:/^Undo$/}).first().click({force:true}); await p.waitForTimeout(400);
  ok((await cellText(rows().first(),estCol))==='R. Bell', 'Undo puts the estimator back');
  await p.locator('[data-pt-search]').fill(''); await p.waitForTimeout(300);
  await p.locator('[data-pt-status]').selectOption('Lost'); await p.waitForTimeout(400);
  ok(await p.locator('[data-screen-label="Loss reason"]').count()===1, 'marking Lost asks for a reason first');
  await p.locator('[aria-label="Loss reason"]').selectOption('schedule');
  await p.locator('[data-screen-label="Loss reason"] .lift-cta').first().click({force:true}); await p.waitForTimeout(500);
  ok(/2 projects → Lost/.test(await toast()), 'the loss is confirmed with the count');
  await p.locator('[data-pt-search]').fill('Olympic'); await p.waitForTimeout(300); const stateCol2=await colIndex('state');   // Status moved in the columns test above
  ok(/Lost/.test(await cellText(rows().first(),stateCol2)), 'the row is now Lost');
  await p.locator('[data-pt-search]').fill(''); await p.waitForTimeout(300);
  await p.locator('[aria-label="New bid deadline"]').fill('2026-9-30'); await p.locator('[data-pt-bulk] [role="button"]',{hasText:/^Set deadline$/}).click({force:true}); await p.waitForTimeout(300);
  ok(/YYYY-MM-DD/.test(await toast()), 'a malformed deadline is refused with the format');
  await p.locator('[aria-label="New bid deadline"]').fill('2026-09-30'); await p.locator('[data-pt-bulk] [role="button"]',{hasText:/^Set deadline$/}).click({force:true}); await p.waitForTimeout(300);
  ok(/Bid deadline set to Sep 30/.test(await toast()), 'a valid deadline applies to the selection');
  await p.locator('[data-pt-bulk] [role="button"]',{hasText:/^Export table$/}).click({force:true}); await p.waitForTimeout(300);
  ok(/CSV of 2 rows/.test(await toast()), 'Export table names the row count');
  await p.locator('[data-pt-bulk] [role="button"]',{hasText:/^Clear$/}).click({force:true}); await p.waitForTimeout(300);
  ok(await p.locator('[data-pt-bulk]').count()===0, 'Clear dismisses the bar');

  // ---- keyboard (P13.7)
  await p.locator('[data-pt-search]').fill('Riverside'); await p.waitForTimeout(300);
  await p.locator('body').click({position:{x:5,y:500}}); await p.keyboard.press('/'); await p.waitForTimeout(150);
  ok(await p.evaluate(()=>document.activeElement&&document.activeElement.hasAttribute('data-pt-search')), '/ focuses the search');
  await p.locator('body').click({position:{x:5,y:500}}); await p.keyboard.press(' '); await p.waitForTimeout(300);
  ok(clean(await p.locator('[data-pt-bulk] b').innerText())==='1 selected', 'Space selects the cursor row');
  await p.keyboard.press('s'); await p.waitForTimeout(200);
  ok(await p.evaluate(()=>document.activeElement&&document.activeElement.hasAttribute('data-pt-status')), 'S jumps to the status action');
  await p.locator('body').click({position:{x:5,y:500}}); await p.keyboard.press('?'); await p.waitForTimeout(200);
  ok(/Enter open/.test(await toast()), '? shows the key map');
  await p.keyboard.press('Enter'); await p.waitForTimeout(700);
  ok(await p.locator('[data-project-lifecycle]').count()===1, 'Enter opens the cursor row');

  // ---- lifecycle on the project (P14)
  ok(clean(await p.locator('[data-deadline-chip]').innerText())==='Bid deadline · Sep 12', 'the project header carries the deadline');
  ok(await p.locator('[aria-label="Lifecycle state"]').inputValue()==='Estimating', 'the live project migrated to Estimating');
  await p.locator('[aria-label="Lifecycle state"]').selectOption('Submitted'); await p.waitForTimeout(500);
  ok(/Riverside Distribution Center → Submitted/.test(await toast()), 'a transition is confirmed and undoable');
  await p.getByRole('tab',{name:/^activity/i}).first().click({force:true}); await p.waitForTimeout(400);
  const act=clean(await p.locator('[data-screen-label="Projects home"]').innerText());
  ok(/Snapshot "Submitted" saved/.test(act)&&/Estimating → Submitted/.test(act), 'Submitted logs the transition and a snapshot');
  await p.locator('[aria-label="Lifecycle state"]').selectOption('Archived'); await p.waitForTimeout(400);
  ok(/archive anyway\?/.test(await toast()), 'Archived refuses the live project while review items are open');
  await p.locator('[role="status"] [role="button"]',{hasText:/^Archive anyway$/}).first().click({force:true}); await p.waitForTimeout(400);
  ok(await p.locator('[aria-label="Lifecycle state"]').inputValue()==='Archived', 'the override archives it');
  await p.locator('[aria-label="Lifecycle state"]').selectOption('Estimating'); await p.waitForTimeout(300);
  ok(clean(await p.locator('header nav, [aria-label="Primary"]').first().innerText()).includes('Riverside'), 'the header nav shows the open project as a crumb');

  // ---- saved views, classic cards
  await p.locator('[data-nav="projects"]').first().click({force:true}); await p.waitForTimeout(400);
  await p.locator('[aria-label="Filter by deadline"]').selectOption('overdue'); await p.waitForTimeout(300);
  await p.locator('[role="button"]',{hasText:/^\+ Save view$/}).first().click({force:true}); await p.waitForTimeout(200);
  await p.locator('[aria-label="New view name"]').fill('Overdue open bids'); await p.keyboard.press('Enter'); await p.waitForTimeout(400);
  const newChip=p.locator('[role="tab"]',{hasText:'Overdue open bids'});
  ok(await newChip.count()===1&&await newChip.getAttribute('aria-selected')==='true', 'a saved view appears as a chip and is selected');
  await p.locator('[data-nav="work"]').first().click({force:true}); await p.waitForTimeout(400);
  ok(await p.locator('[data-pinned-view]',{hasText:'Overdue open bids'}).count()===1, 'the new view is pinned on My Work');
  await p.locator('[data-nav="projects"]').first().click({force:true}); await p.waitForTimeout(400);
  await p.locator('[aria-label="Classic cards"]').click({force:true}); await p.waitForTimeout(500);   // the box leaves with the table, so click rather than check
  ok(await p.locator('[data-pt-table]').count()===0&&await p.locator('.lift-list-col').count()===1, 'Classic cards brings the old list back for one release');
  await p.locator('[data-nav="work"]').first().click({force:true}); await p.waitForTimeout(300);
  await p.locator('[data-nav="projects"]').first().click({force:true}); await p.waitForTimeout(300);
  ok(await p.locator('.lift-list-col').count()===1&&await p.locator('[data-table-view]').count()===1, 'classic cards stay on until switched off, and the list offers the way back');
  await p.locator('[data-table-view]').first().click({force:true}); await p.waitForTimeout(400);
  ok(await p.locator('[data-pt-table]').count()===1, 'Table view returns to the table');

  // ---- narrow and dark
  await p.setViewportSize({width:400,height:800}); await p.waitForTimeout(400);   // let the phone header lay out before clicking its nav
  { const nav=p.locator('[data-nav="work"]:visible').first(); await (await nav.count()?nav:p.locator('[data-nav="work"]').first()).click({force:true}); }
  await p.locator('[data-screen-label="My work"]').first().waitFor({state:'attached',timeout:8000}); await p.waitForTimeout(400);
  const sw=await p.evaluate(()=>document.documentElement.scrollWidth);
  ok(sw<=400, `My Work has no sideways scroll at 400px (${sw})`);
  ok(await p.locator('[aria-label="Project sections"]').count()===0, 'the project section bar stays off My Work on a phone');
  await p.setViewportSize({width:1440,height:950}); await p.waitForTimeout(300);
  await p.locator('[data-work-panel="due"]').first().waitFor({state:'attached',timeout:15000});   // the desktop layout re-renders after the viewport change
  const bgLight=await p.locator('[data-work-panel="due"]').first().evaluate(el=>getComputedStyle(el).backgroundColor);
  await p.locator('[data-screen-label="Projects home"] .lift-header [role="button"][aria-pressed]').first().click({force:true}); await p.waitForTimeout(400);
  const bgDark=await p.locator('[data-work-panel="due"]').first().evaluate(el=>getComputedStyle(el).backgroundColor);
  ok(bgLight!==bgDark, `My Work resolves in both themes (${bgLight} → ${bgDark})`);

  ok(errs.length===0, 'no page errors'+(errs.length?': '+errs[0].slice(0,120):''));
  await b.close(); srv.kill();
  if(fails.length){ console.log('\nFAILED '+fails.length); process.exit(1); }
  console.log('\nall green');
})().catch(e=>{console.error('  ✗ threw:',e.message.split('\n')[0]); if(errs.length) console.error('  page errors:',errs.slice(0,3).join(' | ').slice(0,400)); srv.kill();process.exit(1)});
