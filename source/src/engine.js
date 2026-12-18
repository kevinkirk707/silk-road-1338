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
      cp: null, rp: null, rec: { st: {}, ln: {} }, cards: [], cards0: 0, seed: (Math.random() * 1e9) | 0, tries: 0,
      tr: newTrade(story, role), dpen: 0, die: {}, news: null
    };
    s.cp = snapshot(s, story.start, story.start);
    return s;
  }
  function snapshot(s, sceneId, resume) {
    return { scene: sceneId, resume, silver: s.silver, hearts: s.hearts, flags: Object.assign({}, s.flags), route: s.route, tr: clone(s.tr) };
  }
  const clone = o => JSON.parse(JSON.stringify(o));

  /* ---------- trading ----------
     silk: plain bales. purple: dyed bales. dye: 0 none, 1 carrying the root, 2 sold it, 3 used it.
     deal: the one side load a traveler carries to the next stop. A death rolls all of this back with the silver. */
  function newTrade(story, role) { return { silk: (story.roles[role] || {}).bales || 0, purple: 0, dye: 0, deal: null, seen: {}, log: [], good: 0, n: 0, bought: 0 }; }
  /* saves from before trading get an empty trade record */
  function upgrade(story, s) {
    if (!s.tr) s.tr = newTrade(story, s.role);
    if (s.dpen === undefined) s.dpen = s.deaths || 0;
    if (!s.die) s.die = {};
    return s;
  }
  function townOf(story, id) { const T = story.trade, t = (T.at && T.at[id]) || id; return T.silk[t] ? t : null; }
  const silkPrice = (story, s) => { const t = townOf(story, s.scene); return t ? story.trade.silk[t] : 0; };
  const silkRoom = (story, s) => Math.max(0, story.trade.cap - s.tr.silk - s.tr.purple);
  const silkMax = (story, s) => { const p = silkPrice(story, s); return p ? Math.min(silkRoom(story, s), Math.floor(s.silver / p)) : 0; };
  function buySilk(story, s, n) {
    const p = silkPrice(story, s); if (!p) return 0;
    n = Math.max(0, Math.min(n | 0, silkMax(story, s)));
    s.silver -= n * p; s.tr.silk += n; s.tr.bought = (s.tr.bought || 0) + n;
    return n;
  }
  function sellSilk(story, s, n, purple) {
    const p = silkPrice(story, s), k = purple ? 'purple' : 'silk'; if (!p) return 0;
    n = Math.max(0, Math.min(n | 0, s.tr[k]));
    s.tr[k] -= n; s.silver += n * p;
    return n;
  }
  function dealHere(story, s) { const t = townOf(story, s.scene), D = t && story.trade.deals[t]; return D ? Object.assign({ town: t, mine: s.tr.deal && s.tr.deal.at === t ? s.tr.deal.pick : null }, D) : null; }
  /* buy a side load, or swap it for the other one in the same town */
  function takeDeal(story, s, pick) {
    const D = dealHere(story, s), mine = s.tr.deal; if (!D || !D[pick]) return false;
    if (mine && mine.at === D.town) { if (mine.pick === pick) return false; mine.pick = pick; return true; }
    if (mine || s.silver < D.cost) return false;
    s.silver -= D.cost; s.tr.deal = { at: D.town, pick };
    return true;
  }
  function dropDeal(story, s) { const D = dealHere(story, s); if (!D || !D.mine) return false; s.silver += D.cost; s.tr.deal = null; return true; }
  /* the purple root: bought in one town, wanted by a buyer in another, and used by a dyer farther on */
  function dyeHere(story, s) { const t = townOf(story, s.scene), Y = story.trade.dye; return !t ? null : t === Y.at ? 'seller' : t === Y.offerAt ? 'buyer' : Y.dyers.includes(t) ? 'dyer' : null; }
  function buyDye(story, s) { const Y = story.trade.dye; if (dyeHere(story, s) !== 'seller' || s.tr.dye || s.silver < Y.cost) return false; s.silver -= Y.cost; s.tr.dye = 1; return true; }
  function returnDye(story, s) { const Y = story.trade.dye; if (dyeHere(story, s) !== 'seller' || s.tr.dye !== 1) return false; s.silver += Y.cost; s.tr.dye = 0; return true; }
  function sellDye(story, s) { const Y = story.trade.dye; if (dyeHere(story, s) !== 'buyer' || s.tr.dye !== 1) return false; s.silver += Y.offer; s.tr.dye = 2; return true; }
  function useDye(story, s) { if (dyeHere(story, s) !== 'dyer' || s.tr.dye !== 1 || !s.tr.silk) return 0; const n = s.tr.silk; s.tr.purple += n; s.tr.silk = 0; s.tr.dye = 3; return n; }
  /* what a traveler is worth when the road ends: silver, plus everything sold where the journey stops */
  function wealth(story, s) {
    const T = story.trade, tr = s.tr, relay = s.ended === 'relay';
    const prices = { silk: relay ? T.silk.kashgar : T.end.plain, purple: relay ? T.silk.kashgar : T.end.purple, dye: relay ? T.dye.offer : T.end.dye };
    const w = { silver: s.silver, silk: tr.silk * prices.silk, purple: tr.purple * prices.purple, dye: tr.dye === 1 ? prices.dye : 0, deal: relay && tr.deal ? T.deals[tr.deal.at].cost : 0, prices };
    w.total = w.silver + w.silk + w.purple + w.dye + w.deal;
    return w;
  }

  /* Enter a scene. Applies wages and checkpoint rest exactly once per arrival. */
  function enter(story, s, id) {
    const sc = story.scenes[id];
    if (!sc) throw new Error('No scene: ' + id);
    s.scene = id;
    const note = { wages: 0, rested: false };
    const paid = story.roles[s.role].wages, T = story.trade, news = [], place = sc.type === 'decision' || sc.type === 'relay' || sc.type === 'fork';
    upgrade(story, s);
    /* wages: one payment the first time a traveler reaches each new place after the start */
    if (place && paid && id !== story.start && !s.flags['w_' + sc.place]) { s.silver += T.wage; s.flags['w_' + sc.place] = true; note.wages = T.wage; news.push({ k: 'wage', n: T.wage }); }
    /* a side load bought in the last town is sold here */
    const d = s.tr.deal;
    if (d && T.deals[d.at].to.includes(id)) {
      const D = T.deals[d.at], won = d.pick === D.good, got = won ? D.pay : D.scrap;
      s.silver += got; s.tr.deal = null; s.tr.n++; if (won) s.tr.good++;
      s.tr.log.push([d.at, d.pick, won ? 1 : 0, got]);
      news.push({ k: 'deal', at: d.at, pick: d.pick, won, got });
    }
    const town = townOf(story, id); if (town && place) s.tr.seen[town] = T.silk[town];
    s.news = news.length ? { at: id, items: news } : null;
    if (sc.type === 'checkpoint') {
      if (sc.rest !== false) { s.hearts = MAX_HEARTS; note.rested = true; }       // a stop in the open desert saves the journey but gives no rest
      s.cp = snapshot(s, id, sc.resume || sc.next);
    }
    /* every place is its own restore point: a death sends the traveler back to the start of the same place */
    if (sc.type === 'decision' || sc.type === 'relay' || sc.type === 'fork') s.rp = snapshot(s, id, id);
    if (sc.type === 'ending') s.ended = 'arrived';
    if (sc.type === 'relayEnd') s.ended = 'relay';
    if (s.ended) s.wealthEnd = wealth(story, s).total;
    return note;
  }

  /* After a death: back to the start of the same place, with what you had when you arrived there. */
  function restore(story, s) {
    const cp = s.rp || s.cp;
    s.silver = cp.silver; s.hearts = cp.hearts; s.flags = Object.assign({}, cp.flags); s.route = cp.route;
    if (cp.tr) s.tr = clone(cp.tr);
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
  /* A lost life. The same way out, tried again, costs a life but no more points. Returns true for such a repeat. */
  function died(s, id, choiceId) {
    if (s.dpen === undefined) s.dpen = s.deaths || 0;
    const all = s.die = s.die || {}, rec = all[id] = all[id] || { n: 0, c: [] }, repeat = rec.c.includes(choiceId);
    s.deaths++; rec.n++; rec.last = choiceId;
    if (!repeat) { rec.c.push(choiceId); s.dpen++; }
    return repeat;
  }
  const triedAt = (s, id) => ((s.die || {})[id] || { n: 0, c: [] });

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
      out.repeat = died(s, id, ch.id); addFate(s, ch.fate);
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
    if (e.loseGoods) { upgrade(story, s); const tr = s.tr; out.lost = tr.silk + tr.purple + (tr.dye === 1 ? 1 : 0) + (tr.deal ? 1 : 0) > 0; tr.silk = 0; tr.purple = 0; if (tr.dye === 1) tr.dye = 0; tr.deal = null; }
    out.dSilver = s.silver - before.silver;
    out.dHearts = s.hearts - before.hearts;

    if (s.hearts <= 0) {
      s.hearts = 0; out.repeat = died(s, id, ch.id); addFate(s, 'exhaustion');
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
     A code is made at every stop. It tells the teacher what happened so far, and it can put the traveler
     back at that stop on another device. The check catches typos. It is not encryption.
     Version 2 (since trading): 109 data bits + 11 check bits = 120 bits = 24 Crockford base32 characters
     (XXXX-XXXX-XXXX-XXXX-XXXX-XXXX). It adds points, silver up to 511, silk, the purple root, a side load, and Bori.
     Version 1: 70 data bits + 10 check bits = 16 characters. Old codes still read and still resume. */
  const ALPHA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  const mkMask = (seed, n) => { let x = seed; const m = []; for (let i = 0; i < n; i++) { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; m.push(x & 1); } return m; };
  const BASE = [['done', 1], ['cohort', 2], ['number', 6], ['role', 2], ['stop', 3], ['route', 1]], REST = [['hearts', 2], ['deaths', 5], ['first', 8], ['stamps', 20], ['links', 9], ['goods', 4], ['et', 3]];
  const V1 = { v: 1, fields: BASE.concat([['silver', 4]], REST), data: 70, check: 10, chars: 16, mask: mkMask(0x6E5B27C9, 80), salt: 0x5352 };
  const V2 = { v: 2, fields: BASE.concat([['silver', 9]], REST, [['points', 11], ['silk', 5], ['purple', 5], ['dye', 2], ['deal', 2], ['dog', 1], ['mood', 2], ['good', 3], ['deals', 3]]), data: 109, check: 11, chars: 24, mask: mkMask(0x3C7A91E5, 120), salt: 0x7632 };
  const FORMATS = [V1, V2];
  function toBits(obj, F) {
    const bits = [];
    for (const [name, n] of F.fields) { const v = Math.max(0, Math.min(Math.pow(2, n) - 1, Math.floor(obj[name] || 0))); for (let i = n - 1; i >= 0; i--) bits.push(Math.floor(v / Math.pow(2, i)) % 2); }
    return bits;
  }
  function fromBits(bits, F) { const obj = {}; let k = 0; for (const [name, n] of F.fields) { let v = 0; for (let i = 0; i < n; i++) v = v * 2 + bits[k++]; obj[name] = v; } return obj; }
  function checkBits(bits, F) {
    let h = 2166136261;
    for (let i = 0; i < F.data; i += 8) { let b = 0; for (let j = 0; j < 8; j++) b = b * 2 + (i + j < F.data ? bits[i + j] : 0); h ^= b; h = Math.imul(h, 16777619); }
    h ^= F.salt; h = Math.imul(h, 16777619); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15;
    return (h >>> 0) % Math.pow(2, F.check);
  }
  function toText(bits, F) {
    let out = '';
    for (let i = 0; i < bits.length; i += 5) { let v = 0; for (let j = 0; j < 5; j++) v = v * 2 + (bits[i + j] ^ F.mask[i + j]); out += ALPHA[v]; }
    return out.replace(/(.{4})(?=.)/g, '$1-');
  }
  const clean = text => String(text).toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1').replace(/U/g, 'V');
  const formatFor = len => FORMATS.find(F => F.chars === len) || null;
  function fromText(text) {
    const t = clean(text), F = formatFor(t.length); if (!F) return null;
    const bits = [];
    for (let k = 0; k < F.chars; k++) { const v = ALPHA.indexOf(t[k]); if (v < 0) return null; for (let j = 0; j < 5; j++) bits.push(((v >> (4 - j)) & 1) ^ F.mask[k * 5 + j]); }
    return { bits, F };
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
     Lost: 5 a weak first decision, 2 a source judged wrong, 2 a wrong match, 15 more for each life lost (the same deadly way, tried again, costs no more points).
     At the end of the road, every piece of silver a traveler holds or gets for goods is one more point. */
  const PTS = { dec: 10, decW: -5, st: 5, stP: 2, stW: -2, ln: 5, lnW: -2, sort: 2, sortW: -1, goods: 5, eggs: 15, deaths: -15, wealth: 1 };
  function pointParts(s) {
    const r = s.rec || { st: {}, ln: {} }, st = Object.values(r.st), ln = Object.values(r.ln), f = Object.values(s.first || {}), so = Object.values(s.sortRec || {});
    return { dec: f.filter(Boolean).length, decW: f.filter(x => !x).length, st: st.filter(v => v === 2).length, stP: st.filter(v => v === 1).length, stW: st.filter(v => v === 0).length,
      ln: ln.filter(v => v === 1).length, lnW: ln.filter(v => v === 0).length, sort: so.filter(v => v === 1).length, sortW: so.filter(v => v === 0).length, goods: (s.cards || []).length + (s.cards0 || 0), eggs: (s.eggs || []).length, deaths: s.dpen !== undefined ? s.dpen : (s.deaths || 0), wealth: s.ended ? (s.wealthEnd || 0) : 0, bonus: s.bonus || 0 };
  }
  function points(s) { const p = pointParts(s); let n = p.bonus; for (const k in PTS) n += PTS[k] * p[k]; return Math.max(0, n); }
  /* a one-time bonus: returns false if already given */
  function award(s, key, n, label) {
    s.got = s.got || {}; if (s.got[key]) return false;
    s.got[key] = 1; s.bonus = (s.bonus || 0) + n; s.lastBonus = label; return true;
  }
  function stopOf(s) { return s.ended ? (s.ended === 'relay' ? 6 : 5) : (STOP_SCENE[s.scene] || 0); }
  function encode(story, world, s, stop, ver) {
    if (stop === undefined) stop = stopOf(s);
    const F = ver === 1 ? V1 : V2;                          // version 1 is kept only so that the tests can make old codes
    upgrade(story, s);
    const tr = s.tr, pts = s.ended && s.finalPts !== undefined ? s.finalPts : points(s);
    const ids = sceneList(s), ro = roster(world, s.route), rec = s.rec || { st: {}, ln: {} };
    let first = 0; for (let i = 0; i < 8; i++) first = first * 2 + (ids[i] && s.first[ids[i]] ? 1 : 0);
    let stamps = 0; ro.adv.forEach((k, i) => { if (rec.st[k] === 2) stamps += Math.pow(2, i); });
    let links = 0; ro.src.forEach((k, i) => { if (rec.ln[k] === 1) links += Math.pow(2, i); });
    let et = 0; for (let i = 0; i < 3; i++) et = et * 2 + (s.et[i] ? 1 : 0);
    const bits = toBits({ done: s.ended && s.et.every(x => x !== null) ? 1 : 0, hearts: s.hearts, cohort: s.cohort, number: s.number, role: ROLE_ORDER.indexOf(s.role), stop, route: s.route === 'S' ? 1 : 0,
      silver: Math.min(511, s.silver), deaths: Math.min(31, s.deaths), first, stamps, links, goods: Math.min(15, (s.cards || []).length + (s.cards0 || 0)), et,
      points: Math.min(2047, pts), silk: Math.min(31, tr.silk), purple: Math.min(31, tr.purple), dye: tr.dye, deal: tr.deal ? (tr.deal.pick === 'a' ? 1 : 2) : 0,
      dog: s.dog ? 1 : 0, mood: s.dog ? s.dog.mood : 0, good: Math.min(7, tr.good), deals: Math.min(7, tr.n) }, F);
    const c = checkBits(bits, F); for (let i = F.check - 1; i >= 0; i--) bits.push((c >> i) & 1);
    return toText(bits, F);
  }
  function decode(story, world, text) {
    const got = fromText(text); if (!got) return null;
    const bits = got.bits, F = got.F;
    let c = 0; for (let i = 0; i < F.check; i++) c = c * 2 + bits[F.data + i];
    if (checkBits(bits, F) !== c) return null;
    const f = fromBits(bits, F), v2 = F.v === 2, T = story.trade;
    if (v2 && (f.silk + f.purple > T.cap || f.deal === 3)) return null;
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
      goods: f.goods, et: f.done ? [!!(f.et & 4), !!(f.et & 2), !!(f.et & 1)] : null,
      v: F.v, points: v2 ? f.points : null, silk: v2 ? f.silk : null, purple: v2 ? f.purple : null, dye: v2 ? f.dye : 0,
      deal: v2 && f.deal && f.stop === 1 ? { at: 's2', pick: f.deal === 1 ? 'a' : 'b' } : null,
      dog: v2 && f.dog ? { name: 'Bori', mood: f.mood } : null, good: v2 ? f.good : null, deals: v2 ? f.deals : null,
      wealth: v2 && f.stop >= 5 ? f.silver + (relay ? T.silk.kashgar * f.silk : T.end.plain * f.silk + T.end.purple * f.purple) + (f.dye === 1 ? (relay ? T.dye.offer : T.end.dye) : 0) : null
    };
  }
  /* Put a traveler back at a rest stop from a travel code. Returns a fresh state, or null. */
  function resume(story, world, text) {
    const d = decode(story, world, text); if (!d || d.stop > 4) return null;
    const cpId = d.stop === 1 ? 'cp1' : d.stop === 2 ? 'cpd' : d.stop === 3 ? 'cp2' : (d.route === 'S' ? 'cp3s' : 'cp3n'), sc = story.scenes[cpId];
    const s = newState(story, d.role, d.cohort, d.number);
    s.silver = d.silver; s.hearts = d.hearts; s.deaths = d.deaths; s.dpen = d.deaths; s.route = d.route; s.flags = { silverCoin: true };
    for (const it of d.items) if (it.faced) { s.first[it.id] = it.ok; const pl = story.scenes[it.id].place; s.flags['w_' + pl] = true; s.flags['v_' + pl] = 1; }   // wages for those places are already paid
    s.rec = { st: {}, ln: {} };
    for (const x of d.stampList) s.rec.st[x.key] = x.ok ? 2 : 0;
    for (const x of d.linkList) s.rec.ln[x.key] = x.ok ? 1 : 0;
    s.cards0 = d.goods; s.scene = cpId; s.rp = null;
    if (d.v === 2) {
      s.tr.silk = d.silk; s.tr.purple = d.purple; s.tr.dye = d.dye; s.tr.deal = d.deal; s.tr.good = d.good; s.tr.n = d.deals;
      if (d.dog) s.dog = d.dog;
      s.bonus = Math.max(0, d.points - points(s));       // sorting, sights, and other small bonuses are not in the code one by one, so the total is carried
    } else s.tr.silk = 0;                                 // old codes carried no goods
    for (const k of Object.keys(story.trade.silk)) { const sid = Object.keys(story.scenes).find(x => townOf(story, x) === k && s.first[x] !== undefined); if (sid) s.tr.seen[k] = story.trade.silk[k]; }
    s.cp = snapshot(s, cpId, sc.resume || sc.next);
    return s;
  }

  /* Pull a code out of a messy line such as "Maria G.  7K2M-0Q41-XA3B-99ZC". Returns {label, code, data}. */
  function parseLine(story, world, line) {
    const raw = String(line).trim();
    if (!raw) return null;
    const tokens = raw.split(/[\s,;|]+/).filter(Boolean);
    for (let n = 1; n <= 6; n++) for (let a = 0; a + n <= tokens.length; a++) {
      const cand = tokens.slice(a, a + n).join('');
      if (!formatFor(clean(cand).length)) continue;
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
    newTrade, upgrade, townOf, silkPrice, silkRoom, silkMax, buySilk, sellSilk, dealHere, takeDeal, dropDeal, dyeHere, buyDye, returnDye, sellDye, useDye, wealth, triedAt,
    DAYS, ROLE_ORDER, COMMON, BRANCH, MAX_HEARTS,
    birthDigits, birthNumber, roleForNumber, validDate, lotteryOdds,
    newState, enter, restore, choicesFor, costFor, choose, sceneList, skillSummary,
    encode, decode, resume, roster, stopOf, parseLine, shuffled, hashStr
  };
})();

if (typeof module !== 'undefined') module.exports = Engine;

