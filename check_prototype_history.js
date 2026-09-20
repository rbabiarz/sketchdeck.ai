/* Historical intelligence in LIFT_Sample_v4.dc.html (PRD v3 Phase 3:
   P35.3-35.4, P36, P38, P40, P41.2, P42.1, P44.4, P46).

   What this guards: a strong estimator-memory pattern (≥ 90% of ≥ 20 cases)
   that the AI disagrees with is a review reason with its own band, an
   attention row, and a count that the My patterns page repeats; memory can be
   switched off (patterns kept) and restricted to organisation level; every
   value on a member card is one of three truths (AI prediction, human
   correction, validated truth) and a second person can validate; the tenant's
   learned priors are listed and deletable, and shared-model training is an
   explicit, logged opt-in shown on Security; AI quality breaks corrections
   down by estimator and engineer; Ask LIFT answers a typed class of projects
   as a list that opens as a view, answers a project number from its knowledge
   record with the outcome, quotes the set for general notes, and proposes
   creating a review item or drafting an RFI; the Knowledge base lists a
   derived record for every estimate with a completeness bar, opens on the
   project's Precedents tab, names what is missing for matching, and exports
   the DNA; opting in shows cross-shop medians with n on every band; archiving
   keeps the outcome, stays in search, hides Edit and Upload, restores drawing
   files from cold storage, and compliance deletion is a separate, admin-only,
   logged action that checks the retention hold first.

   Driving notes: the landing is My Work; project 0 is one row away. The
   assistant lives in the workspace, so the probe enters it through the
   memory attention row. Row clicks dispatch rather than click so a re-render
   mid-click cannot stall Playwright. Settings has no account menu from the
   workspace: Home from the rail first. */
const {spawn}=require('child_process');
const ROOT=__dirname,PORT=8981;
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
  p.on('pageerror',e=>{if(!KNOWN.test(e.message))errs.push(e.message)}); p.on('console',m=>{if(m.type()==='error'&&!KNOWN.test(m.text()))errs.push(m.text())});
  const toast=async()=>clean(await p.locator('[role="status"]').last().innerText().catch(()=>''));
  const text=async(sel)=>clean(await p.locator(sel).first().innerText().catch(()=>''));
  const tap=async(sel)=>{ await p.locator(sel).first().dispatchEvent('click'); await p.waitForTimeout(350); };
  const openProject0=async()=>{ await p.locator('[data-nav="projects"]').first().click({force:true}); await p.waitForTimeout(400); await p.locator('[data-pt-search]').fill('Riverside'); await p.waitForTimeout(400); await p.locator('[data-project-open="0"]').first().click({force:true}); await p.waitForTimeout(700); };
  const settings=async(tab)=>{ await p.locator('[aria-label="Account menu"]').first().click({force:true}); await p.waitForTimeout(300); await p.getByRole('menuitem',{name:/^settings$/i}).first().click({force:true}); await p.waitForTimeout(600); await p.locator('[role="tablist"][aria-label="Settings"] [role="tab"]',{hasText:tab}).first().click({force:true}); await p.waitForTimeout(500); };
  const backHome=async()=>{ await p.getByRole('button',{name:/back to projects/i}).first().click({force:true}); await p.waitForTimeout(700); };

  await p.goto(PAGE,{waitUntil:'domcontentloaded'});
  await p.locator('[data-screen-label="Sign in"]').first().waitFor({state:'visible',timeout:20000});
  await p.locator('input[type="password"]').first().fill('sampledeck');
  await p.getByRole('button',{name:/log in/i}).first().click();
  await p.locator('[data-screen-label="Projects home"]').first().waitFor({state:'visible',timeout:15000});
  await p.waitForTimeout(1200);
  const gs=p.locator('[aria-label="Close getting started"]'); if(await gs.count()&&await gs.first().isVisible())await gs.first().click({force:true});
  ok(errs.length===0, `boot is clean (${errs.slice(0,2).join(' | ')})`);

  // ---- Knowledge base (P40)
  ok(await p.locator('[data-nav="knowledge"]').count()===1, 'Knowledge sits in the header nav for a role with History');
  await p.locator('[data-nav="knowledge"]').first().click({force:true}); await p.waitForTimeout(600);
  ok(await p.locator('[data-screen-label="Knowledge base"]').count()===1, 'the Knowledge base view opens');
  const kbN=await p.locator('[data-kb-row]').count(); const kb0=clean(await p.locator('[data-kb-row]').first().innerText());
  ok(kbN>=40 && /\d+%/.test(kb0) && /finalised|live/.test(kb0), `records for every estimate with a completeness bar (${kbN}; first: ${kb0.slice(0,90)})`);
  await p.locator('[data-kb-search]').fill('25188'); await p.waitForTimeout(400);
  ok(await p.locator('[data-kb-row]').count()===1, 'search narrows the records');
  await tap('[data-kb-row]');
  ok(await p.locator('[data-screen-label="Precedent finder"]').count()===1 && await p.locator('[data-screen-label="Knowledge record"]').count()===1, 'a record opens on the project\'s Precedents tab with the knowledge record card');
  ok(await p.locator('[data-kb-group]').count()===14, 'the record has fourteen groups');
  const comp=await text('[data-kb-completeness]'); ok(/\d+ of \d+ fields · \d+%/.test(comp), `completeness reads as fields and a percentage (${comp})`);
  await tap('[data-dna-export]'); ok(/DNA exported as CSV/.test(await toast()), 'DNA exports as CSV (P41.2)');
  await p.waitForTimeout(300); ok(errs.length===0, `knowledge view console clean (${errs.slice(0,2).join(' | ')})`);

  // ---- project 0: memory prompt, knowledge record gaps, cross-shop bands
  await openProject0();
  const attn=clean(await p.locator('[data-screen-label="Projects home"]').innerText());
  ok(/◑ Estimator-memory disagreement 2/.test(attn), 'the memory disagreement is an attention row with the band\'s count');
  await p.getByRole('tab',{name:/^precedents/i}).first().click({force:true}); await p.waitForTimeout(500);
  const miss=await text('[data-kb-missing]'); ok(/Missing for matching: Outcome/.test(miss), `the live project's record says what is missing (${miss})`);
  await p.locator('[aria-label="Opt in to cross-shop benchmarks"]').click({force:true}); await p.waitForTimeout(400);
  const crossN=await p.locator('[data-bench-cross]').count(); const cross0=await text('[data-bench-cross]');
  ok(crossN===5 && /Cross-shop median .* n = 212/.test(cross0), `opting in shows the cross-shop median with n on every band (${crossN}; ${cross0})`);
  await p.locator('[aria-label="Opt in to cross-shop benchmarks"]').click({force:true}); await p.waitForTimeout(300);
  ok(await p.locator('[data-bench-cross]').count()===0, 'opting out removes it');

  // ---- the queue: the memory reason
  await p.getByRole('tab',{name:/^overview/i}).first().click({force:true}); await p.waitForTimeout(400);
  await p.locator('[data-screen-label="Projects home"] [role="button"]',{hasText:/Estimator-memory disagreement/}).first().dispatchEvent('click'); await p.waitForTimeout(900);
  const heads=await p.locator('[data-tour="review-bar"]').first().evaluate(bar=>{ const list=bar.nextElementSibling; return [...list.querySelectorAll('.lift-bar > div > div:first-child')].map(x=>x.textContent.replace(/\s+/g,' ').trim()); }).catch(()=>[]);
  ok(heads.some(h=>/◑ Estimator-memory disagreement/.test(h)), `the queue has an estimator-memory band (${heads.join(' / ').slice(0,140)})`);
  const rowN=await p.locator('[data-mid][aria-label^="Review "]').count(); ok(rowN>0, `the prompt filters the queue to the disagreements (${rowN})`);
  // member card: three-state truth + validate
  await p.locator('[data-mid][aria-label^="Review "]').first().dispatchEvent('click'); await p.waitForTimeout(600);
  const truth=await text('[data-truth]'); ok(/Truth (AI prediction|Human correction)/.test(truth), `the member card states which truth the value is (${truth})`);
  ok(await p.locator('[data-validate]').count()===1, 'a manager can validate as a second person');
  await tap('[data-validate]'); ok(/validated · counts as truth/.test(await toast()), 'validating confirms and says what it counts for');
  ok(/Validated truth by R\. Bell/.test(await text('[data-truth]')), 'the card now reads Validated truth with the person');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  ok(errs.length===0, `workspace console clean (${errs.slice(0,2).join(' | ')})`);

  // ---- My patterns: controls (P35.4)
  await p.getByRole('button',{name:/^Home$/}).first().click({force:true}); await p.waitForTimeout(600);
  await settings(/my patterns/i);
  ok(await p.locator('[data-screen-label="Memory controls"]').count()===1, 'My patterns carries the memory controls');
  const strong=await text('[data-mem-strong]'); ok(/2 strong · \d+ disagreements/.test(strong), `strong patterns and disagreements are counted (${strong})`);
  ok(await p.locator('[aria-label="Organisation level only"]').count()===1, 'the admin sees the organisation-level switch');
  await p.locator('[aria-label="Estimator Memory"]').click({force:true}); await p.waitForTimeout(400);
  ok(/· 0 disagreements/.test(await text('[data-mem-strong]')), 'memory off means no disagreements');
  await p.locator('[aria-label="Estimator Memory"]').click({force:true}); await p.waitForTimeout(300);
  // ---- Agents & autonomy: learned priors, training opt-in (P36.2-36.3)
  await p.locator('[role="tablist"][aria-label="Settings"] [role="tab"]',{hasText:/agents & autonomy/i}).first().click({force:true}); await p.waitForTimeout(500);
  ok(await p.locator('[data-screen-label="What LIFT has learned"]').count()===1 && await p.locator('[data-learned]').count()===7, 'the AI page lists seven learned priors');
  await tap('[data-learned-delete]'); ok(await p.locator('[data-learned]').count()===6 && /Deleted · LIFT will read it the old way/.test(await toast()), 'a prior deletes and says what changes');
  await p.locator('[aria-label="Shared-model training"]').click({force:true}); await p.waitForTimeout(400);
  ok(/Opted in · anonymised/.test(await text('[data-training-state]')), 'training opt-in is explicit and labelled');
  await p.locator('[role="tablist"][aria-label="Settings"] [role="tab"]',{hasText:/^security$/i}).first().click({force:true}); await p.waitForTimeout(500);
  ok(/Opted in · anonymised/.test(await text('[data-training-security]')), 'Security shows the same policy');
  await p.locator('[role="tablist"][aria-label="Settings"] [role="tab"]',{hasText:/ai quality/i}).first().click({force:true}); await p.waitForTimeout(500);
  const aiq=clean(await p.locator('[data-screen-label]').filter({hasText:/Corrections by estimator/}).first().innerText().catch(()=>''));
  ok(/Corrections by estimator/.test(aiq)&&/Corrections by engineer of record/.test(aiq)&&/Estimator memory/.test(aiq), 'AI quality breaks corrections down by estimator and engineer and counts the memory reason');
  ok(errs.length===0, `settings console clean (${errs.slice(0,2).join(' | ')})`);

  // ---- Ask LIFT (P38)
  await backHome(); await openProject0();
  await p.locator('[data-screen-label="Projects home"] [role="button"]',{hasText:/Estimator-memory disagreement/}).first().dispatchEvent('click'); await p.waitForTimeout(900);
  await p.locator('.lift-rail',{hasText:/assistant/i}).first().click({force:true}); await p.waitForTimeout(900);
  const panel=p.locator('[data-screen-label="Assistant panel"]');
  await panel.getByRole('tab',{name:/^ask$/i}).first().click({force:true}); await p.waitForTimeout(300);
  const radios=panel.getByRole('radio'); await radios.nth(1).click({force:true}); await p.waitForTimeout(300);
  const ask=async(q,wait=1400)=>{ await panel.locator('input[aria-label="Ask the assistant"]').fill(q); await p.keyboard.press('Enter'); await p.waitForTimeout(wait); return clean(await panel.innerText()); };
  const a1=await ask('which hospital projects did we estimate in the last three years');
  ok(/\d+ healthcare projects since 2024/.test(a1), `a typed class of projects answers as a list (${(a1.match(/\d+ healthcare projects[^.]*/)||[''])[0]})`);
  const a2=await ask('what did we bid on 25188');
  ok(/25188/.test(a2)&&/Outcome: /.test(a2)&&/at submission/.test(a2), 'a project number answers from its knowledge record with the outcome');
  await radios.first().click({force:true}); await p.waitForTimeout(300);
  const a3=await ask('what do the general notes say about grade');
  ok(/General notes · Note 4: all wide-flange members ASTM A992/.test(a3)&&/Read from the set/.test(a3), 'Ask the set quotes the sheet text and cites it');
  const a4=await ask('what needs review');
  const acts=await panel.locator('[data-ask-actions] [role="button"]').allInnerTexts();
  ok(acts.some(a=>/Create a review item/.test(a))&&acts.some(a=>/Draft an RFI/.test(a)), `review answers propose creating a review item and drafting an RFI (${acts.map(clean).join(' · ')})`);
  await panel.locator('[data-ask-actions] [role="button"]',{hasText:/Create a review item/}).first().click({force:true}); await p.waitForTimeout(800);
  ok(/Review item created for #\d+/.test(await toast()), 'creating a review item confirms and opens it');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  // open as view
  await p.locator('.lift-rail',{hasText:/assistant/i}).first().click({force:true}); await p.waitForTimeout(700);
  await panel.getByRole('tab',{name:/^ask$/i}).first().click({force:true}); await p.waitForTimeout(200); await panel.getByRole('radio').nth(1).click({force:true}); await p.waitForTimeout(200);
  await ask('industrial projects');
  const viewAct=clean(await panel.locator('[data-ask-actions] [role="button"]',{hasText:/Open as view/}).first().innerText()); const viewN=+(viewAct.match(/(\d+) projects/)||[0,0])[1];
  await panel.locator('[data-ask-actions] [role="button"]',{hasText:/Open as view/}).first().click({force:true}); await p.waitForTimeout(800);
  const foot=await text('[data-pt-footer]');
  ok(await p.locator('[data-screen-label="Projects table"]').count()===1 && viewN>0 && new RegExp('of '+viewN+' · ').test(foot) && await p.locator('[data-pt-search]').inputValue()==='', `Open as view lands on the table filtered to the type, search cleared (${viewAct} → ${foot.slice(0,30)})`);
  ok(errs.length===0, `Ask LIFT console clean (${errs.slice(0,2).join(' | ')})`);

  // ---- Archive (P46): outcome kept, still searchable, read-only banner, cold storage, compliance delete
  await p.locator('[data-pt-search]').fill(''); await p.waitForTimeout(300);
  await p.locator('[aria-label="Filter by status"]').selectOption('Won'); await p.waitForTimeout(400);
  const wonName=clean(await p.locator('[data-project-row] [data-project-open]').first().innerText()).replace(/\s*Open.*$/,'');
  const wonIdx=await p.locator('[data-project-row] [data-project-open]').first().getAttribute('data-project-open');
  await p.locator(`[data-project-open="${wonIdx}"]`).first().click({force:true}); await p.waitForTimeout(700);
  await p.locator('[aria-label="Lifecycle state"]').selectOption('Archived'); await p.waitForTimeout(600);
  ok(await p.locator('[data-archived-banner]').count()===1 && /Outcome on record: Won/.test(await text('[data-archived-banner]')), `archiving keeps the outcome on the banner (${wonName})`);
  ok(await p.locator('[aria-label="Edit project details"]').count()===0 && await p.locator('[data-screen-label="Projects home"]').getByText(/^Upload PDF$/).count()===0 && await p.locator('[aria-label="Snapshots"]').count()===1, 'archived hides Edit and Upload, keeps Snapshots');
  await tap('[data-cold-restore]'); ok(/restored from cold storage/.test(await toast()), 'drawing files restore from cold storage');
  await p.locator('[data-nav="projects"]').first().click({force:true}); await p.waitForTimeout(500);
  await p.locator('[aria-label="Filter by status"]').selectOption(''); await p.waitForTimeout(200);
  await p.locator('[data-pt-search]').fill(wonName.slice(0,12)); await p.waitForTimeout(400);
  ok(await p.locator('[data-project-row]').count()>=1, 'an archived estimate still comes up in search');
  await p.locator(`[data-project-open="${wonIdx}"]`).first().click({force:true}); await p.waitForTimeout(700);
  await tap('[data-delete-compliance]');
  ok(await p.locator('[data-screen-label="Delete for compliance"]').count()===1 && /none · checked now/.test(await text('[data-hold-text]')), 'compliance deletion checks the retention hold first');
  await tap('[data-delete-confirm]'); await p.waitForTimeout(400);
  ok(/deleted for compliance · logged/.test(await toast()), 'the deletion is confirmed and logged');
  await p.locator('[data-pt-search]').fill(wonName.slice(0,12)); await p.waitForTimeout(400);
  ok(await p.locator('[data-project-row]').count()===0, 'a compliance deletion leaves search');
  ok(errs.length===0, `archive console clean (${errs.slice(0,3).join(' | ')})`);

  await b.close(); srv.kill();
  console.log(fails.length?`\n${fails.length} failed`:'\nall green');
  process.exit(fails.length?1:0);
})().catch(e=>{console.log('  ✗ threw: '+e.message.split('\n')[0]);console.log('  errs:',errs.slice(0,3));srv.kill();process.exit(2)});
