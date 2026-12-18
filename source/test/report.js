/* Writes build/report.json, the numbers that the teacher view shows under "Machine checks on this build".
   Run: node test/report.js   (then node build.js) */
const fs = require('fs'), path = require('path');
const STORY = require('../src/story.js'), WORLD = require('../src/world-data.js'), World = require('../src/world.js'), E = require('../src/engine.js'), Econ = require('./econ.js');
const tpl = fs.readFileSync(path.join(__dirname, '..', 'src', 'template.html'), 'utf8');
const old = JSON.parse(tpl.match(/const REPORT = (\{.*\});?\n/)[1]);
const plain = t => String(t).replace(/\[\[[a-z]\|([^\]|]+)(\|[^\]]+)?\]\]/g, '$1').replace(/^[>#]/, '');
const words = t => plain(t).trim().split(/\s+/).filter(Boolean).length;
/* every string a student can read: the places, and the story with its trade table */
const strings = [...World.texts(WORLD, STORY)].map(x => x[1]);
const walk = (o, skip) => { if (typeof o === 'string') strings.push(o); else if (Array.isArray(o)) o.forEach(x => walk(x)); else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (!/^(id|kind|next|fate|skill|type|place|source|source2|link|es|vi|color|art|good|to|at|look)$/.test(k)) walk(v); };
for (const k of ['intro', 'roles', 'scenes', 'fates', 'exitTicket', 'meanwhile', 'lottery']) walk(STORY[k]);
const corpus = strings.map(plain).join(' '), ws = corpus.split(/\s+/).filter(Boolean), sents = corpus.split(/[.!?]+\s/).filter(x => x.trim());
const syl = w => { w = w.toLowerCase().replace(/[^a-z]/g, ''); if (!w) return 0; if (w.length <= 3) return 1; w = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, ''); const m = w.match(/[aeiouy]{1,2}/g); return m ? m.length : 1; };
const grade = .39 * ws.length / sents.length + 11.8 * ws.reduce((a, w) => a + syl(w), 0) / ws.length - 15.59;
/* travel codes: every one-character typo in 16 real codes, and random codes */
const ALPH = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; let caught = 0, total = 0;
for (const role of E.ROLE_ORDER) for (const route of ['N', 'S']) for (const pol of ['none', 'sharp']) {
  const s = Econ.run(role, route, Econ.policies[pol]), code = E.encode(STORY, WORLD, s).replace(/-/g, '');
  for (let i = 0; i < code.length; i++) for (const ch of ALPH) { if (ch === code[i]) continue; total++; if (!E.decode(STORY, WORLD, code.slice(0, i) + ch + code.slice(i + 1))) caught++; }
}
let fp = 0; const N = 300000; for (let i = 0; i < N; i++) { let c = ''; for (let k = 0; k < 24; k++) c += ALPH[(Math.random() * 32) | 0]; if (E.decode(STORY, WORLD, c)) fp++; }
const V = World.validate(WORLD, STORY, E, null).info;
const tradeWords = Object.values(STORY.trade.deals).map(D => words(D.a.pitch) + words(D.b.pitch) + D.clue.reduce((a, t) => a + words(t), 0) + Math.max(words(D.win), words(D.lose)) + words(D.why) + 30);
const rep = Object.assign({}, old, {
  words: ws.length, grade: +grade.toFixed(1), wps: +(ws.length / sents.length).toFixed(1),
  typoCaught: caught, typoTotal: total, codeFalsePositive: +(100 * fp / N).toFixed(3),
  world: Object.assign({}, old.world, { maps: V.maps, people: V.people, advisers: V.advisers, sources: V.sources, cards: Object.keys(WORLD.cards).length }),
  trade: { towns: Object.keys(STORY.trade.deals).length, wordsPerTown: Math.round(tradeWords.reduce((a, b) => a + b, 0) / tradeWords.length), best: Object.fromEntries(E.ROLE_ORDER.map(r => [r, Math.max(Econ.bestPlan(r, 'N'), Econ.bestPlan(r, 'S'))])) }
});
fs.mkdirSync(path.join(__dirname, '..', 'build'), { recursive: true });
fs.writeFileSync(path.join(__dirname, '..', 'build', 'report.json'), JSON.stringify(rep));
console.log(JSON.stringify({ words: rep.words, grade: rep.grade, wps: rep.wps, typos: caught + '/' + total, fp: rep.codeFalsePositive, world: rep.world, trade: rep.trade }));
