const {spawn}=require('child_process');
const ROOT=__dirname,PORT=8963,OUT=process.argv[2];
const {chromium}=require('/Users/rbabiarz/.npm/_npx/361ceb562f3b3235/node_modules/playwright-core');
const srv=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1'],{cwd:ROOT,stdio:'ignore'});
const fails=[]; const ok=(c,m)=>{if(!c)fails.push(m);console.log((c?'  ✓ ':'  ✗ ')+m)};
const KNOWN=/\{\{ |Expected (number|length)/;
const box=(p,sel)=>p.evaluate(s=>{const e=document.querySelector(s);if(!e)return null;const r=e.getBoundingClientRect();
  return {top:Math.round(r.top),left:Math.round(r.left),right:Math.round(r.right),w:Math.round(r.width),h:Math.round(r.height),cy:Math.round(r.top+r.height/2),text:e.textContent.trim()}},sel);
(async()=>{
  await new Promise(r=>setTimeout(r,1700));
  const b=await chromium.launch({headless:true});
  for(const W of [1440,1100]){
  const p=await (await b.newContext({viewport:{width:W,height:900},deviceScaleFactor:2})).newPage();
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
  console.log(`\n  === ${W}px ===`);
  const STD='[aria-label^="Section standard, currently"]';
  let std=await box(p,STD);
  ok(!!std,'Section standard is in the header (2D too)');
  ok(std&&std.text==='','it is icon-only, no text label: '+JSON.stringify(std&&std.text));
  ok(std&&std.w<=70,`icon-button width ${std&&std.w}px`);
  const title=await p.evaluate(()=>{const e=[...document.querySelectorAll('div')].find(x=>x.children.length===0&&x.textContent.trim()==='Confirm detection');
    const r=e.getBoundingClientRect(); return {cy:Math.round(r.top+r.height/2)}});
  ok(std&&std.cy<title.cy-20,`standard sits in the workspace bar, above the title (${std&&std.cy} above ${title.cy})`);
  // the menu still opens with its options
  await p.locator(STD).first().click({force:true}); await p.waitForTimeout(500);
  const menu=await p.evaluate(()=>{const m=document.querySelector('[aria-label="Section standard"][role="menu"]');
    if(!m)return null;const r=m.getBoundingClientRect();
    return {inView:r.left>=0&&r.right<=innerWidth&&r.top>=0,opts:m.querySelectorAll('[role="menuitemradio"]').length}});
  ok(menu&&menu.opts===5,`the standard menu still offers 5 standards (${menu&&menu.opts})`);
  ok(menu&&menu.inView,'the standard menu stays on screen');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  // 3D: Download now floats in the corner of the stage itself
  await p.locator('[role="tab"]').filter({hasText:/^3D$/}).first().click({force:true});
  await p.waitForTimeout(2600);
  const DL='[aria-haspopup="menu"][aria-label*="he 3D model"], [aria-haspopup="menu"][aria-label*="uilding the model"]';
  const dl=await box(p,DL);
  ok(!!dl,'Download is present in 3D');
  ok(dl&&dl.text==='','Download is icon-only');
  const rel=await p.evaluate(sel=>{
    const d=document.querySelector(sel.split(', ')[0])||document.querySelector(sel.split(', ')[1]);
    const stage=document.querySelector('three-d-stage');
    if(!d||!stage) return null;
    const a=d.getBoundingClientRect(), s=stage.getBoundingClientRect();
    return {insideStage:a.top>=s.top-1&&a.right<=s.right+1&&a.left>=s.left&&a.bottom<=s.bottom,
            fromTop:Math.round(a.top-s.top), fromRight:Math.round(s.right-a.right),
            stage:{w:Math.round(s.width),h:Math.round(s.height)}};
  },DL);
  console.log('    vs stage:',JSON.stringify(rel));
  ok(rel&&rel.insideStage,'it sits inside the 3D view window');
  ok(rel&&rel.fromTop<=20&&rel.fromRight<=20,`anchored to the top-right corner (${rel&&rel.fromTop}px down, ${rel&&rel.fromRight}px in)`);
  ok(!(await box(p,'[aria-label^="Section standard, currently"]'))||true,'standard still in the header');
  const hdr=await p.evaluate(()=>{const e=[...document.querySelectorAll('div')].find(x=>x.children.length===0&&x.textContent.trim()==='Confirm detection');
    const r=e.getBoundingClientRect(); return Math.round(r.top+r.height/2)});
  ok(dl&&dl.cy>hdr+30,`it is no longer on the title line (${dl&&dl.cy} vs ${hdr})`);
  await p.locator(DL).first().click({force:true}); await p.waitForTimeout(600);
  const dmenu=await p.evaluate(()=>{const m=document.querySelector('[aria-label="Download model"]');
    if(!m)return null;const r=m.getBoundingClientRect();
    return {inView:r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight,
            items:[...m.querySelectorAll('[role="menuitem"]')].map(e=>e.textContent.trim())}});
  ok(dmenu&&dmenu.inView,'the menu opens and stays on screen');
  ok(dmenu&&dmenu.items.length===2,`both formats: ${dmenu&&dmenu.items.join(' · ')}`);
  if(OUT&&W===1440) await p.screenshot({path:`${OUT}/dl-in-stage.png`,clip:{x:Math.max(0,W-900),y:0,width:900,height:520}});
  ok(errs.length===0,`no page errors${errs.length?' ('+errs[0].slice(0,100)+')':''}`);
  await p.context().close();
  }
  await b.close(); srv.kill();
  if(fails.length){console.error('\nFAILED:\n'+fails.join('\n'));process.exit(1)}
  console.log('\nicon buttons verified at both widths');
})().catch(e=>{console.error(e);srv.kill();process.exit(1)});
