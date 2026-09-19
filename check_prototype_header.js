/* The workspace bar: one row from the rail to the right edge that holds every
   control narrowing or restyling what you see, and the single type control
   that replaced the tab strip and the All-types select. Pass a directory as
   the first argument to also write three screenshots there. */
const {spawn}=require('child_process');
const ROOT=__dirname,PORT=8967,OUT=process.argv[2];  // optional: a directory for screenshots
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
  await p.goto(`http://127.0.0.1:${PORT}/LIFT_Sample_v3.dc.html`,{waitUntil:'domcontentloaded'});
  await p.locator('[data-screen-label="Sign in"]').first().waitFor({state:'visible',timeout:20000});
  await p.locator('input[type="password"]').first().fill('sampledeck');
  await p.getByRole('button',{name:/log in/i}).first().click();
  await p.locator('[data-screen-label="Projects home"]').first().waitFor({state:'visible',timeout:15000});
  await p.waitForTimeout(1600);
  const c=p.locator('[aria-label="Close getting started"]');
  if(await c.count()&&await c.first().isVisible())await c.first().click({force:true});
  await p.waitForTimeout(600);
  let card=p.locator('[role="button"]').filter({hasText:'S2 Framing Set'}).first();
  if(!(await card.count())){const h=await p.evaluateHandle(()=>[...document.querySelectorAll('[role="button"]')]
    .find(el=>{const r=el.getBoundingClientRect();return r.height>=100&&r.height<=220&&r.width>150}));
    await h.asElement().click({force:true});} else await card.click({force:true});
  await p.locator('[data-screen-label="Confirm Detection"]').first().waitFor({state:'visible',timeout:15000});
  await p.waitForTimeout(2500);
  const t=p.getByRole('dialog',{name:'Guided tour'});
  if(await t.count()){const s=t.getByRole('button',{name:/^skip$/i});if(await s.count())await s.first().click({force:true})}
  await p.waitForTimeout(1200);


  const S=async f=>{if(!OUT)return;await p.mouse.move(1599,1);await p.screenshot({path:`${OUT}/${f}`});};
  await S('hdr-1600.png');
  await p.setViewportSize({width:1280,height:900}); await p.waitForTimeout(900); await S('hdr-1280.png');
  await p.locator('[aria-label="Switch to dark mode"]').first().click({force:true}); await p.waitForTimeout(900); await S('hdr-1280-dark.png');
  await p.locator('[aria-label="Switch to light mode"]').first().click({force:true}); await p.waitForTimeout(600);
  await p.setViewportSize({width:1600,height:1000}); await p.waitForTimeout(900);

  // ---- semantics of the one type control
  const st=()=>p.evaluate(()=>{const sel=document.querySelector('select[aria-label="Member type"]');
    const svg=document.querySelector('svg[role="img"]');
    const chip=[...document.querySelectorAll('div')].find(x=>/^\d+ of \d+ match/.test((x.textContent||'').trim()));
    return {type:sel&&sel.value, opts:sel?[...sel.options].map(o=>o.text):null, rows:document.querySelectorAll('[data-mid]').length,
      live:svg?svg.querySelectorAll('g[role="button"]').length:null, ghost:svg?svg.querySelectorAll('g[role="presentation"]').length:null,
      chip:chip?chip.textContent.trim():null, bar:!!document.querySelector('[role="toolbar"][aria-label="Filters and view"]'),
      tabs:document.querySelectorAll('[role="tablist"][aria-label="Member type"]').length}});
  const s1=await st(); console.log('    landing:',JSON.stringify(s1));
  ok(s1.bar,'the workspace bar exists');
  ok(s1.tabs===0,'the member-type tab strip is gone');
  ok(s1.type==='all'&&s1.rows===106,`landing is All types and the table shows everything (${s1.rows} rows)`);
  ok(s1.opts&&/^All types · \d+$/.test(s1.opts[0])&&s1.opts.some(o=>/^Beams · \d+$/.test(o)),`type options carry counts: ${s1.opts&&s1.opts.slice(0,3).join(' | ')}`);
  ok(s1.opts&&!s1.opts.some(o=>/Grids|Cold-formed|CFS/.test(o)),`no Grids option, and CFS hidden while its chip is off: ${s1.opts&&s1.opts.join(', ')}`);
  await p.selectOption('select[aria-label="Member type"]','beam'); await p.waitForTimeout(900);
  const s2=await st(); console.log('    beams:',JSON.stringify(s2));
  ok(s2.rows===65,`Beams narrows the table to the 65 beams (${s2.rows})`);
  ok(s2.ghost>0&&s2.live<s1.live,`and ghosts the other types on the drawing (${s2.live} live, ${s2.ghost} ghost)`);
  ok(/^65 of 106 match/.test(s2.chip||''),`the band says so: "${s2.chip}"`);
  ok((await p.evaluate(()=>[...document.querySelectorAll('[role="button"]')].some(e=>/^\+ BEAM$/.test(e.textContent.trim())))),'the add button follows the type (+ BEAM)');
  await p.selectOption('select[aria-label="Member type"]','misc'); await p.waitForTimeout(900);
  const s3=await st(); ok(s3.rows===4,`Misc metals -> 4 rows (${s3.rows})`);
  // turn the Misc scope chip off while filtered into it
  await p.locator('[aria-label^="Scope,"]').first().click({force:true}); await p.waitForTimeout(500);
  await p.locator('[role="menu"][aria-label="Scope"] label').filter({hasText:'Misc'}).locator('input').first().click({force:true}); await p.waitForTimeout(900);
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  const s4=await st(); console.log('    misc chip off:',JSON.stringify({type:s4.type,rows:s4.rows,opts:s4.opts}));
  ok(s4.type==='all',`a chip going off resets a type filter that pointed into it (now "${s4.type}")`);
  ok(s4.opts&&!s4.opts.some(o=>/Misc/.test(o)),'and Misc leaves the type options');
  ok(s4.rows===102,`table back to everything in scope without misc (${s4.rows})`);

  // ---- the clear button: absent until there is something to clear
  await p.selectOption('select[aria-label="Member type"]','all'); await p.waitForTimeout(600);
  const X='[role="button"][aria-label="Clear search"]', IN='input[aria-label="Search members"]';
  ok(await p.locator(X).count()===0,'no clear button while the search is empty');
  await p.locator(IN).first().fill('W18x35'); await p.waitForTimeout(800);
  const x1=await p.evaluate(([X])=>{const e=document.querySelector(X); if(!e)return null; const r=e.getBoundingClientRect();
    const f=document.querySelector('input[aria-label="Search members"]').closest('.lift-search').getBoundingClientRect();
    return {w:r.width,h:r.height,rightInset:Math.round(f.right-r.right),insideField:r.left>f.left&&r.right<=f.right+1}},[X]);
  console.log('    clear button:',JSON.stringify(x1));
  ok(x1&&x1.insideField&&x1.rightInset<14,`it appears inside the field, on the right (${x1&&x1.rightInset}px from the edge)`);
  ok((await st()).rows===6,'the search is in effect before clearing (6 rows)');
  await p.locator(X).first().click(); await p.waitForTimeout(800);
  const after=await p.evaluate(([X,IN])=>({x:!!document.querySelector(X), value:document.querySelector(IN).value, focused:document.activeElement===document.querySelector(IN)}),[X,IN]);
  ok(after.value==='','clearing empties the field');
  ok(!after.x,'and the clear button goes away');
  ok(after.focused,'and focus is back in the field for the next search');
  ok((await st()).rows===102,`the table is back to everything in scope (${(await st()).rows})`);
  ok(errs.length===0,'no page errors'+(errs.length?': '+errs.slice(0,2).join(' | '):''));
  await b.close(); srv.kill();
  console.log(fails.length?'\nFAILED '+fails.length:'\nall green'); process.exit(fails.length?1:0);
})().catch(e=>{console.error(e);srv.kill();process.exit(1)});
async function b_close(){ }
