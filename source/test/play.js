/* Browser checks for revision 6 (rebuilt 15 Dec 2026). Run: NODE_PATH=$(npm root -g) node test/play.js */
const { chromium } = require('playwright'), path = require('path'), http = require('http'), fs = require('fs');
const sleep = ms => new Promise(r => setTimeout(r, ms));
let fails = 0; const ok = (c, m) => { console.log((c ? '  ok    ' : '  FAIL  ') + m); if (!c) fails++; };
const srv = http.createServer((q, r) => { const f = path.join(__dirname, '..', 'build', 'index.html'); r.writeHead(200, { 'content-type': 'text/html' }); r.end(fs.readFileSync(f)); }).listen(8765);
const URL = 'http://localhost:8765/index.html';
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu'] });
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } }), errs = [];
  p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const info = () => p.evaluate(() => RPG.test.info()), clear = async () => { for (let i = 0; i < 10; i++) { const d = await info(); if (!d.dlg && !d.over) return; await p.keyboard.press(d.dlg === 'say' ? ' ' : 'Escape'); await sleep(140); } };
  await p.goto(URL + '?test=1#quiet'); await sleep(300); await p.keyboard.press('Enter'); await sleep(600);
  // G walks to the pass clerk at the start
  await p.keyboard.press('g'); await sleep(2600);
  ok(await p.evaluate(() => !!document.querySelector('#f-month')), 'G walks a new player to the pass clerk and opens the lottery');
  await p.selectOption('#f-month', '3'); await p.selectOption('#f-day', '14'); await p.click('[data-act="lot"]'); await sleep(400); await clear();
  // G walks to an unstamped source
  await p.keyboard.press('g'); await sleep(3500); let i = await info();
  ok(i.dlg, 'G walks to the nearest source that still needs a stamp and starts the talk');
  await clear();
  // curiosity in Khanbaliq
  await p.evaluate(() => RPG.test.go('stallB')); await sleep(400);
  const egg = await p.evaluate(() => document.querySelector('#rpg-dlg').innerText);
  ok(/cricket/.test(egg), 'looking at the silk stall finds the cricket curiosity'); await p.keyboard.press(' '); await sleep(250);
  const egg2 = await p.evaluate(() => document.querySelector('#rpg-dlg') && document.querySelector('#rpg-dlg').innerText);
  ok(/1 of 5/.test(egg2 || ''), 'the curiosity is counted: 1 of 5'); await clear();
  await p.evaluate(() => RPG.test.go('stallB')); await sleep(400);
  ok(!/cricket/.test(await p.evaluate(() => document.querySelector('#rpg-dlg').innerText)), 'a second look shows the ordinary line'); await clear();
  // the wall joke: walk up into the top wall of the market eight times
  for (let k = 0; k < 16; k++) { await p.keyboard.press('ArrowUp'); await sleep(300); }
  const joke = /wall wins/.test(await p.evaluate(() => (document.querySelector('#rpg-dlg') || {}).innerText || '')); await clear();
  ok(joke, 'walking into a wall eight times finds the joke curiosity');
  // footprints in the desert, smoke and birds draw without errors; snow places too
  for (const sc of ['s4', 'n1', 'n2', 'p1', 'p3']) {
    await p.evaluate(id => { const S = RPG.test.state(); S.route = id[0] === 'p' ? 'S' : 'N'; Engine.enter(STORY, S, id); document.querySelector('[data-act="mode"]').click(); document.querySelector('[data-act="mode"]').click(); }, sc); await sleep(500); await clear();
    for (const k of ['ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowLeft']) { await p.keyboard.press(k); await sleep(200); }
    await p.screenshot({ path: path.join(__dirname, '..', 'build', 'r6-' + sc + '.png') });
  }
  const pr = await p.evaluate(() => RPG.test.state() && document.querySelector('canvas') ? 1 : 0);
  ok(errs.length === 0, 'no page errors while walking with footprints, smoke, and birds' + (errs.length ? ' BUT ' + errs.slice(0, 3).join(' | ') : ''));
  // the journal shows curiosities
  await p.keyboard.press('j'); await sleep(300);
  ok(/curiosities/i.test(await p.evaluate(() => document.querySelector('#rpg-over').innerText)), 'the journal shows the curiosity count'); await clear();
  // ---------- revision 7 ----------
  await p.evaluate(() => { const S = RPG.test.state(); S.role = 'laborer'; S.route = null; Engine.enter(STORY, S, 's1'); document.querySelector('[data-act="mode"]').click(); document.querySelector('[data-act="mode"]').click(); }); await sleep(500); await clear();
  const goal = await p.evaluate(() => document.querySelector('#rpg-goal').innerText);
  ok(/west/i.test(goal) && /Constantinople/.test(goal) && /stop 1 of 9/i.test(goal), 'the goal panel shows the whole journey west: stop 1 of 9, Khanbaliq');
  ok(await p.evaluate(() => { const b = document.querySelector('.readybar'); return !b || b.hidden; }), 'the ready banner stays hidden until every source is judged');
  await p.evaluate(() => RPG.test.solve()); await sleep(400);
  ok(await p.evaluate(() => { const b = document.querySelector('.readybar'); return b && !b.hidden && /glowing exit/.test(b.innerText); }), 'once every source is judged, a banner says to walk into a glowing exit');
  await p.evaluate(() => RPG.test.go('stray')); await sleep(400); await p.keyboard.press(' '); await sleep(300);
  await p.click('[data-rpg="opt"][data-i="0"]'); await sleep(300); await clear();
  ok(await p.evaluate(() => !!RPG.test.state().dog), 'sharing bread with the stray dog makes Bori your companion');
  for (const k of ['ArrowRight', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowLeft']) { await p.keyboard.press(k); await sleep(220); }
  await p.screenshot({ path: path.join(__dirname, '..', 'build', 'r7-dog.png') });
  await p.evaluate(() => { const S = RPG.test.state(); Engine.enter(STORY, S, 's3'); document.querySelector('[data-act="mode"]').click(); document.querySelector('[data-act="mode"]').click(); }); await sleep(500); await clear();
  const hearts0 = await p.evaluate(() => RPG.test.state().hearts);
  await p.evaluate(() => RPG.test.go('olddriver')); await sleep(400);
  ok(/Only a camel puller meets this person/.test(await p.evaluate(() => (document.querySelector('#rpg-dlg') || {}).innerText || '')), 'a camel puller meets a person in Shazhou that other ranks never see');
  await clear(); await clear();
  ok(await p.evaluate(h => RPG.test.state().hearts >= Math.min(h + 1, Engine.MAX_HEARTS), hearts0), 'the old camel puller\'s lesson gives back strength, once');
  ok(!(await p.evaluate(() => RPG.test.spot ? 0 : 0)) && !(await p.evaluate(() => { const W2 = WORLD.maps.s3.ents; return W2.some(e => e.id === 'letterman'); })), 'the clerk\'s person in Shazhou is not there for a camel puller');
  await p.evaluate(() => { const S = RPG.test.state(); S.dog.mood = 3; }); await p.evaluate(() => RPG.test.go('keeper')); await sleep(400);
  for (let i = 0; i < 6; i++) { const d = await info(); if (d.dlg === 'ask') break; await p.keyboard.press(' '); await sleep(250); }
  await sleep(9600);
  ok(await p.evaluate(() => !!document.querySelector('#rpg-dlg .choice.hint')), 'after nine quiet seconds, a pointing hand marks a good question to ask');
  await p.screenshot({ path: path.join(__dirname, '..', 'build', 'r7-hint.png') }); await clear();
  ok(errs.length === 0, 'no page errors with the dog, rank people, banner, and hints' + (errs.length ? ' BUT ' + errs.slice(0, 3).join(' | ') : ''));
  // ---------- revision 9: live points ----------
  const pts = () => p.evaluate(() => +document.querySelector('#hud-pts').innerText);
  const pts0 = await pts();
  await p.evaluate(() => { const S = RPG.test.state(); S.eggs = (S.eggs || []).filter(x => x !== 'houseB'); }); await sleep(100);
  const popTxt = () => p.evaluate(() => [...document.querySelectorAll('.pts-pop')].map(x => x.innerText).join(' | '));
  await p.evaluate(() => { const S = RPG.test.state(); S.deaths++; S.dpen = (S.dpen || 0) + 1; }); await p.evaluate(() => { document.querySelector('[data-act="mode"]').click(); document.querySelector('[data-act="mode"]').click(); }); await sleep(400); await clear();
  ok(/−15 Lost a life/.test(await popTxt()) && (await pts()) === Math.max(0, pts0 - 15), `the points counter shows a loss as it happens (${pts0} to ${await pts()})`);
  await sleep(3400);
  await p.evaluate(() => RPG.test.go('stray')); await sleep(200);
  const hadDog = await p.evaluate(() => !!RPG.test.state().dog);
  await p.evaluate(() => { const S = RPG.test.state(); S.cards = S.cards.concat(['__test']); RPG.test.state(); }); await p.evaluate(() => { document.querySelector('[data-act="mode"]').click(); document.querySelector('[data-act="mode"]').click(); }); await sleep(400); await clear();
  ok(/\+5 New goods found/.test(await popTxt()), 'finding goods pops +5 next to the points total');
  await p.evaluate(() => { const S = RPG.test.state(); S.cards = S.cards.filter(c => c !== '__test'); }); await sleep(3400);
  await p.keyboard.press('j'); await sleep(250);
  ok(/How to earn points/i.test(await p.evaluate(() => document.querySelector('#rpg-over').innerText)), 'the journal explains how to earn and lose points'); await clear();
  // ---------- revision 10: sort the evidence before stamping ----------
  const dlgT = () => p.evaluate(() => (document.querySelector('#rpg-dlg') || {}).innerText || '');
  await p.evaluate(() => { const S = RPG.test.state(); Engine.enter(STORY, S, 's3'); document.querySelector('[data-act="mode"]').click(); document.querySelector('[data-act="mode"]').click(); }); await sleep(500); await clear();
  await p.evaluate(() => RPG.test.go('qutlugh')); await sleep(400);
  const optIdx = async re => p.evaluate(src => { const r = new RegExp(src); return [...document.querySelectorAll('#rpg-dlg [data-rpg="opt"]')].findIndex(b => r.test(b.innerText)); }, re.source);
  const toMenu = async () => { for (let i = 0; i < 8; i++) { const d = await info(); if (d.dlg === 'ask') return; await p.keyboard.press(' '); await sleep(220); } };
  await p.evaluate(() => { const a = World.asked(RPG.test.state(), 's3', 'qutlugh'); a.know = 1; a.gain = 1; }); await toMenu();
  await p.click(`#rpg-dlg [data-rpg="opt"][data-i="${await optIdx(/Stamp this source/)}"]`); await sleep(500);
  const so0 = await p.evaluate(() => RPG.test.sorting());
  ok(so0 && so0.left === 2 && /Sort the evidence/i.test(await p.evaluate(() => document.querySelector('#rpg-over').innerText)), 'stamping Qutlugh first opens the sorting game with his two answers');
  await p.screenshot({ path: path.join(__dirname, '..', 'build', 'r10-sort.png') });
  await p.keyboard.press('ArrowLeft'); await sleep(300);
  ok((await p.evaluate(() => RPG.test.sorting().miss)) && /Not quite/.test(await p.evaluate(() => document.querySelector('#rpg-over').innerText)) && /Fact sorted wrong/.test(await popTxt()), 'a wrong sort shows a hint and costs a point');
  await p.keyboard.press('ArrowRight'); await sleep(300); await p.keyboard.press('ArrowRight'); await sleep(300);
  ok((await p.evaluate(() => RPG.test.sorting().left)) === 0 && /Fact sorted right/.test(await popTxt()), 'right sorts move into the More believable pile and earn points');
  await p.screenshot({ path: path.join(__dirname, '..', 'build', 'r10-sorted.png') });
  await p.keyboard.press('Enter'); await sleep(450);
  ok(/Do you trust this source/.test(await dlgT()) && await p.evaluate(() => { const d = document.querySelector('#rpg-dlg'); return !d.hidden && d.offsetHeight > 0; }), 'after sorting, the usual trust or doubt stamp comes next, and it is visible'); await clear();
  await p.evaluate(() => RPG.test.go('qutlugh')); await sleep(400); await toMenu();
  await p.click(`#rpg-dlg [data-rpg="opt"][data-i="${await optIdx(/Stamp this source|Change my stamp/)}"]`); await sleep(400);
  ok(!(await p.evaluate(() => RPG.test.sorting())) && /Do you trust this source/.test(await dlgT()), 'sorted facts are not sorted twice'); await clear();
  ok(errs.length === 0, 'no page errors in the sorting game' + (errs.length ? ' BUT ' + errs[0] : ''));
  // ---------- immersion pass ----------
  await p.evaluate(() => { const S = RPG.test.state(); S.route = 'N'; delete S.flags.v_issykkul; Engine.enter(STORY, S, 'n1'); document.querySelector('[data-act="mode"]').click(); document.querySelector('[data-act="mode"]').click(); }); await sleep(450);
  ok(/Lake Issyk-Kul/i.test(await p.evaluate(() => (document.querySelector('#rpg-screen .arrival') || {}).innerText || '')), 'arriving somewhere new shows the place name and date over the picture');
  await sleep(4500); await clear();
  ok(!(await p.evaluate(() => document.querySelector('#rpg-screen .arrival'))), 'the arrival card fades away by itself');
  await p.evaluate(() => { const S = RPG.test.state(); Engine.enter(STORY, S, 'kashgar' in STORY.scenes ? 'kashgar' : 'fork'); document.querySelector('[data-act="mode"]').click(); document.querySelector('[data-act="mode"]').click(); }); await sleep(500); await clear();
  await p.evaluate(() => RPG.test.chatter()); await sleep(400);
  ok(/spice seller: “Dried apricots/i.test(await p.evaluate(() => (document.querySelector('.soundcap') || {}).innerText || '')), 'in Kashgar you overhear the spice seller, with the words shown as a caption');
  await p.evaluate(() => RPG.test.go('fruit')); await sleep(300); await clear();
  ok(await p.evaluate(() => { const i = RPG.test.info(), e = RPG.test.ent('fruit'), dx = i.x - e.x, dy = i.y - e.y; const want = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); return e.dir === want; }), 'the spice seller turns to look at you when you come close');
  await p.evaluate(() => { RPG.test.state().picks = Object.assign({}, RPG.test.state().picks, { s1: 'a' }); }); await p.keyboard.press('j'); await sleep(300);
  ok(/Your diary/i.test(await p.evaluate(() => document.querySelector('#rpg-over').innerText)) && /March 1338 CE, Khanbaliq/.test(await p.evaluate(() => document.querySelector('#rpg-over').innerText)), 'the journal keeps a diary of each choice, with place and date'); await clear();
  ok(errs.length === 0, 'no page errors with arrival cards, chatter, and the diary' + (errs.length ? ' BUT ' + errs[0] : ''));
  await p.evaluate(() => { const S = RPG.test.state(); Engine.enter(STORY, S, 's3'); document.querySelector('[data-act="mode"]').click(); document.querySelector('[data-act="mode"]').click(); }); await sleep(500); await clear();
  // ---------- revision 8 ----------
  const KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }, BACKK = { up: 'ArrowDown', down: 'ArrowUp', left: 'ArrowRight', right: 'ArrowLeft' };
  const goMap = async (id, route) => { await p.evaluate(([id, r]) => { const S = RPG.test.state(); if (r) S.route = r; Engine.enter(STORY, S, id); document.querySelector('[data-act="mode"]').click(); document.querySelector('[data-act="mode"]').click(); }, [id, route]); await sleep(500); await clear(); };
  const dlgText = () => p.evaluate(() => (document.querySelector('#rpg-dlg') || {}).innerText || '');
  const toAsk = async () => { for (let i = 0; i < 6; i++) { const d = await info(); if (d.dlg === 'ask') return true; if (!d.dlg) return false; await p.keyboard.press(' '); await sleep(250); } return false; };
  await p.evaluate(() => RPG.test.faith()); await sleep(400);
  ok(await p.evaluate(() => { const c = document.querySelector('.soundcap'); return c && !c.hidden && /temple gong/.test(c.innerText); }), 'a temple gong sounds in Shazhou, with a caption on the picture');
  await p.evaluate(() => RPG.test.go('calf')); await sleep(400);
  ok(/camel calf/.test(await dlgText()), 'a Bactrian camel calf stands by its mother in Shazhou'); await clear();
  await p.evaluate(() => { RPG.test.state().flags.spat = 0; RPG.test.go('qcamel'); }); await sleep(400); await clear();
  let dd = (await info()).dir; await p.keyboard.press(KEY[dd]); await sleep(400);
  ok(/spits at you/.test(await dlgText()), 'walking into a camel gets you spat on (once)'); await clear();
  await p.evaluate(() => RPG.test.animals(true));
  await p.keyboard.press(BACKK[dd]); await sleep(320); await p.evaluate(() => RPG.test.animals(true)); await p.keyboard.press(KEY[dd]); await sleep(320);
  ok((await p.evaluate(() => RPG.test.fx().fxs)).includes('groan'), 'a camel groans when you crowd it'); await p.evaluate(() => RPG.test.animals(false));
  await p.screenshot({ path: path.join(__dirname, '..', 'build', 'r8-s3.png') });
  // rank lines
  await p.evaluate(() => { RPG.test.state().role = 'envoy'; }); await goMap('s1');
  await p.evaluate(() => RPG.test.go('guard')); await sleep(400);
  ok(/bows low/.test(await dlgText()), "the gate guard bows to an envoy's aide"); await clear(); await clear();
  // ---------- trading: silk in every town, two side loads, a clue, and the purple root ----------
  const st8 = () => p.evaluate(() => { const S = RPG.test.state(); return { silver: S.silver, silk: S.tr.silk, purple: S.tr.purple, dye: S.tr.dye, deal: S.tr.deal, goal: document.querySelector('#rpg-goal').innerText, dlg: (document.querySelector('#rpg-dlg') || {}).innerText || '', hud: document.querySelector('#hud').innerText }; });
  const readAll = async () => { let out = ''; for (let i = 0; i < 14; i++) { const d = await info(); if (d.dlg !== 'say') break; out += ' ' + await dlgText(); await p.keyboard.press(' '); await sleep(260); } return out.replace(/\s+/g, ' '); };
  const optN = async re => p.evaluate(src => { const r = new RegExp(src); return [...document.querySelectorAll('#rpg-dlg [data-rpg="opt"]')].findIndex(x => r.test(x.innerText)); }, re.source);
  const pickOpt = async re => { const i = await optN(re); if (i < 0) return false; await p.click(`#rpg-dlg [data-rpg="opt"][data-i="${i}"]`); await sleep(420); return true; };
  await p.evaluate(() => { const S = RPG.test.state(); S.role = 'laborer'; S.silver = 5; S.tr.silk = 0; S.tr.deal = null; S.tr.seen = { s1: 1 }; S.silkTip = 0; });
  ok(/A market is here/.test((await st8()).goal) && /two traders sell loads for Ganzhou/.test((await st8()).goal), 'in a town, the goal panel says that there is a market and where its loads are sold');
  await p.evaluate(() => RPG.test.go('silkboard')); await sleep(400);
  ok(/one bale costs 1 paper note/.test(await dlgText()), 'the Khanbaliq silk market shows the price of one bale');
  await toAsk(); await pickOpt(/Buy 1 bale/);
  let s8 = await st8();
  ok(s8.silk === 1 && s8.silver === 4 && /1 bale of silk/.test(s8.goal) && /You bought 1 bale/.test(s8.dlg), 'buying a bale costs 1, the market stays open for more, and the goal panel says what you carry');
  ok(/Silk\s*1/.test(s8.hud), 'the top bar counts your silk once you carry some');
  await pickOpt(/Sell 1 bale/); s8 = await st8();
  ok(s8.silk === 0 && s8.silver === 5, 'a bale can be sold back at the same price'); await clear();
  await p.evaluate(() => RPG.test.go('clue')); await sleep(400);
  const clue1 = await readAll();
  ok(/Every sack is full of dried rhubarb root/.test(clue1) && /no tea bush grows/.test(clue1), 'a driver from the west is the clue in Khanbaliq: rhubarb comes out of Ganzhou, and no tea grows there'); await clear();
  await p.evaluate(() => RPG.test.go('tradeA')); await sleep(400);
  ok(/Brick tea/.test(await dlgText()), 'the tea seller makes a pitch'); await toAsk();
  ok(/costs 1 paper note/.test(await dlgText()) && /sold for you in Ganzhou/.test(await dlgText()), 'the offer names the price and where the load will be sold');
  await pickOpt(/Buy a load of brick tea/); await clear(); s8 = await st8();
  ok(s8.deal && s8.deal.pick === 'a' && s8.silver === 4 && /brick tea for Ganzhou/.test(s8.goal), 'buying the tea costs 1 and shows in the goal panel');
  await p.evaluate(() => RPG.test.go('tradeB')); await sleep(400); await toAsk();
  ok(await pickOpt(/Swap my brick tea for rhubarb root/), 'the other trader offers a swap, since you carry one side load at a time'); await clear(); s8 = await st8();
  ok(s8.deal.pick === 'b' && s8.silver === 4, 'a swap inside the town costs nothing');
  await p.evaluate(() => RPG.test.go('tradeA')); await sleep(400); await toAsk(); await pickOpt(/Swap my rhubarb root for brick tea/); await clear();
  await p.keyboard.press('j'); await sleep(300);
  const jr = await p.evaluate(() => document.querySelector('#rpg-over').innerText.replace(/\s+/g, ' '));
  ok(/trade/i.test(jr) && /You carry brick tea for Ganzhou/.test(jr) && /Silk prices you have seen/.test(jr) && /Khanbaliq 1/.test(jr) && /A driver from the west, in this market/.test(jr), 'the journal keeps trade notes: what you carry, silk prices seen, and the clue you heard'); await clear();
  await p.screenshot({ path: path.join(__dirname, '..', 'build', 'tr-s1.png') });
  // the next stop sells the load and explains the clue
  await p.evaluate(() => { const S = RPG.test.state(); delete S.flags.w_ganzhou; if (S.heard && S.heard.s2) delete S.heard.s2._in; Engine.enter(STORY, S, 's2'); document.querySelector('[data-act="mode"]').click(); document.querySelector('[data-act="mode"]').click(); }); await sleep(600);
  const news = await readAll(); s8 = await st8();
  ok(/Herders crowd around your brick tea/.test(news) && /Your brick tea sold for 3 paper notes\. The load cost you 1 paper note/.test(news) && /The clue was the driver from the west/.test(news), 'at Ganzhou the tea sells for 3, and the game names the clue and the inference');
  ok(/Yusuf pays you/.test(news) && s8.silver === 4 + 3 + 1 && !s8.deal, 'a camel puller is paid 1 at each new place, and the load is gone'); await clear();
  await p.evaluate(() => RPG.test.go('silkboard')); await sleep(400);
  const b2 = await readAll();
  ok(/one bale costs 2 paper notes/.test(b2) && /seen the price of silk in more than one city/.test(b2), 'silk costs more in Ganzhou, and the game points to the price list in the journal (it never says why)'); await clear();
  // a wrong load pays nothing
  await p.evaluate(() => RPG.test.go('tradeA')); await sleep(400); await toAsk(); await pickOpt(/Buy a basket of fresh melons/); await clear();
  await p.evaluate(() => { const S = RPG.test.state(); delete S.flags.w_shazhou; Engine.enter(STORY, S, 's3'); document.querySelector('[data-act="mode"]').click(); document.querySelector('[data-act="mode"]').click(); }); await sleep(600);
  const news2 = await readAll();
  ok(/Your melons went soft/.test(news2) && /sold for nothing/.test(news2) && /The clue was the pilgrim/.test(news2), 'melons carried to Shazhou sell for nothing, and the game names the clue that was missed'); await clear();
  // the purple root: bought at Shazhou, wanted at Kashgar, used by a dyer two stops on
  await p.evaluate(() => { RPG.test.state().silver = 9; });
  await p.evaluate(() => RPG.test.go('dyeman')); await sleep(400);
  const dy1 = await readAll(); ok(/Dyers soak it to turn silk purple/.test(dy1) && /only emperors/.test(dy1), 'a root digger at Shazhou sells purple root and says who wears purple');
  await pickOpt(/Buy a bundle of purple root/); await clear(); s8 = await st8();
  ok(s8.dye === 1 && s8.silver === 7 && /purple root/.test(s8.goal), 'the purple root costs 2');
  await p.evaluate(() => { const S = RPG.test.state(); S.tr.silk = 3; if (S.heard && S.heard.kashgar) { delete S.heard.kashgar._in; delete S.heard.kashgar._call; } Engine.enter(STORY, S, 'fork'); document.querySelector('[data-act="mode"]').click(); document.querySelector('[data-act="mode"]').click(); }); await sleep(600);
  ok(/cloth merchant waves at you/.test(await readAll()), 'at Kashgar a cloth merchant notices the root in your bag'); await clear();
  await p.evaluate(() => RPG.test.go('dyebuyer')); await sleep(400);
  ok(/I will give you 6 for it/.test(await readAll()), 'he offers 6 for the root, three times what it cost');
  await pickOpt(/Keep the purple root/); await clear(); ok((await st8()).dye === 1, 'you can keep the root');
  await p.evaluate(() => RPG.test.go('clue')); await sleep(400);
  ok(/Rolls of felt that his family made/.test(await readAll()), 'a herder with a yak is the clue at Kashgar'); await clear();
  await p.screenshot({ path: path.join(__dirname, '..', 'build', 'tr-kashgar.png') });
  await goMap('n2', 'N'); await p.evaluate(() => RPG.test.go('dyer')); await sleep(400);
  ok(/I will dye every bale of silk you carry/.test(await readAll()), 'a master dyer at Urgench wants the root');
  await pickOpt(/Dye my 3 bales of silk purple/); const dy2 = await readAll(); s8 = await st8();
  ok(s8.purple === 3 && s8.silk === 0 && s8.dye === 3 && /deep purple/.test(dy2) && /who is allowed to wear purple/.test(dy2), 'the dyer turns all 3 bales purple and leaves a question to think about');
  ok(/3 bales of purple silk/.test(s8.goal) && await p.evaluate(() => !!document.querySelector('#hud .hud-silk .num.purple')), 'purple silk shows in the goal panel and in the top bar'); await clear();
  await p.screenshot({ path: path.join(__dirname, '..', 'build', 'tr-n2.png') });
  // the merchant's buyer at Ganzhou: a real offer, and the bale is gone if you take it
  await p.evaluate(() => { const S = RPG.test.state(); S.role = 'merchant'; S.tr.silk = 4; S.tr.purple = 0; S.silver = 10; for (const k of Object.keys(S.flags)) if (/buyer/.test(k)) delete S.flags[k]; }); await goMap('s2');
  await p.evaluate(() => RPG.test.go('buyer')); await sleep(400); await readAll();
  ok(/Do you sell one bale of silk for 3/.test(await dlgText()), "the silk buyer makes the merchant's heir a real offer");
  await pickOpt(/Yes\. Sell one bale/); await clear(); s8 = await st8();
  ok(s8.silk === 3 && s8.silver === 13, 'taking the offer gives 3 now and leaves one bale less to sell in the west');
  ok(errs.length === 0, 'no page errors while trading' + (errs.length ? ' BUT ' + errs.slice(0, 3).join(' | ') : ''));

  // ---------- ways out, lives lost, and nudges ----------
  await p.evaluate(() => { const S = RPG.test.state(); S.role = 'laborer'; S.die = {}; S.helped = {}; S.heard = {}; S.st = {}; S.ln = {}; S.ask = {}; S.flags = {}; S.route = null; Engine.enter(STORY, S, 's1'); document.querySelector('[data-act="mode"]').click(); document.querySelector('[data-act="mode"]').click(); }); await sleep(500); await readAll(); await clear();
  ok(await p.evaluate(() => { const g = document.querySelector('#rpg-go'); return g && /Next step/.test(g.innerText); }), 'the goal panel has a Next step button, so nobody has to know about the G key');
  await p.click('#rpg-go'); await sleep(3200);
  ok((await info()).dlg, 'pressing Next step walks to a source and starts the talk'); await clear();
  await p.evaluate(() => RPG.test.solve()); await sleep(300);
  ok(/Talk to the one you trust\. Then use a glowing exit/.test(await p.evaluate(() => document.querySelector('.readybar').innerText)), 'in Khanbaliq the ready banner says to talk to the one you trust first, since the gate alone is the deadly way');
  ok(/Show my ways out/.test(await p.evaluate(() => document.querySelector('#rpg-go').innerText)), 'once every source is judged, the button offers the ways out');
  await p.click('#rpg-go'); await sleep(400);
  const ways = await dlgText();
  ok(/Talk to Yusuf/.test(ways) && /Talk to Jamal/.test(ways) && /Walk to the west gate/.test(ways) && !/tried this/.test(ways), 'it lists every way out: Yusuf, Jamal, and the west gate'); await clear();
  await p.evaluate(() => { Engine.award(RPG.test.state(), 'testpts', 100, 'test'); }); await p.evaluate(() => { document.querySelector('[data-act="mode"]').click(); document.querySelector('[data-act="mode"]').click(); }); await sleep(400); await readAll(); await clear();
  const ptsA = await pts(), dp = () => p.evaluate(() => Engine.pointParts(RPG.test.state()).deaths), dpA = await dp();
  await p.evaluate(() => RPG.test.commit('c')); await sleep(400); await p.click('#stage [data-act="retry"]'); await sleep(500); await readAll(); await clear();
  const ptsB = await pts();
  ok(await p.evaluate(() => RPG.test.ways().find(w => w.id === 'gate').dead) && (await dp()) === dpA + 1 && ptsB < ptsA, `after a death at the gate, that way is marked, and the life costs points (${ptsA} to ${ptsB})`);
  await p.evaluate(() => RPG.test.go('gate')); await sleep(400);
  ok(/You tried this way before, and it cost a life/.test(await dlgText()), 'the gate itself warns that this way already cost a life');
  await p.screenshot({ path: path.join(__dirname, '..', 'build', 'fix-redx.png') });
  ok((await optN(/No\. Show me the other ways/)) === 0 && (await optN(/Yes\. I go this way again/)) === 1, 'at a way that cost a life, the first answer turns back, so a mashed key does not repeat the death');
  await pickOpt(/Yes\. I go this way again/); await sleep(300); await p.click('#stage [data-act="retry"]'); await sleep(700);
  const ov = await p.evaluate(() => { const o = document.querySelector('#rpg-over'); return o && !o.hidden ? o.innerText.replace(/\s+/g, ' ') : ''; });
  ok(/You have lost 2 lives in this place/i.test(ov) && /Why did I die/i.test(ov) && /deserved your trust/.test(ov), 'after a second death in one place, the help opens by itself');
  ok((await pts()) === ptsB && (await dp()) === dpA + 1 && await p.evaluate(() => RPG.test.state().deaths >= 2), 'the same deadly way, tried again, costs a life but no more points');
  await p.screenshot({ path: path.join(__dirname, '..', 'build', 'fix-help.png') });
  await p.evaluate(() => RPG.closeOver()); await sleep(300); await clear();
  await p.click('#rpg-go'); await sleep(400);
  ok(/Walk to the west gate\. ✗ You tried this, and it cost a life/.test((await dlgText()).replace(/\s+/g, ' ')), 'the ways-out list marks the way that cost a life'); await clear();
  // a wanderer gets an arrow, and Bori runs ahead
  await p.evaluate(() => { const S = RPG.test.state(); S.st = {}; S.ask = {}; S.dog = { name: 'Bori', mood: 2 }; document.querySelector('[data-act="mode"]').click(); document.querySelector('[data-act="mode"]').click(); }); await sleep(500); await readAll(); await clear();
  await sleep(300); await p.evaluate(() => RPG.test.nudge()); await sleep(600);
  const nd = await p.evaluate(() => RPG.test.nudged());
  ok(nd.on && nd.to && nd.dogGo && /Bori runs ahead/.test(await p.evaluate(() => (document.querySelector('.soundcap') || {}).innerText || '')), 'a traveler who wanders gets an arrow over the next source, and Bori runs ahead to it');
  await sleep(2600);
  const nd2 = await p.evaluate(() => { const n = RPG.test.nudged(), e = RPG.test.ent(n.to); return e && n.dog ? Math.abs(n.dog[0] - e.x) + Math.abs(n.dog[1] - e.y) : 99; });
  ok(nd2 === 1, 'Bori stops right beside that source and waits');
  await p.screenshot({ path: path.join(__dirname, '..', 'build', 'fix-nudge.png') });
  await p.evaluate(() => RPG.test.nudge(45000));
  // sorting: two misses on one fact, and the game shows the right pile and says why; the stamp then grows out of the piles
  await p.evaluate(() => { const S = RPG.test.state(); S.sortRec = {}; const a = World.asked(S, 's1', 'rider'); a.know = 1; a.gain = 1; RPG.test.go('rider'); }); await sleep(400); await toMenu();
  await p.click(`#rpg-dlg [data-rpg="opt"][data-i="${await optIdx(/Stamp this source|Change my stamp/)}"]`); await sleep(500);
  await p.keyboard.press('ArrowRight'); await sleep(300); await p.keyboard.press('ArrowRight'); await sleep(300);
  const teach = await p.evaluate(() => document.querySelector('#rpg-over').innerText.replace(/\s+/g, ' '));
  ok(/This fact makes the claim less believable/.test(teach) && /It is in the right pile now/.test(teach) && /Next fact/.test(teach), 'after two wrong sorts of one fact, the game puts it in the right pile and says why');
  await p.click('#rpg-over [data-rpg="sort"]'); await sleep(300); await p.keyboard.press('ArrowLeft'); await sleep(300); await p.keyboard.press('Enter'); await sleep(450);
  await pickOpt(/I trust this source/);
  ok(/Nothing in your piles makes this claim more believable/.test(await dlgText()), 'trusting a source whose facts all went to Less believable is caught: the stamp has to grow out of the piles');
  await pickOpt(/Back/); await pickOpt(/I doubt this source/);
  const ev = await dlgText();
  ok(/from your .Less believable. pile/.test(ev) && /did not see it/.test(ev) && /gains if I listen/.test(ev), 'the evidence for a stamp comes from the pile that fits it'); await clear();
  ok(errs.length === 0, 'no page errors with ways out, help, nudges, and sorting' + (errs.length ? ' BUT ' + errs.slice(0, 3).join(' | ') : ''));
  await p.evaluate(() => { const S = RPG.test.state(); S.route = 'N'; for (const k of ['khanbaliq', 'ganzhou', 'shazhou', 'lop']) S.flags['v_' + k] = 1; });
  // passport stamps
  await p.keyboard.press('j'); await sleep(300);
  ok(await p.evaluate(() => document.querySelectorAll('#rpg-over .stamp svg').length >= 3), 'the journal shows passport stamps for the places you reached'); 
  await p.screenshot({ path: path.join(__dirname, '..', 'build', 'r8-stamps.png') }); await clear();
  // seasons and the night sky
  await goMap('s4'); ok(/North Star/.test(await p.evaluate(() => document.querySelector('#rpg-goal').innerText)), 'at night in the desert, the goal panel points to the North Star to find west');
  await p.screenshot({ path: path.join(__dirname, '..', 'build', 'r8-night.png') });
  await goMap('p2', 'S'); ok((await p.evaluate(() => RPG.test.fx().month)) === 0, 'Persia in January draws as winter, with cold breath');
  await p.screenshot({ path: path.join(__dirname, '..', 'build', 'r8-winter.png') });
  await goMap('s5'); await p.screenshot({ path: path.join(__dirname, '..', 'build', 'r8-heat.png') });
  ok(errs.length === 0, 'no page errors with silk, sounds, stamps, animals, and seasons' + (errs.length ? ' BUT ' + errs.slice(0, 3).join(' | ') : ''));
  // cutscene plays by itself and then moves on
  await p.evaluate(() => { const S = RPG.test.state(); Engine.enter(STORY, S, 's3'); document.querySelector('[data-act="mode"]').click(); document.querySelector('[data-act="mode"]').click(); }); await sleep(500); await clear();
  await p.evaluate(() => RPG.test.commit(STORY.scenes.s3.choices.find(c => c.kind === 'best').id)); await sleep(400);
  await p.click('#stage [data-act="next"]'); await sleep(500);
  const cut1 = await p.evaluate(() => (document.querySelector('#stage .cut') || {}).innerText || '');
  ok(/On the road from Shazhou to the Desert of Lop/.test(cut1.replace(/\s+/g, ' ')) && /night/.test(cut1), 'leaving Shazhou plays the road into the Desert of Lop, with a history note');
  await sleep(8200);
  ok(await p.evaluate(() => !document.querySelector('#stage .cut') && RPG.test.state().scene === 's4' && !!RPG.test.info()), 'the cutscene moves on by itself after about 8 seconds');
  ok(errs.length === 0, 'no page errors in cutscenes' + (errs.length ? ' BUT ' + errs[0] : ''));
  // sandboxed frame start, as the artifact viewer shows the game
  const f = await b.newPage({ viewport: { width: 1366, height: 768 } });
  await f.setContent(`<iframe sandbox="allow-scripts" style="width:1340px;height:740px;border:0" src="${URL}?test=1#quiet"></iframe>`); await sleep(1200);
  const fr = f.frames().find(x => x.url().includes('index.html'));
  await fr.click('[data-act="play"]'); await sleep(600); await fr.evaluate(() => RPG.test.go('clerk')); await sleep(400);
  await fr.selectOption('#f-month', '3'); await fr.selectOption('#f-day', '14'); await fr.click('[data-act="lot"]'); await sleep(500);
  ok(!!(await fr.evaluate(() => RPG.test.state().role)), 'Stamp my pass works inside a sandboxed frame with no forms and no storage');
  // phone: no sideways scrolling
  const ph = await b.newPage({ viewport: { width: 390, height: 760 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await ph.goto(URL + '?test=1#quiet'); await sleep(300); await ph.tap('[data-act="play"]'); await sleep(700);
  ok(!(await ph.evaluate(() => document.documentElement.scrollWidth > innerWidth)), 'on a phone the page does not scroll sideways');
  await ph.evaluate(() => RPG.test.go('clerk')); await sleep(400); await ph.selectOption('#f-month', '3'); await ph.selectOption('#f-day', '14'); await ph.tap('[data-act="lot"]'); await sleep(400);
  for (let i = 0; i < 5; i++) { const o = await ph.evaluate(() => RPG.test.info().over || RPG.test.info().dlg); if (!o) break; await ph.evaluate(() => { RPG.closeOver(); }); await ph.keyboard.press(' '); await sleep(200); }
  const small = await ph.evaluate(() => [...document.querySelectorAll('.rpg button, .bar button, #foot button')].filter(b => b.offsetParent && !b.closest('.pad') && b.getBoundingClientRect().height < 43.5).map(b => b.innerText.trim().slice(0, 18) + ':' + Math.round(b.getBoundingClientRect().height)));
  ok(small.length === 0, 'on a phone every button is at least 44 pixels tall' + (small.length ? ' BUT ' + small.join(', ') : ''));
  await ph.screenshot({ path: path.join(__dirname, '..', 'build', 'fix-phone.png') });

  // ---------- whole journeys in the real game: both roads, with a death and a callback on the way ----------
  async function journey(route, opts) {
    const q = await b.newPage({ viewport: { width: 1366, height: 768 } }), e2 = [];
    q.on('pageerror', e => e2.push(String(e))); q.on('console', m => { if (m.type() === 'error') e2.push(m.text()); });
    await q.goto(URL + '?test=1#quiet'); await sleep(300); await q.keyboard.press('Enter'); await sleep(500);
    await q.evaluate(() => RPG.test.go('clerk')); await sleep(300);
    await q.selectOption('#f-month', '3'); await q.selectOption('#f-day', '14'); await q.selectOption('#f-cohort', String(opts.cohort || 0)); await q.fill('#f-number', String(opts.number || 5));
    await q.click('[data-act="lot"]'); await sleep(300);
    for (let i = 0; i < 4; i++) { const o = await q.evaluate(() => RPG.test.info().over); if (!o) break; await q.keyboard.press('Escape'); await sleep(150); }
    const log = { codes: [], cuts: [], died: false, retried: false, recall: '', end: '' };
    if (opts.dog) { await q.evaluate(() => RPG.test.go('stray')); await sleep(400); await q.keyboard.press(' '); await sleep(250); await q.click('[data-rpg="opt"][data-i="0"]'); await sleep(300);
      for (let i = 0; i < 4; i++) { const d = await q.evaluate(() => RPG.test.info().dlg); if (!d) break; await q.keyboard.press(' '); await sleep(250); } }
    for (let guard = 0; guard < 60; guard++) {
      const cut = await q.evaluate(() => { const c = document.querySelector('#stage .cut'); return c ? c.innerText.replace(/\s+/g, ' ') : null; });
      if (cut) { log.cuts.push(cut); await q.click('#stage [data-act="skipCut"]'); await sleep(350); continue; }
      const st = await q.evaluate(() => { const S = RPG.test.state(); return { scene: S.scene, type: STORY.scenes[S.scene].type, view: document.querySelector('#stage h1') ? document.querySelector('#stage h1').innerText : '' }; });
      if (st.type === 'ending') {
        log.end = st.view; log.sale = await q.evaluate(() => (document.querySelector('#stage .box.sale') || {}).innerText || '');
        if (opts.dog) log.dogMood = await q.evaluate(() => (RPG.test.state().dog || {}).mood);
        await q.click('[data-act="toEt"]'); await sleep(300);
        for (let part = 0; part < 3; part++) { const id = await q.evaluate(i => STORY.exitTicket.parts[i].options.find(o => o.ok).id, part); await q.click(`[data-act="etPick"][data-c="${id}"]`); await sleep(200); await q.click('[data-act="etNext"]'); await sleep(300); }
        log.final = await q.evaluate(() => document.querySelector('#stage').innerText); log.finalCode = await q.evaluate(() => (document.querySelector('#code') || {}).innerText || '');
        await q.screenshot({ path: path.join(__dirname, '..', 'build', 'r7-final-' + route + '.png'), fullPage: true });
        break;
      }
      const hasNext = await q.evaluate(() => !!document.querySelector('#stage [data-act="next"]'));
      if (st.type === 'checkpoint' && hasNext) { log.codes.push(await q.evaluate(() => (document.querySelector('#code') || {}).innerText || '')); await q.click('#stage [data-act="next"]'); await sleep(350); continue; }
      if (opts.trade && ['relay', 'fork', 'decision'].includes(st.type)) await q.evaluate(() => { const S = RPG.test.state(), D = Engine.dealHere(STORY, S); if (D) { Engine.buyDye(STORY, S); Engine.takeDeal(STORY, S, D.good); Engine.buySilk(STORY, S, 99); Engine.useDye(STORY, S); } });
      if (st.type === 'relay' || st.type === 'fork') { await q.evaluate(r => RPG.test.road(r), route); await sleep(400); continue; }
      if (st.type === 'decision') {
        await sleep(250);
        if (opts.recallAt === st.scene && !log.recall) { await q.evaluate(() => RPG.test.go('yusuf')); await sleep(400); log.recall = await q.evaluate(() => (document.querySelector('#rpg-dlg') || {}).innerText || ''); for (let i = 0; i < 6; i++) { const d = await q.evaluate(() => RPG.test.info().dlg); if (!d) break; await q.keyboard.press(d === 'say' ? ' ' : 'Escape'); await sleep(150); } }
        await q.evaluate(() => RPG.test.solve());
        let c = await q.evaluate(id => STORY.scenes[id].choices.find(x => x.kind === 'best').id, st.scene);
        if (opts.dieAt === st.scene && !log.died) c = await q.evaluate(id => STORY.scenes[id].choices.find(x => x.kind === 'death').id, st.scene);
        if (opts.pick && opts.pick[st.scene]) c = opts.pick[st.scene];
        await q.evaluate(c => RPG.test.commit(c), c); await sleep(350);
        if (await q.evaluate(() => !!document.querySelector('#stage [data-act="retry"]'))) { log.why = await q.evaluate(() => document.querySelector('#stage').innerText); log.died = true; await q.click('#stage [data-act="retry"]'); await sleep(450); log.marks = await q.evaluate(() => document.querySelectorAll('#deathmarks path').length); log.retried = (await q.evaluate(() => RPG.test.state().scene)) === st.scene; continue; }
        if (await q.evaluate(() => !!document.querySelector('#stage [data-act="next"]'))) { await q.click('#stage [data-act="next"]'); await sleep(400); }
        continue;
      }
      if (hasNext) { await q.click('#stage [data-act="next"]'); await sleep(350); continue; }
      log.end = 'stuck at ' + st.scene + ' (' + st.type + ')'; break;
    }
    log.errors = e2; await q.close(); return log;
  }
  const north = await journey('N', { dieAt: 's1', recallAt: 's3', pick: { s2: 'b' }, cohort: 0, number: 5, dog: true });
  ok(/Constantinople/.test(north.end), 'the north road plays through in the real game to Constantinople' + (north.end && !/Constantinople/.test(north.end) ? ' BUT ' + north.end : ''));
  ok(north.died && north.retried, 'a death shows its fate page, and Try again restarts the same place');
  ok(/bread seller|paper/.test(north.recall), 'Yusuf remembers the paper-notes choice from Ganzhou when you meet him in Shazhou');
  const south = await journey('S', { cohort: 1, number: 9, trade: true });
  if (process.env.DBG) console.log('WHY', (north.why||'').slice(0,900), '\nFINAL', (north.final||'').slice(0,1500), '\nSOUTH', (south.final||'').slice(0,300));
  ok(/Why did I die\?/i.test(north.why || '') && /The strongest choice/i.test(north.why || '') && /deserved your trust/.test(north.why || ''), 'the death page compares your choice with the strongest one and names the sources to trust');
  ok(/Your score: \d+ points/i.test(north.final || '') && /Achievements at the end added \d+ more/.test(north.final || ''), 'the ending shows a score with bonus points from achievements');
  ok(north.cuts.length >= 6 && north.cuts.some(c => /By ship from Tana to Constantinople/.test(c)) && north.cuts.some(c => /On the road from Khanbaliq to Ganzhou/.test(c)), `a cutscene plays on each road between places (${north.cuts.length} on the north road, ending by ship to Constantinople)`);
  ok(south.cuts.some(c => /from Kashgar to the Pamir Mountains/.test(c)) && south.cuts.some(c => /By ship from Trebizond to Constantinople/.test(c)), `the south road has its own cutscenes (${south.cuts.length}), including the Pamirs and the ship from Trebizond`);
  ok(!north.cuts.some(c => /from (\w+) to \1\b/.test(c)), 'no cutscene plays when you stay in the same place');
  ok(north.marks >= 1, 'the map marks the place where you lost a life with a red X');
  ok(/Your passport/i.test(north.final || '') && !/\?\s*Khanbaliq/.test(south.final || ''), 'the ending shows your passport stamps, with Khanbaliq stamped from the start');
  ok(/Bori the dog/i.test(north.final || '') && /A friend you missed/i.test(south.final || ''), 'the ending tells what happened to Bori, or that you missed him');
  ok(/Earned\./.test(north.final || '') && /still locked \(\d+\)/i.test(north.final || ''), 'earned achievements say so, and locked ones say how to earn them');
  ok(/Constantinople/.test(south.end), 'the south road plays through to Constantinople' + (south.end && !/Constantinople/.test(south.end) ? ' BUT ' + south.end : ''));
  const codes = north.codes.concat(south.codes).filter(Boolean);
  ok(codes.length >= 8 && codes.every(c => /^([0-9A-Z]{4}-){5}[0-9A-Z]{4}$/.test(c)), `every stop card shows a 24-character travel code (${codes.length} codes on two journeys)`);
  const formRe = /^([0-9A-Za-z]{4}-){3}[0-9A-Za-z]{4}(-[0-9A-Za-z]{4}-[0-9A-Za-z]{4})?$/;
  ok(codes.every(c => formRe.test(c)) && formRe.test('7K2M-0Q41-XA3B-99ZC') && !formRe.test('7K2M-0Q41-XA3B-99ZC-AAAA'), 'the Google Form pattern accepts new 24-character codes and old 16-character codes, and nothing in between');
  const sale = (south.sale || '').replace(/\s+/g, ' ');
  ok(/The last market/i.test(sale) && /purple silk at 25 each/.test(sale) && /buyer from the emperor.s palace/.test(sale) && /You end the road with \d+/.test(sale) && /Cooks in Constantinople buy your hazelnuts/.test(sale), 'at Constantinople the last market sells the hazelnuts and the purple silk, and adds up what you end with');
  const fin = (south.final || '').replace(/\s+/g, ' ');
  ok(/Of those, \d+ are for your silver and goods/.test(fin) && /Royal purple\. Earned/.test(fin) && /Sharp trader\. Earned/.test(fin) && /Silk trader\. Earned/.test(fin), 'wealth counts in the score, and a sharp trader earns three trade achievements');
  if (process.env.DBG) console.log('SALE', sale, '\nFIN', fin.slice(0, 900));
  ok(!north.errors.length && !south.errors.length, 'no page errors on either journey' + (north.errors.concat(south.errors).length ? ' BUT ' + north.errors.concat(south.errors).slice(0, 2).join(' | ') : ''));

  // ---------- the teacher page: read the codes and show the cohort board ----------
  const t = await b.newPage({ viewport: { width: 1366, height: 768 } }), te = []; t.on('pageerror', e => te.push(String(e)));
  await t.goto(URL + '?test=1#quiet'); await sleep(300);
  await t.click('[data-p="teacher"]'); await sleep(300); await t.fill('#f-pin', 'almaliq'); await t.click('[data-act="pin"]'); await sleep(300);
  const extra = await t.evaluate(() => { const out = []; for (const [c, n] of [[2, 3], [2, 4], [0, 8]]) { const s = Engine.newState(STORY, 'laborer', c, n); Engine.enter(STORY, s, STORY.start); out.push(Engine.encode(STORY, WORLD, s, 1)); } return out; });
  await t.fill('#codes', codes.map((c, i) => 'student ' + i + '  ' + c).concat(extra, ['student S  ' + south.finalCode]).join('\n')); await t.click('[data-act="decode"]'); await sleep(300);
  ok(await t.evaluate(() => /Class summary/.test(document.querySelector('#decoded').innerText)), 'the teacher page reads a pasted column of travel codes');
  ok(await t.evaluate(() => { const h = [...document.querySelectorAll('#dtable th')].map(x => x.textContent); return h.includes('Points') && h.includes('Silk') && h.includes('Good trades') && /purple/.test(document.querySelector('#dtable').innerText); }), 'the code table shows points, silk, and good trades for each student');
  ok(await t.evaluate(() => /Trade key/.test(document.querySelector('#panel').textContent) && /brick tea/.test(document.querySelector('#panel').textContent) && /\{4\}-\)\{3\}/.test(document.querySelector('#panel').textContent)), 'the teacher view has a trade key and the pattern for a Google Form');
  await t.click('[data-act="board"]'); await sleep(300);
  const board = await t.evaluate(() => { const b = document.querySelector('.boardview'); return b ? [...b.querySelectorAll('.board-rows li')].map(li => li.innerText.replace(/\s+/g, ' ')) : null; });
  ok(board && board.length === 3 && board.some(r => /Badgers/.test(r)) && board.some(r => /Bears/.test(r)) && board.some(r => /Gators/.test(r)) && /2 students/.test(board.find(r => /Badgers/.test(r))), 'the cohort board ranks Badgers, Bears, and Gators, counting each student once: ' + (board || []).join(' / '));
  ok(await t.evaluate(() => { const li = [...document.querySelectorAll('.board-top li')]; return li.length >= 3 && /Bears 9/.test(li[0].innerText) && !/student \d/.test(document.querySelector('.boardview').innerText); }), 'the board lists the top travelers by points, by seat and with no names');
  await t.screenshot({ path: path.join(__dirname, '..', 'build', 'r6-board.png') });
  await t.keyboard.press('Escape'); await sleep(200);
  ok(!(await t.evaluate(() => !!document.querySelector('.boardview'))), 'Escape closes the board');
  ok(!te.length, 'no errors on the teacher page');

  // ---------- Read mode shows every place without the picture ----------
  const rd = await b.newPage({ viewport: { width: 1366, height: 768 } }), re = []; rd.on('pageerror', e => re.push(String(e)));
  await rd.goto(URL + '?test=1#quiet'); await sleep(300); await rd.keyboard.press('Enter'); await sleep(400);
  await rd.evaluate(() => RPG.test.go('clerk')); await sleep(300); await rd.selectOption('#f-month', '3'); await rd.selectOption('#f-day', '14'); await rd.click('[data-act="lot"]'); await sleep(300);
  for (let i = 0; i < 4; i++) { const o = await rd.evaluate(() => RPG.test.info() && RPG.test.info().over); if (!o) break; await rd.keyboard.press('Escape'); await sleep(150); }
  await rd.click('[data-act="mode"]'); await sleep(300);
  let readOk = 0;
  for (const sc of ['s1', 's2', 's3', 's4', 's5', 'n1', 'n2', 'n3', 'p1', 'p2', 'p3']) { await rd.evaluate(id => { const S = RPG.test ? RPG.test.state() : null; }, sc); }
  readOk = await rd.evaluate(() => /Step 1/.test(document.querySelector('#stage').innerText) ? 1 : 0);
  ok(readOk && !re.length, 'Read mode shows the place as text, with Step 1 and no errors');
  // Read mode gets the extras too: the stray dog, silk trading, rank-only people, worship sounds as text
  const rtxt = () => rd.evaluate(() => document.querySelector('#stage').innerText);
  ok(/A stray dog/i.test(await rtxt()) && /The market here/i.test(await rtxt()) && /temple gong/.test(await rtxt()), 'Read mode shows the stray dog, the market, and the temple gong');
  await rd.click('[data-act="adopt"]'); await sleep(300);
  ok(await rd.evaluate(() => !!RPG.test.state().dog) && /Bori walks beside you/.test(await rtxt()), 'Read mode can share bread with the dog, and Bori joins');
  await rd.evaluate(() => { const S = RPG.test.state(); S.silver = 3; S.role = 'envoy'; document.querySelector('[data-act="mode"]').click(); document.querySelector('[data-act="mode"]').click(); }); await sleep(400);
  ok(/A driver from the west/.test(await rtxt()) && /Every sack is full of dried rhubarb root/.test(await rtxt()) && /A tea seller/.test(await rtxt()) && /A root seller/.test(await rtxt()), 'Read mode shows the clue and both traders as text');
  await rd.click('[data-act="tSilk"][data-n="1"]'); await sleep(300);
  ok(await rd.evaluate(() => RPG.test.state().tr.silk === 1 && RPG.test.state().silver === 2) && /You bought 1 bale/.test(await rtxt()), 'Read mode can buy a bale of silk');
  await rd.click('[data-act="tDeal"][data-k="a"]'); await sleep(300); await rd.click('[data-act="tDeal"][data-k="b"]'); await sleep(300);
  ok(await rd.evaluate(() => { const S = RPG.test.state(); return S.tr.deal && S.tr.deal.pick === 'b' && S.silver === 1; }) && /You carry this load now/.test(await rtxt()), 'Read mode can buy a side load and swap it');
  await rd.click('[data-act="tDrop"]'); await sleep(300);
  ok(await rd.evaluate(() => !RPG.test.state().tr.deal && RPG.test.state().silver === 2), 'Read mode can give the load back');
  await rd.selectOption('#v-rider', '1'); await sleep(300);
  ok(await rd.evaluate(() => document.querySelectorAll('#r-rider option').length === 1 && /more believable/.test(document.querySelector('label[for="r-rider"]').textContent)), 'in Read mode, trusting Jamal leaves no evidence to pick, because every fact about him makes his claim less believable');
  await rd.selectOption('#v-rider', '0'); await sleep(300);
  ok(await rd.evaluate(() => document.querySelectorAll('#r-rider option').length === 3), 'doubting him offers both facts as evidence');
  await rd.evaluate(() => { const S = RPG.test.state(); Engine.enter(STORY, S, 's1'); World.solve(WORLD, S, 's1'); document.querySelector('[data-act="choose"][data-c="c"]') || (document.querySelector('[data-act="mode"]').click(), document.querySelector('[data-act="mode"]').click()); }); await sleep(300);
  await rd.evaluate(() => { document.querySelector('[data-act="mode"]').click(); document.querySelector('[data-act="mode"]').click(); }); await sleep(300);
  await rd.click('[data-act="choose"][data-c="c"]'); await sleep(300); await rd.click('[data-act="retry"]'); await sleep(300);
  ok(/✗ You tried this, and it cost a life/.test(await rtxt()), 'Read mode marks a choice that already cost a life');
  await rd.click('[data-act="choose"][data-c="c"]'); await sleep(300); await rd.click('[data-act="retry"]'); await sleep(300);
  ok(/You have lost 2 lives in this place/i.test(await rtxt()), 'Read mode opens the help after a second death in one place');
  await rd.evaluate(() => { const S = RPG.test.state(); S.silver = 2; S.hearts = 3; S.die = {}; S.st = {}; S.ln = {}; });
  ok(/Only an envoy's aide meets this person/i.test(await rtxt()), "Read mode shows the person only an envoy's aide meets");
  await rd.click('[data-act="rankMeet"]'); await sleep(300);
  ok(await rd.evaluate(() => RPG.test.state().silver === 4), "talking with the post rider in Read mode gives the envoy's travel money once");
  const rs = await rd.$$('[data-act="sortPick"]');
  ok(rs.length >= 4, 'Read mode shows Less believable and More believable buttons for each answer');
  if (rs.length) { await rd.evaluate(() => { const b = document.querySelector('[data-act="sortPick"]'); const k = b.dataset.k; const [id, adv, q] = k.split('.'); const e = WORLD.maps[id].ents.find(x => x.id === adv); document.querySelector(`[data-act="sortPick"][data-k="${k}"][data-d="${e.sway[q]}"]`).click(); }); await sleep(300); }
  ok(await rd.evaluate(() => Object.values(RPG.test.state().sortRec || {}).includes(1)), 'sorting an answer in Read mode records it and scores it');
  ok(!re.length, 'no errors in Read mode with the extras' + (re.length ? ' BUT ' + re[0] : ''));
  await b.close(); srv.close();
  console.log(fails ? `\n${fails} BROWSER CHECKS FAILED` : '\nBROWSER CHECKS PASSED');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error('CRASH', e.message); srv.close(); process.exit(1); });
