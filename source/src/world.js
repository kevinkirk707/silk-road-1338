/* Rules for the walkable places. No DOM in here, so the same code runs in the browser and in the Node tests.
   The engine still owns silver, strength, and death. This file owns where things stand, who has been
   heard, what the player carries, and which choice a gate stands for. */
const World = (function () {
  'use strict';
  const STEPS = [[0, -1, 'up'], [0, 1, 'down'], [-1, 0, 'left'], [1, 0, 'right']];

  function mapFor(world, sceneId) {
    if (sceneId === 'relay' || sceneId === 'fork') return 'kashgar';
    return world.maps[sceneId] ? sceneId : null;
  }
  function size(world, e) {
    const s = e.sprite && world.sizes[e.sprite];
    return { w: e.w || (s ? s[0] : 1), h: e.h || (s ? s[1] : 1) };
  }
  function tiles(world, e) {
    const { w, h } = size(world, e), out = [];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) out.push([e.x + i, e.y + j]);
    return out;
  }
  function terrain(world, mapId) {
    const m = world.maps[mapId], g = [];
    for (let y = 0; y < world.rows; y++) { g.push([]); for (let x = 0; x < world.cols; x++) g[y].push(world.solid[m.rows[y][x]] ? 1 : 0); }
    return g;
  }
  /* 1 = blocked. People, animals, buildings, signs, and source markers block. Gates do not. */
  /* Arrange the places for one game: add the people that only this rank meets, and take away the stray dog once it travels with you. */
  function arrange(world, s) {
    const role = s && !s.pre ? s.role : null, dog = !!(s && s.dog);
    for (const m of Object.values(world.maps)) {
      if (!m.base) m.base = m.ents.slice();
      m.ents = m.base.filter(e => !(e.stray && dog)).concat((m.rankEnts || []).filter(e => e.rank === role));
    }
  }
  function grid(world, mapId) {
    const g = terrain(world, mapId);
    for (const e of world.maps[mapId].ents) if (e.kind !== 'gate') for (const [x, y] of tiles(world, e)) if (g[y] && x >= 0 && x < world.cols) g[y][x] = 1;
    return g;
  }
  function entAt(world, mapId, x, y) {
    for (const e of world.maps[mapId].ents) { const { w, h } = size(world, e); if (x >= e.x && y >= e.y && x < e.x + w && y < e.y + h) return e; }
    return null;
  }
  const roleOk = (o, role) => (!o.roles || o.roles.includes(role)) && (!o.notRoles || !o.notRoles.includes(role));
  const talks = e => !!(e.lines || e.offers || e.kind === 'source' || e.claim || e.card || e.lottery || e.sight || e.see || e.stray || e.silkboard || e.trade);

  /* "@role" becomes the line for this rank. Empty lines drop out. */
  function resolve(list, roleMap, role) {
    return (list || []).map(t => t === '@role' ? ((roleMap || {})[role] || '') : t).filter(Boolean);
  }
  const linesFor = (e, role) => resolve(e.lines, e.roleLines, role);
  const introFor = (m, role) => resolve(m.intro, m.introRole, role);
  const helloFor = (e, role) => resolve(e.hello ? [e.hello] : [], e.roleLines, role);

  /* ---------- who has been heard (kept through deaths, so a second try is not a second lecture) ---------- */
  function heard(S, mapId) { if (!S.heard) S.heard = {}; if (!S.heard[mapId]) S.heard[mapId] = {}; return S.heard[mapId]; }

  /* ---------- judging sources ----------
     A source with a claim can be asked up to four questions. The traveler stamps it Trust or Doubt and
     picks the answer that is the best evidence. Stamps stay sealed until the traveler acts. */
  const advisers = (world, mapId) => world.maps[mapId].ents.filter(e => e.claim);
  const sources = (world, mapId) => world.maps[mapId].ents.filter(e => e.kind === 'source');
  const advName = e => e.as || e.name;
  const slot = (S, key, mapId) => { if (!S[key]) S[key] = {}; if (!S[key][mapId]) S[key][mapId] = {}; return S[key][mapId]; };
  const asked = (S, mapId, id) => { const a = slot(S, 'ask', mapId); if (!a[id]) a[id] = {}; return a[id]; };
  const stamps = (S, mapId) => slot(S, 'st', mapId);
  const links = (S, mapId) => slot(S, 'ln', mapId);
  /* 2 = right verdict with sound evidence, 1 = right verdict with weaker evidence, 0 = wrong verdict, -1 = no stamp */
  const grade = (e, st) => !st ? -1 : (!!st.t === !!e.trust ? (e.best.includes(st.r) ? 2 : 1) : 0);
  function ready(world, S, mapId) { const st = stamps(S, mapId), ln = links(S, mapId); return advisers(world, mapId).every(e => st[e.id]) && sources(world, mapId).every(e => ln[e.id]); }
  function progress(world, S, mapId) {
    const st = stamps(S, mapId), ln = links(S, mapId), a = advisers(world, mapId), q = sources(world, mapId);
    return { st: [a.filter(e => st[e.id]).length, a.length], ln: [q.filter(e => ln[e.id]).length, q.length] };
  }
  function rec(S) { if (!S.rec) S.rec = { st: {}, ln: {} }; return S.rec; }
  /* match a real source to someone who agrees with it; the record keeps the first try */
  function match(world, S, mapId, srcEnt, advId) {
    const ok = (srcEnt.agrees || []).includes(advId), r = rec(S), k = mapId + '.' + srcEnt.id;
    if (!(k in r.ln)) r.ln[k] = ok ? 1 : 0;
    if (ok) links(S, mapId)[srcEnt.id] = advId;
    return ok;
  }
  /* when the traveler acts, the stamps are opened; the record keeps the first sealed set */
  function seal(world, S, mapId) {
    const st = stamps(S, mapId), r = rec(S), out = [];
    for (const e of advisers(world, mapId)) {
      const mine = st[e.id], g = grade(e, mine), k = mapId + '.' + e.id;
      if (!(k in r.st)) r.st[k] = Math.max(0, g);
      out.push({ id: e.id, name: advName(e), t: mine ? !!mine.t : null, r: mine ? mine.r : null, g, trust: !!e.trust, best: e.best[0], note: e.note });
    }
    return out;
  }
  /* after a death, every wrong stamp is cleared and has to be made again */
  function reopen(world, S, mapId) { const st = stamps(S, mapId); let n = 0; for (const e of advisers(world, mapId)) if (st[e.id] && grade(e, st[e.id]) === 0) { delete st[e.id]; n++; } return n; }
  /* a perfect set of judgments, for the tests */
  function solve(world, S, mapId) {
    for (const e of advisers(world, mapId)) { for (const q of Object.keys(e.asks)) asked(S, mapId, e.id)[q] = 1; stamps(S, mapId)[e.id] = { t: e.trust ? 1 : 0, r: e.best[0] }; }
    for (const e of sources(world, mapId)) match(world, S, mapId, e, e.agrees[0]);
  }
  const cardsHere = (world, mapId) => world.maps[mapId].ents.filter(e => e.card).map(e => e.card);

  /* ---------- what the player carries (engine flags that start with i_, so a death rolls them back) ---------- */
  const held = S => Object.keys(S.flags).filter(k => k.indexOf('i_') === 0 && S.flags[k]).map(k => k.slice(2));
  const has = (S, id) => !!S.flags['i_' + id];
  function offers(world, S, e) {
    const out = [];
    for (const o of e.offers || []) {
      if (!roleOk(o, S.role)) continue;
      if (o.item && has(S, o.item)) { const it = world.items[o.item]; out.push({ kind: 'back', item: o.item, label: it.undo || ('I give back ' + it.the + '.') }); continue; }
      if (o.lacks && o.lacks.some(i => has(S, i))) continue;
      out.push({ kind: o.now ? 'now' : 'take', offer: o, label: o.label });
    }
    return out;
  }
  function take(world, S, o) {
    const said = o.say ? [o.say] : [];
    for (const d of o.drops || []) if (has(S, d)) { delete S.flags['i_' + d]; if (world.items[d].back) said.push(world.items[d].back); }
    S.flags['i_' + o.item] = true;
    return said;
  }
  function giveBack(world, S, item) { delete S.flags['i_' + item]; return world.items[item].back ? [world.items[item].back] : []; }
  const gateRule = (world, S, e) => e.rules.find(r => r.has.every(i => has(S, i))) || null;
  /* after a choice is made, only keepsakes stay in the bag */
  function clearHeld(world, S) { for (const id of held(S)) if (!world.items[id] || !world.items[id].keep) delete S.flags['i_' + id]; }

  /* ---------- finding a way ---------- */
  function bfs(g, sx, sy, isGoal, blocked) {
    const H = g.length, Wd = g[0].length, prev = new Array(H * Wd).fill(-1), q = [sy * Wd + sx];
    prev[q[0]] = q[0];
    for (let qi = 0; qi < q.length; qi++) {
      const c = q[qi], x = c % Wd, y = (c / Wd) | 0;
      if (isGoal(x, y)) { const path = []; let k = c; while (k !== prev[k]) { path.push([k % Wd, (k / Wd) | 0]); k = prev[k]; } return path.reverse(); }
      for (const [dx, dy] of STEPS) {
        const nx = x + dx, ny = y + dy, n = ny * Wd + nx;
        if (nx < 0 || ny < 0 || nx >= Wd || ny >= H || g[ny][nx] || prev[n] !== -1) continue;
        if (blocked && blocked(nx, ny) && !isGoal(nx, ny)) continue;
        prev[n] = c; q.push(n);
      }
    }
    return null;
  }
  const gateTiles = (world, mapId) => { const set = {}; for (const e of world.maps[mapId].ents) if (e.kind === 'gate') for (const [x, y] of tiles(world, e)) set[x + ',' + y] = e.id; return set; };
  /* a path to the tile itself; gates are walked around unless the tile is a gate */
  function pathTo(world, mapId, g, from, tx, ty) {
    const gt = gateTiles(world, mapId), goalGate = gt[tx + ',' + ty];
    return bfs(g, from.x, from.y, (x, y) => x === tx && y === ty, (x, y) => gt[x + ',' + y] && gt[x + ',' + y] !== goalGate);
  }
  /* a path to a free tile beside the thing, and the way to face once there */
  function approach(world, mapId, g, from, e) {
    const gt = gateTiles(world, mapId), foot = tiles(world, e);
    const beside = (x, y) => foot.some(([fx, fy]) => Math.abs(fx - x) + Math.abs(fy - y) === 1);
    const path = bfs(g, from.x, from.y, beside, (x, y) => !!gt[x + ',' + y]);
    if (!path) return null;
    const end = path.length ? path[path.length - 1] : [from.x, from.y];
    let face = 'down';
    for (const [dx, dy, d] of STEPS) if (foot.some(([fx, fy]) => fx === end[0] + dx && fy === end[1] + dy)) { face = d; break; }
    return { path, face };
  }

  /* ---------- trade words, shared by the picture and Read mode ---------- */
  const money = (n, paper) => paper ? `${n} paper ${n === 1 ? 'note' : 'notes'}` : `${n} silver`;
  function tradeCarry(story, s) {
    const tr = s.tr, out = []; if (!tr) return out;
    if (tr.silk) out.push(`${tr.silk} ${tr.silk === 1 ? 'bale' : 'bales'} of silk`);
    if (tr.purple) out.push(`${tr.purple} ${tr.purple === 1 ? 'bale' : 'bales'} of purple silk`);
    if (tr.dye === 1) out.push('purple root');
    if (tr.deal) { const D = story.trade.deals[tr.deal.at]; out.push(`${D[tr.deal.pick].name} for ${D.next}`); }
    return out;
  }
  /* the lines a traveler hears on arriving: wages, and how the side load from the last town sold */
  function tradeNews(story, s, coins) {
    const out = [], T = story.trade;
    for (const it of (s.news && s.news.items) || []) {
      if (it.k === 'wage') out.push(`#${T.text.wage} You get ${coins(it.n)}.`);
      else if (it.k === 'deal') { const D = T.deals[it.at], g = D[it.pick]; out.push(it.won ? D.win : D.lose, `#Your ${g.name} sold for ${it.got ? coins(it.got) : 'nothing'}. The load cost you ${coins(D.cost)}.`, '#' + D.why); }
    }
    return out;
  }

  /* ---------- every string a student can read, for the style and reading-level checks ---------- */
  function* texts(world, story) {
    /* trade lives in the story file; its words are checked like every other line a student reads */
    const T = story && story.trade;
    if (T) {
      for (const [k, v] of Object.entries(T.text)) yield ['trade.text.' + k, v, 'prose'];
      for (const [k, v] of Object.entries(T.purple)) { if (Array.isArray(v)) for (const x of v) yield ['trade.purple.' + k + '.lines', x, 'prose']; else yield ['trade.purple.' + k, v, /^(seller|buyer|dyer)$/.test(k) ? 'name' : 'prose']; }
      for (const [id, D] of Object.entries(T.deals)) {
        for (const p of ['a', 'b']) { yield [`trade.${id}.${p}.seller`, D[p].seller, 'name']; yield [`trade.${id}.${p}.load`, D[p].load, 'name']; yield [`trade.${id}.${p}.pitch.lines`, D[p].pitch, 'prose']; }
        yield [`trade.${id}.clueName`, D.clueName, 'name'];
        for (const x of D.clue) yield [`trade.${id}.clue.see`, x, 'prose'];
        yield [`trade.${id}.win.see`, D.win, 'prose']; yield [`trade.${id}.lose.see`, D.lose, 'prose']; yield [`trade.${id}.why.see`, D.why, 'prose'];
      }
    }
    for (const [k, v] of Object.entries(world.help)) yield ['help.' + k, v, 'prose'];
    for (const k of ['locked', 'talkFirst', 'readyLine', 'askFirst', 'pre', 'wrongMatch']) yield [k, world[k], 'prose'];
    for (const [k, t] of Object.entries(world.sortHint || {})) yield ['sortHint.' + k, t, 'prose'];
    for (const [m, L] of Object.entries(world.chatter || {})) for (const [i, [, t]] of L.entries()) yield [`chatter.${m}.${i}`, t, 'prose'];
    for (const [k, t] of Object.entries(world.faithText || {})) yield ['faithText.' + k, t, 'prose'];
    for (const k of Object.keys(world.judge.q)) { yield ['judge.q.' + k, world.judge.q[k], 'ask']; yield ['judge.yes.' + k, world.judge.yes[k], 'prose']; yield ['judge.no.' + k, world.judge.no[k], 'prose']; }
    for (const [id, c] of Object.entries(world.cards)) { yield [`cards.${id}.name`, c.name, 'name']; yield [`cards.${id}.text`, c.text, 'prose']; }
    for (const [id, c] of Object.entries(world.sights || {})) { yield [`sights.${id}.name`, c.name, 'name']; yield [`sights.${id}.text`, c.text, 'prose']; yield [`sights.${id}.where`, c.where, 'prose']; yield [`sights.${id}.src`, c.src, 'name']; }
    for (const [id, it] of Object.entries(world.items)) {
      yield [`items.${id}.name`, it.name, 'name']; yield [`items.${id}.desc`, it.desc, 'prose'];
      if (it.back) yield [`items.${id}.back`, it.back, 'prose'];
      if (it.undo) yield [`items.${id}.undo`, it.undo, 'prose'];
    }
    for (const [id, m] of Object.entries(world.maps)) {
      yield [`${id}.goal`, m.goal, 'prose'];
      for (const t of m.intro) if (t[0] !== '@') yield [`${id}.intro`, t, 'prose'];
      for (const [r, t] of Object.entries(m.introRole || {})) if (t) yield [`${id}.introRole.${r}`, t, 'prose'];
      for (const e of (m.base || m.ents).concat(m.rankEnts || [])) {
        const at = `${id}.${e.id}`;
        if (e.giftLine) yield [at + '.giftLine', e.giftLine, 'prose'];
        for (const [r, t] of Object.entries(e.rankLine || {})) yield [at + '.rankLine.' + r, t, 'prose'];
        if (e.name) yield [at + '.name', e.name, 'name'];
        for (const t of e.lines || []) if (t[0] !== '@') yield [at + '.lines', t, 'prose'];
        if (e.as) yield [at + '.as', e.as, 'name'];
        if (e.hello && e.hello[0] !== '@') yield [at + '.hello', e.hello, 'prose'];
        if (e.claim) { yield [at + '.claim', e.claim, 'prose']; yield [at + '.note', e.note, 'prose']; for (const [q, t] of Object.entries(e.asks)) yield [`${at}.asks.${q}`, t, 'prose']; }
        if (e.hint) yield [at + '.hint', e.hint, 'prose'];
        for (const t of e.see || []) yield [at + '.see', t, 'prose'];
        if (e.egg) yield [at + '.egg', e.egg, 'prose'];
        for (const [k, t] of Object.entries(e.recall || {})) yield [at + '.recall.' + k, t, 'prose'];
        for (const [r, t] of Object.entries(e.roleLines || {})) if (t) yield [`${at}.roleLines.${r}`, t, 'prose'];
        for (const o of e.offers || []) { yield [at + '.offer.label', o.label, 'prose']; if (o.say) yield [at + '.offer.say', o.say, 'prose']; if (o.lack) yield [at + '.offer.lack', o.lack, 'prose']; }
        for (const r of e.rules || []) { if (r.ask) yield [at + '.rule.ask', r.ask, 'ask']; if (r.msg) yield [at + '.rule.msg', r.msg, 'prose']; }
      }
    }
  }

  /* ---------- which choices can a rank reach in a place? (searches every bag the rank can hold) ---------- */
  function reachable(world, mapId, role) {
    const m = world.maps[mapId], out = new Set(), seen = new Set(), stack = [[]];
    const mk = items => ({ role, flags: Object.fromEntries(items.map(i => ['i_' + i, true])) });
    while (stack.length) {
      const items = stack.pop(), key = items.slice().sort().join('+');
      if (seen.has(key)) continue; seen.add(key);
      const S = mk(items);
      for (const e of m.ents) {
        if (e.kind === 'gate') { const r = gateRule(world, S, e); if (!r) out.add('!no rule at ' + e.id + ' holding ' + (key || 'nothing')); else if (r.choice) out.add(r.choice); else if (r.road) out.add('road:' + r.road); continue; }
        for (const o of offers(world, S, e)) {
          if (o.kind === 'now') { if (o.offer.needs && !has(S, o.offer.needs)) continue; out.add(o.offer.choice || ('relay:' + o.offer.relay)); }
          else { const T = mk(items); if (o.kind === 'take') take(world, T, o.offer); else giveBack(world, T, o.item); stack.push(held(T)); }
        }
      }
    }
    return out;
  }

  /* ---------- machine check of the maps. Returns a list of problems (empty when all is well). ---------- */
  function validate(world, story, engine, art) {
    const errs = [], info = { maps: 0, people: 0, things: 0, gates: 0, lines: 0, advisers: 0, sources: 0 }, usedCards = new Set();
    const known = '.,~#^TDdf*=+g';
    for (const [mid, L] of Object.entries(world.chatter || {})) for (const [sp] of L) if (sp && !world.maps[mid].ents.some(e => e.id === sp)) errs.push(`chatter in ${mid}: nobody called ${sp} is there`);
    for (const [mid, m] of Object.entries(world.maps)) for (const e of m.ents.filter(e => e.claim)) for (const q of Object.keys(e.asks)) if (!e.sway || ![1, -1].includes(e.sway[q])) errs.push(`${mid}.${e.id}: the answer to ${q} has no sorting direction`);
    const decisions = Object.keys(story.scenes).filter(id => story.scenes[id].type === 'decision');
    for (const id of decisions) if (!world.maps[id]) errs.push(`decision ${id} has no place to walk`);
    for (const r of Object.keys(world.roleItem)) if (!world.items[world.roleItem[r]]) errs.push(`role item for ${r} is not defined`);
    /* trade: every town has a silk market, two traders, and one clue, and the names match the story */
    const T = story.trade;
    if (T) for (const town of Object.keys(T.silk)) {
      const m = world.maps[town], D = T.deals[town], who = k => m ? m.ents.filter(e => e.trade === k) : [];
      if (!m) { errs.push(`trade town ${town} has no place to walk`); continue; }
      if (m.ents.filter(e => e.silkboard).length !== 1) errs.push(`${town}: needs exactly one silk market`);
      if (!D) { errs.push(`${town}: no side loads`); continue; }
      for (const k of ['a', 'b', 'clue']) { const L = who(k); if (L.length !== 1) errs.push(`${town}: needs exactly one trade person "${k}"`); else if (L[0].name !== (k === 'clue' ? D.clueName : D[k].seller)) errs.push(`${town}: the name of trade person "${k}" does not match the story`); }
      if (!['a', 'b'].includes(D.good) || !(D.pay > D.cost) || !(D.scrap < D.cost)) errs.push(`${town}: the good load must pay more than it costs, and the other less`);
      for (const to of D.to) if (!story.scenes[to]) errs.push(`${town}: side loads are sold at a missing scene ${to}`);
      const dy = { dye: town === T.dye.at, dyebuy: town === T.dye.offerAt, dyer: T.dye.dyers.includes(town) };
      for (const [k, want] of Object.entries(dy)) if (who(k).length !== (want ? 1 : 0)) errs.push(`${town}: wrong number of "${k}" people for the purple root`);
    }
    for (const [mid, m] of Object.entries(world.maps)) for (const e of m.ents) if (e.trade && !(T && T.silk[mid])) errs.push(`${mid}.${e.id}: a trade person outside a trade town`);
    for (const r of engine.ROLE_ORDER) if (!world.heroes[r] || !world.roleItem[r]) errs.push(`no hero look or role item for ${r}`);
    for (const [it, sp] of Object.entries(world.follows || {})) { if (!world.items[it]) errs.push(`follower for unknown item ${it}`); if (art && !art.SPRITES.includes(sp)) errs.push(`no art for follower ${sp}`); }
    const usedItems = new Set(Object.values(world.roleItem)), usedCast = new Set();
    for (const [id, m] of Object.entries(world.maps)) {
      info.maps++;
      const sc = story.scenes[id], isDecision = !!sc && sc.type === 'decision';
      if (!isDecision && id !== 'kashgar') errs.push(`${id}: a place with no decision behind it`);
      if (m.rows.length !== world.rows) errs.push(`${id}: ${m.rows.length} rows`);
      m.rows.forEach((r, y) => { if (r.length !== world.cols) errs.push(`${id}: row ${y} has ${r.length} tiles`); for (const ch of r) if (!known.includes(ch)) errs.push(`${id}: unknown tile "${ch}" in row ${y}`); });
      if (errs.length) continue;
      const ter = terrain(world, id), g = grid(world, id), ids = new Set(), owner = {};
      const gt = gateTiles(world, id);
      for (const e of m.ents) {
        if (ids.has(e.id)) errs.push(`${id}: two things are called ${e.id}`); ids.add(e.id);
        const foot = tiles(world, e);
        for (const [x, y] of foot) {
          if (x < 0 || y < 0 || x >= world.cols || y >= world.rows) { errs.push(`${id}.${e.id}: off the map at ${x},${y}`); continue; }
          if (e.kind === 'gate') { if (ter[y][x]) errs.push(`${id}.${e.id}: gate tile ${x},${y} is not walkable`); continue; }
          if (e.kind !== 'bld' && ter[y][x]) errs.push(`${id}.${e.id}: stands on blocked ground at ${x},${y}`);
          const k = x + ',' + y;
          if (owner[k]) errs.push(`${id}: ${e.id} and ${owner[k]} overlap at ${k}`); owner[k] = e.id;
          if (gt[k]) errs.push(`${id}.${e.id}: stands in the gate ${gt[k]}`);
        }
        if (e.kind === 'npc') { info.people++; usedCast.add(e.look); if (!world.cast[e.look]) errs.push(`${id}.${e.id}: unknown look ${e.look}`); if (!e.name) errs.push(`${id}.${e.id}: a person with no name`); }
        else if (e.kind === 'gate') info.gates++; else info.things++;
        if (art) {
          if (e.kind === 'bld' && !art.BUILDINGS.includes(e.type)) errs.push(`${id}.${e.id}: no art for building ${e.type}`);
          if (e.sprite && !art.SPRITES.includes(e.sprite)) errs.push(`${id}.${e.id}: no art for ${e.sprite}`);
          if (e.kind === 'npc' && world.cast[e.look] && !art.HATS.includes(world.cast[e.look].hat)) errs.push(`${id}.${e.id}: no art for hat ${world.cast[e.look].hat}`);
        }
        if ((e.lines || e.offers || e.claim || e.card || e.sight || e.see) && e.kind !== 'gate' && !e.name) errs.push(`${id}.${e.id}: talks but has no name`);
        for (const k of Object.keys(e.recall || {})) { const [sc, c] = k.split('.'), ch = story && story.scenes[sc] && (story.scenes[sc].choices || []).find(x => x.id === c); if (!ch || ch.kind === 'death') errs.push(`${id}.${e.id}: callback ${k} must name a choice that can stand`); }
        if (e.see && (!Array.isArray(e.see) || !e.see.length || e.see.length > 2 || e.see.some(t => t[0] !== '>') || e.lines || e.claim || e.card || e.offers || e.sight)) errs.push(`${id}.${e.id}: a thing to look at needs one or two narrator lines and nothing else`);
        if (e.sight) { const sg = (world.sights || {})[e.sight]; if (!sg) errs.push(`${id}.${e.id}: unknown sight ${e.sight}`); else if (!sg.name || !sg.text || !sg.where || !sg.src || !sg.art) errs.push(`sight ${e.sight}: needs a name, text, a note on where, a source, and a picture`); if (e.card || e.claim || e.offers) errs.push(`${id}.${e.id}: a sight cannot also be a card, a source, or a seller`); }
        if (e.card) { usedCards.add(e.card); if (!world.cards[e.card]) errs.push(`${id}.${e.id}: unknown ledger card ${e.card}`); }
        if (e.claim) {
          info.advisers++;
          const qs = Object.keys(e.asks || {});
          if (qs.length < 2 || qs.length > 3) errs.push(`${id}.${e.id}: a source needs two or three questions`);
          for (const q of qs) if (!world.judge.q[q]) errs.push(`${id}.${e.id}: unknown question ${q}`);
          if (typeof e.trust !== 'boolean') errs.push(`${id}.${e.id}: no verdict`);
          if (!e.best || !e.best.length || e.best.some(q => !qs.includes(q))) errs.push(`${id}.${e.id}: the best evidence must come from its own answers`);
          if (!e.note) errs.push(`${id}.${e.id}: no feedback line`);
          if (e.hello === '@role') for (const r of engine.ROLE_ORDER) if (!(r in (e.roleLines || {}))) errs.push(`${id}.${e.id}: no greeting for ${r}`);
        }
        if (e.lines) {
          info.lines += e.lines.length;
          if (e.lines.includes('@role')) for (const r of engine.ROLE_ORDER) if (!(r in (e.roleLines || {}))) errs.push(`${id}.${e.id}: no line for ${r}`);
          for (const r of engine.ROLE_ORDER) if (!linesFor(e, r).length) errs.push(`${id}.${e.id}: says nothing to ${r}`);
        }
        for (const o of e.offers || []) {
          for (const it of [o.item, o.needs].concat(o.drops || [], o.lacks || [])) if (it) { usedItems.add(it); if (!world.items[it]) errs.push(`${id}.${e.id}: unknown item ${it}`); }
          if (o.item && !world.items[o.item].the) errs.push(`item ${o.item} can be given back but has no "the" form`);
          if (o.now && !o.choice && !o.relay) errs.push(`${id}.${e.id}: an offer that does nothing`);
          if (!o.now && !o.item) errs.push(`${id}.${e.id}: an offer with no item and no choice`);
          if (o.choice && !(isDecision && sc.choices.some(c => c.id === o.choice))) errs.push(`${id}.${e.id}: offer points at missing choice ${o.choice}`);
          if (o.needs && !o.lack) errs.push(`${id}.${e.id}: needs an item but has no line for when it is missing`);
        }
        if (e.kind === 'gate') {
          if (!e.rules || !e.rules.length || e.rules[e.rules.length - 1].has.length) errs.push(`${id}.${e.id}: the last gate rule must match an empty bag`);
          for (const r of e.rules || []) {
            for (const it of r.has) { usedItems.add(it); if (!world.items[it]) errs.push(`${id}.${e.id}: unknown item ${it}`); }
            if (!r.choice && !r.road && !r.msg) errs.push(`${id}.${e.id}: a gate rule that does nothing`);
            if ((r.choice || r.road) && !r.ask) errs.push(`${id}.${e.id}: a gate rule with no question`);
            if (r.choice && !(isDecision && sc.choices.some(c => c.id === r.choice))) errs.push(`${id}.${e.id}: gate points at missing choice ${r.choice}`);
            if (r.road && !(story.scenes.fork.roads.some(x => x.id === r.road))) errs.push(`${id}.${e.id}: unknown road ${r.road}`);
          }
        }
        if (e.kind === 'source') {
          info.sources++;
          if (!isDecision || !(sc.sources || [])[e.idx]) errs.push(`${id}.${e.id}: no source number ${e.idx} in the scene`);
          if (!e.agrees || !e.agrees.length || !e.hint) errs.push(`${id}.${e.id}: a real source needs someone who agrees with it, and a hint`);
          for (const a of e.agrees || []) if (!m.ents.some(x => x.id === a && x.claim)) errs.push(`${id}.${e.id}: ${a} is not a source that can be judged here`);
        }
      }
      if (isDecision) (sc.sources || []).forEach((s, i) => { if (m.ents.filter(e => e.kind === 'source' && e.idx === i).length !== 1) errs.push(`${id}: source ${i} (${s.id}) needs exactly one marker`); });
      // start and reachability, with gates treated as walls so that no gate sits in the only doorway
      const st = m.start;
      if (g[st.y][st.x]) errs.push(`${id}: the start tile is blocked`);
      if (gt[st.x + ',' + st.y]) errs.push(`${id}: the start tile is inside a gate`);
      const reach = (x, y) => bfs(g, st.x, st.y, (a, b) => a === x && b === y, (a, b) => !!gt[a + ',' + b]);
      for (const e of m.ents) {
        if (e.kind === 'gate') { if (!tiles(world, e).some(([x, y]) => reach(x, y))) errs.push(`${id}.${e.id}: the gate cannot be reached`); continue; }
        if (talks(e) && !approach(world, id, g, st, e)) errs.push(`${id}.${e.id}: nobody can walk up to it`);
      }
      if (isDecision && advisers(world, id).length < 2) errs.push(`${id}: a decision needs at least two sources to judge`);
      if (isDecision && !advisers(world, id).some(e => e.trust) ) errs.push(`${id}: nobody here can be trusted`);
      // every engine choice must be doable on foot, and nothing else
      for (const role of engine.ROLE_ORDER) {
        const got = Array.from(reachable(world, id, role)).sort();
        const bad = got.filter(x => x[0] === '!'); for (const b of bad) errs.push(`${id}/${role}: ${b.slice(1)}`);
        const want = isDecision ? engine.choicesFor(story, { role }, id).map(c => c.id).sort() : ['relay:stop', 'road:N', 'road:S'];
        if (got.filter(x => x[0] !== '!').join() !== want.join()) errs.push(`${id}/${role}: on foot the player can reach [${got.join(' ')}] but the story has [${want.join(' ')}]`);
      }
    }
    for (const it of Object.keys(world.items)) if (!usedItems.has(it)) errs.push(`item ${it} is never used`);
    for (const c of Object.keys(world.cast)) if (!usedCast.has(c)) errs.push(`cast member ${c} never appears`);
    for (const c of Object.keys(world.cards)) if (!usedCards.has(c)) errs.push(`ledger card ${c} is never found`);
    if (world.maps[story.start].ents.filter(e => e.lottery).length !== 1) errs.push('the first place needs exactly one pass clerk');
    return { errs, info };
  }

  /* a picture of a place in text, for eyeballing in the test log */
  function sketch(world, mapId) {
    const m = world.maps[mapId], rows = m.rows.map(r => r.split(''));
    for (const e of m.ents) for (const [x, y] of tiles(world, e)) if (rows[y] && rows[y][x] !== undefined) rows[y][x] = e.kind === 'gate' ? '>' : e.kind === 'npc' ? '@' : e.kind === 'source' ? '?' : e.kind === 'bld' ? 'B' : e.kind === 'animal' ? 'a' : 'o';
    rows[m.start.y][m.start.x] = 'P';
    return rows.map(r => r.join('')).join('\n');
  }

  return { arrange,
    STEPS, mapFor, size, tiles, terrain, grid, entAt, roleOk, talks, linesFor, introFor,
    heard, helloFor, advisers, sources, advName, asked, stamps, links, grade, ready, progress, match, seal, reopen, solve, cardsHere, held, has, offers, take, giveBack, gateRule, clearHeld,
    bfs, gateTiles, pathTo, approach, texts, reachable, validate, sketch, money, tradeCarry, tradeNews
  };
})();

if (typeof module !== 'undefined') module.exports = World;

