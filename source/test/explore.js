/* Exploratory bug hunt (15 Dec 2026). Run: NODE_PATH=$(npm root -g) node test/explore.js
   A every thing in every place, for every rank, sound on for one rank
   B phone and small Chromebook layouts inside each place
   C reduced motion
   D random play (fuzz) from the title page
   E saved game reload keeps the dog, silk, curiosities
   F resume from a travel code, then use the new things
   G trading by hand in every town: every option of every trader in the picture, and every market button in Read mode */
const { chromium } = require('playwright'), path = require('path'), http = require('http'), fs = require('fs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(fs.readFileSync(process.env.FILE || path.join(__dirname, '..', 'build', 'index.html'))); }).listen(+(process.env.PORT || 8770));
const URL = 'http://localhost:' + (process.env.PORT || 8770) + '/index.html';
const ONLY = process.env.ONLY || 'ABCDEFG', want = k => ONLY.includes(k);
const PLACES = ['s1', 's2', 's3', 's4', 's5', 'fork', 'n1', 'n2', 'n3', 'p1', 'p2', 'p3'];
const issues = []; const note = (k, m) => { issues.push(k + ': ' + m); console.log('  ISSUE ' + k + ': ' + m); };
async function open(b, opts = {}) {
  const p = await b.newPage(Object.assign({ viewport: { width: 1366, height: 768 } }, opts.page || {})), errs = [];
  p.on('pageerror', e => errs.push(String(e).slice(0, 240))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 240)); });
  if (opts.motion) await p.emulateMedia({ reducedMotion: 'reduce' });
  await p.goto(URL + '?test=1' + (opts.sound ? '' : '#quiet')); await sleep(300);
  if (opts.touch) await p.tap('[data-act="play"]'); else await p.keyboard.press('Enter');
  await sleep(500);
  if (opts.noStart) return { p, errs };
  await p.evaluate(() => RPG.test.go('clerk')); await sleep(300);
  await p.selectOption('#f-month', '3'); await p.selectOption('#f-day', '14'); await p.click('[data-act="lot"]'); await sleep(400);
  const info = () => p.evaluate(() => RPG.test.info());
  const clear = async () => { for (let i = 0; i < 12; i++) { const d = await info(); if (!d || (!d.dlg && !d.over)) return; await p.keyboard.press(d.dlg === 'say' ? ' ' : 'Escape'); await sleep(140); } };
  await clear();
  return { p, errs, info, clear };
}
const enter = async (p, id, role) => {
  await p.evaluate(() => { const i = RPG.test.info(); if (i && i.over) RPG.closeOver(); });
  await p.evaluate(([id, role]) => { const S = RPG.test.state(); if (role) S.role = role; S.route = id[0] === 'p' ? 'S' : id[0] === 'n' ? 'N' : S.route; Engine.enter(STORY, S, id); const b = document.querySelector('[data-act="mode"]'); b.click(); b.click(); }, [id, role]);
  await sleep(250);
  if (!(await p.evaluate(() => !!RPG.test.info()))) await p.evaluate(() => document.querySelector('[data-act="mode"]').click());
};

(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });

  if (want('A')) {
  console.log('\nA. Every thing in every place, for every rank');
  for (const role of ['laborer', 'clerk', 'merchant', 'envoy']) {
    const { p, errs, info, clear } = await open(b, { sound: role === 'merchant' });
    await p.evaluate(() => { const S = RPG.test.state(); S.silver = 6; S.dog = { name: 'Bori', mood: 2 }; });
    let used = 0;
    for (const sc of PLACES) {
      await enter(p, sc, role); await sleep(400); await clear();
      const ids = await p.evaluate(() => { const i = RPG.test.info(); return WORLD.maps[i.map].ents.filter(e => e.kind !== 'gate' && World.talks(e)).map(e => e.id); });
      for (const id of ids) {
        const went = await p.evaluate(id => RPG.test.go(id), id); await sleep(160);
        if (!went) { note('reach', `${role} ${sc}: cannot walk to ${id}`); continue; }
        const d = await info();
        if (!d) { await enter(p, sc, role); await sleep(300); await clear(); used++; continue; }   // a gate or offer moved the story on
        if (!d.dlg && !d.over) note('silent', `${role} ${sc}: ${id} gives no response`);
        used++;
        for (let k = 0; k < 8; k++) { const d2 = await info(); if (!d2 || (!d2.dlg && !d2.over)) break; if (d2.dlg === 'ask') { await p.keyboard.press('Escape'); await sleep(200); } else { await p.keyboard.press(' '); await sleep(170); } }
        if (!(await info())) { await enter(p, sc, role); await sleep(300); }
        await clear();
      }
      // walk a little, talk to Bori, then check panels
      for (const k of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) { await p.keyboard.press(k); await sleep(200); }
      await p.keyboard.press('j'); await sleep(200); await clear(); await p.keyboard.press('b'); await sleep(200); await clear();
      const st = await p.evaluate(() => { const S = RPG.test.state(); return { silver: S.silver, hearts: S.hearts }; });
      if (!(st.silver >= 0) || !(st.hearts >= 0) || Number.isNaN(st.silver)) note('state', `${role} ${sc}: silver ${st.silver}, hearts ${st.hearts}`);
    }
    console.log(`  ${role}: used ${used} things, ${errs.length} page errors${role === 'merchant' ? ' (sound on)' : ''}`);
    [...new Set(errs)].slice(0, 4).forEach(e => note('error', role + ': ' + e));
    if (role === 'merchant') console.log('  sound state:', JSON.stringify(await p.evaluate(() => Sfx.state())));
    await p.close();
  }
  { // every sound plays without an error
    const { p, errs } = await open(b, { sound: true });
    const bad = await p.evaluate(async () => { const out = []; for (const n of ['bark', 'sniff', 'stomp', 'spit', 'gong', 'bell', 'board', 'call', 'camel', 'horse', 'pick', 'right', 'wrong']) { try { Sfx.play(n); } catch (e) { out.push(n + ' ' + e.message); } await new Promise(r => setTimeout(r, 60)); } return out; });
    await sleep(1500); if (bad.length || errs.length) note('sound', bad.concat(errs).join(' | ')); else console.log('  all new sounds play with no errors');
    await p.close();
  }

  }
  if (want('B')) {
  console.log('\nB. Layout inside each place');
  for (const [label, page] of [['phone 390x760', { viewport: { width: 390, height: 760 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }], ['Chromebook 1280x720', { viewport: { width: 1280, height: 720 } }], ['Chromebook zoom 125% (1093x584)', { viewport: { width: 1093, height: 584 } }]]) {
    const { p, errs, clear } = await open(b, { page, touch: label.startsWith('phone') });
    await p.evaluate(() => { RPG.test.state().dog = { name: 'Bori', mood: 3 }; });
    const bad = [];
    for (const sc of PLACES) {
      await enter(p, sc); await sleep(400); await clear(); await p.evaluate(() => { RPG.test.solve(); RPG.test.faith(); }); await sleep(300);
      const r = await p.evaluate(() => {
        const over = document.documentElement.scrollWidth > innerWidth + 1;
        const goal = document.querySelector('#rpg-goal'), row = goal && goal.querySelector('.j-row');
        const rowOver = row ? row.scrollWidth > row.clientWidth + 1 : false;
        const scr = document.querySelector('#rpg-screen').getBoundingClientRect(), bar = document.querySelector('.readybar'), cap = document.querySelector('.soundcap');
        const inside = el => { if (!el || el.hidden) return true; const r = el.getBoundingClientRect(); return r.left >= scr.left - 1 && r.right <= scr.right + 1 && r.top >= scr.top - 1 && r.bottom <= scr.bottom + 1; };
        const overlap = (bar && cap && !bar.hidden && !cap.hidden) ? (() => { const a = bar.getBoundingClientRect(), c = cap.getBoundingClientRect(); return !(a.bottom <= c.top || c.bottom <= a.top); })() : false;
        const barH = bar && !bar.hidden ? Math.round(bar.getBoundingClientRect().height) : 0, scrH = Math.round(scr.height);
        return { over, rowOver, barIn: inside(bar), capIn: inside(cap), overlap, barH, scrH };
      });
      if (r.over || r.rowOver || !r.barIn || !r.capIn || r.overlap || (r.barH > r.scrH * .3)) bad.push(sc + ' ' + JSON.stringify(r));
      if (sc === 's3' || sc === 'n2') await p.screenshot({ path: path.join(__dirname, '..', 'build', `qa-${label.split(' ')[0]}-${sc}.png`) });
    }
    if (bad.length) bad.forEach(x => note('layout', label + ': ' + x)); else console.log(`  ${label}: no overflow, banners stay inside the picture`);
    if (errs.length) note('error', label + ': ' + errs[0]);
    await p.close();
  }

  }
  if (want('C')) {
  console.log('\nC. Reduced motion');
  { const { p, errs, clear } = await open(b, { motion: true }); for (const sc of ['s1', 's3', 's4', 'n2', 'p2']) { await enter(p, sc); await sleep(300); await clear(); for (const k of ['ArrowLeft', 'ArrowRight']) { await p.keyboard.press(k); await sleep(200); } }
    errs.length ? note('error', 'reduced motion: ' + errs[0]) : console.log('  no errors with reduced motion'); await p.close(); }

  }
  if (want('D')) {
  console.log('\nD. Random play');
  for (let run = 0; run < 3; run++) {
    const { p, errs } = await open(b, { noStart: true });
    let seed = 1234 + run * 77; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const keys = ['ArrowLeft', 'ArrowLeft', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight', ' ', ' ', 'g', 'g', 'j', 'b', 'Escape', '1', '2', '3', 'Enter'];
    let stuckSay = 0, last = '';
    for (let i = 0; i < 700; i++) {
      const ctx = await p.evaluate(() => {
        const lot = document.querySelector('#f-month'); if (lot && lot.offsetParent) return 'lottery';
        const btn = [...document.querySelectorAll('#stage [data-act="next"], #stage [data-act="retry"], #stage [data-act="toEt"], #stage [data-act="etNext"], #stage [data-act="lot"], #stage [data-act="skipCut"]')].find(b => b.offsetParent);
        if (btn) return 'button';
        const et = [...document.querySelectorAll('#stage [data-act="etPick"]')].find(b => b.offsetParent && !b.disabled); if (et) return 'et';
        return window.RPG && RPG.test && RPG.test.info() ? 'walk' : 'other';
      });
      if (ctx === 'lottery') { await p.selectOption('#f-month', String(1 + (i % 12))); await p.selectOption('#f-day', String(1 + (i % 28))); await p.click('[data-act="lot"]'); await sleep(200); continue; }
      if (ctx === 'button') { await p.evaluate(() => [...document.querySelectorAll('#stage [data-act="next"], #stage [data-act="retry"], #stage [data-act="toEt"], #stage [data-act="etNext"], #stage [data-act="skipCut"]')].find(b => b.offsetParent).click()); await sleep(200); continue; }
      if (ctx === 'et') { await p.evaluate(() => [...document.querySelectorAll('#stage [data-act="etPick"]')].find(b => !b.disabled).click()); await sleep(150); continue; }
      if (ctx === 'walk' && rnd() < .04) { await p.evaluate(() => RPG.test.solve()); }
      if (ctx === 'walk' && rnd() < .02) { await p.evaluate(() => { const i = RPG.test.info(); const g = WORLD.maps[i.map].ents.filter(e => e.kind === 'gate'); if (g.length) RPG.test.go(g[(Math.random() * g.length) | 0].id); }); }
      await p.keyboard.press(keys[(rnd() * keys.length) | 0]); await sleep(60);
      const d = await p.evaluate(() => { const i = window.RPG && RPG.test && RPG.test.info(); return i ? i.dlg + '|' + i.over + '|' + i.map : 'none'; });
      if (d === last && d.startsWith('say')) { if (++stuckSay > 40) { note('stuck', `run ${run}: dialog will not close (${d})`); break; } } else stuckSay = 0; last = d;
    }
    const where = await p.evaluate(() => { const S = RPG.test.state(); return S ? `${S.role} at ${S.scene}, deaths ${S.deaths}, ended ${S.ended || 'no'}` : 'no game'; });
    console.log(`  run ${run}: ${where}; ${errs.length} errors`); [...new Set(errs)].slice(0, 3).forEach(e => note('error', `fuzz ${run}: ${e}`));
    await p.close();
  }

  }
  if (want('E')) {
  console.log('\nE. Reload keeps the game');
  { const { p, errs, clear } = await open(b);
    await p.evaluate(() => RPG.test.go('stray')); await sleep(300); await p.keyboard.press(' '); await sleep(250); await p.click('[data-rpg="opt"][data-i="0"]'); await sleep(250); await clear();
    await p.evaluate(() => { const S = RPG.test.state(); S.silver = 5; }); await p.evaluate(() => RPG.test.go('silkboard')); await sleep(300);
    for (let i = 0; i < 4; i++) { const d = await p.evaluate(() => RPG.test.info().dlg); if (d === 'ask') break; await p.keyboard.press(' '); await sleep(220); }
    await p.click('[data-rpg="opt"][data-i="0"]'); await sleep(250); await clear();
    await p.evaluate(() => RPG.test.go('stallB')); await sleep(300); await clear();
    const before = await p.evaluate(() => { const S = RPG.test.state(); return JSON.stringify({ dog: !!S.dog, silk: S.tr.silk, eggs: (S.eggs || []).length, silver: S.silver }); });
    await sleep(600); await p.reload(); await sleep(500);
    const cont = await p.evaluate(() => { const b = [...document.querySelectorAll('[data-act]')].find(b => /continue|resume|keep going/i.test(b.innerText) && b.offsetParent); if (b) { b.click(); return b.innerText; } return null; });
    await sleep(600);
    const after = await p.evaluate(() => { const S = RPG.test.state(); return S ? JSON.stringify({ dog: !!S.dog, silk: S.tr.silk, eggs: (S.eggs || []).length, silver: S.silver }) : 'none'; });
    console.log(`  before ${before}; continue button: ${cont}; after ${after}`);
    if (before !== after) note('save', `reload changed the game: ${before} -> ${after}`);
    if (errs.length) note('error', 'reload: ' + errs[0]); await p.close(); }

  }
  if (want('F')) {
  console.log('\nF. Resume from a travel code');
  { const { p: p0, errs } = await open(b);
    const code = await p0.evaluate(() => { const s = Engine.newState(STORY, 'merchant', 1, 7); s.route = 'N'; Engine.enter(STORY, s, 'n3'); s.silver = 9; return Engine.encode(STORY, WORLD, s, 4); });
    await p0.close(); const ctx2 = await b.newContext({ viewport: { width: 1366, height: 768 } }); const p = await ctx2.newPage(); p.on('pageerror', e => errs.push(String(e).slice(0, 240)));
    const clear = async () => { for (let i = 0; i < 12; i++) { const d = await p.evaluate(() => RPG.test.info()); if (!d || (!d.dlg && !d.over)) return; await p.keyboard.press(d.dlg === 'say' ? ' ' : 'Escape'); await sleep(140); } };
    await p.goto(URL + '?test=1#quiet'); await sleep(400);
    console.log('  title page:', await p.evaluate(() => (document.querySelector('#stage h1') || {}).innerText));
    await p.evaluate(() => { const d = document.querySelector('details.codein'); if (d) d.open = true; }); await sleep(200);
    const inp = await p.$('#f-code');
    if (inp) { await inp.fill(code); await p.click('[data-act="code"]'); await sleep(700);
      for (let i = 0; i < 3; i++) { const nx = await p.$('#stage [data-act="next"]'); if (!nx) break; await nx.click(); await sleep(500); }
      await p.evaluate(() => { if (RPG.test.info() && RPG.test.info().over) RPG.closeOver(); }); await sleep(300); await clear();
      const st = await p.evaluate(() => { const S = RPG.test.state(); return S && { scene: S.scene, role: S.role, silver: S.silver, walk: !!RPG.test.info() }; });
      console.log(`  resumed from ${code}: ${JSON.stringify(st)}`);
      if (st && st.walk) { await p.evaluate(() => RPG.test.go('silkboard')); await sleep(300); await clear(); await p.evaluate(() => RPG.test.go('yusuf')); await sleep(300); await clear(); await p.keyboard.press('j'); await sleep(250); await clear(); await p.keyboard.press('g'); await sleep(1500); await clear(); }
    } else note('resume', 'could not find the code box');
    if (errs.length) note('error', 'resume: ' + errs[0]); await p.close(); }

  }
  if (want('G')) {
  console.log('\nG. Trading by hand in every town');
  const TOWNS = ['s1', 's2', 's3', 'fork', 'n2', 'n3', 'p2', 'p3'];
  const sane = p => p.evaluate(() => { const S = RPG.test.state(), tr = S.tr, T = STORY.trade; const bad = []; if (!(S.silver >= 0) || S.silver !== Math.floor(S.silver)) bad.push('silver ' + S.silver); if (tr.silk < 0 || tr.purple < 0 || tr.silk + tr.purple > T.cap) bad.push('silk ' + tr.silk + '+' + tr.purple); if (![0, 1, 2, 3].includes(tr.dye)) bad.push('dye ' + tr.dye); if (tr.deal && !T.deals[tr.deal.at]) bad.push('deal ' + JSON.stringify(tr.deal)); return bad.join(', '); });
  for (const role of ['laborer', 'merchant']) {
    const { p, errs, info, clear } = await open(b);
    await p.evaluate(r => { const S = RPG.test.state(); S.role = r; S.silver = 14; S.tr.silk = r === 'merchant' ? 4 : 0; }, role);
    let picks = 0;
    for (const sc of TOWNS) {
      await enter(p, sc, role); await sleep(400); await clear();
      const ids = await p.evaluate(() => { const i = RPG.test.info(); return WORLD.maps[i.map].ents.filter(e => e.trade || e.silkboard).map(e => e.id); });
      for (const id of ids) for (let opt = 0; opt < 5; opt++) {
        await p.evaluate(id => RPG.test.go(id), id); await sleep(200);
        for (let k = 0; k < 6; k++) { const d = await info(); if (!d || d.dlg !== 'say') break; await p.keyboard.press(' '); await sleep(190); }
        const d = await info(); if (!d || d.dlg !== 'ask') { await clear(); break; }
        const n = await p.evaluate(() => document.querySelectorAll('#rpg-dlg [data-rpg="opt"]').length);
        if (opt >= n) { await clear(); break; }
        await sleep(260); await p.click(`#rpg-dlg [data-rpg="opt"][data-i="${opt}"]`); await sleep(300); picks++;
        const bad = await sane(p); if (bad) note('trade', `${role} ${sc} ${id} option ${opt}: ${bad}`);
        await clear();
      }
      await p.keyboard.press('j'); await sleep(200); await clear(); await p.keyboard.press('b'); await sleep(200); await clear();
    }
    // Read mode: press market buttons at random in every town
    await p.evaluate(() => document.querySelector('[data-act="mode"]').click()); await sleep(300);
    let seed = 99; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; let presses = 0;
    for (const sc of TOWNS) {
      await p.evaluate(([id, role]) => { const S = RPG.test.state(); S.role = role; S.silver = Math.max(S.silver, 9); S.route = id[0] === 'p' ? 'S' : id[0] === 'n' ? 'N' : S.route; Engine.enter(STORY, S, id); document.querySelector('[data-act="mode"]').click(); document.querySelector('[data-act="mode"]').click(); }, [sc, role]); await sleep(300);
      if (await p.evaluate(() => !!RPG.test.info())) { await p.evaluate(() => document.querySelector('[data-act="mode"]').click()); await sleep(300); }
      if (!(await p.evaluate(() => !!document.querySelector('#market')))) { note('read', `${role} ${sc}: no market box in Read mode`); continue; }
      for (let i = 0; i < 14; i++) {
        const n = await p.evaluate(() => document.querySelectorAll('#market button[data-act]').length); if (!n) break;
        await p.evaluate(k => document.querySelectorAll('#market button[data-act]')[k].click(), Math.floor(rnd() * n)); await sleep(90); presses++;
        const bad = await sane(p); if (bad) note('trade', `${role} ${sc} Read mode: ${bad}`);
      }
      if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) note('layout', `${role} ${sc}: the Read mode market is wider than the page`);
    }
    console.log(`  ${role}: ${picks} dialog options and ${presses} Read mode buttons pressed, ${errs.length} page errors; ends with ${await p.evaluate(() => { const S = RPG.test.state(); return S.silver + ' silver, ' + S.tr.silk + ' silk, ' + S.tr.purple + ' purple'; })}`);
    [...new Set(errs)].slice(0, 4).forEach(e => note('error', 'trade ' + role + ': ' + e));
    await p.close();
  }
  }
  await b.close(); srv.close();
  console.log(`\n${issues.length} ISSUES`); process.exit(0);
})().catch(e => { console.error('CRASH', e.stack); srv.close(); process.exit(1); });
