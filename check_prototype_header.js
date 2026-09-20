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


  const S=async f=>{if(!OUT)return;await p.mouse.move(1599,1);await p.screenshot({path:`${OUT}/${f}`});};
  await S('hdr-1600.png');
  await p.setViewportSize({width:1280,height:900}); await p.waitForTimeout(900); await S('hdr-1280.png');
  await p.locator('[aria-label="Switch to dark mode"]').first().click({force:true}); await p.waitForTimeout(900); await S('hdr-1280-dark.png');
  await p.locator('[aria-label="Switch to light mode"]').first().click({force:true}); await p.waitForTimeout(600);
  await p.setViewportSize({width:1600,height:1000}); await p.waitForTimeout(900);

  // ---- semantics of the one type control
  const TRIG='[role="button"][aria-label="Member type"]', MENU='[role="menu"][aria-label="Member type options"]';
  const openType=async()=>{await p.locator(TRIG).first().click({force:true}); await p.waitForTimeout(350);};
  const shutType=async()=>{await p.locator(TRIG).first().click({force:true}); await p.waitForTimeout(300);};
  const readOpts=async()=>{await openType();
    const o=await p.evaluate(([M])=>[...document.querySelectorAll(M+' [role="menuitemradio"]')].map(e=>({
      label:e.textContent.trim().replace(/\s*\d+$/,'').trim(), count:(e.textContent.trim().match(/(\d+)$/)||[])[1],
      icons:e.querySelectorAll('svg').length, on:e.getAttribute('aria-checked')})),[MENU]);
    await shutType(); return o;};
  const pickType=async(label)=>{await openType();
    await p.locator(MENU+' [role="menuitemradio"]').filter({hasText:label}).first().click({force:true}); await p.waitForTimeout(900);};
  const st=()=>p.evaluate(()=>{const trig=document.querySelector('[role="button"][aria-label="Member type"]');
    const svg=document.querySelector('svg[role="img"]');
    const chip=[...document.querySelectorAll('div')].find(x=>/^\d+ of \d+ match/.test((x.textContent||'').trim()));
    return {type:trig&&trig.getAttribute('data-type'), trigIcons:trig?trig.querySelectorAll('svg').length:0,
      trigText:trig?trig.textContent.trim():null, rows:document.querySelectorAll('[data-mid]').length,
      live:svg?svg.querySelectorAll('g[role="button"]').length:null, ghost:svg?svg.querySelectorAll('g[role="presentation"]').length:null,
      chip:chip?chip.textContent.trim():null, bar:!!document.querySelector('[role="toolbar"][aria-label="Filters and view"]'),
      tabs:document.querySelectorAll('[role="tablist"][aria-label="Member type"]').length}});
  const s1=await st(); console.log('    landing:',JSON.stringify(s1));
  ok(s1.bar,'the workspace bar exists');
  ok(s1.tabs===0,'the member-type tab strip is gone');
  ok(s1.type==='all'&&s1.rows===106,`landing is All types and the table shows everything (${s1.rows} rows)`);
  ok(await p.locator('select[aria-label="Member type"]').count()===0,'the type control is no longer a bare select');
  ok(s1.trigIcons>=2&&/All types/.test(s1.trigText||''),`the trigger shows the current type with its icon: "${s1.trigText}" (${s1.trigIcons} glyphs)`);
  const o1=await readOpts(); console.log('    options:',JSON.stringify(o1));
  ok(o1.length>=6&&o1[0].label==='All types'&&o1.some(o=>o.label==='Beams'),`the menu lists the types: ${o1.map(o=>o.label).join(', ')}`);
  ok(o1.every(o=>o.count!==undefined),`every option still carries its count: ${o1.map(o=>o.label+' '+o.count).slice(0,3).join(' | ')}`);
  ok(o1.every(o=>o.icons>=1),`every option has an icon (${o1.filter(o=>o.icons>=1).length}/${o1.length})`);
  ok(new Set(o1.map(o=>o.icons)).size>=1&&o1.length===new Set(o1.map(o=>o.label)).size,'no duplicate options');
  ok(o1.filter(o=>o.on==='true').length===1&&o1.find(o=>o.on==='true').label==='All types','exactly one option is checked, and it is the current one');
  ok(!o1.some(o=>/Grids|Cold-formed|CFS/.test(o.label)),`no Grids option, and CFS hidden while its chip is off: ${o1.map(o=>o.label).join(', ')}`);
  await pickType('Beams');
  const s2=await st(); console.log('    beams:',JSON.stringify(s2));
  ok(s2.rows===65,`Beams narrows the table to the 65 beams (${s2.rows})`);
  ok(s2.ghost>0&&s2.live<s1.live,`and ghosts the other types on the drawing (${s2.live} live, ${s2.ghost} ghost)`);
  ok(/^65 of 106 match/.test(s2.chip||''),`the band says so: "${s2.chip}"`);
  ok((await p.evaluate(()=>[...document.querySelectorAll('[role="button"]')].some(e=>/^\+ BEAM$/.test(e.textContent.trim())))),'the add button follows the type (+ BEAM)');
  ok((await st()).trigIcons>=2,'the trigger icon follows the chosen type');
  await pickType('Misc metals');
  const s3=await st(); ok(s3.rows===4,`Misc metals -> 4 rows (${s3.rows})`);
  // turn the Misc scope chip off while filtered into it
  await p.locator('[aria-label^="Scope,"]').first().click({force:true}); await p.waitForTimeout(500);
  await p.locator('[role="menu"][aria-label="Scope"] label').filter({hasText:'Misc'}).locator('input').first().click({force:true}); await p.waitForTimeout(900);
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  const s4=await st(); const o4=await readOpts(); console.log('    misc chip off:',JSON.stringify({type:s4.type,rows:s4.rows,opts:o4.map(o=>o.label)}));
  ok(s4.type==='all',`a chip going off resets a type filter that pointed into it (now "${s4.type}")`);
  ok(!o4.some(o=>/Misc/.test(o.label)),'and Misc leaves the type options');
  ok(s4.rows===102,`table back to everything in scope without misc (${s4.rows})`);

  // ---- an acronym stays an acronym in the menu (self-contained: CFS on, read, off)
  const cfsChip=async()=>{await p.locator('[aria-label^="Scope,"]').first().click({force:true}); await p.waitForTimeout(500);
    await p.locator('[role="menu"][aria-label="Scope"] label').filter({hasText:'CFS'}).locator('input').first().click({force:true}); await p.waitForTimeout(900);
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);};
  await cfsChip();
  const o5=await readOpts();
  ok(o5.some(o=>o.label==='CFS'),`cold-formed steel reads as CFS, not title-cased: ${o5.map(o=>o.label).join(', ')}`);
  ok(o5.length===new Set(o5.map(o=>o.label)).size,'still no duplicate options with CFS showing');
  await cfsChip();

  // ---- the clear button: absent until there is something to clear
  await pickType('All types');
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

  // ---- the Columns picker: an icon button in the panel title row
  const COL='[role="button"][aria-label^="Columns"]';
  const col=await p.evaluate(([COL])=>{const e=document.querySelector(COL); if(!e)return null;
    const row=e.parentElement; const title=[...row.parentElement.children].find(c=>/^Quantities$/.test((c.textContent||'').trim()));
    const svg=e.querySelector('svg'); const path=svg&&svg.querySelector('path');
    return {text:e.textContent.replace(/\s+/g,'').trim(), aria:e.getAttribute('aria-label'), icon:!!(path&&(path.getAttribute('d')||'').length>10),
      svgs:e.querySelectorAll('svg').length, inTitleRow:!!title&&Math.abs(e.getBoundingClientRect().top-title.getBoundingClientRect().top)<24, w:e.getBoundingClientRect().width}},[COL]);
  console.log('    columns:',JSON.stringify(col));
  ok(col&&col.text==='','Columns is icon-only, no text label');
  ok(col&&col.icon,'the columns icon actually rendered (an svg path, not an empty slot)');
  ok(col&&col.svgs===2,`icon + chevron (${col&&col.svgs} glyphs)`);
  ok(col&&/^Columns — \d+ of \d+ shown$/.test(col.aria||''),`the words moved into the label: "${col&&col.aria}"`);
  ok(col&&col.inTitleRow,'it sits on the Quantities title row');
  await p.locator(COL).first().click({force:true}); await p.waitForTimeout(500);
  const menu=await p.evaluate(()=>{const m=document.querySelector('[role="menu"]'); if(!m)return null; const r=m.getBoundingClientRect();
    return {boxes:m.querySelectorAll('input[type="checkbox"]').length, onScreen:r.left>=0&&r.right<=innerWidth&&r.top>=0}});
  ok(menu&&menu.boxes===22&&menu.onScreen,`the menu still opens on screen with all 22 toggles (${menu&&menu.boxes})`);
  await p.locator('[role="menu"] label').filter({hasText:'Camber'}).locator('input').first().click({force:true}); await p.waitForTimeout(300);
  await p.locator('[role="menu"] [role="button"]').filter({hasText:/^Done$/}).first().click({force:true}); await p.waitForTimeout(600);
  const badge=await p.evaluate(([COL])=>{const e=document.querySelector(COL); return e?e.textContent.replace(/\s+/g,'').trim():null},[COL]);
  ok(badge==='21/22',`the count appears only once something is hidden ("${badge}")`);

  // ---- Overlay lives in Display now, as Drawing underlay
  await p.locator('[role="button"][aria-label^="Columns"]').first().click({force:true}); await p.waitForTimeout(300);
  await p.locator('[role="menu"] label').filter({hasText:'Camber'}).locator('input').first().click({force:true}); await p.waitForTimeout(200);
  await p.locator('[role="menu"] [role="button"]').filter({hasText:/^Done$/}).first().click({force:true}); await p.waitForTimeout(400);
  ok(await p.locator('[role="toolbar"][aria-label="Filters and view"] [title="Toggle drawing underlay"]').count()===0,'no Overlay button left in the bar');

  // ---- Layers (Display until PRD v3 P22.2) is an icon in the corner of the canvas, not a word in the bar
  const D='[role="button"][aria-label^="Layers \u00b7"]';
  ok(await p.locator('[role="toolbar"][aria-label="Filters and view"]').locator(D).count()===0,'Display has left the workspace bar');
  const dloc=await p.evaluate(([D])=>{const t=document.querySelector(D); if(!t)return null;
    const cv=[...document.querySelectorAll('div')].find(d=>d.querySelector('svg[role="img"]')&&getComputedStyle(d).position==='relative'&&getComputedStyle(d).overflow==='hidden');
    const r=t.getBoundingClientRect(), c=cv?cv.getBoundingClientRect():null;
    return {text:t.textContent.replace(/\d+/g,'').trim(), aria:t.getAttribute('aria-label'), svgs:t.querySelectorAll('svg').length,
      paths:t.querySelector('svg')?t.querySelector('svg').querySelectorAll('path,rect,circle,polyline,line').length:0,
      inCanvas:!!(c&&r.top>=c.top-1&&r.left>=c.left-1&&r.bottom<=c.bottom+1), dx:c?Math.round(r.left-c.left):null, dy:c?Math.round(r.top-c.top):null}},[D]);
  console.log('    display trigger:',JSON.stringify(dloc));
  ok(dloc&&dloc.text==='','Display is icon-only, no text label');
  ok(dloc&&dloc.svgs===2&&dloc.paths>0,`icon + chevron, and the layers glyph actually rendered (${dloc&&dloc.svgs} glyphs, ${dloc&&dloc.paths} paths)`);
  ok(dloc&&/^Layers \u00b7 \d+ on/.test(dloc.aria||''),`the words moved into the label: "${dloc&&dloc.aria}"`);
  ok(dloc&&dloc.inCanvas&&dloc.dx<=16&&dloc.dy<=16,`it sits in the canvas top-left corner (${dloc&&dloc.dx}px, ${dloc&&dloc.dy}px in)`);
  await p.locator(D).first().click({force:true}); await p.waitForTimeout(500);
  const disp=await p.evaluate(()=>{const m=document.querySelector('[role="menu"][aria-label="Layers"]'); if(!m)return null;
    const labels=[...m.querySelectorAll('label')].map(l=>({t:l.textContent.trim(),on:l.querySelector('input').checked}));
    return {first:labels[0], all:labels.map(l=>l.t)}});
  console.log('    display menu:',JSON.stringify(disp));
  ok(disp&&disp.first&&/^Drawing/.test(disp.first.t)&&disp.first.on,'Layers opens with Drawing first, and on');
  const img0=await p.locator('svg[role="img"] image').count();
  await p.locator('[role="menu"] [data-layer="underlay"] input').first().click({force:true}); await p.waitForTimeout(600);
  const img1=await p.locator('svg[role="img"] image').count();
  ok(img0>0&&img1===0,`unticking it removes the drawing under the detections (${img0} -> ${img1})`);
  await p.locator('[role="menu"] [data-layer="underlay"] input').first().click({force:true}); await p.waitForTimeout(400);
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  // it changes both views, so it rides in both
  await p.locator('[role="tablist"][aria-label="View"] [role="tab"]').filter({hasText:/^3D$/}).first().click({force:true}); await p.waitForTimeout(1500);
  ok(await p.locator(D).count()===1,'Layers is there in 3D too');
  await p.locator('[role="tablist"][aria-label="View"] [role="tab"]').filter({hasText:/^2D$/}).first().click({force:true}); await p.waitForTimeout(1000);

  // ---- View is an icon menu
  const V='[role="button"][aria-label^="Saved view, currently"]';
  const v=await p.evaluate(([V])=>{const e=document.querySelector(V); if(!e)return null; const path=e.querySelector('svg path');
    return {text:e.textContent.replace(/\s+/g,''), aria:e.getAttribute('aria-label'), icon:!!(path&&(path.getAttribute('d')||'').length>10), svgs:e.querySelectorAll('svg').length}},[V]);
  console.log('    view:',JSON.stringify(v));
  ok(v&&v.text===''&&v.icon&&v.svgs===2,'View is icon + chevron with a rendered glyph');
  ok(v&&/^Saved view, currently (Default|Custom)$/.test(v.aria||''),`its label names the current view: "${v&&v.aria}"`);
  ok(await p.locator('select[aria-label="Saved view"]').count()===0,'the old select is gone');
  await p.locator(V).first().click({force:true}); await p.waitForTimeout(400);
  await p.locator('[role="menuitemradio"]').filter({hasText:/^Default$/}).first().click({force:true}); await p.waitForTimeout(500);
  ok((await p.evaluate(([V])=>document.querySelector(V).getAttribute('aria-label'),[V]))==='Saved view, currently Default','picking Default puts it back');
  await p.locator(V).first().click({force:true}); await p.waitForTimeout(500);
  const vm=await p.evaluate(()=>{const m=document.querySelector('[role="menu"][aria-label="Saved view"]'); if(!m)return null;
    return {radios:m.querySelectorAll('[role="menuitemradio"]').length, items:m.querySelectorAll('[role="menuitem"]').length, checked:[...m.querySelectorAll('[role="menuitemradio"][aria-checked="true"]')].map(e=>e.textContent.trim())}});
  ok(vm&&vm.radios===5&&vm.items===1&&vm.checked.join()==='Default',`the menu offers 5 views + save, Default checked (${vm&&vm.radios}/${vm&&vm.items}/${vm&&vm.checked})`);
  await p.locator('[role="menuitemradio"]').filter({hasText:/^Estimator$/}).first().click({force:true}); await p.waitForTimeout(600);
  const vAfter=await p.evaluate(([V])=>({aria:document.querySelector(V).getAttribute('aria-label'), menu:!!document.querySelector('[role="menu"][aria-label="Saved view"]'),
    cols:(document.querySelector('[role="button"][aria-label^="Columns"]')||{}).textContent}),[V]);
  ok(vAfter.aria==='Saved view, currently Estimator'&&!vAfter.menu,'picking Estimator updates the label and closes the menu');
  ok(/18\/22/.test(vAfter.cols||''),`and the Columns count shows what that view hid ("${(vAfter.cols||'').trim()}")`);
  ok(errs.length===0,'no page errors'+(errs.length?': '+errs.slice(0,2).join(' | '):''));
  await b.close(); srv.kill();
  console.log(fails.length?'\nFAILED '+fails.length:'\nall green'); process.exit(fails.length?1:0);
})().catch(e=>{console.error(e);srv.kill();process.exit(1)});
async function b_close(){ }
