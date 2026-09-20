/* Filtered-out members must stay on the drawing as inert ghosts, not vanish.
   So the test is the opposite of filt.js: the total drawn count must NOT move
   when a filter is applied - only the split between live and ghost. */
const {spawn}=require('child_process');
const ROOT=__dirname,PORT=8961,OUT=process.argv[2];  // optional: a directory for screenshots
const {chromium}=require('/Users/rbabiarz/.npm/_npx/361ceb562f3b3235/node_modules/playwright-core');
const srv=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1'],{cwd:ROOT,stdio:'ignore'});
const fails=[]; const ok=(c,m)=>{if(!c)fails.push(m);console.log((c?'  ✓ ':'  ✗ ')+m)};
const KNOWN=/\{\{ |Expected (number|length)/;

const snap=p=>p.evaluate(()=>{
  const svg=document.querySelector('svg[role="img"]'); if(!svg)return null;
  const live=[...svg.querySelectorAll('g[role="button"]')];
  const gh  =[...svg.querySelectorAll('g[role="presentation"]')];
  const colL=[...svg.querySelectorAll('rect[role="button"]')];
  const colG=[...svg.querySelectorAll('rect[role="presentation"]')];
  const inert=gh.concat(colG).every(e=>getComputedStyle(e).pointerEvents==='none'&&e.tabIndex===-1);
  const labelled=gh.filter(e=>e.querySelector('text')).length;
  const hit=gh.map(e=>e.querySelector('line')).filter(Boolean).map(l=>l.getAttribute('stroke-width'));
  return {rows:document.querySelectorAll('[data-mid]').length,
    live:live.length, ghost:gh.length, colLive:colL.length, colGhost:colG.length,
    inert, labelled, fatHit:hit.filter(w=>w!=='0').length,
    footer:(()=>{const e=[...document.querySelectorAll('div')].filter(x=>/· scale /.test(x.textContent||''));
      const c=e.length?e[e.length-1]:null;
      return c?(c.parentElement||c).textContent.replace(/\s+/g,' ').trim():null})(),
    chip:(()=>{const c=[...document.querySelectorAll('div')].find(x=>/^\d+ of \d+ match/.test((x.textContent||'').trim()));
      return c?{text:c.textContent.trim(), clipped:c.scrollWidth>c.clientWidth+1}:null})(),
    aria:svg.getAttribute('aria-label')};
});
const meshes=p=>p.evaluate(()=>{const st=document.querySelector('three-d-stage');
  const g=st&&st._scene&&st._scene.getObjectByName&&st._scene.getObjectByName('takeoff'); if(!g)return null;
  const kids=g.children.filter(c=>!c.userData.static);
  return {total:kids.length, ghost:kids.filter(c=>c.userData.ghost).length,
    ghostTypes:[...new Set(kids.filter(c=>c.userData.ghost).map(c=>c.name.split('_')[0]))].sort(),
    ghostTransparent:kids.filter(c=>c.userData.ghost).every(c=>c.material&&c.material.transparent&&c.material.opacity<.3),
    sharedMat:new Set(kids.filter(c=>c.userData.ghost).map(c=>c.material.uuid)).size};
});

(async()=>{
  await new Promise(r=>setTimeout(r,1700));
  const b=await chromium.launch({headless:true});
  const p=await (await b.newContext({viewport:{width:1600,height:1000},deviceScaleFactor:1})).newPage();
  const errs=[]; p.on('pageerror',e=>{if(!KNOWN.test(e.message))errs.push(e.message)});
  p.on('console',m=>{if(m.type()==='error'&&!KNOWN.test(m.text()))errs.push(m.text())});
  await p.goto(`http://127.0.0.1:${PORT}/LIFT_Sample_v4.dc.html`,{waitUntil:'domcontentloaded'});
  await p.locator('[data-screen-label="Sign in"]').first().waitFor({state:'visible',timeout:20000});
  await p.locator('input[type="password"]').first().fill('sampledeck');
  await p.getByRole('button',{name:/log in/i}).first().click();
  await p.locator('[data-screen-label="Projects home"]').first().waitFor({state:'visible',timeout:15000});
  await p.waitForTimeout(1600);
  const c=p.locator('[aria-label="Close getting started"]');
  if(await c.count()&&await c.first().isVisible())await c.first().click({force:true});
  await p.waitForTimeout(600);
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

  const base=await snap(p);
  console.log('    baseline:',JSON.stringify(base));
  ok(base&&base.live>0,'drawing populated to start');
  ok(base.ghost===0&&base.colGhost===0,`nothing is ghosted before a filter is set (${base.ghost} + ${base.colGhost})`);

  const box=p.locator('input[placeholder*="Label, member no"]').first();
  await box.fill('W18x35'); await p.waitForTimeout(1000);
  const q=await snap(p);
  console.log('    search W18x35:',JSON.stringify(q));
  ok(q.rows<base.rows&&q.rows>0,`the table still hides non-matches (${base.rows} -> ${q.rows} rows)`);
  ok(q.live<base.live&&q.live>0,`the drawing emphasises only matches (${base.live} -> ${q.live})`);
  ok(q.live+q.ghost===base.live+base.ghost,`nothing left the drawing: ${q.live} live + ${q.ghost} ghost = ${base.live}`);
  ok(q.colLive+q.colGhost===base.colLive+base.colGhost,`nor left the column layer: ${q.colLive} + ${q.colGhost} = ${base.colLive+base.colGhost}`);
  ok(q.ghost>0,`there are ghosts to look at (${q.ghost})`);
  ok(q.inert,'every ghost is pointer-events:none and out of the tab order');
  ok(q.labelled===0,`no ghost carries a label chip (${q.labelled})`);
  ok(q.fatHit===0,`no ghost keeps its 14px click target (${q.fatHit})`);
  ok(q.chip&&/^\d+ of \d+ match · the rest are ghosted$/.test(q.chip.text),`the band explains the ghosts: "${q.chip&&q.chip.text}"`);
  ok(q.chip&&!q.chip.clipped,'that chip is never the one that gets clipped');
  ok(/· scale /.test(q.footer||''),`and the sheet and scale still read: "${q.footer}"`);
  ok(/the rest are drawn as ghosts/.test(q.aria||''),`the same fact reaches a screen reader: "${q.aria}"`);

  

  // A ghost must not be clickable even when the pointer is right on it.
  const hitGhost=await p.evaluate(()=>{const g=document.querySelector('svg[role="img"] g[role="presentation"]');
    if(!g)return null; const l=g.querySelectorAll('line')[1]; const r=l.getBoundingClientRect();
    const el=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
    return el?(el.closest('g[role="presentation"]')?'ghost':'something else'):'nothing'});
  ok(hitGhost!=='ghost',`clicking a ghost line lands on ${hitGhost}, not the ghost`);

  // --- 3D
  await p.locator('[role="tab"]').filter({hasText:/^3D$/}).first().click({force:true});
  await p.waitForTimeout(4500);
  const m1=await meshes(p);
  console.log('    3D filtered:',JSON.stringify(m1));
  if(OUT) await p.screenshot({path:`${OUT}/ghost-3d.png`});
  await box.fill(''); await p.waitForTimeout(4500);
  const m2=await meshes(p);
  console.log('    3D unfiltered:',JSON.stringify(m2));
  ok(m1&&m2,'could read the 3D group both times');
  ok(m1.total===m2.total,`the model keeps every member under a filter (${m1.total} = ${m2.total})`);
  ok(m2.ghostTypes.join()==='cfs',`with no filter, the only 3D ghosts are the out-of-scope CFS (${m2.ghost}: ${m2.ghostTypes.join()||'none'})`);
  ok(m1.ghost>m2.ghost&&m1.ghost>50,`a filter ghosts the rest of the model (${m2.ghost} -> ${m1.ghost})`);
  ok(m1.ghostTransparent,'every 3D ghost is transparent and faint');
  ok(m1.sharedMat===1,`all ${m1.ghost} ghosts share one material (${m1.sharedMat} distinct)`);


  /* The squeeze and the two sheet colours. The chip must not be the thing that
     gets clipped, and the ghost must stay subordinate whether the sheet under
     it is the light scan or the dark canvas. */
  await p.locator('[role="tab"]').filter({hasText:/^2D$/}).first().click({force:true});
  await p.waitForTimeout(900);
  await box.fill('W18x35'); await p.waitForTimeout(1000);
  await p.setViewportSize({width:1280,height:900}); await p.waitForTimeout(1000);
  const nar=await snap(p);
  ok(nar.chip&&!nar.chip.clipped,`chip survives a narrow canvas: "${nar.chip&&nar.chip.text}"`);
  await p.locator('[aria-label="Switch to dark mode"]').first().click({force:true});
  await p.waitForTimeout(1000);
  const dk=await snap(p);
  ok(dk.live===nar.live&&dk.ghost===nar.ghost,`dark theme ghosts the same members (${dk.live} live / ${dk.ghost} ghost)`);

  ok(errs.length===0,'no page errors'+(errs.length?': '+errs.slice(0,3).join(' | '):''));
  await b.close(); srv.kill();
  console.log(fails.length?'\nFAILED '+fails.length:'\nall '+'green');
  process.exit(fails.length?1:0);
})().catch(e=>{console.error(e);srv.kill();process.exit(1)});
