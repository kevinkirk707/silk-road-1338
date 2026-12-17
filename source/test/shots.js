/* Screenshots of every main screen, for GUI review. NODE_PATH=$(npm root -g) node test/shots.js [tag] */
const { chromium } = require('playwright'), path = require('path'), http = require('http'), fs = require('fs');
const sleep = ms => new Promise(r => setTimeout(r, ms)), tag = process.argv[2] || 'before';
const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(fs.readFileSync(path.join(__dirname, '..', 'build', 'index.html'))); }).listen(8780);
const out = n => path.join(__dirname, '..', 'build', 'gui', `${tag}-${n}.png`);
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  for (const [dev, opt] of [['cb', { viewport: { width: 1366, height: 768 } }], ['ph', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }]]) {
    const p = await b.newPage(opt), errs = []; p.on('pageerror', e => errs.push(String(e)));
    const shot = async n => p.screenshot({ path: out(dev + '-' + n), fullPage: n.startsWith('page') });
    await p.goto('http://localhost:8780/index.html?test=1#quiet'); await sleep(500); await shot('01-title');
    if (dev === 'ph') await p.tap('[data-act="play"]'); else await p.keyboard.press('Enter'); await sleep(600); await shot('02-start');
    await p.evaluate(() => RPG.test.go('clerk')); await sleep(400); await shot('03-lottery');
    await p.selectOption('#f-month', '3'); await p.selectOption('#f-day', '14'); await p.click('[data-act="lot"]'); await sleep(600); await shot('04-reveal');
    await p.evaluate(() => RPG.closeOver()); await sleep(500); await shot('05-walk');
    await p.evaluate(() => RPG.test.go('yusuf')); await sleep(500); await shot('06-talk');
    for (let i = 0; i < 5; i++) { if ((await p.evaluate(() => RPG.test.info().dlg)) === 'ask') break; await p.evaluate(() => { const b = document.querySelector('#rpg-dlg [data-rpg="next"]'); if (b) b.click(); }); await sleep(300); }
    await shot('07-ask');
    await p.evaluate(() => { const a = World.asked(RPG.test.state(), 's1', 'yusuf'); a.know = 1; a.else = 1; }); 
    await p.evaluate(() => { const b = [...document.querySelectorAll('#rpg-dlg [data-rpg="opt"]')].find(x => /Stamp/.test(x.innerText)); if (b) b.click(); }); await sleep(500); await shot('08-sort');
    await p.evaluate(() => RPG.closeOver()); await sleep(300);
    await p.evaluate(() => { for (let i = 0; i < 5; i++) { const b = document.querySelector('#rpg-dlg [data-rpg="next"]'); if (b) b.click(); } }); await sleep(200);
    await p.keyboard.press('Escape'); await sleep(300);
    await p.evaluate(() => RPG.test.solve()); await sleep(500); await shot('09-ready');
    await p.evaluate(() => { document.querySelector('[data-act="mode"]').click(); }); await sleep(600); await shot('page-10-read');
    await p.evaluate(() => { document.querySelector('[data-act="mode"]').click(); }); await sleep(600);
    await p.keyboard.press('j'); await sleep(400); await shot('11-journal'); await p.evaluate(() => RPG.closeOver()); await sleep(300);
    await p.evaluate(() => RPG.test.commit('a')); await sleep(700); await shot('page-12-result');
    for (let i = 0; i < 4 && !(await p.$('[data-act="mode"]')); i++) { await p.evaluate(() => { const b = document.querySelector('#stage [data-act="next"]'); if (b) b.click(); }); await sleep(500); }
    await p.evaluate(() => { if (RPG.test.info() && RPG.test.info().over) RPG.closeOver(); }); await sleep(300);
    // death page
    await p.evaluate(() => { const S = RPG.test.state(); Engine.enter(STORY, S, 's3'); document.querySelector('[data-act="mode"]').click(); document.querySelector('[data-act="mode"]').click(); }); await sleep(500);
    const dc = await p.evaluate(() => STORY.scenes.s3.choices.find(c => c.fate).id); await p.evaluate(c => RPG.test.commit(c), dc); await sleep(800); await shot('page-13-death');
    for (let i = 0; i < 4 && !(await p.$('[data-act="mode"]')); i++) { await p.evaluate(() => { const b = document.querySelector('#stage [data-act="retry"], #stage [data-act="next"]'); if (b) b.click(); }); await sleep(500); }
    await p.evaluate(() => { if (RPG.test.info() && RPG.test.info().over) RPG.closeOver(); }); await sleep(300);
    // ending
    await p.evaluate(() => { const S = RPG.test.state(); S.route = 'N'; S.dog = { name: 'Bori', mood: 3 }; Engine.enter(STORY, S, 'end'); S.ended = 'arrived'; document.querySelector('[data-act="mode"]').click(); const m2 = document.querySelector('[data-act="mode"]'); if (m2) m2.click(); }); await sleep(700); await shot('page-14-end');
    const toEt = await p.$('[data-act="toEt"]'); if (toEt) { await toEt.click(); await sleep(400); await shot('page-15-et');
      for (let part = 0; part < 3; part++) { const id = await p.evaluate(i => STORY.exitTicket.parts[i].options.find(o => o.ok).id, part); await p.click(`[data-act="etPick"][data-c="${id}"]`); await sleep(200); await p.click('[data-act="etNext"]'); await sleep(300); }
      await shot('page-16-final'); }
    console.log(dev, 'errors:', errs.length, errs.slice(0, 2).join(' | '));
    await p.close();
  }
  await b.close(); srv.close();
})().catch(e => { console.error(e); srv.close(); process.exit(1); });
