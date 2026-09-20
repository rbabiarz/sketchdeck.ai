/* Precedents, DNA, benchmarks, customers, bids and templates; share links,
   the change-order pack, AI quality, markups and RFIs in
   LIFT_Sample_v4.dc.html (PRD v3 P41-P45, P15, P17, P29, P37, P23, P24;
   design brief §8, P2).

   What this guards: the Precedent Finder ranks with pinned signals and
   explains every score; up to three candidates compare against the current
   DNA with out-of-range rows lit; a reference attaches with one click,
   copies nothing, and opens read-only; benchmark bands show the
   organisation's own range with n, median and IQR, and outliers become
   review prompts; the customer's profile is computed and its defaults are
   proposed, never applied silently; New bid runs the finder before a sheet
   is processed; templates version on edit and re-apply with a preview; a
   won bid converts without copying; share links carry scope, expiry, opens,
   revoke and re-share; the pack regenerates and offers to update the link
   in place; AI quality drills down; markups are records with a lifecycle;
   RFIs go Draft → Sent → Answered → Applied and an answered, unapplied one
   blocks Bid-ready.

   Driving notes: the landing is My Work; project 0 is one row away. Row
   clicks dispatch rather than click so a re-render mid-click cannot stall
   Playwright. The markups layer is off by default; 7 turns it on. */
const {spawn}=require('child_process');
const ROOT=__dirname,PORT=8979;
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
  const text=async(sel)=>clean(await p.locator(sel).first().innerText().catch(()=>''));
  const canvasFocus=async()=>{ await p.locator('svg[role="img"]').first().click({position:{x:40,y:40},force:true}); await p.waitForTimeout(150); };
  const openProject0=async()=>{ await p.locator('[data-nav="projects"]').first().click({force:true}); await p.waitForTimeout(400); await p.locator('[data-pt-search]').fill('Riverside'); await p.waitForTimeout(400); await p.locator('[data-project-open="0"]').first().click({force:true}); await p.waitForTimeout(700); };
  const settings=async(tab)=>{ await p.locator('[aria-label="Account menu"]').first().click({force:true}); await p.waitForTimeout(300); await p.getByRole('menuitem',{name:/^settings$/i}).first().click({force:true}); await p.waitForTimeout(600); await p.locator('[role="tablist"][aria-label="Settings"] [role="tab"]',{hasText:tab}).first().click({force:true}); await p.waitForTimeout(500); };

  await p.goto(PAGE,{waitUntil:'domcontentloaded'});
  await p.locator('[data-screen-label="Sign in"]').first().waitFor({state:'visible',timeout:20000});
  await p.locator('input[type="password"]').first().fill('sampledeck');
  await p.getByRole('button',{name:/log in/i}).first().click();
  await p.locator('[data-screen-label="Projects home"]').first().waitFor({state:'visible',timeout:15000});
  await p.waitForTimeout(1200);
  const gs=p.locator('[aria-label="Close getting started"]'); if(await gs.count()&&await gs.first().isVisible())await gs.first().click({force:true});
  { const _w=p.locator('[data-screen-label="My work"]'); if(await _w.count()){ await p.locator('[data-project-open="0"]').first().click({force:true}); await p.waitForTimeout(700); } }

  // ---- the Bid Workspace (P15.2) and the precedents panel (P42, P43.3)
  const track=await text('[data-screen-label="Bid tracking"]');
  ok(/GC ABC Construction/.test(track)&&/Template Industrial v2/.test(track), 'the Overview leads with the bid: GC, type, size, system, reviewer, template');
  ok(/averaged \d+(\.\d)? revisions/.test(await text('[data-cust-expect]')), 'the customer\'s revision habit is stated on the bid');
  const precN=await p.locator('[data-precedent]').count(); const prec0=clean(await p.locator('[data-precedent]').first().innerText());
  ok(precN===3&&/^0\.\d\d /.test(prec0)&&/Similar: /.test(prec0), `three precedents, each with a score and its reasons (${prec0.slice(0,70)}…)`);
  ok(/same building type|tonnage within|same structural system/.test(prec0), 'the reasons are signals in words, not a bare number');
  ok(await p.locator('[data-refs-attached]').count()===1&&/Tacoma Learning Center/.test(await text('[data-refs-attached]')), 'the seeded reference estimate is listed on the Overview');
  await p.locator('[data-attach]').first().click({force:true}); await p.waitForTimeout(400);
  ok(/attached as reference · nothing copied/.test(await toast())&&(await p.locator('[data-attach]').first().innerText()).includes('Reference ✓'), 'one click attaches a precedent as a reference and says nothing is copied');
  ok(/Compared with \d+ similar completed/.test(await text('[data-insight-short]')), 'the historical insight line reaches the Overview');
  const health=await text('[data-screen-label="Project health"]');
  ok(/RFI answered but not applied/.test(health), 'Bid-ready lists the answered, unapplied RFI as a blocker');
  const attn=await text('[data-screen-label="Needs your attention"]');
  ok(/Outside historical range/.test(attn), 'an outlier raises a review prompt in the attention panel');

  // ---- the Precedent Finder (P42), comparison (P43) and benchmarks (P44)
  await p.locator('[data-find-similar]').first().click({force:true}); await p.waitForTimeout(700);
  ok(await p.locator('[data-screen-label="Precedent finder"]').count()===1, 'Find similar opens the Precedents tab');
  const rows0=await p.locator('[data-finder-row]').count(); const score0=clean(await p.locator('[data-finder-row]').first().locator('td').nth(1).innerText());
  ok(rows0>=6&&parseFloat(score0)>=0.8, `candidates are ranked (${rows0}, best ${score0})`);
  const why0=clean(await p.locator('[data-finder-row]').first().locator('td').nth(9).innerText());
  ok(why0.split(' · ').length>=2&&why0.split(' · ').length<=3, `each score names up to three signals (${why0})`);
  ok(await p.locator('[data-finder-pins] input').count()===6, 'six signals can be pinned or cleared');
  const first0=await p.locator('[data-finder-row]').first().getAttribute('data-finder-row');
  await p.locator('[data-finder-pins] input[aria-label="Pin Building type"]').click({force:true}); await p.locator('[data-finder-pins] input[aria-label="Pin Customer"]').click({force:true}); await p.waitForTimeout(400);
  const scoreA=clean(await p.locator('[data-finder-row]').first().locator('td').nth(1).innerText());
  ok(scoreA!==score0||first0!==(await p.locator('[data-finder-row]').first().getAttribute('data-finder-row')), `changing the pins re-ranks (${score0} → ${scoreA})`);
  await p.locator('[data-finder-pins] input[aria-label="Pin Building type"]').click({force:true}); await p.locator('[data-finder-pins] input[aria-label="Pin Customer"]').click({force:true}); await p.waitForTimeout(300);
  await p.locator('[data-finder-row]').nth(0).locator('input').check({force:true}); await p.locator('[data-finder-row]').nth(1).locator('input').check({force:true}); await p.waitForTimeout(400);
  ok(await p.locator('[data-dna-ref]').count()===2, 'two selected candidates become two DNA columns');
  const flags=(await p.locator('[data-dna-row] td:last-child').allInnerTexts()).map(clean).filter(Boolean);
  ok(flags.some(f=>/above|below/.test(f))&&flags.some(f=>/within|same/.test(f)), `rows outside the precedent range are flagged (${flags.slice(0,4).join(' · ')})`);
  ok(await p.locator('[data-dna-row]').count()===20, 'the DNA has twenty rows, every one from the underlying objects');
  await p.locator('[data-finder-row]').nth(2).locator('input').click({force:true}); await p.locator('[data-finder-row]').nth(3).locator('input').click({force:true}); await p.waitForTimeout(300);   // click, not check: the fourth is refused by design
  ok(/up to three/.test(await toast())&&await p.locator('[data-dna-ref]').count()===3, 'a fourth candidate is refused: compare up to three');
  await p.locator('[data-finder-row]').nth(0).locator('[aria-label^="Mark"][aria-label$="useful"]').click({force:true}); await p.waitForTimeout(300);
  ok(/useful/.test(clean(await p.locator('[data-finder-row]').nth(0).locator('[data-finder-fb]').innerText()))&&/weights nudged/.test(await text('[data-finder-note]')), 'feedback records and adjusts the weights');
  const bands=await p.locator('[data-bench]').count(); const benchHead=await text('[data-screen-label="Benchmarks"]');
  ok(bands===5&&/n = \d+/.test(benchHead), `five benchmark bands with the sample size (${bands}, ${benchHead.match(/n = \d+/)||'?'})`);
  const band0=clean(await p.locator('[data-bench="density"]').innerText());
  ok(/Q1 .* · median .* · Q3 /.test(band0)&&/within|above|below|quartile/.test(band0), `a band reads quartiles, median and the current position (${band0.slice(0,80)})`);
  ok(/Reference data — not a pricing decision/.test(benchHead), 'the benchmark is labelled reference data');
  const lines=await text('[data-insight-lines]');
  ok(/Compared with \d+ similar completed/.test(lines)&&/median/.test(lines), 'insight lines are plain language with the comparable set');
  ok(await p.locator('[data-ref-import]').count()>=4, 'a reference offers rate library, labor map, exclusions and template settings as imports');
  await p.locator('[data-ref-import]').first().click({force:true}); await p.waitForTimeout(300);
  ok(/imported from .* reviewed, no quantities/.test(await toast()), 'an import is reviewed and never moves a quantity');
  ok(/Outcome/.test(await text('[data-screen-label="Customer profile"]'))&&/Conventions/.test(await text('[data-screen-label="Customer profile"]')), 'the customer profile is computed from the knowledge base');
  await p.locator('[data-finder-open]').first().click({force:true}); await p.waitForTimeout(700);
  ok(await p.locator('[data-readonly-banner]').count()===1, 'opening a precedent lands read-only with a banner');
  await p.locator('[data-readonly-banner] [role="button"]').first().click({force:true}); await p.waitForTimeout(200);
  await openProject0();

  // ---- New bid (P15.1) and the customer panel (P45)
  await p.locator('[data-nav="projects"]').first().click({force:true}); await p.waitForTimeout(400);
  await p.getByRole('button',{name:/new project/i}).first().click({force:true}); await p.waitForTimeout(500);
  ok(clean(await p.locator('[role="dialog"]').first().innerText()).startsWith('New bid'), 'the dialog is a New bid');
  await p.locator('[data-np-customer]').selectOption('ABC Construction'); await p.waitForTimeout(400);
  ok(/Outcome/.test(await text('[data-screen-label="Customer panel"]'))&&await p.locator('[data-np-default]').count()===3, 'picking a customer shows their profile and proposes three defaults');
  await p.locator('[data-np-default]').first().locator('[role="button"]',{hasText:/^Accept$/}).click({force:true}); await p.waitForTimeout(200);
  ok(await p.locator('[data-np-default="accepted"]').count()===1&&await p.locator('[data-np-default="proposed"]').count()===2, 'a default applies only when accepted');
  await p.locator('[role="dialog"] input[placeholder^="e.g. Harbor"]').fill('Harbor Point Parking Structure'); await p.locator('[data-np-type]').selectOption('Commercial'); await p.locator('[data-np-sqft]').fill('180000'); await p.locator('[data-np-template]').selectOption('sm'); await p.waitForTimeout(200);
  ok(/snapshot before submit/.test(await text('[data-np-template-summary]')), 'the template says what it pre-configures');
  await p.locator('[role="dialog"] input[type="checkbox"][aria-label]').last().uncheck({force:true}).catch(()=>null);
  const uploadNext=p.locator('[role="dialog"] label',{hasText:/Upload the first drawing set/}).locator('input'); if(await uploadNext.count()) await uploadNext.uncheck({force:true});
  await p.getByRole('button',{name:/^create bid$/i}).first().click({force:true}); await p.waitForTimeout(900);
  if(await p.locator('[role="dialog"]').count()){ await p.keyboard.press('Escape'); await p.waitForTimeout(400); }   // the upload step that follows creation, when left ticked
  const trackNew=await text('[data-screen-label="Bid tracking"]');
  ok(/Type Commercial/.test(trackNew)&&/180,000 sq ft/.test(trackNew)&&/Structural \+ misc v2/.test(trackNew)&&/Customer defaults 1 accepted/.test(trackNew), 'the new bid carries its facts, template and accepted defaults');
  ok(await p.locator('[data-precedent]').count()===3, 'precedents are on the new bid before any sheet is processed');
  console.log('    after create:', JSON.stringify({dialogs: await p.locator('[role="dialog"]').count(), tabs: (await p.locator('[role="tab"]').allInnerTexts()).map(clean).slice(0,12), status: await p.locator('[role="status"]').count()}));
  await p.locator('[role="tab"]',{hasText:/^Activity$/}).first().dispatchEvent('click'); await p.waitForTimeout(400);
  { const act=await text('[data-screen-label="Projects home"]'); console.log('    activity tab:', act.slice(act.indexOf('Activity'), act.indexOf('Activity')+400)); ok(/Precedent Finder ran on the bid metadata/.test(act), 'the finder run is an activity entry'); }

  // ---- convert a won bid (P15.3)
  await p.locator('[data-nav="projects"]').first().click({force:true}); await p.waitForTimeout(400);
  await p.locator('[data-view="all"]').first().click({force:true}); await p.waitForTimeout(300); await p.locator('[data-pt-search]').fill('Rainier Brewery'); await p.waitForTimeout(400);
  const wonRow=p.locator('[data-project-row]').first(); const wonName=clean(await wonRow.locator('[data-project-open]').innerText());
  await wonRow.locator('[data-project-open]').click({force:true}); await p.waitForTimeout(700);
  ok(await p.locator('[data-convert]').count()===1, `a won bid offers conversion (${wonName})`);
  await p.locator('[data-convert] [role="button"]').first().click({force:true}); await p.waitForTimeout(500);
  ok(/everything preserved/.test(await toast())&&await p.locator('[data-screen-label="Post-award"]').count()===1&&await p.locator('[data-convert]').count()===0, 'conversion preserves everything and turns the post-award modules on');
  await p.locator('[aria-label="Lifecycle state"]').selectOption('Lost'); await p.waitForTimeout(300);
  ok(await p.locator('[aria-label="Winning competitor"]').count()===1&&await p.locator('[aria-label="Winning price"]').count()===1, 'Lost asks for competitor and price, both optional');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);

  // ---- templates (P17)
  await settings(/^templates$/i);
  ok(await p.locator('[data-template]').count()===6, 'six shipped templates');
  const v0=await text('[data-template="ind"] [data-tpl-version]');
  await p.locator('[data-template="ind"] [data-tpl-edit]').click({force:true}); await p.waitForTimeout(300);
  await p.locator('[data-template="ind"] [aria-label="Required reviewer"]').click({force:true}); await p.waitForTimeout(300);
  ok(await text('[data-template="ind"] [data-tpl-version]')!==v0, `editing a template bumps its version (${v0} → ${await text('[data-template="ind"] [data-tpl-version]')})`);
  await p.locator('[data-template="std"] [data-tpl-clone]').click({force:true}); await p.waitForTimeout(300);
  ok(await p.locator('[data-template]').count()===7, 'Clone makes a copy at v1');
  await p.getByRole('button',{name:/back to projects/i}).first().click({force:true}); await p.waitForTimeout(600);
  await openProject0();
  ok(await p.locator('[data-reapply]').count()===1, 'a project on an older template version is offered a re-apply');
  await p.locator('[data-reapply]').first().click({force:true}); await p.waitForTimeout(400);
  ok(await p.locator('[data-reapply-diff] tbody tr').count()>=1, 'the re-apply previews a diff first');
  await p.locator('[data-reapply-apply]').click({force:true}); await p.waitForTimeout(400);
  ok(/Template Industrial v3/.test(await text('[data-screen-label="Bid tracking"]')), 'applying moves the project to the new version');

  // ---- change-order pack and share links (P29)
  await p.getByRole('tab',{name:/^reports/i}).first().click({force:true}); await p.waitForTimeout(500);
  ok(await p.locator('[data-pack]').count()===1&&await p.locator('[data-share-link]').count()===1, 'the seeded pack and its share link are listed');
  ok(/3 opens · last Sep 19/.test(await text('[data-share-link="sl1"]')), 'every open is logged on the link');
  await p.locator('[data-pack-generate]').click({force:true}); await p.waitForTimeout(500);
  ok(await p.locator('[data-pack]').count()===2&&/still serves the old one/.test(await toast())&&await p.locator('[data-link-inplace]').count()===1, 'regenerating warns that the shared link is stale and offers to update it');
  await p.locator('[data-link-inplace]').first().click({force:true}); await p.waitForTimeout(400);
  ok(/Same URL, new pack/.test(await toast())&&await p.locator('[data-link-inplace]').count()===0, 'update in place keeps the URL');
  await p.locator('[data-pack-share]').click({force:true}); await p.waitForTimeout(400);
  ok(await p.locator('[data-screen-label="Share dialog"]').count()===1&&/2 contacts · view \+ download · 30 days · watermark/.test(await text('[data-share-summary]')), 'the share dialog states scope, company, contacts, access and expiry');
  await p.locator('[data-share-scope]').selectOption('delta'); await p.locator('[data-share-expiry]').fill('14'); await p.locator('[aria-label="Require email verification"]').click({force:true}); await p.locator('[data-screen-label="Share dialog"] input[type="checkbox"][aria-label^="Share with"]').last().uncheck({force:true}); await p.waitForTimeout(200);
  await p.locator('[data-share-create]').click({force:true}); await p.waitForTimeout(500);
  ok(/Link created and copied · ABC Construction/.test(await toast())&&await p.locator('[data-share-link]').count()===2, 'a link is created for the chosen contacts');
  ok(/1 contact · View · Download allowed/.test(await text('[data-share-link]')), 'the new link records one contact');
  await p.locator('[data-share-link]').first().locator('[data-link-revoke]').click({force:true}); await p.waitForTimeout(300);
  ok(/Revoked/.test(await text('[data-share-link]'))&&/can no longer open it/.test(await toast()), 'revoking takes effect at once');
  await p.getByRole('tab',{name:/^reports/i}).first().click({force:true}); await p.waitForTimeout(200);
  const genReports=await text('[data-screen-label="Project reports"]');
  ok(/Change-order pack · Rev 03/.test(genReports), 'the pack joins the generated reports');
  await settings(/people & access/i);
  await p.locator('[role="tablist"][aria-label="People and access"] [role="tab"]',{hasText:/share links/i}).first().click({force:true}); await p.waitForTimeout(400);
  const linkRows=await p.locator('[data-share-row]').count();
  ok(linkRows===2, 'People & access lists every link the organisation issued');
  await p.locator('[data-share-row]').last().locator('[role="button"]',{hasText:/new URL/}).click({force:true}); await p.waitForTimeout(300);
  ok(await p.locator('[data-share-row]').count()===3&&/old one is revoked/.test(await toast()), 'Re-share issues a new URL and revokes the old');

  // ---- AI quality (P37)
  await p.locator('[role="tablist"][aria-label="Settings"] [role="tab"]',{hasText:/ai quality/i}).first().click({force:true}); await p.waitForTimeout(400);
  ok(await p.locator('[data-aiq-kpi]').count()===9&&await p.locator('[data-aiq-class]').count()===6&&await p.locator('[data-aiq-reason]').count()===5, 'nine metrics, by class, by quality, by reason');
  ok(/this project: \d+ corrected of \d+ detected/.test(await text('[data-aiq-trend]')), 'the dashboard reconciles to the live project');
  await p.locator('[aria-label="Compare with cross-account medians"]').click({force:true}); await p.waitForTimeout(300);
  ok(await p.locator('[data-aiq-cross]').count()===7, 'cross-account medians appear beside own numbers, with n');
  const p90=await text('[data-aiq-kpi=""]'); await p.locator('[data-aiq-period]').selectOption('30'); await p.waitForTimeout(300);
  ok(await text('[data-aiq-kpi=""]')!==p90, 'the period changes the numbers');
  await p.locator('[data-aiq-reason="conflict"]').click({force:true}); await p.waitForTimeout(1500);
  ok(await p.locator('[data-review-stats]').count()===1, 'a reason cell drills into the review queue');

  // ---- markups (P23)
  await p.locator('[data-tour="rail-markups"]').first().click({force:true}); await p.waitForTimeout(500);
  ok(/3 open · 1 addressed · 1 closed/.test(await text('[data-mk-counts]')), 'markups have a lifecycle and are counted by state');
  ok(await p.locator('[data-mk-moved]').count()>=1, 'a markup carried across a revision says it may have moved');
  await canvasFocus(); await p.keyboard.press('7'); await p.waitForTimeout(400);
  ok(await p.locator('[data-markup]').count()===3, 'the markups layer draws the records on the sheet');
  await p.locator('[data-markup="mk3"]').dispatchEvent('click'); await p.waitForTimeout(300);
  ok((await p.locator('[data-mk="mk3"]').getAttribute('style')||'').includes('accent-soft'), 'clicking a markup on the sheet selects it in the panel');
  await p.locator('svg[role="img"] g[role="button"]').first().dispatchEvent('click'); await p.waitForTimeout(400);
  console.log('    after member click: card', await p.locator('.lift-mcard').count(), 'place text:', await text('[data-mk-new] span[style*="flex:1 1 100%"]'));
  await p.locator('[data-mk-type]').selectOption('question'); await p.locator('[data-mk-text]').fill('Is the north bay hanger in our package?'); await p.locator('[data-mk-add]').dispatchEvent('click'); await p.waitForTimeout(400);   // dispatch: the member card floats over the panel
  { const tt=await toast(); const cc=await text('[data-mk-counts]'); console.log('    after add: toast=', tt, '| counts=', cc, '| statuses=', await p.locator('[role="status"]').count()); ok(/Markup added at #\d+/.test(tt)&&/4 open/.test(cc), 'a new markup lands at the selected member and links to it'); }
  const newMk=p.locator('[data-mk]').first();
  await newMk.locator('[data-mk-rfi]').dispatchEvent('click'); await p.waitForTimeout(500);
  ok(/drafted from the markup/.test(await toast())&&await p.locator('[data-screen-label="RFIs"]').count()===1, 'a question becomes an RFI in one click');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);   // drop the member card that floats over the panel
  await p.locator('[data-tour="rail-markups"]').first().dispatchEvent('click'); await p.waitForTimeout(400);
  await p.locator('[data-mk="mk1"] [data-mk-address]').first().dispatchEvent('click'); await p.waitForTimeout(300);
  ok((await p.locator('[data-mk="mk1"]').getAttribute('data-mk-status'))==='addressed', 'Open → Addressed');
  await p.locator('[data-mk="mk1"] [data-mk-close]').first().dispatchEvent('click'); await p.waitForTimeout(300);
  ok((await p.locator('[data-mk="mk1"]').getAttribute('data-mk-status'))==='closed', 'Addressed → Closed');
  await p.locator('[data-mk="mk4"] [aria-label="Markup visibility"]').selectOption('private'); await p.waitForTimeout(300);
  ok(/always go on the annotated PDF/.test(await toast()), 'a scope exclusion cannot be hidden from exports');

  // ---- RFIs (P24)
  await p.locator('[data-tour="rail-rfi"]').first().dispatchEvent('click'); await p.waitForTimeout(500);
  ok(/1 answered, not applied · blocks Bid-ready/.test(await text('[data-rfi-block]')), 'the panel says which RFI blocks Bid-ready');
  await p.locator('[data-rfi="RFI-040"]').dispatchEvent('click'); await p.waitForTimeout(300);
  await p.locator('[data-rfi="RFI-040"] [data-rfi-apply]').click({force:true}); await p.waitForTimeout(500);
  ok((await p.locator('[data-rfi="RFI-040"]').getAttribute('data-rfi-status'))==='Applied'&&/#1010 updated/.test(await toast()), 'Apply changes the member and links it to the RFI');
  ok(await p.locator('[data-rfi-block]').count()===0, 'the block lifts once applied');
  await p.locator('[data-tour="rail-flags"]').first().click({force:true}); await p.waitForTimeout(500);
  const draftBtn=p.locator('[data-mid] [role="button"]',{hasText:/^Draft RFI$/}).first();
  ok(await draftBtn.count()>=1, 'a conflict row offers Draft RFI');
  await draftBtn.click({force:true}); await p.waitForTimeout(500);
  const rfiNew=await p.locator('[data-rfi-status="Draft"]').first().getAttribute('data-rfi');
  ok(!!rfiNew&&/drafted from the conflict/.test(await toast()), `the RFI is pre-drafted from the two readings (${rfiNew})`);
  const q=clean(await p.locator(`[data-rfi="${rfiNew}"]`).innerText());
  ok(/Plan S2\.0\d reads .* beam schedule B-\d+ reads/.test(q)&&/Schedule S3\.03 row/.test(q)&&/Member #\d+/.test(q), 'question, references and impact are filled in');
  await p.locator(`[data-rfi="${rfiNew}"] [data-rfi-send]`).click({force:true}); await p.waitForTimeout(300);
  ok((await p.locator(`[data-rfi="${rfiNew}"]`).getAttribute('data-rfi-status'))==='Sent', 'Draft → Sent');
  await p.locator(`[data-rfi="${rfiNew}"] [data-rfi-answer]`).fill('Schedule governs.'); await p.locator(`[data-rfi="${rfiNew}"] [data-rfi-record]`).click({force:true}); await p.waitForTimeout(400);
  ok((await p.locator(`[data-rfi="${rfiNew}"]`).getAttribute('data-rfi-status'))==='Answered'&&/blocks Bid-ready/.test(await text('[data-rfi-block]')), 'Sent → Answered, and Bid-ready is blocked again');
  await p.locator(`[data-rfi="${rfiNew}"] [data-rfi-apply]`).click({force:true}); await p.waitForTimeout(400);
  ok((await p.locator(`[data-rfi="${rfiNew}"]`).getAttribute('data-rfi-status'))==='Applied', 'Answered → Applied');
  await p.locator(`[data-rfi="${rfiNew}"] [role="button"]`,{hasText:/^CSV$/}).click({force:true}); await p.waitForTimeout(300);
  ok(/exported as CSV/.test(await toast()), 'an RFI exports');
  await p.locator(`[data-rfi="${rfiNew}"] [data-rfi-attach]`).click({force:true}); await p.waitForTimeout(400);
  ok(await p.locator('[data-screen-label="Share dialog"]').count()===1&&(await p.locator('[data-share-scope]').inputValue())==='rfi', 'Attach opens the share dialog on the RFI scope');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);

  // ---- narrow + dark
  await p.locator('[data-tour="rail-refs"]').first().click({force:true}); await p.waitForTimeout(200);
  await p.locator('.lift-rail',{hasText:/^home/i}).first().click({force:true}); await p.waitForTimeout(600);
  await openProject0(); await p.locator('[data-find-similar]').first().click({force:true}); await p.waitForTimeout(500);
  await p.setViewportSize({width:400,height:860}); await p.waitForTimeout(500);
  const sw=await p.evaluate(()=>document.documentElement.scrollWidth);
  ok(sw<=400, `the Precedents tab has no sideways scroll at 400px (${sw})`);
  await p.setViewportSize({width:1440,height:950}); await p.waitForTimeout(300);
  const bgL=await p.locator('[data-screen-label="Benchmarks"]').first().evaluate(el=>getComputedStyle(el).backgroundColor);
  await p.locator('[data-screen-label="Projects home"] .lift-header [role="button"][aria-pressed]').first().click({force:true}); await p.waitForTimeout(400);
  const bgD=await p.locator('[data-screen-label="Benchmarks"]').first().evaluate(el=>getComputedStyle(el).backgroundColor);
  ok(bgL!==bgD, `the benchmark card resolves in both themes (${bgL} → ${bgD})`);

  ok(errs.length===0, 'no page errors'+(errs.length?': '+errs[0].slice(0,120):''));
  await b.close(); srv.kill();
  if(fails.length){ console.log('\nFAILED '+fails.length); process.exit(1); }
  console.log('\nall green');
})().catch(e=>{console.error('  ✗ threw:',e.message.split('\n')[0]); if(errs.length) console.error('  page errors:',errs.slice(0,3).join(' | ').slice(0,400)); srv.kill();process.exit(1)});
