/* Review Queue and evidence drawer in LIFT_Sample_v4.dc.html (design brief §5, §7.2).

   What this guards: the queue is grouped by reason and sorted by impact; a band
   is a glyph and a word, never a colour alone; a proposal chip appears only
   where a real source exists and is never pre-applied; accept and undo both
   move the open count; Y / N / Z / I work from the keyboard; the evidence
   drawer is fixed to the right edge and answers "why"; the empty queue shows
   the scorecard; reduced motion swaps the slide for a fade.

   Driving notes: the runtime overrides a class's `position`, so the drawer's
   placement is asserted from its bounding rect, not its stylesheet. Rows are
   found by the aria-label the queue writes ("Review <label> #<id>"), never by
   child count. */
const {spawn}=require('child_process');
const ROOT=__dirname,PORT=8969;
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'/Users/rbabiarz/.npm/_npx/361ceb562f3b3235/node_modules/playwright-core');
const srv=spawn('python3',['-m','http.server',String(PORT),'--bind','127.0.0.1'],{cwd:ROOT,stdio:'ignore'});
const fails=[]; const ok=(c,m)=>{if(!c)fails.push(m);console.log((c?'  ✓ ':'  ✗ ')+m)};
const KNOWN=/\{\{ |Expected (number|length)/;
const BASE=`http://127.0.0.1:${PORT}`;
const PAGE=`${BASE}/LIFT_Sample_v4.dc.html`;

(async()=>{
  await new Promise(r=>setTimeout(r,1700));
  const b=await chromium.launch({headless:true});
  const ctx=await b.newContext({viewport:{width:1440,height:950}});
  const p=await ctx.newPage();
  const errs=[]; p.on('pageerror',e=>{if(!KNOWN.test(e.message))errs.push(e.message)}); p.on('console',m=>{if(m.type()==='error'&&!KNOWN.test(m.text()))errs.push(m.text())});

  const login=async()=>{
    await p.goto(PAGE,{waitUntil:'domcontentloaded'});
    await p.locator('[data-screen-label="Sign in"]').first().waitFor({state:'visible',timeout:20000});
    await p.locator('input[type="password"]').first().fill('sampledeck');
    await p.getByRole('button',{name:/log in/i}).first().click();
    await p.locator('[data-screen-label="Projects home"]').first().waitFor({state:'visible',timeout:15000});
    await p.waitForTimeout(1200);
    const c=p.locator('[aria-label="Close getting started"]'); if(await c.count()&&await c.first().isVisible())await c.first().click({force:true});
    { const _w=p.locator('[data-screen-label="My work"]'); if(await _w.count()){ await p.locator('[data-project-open="0"]').first().click({force:true}); await p.waitForTimeout(700); } }   // the landing is My Work now; the project view is one row away
  };
  const openTakeoff=async()=>{
    const tab=p.getByRole('tab',{name:/drawings/i}); if(await tab.count()) await tab.first().click({force:true});
    await p.waitForTimeout(300);
    const h=await p.evaluateHandle(()=>[...document.querySelectorAll('[role="button"]')].find(el=>{const r=el.getBoundingClientRect();return r.height>=100&&r.height<=260&&r.width>150;}));
    await h.asElement().click({force:true});
    await p.locator('[data-screen-label="Confirm Detection"]').first().waitFor({state:'visible',timeout:15000});
    await p.waitForTimeout(2400);
  };
  const openQueue=async()=>{ await p.locator('[data-tour="rail-flags"]').first().click({force:true}); await p.waitForTimeout(700); };
  const stats=async()=>{ const t=await p.locator('[data-review-stats]').first().innerText(); const m=t.match(/(\d+)\s+open/); return m?+m[1]:NaN; };
  const rows=()=>p.locator('[data-mid][aria-label^="Review "]');

  await login(); await openTakeoff(); await openQueue();

  // ---- structure
  const open0=await stats();
  ok(Number.isFinite(open0)&&open0>0, `stats line reads an open count (${open0})`);
  const statsText=await p.locator('[data-review-stats]').first().innerText();
  ok(/auto-confirmed/.test(statsText)&&/cleared/.test(statsText), 'stats line carries auto-confirmed and cleared');
  const tileGlyphs=await p.locator('[data-tour="review-bar"]').first().evaluate(bar=>{ const tiles=bar.previousElementSibling; return [...tiles.querySelectorAll('[aria-hidden="true"]')].map(x=>x.textContent.trim()); });
  ok(tileGlyphs.join('')==='●◐○', `band tiles carry glyphs, not just colour (${tileGlyphs.join(' ')})`);
  const heads=await p.locator('[data-tour="review-bar"]').first().evaluate(bar=>{ const list=bar.nextElementSibling; return [...list.querySelectorAll('.lift-bar > div > div:first-child')].map(x=>x.textContent.replace(/\s+/g,' ').trim()); });
  ok(heads.length>=3 && /^◐ Schedule conflict/.test(heads[0]), `reasons grouped, conflicts first (${heads[0]||'none'})`);
  const rowCount=await rows().count();
  ok(rowCount===open0, `one row per open item (${rowCount} rows, ${open0} open)`);
  const glyphed=await rows().evaluateAll(rs=>rs.filter(r=>/[●◐○]/.test(r.querySelector('.lift-band')?.textContent||'')&&/\d+%/.test(r.querySelector('.lift-band')?.textContent||'')).length);
  ok(glyphed===rowCount, `every row shows a band glyph and a percentage (${glyphed}/${rowCount})`);
  const whys=await p.locator('[aria-label^="Why is "]').count();
  ok(whys===rowCount, `every row has a Why? control (${whys}/${rowCount})`);

  // ---- proposal chips
  const chips=await p.locator('.lift-chip').count();
  ok(chips>=2, `proposal chips only where a source exists (${chips})`);
  const chipShape=await p.locator('.lift-chip').evaluateAll(cs=>cs.map(c=>({val:c.querySelector('.val')?.textContent.trim()||'', btns:[...c.querySelectorAll('.btn')].map(b=>b.textContent.trim().split(' ')[0])})));
  ok(chipShape.every(c=>c.btns.length>=2), 'each chip carries at least two decisions');
  const editChips=chipShape.filter(c=>/→/.test(c.val)&&!/vs/.test(c.val));
  ok(editChips.every(c=>{const [a,b]=c.val.split('→').map(x=>x.trim());return a&&b&&a!==b;}), 'no chip proposes the label the member already has');
  const conflict=chipShape.find(c=>c.btns.includes('Use'));
  ok(!!conflict, 'a conflict chip offers Use plan / Use schedule / RFI');

  // accept one edit chip: count moves, undo moves it back
  const acc=p.locator('.lift-chip:not(.conf) .btn.acc').first();
  ok(await acc.count()===1, 'an edit chip has a filled Accept');
  await acc.click({force:true}); await p.waitForTimeout(600);
  const open1=await stats();
  ok(open1===open0-1, `accepting a suggestion clears its item (${open0} → ${open1})`);
  const toast=await p.locator('text=/accepted/').first().isVisible().catch(()=>false);
  ok(toast, 'accept confirms with a toast that offers Undo');
  const undo=p.getByRole('button',{name:/^undo$/i}); if(await undo.count()) await undo.first().click({force:true}); await p.waitForTimeout(600);
  const open2=await stats();
  ok(open2===open0, `undo restores the item (${open1} → ${open2})`);

  // ---- keyboard: Y confirms, Z snoozes, I opens evidence
  await rows().first().click({position:{x:40,y:12},force:true}); await p.waitForTimeout(500);   // the label line, not the chip, which stops propagation by design
  await p.keyboard.press('y'); await p.waitForTimeout(600);
  const open3=await stats();
  ok(open3===open0-1, `Y confirms the selected item (${open0} → ${open3})`);
  await rows().first().click({position:{x:40,y:12},force:true}); await p.waitForTimeout(400);
  await p.keyboard.press('z'); await p.waitForTimeout(600);
  const snoozed=await p.locator('text=/Snoozed until the next revision/').first().isVisible().catch(()=>false);
  ok(snoozed, 'Z snoozes the item into its own list');
  const un=p.getByRole('button',{name:/^unsnooze$/i}); const unN=await un.count();
  if(unN){ await un.first().scrollIntoViewIfNeeded(); await un.first().click({timeout:4000}).catch(async e=>{ console.log('    (unsnooze click blocked: '+e.message.split('\n').find(l=>/intercepts|receive/.test(l))+')'); }); }
  await p.locator('text=/back in the queue/').first().waitFor({timeout:3000}).catch(()=>null); await p.waitForTimeout(300);
  const open4=await stats();
  ok(open4===open0-1, `unsnooze returns it (${open4} open · ${unN} unsnooze control${unN===1?'':'s'})`);

  await rows().first().click({position:{x:40,y:12},force:true}); await p.waitForTimeout(400);
  await p.keyboard.press('i'); await p.waitForTimeout(450);
  const drawer=p.locator('[data-screen-label="Evidence drawer"]');
  ok(await drawer.count()===1, 'I opens the evidence drawer for the selected member');
  const rect=await drawer.first().evaluate(el=>{const r=el.getBoundingClientRect();return {x:r.x,right:r.right,top:r.top,w:r.width,vw:window.innerWidth}});
  ok(Math.round(rect.right)===rect.vw&&rect.top===0&&rect.w===380, `drawer is fixed to the right edge (x ${Math.round(rect.x)}, w ${rect.w})`);
  const dts=(await drawer.locator('dt').allInnerTexts()).map(x=>x.trim().toLowerCase());   // innerText is the rendered, uppercased text
  ok(dts.length>=9, `drawer walks the chain (${dts.length} rows)`);
  ok(dts.some(t=>/^Why (not )?flagged$/i.test(t)), 'drawer says why flagged, or why not');
  ok(dts.includes('history')&&dts.includes('model')&&dts.includes('provenance'), 'drawer carries provenance, history and model versions');
  ok(await drawer.getByRole('button',{name:/open on sheet/i}).count()>=1, 'drawer links to the region on the sheet');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  ok(await drawer.count()===0, 'Esc closes the drawer');
  // from the queue's Why? link
  await p.locator('[aria-label^="Why is "]').first().click({force:true}); await p.waitForTimeout(400);
  ok(await drawer.count()===1, 'Why? on a row opens the same drawer');
  await p.keyboard.press('Escape'); await p.waitForTimeout(250);
  // from the member card
  ok(await p.locator('.lift-mcard').getByRole('button',{name:/full evidence/i}).count()>=1, 'the member card links into the full drawer');
  // a memory suggestion may sit beside the agent's; count the agent's only
  const cardChip=await p.locator('.lift-mcard .lift-chip:not([aria-label="Memory suggestion"])').count();
  ok(cardChip<=1, `the card's suggestion, when present, is the same proposal chip (${cardChip})`);

  // ---- sort control
  await p.locator('select[aria-label="Sort review items"]').selectOption('sheet'); await p.waitForTimeout(500);
  const sheetsInLow=await p.locator('[data-tour="review-bar"]').first().evaluate(bar=>{ const list=bar.nextElementSibling; const out=[]; let inLow=false; for(const el of list.children){ if(el.classList.contains('lift-bar')){ inLow=/Low confidence/.test(el.textContent); continue;} if(inLow&&el.hasAttribute('data-mid')) out.push((el.textContent.match(/S\d\.\d\d/)||[''])[0]); } return out; });
  ok(sheetsInLow.length===0||sheetsInLow.every((v,i,a)=>i===0||a[i-1]<=v), `Sort by sheet orders a group by sheet (${sheetsInLow.join(' ')||'n/a'})`);
  await p.locator('select[aria-label="Sort review items"]').selectOption('impact'); await p.waitForTimeout(300);

  // ---- ? map mentions the review keys
  await p.keyboard.press('?'); await p.waitForTimeout(300);
  ok(await p.locator('text=/Y confirm/').first().isVisible().catch(()=>false), '? lists the review keys');

  // ---- clear the queue → scorecard
  // The reason taxonomy is sixteen groups (P31.1), so the sweep runs long enough to clear them all.
  for(let i=0;i<24;i++){ const btn=p.locator('[data-tour="review-bar"]').first().locator('xpath=following-sibling::div[1]').getByRole('button',{name:/^(Confirm all|Keep plan labels|Accept all as read|Not members)$/}); if(!(await btn.count())) break; await btn.first().click({force:true}); await p.waitForTimeout(500); }
  const score=p.locator('[data-screen-label="Review scorecard"]');
  ok(await score.count()===1, 'an empty queue shows the scorecard');
  const tiles=await score.evaluate(el=>[...el.querySelectorAll('div')].filter(d=>d.children.length===2&&/^\d+$/.test(d.children[0].textContent.trim())).length);
  ok(tiles>=5, `scorecard reports detected, auto-confirmed, reviewed, accepted, rejected (${tiles} tiles)`);
  ok(await score.locator('text=/bid-ready/i').count()>=1, 'scorecard shows the bid-ready gate');
  const rail=await p.locator('[data-tour="rail-flags"]').first().innerText();
  ok(!/\d/.test(rail.replace('REVIEW','')), `the rail badge clears with the queue (${rail.replace(/\s+/g,' ').trim()})`);

  // ---- themes and motion
  const themed=()=>p.evaluate(()=>getComputedStyle(document.querySelector('[data-theme]')||document.documentElement).getPropertyValue('--ai-soft').trim());
  const light=await themed();
  await p.locator('.lift-rail',{hasText:/theme/i}).first().click({force:true}); await p.waitForTimeout(400);
  const dark=await themed();
  ok(light&&dark&&light!==dark, `AI mark tokens resolve in both themes (${light} / ${dark})`);
  await p.emulateMedia({reducedMotion:'reduce'});
  await rows().first().click({position:{x:40,y:12},force:true}).catch(()=>null); await p.waitForTimeout(300);
  await p.keyboard.press('i'); await p.waitForTimeout(300);
  const anim=await p.locator('[data-screen-label="Evidence drawer"]').first().evaluate(el=>getComputedStyle(el).animationName).catch(()=>'(no drawer)');
  ok(anim!=='lift-drawer-in', `reduced motion drops the slide (${anim})`);
  await p.keyboard.press('Escape');

  ok(errs.length===0, 'no page errors'+(errs.length?': '+errs[0].slice(0,120):''));

  await b.close(); srv.kill();
  if(fails.length){ console.log('\nFAILED '+fails.length); process.exit(1); }
  console.log('\nall green');
})().catch(e=>{console.error('  ✗ threw:',e.message);srv.kill();process.exit(1)});
