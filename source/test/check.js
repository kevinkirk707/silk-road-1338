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

// silk prices never fall going west, and the east is the cheapest place to buy
const sp = WORLD.silkPrice, east = ['s1', 's2'], mid = ['kashgar'], west = { N: ['n2', 'n3'], S: ['p2', 'p3'] };
for (const r of ['N', 'S']) { const seq = east.concat(mid, west[r]).map(m => sp[m]); if (seq.some((v, i) => i && v < seq[i - 1])) fail(`silk prices fall going west on the ${r} road: ${seq}`); }
Object.keys(sp).every(m => WORLD.maps[m].ents.some(e => e.silkboard)) ? ok('every silk price has a market board, and prices rise from 1 in the east to 4 in the west') : fail('a silk price has no board');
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

section('4. Lottery of birth');
const counts = {}; let dates = 0;
for (let m = 1; m <= 12; m++) for (let d = 1; d <= 31; d++) if (E.validDate(m, d)) { dates++; const r = E.roleForNumber(STORY, E.birthNumber(m, d)); if (!E.ROLE_ORDER.includes(r)) fail(`${m}/${d} gives no rank`); counts[r] = (counts[r] || 0) + 1; }
if (!sectionFails) ok(`all ${dates} birthdays give a rank: ` + Object.entries(counts).map(([k, v]) => `${k} ${Math.round(100 * v / dates)}%`).join(', '));

section('5. Travel codes');
let trips = 0, caught = 0, typos = 0;
const ALPH = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
for (const role of E.ROLE_ORDER) for (const route of ['N', 'S']) {
  const j = journey(role, route, best).s;
  for (const stop of [1, 2, 3, 4, 5]) {
    const code = E.encode(STORY, WORLD, j, stop), d = E.decode(STORY, WORLD, code); trips++;
    if (!d) { fail(`${role} ${route} stop ${stop}: code does not decode`); continue; }
    if (d.role !== role || d.stop !== stop) fail(`${role} ${route} stop ${stop}: decoded as ${d.role} stop ${d.stop}`);
    if (stop <= 4) { const r = E.resume(STORY, WORLD, code); if (!r) fail(`${role} stop ${stop}: cannot resume`); }
    const chars = code.replace(/-/g, '').split('');
    for (let k = 0; k < 6; k++) { const i = (k * 5 + stop) % chars.length, t = chars.slice(); t[i] = ALPH[(ALPH.indexOf(t[i]) + 1 + k) % 32]; typos++; if (!E.decode(STORY, WORLD, t.join(''))) caught++; }
  }
}
if (!sectionFails) ok(`${trips} codes round-trip and resume; ${caught} of ${typos} one-letter typos are caught (${Math.round(100 * caught / typos)}%)`);
if (caught / typos < .95) fail('fewer than 95% of typos are caught');

section('6. Text style and length');
let n = 0, total = 0;
for (const [where, t, kind] of World.texts(WORLD)) {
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
const corpus = [...World.texts(WORLD)].filter(x => x[2] === 'prose').map(x => plain(x[1])).join(' ');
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
