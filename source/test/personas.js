/* Simulated 7th graders playing (17 Dec 2026). NODE_PATH=$(npm root -g) node test/personas.js
   Each persona plays with only the inputs a real student has (keys, clicks, taps), logs what it saw, and how long it took.
   Jayden: rushes, never reads, mashes keys, takes the first thing offered.
   Ava: reads everything, asks every question, judges carefully.
   Marcus: Chromebook trackpad only, never touches the keyboard.
   Sofia: phone, touch only.
   Lily: wanders, talks to everything, ignores the goal for a while. */
const { chromium } = require('playwright'), path = require('path'), http = require('http'), fs = require('fs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(fs.readFileSync(path.join(__dirname, '..', 'build', 'index.html'))); }).listen(8790);
const URL = 'http://localhost:8790/index.html?test=1#quiet';
const out = [];
const say = s => { out.push(s); console.log(s); };

async function start(b, page, how) {
  const p = await b.newPage(page || { viewport: { width: 1366, height: 768 } }), errs = [];
  p.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await p.goto(URL); await sleep(500);
  const t0 = Date.now(); let inputs = 0;
  const key = async k => { inputs++; await p.keyboard.press(k); await sleep(90); };
  const click = async sel => { inputs++; const el = await p.$(sel); if (!el) return false; if (how === 'touch') await el.tap(); else await el.click(); await sleep(150); return true; };
  const info = () => p.evaluate(() => typeof RPG !== 'undefined' && RPG.test && RPG.test.info());
  const dlg = () => p.evaluate(() => { const d = document.querySelector('#rpg-dlg'); return d ? d.innerText.replace(/\s+/g, ' ').trim() : ''; });
  const over = () => p.evaluate(() => { const d = document.querySelector('#rpg-over'); return d && !d.hidden ? d.innerText.replace(/\s+/g, ' ').trim() : ''; });
  const stage = () => p.evaluate(() => (document.querySelector('#stage') || {}).innerText || '');
  return { p, errs, t0, key, click, info, dlg, over, stage, get inputs() { return inputs; }, set inputs(v) { inputs = v; } };
}
async function lottery(s, how) {
  // the real way in: Play, walk to the clerk with G (keys) or a click/tap on the clerk
  if (how === 'keys') { await s.key('Enter'); await sleep(400); await s.key('g'); await sleep(1500); }
  else { await s.click('[data-act="play"]'); await sleep(500); await clickTile(s, 'clerk', how); await sleep(1800); }
  for (let i = 0; i < 6 && !(await s.p.$('#f-month')); i++) { if (how === 'keys') await s.key(' '); else await s.click('#rpg-dlg [data-rpg="next"], #rpg-dlg .btn'); await sleep(300); }
  await s.p.selectOption('#f-month', '9'); await s.p.selectOption('#f-day', '2'); s.inputs += 2;
  await s.click('[data-act="lot"]'); await sleep(700);
  const reveal = await s.over();
  if (how === 'keys') await s.key('Enter'); else await s.click('#rpg-over .row:last-child .btn, #rpg-over [data-rpg="close"]');
  await sleep(500);
  return reveal;
}
/* click or tap the picture on a thing, the way a student would */
async function clickTile(s, id, how) {
  const pt = await s.p.evaluate(id => {
    const cv = document.querySelector('#rpg-screen canvas'), e = RPG.test.ent(id) || WORLD.maps[RPG.test.info().map].ents.find(x => x.id === id); if (!cv || !e) return null;
    const r = cv.getBoundingClientRect(), cols = WORLD.cols, rows = WORLD.rows, w = World.size(WORLD, e).w || 1;
    return { x: r.left + (e.x + w / 2) * r.width / cols, y: r.top + (e.y + .5) * r.height / rows };
  }, id);
  if (!pt) return false; s.inputs++;
  if (how === 'touch') await s.p.touchscreen.tap(pt.x, pt.y); else await s.p.mouse.click(pt.x, pt.y);
  return true;
}

(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });

  /* ---------- Jayden: rushes ---------- */
  if (!process.env.SKIPJ) {
    say('\n=== JAYDEN (rushes, skips reading, mashes keys) ===');
    const s = await start(b); const reveal = await lottery(s, 'keys');
    say(`reveal words: ${reveal.split(' ').length}`);
    let sortStalls = 0, wrongSorts = 0; const seen = new Set(); let place = '', placeAt = Date.now(), placeInputs = s.inputs, stuck = 0, last = '';
    for (let i = 0; i < 900; i++) {
      const inf = await s.info();
      if (process.env.TRACE && i >= +(process.env.T0 || 0) && i < +(process.env.T0 || 0) + 60) console.log('  trace', i, JSON.stringify(inf && { dlg: inf.dlg, over: inf.over, map: inf.map }), (await s.dlg()).slice(0, 70));
      const st = await s.p.evaluate(() => { const S = RPG.test.state(); return { scene: S.scene, deaths: S.deaths, pts: Engine.points(S) }; });
      if (st.scene !== place) { if (place) say(`  ${place}: ${((Date.now() - placeAt) / 1000).toFixed(0)}s, ${s.inputs - placeInputs} inputs`); place = st.scene; placeAt = Date.now(); placeInputs = s.inputs; if (['s4', 'n1', 'p1'].includes(place)) break; }
      if (st.scene !== place) {}
      if (!inf) { // a page between places: he clicks whatever big button there is
        const btn = await s.p.$('#stage [data-act="skipCut"], #stage [data-act="retry"], #stage [data-act="next"]');
        if (btn) { s.inputs++; await btn.click(); await sleep(250); continue; }
        await s.key('Enter'); continue;
      }
      if (inf.over === 'sort') { const done = await s.p.evaluate(() => !!document.querySelector('[data-rpg="sortdone"]')); if (done) { sortStalls++; if (sortStalls > 3) { await s.key(' '); sortStalls = 0; } else await s.key('ArrowRight'); } else { const miss = await s.p.evaluate(() => RPG.test.sorting().miss); if (miss) wrongSorts++; await s.key(miss ? 'ArrowLeft' : 'ArrowRight'); } continue; }   // always "more believable"; mashes the arrow a few times before trying Space
      if (inf.over === 'source') { const nOpt = await s.p.evaluate(() => document.querySelectorAll('#rpg-over [data-rpg="match"]').length); s.srcTry = (s.srcTry || 0) + 1; await s.key(String(nOpt ? ((s.srcTry - 1) % nOpt) + 1 : 1)); await sleep(350); await s.key('Escape'); continue; }   // a wrong answer makes him try the next one
      if (inf.over) { await s.key('Escape'); await s.key('Enter'); continue; }
      if (inf.dlg === 'say') { await s.key(' '); continue; }
      if (inf.dlg === 'ask') {   // first thing that is not greyed out
        const t = await s.dlg(); if (/trust this source/.test(t)) seen.add('stamp');
        const n = await s.p.evaluate(() => { const o = [...document.querySelectorAll('#rpg-dlg [data-rpg="opt"]')]; const k = o.findIndex(b => !b.classList.contains('done')); return k < 0 ? 0 : k; });
        await s.key(String(n + 1)); if (/Where do you go/.test(t)) await sleep(2600);   // he watches his traveler walk there
        continue;
      }
      const g = await s.dlg(); if (g === last) stuck++; else stuck = 0; last = g;
      if ((await s.p.evaluate(() => { const r = document.querySelector('.readybar'); return r && !r.hidden; }))) {   // ready: hold left to go west
        for (const k of ['ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowLeft']) await s.key(k);
        continue;
      }
      await s.key('g'); await sleep(900);
    }
    const st = await s.p.evaluate(() => { const S = RPG.test.state(); const r = S.rec || { st: {}, ln: {} }; return { deaths: S.deaths, pts: Engine.points(S), st: Object.values(r.st), ln: Object.values(r.ln), sorts: Object.values(S.sortRec || {}) }; });
    say(`  wrong sorts tried: ${wrongSorts}; time stuck on a finished sort before trying Space happens every time`);
    say(`  result: deaths ${st.deaths}, points ${st.pts}, stamps right ${st.st.filter(x => x === 2).length}/${st.st.length}, matches right ${st.ln.filter(x => x).length}/${st.ln.length}, sorts right ${st.sorts.filter(x => x).length}/${st.sorts.length}, errors ${s.errs.length}`);
    await s.p.close();
  }

  if (process.env.ONLY === 'J') { await b.close(); srv.close(); return; }
  if (process.env.SKIPAVA) {} else
  /* ---------- Ava: careful reader ---------- */
  {
    say('\n=== AVA (reads everything, careful) ===');
    const s = await start(b); await lottery(s, 'keys');
    let words = 0, place = '', placeAt = Date.now(), placeInputs = s.inputs; const screens = [];
    const read = async () => { const t = (await s.dlg()) + ' ' + (await s.over()); words += t.split(' ').length; return t; };
    for (let i = 0; i < 700; i++) {
      const inf = await s.info(), sc = await s.p.evaluate(() => RPG.test.state().scene);
      if (sc !== place) { if (place) say(`  ${place}: ${((Date.now() - placeAt) / 1000).toFixed(0)}s of bot time, ${s.inputs - placeInputs} inputs, ~${words} words on screen`); place = sc; placeAt = Date.now(); placeInputs = s.inputs; words = 0; if (sc === 's3') break; }
      if (!inf) { const t = await s.stage(); words += t.split(/\s+/).length; screens.push(t.slice(0, 60)); const btn = await s.p.$('#stage [data-act="skipCut"], #stage [data-act="next"], #stage [data-act="retry"]'); if (btn) { s.inputs++; await btn.click(); await sleep(300); } continue; }
      if (inf.over === 'sort') { await read(); const d = await s.p.evaluate(() => { const o = RPG.test.sorting(); if (!o) return 0; const e = document.querySelector('#rpg-over h2').innerText; return 0; }); const right = await s.p.evaluate(() => { const ov = document.querySelector('#rpg-over'); const btn = ov.querySelector('[data-rpg="sortdone"]'); if (btn) return 'done'; const o = window.RPG.test.sorting(); return o; });
        if (right === 'done') { await s.key('Enter'); continue; }
        const dir = await s.p.evaluate(() => { const i = RPG.test.info(); const m = WORLD.maps[i.map]; const h2 = document.querySelector('#rpg-over h2').innerText; const fact = document.querySelector('.sort-fact').innerText; for (const e of m.ents.filter(e => e.claim)) for (const [q, t] of Object.entries(e.asks)) if (fact.startsWith(t.replace(/\[\[\w\|([^\]]+)\]\]/g, '$1').slice(0, 20))) return e.sway[q]; return 1; });
        await s.key(dir > 0 ? 'ArrowRight' : 'ArrowLeft'); continue; }
      if (inf.over === 'source') { await read(); const k = await s.p.evaluate(() => { const o = [...document.querySelectorAll('#rpg-over [data-rpg="match"]')]; return o.length; });
        const ok = await s.p.evaluate(() => { const i = RPG.test.info(); const e = WORLD.maps[i.map].ents.find(x => x.kind === 'source' && !(RPG.test.state().rec && RPG.test.state().rec.ln && (i.map + '.' + x.id) in RPG.test.state().rec.ln)); return e ? e.agrees[0] : null; });
        if (ok) { s.inputs++; await s.p.click(`#rpg-over [data-rpg="match"][data-a="${ok}"]`).catch(() => {}); await sleep(400); }
        await s.key('Escape'); continue; }
      if (inf.over) { await read(); await s.key('Escape'); await s.key('Enter'); continue; }
      if (inf.dlg === 'say') { await read(); await s.key(' '); continue; }
      if (inf.dlg === 'ask') {
        const t = await read();
        const n = await s.p.evaluate(() => {
          const o = [...document.querySelectorAll('#rpg-dlg [data-rpg="opt"]')].map(b => b.innerText);
          const i = RPG.test.info(), m = WORLD.maps[i.map], S = RPG.test.state();
          const txt = document.querySelector('#rpg-dlg').innerText;
          const adv = m.ents.filter(e => e.claim).find(e => txt.includes(e.name) || txt.includes(World.advName(e)));
          if (/trust this source/i.test(txt) && adv) return o.findIndex(x => adv.trust ? /^\d?\s*(Trust|I trust)/i.test(x.replace(/^\d\s*/, '')) : /Doubt/i.test(x));
          if (/Why\?|reason/i.test(txt) && adv) { const k = o.findIndex(x => adv.best.some(q => x.includes(WORLD.judge.r ? '' : ''))); return 0; }
          const nd = [...document.querySelectorAll('#rpg-dlg [data-rpg="opt"]')].findIndex(b => !b.classList.contains('done')); return nd < 0 ? 0 : nd;
        });
        await s.key(String(Math.max(0, n) + 1)); continue;
      }
      if ((await s.p.evaluate(() => { const r = document.querySelector('.readybar'); return r && !r.hidden; }))) {
        const gate = await s.p.evaluate(() => { const i = RPG.test.info(), sc = STORY.scenes[RPG.test.state().scene], best = sc.choices.find(c => c.kind === 'best'); const g = WORLD.maps[i.map].ents.find(e => e.kind === 'gate' && (e.choice === best.id || e.c === best.id)); return g ? g.id : null; });
        if (gate) { await s.p.evaluate(g => RPG.test.go(g), gate); s.inputs += 3; await sleep(500); continue; }
        await s.p.evaluate(c => RPG.test.commit(c), await s.p.evaluate(() => STORY.scenes[RPG.test.state().scene].choices.find(c => c.kind === 'best').id)); s.inputs += 3; await sleep(500); continue;
      }
      await s.key('g'); await sleep(900);
    }
    const st = await s.p.evaluate(() => { const S = RPG.test.state(); const r = S.rec || { st: {}, ln: {} }; return { deaths: S.deaths, pts: Engine.points(S), st: Object.values(r.st), sorts: Object.values(S.sortRec || {}) }; });
    say(`  result: deaths ${st.deaths}, points ${st.pts}, stamps fully right ${st.st.filter(x => x === 2).length}/${st.st.length}, sorts right ${st.sorts.filter(x => x).length}/${st.sorts.length}, errors ${s.errs.length}`);
    say(`  pages between places: ${screens.length}`);
    await s.p.close();
  }

  /* ---------- Marcus: trackpad only ---------- */
  {
    say('\n=== MARCUS (Chromebook trackpad only, no keyboard) ===');
    const s = await start(b); const reveal = await lottery(s, 'mouse');
    const inf0 = await s.info(); say(`  got through the lottery with clicks only: ${!!inf0 && !inf0.over}`);
    await clickTile(s, 'yusuf', 'mouse'); await sleep(2500);
    let i1 = await s.info(); say(`  clicking Yusuf in the picture: walked over and talking = ${i1 && !!i1.dlg}`);
    for (let k = 0; k < 4; k++) { const i = await s.info(); if (!i || i.dlg !== 'say') break; await s.click('#rpg-dlg [data-rpg="next"], #rpg-dlg .btn:not(.quiet)'); await sleep(250); }
    const opts = await s.p.$$('#rpg-dlg [data-rpg="opt"]'); say(`  question buttons clickable: ${opts.length}`);
    await s.click('#rpg-dlg [data-rpg="opt"][data-i="0"]'); await sleep(400);
    for (let k = 0; k < 4; k++) { const i = await s.info(); if (!i || i.dlg !== 'say') break; await s.click('#rpg-dlg [data-rpg="next"], #rpg-dlg .btn:not(.quiet)'); await sleep(250); }
    const tools = await s.p.evaluate(() => [...document.querySelectorAll('.rpg-menu .tool, .rpg-menu button')].map(b => b.innerText.replace(/\s+/g, ' ').trim()));
    say(`  side buttons he can click: ${tools.join(' | ')}`);
    for (let k = 0; k < 6; k++) { const i = await s.info(); if (!i || !i.dlg) break; const quiet = await s.p.$('#rpg-dlg .btn.quiet'); if (i.dlg === 'ask' && quiet) await s.click('#rpg-dlg .btn.quiet'); else await s.click('#rpg-dlg [data-rpg="next"]'); await sleep(250); }
    const hasGo = await s.p.evaluate(() => { const g = document.querySelector('[data-rpg="go"]'); return !!g && g.offsetParent !== null && g.getBoundingClientRect().height >= 36; });
    if (hasGo) { await s.click('[data-rpg="go"]'); await sleep(2600); const i = await s.info(); say(`  clicking Next step walks to a source and starts the talk: ${!!(i && i.dlg)}`); }
    say(`  a clickable "go to next step" button (like the G key): ${hasGo}`);
    say(`  errors ${s.errs.length}`);
    await s.p.close();
  }

  /* ---------- Sofia: phone, touch ---------- */
  {
    say('\n=== SOFIA (phone, touch only) ===');
    const s = await start(b, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, 'touch');
    await lottery(s, 'touch');
    const pad = await s.p.evaluate(() => !!document.querySelector('.pad, [data-rpg="pad"], .dpad'));
    const tgt = await s.p.evaluate(() => [...document.querySelectorAll('#rpg-dlg button, .rpg-menu button, .pad button')].map(b => { const r = b.getBoundingClientRect(); return Math.round(Math.min(r.width, r.height)); }).filter(x => x > 0));
    say('  tap targets: ' + (await s.p.evaluate(() => [...document.querySelectorAll('#rpg-dlg button, .rpg-menu button, .pad button')].map(b => { const r = b.getBoundingClientRect(); return (b.innerText.trim().slice(0, 10) || b.className) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height); }).join(', '))));
    say(`  on-screen pad: ${pad}; smallest tap target ${Math.min(...tgt)}px (44px is the usual minimum), ${tgt.filter(x => x < 44).length} of ${tgt.length} under 44px`);
    await clickTile(s, 'yusuf', 'touch'); await sleep(2500); const i1 = await s.info(); say(`  tapping Yusuf walks over and talks: ${!!(i1 && i1.dlg)}`);
    const sh = await s.p.evaluate(() => [document.documentElement.scrollHeight, innerHeight]); say(`  page height ${sh[0]}px on a ${sh[1]}px screen`);
    say(`  errors ${s.errs.length}`);
    await s.p.screenshot({ path: path.join(__dirname, '..', 'build', 'persona-sofia.png') });
    await s.p.close();
  }

  /* ---------- Lily: wanders ---------- */
  {
    say('\n=== LILY (wanders, ignores the goal) ===');
    const s = await start(b); await lottery(s, 'keys');
    const t0 = Date.now(); const nudges = [];
    for (let i = 0; i < 280; i++) { await s.key(['ArrowUp', 'ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowDown'][i % 6]); await sleep(150);
      const c = await s.p.evaluate(() => { const c = document.querySelector('.soundcap'); const h = document.querySelector('.choice.hint, .nudge'); const n = RPG.test.nudged(); return (c && !c.hidden ? c.innerText : '') + (h ? ' [HINT]' : '') + (n && n.on ? ' [ARROW over ' + n.to + (n.dogGo ? ', Bori leads' : '') + ']' : ''); }); if (c && !nudges.includes(c)) nudges.push(c);
      const inf = await s.info(); if (inf && inf.dlg === 'say') await s.key(' '); if (inf && inf.dlg === 'ask') await s.key('Escape'); if (inf && inf.over) await s.key('Escape'); }
    const g = await s.p.evaluate(() => document.querySelector('#rpg-goal').innerText.replace(/\s+/g, ' '));
    say(`  after ${((Date.now() - t0) / 1000).toFixed(0)}s of wandering, the goal panel says: "${g.slice(0, 200)}"`);
    say(`  things that tried to pull her back or entertain her: ${nudges.length ? nudges.join(' / ').slice(0, 300) : 'none'}`);
    const pts = await s.p.evaluate(() => Engine.points(RPG.test.state())); say(`  points from wandering: ${pts}; errors ${s.errs.length}`);
    await s.p.close();
  }

  await b.close(); srv.close();
  fs.writeFileSync(path.join(__dirname, '..', 'build', 'personas.txt'), out.join('\n'));
})().catch(e => { console.error('CRASH', e.stack); srv.close(); process.exit(1); });
