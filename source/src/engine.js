/* Game rules with no DOM in them, so the same code runs in the browser and in the Node test suite. */
const Engine = (function () {
  'use strict';

  const DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  const ROLE_ORDER = ['laborer', 'clerk', 'merchant', 'envoy'];
  const COMMON = ['s1', 's2', 's3', 's4', 's5'];
  const BRANCH = { N: ['n1', 'n2', 'n3'], S: ['p1', 'p2', 'p3'] };
  const MAX_HEARTS = 3;

  /* ---------- lottery of birth ---------- */
  function birthDigits(month, day) { return (String(month) + String(day)).split('').map(Number); }
  function birthNumber(month, day) { return birthDigits(month, day).reduce((a, b) => a + b, 0); }
  function roleForNumber(story, n) {
    const row = story.lottery.table.find(r => r.numbers.includes(n));
    return row ? row.role : 'laborer';
  }
  function validDate(month, day) { return month >= 1 && month <= 12 && day >= 1 && day <= DAYS[month - 1]; }
  function lotteryOdds(story) {
    const count = {}; let total = 0;
    for (let m = 1; m <= 12; m++) for (let d = 1; d <= DAYS[m - 1]; d++) {
      const r = roleForNumber(story, birthNumber(m, d));
      count[r] = (count[r] || 0) + 1; total++;
    }
    const pct = {};
    for (const r of ROLE_ORDER) pct[r] = Math.round(100 * (count[r] || 0) / total);
    return { count, total, pct };
  }

  /* ---------- state ---------- */
  function newState(story, role, cohort, number) {
    const s = {
      v: 2, role, cohort: cohort | 0, number: number | 0,
      silver: story.roles[role].silver, hearts: MAX_HEARTS, flags: {},
      scene: story.start, route: null,
      deaths: 0, fates: [], first: {},
      et: [null, null, null], ended: null,
      cp: null, rp: null, rec: { st: {}, ln: {} }, cards: [], cards0: 0, seed: (Math.random() * 1e9) | 0, tries: 0
    };
    s.cp = snapshot(s, story.start, story.start);
    return s;
  }
  function snapshot(s, sceneId, resume) {
    return { scene: sceneId, resume, silver: s.silver, hearts: s.hearts, flags: Object.assign({}, s.flags), route: s.route };
  }

  /* Enter a scene. Applies wages and checkpoint rest exactly once per arrival. */
  function enter(story, s, id) {
    const sc = story.scenes[id];
    if (!sc) throw new Error('No scene: ' + id);
    s.scene = id;
    const note = { wages: 0, rested: false };
    const paid = story.roles[s.role].wages;
    if (sc.type === 'checkpoint') {
      if (sc.rest !== false) { s.hearts = MAX_HEARTS; note.rested = true; }       // a stop in the open desert saves the journey but gives no rest
      if (sc.wages && paid) { s.silver += sc.wages; note.wages = sc.wages; }
      s.cp = snapshot(s, id, sc.resume || sc.next);
    } else if (sc.onEnter && sc.onEnter.wages && paid && !s.flags['w_' + id]) {
      s.silver += sc.onEnter.wages; s.flags['w_' + id] = true; note.wages = sc.onEnter.wages;
    }
    /* every place is its own restore point: a death sends the traveler back to the start of the same place */
    if (sc.type === 'decision' || sc.type === 'relay' || sc.type === 'fork') s.rp = snapshot(s, id, id);
    if (sc.type === 'ending') s.ended = 'arrived';
    if (sc.type === 'relayEnd') s.ended = 'relay';
    return note;
  }

  /* After a death: back to the start of the same place, with what you had when you arrived there. */
  function restore(story, s) {
    const cp = s.rp || s.cp;
    s.silver = cp.silver; s.hearts = cp.hearts; s.flags = Object.assign({}, cp.flags); s.route = cp.route;
    s.ended = null; s.tries++;
    s.scene = cp.resume;
    // re-entering a decision scene may re-apply first wages (flags were rolled back with the silver)
    return enter(story, s, cp.resume);
  }

  function choicesFor(story, s, id) {
    const sc = story.scenes[id];
    return (sc.choices || []).filter(c => (!c.roles || c.roles.includes(s.role)) && (!c.notRoles || !c.notRoles.includes(s.role)));
  }

  function costFor(choice, role) {
    if (!choice.cost) return null;
    return (role in choice.cost) ? choice.cost[role] : choice.cost.default;
  }

  function addFate(s, f) { if (!s.fates.includes(f)) s.fates.push(f); }

  /* Apply one choice. Returns what happened so the UI can tell the story. */
  function choose(story, s, id, choiceId) {
    const sc = story.scenes[id];
    const ch = choicesFor(story, s, id).find(c => c.id === choiceId);
    if (!ch) throw new Error('No choice ' + choiceId + ' in ' + id);
    const firstTime = !(id in s.first);
    if (firstTime) s.first[id] = ch.kind === 'best';
    const out = { scene: id, choice: ch, kind: ch.kind, firstTime, died: false, fate: null, paid: 0, worked: false, free: false, dSilver: 0, dHearts: 0, next: ch.next };
    const before = { silver: s.silver, hearts: s.hearts };

    if (ch.kind === 'death') {
      s.deaths++; addFate(s, ch.fate);
      if (s.dog) s.dog.mood = Math.max(0, s.dog.mood - 1);   // a lost life is hard on your dog too
      s.deadAt = (s.deadAt || []).concat(sc.place);           // for the X marks on the map
      out.died = true; out.fate = ch.fate;
      return out;
    }
    s.picks = s.picks || {}; s.picks[id] = ch.id;
    if (s.dog) s.dog.mood = Math.max(0, Math.min(3, s.dog.mood + (ch.kind === 'best' ? 1 : -1)));   // your dog does well when you choose well     // the choice that stood, for callbacks later on the road
    const c = costFor(ch, s.role);
    if (c !== null) {
      if (c === 0) out.free = true;
      else if (s.silver >= c) { s.silver -= c; out.paid = c; }
      else { s.hearts -= 1; out.worked = true; }
    }
    const e = ch.effects || {};
    if (e.payOrHeart) {
      if (s.silver >= e.payOrHeart) { s.silver -= e.payOrHeart; out.paid = e.payOrHeart; }
      else { s.hearts -= 1; out.worked = true; }
    }
    if (e.hearts) s.hearts += e.hearts;
    if (e.silver) s.silver = Math.max(0, s.silver + e.silver);
    if (e.setSilver !== undefined) s.silver = e.setSilver;
    if (e.flag) s.flags[e.flag] = true;
    out.dSilver = s.silver - before.silver;
    out.dHearts = s.hearts - before.hearts;

    if (s.hearts <= 0) {
      s.hearts = 0; s.deaths++; addFate(s, 'exhaustion');
      out.died = true; out.fate = 'exhaustion';
    }
    return out;
  }

  function sceneList(s) { return COMMON.concat(s.route ? BRANCH[s.route] : []); }

  function skillSummary(story, s) {
    const sum = {};
    for (const k of Object.keys(story.skills)) sum[k] = { right: 0, seen: 0, items: [] };
    for (const id of sceneList(s)) {
      const sk = story.scenes[id].skill;
      if (id in s.first) { sum[sk].seen++; if (s.first[id]) sum[sk].right++; sum[sk].items.push({ id, ok: s.first[id] }); }
    }
    return sum;
  }

  /* ---------- travel codes ----------
     70 data bits + 10 check bits = 80 bits = 16 Crockford base32 characters (XXXX-XXXX-XXXX-XXXX).
     A code is made at every stop. It tells the teacher what happened so far, and it can put the
     traveler back at that stop on another device. The check catches typos. It is not encryption. */
  const ALPHA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  const FIELDS = [['done', 1], ['cohort', 2], ['number', 6], ['role', 2], ['stop', 3], ['route', 1], ['silver', 4], ['hearts', 2], ['deaths', 5], ['first', 8], ['stamps', 20], ['links', 9], ['goods', 4], ['et', 3]];
  const DATA_BITS = 70, CHECK_BITS = 10, CHARS = 16;
  const MASK = (() => { let x = 0x6E5B27C9; const m = []; for (let i = 0; i < DATA_BITS + CHECK_BITS; i++) { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; m.push(x & 1); } return m; })();
  function toBits(obj) {
    const bits = [];
    for (const [name, n] of FIELDS) { const v = Math.max(0, Math.min(Math.pow(2, n) - 1, Math.floor(obj[name] || 0))); for (let i = n - 1; i >= 0; i--) bits.push(Math.floor(v / Math.pow(2, i)) % 2); }
    return bits;
  }
  function fromBits(bits) { const obj = {}; let k = 0; for (const [name, n] of FIELDS) { let v = 0; for (let i = 0; i < n; i++) v = v * 2 + bits[k++]; obj[name] = v; } return obj; }
  function checkBits(bits) {
    let h = 2166136261;
    for (let i = 0; i < DATA_BITS; i += 8) { let b = 0; for (let j = 0; j < 8; j++) b = b * 2 + (i + j < DATA_BITS ? bits[i + j] : 0); h ^= b; h = Math.imul(h, 16777619); }
    h ^= 0x5352; h = Math.imul(h, 16777619); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
    return (h >>> 0) % 1024;
  }
  function toText(bits) {
    let out = '';
    for (let i = 0; i < bits.length; i += 5) { let v = 0; for (let j = 0; j < 5; j++) v = v * 2 + (bits[i + j] ^ MASK[i + j]); out += ALPHA[v]; }
    return out.replace(/(.{4})(?=.)/g, '$1-');
  }
  const clean = text => String(text).toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1').replace(/U/g, 'V');
  function fromText(text) {
    const t = clean(text); if (t.length !== CHARS) return null;
    const bits = [];
    for (let k = 0; k < CHARS; k++) { const v = ALPHA.indexOf(t[k]); if (v < 0) return null; for (let j = 0; j < 5; j++) bits.push(((v >> (4 - j)) & 1) ^ MASK[k * 5 + j]); }
    return bits;
  }
  /* the people and real sources a traveler judges, in a fixed order, so that one bit each is enough */
  function roster(world, route) {
    const adv = [], src = [];
    for (const id of COMMON.concat(route ? BRANCH[route] : [])) for (const e of world.maps[id].ents) { if (e.claim) adv.push(id + '.' + e.id); else if (e.kind === 'source') src.push(id + '.' + e.id); }
    return { adv, src };
  }
  /* stop: 1 to 4 = a stop on the road, 5 = reached Constantinople, 6 = stopped at Kashgar. done = the exit ticket is finished. */
  const STOP_SCENE = { cp1: 1, cpd: 2, cp2: 3, relay: 3, fork: 3, cp3n: 4, cp3s: 4 };
  function facedAt(stop, route) {
    if (stop === 1) return ['s1', 's2'];
    if (stop === 2) return ['s1', 's2', 's3', 's4'];
    if (stop === 3 || stop === 6) return COMMON.slice();
    if (stop === 4) return COMMON.concat([BRANCH[route][0]]);
    return COMMON.concat(BRANCH[route]);
  }
  /* ---------- points ----------
     Sorting: 2 for each fact sorted right on the first try, 1 lost for each first try that is wrong.
     Earned: 10 a decision right on the first try, 5 a source judged fully right (2 if you trusted or doubted right but for a weaker reason),
     5 a real source matched right, 5 a kind of goods found, 15 a curiosity, and one-time bonuses (sights, Bori, rank-only people, achievements).
     Lost: 5 a weak first decision, 2 a source judged wrong, 2 a wrong match, 15 more for each life lost. */
  const PTS = { dec: 10, decW: -5, st: 5, stP: 2, stW: -2, ln: 5, lnW: -2, sort: 2, sortW: -1, goods: 5, eggs: 15, deaths: -15 };
  function pointParts(s) {
    const r = s.rec || { st: {}, ln: {} }, st = Object.values(r.st), ln = Object.values(r.ln), f = Object.values(s.first || {}), so = Object.values(s.sortRec || {});
    return { dec: f.filter(Boolean).length, decW: f.filter(x => !x).length, st: st.filter(v => v === 2).length, stP: st.filter(v => v === 1).length, stW: st.filter(v => v === 0).length,
      ln: ln.filter(v => v === 1).length, lnW: ln.filter(v => v === 0).length, sort: so.filter(v => v === 1).length, sortW: so.filter(v => v === 0).length, goods: (s.cards || []).length + (s.cards0 || 0), eggs: (s.eggs || []).length, deaths: s.deaths || 0, bonus: s.bonus || 0 };
  }
  function points(s) { const p = pointParts(s); let n = p.bonus; for (const k in PTS) n += PTS[k] * p[k]; return Math.max(0, n); }
  /* a one-time bonus: returns false if already given */
  function award(s, key, n, label) {
    s.got = s.got || {}; if (s.got[key]) return false;
    s.got[key] = 1; s.bonus = (s.bonus || 0) + n; s.lastBonus = label; return true;
  }
  function stopOf(s) { return s.ended ? (s.ended === 'relay' ? 6 : 5) : (STOP_SCENE[s.scene] || 0); }
  function encode(story, world, s, stop) {
    if (stop === undefined) stop = stopOf(s);
    const ids = sceneList(s), ro = roster(world, s.route), rec = s.rec || { st: {}, ln: {} };
    let first = 0; for (let i = 0; i < 8; i++) first = first * 2 + (ids[i] && s.first[ids[i]] ? 1 : 0);
    let stamps = 0; ro.adv.forEach((k, i) => { if (rec.st[k] === 2) stamps += Math.pow(2, i); });
    let links = 0; ro.src.forEach((k, i) => { if (rec.ln[k] === 1) links += Math.pow(2, i); });
    let et = 0; for (let i = 0; i < 3; i++) et = et * 2 + (s.et[i] ? 1 : 0);
    const bits = toBits({ done: s.ended && s.et.every(x => x !== null) ? 1 : 0, hearts: s.hearts, cohort: s.cohort, number: s.number, role: ROLE_ORDER.indexOf(s.role), stop, route: s.route === 'S' ? 1 : 0,
      silver: Math.min(15, s.silver), deaths: Math.min(31, s.deaths), first, stamps, links, goods: Math.min(15, (s.cards || []).length + (s.cards0 || 0)), et });
    const c = checkBits(bits); for (let i = CHECK_BITS - 1; i >= 0; i--) bits.push((c >> i) & 1);
    return toText(bits);
  }
  function decode(story, world, text) {
    const bits = fromText(text); if (!bits) return null;
    let c = 0; for (let i = 0; i < CHECK_BITS; i++) c = c * 2 + bits[DATA_BITS + i];
    if (checkBits(bits) !== c) return null;
    const f = fromBits(bits);
    if (f.stop < 1 || f.stop > 6 || (f.done && f.stop < 5)) return null;
    const relay = f.stop === 6, known = f.stop === 4 || f.stop === 5, route = f.route ? 'S' : 'N';
    const faced = facedAt(f.stop, route), all = COMMON.concat(BRANCH[route]);
    const items = all.map((id, i) => ({ id, skill: story.scenes[id].skill, faced: faced.includes(id), ok: faced.includes(id) ? !!(Math.floor(f.first / Math.pow(2, 7 - i)) % 2) : null }));
    const skills = {}; for (const k of Object.keys(story.skills)) skills[k] = { right: 0, seen: 0 };
    for (const it of items) if (it.faced) { skills[it.skill].seen++; if (it.ok) skills[it.skill].right++; }
    const ro = roster(world, known ? route : null), inFaced = k => faced.includes(k.split('.')[0]);
    const stampList = ro.adv.filter(inFaced).map(k => ({ key: k, ok: !!(Math.floor(f.stamps / Math.pow(2, ro.adv.indexOf(k))) % 2) }));
    const linkList = ro.src.filter(inFaced).map(k => ({ key: k, ok: !!(Math.floor(f.links / Math.pow(2, ro.src.indexOf(k))) % 2) }));
    return {
      cohort: f.cohort, number: f.number, role: ROLE_ORDER[f.role], stop: f.stop, route: known ? route : null, relay,
      arrived: f.stop === 5, silver: f.silver, hearts: Math.max(1, Math.min(MAX_HEARTS, f.hearts)), deaths: f.deaths, deathsCapped: f.deaths === 31, items, skills,
      stampList, linkList, stamps: { right: stampList.filter(x => x.ok).length, seen: stampList.length }, links: { right: linkList.filter(x => x.ok).length, seen: linkList.length },
      goods: f.goods, et: f.done ? [!!(f.et & 4), !!(f.et & 2), !!(f.et & 1)] : null
    };
  }
  /* Put a traveler back at a rest stop from a travel code. Returns a fresh state, or null. */
  function resume(story, world, text) {
    const d = decode(story, world, text); if (!d || d.stop > 4) return null;
    const cpId = d.stop === 1 ? 'cp1' : d.stop === 2 ? 'cpd' : d.stop === 3 ? 'cp2' : (d.route === 'S' ? 'cp3s' : 'cp3n'), sc = story.scenes[cpId];
    const s = newState(story, d.role, d.cohort, d.number);
    s.silver = d.silver; s.hearts = d.hearts; s.deaths = d.deaths; s.route = d.route; s.flags = { silverCoin: true };
    for (const it of d.items) if (it.faced) s.first[it.id] = it.ok;
    s.rec = { st: {}, ln: {} };
    for (const x of d.stampList) s.rec.st[x.key] = x.ok ? 2 : 0;
    for (const x of d.linkList) s.rec.ln[x.key] = x.ok ? 1 : 0;
    s.cards0 = d.goods; s.scene = cpId; s.rp = null;
    s.cp = snapshot(s, cpId, sc.resume || sc.next);
    return s;
  }

  /* Pull a code out of a messy line such as "Maria G.  7K2M-0Q41-XA3B-99ZC". Returns {label, code, data}. */
  function parseLine(story, world, line) {
    const raw = String(line).trim();
    if (!raw) return null;
    const tokens = raw.split(/[\s,;|]+/).filter(Boolean);
    for (let n = 1; n <= 4; n++) for (let a = 0; a + n <= tokens.length; a++) {
      const cand = tokens.slice(a, a + n).join('');
      if (clean(cand).length !== CHARS) continue;
      const data = decode(story, world, cand);
      if (data) return { label: tokens.slice(0, a).concat(tokens.slice(a + n)).join(' '), code: encodeText(cand), data };
    }
    return { label: raw, code: null, data: null };
  }
  const encodeText = cand => clean(cand).replace(/(.{4})(?=.)/g, '$1-');

  /* small seeded shuffle so choice order differs per attempt but not per re-render */
  function shuffled(list, seed) {
    const a = list.slice(); let x = (seed >>> 0) || 1;
    const rnd = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function hashStr(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  return { PTS, pointParts, points, award,
    DAYS, ROLE_ORDER, COMMON, BRANCH, MAX_HEARTS,
    birthDigits, birthNumber, roleForNumber, validDate, lotteryOdds,
    newState, enter, restore, choicesFor, costFor, choose, sceneList, skillSummary,
    encode, decode, resume, roster, stopOf, parseLine, shuffled, hashStr
  };
})();

if (typeof module !== 'undefined') module.exports = Engine;

