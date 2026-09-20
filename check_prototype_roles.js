/* People & access in LIFT_Sample_v4.dc.html (PRD Part VIII; design brief §3,
   "permission-bounded").

   What this guards: roles are a permission matrix the UI obeys. The signed-in
   person is the Estimating manager, who runs the department and sees every
   Settings page. "Acting as" steps down the ladder: an Estimator edits but has
   no admin pages; a Reviewer resolves items but cannot edit a value or accept a
   suggestion; a Project manager sees revisions, totals and exports but no
   review actions; an Executive is kept out of the takeoff. The effective-
   permission viewer explains each cell and its source; companies detect
   duplicates; invitations parse CSV rows; external access can be revoked; the
   Overview names the project's members; notifications default by role.

   Driving notes: the cycle order is Estimating manager → Estimator → Reviewer
   → Project manager → Executive → back. Switching happens in the account menu
   on Projects home. The workspace shows a role chip only when the role is a
   restriction (no chip for a manager or an estimator). */
const {spawn}=require('child_process');
const ROOT=__dirname,PORT=8975;
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'/Users/rbabiarz/.npm/_npx/361ceb562f3b3235/node_modules/playwright-core');
const srv=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1'],{cwd:ROOT,stdio:'ignore'});
const fails=[]; const ok=(c,m)=>{if(!c)fails.push(m);console.log((c?'  ✓ ':'  ✗ ')+m)};
const KNOWN=/\{\{ |Expected (number|length)/;
const PAGE=`http://127.0.0.1:${PORT}/LIFT_Sample_v4.dc.html`;
const clean=s=>String(s||'').replace(/\s+/g,' ').trim();

(async()=>{
  await new Promise(r=>setTimeout(r,1700));
  const b=await chromium.launch({headless:true});
  const p=await (await b.newContext({viewport:{width:1440,height:950}})).newPage();
  const errs=[]; p.on('pageerror',e=>{if(!KNOWN.test(e.message))errs.push(e.message)}); p.on('console',m=>{if(m.type()==='error'&&!KNOWN.test(m.text()))errs.push(m.text())});

  await p.goto(PAGE,{waitUntil:'domcontentloaded'});
  await p.locator('[data-screen-label="Sign in"]').first().waitFor({state:'visible',timeout:20000});
  await p.locator('input[type="password"]').first().fill('sampledeck');
  await p.getByRole('button',{name:/log in/i}).first().click();
  await p.locator('[data-screen-label="Projects home"]').first().waitFor({state:'visible',timeout:15000});
  await p.waitForTimeout(1200);
  const c=p.locator('[aria-label="Close getting started"]'); if(await c.count()&&await c.first().isVisible())await c.first().click({force:true});
  { const _w=p.locator('[data-screen-label="My work"]'); if(await _w.count()){ await p.locator('[data-project-open="0"]').first().click({force:true}); await p.waitForTimeout(700); } }   // the landing is My Work now; the project view is one row away

  const home=async()=>{ await p.locator('.lift-rail',{hasText:/^home/i}).first().click({force:true}); await p.waitForTimeout(800); };
  const menu=async()=>{ await p.locator('[aria-label="Account menu"]').first().click({force:true}); await p.waitForTimeout(300); };
  const cycle=async()=>{ await menu(); await p.getByRole('menuitem',{name:/^Acting as/}).first().click({force:true}); await p.waitForTimeout(600); };
  const settings=async()=>{ await menu(); await p.getByRole('menuitem',{name:/^settings$/i}).first().click({force:true}); await p.waitForTimeout(600); };
  const backHome=async()=>{ await p.getByRole('button',{name:/back to projects/i}).first().click({force:true}); await p.locator('[data-screen-label="Projects home"]').first().waitFor({state:'visible',timeout:8000}); await p.waitForTimeout(500); };   // Settings' desktop exit is a DS button; only the phone variant carries the aria-label
  { const _w=p.locator('[data-screen-label="My work"]'); if(await _w.count()){ await p.locator('[data-project-open="0"]').first().click({force:true}); await p.waitForTimeout(700); } }   // the landing is My Work now; the project view is one row away
  const openTakeoff=async()=>{ { const _w=p.locator('[data-screen-label="My work"]'); if(await _w.count()){ await p.locator('[data-project-open="0"]').first().click({force:true}); await p.waitForTimeout(700); } }   // Home and Settings may have left us on My Work
    await p.getByRole('tab',{name:/^drawings/i}).first().click({force:true}); await p.waitForTimeout(350);
    const h=await p.evaluateHandle(()=>[...document.querySelectorAll('[role="button"]')].find(el=>{const r=el.getBoundingClientRect();return r.height>=100&&r.height<=260&&r.width>150;}));
    await h.asElement().click({force:true}); await p.waitForTimeout(2200); };
  const queue=async()=>{ await p.locator('[data-tour="rail-flags"]').first().click({force:true}); await p.waitForTimeout(700); };
  const stats=async()=>{ const t=await p.locator('[data-review-stats]').first().innerText(); return +((t.match(/(\d+)\s+open/)||[0,NaN])[1]); };
  const rows=()=>p.locator('[data-mid][aria-label^="Review "]');
  const chipText=async()=>clean(await p.locator('[data-role-chip]').first().innerText().catch(()=>''));
  const settingsTabs=async()=>(await p.locator('[role="tablist"][aria-label="Settings"] [role="tab"]').allInnerTexts()).map(clean);

  // ---- Estimating manager: the Overview names the project's members
  const members=()=>p.locator('[data-screen-label="Project members"]');
  ok(await members().count()===1, 'the Overview carries a project members strip');
  const mText=clean(await members().first().innerText());
  ok(/Marcus Chen/.test(mText)&&/Reviewer/.test(mText)&&/Estimating manager/.test(mText), 'members show name and role, external included');
  ok(/Estimating manager · King Steel/.test(clean(await (await menu(), p.locator('[role="menu"]').first().innerText()))), 'the account menu shows the role');
  await p.keyboard.press('Escape'); await p.waitForTimeout(200);

  // ---- People & access, as the manager
  await settings();
  const tabs=await settingsTabs();
  ok(tabs.length>=8 && tabs.includes('People & access'), `a manager sees every Settings page (${tabs.length})`);
  await p.locator('[role="tablist"][aria-label="Settings"] [role="tab"]',{hasText:/people & access/i}).first().click({force:true}); await p.waitForTimeout(500);
  const sub=n=>p.locator('[role="tablist"][aria-label="People and access"] [role="tab"]',{hasText:n});
  ok(await p.locator('[data-person]').count()===7, 'seven people on the roster');
  ok(await p.locator('[data-screen-label="External collaborators"]').locator('text=/Expires Oct 30/').count()===1, 'one external collaborator with an expiry');
  await p.locator('select[aria-label="Role for Maya Chen"]').selectOption('Senior estimator'); await p.waitForTimeout(400);
  await sub(/check access/i).first().click({force:true}); await p.waitForTimeout(400);
  await p.locator('select[aria-label="Person"]').selectOption('u4'); await p.locator('select[aria-label="Project"]').selectOption('0'); await p.waitForTimeout(300);
  ok(clean(await p.locator('[data-access-cell="Takeoff"]').innerText())==='full', 'a role change shows in the effective-permission viewer');
  await sub(/^people$/i).first().click({force:true}); await p.waitForTimeout(300);
  await p.locator('select[aria-label="Role for Maya Chen"]').selectOption('Reviewer'); await p.waitForTimeout(300);
  await sub(/check access/i).first().click({force:true}); await p.waitForTimeout(300);
  ok(clean(await p.locator('[data-access-cell="Takeoff"]').innerText())==='resolve' && /Role · Reviewer/.test(clean(await p.locator('[data-screen-label="Check access"]').innerText())), 'the viewer names the source of each permission');
  await p.locator('select[aria-label="Person"]').selectOption('u6'); await p.locator('select[aria-label="Project"]').selectOption('0'); await p.waitForTimeout(300);
  ok(clean(await p.locator('[data-access-cell="Takeoff"]').innerText())==='view' && /Not a member/.test(clean(await p.locator('[data-screen-label="Check access"]').innerText())), 'an Estimator off a project is narrowed to view, and the viewer says why');
  await sub(/roles/i).first().click({force:true}); await p.waitForTimeout(400);
  ok(await p.locator('[data-role-row]').count()===8, 'eight roles in the matrix');
  await p.locator('[data-role-row]').first().waitFor({state:'visible',timeout:8000});
  await p.locator('[data-role-row="Reviewer"]').getByRole('button',{name:/clone/i}).first().click({force:true}); await p.waitForTimeout(400);
  ok(await p.locator('[data-role-row="Copy of Reviewer"]').count()===1, 'a role can be cloned');
  await sub(/teams/i).first().click({force:true}); await p.waitForTimeout(400);
  ok(await p.locator('[data-screen-label="Teams"] > div').count()===4, 'four teams with leads');
  await p.locator('select[aria-label="Add a person to Project management"]').selectOption('u6'); await p.waitForTimeout(400);
  ok(/Sam Okafor/.test(clean(await p.locator('[data-screen-label="Teams"] > div',{hasText:/Project management/}).innerText())), 'a person can be added to a team');
  await sub(/companies/i).first().click({force:true}); await p.waitForTimeout(400);
  ok(await p.locator('[data-company]').count()===5, 'five companies');
  await p.locator('input[aria-label="New company name"]').fill('ABC Construction Ltd'); await p.getByRole('button',{name:/add company/i}).first().click({force:true}); await p.waitForTimeout(400);
  ok(await p.locator('[data-company-dup]').count()===1 && /ABC Construction/.test(clean(await p.locator('[data-company-dup]').innerText())) && await p.locator('[data-company]').count()===5, 'a near-duplicate company is caught before it is added');
  await p.getByRole('button',{name:/add anyway/i}).first().click({force:true}); await p.waitForTimeout(400);
  ok(await p.locator('[data-company]').count()===6, 'Add anyway adds it');
  await p.locator('[data-company="Vigilant Engineering"]').getByRole('button',{name:/invite contacts/i}).first().click({force:true}); await p.waitForTimeout(500);
  const emails=await p.locator('input[aria-label="Emails to invite"]').inputValue();
  ok(/anovak@vigilant-eng.com/.test(emails) && await p.locator('select[aria-label="Invitation role"]').inputValue()==='External collaborator', 'inviting a company loads its contacts as external collaborators');
  await p.locator('input[aria-label="Emails to invite"]').fill('k.chen@kingsteel.com; not-an-email; r.diaz@kingsteel.com, Reviewer, pm');
  await p.locator('select[aria-label="Invitation role"]').selectOption('Estimator');
  const before=await p.locator('[data-invite]').count();
  await p.getByRole('button',{name:/send invitations/i}).first().click({force:true}); await p.waitForTimeout(600);
  ok(await p.locator('[data-invite]').count()===before+2, `CSV rows become pending invitations, bad lines are skipped (${before} → ${await p.locator('[data-invite]').count()})`);
  ok(/Reviewer/.test(clean(await p.locator('[data-invite="r.diaz@kingsteel.com"]').innerText())), 'a CSV row carries its own role');
  await p.locator('[data-invite="k.chen@kingsteel.com"]').getByRole('button',{name:/revoke/i}).first().click({force:true}); await p.waitForTimeout(400);
  ok(await p.locator('[data-invite]').count()===before+1, 'an invitation can be revoked');
  await sub(/^people$/i).first().click({force:true}); await p.waitForTimeout(300);
  await p.locator('[data-screen-label="External collaborators"]').getByRole('button',{name:/revoke/i}).first().click({force:true}); await p.waitForTimeout(500);
  ok(await p.locator('[data-screen-label="External collaborators"]').locator('text=/Expires/').count()===0, 'external access can be revoked');
  await p.locator('[role="tablist"][aria-label="Settings"] [role="tab"]',{hasText:/notifications/i}).first().click({force:true}); await p.waitForTimeout(400);
  ok(await p.locator('[data-screen-label="Notifications"] label').count()>=14, 'notification classes follow P54');
  ok(await p.locator('text=/by default for Estimating manager/').count()>=1, 'defaults are stated per role');
  await backHome();
  ok(await members().count()===1 && !/Marcus Chen/.test(clean(await members().first().innerText())), 'the Overview no longer lists the revoked collaborator');
  await openTakeoff();
  ok(await chipText()==='', 'a manager has full access and no chip');
  await queue();
  const chipsMgr=await p.locator('.lift-chip').count();
  ok(chipsMgr>=1, `a manager sees proposal chips (${chipsMgr})`);
  await home();

  // ---- Estimator: edits, no admin pages
  await cycle();
  await settings();
  const tabsEst=await settingsTabs();
  ok(tabsEst.length===2, `an Estimator sees only Profile and Notifications (${tabsEst.join(' · ')})`);
  await backHome();
  await openTakeoff();
  ok(await chipText()==='', 'an Estimator on their own project has no chip');
  await p.locator('[data-tour="rail-quantities"]').first().click({force:true}); await p.waitForTimeout(600);
  ok(await p.locator('input.lift-cell:not([disabled])').count()>0, 'an Estimator edits cells');
  await home();

  // ---- Reviewer: resolve, never edit
  await cycle();
  await openTakeoff();
  ok(/Reviewer · resolve only/.test(await chipText()), `workspace names the acting role (${await chipText()})`);
  await queue();
  ok(await p.locator('.lift-chip').count()===0, 'a Reviewer sees no proposal chips');
  ok(await p.locator('[title$="(Y)"]').count()>=1 && await p.locator('[title$="(N)"]').count()>=1, 'a Reviewer keeps confirm and reject');   // the runtime drops these buttons' two-binding aria-label; the title survives
  ok(await p.getByRole('button',{name:/^Accept \d+ suggestion/}).count()===0, 'no group accept for a Reviewer');
  const r0=await stats();
  await rows().first().click({position:{x:40,y:12},force:true}); await p.waitForTimeout(400);
  await p.keyboard.press('y'); await p.waitForTimeout(600);
  ok(await stats()===r0-1, `Y still resolves for a Reviewer (${r0} → ${await stats()})`);
  await p.locator('[data-tour="rail-quantities"]').first().click({force:true}); await p.waitForTimeout(700);
  ok(await p.locator('input.lift-cell:not([disabled]),select.lift-cell-sel').count()===0, 'Quantities cells are read-only for a Reviewer');
  ok(await p.locator('[title="Add a member by clicking two points"]').count()===0, 'no Add member for a Reviewer');
  await p.locator('[data-mid]').first().locator('td').nth(1).click({force:true}); await p.waitForTimeout(600);
  ok(await p.locator('.lift-mcard').count()===1 && await p.locator('.lift-mcard').getByRole('button',{name:/move \/ resize/i}).count()===0, 'the member card opens without Move or Delete');
  ok(await p.locator('.lift-mcard .lift-chip').count()===0, 'no suggestion chip on the card for a Reviewer');
  await p.locator('[data-tour="rail-pricing"]').first().click({force:true}); await p.waitForTimeout(600);
  const rateInputs=await p.locator('input[aria-label^="Material rate"]').count(), rateLocked=await p.locator('input[aria-label^="Material rate"]:disabled').count();
  ok(rateInputs>0&&rateLocked===rateInputs, `rates are visible but locked for a Reviewer (${rateLocked}/${rateInputs})`);
  ok(await p.locator('[aria-label="Priced bill of materials, scrolls sideways"]').count()===1, 'a Reviewer sees priced lines');
  await p.locator('[data-tour="rail-export"]').first().click({force:true}); await p.waitForTimeout(600);
  ok(await p.getByRole('button',{name:/export bom/i}).count()>=1 && await p.getByRole('button',{name:/share view-only link/i}).count()===0, 'a Reviewer exports but cannot share');
  await home();

  // ---- Project manager: revisions, totals, exports and share; no resolving
  await cycle();
  await openTakeoff();
  ok(/Project manager · read-only/.test(await chipText()), `chip says read-only (${await chipText()})`);
  await queue();
  ok(await p.locator('[title$="(Y)"]').count()===0, 'no review actions for a Project manager');
  const p0=await stats();
  await rows().first().click({position:{x:40,y:12},force:true}); await p.waitForTimeout(400);
  await p.keyboard.press('y'); await p.waitForTimeout(500);
  ok(await stats()===p0 && await p.locator('text=/Read-only as Project manager/').count()>=1, 'Y is refused with an explanation');
  ok(await p.locator('[data-tour="rail-delta"]').count()===1, 'the Revision panel stays available');
  await p.locator('[data-tour="rail-pricing"]').first().click({force:true}); await p.waitForTimeout(600);
  ok(await p.locator('[aria-label="Priced bill of materials, scrolls sideways"]').count()===0 && await p.locator('input[aria-label^="Material rate"]').count()===0, 'a Project manager sees totals, not rates or lines');
  await p.locator('[data-tour="rail-export"]').first().click({force:true}); await p.waitForTimeout(600);
  ok(await p.getByRole('button',{name:/share view-only link/i}).count()>=1 && await p.getByRole('button',{name:/export bom/i}).count()>=1, 'a Project manager can share and export');
  await p.locator('.lift-rail',{hasText:/assistant/i}).first().click({force:true}); await p.waitForTimeout(900);
  const panel=p.locator('[data-screen-label="Assistant panel"]');
  await panel.getByRole('tab',{name:/^ask$/i}).first().click({force:true}); await p.waitForTimeout(300);
  await panel.getByRole('radio').nth(1).click({force:true}); await p.waitForTimeout(300);
  await panel.getByRole('button',{name:/most like this one/i}).first().click({force:true}); await p.waitForTimeout(1300);
  const acts=(await panel.locator('[data-ask-actions] [role="button"]').allInnerTexts()).map(clean);
  ok(acts.length>=1 && !acts.some(a=>/Attach/.test(a)) && acts.some(a=>/Open as view/.test(a)), `Ask LIFT proposes no edits to a Project manager (${acts.join(' · ')})`);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await home();

  // ---- Executive: no takeoff
  await cycle();
  { const _w=p.locator('[data-screen-label="My work"]'); if(await _w.count()){ await p.locator('[data-project-open="0"]').first().click({force:true}); await p.waitForTimeout(700); } }   // the landing is My Work now; the project view is one row away
  await p.getByRole('tab',{name:/^drawings/i}).first().click({force:true}); await p.waitForTimeout(350);
  const hh=await p.evaluateHandle(()=>[...document.querySelectorAll('[role="button"]')].find(el=>{const r=el.getBoundingClientRect();return r.height>=100&&r.height<=260&&r.width>150;}));
  await hh.asElement().click({force:true}); await p.waitForTimeout(800);
  ok(await p.locator('[data-screen-label="Confirm Detection"]').first().isVisible().catch(()=>false)===false && await p.locator('text=/No takeoff access as Executive/').count()>=1, 'an Executive is kept out of the takeoff, and told why');

  // ---- back to the manager
  await cycle();
  await openTakeoff();
  ok(await chipText()==='' && await p.locator('[data-screen-label="Confirm Detection"]').first().isVisible(), 'the cycle returns to the manager with full access');

  ok(errs.length===0, 'no page errors'+(errs.length?': '+errs[0].slice(0,120):''));
  await b.close(); srv.kill();
  if(fails.length){ console.log('\nFAILED '+fails.length); process.exit(1); }
  console.log('\nall green');
})().catch(e=>{console.error('  ✗ threw:',e.message.split('\n')[0]);srv.kill();process.exit(1)});
