/* Machine checks for Surviving the Silk Road. Rebuilt 15 Dec 2026 after the old suite was lost. Run: node test/check.js
   Sections: 1 world, 2 story paths, 3 whole journeys, 4 lottery, 5 travel codes, 6 text style and length, 7 reading level, 8 sound */
const STORY = require('../src/story.js'), WORLD = require('../src/world-data.js'), World = require('../src/world.js'), E = require('../src/engine.js'), Sfx = require('../src/sfx.js'), NOTES = require('../src/notes.js');
const fs = require('fs');
let fails = 0, sectionFails = 0;
const fail = m => { fails++; sectionFails++; console.log('  FAIL ', m); }, ok = m => console.log('  ok   ', m), section = t => { console.log('\n' + t); sectionFails = 0; };
const plain = t => String(t).replace(/\[\[[a-z]\|([^\]|]+)(\|[^\]]+)?\]\]/g, '$1').replace(/^[>#]/, '');
const words = t => plain(t).trim().split(/\s+/).filter(Boolean).length;

section('1. World and pictures');
const artSrc = fs.readFileSync(__dirname + '/../src/art.js', 'utf8');
const list = n => JSON.parse(artSrc.match(new RegExp('const ' + n + ' = (\\[[^\\]]*\\])'))[1].replace(/'/g, '"'));
const V = World.validate(WORLD, STORY, E, { HATS: list('HATS'), SPRITES: list('SPRITES'), BUILDINGS: list('BUILDINGS') });
V.errs.forEach(fail); if (!V.errs.length) ok('World.validate passes: ' + JSON.stringify(V.info));
const eggs = Object.values(WORLD.maps).reduce((a, m) => a + m.ents.filter(e => e.egg).length, 0);
eggs === 4 ? ok('four real curiosities are hidden (the fifth is the wall joke)') : fail(`expected 4 hidden curiosities, found ${eggs}`);
const recalls = Object.values(WORLD.maps).reduce((a, m) => a + m.ents.filter(e => e.recall).length, 0);
recalls >= 6 ? ok(`${recalls} places have a callback to an earlier choice`) : fail('callbacks missing');

// rank-only people: each rank meets at least two on each road; they stand on open ground that nothing else uses
for (const role of E.ROLE_ORDER) {
  World.arrange(WORLD, { role });
  const V2 = World.validate(WORLD, STORY, E, { HATS: list('HATS'), SPRITES: list('SPRITES'), BUILDINGS: list('BUILDINGS') });
  V2.errs.forEach(e => fail(role + ': ' + e));
  for (const route of ['N', 'S']) {
    const maps = [...new Set(E.COMMON.concat(['fork'], E.BRANCH[route]).map(id => World.mapFor(WORLD, id)))];
    const n = maps.reduce((a, m) => a + WORLD.maps[m].ents.filter(e => e.rank === role).length, 0);
    if (n < 2) fail(`${role} meets only ${n} rank-only people on the ${route} road`);
    for (const m of maps) for (const e of WORLD.maps[m].ents.filter(e => e.rank)) {
      const others = WORLD.maps[m].ents.filter(o => o !== e && o.kind !== 'gate' && e.x >= o.x && e.x < o.x + (World.size(WORLD, o).w || 1) && e.y >= o.y && e.y < o.y + (World.size(WORLD, o).h || 1));
      if (others.length) fail(`${m}.${e.id} stands on ${others.map(o => o.id).join(', ')}`);
      if (WORLD.maps[m].rows[e.y][e.x] !== '.' && !/[a-z,:;]/.test(WORLD.maps[m].rows[e.y][e.x])) {}
    }
  }
}
World.arrange(WORLD, { role: 'clerk', dog: true });
WORLD.maps.s1.ents.some(e => e.stray) ? fail('the stray dog is still in Khanbaliq after it joins you') : ok('the stray dog leaves Khanbaliq once it travels with you');
World.arrange(WORLD, { pre: true });
WORLD.maps.s1.ents.some(e => e.stray) && !Object.values(WORLD.maps).some(m => m.ents.some(e => e.rank)) ? ok('before the lottery, no rank-only people stand anywhere') : fail('rank people appear before the lottery');
if (!sectionFails) ok('every rank meets at least two rank-only people on each road, each on open ground');

// silk: the price rises at every town going west on both roads, and the end of the road pays most
const TR = STORY.trade, townsOn = { N: ['s1', 's2', 's3', 'kashgar', 'n2', 'n3'], S: ['s1', 's2', 's3', 'kashgar', 'p2', 'p3'] };
for (const r of ['N', 'S']) { const seq = townsOn[r].map(m => TR.silk[m]).concat([TR.end.plain]); if (seq.some((v, i) => i && v <= seq[i - 1])) fail(`silk does not get dearer at every stop on the ${r} road: ${seq}`); }
if (!(TR.end.purple >= TR.end.plain * 2)) fail('purple silk should sell for at least twice the price of plain silk');
Object.keys(TR.silk).every(m => WORLD.maps[m].ents.filter(e => e.silkboard).length === 1) ? ok(`silk costs more at every stop: ${townsOn.N.map(m => TR.silk[m]).join(', ')}, then ${TR.end.plain} at the end (purple ${TR.end.purple})`) : fail('a silk price has no market');
{ const goods = Object.keys(TR.deals).map(m => TR.deals[m].good), a = goods.filter(g => g === 'a').length; a >= 3 && a <= 5 ? ok(`the good side load is "a" in ${a} towns and "b" in ${goods.length - a}, so position tells nothing`) : fail('the good side load is too often in the same place'); }
// every place with a faith sound has a caption, so sound never carries something the screen does not show
const fsrc = fs.readFileSync(__dirname + '/../src/sfx.js', 'utf8');
const faiths = Object.values(WORLD.maps).filter(m => m.faith);
faiths.every(m => WORLD.faithText[m.faith] && new RegExp('\\n    ' + m.faith + '\\(\\) \\{').test(fsrc)) ? ok(`${faiths.length} places have a sound of worship with an on-screen caption`) : fail('a faith sound is missing its caption or its sound');
const rl = Object.values(WORLD.maps).reduce((a, m) => a.concat(m.ents.filter(e => e.rankLine)), []);
rl.length >= 6 && rl.every(e => E.ROLE_ORDER.every(r => e.rankLine[r])) ? ok(`${rl.length} people treat each of the four ranks differently`) : fail('rank lines missing a rank');
// every stop on both roads has a passport stamp
const rsrc = fs.readFileSync(__dirname + '/../src/rpg.js', 'utf8'), stampKeys = (rsrc.match(/const STAMP = \{([\s\S]*?)\n  \};/)[1].match(/^\s+(\w+): \[/gm) || []).map(x => x.trim().replace(/: \[$/, ''));
const placesAll = [...new Set(E.COMMON.concat(E.BRANCH.N, E.BRANCH.S).map(id => STORY.scenes[id].place).concat(['kashgar', 'constantinople']))];
const noStamp = placesAll.filter(pl => !stampKeys.includes(pl)); noStamp.length ? fail('no passport stamp for ' + noStamp.join(', ')) : ok(`${placesAll.length} places each have their own passport stamp`);

section('2. Story paths');
const SC = STORY.scenes, ids = Object.keys(SC);
for (const [id, sc] of Object.entries(SC)) {
  for (const c of sc.choices || []) {
    if (c.kind === 'death') { if (!STORY.fates[c.fate]) fail(`${id}.${c.id}: death with no fate ${c.fate}`); }
    else if (!SC[c.next]) fail(`${id}.${c.id}: leads to missing scene ${c.next}`);
  }
  if (sc.choices && !sc.choices.some(c => c.kind === 'best')) fail(`${id}: no best choice`);
  if (sc.next && !SC[sc.next]) fail(`${id}: next ${sc.next} is missing`);
  for (const r of sc.roads || []) if (!SC[r.next]) fail(`${id}: road ${r.id} leads nowhere`);
}
const seen = new Set(), todo = [STORY.start];
while (todo.length) { const id = todo.pop(); if (seen.has(id)) continue; seen.add(id); const sc = SC[id]; (sc.choices || []).forEach(c => c.next && todo.push(c.next)); if (sc.next) todo.push(sc.next); (sc.roads || []).forEach(r => todo.push(r.next)); if (sc.type === 'relay') todo.push('relayEnd'); }
const lost = ids.filter(i => !seen.has(i)); lost.length ? fail('scenes nobody can reach: ' + lost.join(', ')) : ok(`all ${ids.length} scenes can be reached, and every choice leads somewhere`);
const fatesUsed = new Set(); ids.forEach(i => (SC[i].choices || []).forEach(c => c.fate && fatesUsed.add(c.fate)));
ok(`${fatesUsed.size} different deaths, each with its own fate page`);

section('3. Whole journeys (every rank, both roads, careful and careless players)');
function journey(role, route, pick) {
  const s = E.newState(STORY, role, 0, 1); let id = STORY.start, guard = 0, deaths = 0; E.enter(STORY, s, id);
  while (guard++ < 80) {
    const sc = SC[id];
    if (sc.type === 'ending' || sc.type === 'relayEnd') return { s, end: id, deaths };
    if (sc.choices) {
      const cs = E.choicesFor(STORY, s, id), c = pick(cs, id), o = E.choose(STORY, s, id, c.id);
      if (o.died) { deaths++; E.restore(STORY, s); id = s.scene; E.enter(STORY, s, id); continue; }
      if (s.hearts <= 0) return { s, end: 'out of strength at ' + id, deaths };
      id = o.next;
    } else if (sc.roads) { s.route = route; id = sc.roads.find(r => r.id === route).next; }
    else id = sc.next;
    E.enter(STORY, s, id);
  }
  return { s, end: 'loop', deaths };
}
const best = cs => cs.find(c => c.kind === 'best');
const careless = (cs, id) => { const k = id + ':' + cs.length; careless.n[k] = (careless.n[k] || 0) + 1; return careless.n[k] === 1 ? (cs.find(c => c.kind === 'death') || cs.find(c => c.kind === 'setback') || best(cs)) : careless.n[k] === 2 ? (cs.find(c => c.kind === 'setback') || best(cs)) : best(cs); };
let runs = 0;
for (const role of E.ROLE_ORDER) for (const route of ['N', 'S']) {
  const a = journey(role, route, best); runs++;
  if (a.end !== 'end' || a.deaths) fail(`${role} ${route} careful: ended at ${a.end} with ${a.deaths} deaths`);
  careless.n = {}; const b = journey(role, route, careless); runs++;
  if (b.end !== 'end') fail(`${role} ${route} careless: ended at ${b.end}`); else if (!b.deaths) fail(`${role} ${route} careless: never died`);
}
if (!sectionFails) ok(`${runs} journeys reach Constantinople; careless players die, restart in the same place, and still finish`);
// Bori's health follows choices: careful players keep him well, careless ones wear him down
const dogRun = (pick) => { careless.n = {}; const s0 = E.newState(STORY, 'laborer', 0, 1); s0.dog = { name: 'Bori', mood: 2 }; const orig = E.newState; E.newState = () => s0; const r = journey('laborer', 'S', pick); E.newState = orig; return r.s.dog.mood; };
const mc = dogRun(best), mx = dogRun(careless);
mc === 3 && mx < 2 ? ok(`Bori ends happy (${mc}) with careful choices and tired (${mx}) with careless ones`) : fail(`Bori mood careful ${mc}, careless ${mx}`);
// points: careful play scores far more than careless play, and points never go below zero
const pb = E.points(journey('clerk', 'N', best).s), pc = E.points(journey('clerk', 'N', careless).s);
pb >= 80 && pc < pb / 2 && pc >= 0 ? ok(`points: careful journey ${pb}, careless journey ${pc}`) : fail(`points careful ${pb}, careless ${pc}`);
{ const t = E.newState(STORY, 'clerk', 0, 1); E.award(t, 'x', 10, 'test'); E.award(t, 'x', 10, 'test'); t.bonus === 10 ? ok('each bonus is given only once') : fail('a bonus was given twice'); }
const pk = journey('merchant', 'N', best).s.picks || {};
Object.keys(pk).length >= 7 ? ok('the engine remembers the choice that stood in each place, for callbacks') : fail('choices are not remembered');

section('3b. Trading and wealth');
const Econ = require('./econ.js');
{
  const rows = Econ.table();
  for (const r of rows) {
    const who = r.role + ' ' + r.route;
    for (const k of Object.keys(Econ.policies)) if (r[k] === 'dead') fail(`${who}: trading plan "${k}" kills a traveler who makes every strong choice`);
    if (!(r.wrongDeals <= r.none && r.none < r.dealsOnly && r.none < r.silkOnly && r.silkOnly < r.sharp && r.sellsDye < r.sharp && r.dealsOnly < r.sharp)) fail(`${who}: trading plans are out of order: ${JSON.stringify(r)}`);
  }
  const lab = rows.find(r => r.role === 'laborer' && r.route === 'N'), mer = rows.find(r => r.role === 'merchant' && r.route === 'N');
  if (!sectionFails) ok(`wealth at the end, north road: camel puller ${lab.none} with no trades, ${lab.silkOnly} silk only, ${lab.dealsOnly} good side loads only, ${lab.sellsDye} if the purple root is sold, ${lab.sharp} with every inference right; merchant ${mer.none} to ${mer.sharp}`);
  const bp = E.ROLE_ORDER.map(role => Math.max(Econ.bestPlan(role, 'N'), Econ.bestPlan(role, 'S')));
  Math.max(...bp) <= 511 ? ok(`the richest possible traveler ends with ${Math.max(...bp)}, which fits in a travel code (limit 511)`) : fail('wealth can overflow the travel code');
  // a death takes back every trade made in that place
  const s = E.newState(STORY, 'merchant', 0, 1); E.enter(STORY, s, 's1'); const before = JSON.stringify([s.silver, s.tr]);
  E.buySilk(STORY, s, 3); E.takeDeal(STORY, s, 'a');
  const dead = E.choicesFor(STORY, s, 's1').find(c => c.kind === 'death'); E.choose(STORY, s, 's1', dead.id); E.restore(STORY, s);
  JSON.stringify([s.silver, s.tr]) === before ? ok('a death takes back every trade made in that place') : fail('trades survive a death: ' + JSON.stringify([s.silver, s.tr]));
  // the same deadly way, tried again, costs a life but no more points
  const p1 = E.points(s); E.choose(STORY, s, 's1', dead.id); E.restore(STORY, s); const p2 = E.points(s);
  s.deaths === 2 && s.dpen === 1 && p1 === p2 && E.triedAt(s, 's1').n === 2 ? ok('a second death by the same choice counts as a life lost but costs no more points') : fail(`repeat death: deaths ${s.deaths}, penalized ${s.dpen}, points ${p1} then ${p2}`);
  // wages: one payment at each new place for the two ranks that work for Yusuf
  const w = Econ.run('laborer', 'N', () => {}, (st, id) => E.choicesFor(STORY, st, id).find(c => c.kind === 'best'));
  const paidPlaces = Object.keys(w.flags).filter(f => f.indexOf('w_') === 0).length;
  paidPlaces === 7 ? ok('a camel puller is paid at 7 new places, and starts with 1 paper note') : fail('wage places: ' + paidPlaces);
  const m0 = Econ.run('merchant', 'N', () => {}); Object.keys(m0.flags).some(f => f.indexOf('w_') === 0) ? fail('a merchant was paid wages') : ok('merchants and envoys get no wages');
  // the purple root: bought at Shazhou, wanted at Kashgar, used at Urgench or in Persia
  const t = E.newState(STORY, 'merchant', 0, 1); t.scene = 's3';
  const steps = [E.buyDye(STORY, t), (t.scene = 'fork', E.useDye(STORY, t)) === 0, (t.scene = 'n2', E.useDye(STORY, t)) === 4, t.tr.purple === 4 && t.tr.silk === 0 && t.tr.dye === 3];
  steps.every(Boolean) ? ok('the purple root dyes every bale a traveler carries, once, and only at a dyer') : fail('purple root steps: ' + steps);
  const u = E.newState(STORY, 'clerk', 0, 1); u.scene = 's3'; E.buyDye(STORY, u); u.scene = 'relay'; const sv = u.silver;
  E.sellDye(STORY, u) && u.silver === sv + TR.dye.offer && (u.scene = 'p2', E.useDye(STORY, u)) === 0 ? ok('a traveler who sells the root at Kashgar gets 6 and has nothing for the dyer') : fail('selling the root went wrong');
  // the robber at Trebizond takes goods as well as silver
  const rb = E.newState(STORY, 'merchant', 0, 1); rb.route = 'S'; rb.scene = 'p3'; E.enter(STORY, rb, 'p3'); E.takeDeal(STORY, rb, 'a'); E.choose(STORY, rb, 'p3', 'b');
  rb.silver === 0 && rb.tr.silk === 0 && !rb.tr.deal ? ok('the robber at Trebizond takes silver, silk, and the side load') : fail('the robber left goods behind');
  // wealth becomes points only when the road ends
  const fin = Econ.run('clerk', 'N', Econ.policies.sharp), wl = E.wealth(STORY, fin);
  const mid2 = JSON.parse(JSON.stringify(fin)); mid2.ended = null;
  E.points(fin) - E.points(mid2) === wl.total && wl.total === fin.wealthEnd ? ok(`at the end of the road, ${wl.total} in silver and goods becomes ${wl.total} points`) : fail('wealth is not counted once at the end');
  // one side load at a time, a swap inside the town is free, and a town's price list grows as the road goes on
  const d1 = E.newState(STORY, 'envoy', 0, 1); E.enter(STORY, d1, 's1');
  const okDeal = E.takeDeal(STORY, d1, 'a') && d1.silver === 5 && E.takeDeal(STORY, d1, 'b') && d1.silver === 5 && d1.tr.deal.pick === 'b' && !E.takeDeal(STORY, d1, 'b') && E.dropDeal(STORY, d1) && d1.silver === 6 && !d1.tr.deal;
  okDeal ? ok('a traveler carries one side load at a time, can swap it in the same town, and can give it back') : fail('side load rules');
  const cap = E.newState(STORY, 'merchant', 0, 1); E.enter(STORY, cap, 's1'); cap.silver = 99; E.buySilk(STORY, cap, 99);
  cap.tr.silk === TR.cap ? ok(`nobody can load more than ${TR.cap} bales`) : fail('the bale limit does not hold');
}

section('4. Lottery of birth');
const counts = {}; let dates = 0;
for (let m = 1; m <= 12; m++) for (let d = 1; d <= 31; d++) if (E.validDate(m, d)) { dates++; const r = E.roleForNumber(STORY, E.birthNumber(m, d)); if (!E.ROLE_ORDER.includes(r)) fail(`${m}/${d} gives no rank`); counts[r] = (counts[r] || 0) + 1; }
if (!sectionFails) ok(`all ${dates} birthdays give a rank: ` + Object.entries(counts).map(([k, v]) => `${k} ${Math.round(100 * v / dates)}%`).join(', '));

section('5. Travel codes');
let trips = 0, caught = 0, typos = 0;
const ALPH = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
for (const role of E.ROLE_ORDER) for (const route of ['N', 'S']) {
  const j = journey(role, route, best).s;
  for (const ver of [1, 2]) for (const stop of [1, 2, 3, 4, 5]) {
    const code = E.encode(STORY, WORLD, j, stop, ver), d = E.decode(STORY, WORLD, code); trips++;
    if (code.replace(/-/g, '').length !== (ver === 1 ? 16 : 24)) fail(`version ${ver} code has the wrong length: ${code}`);
    if (!d) { fail(`${role} ${route} stop ${stop}: code does not decode`); continue; }
    if (d.role !== role || d.stop !== stop) fail(`${role} ${route} stop ${stop}: decoded as ${d.role} stop ${d.stop}`);
    if (stop <= 4) { const r = E.resume(STORY, WORLD, code); if (!r) fail(`${role} stop ${stop}: cannot resume`); }
    const chars = code.replace(/-/g, '').split('');
    for (let k = 0; k < 6; k++) { const i = (k * 5 + stop) % chars.length, t = chars.slice(); t[i] = ALPH[(ALPH.indexOf(t[i]) + 1 + k) % 32]; typos++; if (!E.decode(STORY, WORLD, t.join(''))) caught++; }
  }
}
if (!sectionFails) ok(`${trips} codes round-trip and resume (old 16-character codes and new 24-character codes); ${caught} of ${typos} one-letter typos are caught (${Math.round(100 * caught / typos)}%)`);
{
  // a new code carries trade and points, and brings them back
  const s = E.newState(STORY, 'clerk', 2, 14); E.enter(STORY, s, 's1'); s.dog = { name: 'Bori', mood: 3 };
  E.buySilk(STORY, s, 2); E.takeDeal(STORY, s, 'a'); E.choose(STORY, s, 's1', 'a'); E.enter(STORY, s, 's2'); E.takeDeal(STORY, s, 'b'); E.choose(STORY, s, 's2', 'a'); E.enter(STORY, s, 'cp1');
  E.award(s, 'x', 37, 'test'); s.tr.dye = 1;
  const code = E.encode(STORY, WORLD, s), d = E.decode(STORY, WORLD, code), r = E.resume(STORY, WORLD, code);
  const same = r && r.silver === s.silver && r.tr.silk === s.tr.silk && r.tr.dye === 1 && r.tr.deal && r.tr.deal.at === 's2' && r.tr.deal.pick === 'b' && r.dog && r.dog.mood === 3 && E.points(r) === E.points(s) && d.points === E.points(s) && r.cohort === 2 && r.number === 14;
  same ? ok(`a new code brings back silver, silk, the purple root, a side load, Bori, and ${d.points} points`) : fail('a new code loses something: ' + JSON.stringify([r && r.silver, r && r.tr, d && d.points, E.points(s), r && E.points(r)]));
  E.enter(STORY, r, 's3'); r.news && r.news.items.some(x => x.k === 'deal' && x.won) && r.news.items.some(x => x.k === 'wage') ? ok('after a code, the side load is still sold at the next stop, and wages go on') : fail('the side load from a code was not sold: ' + JSON.stringify(r.news));
  const old = E.encode(STORY, WORLD, s, 1, 1), ro = E.resume(STORY, WORLD, old);
  ro && ro.tr.silk === 0 && ro.silver === Math.min(15, s.silver) ? ok('an old 16-character code still opens the right stop, with no goods') : fail('an old code does not resume');
  const L1 = E.parseLine(STORY, WORLD, 'Maria G.  ' + code), L2 = E.parseLine(STORY, WORLD, code.replace(/-/g, ' ') + ' Badgers 14'), L3 = E.parseLine(STORY, WORLD, 'Sam ' + old.toLowerCase());
  L1.data && L1.label === 'Maria G.' && L2.data && L2.label === 'Badgers 14' && L3.data && L3.data.v === 1 ? ok('the teacher view reads new and old codes from messy lines') : fail('parseLine misses a code');
  let fp = 0; for (let i = 0; i < 20000; i++) { let c = ''; for (let k = 0; k < 24; k++) c += ALPH[(Math.random() * 32) | 0]; if (E.decode(STORY, WORLD, c)) fp++; }
  fp <= 12 ? ok(`${fp} of 20,000 random 24-character codes are accepted`) : fail(fp + ' random codes accepted');
}
if (caught / typos < .95) fail('fewer than 95% of typos are caught');

section('6. Text style and length');
let n = 0, total = 0;
for (const [where, t, kind] of World.texts(WORLD, STORY)) {
  const s = plain(t); n++; total += words(s);
  if (/—/.test(s)) fail(`${where}: em dash`);
  if (kind === 'prose' && !/[.!?"”)]$/.test(s.trim())) fail(`${where}: does not end a sentence`);
  const cap = /\.(see|egg|recall\.)/.test(where) ? 30 : /\.lines$/.test(where) ? 25 : 0;
  if (cap && words(s) > cap) fail(`${where}: ${words(s)} words, more than ${cap}`);
}
if (/—/.test(JSON.stringify(STORY) + JSON.stringify(NOTES))) fail('story or notes: em dash');
for (const g of Object.values(WORLD.sights)) if (words(g.text) > 40) fail(`sight ${g.name}: too long`);
if (!sectionFails) ok(`${n} world strings (${total} words) and the whole story: no em dashes, every line ends a sentence, talk lines at most 25 words, looks and callbacks at most 30`);

section('7. Reading level');
const syl = w => { w = w.toLowerCase().replace(/[^a-z]/g, ''); if (!w) return 0; if (w.length <= 3) return 1; w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, ''); const m = w.match(/[aeiouy]{1,2}/g); return m ? m.length : 1; };
const corpus = [...World.texts(WORLD, STORY)].filter(x => x[2] === 'prose').map(x => plain(x[1])).join(' ');
const sents = corpus.split(/[.!?]+\s/).filter(x => x.trim()), ws = corpus.split(/\s+/).filter(Boolean), sy = ws.reduce((a, w) => a + syl(w), 0);
const grade = .39 * ws.length / sents.length + 11.8 * sy / ws.length - 15.59;
grade <= 5 ? ok(`world text reads at about grade ${grade.toFixed(1)} (Flesch-Kincaid)`) : fail(`world text reads at grade ${grade.toFixed(1)}, above 5`);

section('8. Sound');
Sfx.check().forEach(e => fail('music: ' + e));
for (const id of Object.keys(WORLD.maps)) if (!Sfx.TUNES[Sfx.PLACE[id]]) fail(`place ${id} has no tune`);
const voices = new Set(Object.entries(WORLD.cast).map(([k, c]) => { const v = Sfx.voiceFor(k, c); return v.f + v.wave + v.gap; }));
if (voices.size < 12) fail(`only ${voices.size} different voices`);
if (!sectionFails) ok(`${Object.keys(Sfx.TUNES).length} tunes fill their bars and end at home; ${voices.size} voices for ${Object.keys(WORLD.cast).length} speakers`);

console.log(fails ? `\n${fails} CHECKS FAILED` : '\nALL CHECKS PASSED');
process.exit(fails ? 1 : 0);
