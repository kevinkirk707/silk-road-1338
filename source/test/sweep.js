/* QA sweep: in every place, use every thing, then try every gate. Collects page errors. Run: NODE_PATH=$(npm root -g) node test/sweep.js */
const { chromium } = require('playwright'), path = require('path');
const FILE = 'file://' + path.join(__dirname, '..', 'build', 'index.html'), sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu'] });
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } }), errs = [];
  p.on('pageerror', e => errs.push(String(e).slice(0, 200))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await p.goto(FILE + '?test=1#quiet'); await sleep(300);
  await p.click('[data-act="play"]'); await sleep(500);
  await p.evaluate(() => RPG.test.go('clerk')); await sleep(300);
  await p.selectOption('#f-month', '3'); await p.selectOption('#f-day', '14'); await p.click('[data-act="lot"]'); await sleep(300);
  await p.keyboard.press('Escape'); await sleep(400);
  const clear = async () => { for (let i = 0; i < 12; i++) { const d = await p.evaluate(() => { const i = RPG.test.info(); return i && (i.dlg || i.over); }); if (!d) return; await p.keyboard.press('Escape'); await sleep(120); } };
  const report = {};
  for (const sc of ['s1', 's2', 's3', 's4', 's5', 'fork', 'n1', 'n2', 'n3', 'p1', 'p2', 'p3']) {
    const e0 = errs.length;
    await p.evaluate(id => { const S = RPG.test.state(); S.route = id[0] === 'p' ? 'S' : 'N'; Engine.enter(STORY, S, id); document.querySelector('[data-act="mode"]').click(); document.querySelector('[data-act="mode"]').click(); }, sc); await sleep(450);
    await clear();
    const ids = await p.evaluate(() => { const i = RPG.test.info(); return Object.values(WORLD.maps[i.map].ents).filter(e => e.kind !== 'gate' && World.talks(e)).map(e => e.id); });
    let used = 0, stuck = [];
    for (const id of ids) { const okGo = await p.evaluate(id => RPG.test.go(id), id); if (!okGo) stuck.push(id); else used++; await sleep(150); for (let k = 0; k < 3; k++) { await p.keyboard.press(' '); await sleep(90); } await clear(); }
    await p.evaluate(() => RPG.test.solve()); await sleep(200);
    const map = await p.evaluate(() => RPG.test.info().map);
    report[sc] = { map, used, stuck, errors: errs.length - e0 };
    await p.screenshot({ path: path.join(__dirname, '..', 'build', 'qa-' + sc + '.png') });
  }
  console.log(JSON.stringify(report, null, 0).replace(/},/g, '},\n'));
  console.log('errors:', errs.length, [...new Set(errs)].slice(0, 8).join('\n'));
  // sandboxed frame start, as the artifact viewer shows it
  const f = await b.newPage(); const ferr = []; f.on('pageerror', e => ferr.push(String(e)));
  await f.setContent(`<iframe id=g sandbox="allow-scripts" style="width:1300px;height:740px" src="${FILE}?test=1#quiet"></iframe>`); await sleep(900);
  const fr = f.frames()[1]; await fr.click('[data-act="play"]'); await sleep(500); await fr.evaluate(() => RPG.test.go('clerk')); await sleep(300);
  await fr.selectOption('#f-month', '3'); await fr.selectOption('#f-day', '14'); await fr.click('[data-act="lot"]'); await sleep(400);
  console.log('sandboxed start:', JSON.stringify(await fr.evaluate(() => ({ over: RPG.test.info().over, role: RPG.test.state().role }))), 'errors', ferr.length);
  await b.close();
})().catch(e => { console.error('CRASH', e.message); process.exit(1); });
