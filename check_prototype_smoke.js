const {spawn}=require('child_process');
const ROOT=__dirname,PORT=8965;
const {chromium}=require('/Users/rbabiarz/.npm/_npx/361ceb562f3b3235/node_modules/playwright-core');
const srv=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1'],{cwd:ROOT,stdio:'ignore'});
const fails=[]; const ok=(c,m)=>{if(!c)fails.push(m);console.log((c?'  ✓ ':'  ✗ ')+m)};
const KNOWN=/\{\{ |Expected (number|length)/;
(async()=>{
  await new Promise(r=>setTimeout(r,1700));
  const b=await chromium.launch({headless:true});
  const p=await (await b.newContext({viewport:{width:1440,height:950}})).newPage();
  const errs=[]; p.on('pageerror',e=>{if(!KNOWN.test(e.message))errs.push(e.message)});
  p.on('console',m=>{if(m.type()==='error'&&!KNOWN.test(m.text()))errs.push(m.text())});
  await p.goto(`http://127.0.0.1:${PORT}/LIFT_Sample_v4.dc.html`,{waitUntil:'domcontentloaded'});
  await p.locator('[data-screen-label="Sign in"]').first().waitFor({state:'visible',timeout:20000});
  { const items=(await p.locator('[data-login-new] li').allInnerTexts()).map(t=>t.replace(/\s+/g,' ').trim());
    ok(items.length===5&&/^My Work and the Projects table\./.test(items[0])&&/^A review queue by reason\./.test(items[1])&&/^Revision Intelligence\./.test(items[2])&&/^Institutional memory\./.test(items[3])&&/^Runs, agents and the team\./.test(items[4]),`the sign-in screen lists the five things v4 is adding (${items.length})`);
    const head=(await p.locator('[data-login-new]').first().innerText()).replace(/\s+/g,' ');
    ok(/Work in progress/i.test(head)&&/Since v3/.test(head)&&/what v4 is adding/.test(head)&&!/v2/.test(head),'and says they are work in progress since v3, the version that is live'); }
  await p.locator('input[type="password"]').first().fill('sampledeck');
  await p.getByRole('button',{name:/log in/i}).first().click();
  await p.locator('[data-screen-label="Projects home"]').first().waitFor({state:'visible',timeout:15000});
  await p.waitForTimeout(1600);
  const c=p.locator('[aria-label="Close getting started"]');
  if(await c.count()&&await c.first().isVisible())await c.first().click({force:true});
  await p.waitForTimeout(700);
  ok(true,'signs in');
  // project status tabs (committed work) — the classic list is an opt-out on the table now (P61.1)
  await p.locator('[data-nav="projects"]').first().click({force:true}); await p.waitForTimeout(500);
  await p.locator('[aria-label="Classic cards"]').click({force:true}); await p.waitForTimeout(600);   // the box leaves with the table
  const tabs=await p.evaluate(()=>[...document.querySelectorAll('[aria-label="Project status"] [role="tab"]')].map(e=>e.textContent.replace(/\s+/g,' ').trim()));
  ok(tabs.length===2&&/Active/.test(tabs[0]),`project tabs intact: ${JSON.stringify(tabs)}`);
  await p.locator('[data-table-view]').first().click({force:true}); await p.waitForTimeout(400);
  await p.locator('[data-nav="work"]').first().click({force:true}); await p.waitForTimeout(400);
  // settings loading stays in the pane (committed work)
  await p.locator('[aria-label="Account menu"]').first().click({force:true}); await p.waitForTimeout(400);
  await p.getByRole('menuitem',{name:'Settings'}).first().click({force:true});
  await p.locator('[data-screen-label="Settings"]').first().waitFor({state:'visible',timeout:8000});
  await p.waitForTimeout(800);
  const side=await p.evaluate(()=>{const t=document.querySelector('[role="tablist"][aria-label="Settings"]');
    return t?Math.round(t.getBoundingClientRect().right):null});
  ok(side!==null,'settings sidebar is still a tablist');
  await p.evaluate(()=>{window.__s=[];new MutationObserver(()=>{const k=document.querySelector('.lift-skel');
    if(k)window.__s.push(Math.round(k.getBoundingClientRect().left))}).observe(document.body,{childList:true,subtree:true})});
  await p.locator('[role="tablist"][aria-label="Settings"] [role="tab"]').filter({hasText:/^Integrations$/}).first().click({force:true});
  await p.waitForTimeout(700);
  const lefts=await p.evaluate(()=>window.__s);
  ok(lefts.length>0&&lefts.every(l=>l>=side-2),`settings loading stays right of the sidebar (${JSON.stringify(lefts)})`);
  // back to the workspace: header spacing + download
  await p.locator('[role="button"]').filter({hasText:/Back to projects/i}).first().click({force:true});
  await p.locator('[data-screen-label="Projects home"]').first().waitFor({state:'visible',timeout:8000});
  await p.waitForTimeout(800);
  let card=p.locator('[role="button"]').filter({hasText:'S2 Framing Set'}).first();
  { const _w=p.locator('[data-screen-label="My work"]'); if(await _w.count()){ await p.locator('[data-project-open="0"]').first().click({force:true}); await p.waitForTimeout(700); } }   // the landing is My Work now; the project view is one row away
  { const _t=p.getByRole('tab',{name:/^drawings/i}); if(await _t.count()) await _t.first().click({force:true}); await p.waitForTimeout(350); }   // Overview is the landing now; the takeoff card lives on Drawings
  if(!(await card.count())){const h=await p.evaluateHandle(()=>[...document.querySelectorAll('[role="button"]')]
    .find(el=>{const r=el.getBoundingClientRect();return r.height>=100&&r.height<=220&&r.width>150}));
    await h.asElement().click({force:true});} else await card.click({force:true});
  await p.locator('[data-screen-label="Confirm Detection"]').first().waitFor({state:'visible',timeout:15000});
  await p.waitForTimeout(2500);
  const t=p.getByRole('dialog',{name:'Guided tour'});
  if(await t.count()){const s=t.getByRole('button',{name:/^skip$/i});if(await s.count())await s.first().click({force:true})}
  await p.waitForTimeout(1200);
  const row=await p.evaluate(()=>{
    // The control row is the wrapping row that holds the 2D/3D switch. Finding
    // it by counting children broke the moment a control left the row.
    const sw=document.querySelector('[role="tablist"][aria-label="View"]');
    const r=sw&&sw.parentElement; if(!r||getComputedStyle(r).flexWrap!=='wrap') return null;
    // Only in-flow controls of control height take part: an absolutely placed
    // child or the 20px legend would fake a negative gap.
    const kids=[...r.children].filter(k=>{const cs=getComputedStyle(k); return cs.position!=='absolute'&&k.getBoundingClientRect().height>=24});
    const tops=[...new Set(kids.map(k=>Math.round(k.getBoundingClientRect().top)))].sort((a,b)=>a-b);
    const gaps=[]; for(let i=1;i<tops.length;i++) gaps.push(tops[i]-tops[i-1]-32);
    return {gaps, alignContent:getComputedStyle(r).alignContent};});
  ok(row&&row.gaps.every(g=>g<=16),`control rows use the declared 14px gap: ${JSON.stringify(row&&row.gaps)}`);
  const bc=await p.evaluate(()=>{const e=[...document.querySelectorAll('div')].find(x=>/Riverside Distribution Center/.test(x.textContent)&&getComputedStyle(x).display==='flex'&&x.children.length>=4);
    return e?{clipped:e.scrollWidth>e.clientWidth+1,text:e.textContent.replace(/\s+/g,' ').trim()}:null});
  ok(bc&&!bc.clipped&&/vs v2/.test(bc.text),`breadcrumb shows in full: "${bc&&bc.text}"`);
  // the bid chip now rides the title line and still routes to the first blocker
  const chip=await p.evaluate(()=>{
    const c=document.querySelector('.lift-bidchip');
    const t=[...document.querySelectorAll('div')].find(x=>x.children.length===0&&x.textContent.trim()==='Confirm detection');
    if(!c||!t) return null;
    const a=c.getBoundingClientRect(), b=t.getBoundingClientRect();
    return {text:c.textContent.trim(), cy:Math.round(a.top+a.height/2), tcy:Math.round(b.top+b.height/2),
            afterTitle:a.left>=b.right-1, gap:Math.round(a.left-b.right),
            sameLine:Math.abs((a.top+a.height/2)-(b.top+b.height/2))<20,
            inControlRow:!!c.closest('[style*="flex-wrap"]')&&!c.closest('div')};
  });
  console.log('    chip:',JSON.stringify(chip));
  ok(chip&&chip.sameLine,`bid chip is on the Confirm detection line (${chip&&chip.cy} vs ${chip&&chip.tcy})`);
  ok(chip&&chip.afterTitle,`it sits after the title, ${chip&&chip.gap}px along`);
  ok(chip&&/bid-ready/i.test(chip.text),`it still reads its state: "${chip&&chip.text}"`);
  await p.locator('.lift-bidchip').first().click({force:true});
  await p.waitForTimeout(900);
  const opened=await p.evaluate(()=>[...document.querySelectorAll('*')].some(e=>e.children.length===0&&/^Review queue$/.test((e.textContent||'').trim())));
  ok(opened,'clicking it still opens the first blocker (Review queue)');
  ok(errs.length===0,`no page errors${errs.length?' ('+errs[0].slice(0,100)+')':''}`);
  await b.close(); srv.kill();
  if(fails.length){console.error('\nFAILED:\n'+fails.join('\n'));process.exit(1)}
  console.log('\nsmoke passed');
})().catch(e=>{console.error(e);srv.kill();process.exit(1)});
