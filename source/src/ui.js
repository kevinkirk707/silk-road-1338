/* Screen layer. All rules live in engine.js and all words live in story.js and notes.js. */
(function () {
  'use strict';
  const $ = (sel, root) => (root || document).querySelector(sel);
  const stage = $('#stage'), hud = $('#hud'), foot = $('#foot'), sheet = $('#sheet'), panel = $('#panel'), mapSvg = $('#map');
  const KEY = 'ssr.v3.game', KEY_FATES = 'ssr.v1.fates', KEY_PREFS = 'ssr.v1.prefs', KEY_T = 'ssr.v1.t';
  const E = Engine;

  const store = {
    get(k) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage is a convenience only */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* same */ } }
  };

  let S = null;                       // game state (plain JSON)
  let V = { name: 'title' };          // current view
  let prefs = Object.assign({ size: 1, mode: 'explore', sound: true }, store.get(KEY_PREFS) || {});
  let allFates = store.get(KEY_FATES) || [];
  const draft = { month: 0, day: 0, cohort: 0, number: '' };   // lottery form; the birthday is never saved
  let speaking = false, autoRead = false, openPanel = null, teacherOpen = !!store.get(KEY_T), decoded = null;

  /* ---------- text ---------- */
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const curly = s => s.replace(/(^|[\s(\[])"/g, '$1“').replace(/"/g, '”').replace(/'/g, '’');
  function fmt(str, flat) {
    const re = /\[\[([pldvt])\|([^\]|]+)(?:\|([^\]]+))?\]\]/g;
    let out = '', last = 0, m;
    while ((m = re.exec(str))) {
      out += esc(curly(str.slice(last, m.index)));
      const shown = esc(curly(m[2]));
      if (m[1] === 'v' && flat) out += shown;
      else if (m[1] === 'v') out += `<button type="button" class="v" data-act="word" data-k="${esc((m[3] || m[2]).toLowerCase())}">${shown}</button>`;
      else if (m[1] === 't') out += `<cite>${shown}</cite>`;
      else out += `<span class="${m[1]}">${shown}</span>`;
      last = re.lastIndex;
    }
    return out + esc(curly(str.slice(last)));
  }
  const paras = list => list.filter(Boolean).map(t => `<p>${fmt(t)}</p>`).join('');
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  const role = () => STORY.roles[S.role];
  const scene = id => STORY.scenes[id || S.scene];
  const moneyWord = () => (S && (S.scene === 's1' || (S.scene === 's2' && V.name === 'scene' && !World.has(S, 'silver')))) ? 'Paper notes' : 'Silver';
  /* Explore mode: a decision is a place to walk around. Read mode: the same decision as text. */
  const placeOf = () => S ? World.mapFor(WORLD, S.scene) : null;
  const exploring = () => !!(S && V.name === 'scene' && prefs.mode !== 'read' && placeOf());

  /* ---------- persistence ---------- */
  function save() {
    const v = V.resumeTo || V;
    if (S && !S.pre) store.set(KEY, { S, V: { name: v.name === 'title' ? 'scene' : v.name, last: v.last || null, part: v.part || 0, picked: v.picked || null } });
    else store.del(KEY);
    store.set(KEY_FATES, allFates);
  }
  function noteFate(f) { if (f && !allFates.includes(f)) allFates.push(f); }

  /* ---------- map ----------
     Chromebook: the whole road in one band. Phone: an overview on the opening screens,
     then a camera that follows the traveler from stop to stop. */
  const LEG = { khanbaliq: 'common', ganzhou: 'common', shazhou: 'common', lop: 'common', kashgar: 'common', issykkul: 'north', urgench: 'north', sarai: 'north', tana: 'north', pamir: 'south', balkh: 'south', persia: 'south', tabriz: 'south', trebizond: 'south' };
  const STOPS = [
    ['khanbaliq', 'Khanbaliq', 0, -11, 'end', 1], ['ganzhou', 'Ganzhou', 0, 20, 'middle', 0], ['shazhou', 'Shazhou', 0, -11, 'middle', 0],
    ['kashgar', 'Kashgar', 9, 16, 'start', 0], ['issykkul', 'Issyk-Kul', -8, -9, 'end', 0], ['urgench', 'Urgench', 0, 20, 'middle', 0],
    ['sarai', 'Sarai', 6, -10, 'start', 0], ['tana', 'Tana', 0, -11, 'middle', 0], ['pamir', 'Pamir', -9, -7, 'end', 0],
    ['balkh', 'Balkh', 0, 20, 'middle', 0], ['tabriz', 'Tabriz', -9, 14, 'end', 0], ['trebizond', 'Trebizond', 8, 17, 'start', 0],
    ['constantinople', 'Constantinople', -9, 5, 'end', 1, { overview: [-40, 27, 'start'], camera: [-55, 30, 'start'] }]
  ];
  const ALT = Object.fromEntries(STOPS.filter(s => s[6]).map(s => [s[0], s[6]]));
  const GEO = [['blacksea', 'Black Sea', 1], ['caspian', 'Caspian', 1], ['lopdesert', 'Desert of Lop', 1], ['steppe', 'Steppe', 0], ['persia', 'Persia', 0], ['china', 'China', 1], ['tibet', 'Tibet', 1], ['mongolia', 'Mongolia', 1]];
  const BAND = [0, 54, 1000, 268], CAM = [560, 185];
  const mapGeom = { len: {}, frac: {} };
  let vb = null, vbAnim = 0, mapMode = '';
  function buildMap() {
    const m = MAP;
    mapSvg.setAttribute('viewBox', `0 0 ${m.w} ${m.h}`);
    let html = `<title>Map of the road from Khanbaliq to Constantinople</title><path class="land" d="${m.land}"/>`;
    html += m.ovals.map(o => `<ellipse class="water" cx="${o.cx}" cy="${o.cy}" rx="${o.rx}" ry="${o.ry}" transform="rotate(${o.rot} ${o.cx} ${o.cy})"/>`).join('');
    html += GEO.map(([k, name, minor]) => `<text class="geo${minor ? ' minor' : ''}" x="${m.labels[k][0]}" y="${m.labels[k][1]}" text-anchor="middle">${name}</text>`).join('');
    for (const leg of ['common', 'north', 'south']) html += `<path class="road" id="road-${leg}" d="${m.routes[leg]}"/>`;
    for (const leg of ['common', 'north', 'south']) html += `<path class="lit" id="lit-${leg}" d=""/>`;
    html += STOPS.map(([k]) => `<circle class="stop" id="stop-${k}" cx="${m.places[k].x}" cy="${m.places[k].y}"/>`).join('');
    html += `<g id="deathmarks"></g>`;
    html += `<circle class="here" id="here" cx="-50" cy="-50"/><circle class="here-dot" id="heredot" cx="-50" cy="-50"/>`;
    html += STOPS.map(([k, name, dx, dy, anchor, major]) => `<text class="lbl${major ? '' : ' minor'}" id="lbl-${k}" data-k="${k}" data-dx="${dx}" data-dy="${dy}" data-a="${anchor}" x="${m.places[k].x}" y="${m.places[k].y}" text-anchor="${anchor}">${name}</text>`).join('');
    mapSvg.innerHTML = html;
    // where along its leg does each place sit?
    for (const leg of ['common', 'north', 'south']) {
      const path = $('#road-' + leg), L = path.getTotalLength(); mapGeom.len[leg] = L;
      const pts = []; for (let i = 0; i <= 400; i++) pts.push(path.getPointAtLength(L * i / 400));
      for (const [k, l] of Object.entries(LEG)) if (l === leg) {
        const p = m.places[k]; let best = 0, bd = Infinity;
        pts.forEach((q, i) => { const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2; if (d < bd) { bd = d; best = i; } });
        mapGeom.frac[k] = best / 400;
      }
    }
    let lastW = 0;
    const onSize = () => { const w = Math.round(mapSvg.getBoundingClientRect().width); if (w !== lastW) { lastW = w; updateMap(true); } };
    if (window.ResizeObserver) new ResizeObserver(onSize).observe(mapSvg); else window.addEventListener('resize', onSize);
  }
  const mapWidth = () => mapSvg.getBoundingClientRect().width || 1000;
  function targetView() {
    const wide = mapWidth() >= 700;
    if (wide) return { mode: 'wide', box: BAND };
    const place = S && ['scene', 'result', 'death', 'reveal'].includes(V.name) ? MAP.places[scene(V.last && V.name !== 'scene' && V.name !== 'reveal' ? V.last.scene : S.scene).place] : null;
    if (!place) return { mode: 'overview', box: [0, 0, MAP.w, MAP.h] };
    const [W, H] = CAM;
    return { mode: 'camera', box: [Math.max(0, Math.min(MAP.w - W, place.x - W / 2)), Math.max(0, Math.min(MAP.h - H, place.y - H / 2)), W, H] };
  }
  // keep strokes, dots, and labels at steady on-screen sizes whatever the zoom
  function applyBox(box) {
    vb = box; mapSvg.setAttribute('viewBox', box.map(v => +v.toFixed(1)).join(' '));
    mapSvg.classList.toggle('zooming', mapMode === 'camera' && box[2] > CAM[0] * 1.25);
    const u = box[2] / mapWidth(), wide = mapMode === 'wide';
    const set = (sel, fn) => mapSvg.querySelectorAll(sel).forEach(fn);
    set('.land, .water', el => el.style.strokeWidth = 1 * u);
    set('.road', el => { el.style.strokeWidth = 1.4 * u; el.style.strokeDasharray = `${3 * u} ${5 * u}`; });
    set('.lit', el => { el.style.strokeWidth = (wide ? 3 : 2.6) * u; el.style.strokeDasharray = `${.01 * u} ${4.4 * u}`; });
    deathMarks(u);
    set('.stop', el => { el.setAttribute('r', (wide ? 4 : 3.4) * u); el.style.strokeWidth = 1.5 * u; });
    set('.here', el => { el.style.strokeWidth = 2 * u; el.style.setProperty('--r0', (5 * u) + 'px'); el.style.setProperty('--r1', (17 * u) + 'px'); el.setAttribute('r', 8 * u); });
    set('.here-dot', el => el.setAttribute('r', 3.2 * u));
    set('.lbl', el => {
      const alt = (ALT[el.dataset.k] || {})[mapMode], dx = alt ? alt[0] : +el.dataset.dx, dy = alt ? alt[1] : +el.dataset.dy;
      el.style.fontSize = ((wide ? 12.5 : mapMode === 'overview' ? 11 : 12) * u) + 'px'; el.style.strokeWidth = (4 * u) + 'px';
      el.setAttribute('dx', dx * u); el.setAttribute('dy', dy * u); el.setAttribute('text-anchor', alt ? alt[2] : el.dataset.a);
    });
    set('.geo', el => el.style.fontSize = ((wide ? 10 : 9) * u) + 'px');
  }
  function moveCamera(instant) {
    const t = targetView(); cancelAnimationFrame(vbAnim);
    const modeChanged = t.mode !== mapMode; mapMode = t.mode;
    mapSvg.classList.toggle('wide', t.mode === 'wide'); mapSvg.classList.toggle('overview', t.mode === 'overview');
    const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (instant || still || !vb || modeChanged && t.mode === 'wide' || vb.every((v, i) => Math.abs(v - t.box[i]) < .5)) { applyBox(t.box); return; }
    const from = vb.slice(), t0 = performance.now(), dur = 620;
    const step = now => {
      const k = Math.min(1, (now - t0) / dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      applyBox(from.map((v, i) => v + (t.box[i] - v) * e));
      if (k < 1) vbAnim = requestAnimationFrame(step);
    };
    vbAnim = requestAnimationFrame(step);
  }
  function litPath(leg, frac) {
    const path = $('#road-' + leg), L = mapGeom.len[leg], end = L * Math.max(0, Math.min(1, frac));
    if (end <= 0) return '';
    let d = ''; const step = 3;
    for (let x = 0; x < end; x += step) { const p = path.getPointAtLength(x); d += (d ? 'L' : 'M') + p.x.toFixed(1) + ',' + p.y.toFixed(1); }
    const p = path.getPointAtLength(end); return d + 'L' + p.x.toFixed(1) + ',' + p.y.toFixed(1);
  }
  /* a red X on the map wherever you lost a life */
  function deathMarks(u) {
    const g = $('#deathmarks'); if (!g) return; u = u || (vb ? vb[2] / mapWidth() : 1);
    const at = [...new Set((S && S.deadAt) || [])].filter(k => MAP.places[k]);
    g.innerHTML = at.map(k => { const p = MAP.places[k], r = 4.2 * u; return `<path class="deathx" d="M${p.x - r},${p.y - r}L${p.x + r},${p.y + r}M${p.x + r},${p.y - r}L${p.x - r},${p.y + r}" style="stroke-width:${1.8 * u}px"><title>You lost a life here</title></path>`; }).join('');
  }
  function updateMap(instant) {
    moveCamera(instant); deathMarks();
    let place = null, route = null, whole = false;
    if (!S || ['title', 'world', 'lottery'].includes(V.name)) whole = true;
    else if (V.name === 'et' || V.name === 'final') { place = S.ended === 'relay' ? 'kashgar' : 'constantinople'; route = S.route; }
    else { place = scene(V.last && (V.name === 'result' || V.name === 'death') ? V.last.scene : S.scene).place; route = S.route; }
    const f = { common: 0, north: 0, south: 0 };
    if (whole) { f.common = 1; f.north = 1; f.south = 1; }
    else if (place === 'constantinople') { f.common = 1; f[route === 'S' ? 'south' : 'north'] = 1; }
    else { const leg = LEG[place]; if (leg === 'common') f.common = mapGeom.frac[place]; else { f.common = 1; f[leg] = mapGeom.frac[place]; } }
    for (const leg of ['common', 'north', 'south']) {
      $('#lit-' + leg).setAttribute('d', litPath(leg, f[leg]));
      $('#road-' + leg).style.opacity = (!whole && route && leg !== 'common' && leg !== (route === 'S' ? 'south' : 'north')) ? .35 : 1;
    }
    for (const [k] of STOPS) {
      const leg = LEG[k] || (route === 'S' ? 'south' : 'north');
      const done = whole || (k === 'constantinople' ? place === 'constantinople' : k === 'khanbaliq' || (f[leg] > 0 && f[leg] >= mapGeom.frac[k] - 1e-6));
      $('#stop-' + k).classList.toggle('done', !!done);
      const lbl = $('#lbl-' + k); lbl.classList.toggle('now', k === place);
      lbl.style.display = (mapMode !== 'overview' || k === place || k === 'khanbaliq' || k === 'constantinople') ? 'block' : 'none';
    }
    const here = $('#here'), dot = $('#heredot');
    if (place && MAP.places[place]) { const p = MAP.places[place]; for (const el of [here, dot]) { el.setAttribute('cx', p.x); el.setAttribute('cy', p.y); el.style.display = 'block'; } }
    else { here.style.display = 'none'; dot.style.display = 'none'; }
  }

  /* ---------- HUD and footer ---------- */
  const HEART = 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';
  function updateHud() {
    if (!S || S.pre || V.name === 'title') { hud.hidden = true; hud.innerHTML = ''; return; }
    hud.hidden = false;
    let hearts = '';
    for (let i = 0; i < E.MAX_HEARTS; i++) hearts += `<svg viewBox="0 0 24 24" aria-hidden="true"><path class="${i < S.hearts ? 'heart-on' : 'heart-off'}" d="${HEART}"/></svg>`;
    hud.innerHTML = `
      <button type="button" class="hud-role" data-act="panel" data-p="role">${esc(role().title)}</button>
      <span class="hud-item"><span class="k wide">Strength</span><span class="hearts" role="img" aria-label="Strength ${S.hearts} of ${E.MAX_HEARTS}">${hearts}</span></span>
      <span class="hud-item"><span class="k"><span class="wide">${moneyWord()}</span><span class="narrow">${moneyWord() === 'Silver' ? 'Silver' : 'Notes'}</span></span><span class="num">${S.silver}</span></span>${S.tr && S.tr.silk + S.tr.purple ? `
      <span class="hud-item hud-silk"><span class="k">Silk</span><span class="num${S.tr.purple ? ' purple' : ''}" title="${S.tr.purple ? 'Purple silk' : 'Bales of silk'}">${S.tr.silk + S.tr.purple}</span></span>` : ''}
      <span class="hud-item hud-pts"><span class="k">Points</span><span class="num" id="hud-pts">${E.points(S)}</span></span>
`;
    popPoints();
  }
  /* points: show every gain and loss as it happens */
  let ptsS = null, ptsParts = null;
  const PTS_WHY = { dec: 'Strong decision', decW: 'Weak decision', st: 'Source judged right', stP: 'Right stamp, weaker reason', stW: 'Source judged wrong', ln: 'Real source matched', lnW: 'Wrong match', sort: 'Fact sorted right', sortW: 'Fact sorted wrong', goods: 'New goods found', eggs: 'Curiosity found', deaths: 'Lost a life', wealth: 'Your silver and goods' };
  function popPoints() {
    const now = E.pointParts(S);
    if (ptsS !== S || !ptsParts) { ptsS = S; ptsParts = now; return; }
    const pops = [];
    for (const k in E.PTS) { const d = now[k] - ptsParts[k]; if (d > 0) pops.push([E.PTS[k] * d, PTS_WHY[k] + (d > 1 && k !== 'wealth' ? ` (${d})` : '')]); }
    if (now.bonus !== ptsParts.bonus) pops.push([now.bonus - ptsParts.bonus, S.lastBonus || 'Bonus']);
    ptsParts = now;
    if (!pops.length) return;
    let box = document.querySelector('.pts-pops'); if (!box) { box = document.createElement('div'); box.className = 'pts-pops'; box.setAttribute('role', 'status'); document.body.appendChild(box); }
    const anchor = document.querySelector('#hud-pts'); if (anchor) { const r = anchor.getBoundingClientRect(); box.style.left = Math.round(r.left + r.width / 2) + 'px'; box.style.top = Math.round(r.bottom + 6) + 'px'; }
    if (pops.length > 2) { const tot = pops.reduce((a, x) => a + x[0], 0); pops.splice(0, pops.length, [tot, pops.map(([n, w]) => (n >= 0 ? '+' : '−') + Math.abs(n) + ' ' + w).join(', ')]); }
    for (const [n, why] of pops) {
      const p = document.createElement('div'); p.className = 'pts-pop ' + (n >= 0 ? 'up' : 'down');
      p.innerHTML = `<b>${n >= 0 ? '+' : '−'}${Math.abs(n)}</b> ${esc(why)}`; box.appendChild(p);
      setTimeout(() => p.remove(), 3200);
      if (anchor) { anchor.classList.remove('bump-up', 'bump-down'); void anchor.offsetWidth; anchor.classList.add(n >= 0 ? 'bump-up' : 'bump-down'); }
    }
    if (anchor) { const r = anchor.getBoundingClientRect(), w = box.offsetWidth, cx = r.left + r.width / 2; box.style.left = Math.round(Math.max(w / 2 + 8, Math.min(innerWidth - w / 2 - 8, cx))) + 'px'; }
  }
  function updateFoot() {
    let where = 'Surviving the Silk Road';
    if (S && ['scene', 'result', 'death'].includes(V.name)) {
      const sc = scene(V.last && V.name !== 'scene' ? V.last.scene : S.scene);
      const list = E.sceneList(S), i = list.indexOf(V.name === 'scene' ? S.scene : V.last.scene);
      where = esc(where + ' · ' + sc.title) + (i >= 0 ? ` · <span class="nw">Decision ${i + 1} of 8</span>` : '');
    } else where = esc(where);
    foot.innerHTML = `<span>${where}</span><nav aria-label="More">
      <button type="button" data-act="panel" data-p="glossary">Glossary</button>
      <button type="button" data-act="panel" data-p="sources">What is real?</button>
      <button type="button" data-act="panel" data-p="fates">Fates ${allFates.length}/${Object.keys(STORY.fates).length}</button>
      <button type="button" data-act="panel" data-p="teacher">Teacher</button></nav>`;
  }

  /* ---------- shared pieces ---------- */
  const whereLine = (placeId, date) => `<p class="where"><span class="l">${esc(STORY.places[placeId].name)}</span><span class="sep">/</span><span class="d">${esc(date)}</span></p>`;
  /* A real source always shows who made it, when, and how they knew. The words are a retelling, and the card says so. */
  function sourceCard(id, says, full) {
    const s = STORY.sources[id];
    return `<article class="src"><p class="label">Real source</p>
      <h2 class="src-title"><cite>${esc(s.title)}</cite></h2>
      ${full ? `<p class="src-meta" data-say>${esc(curly(s.kind))}.</p>` : ''}
      <dl class="src-facts" data-say><div><dt>Who made it</dt><dd>${fmt(full ? s.maker : (s.who || s.maker))}.</dd></div><div><dt>When</dt><dd>${esc(curly(full ? s.when : (s.at || s.when)))}.</dd></div><div><dt>How they knew</dt><dd>${fmt(full ? s.how : (s.brief || s.how))}</dd></div></dl>
      ${says ? `<p class="src-says" data-say><b>In simpler words, it says:</b> ${fmt(says)}</p>` : ''}
      ${full ? `${plBlock(id)}<p class="cite-line"><a href="${esc(s.link)}" target="_blank" rel="noopener">${esc(s.linkLabel)}</a></p>` : ''}
    </article>`;
  }
  const plBlock = id => { const s = STORY.sources[id]; return `<div class="pl"><div><b>Potentials</b>${fmt(s.potentials)}</div><div><b>Limitations</b>${fmt(s.limitations)}</div></div>`; };
  function sourceLine(obj) {
    if (obj.sourceText) return `<p class="cite-line">Source: ${esc(curly(obj.sourceText))}.</p>`;
    const names = [obj.source, obj.source2].filter(Boolean).map(id => { const s = STORY.sources[id]; return `<cite>${esc(s.title)}</cite>, ${esc(curly(s.when.replace(/^About/, 'about').replace(/^Finished/, 'finished').replace(/^Late/, 'late').replace(/^He/, 'he')))}`; });
    return names.length ? `<p class="cite-line">${names.length > 1 ? 'Sources' : 'Source'}: ${names.join('; ')}.</p>` : '';
  }
  const meanwhileBox = k => { const m = STORY.meanwhile[k]; return `<section class="box mean"><h2>${esc(m.where)}</h2><p data-say>${fmt(m.text)}</p></section>`; };
  function chips(o) {
    const c = [];
    if (o.wages) c.push(`<span class="chip plus">+${o.wages} wages</span>`);
    if (o.dSilver < 0) c.push(`<span class="chip minus">${o.dSilver} silver</span>`);
    if (o.dSilver > 0) c.push(`<span class="chip plus">+${o.dSilver} silver</span>`);
    if (o.dHearts < 0) c.push(`<span class="chip minus">${o.dHearts} strength</span>`);
    return c.length ? `<div class="chips">${c.join('')}</div>` : '';
  }
  function roleCard() {
    const r = role();
    return `<section class="rolecard"><canvas class="hero-pic" data-hero="${S.role}" width="18" height="28" role="img" aria-label="Your traveler, drawn in pixels"></canvas><h2>${esc(r.title)}</h2><p class="rank">${esc(r.rankName)}</p>
      <div data-say><p>${fmt(r.story)}</p></div>
      <ul class="facts" data-say><li><b>You have</b><span>${fmt(r.start)}</span></li><li><b>Strength</b><span>${fmt(r.strength)}</span></li><li><b>Weakness</b><span>${fmt(r.weakness)}</span></li></ul></section>`;
  }

  /* ---------- pieces of the new loop: lottery, feedback in CER form, stop cards ---------- */
  const LOT = { hello: `Every traveler needs a pass. Your birthday decides who you are on this road.`, fine: `Your birthday stays on this device. Cohort and number are for your teacher. No names are collected.` };
  const TOTAL_CARDS = () => Object.keys(WORLD.cards).length;
  const seat = () => `${STORY.meta.cohorts[S.cohort] || ''}${S.number ? ' ' + S.number : ''}`.trim();
  function lotteryForm() {
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    let dayOpts = '<option value="0">Day</option>'; for (let d = 1; d <= 31; d++) dayOpts += `<option value="${d}"${draft.day === d ? ' selected' : ''}>${d}</option>`;
    return `<div class="form" id="lot" data-form>
      <div class="fields">
        <div class="field"><label for="f-month">Birth month</label><select id="f-month"><option value="0">Month</option>${months.map((n, i) => `<option value="${i + 1}"${draft.month === i + 1 ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
        <div class="field"><label for="f-day">Birth day</label><select id="f-day">${dayOpts}</select></div>
        <div class="field"><label for="f-cohort">Cohort</label><select id="f-cohort">${STORY.meta.cohorts.map((c, i) => `<option value="${i}"${draft.cohort === i ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
        <div class="field"><label for="f-number">Number</label><input id="f-number" inputmode="numeric" maxlength="2" size="4" autocomplete="off" value="${esc(draft.number)}"></div>
      </div>
      <p class="fine">${esc(LOT.fine)}</p>
      <p class="err" id="lot-err" role="alert" hidden></p>
      <div class="row"><button type="button" class="btn" data-act="lot">Stamp my pass</button></div>
    </div>`;
  }
  function revealHtml(dg) {
    const r = role();
    return `<section class="reveal">${dg ? `<p class="label">Your birth number</p><p class="sum" data-say>${dg.join(' + ')} = ${dg.reduce((a, b) => a + b, 0)}</p>` : ''}
      <canvas class="hero-pic" data-hero="${S.role}" width="18" height="28" role="img" aria-label="Your traveler, drawn in pixels"></canvas>
      <h2 class="over-h" data-say>You were born ${/^[aeiou]/i.test(r.title) ? 'an' : 'a'} ${esc(r.title.toLowerCase())}.</h2>
      <p class="rank" data-say>${esc(r.rankName)}</p>
      <div data-say><p>${fmt(r.story)}</p><p>${fmt(r.start)}</p></div>
      <p class="fair" data-say>${fmt(STORY.intro.fair)}</p>
      <section class="box goalbox"><h2>Your goal</h2><p data-say>Travel <b>west</b> across Asia, from Khanbaliq to <b>Constantinople</b>, and stay alive. In each place, judge every source, then walk into a glowing exit to choose your way on.</p></section></section>`;
  }
  /* Why did I die? Your choice next to the strongest one, and which sources pointed where. */
  function whyBox(o, sc, ch, sound) {
    if (sound) return '';
    const best = sc.choices.find(c => c.kind === 'best'), adv = World.advisers(WORLD, World.mapFor(WORLD, o.scene));
    const names = t => adv.filter(e => !!e.trust === t).map(e => esc(World.advName(e))).join(', ');
    return `<section class="box why"><h2>Why did I die?</h2><div class="why-cols">
      <div class="why-no"><p class="label">You chose</p><p data-say>${fmt(ch.text)}</p>${names(false) ? `<p class="fine" data-say>Sources that did not deserve your trust: ${names(false)}.</p>` : ''}</div>
      <div class="why-yes"><p class="label">The strongest choice</p><p data-say>${fmt(best.text)}</p>${names(true) ? `<p class="fine" data-say>Sources that deserved your trust: ${names(true)}.</p>` : ''}</div></div></section>`;
  }
  /* Bori the dog, at the end of the road */
  function boriBox() {
    if (!S.dog) return `<section class="box"><h2>A friend you missed</h2><p data-say>A hungry dog waited near the start in Khanbaliq. Next time, share your bread with him.</p></section>`;
    const m = S.dog.mood, t = m >= 3 ? 'Bori runs ahead of you, strong and happy. Your careful choices kept him healthy the whole way.' : m === 2 ? 'Bori made it with you. He is tired but well.' : m === 1 ? 'Bori made it, thin and tired. Careless choices on the road were hard on him.' : 'Bori limps in beside you. He stayed with you anyway, but your choices nearly wore him out.';
    return `<section class="box bori"><h2>Bori the dog</h2><p data-say>${t}</p></section>`;
  }
  /* Points and achievements. Achievements give bonus points. The score is not in the travel code. */
  const ACH = [
    { id: 'alive', name: 'One life', how: 'Finish without losing a life.', pts: 50, got: (d) => S.deaths === 0 },
    { id: 'judge', name: 'Sharp judge', how: 'Stamp every source right on the first try.', pts: 40, got: d => d.stamps.seen > 0 && d.stamps.right === d.stamps.seen },
    { id: 'match', name: 'Source detective', how: 'Match every real source on the first try.', pts: 30, got: d => d.links.seen > 0 && d.links.right === d.links.seen },
    { id: 'choose', name: 'Wise traveler', how: 'Make every decision right on the first try.', pts: 60, got: d => d.items.some(i => i.faced) && d.items.filter(i => i.faced).every(i => i.ok) },
    { id: 'et', name: 'Strong argument', how: 'Get all three exit ticket parts on the first try.', pts: 30, got: () => S.et.length === 3 && S.et.every(Boolean) },
    { id: 'eggs', live: true, name: 'Curious mind', how: 'Find all 5 curiosities.', pts: 25, got: () => (S.eggs || []).length >= 5 },
    { id: 'bori', name: 'Best friend', how: 'Bring Bori the dog to the end happy and healthy.', pts: 30, got: () => S.dog && S.dog.mood >= 2 },
    { id: 'silk', name: 'Silk trader', how: 'Buy silk on the road and carry it to Constantinople.', pts: 25, got: () => S.ended === 'arrived' && S.tr.bought > 0 && S.tr.silk + S.tr.purple > 0 },
    { id: 'purple', name: 'Royal purple', how: 'Sell purple silk to the palace in Constantinople.', pts: 40, got: () => S.ended === 'arrived' && S.tr.purple > 0 },
    { id: 'sharp', name: 'Sharp trader', how: 'Pick the load that sells well in every market on your road.', pts: 40, got: () => S.ended === 'arrived' && S.tr.n >= 6 && S.tr.good === S.tr.n },
    { id: 'rank', name: 'Your own road', how: 'Meet every person that only your rank can meet.', pts: 20, got: () => { const mine = rankPeople(S.role, S.route); return mine.length > 0 && mine.every(k => S.flags['g_' + k]); } },
    { id: 'roads', name: 'Both roads', how: 'Finish once by the north road and once by the south road.', pts: 40, got: () => past().roads.N && past().roads.S },
    { id: 'ranks', name: 'Every rank', how: 'Finish the game as all four ranks.', pts: 60, got: () => E.ROLE_ORDER.every(r => past().ranks[r]) }
  ];
  function rankPeople(role, route) {
    const maps = E.COMMON.concat(['fork'], route ? E.BRANCH[route] : []).map(id => World.mapFor(WORLD, id));
    return [...new Set(maps)].flatMap(m => (WORLD.maps[m].rankEnts || []).filter(e => e.rank === role).map(e => m + '.' + e.id));
  }
  function past() { let p = null; try { p = JSON.parse(localStorage.getItem('silk1338-past') || 'null'); } catch (e) { /* storage blocked */ } return p || { roads: {}, ranks: {} }; }
  function remember() { if (S.ended !== 'arrived') return; try { const p = past(); if (S.route) p.roads[S.route] = 1; p.ranks[S.role] = 1; localStorage.setItem('silk1338-past', JSON.stringify(p)); } catch (e) { /* storage blocked */ } }
  function endBonus(code) { const d = E.decode(STORY, WORLD, code); if (!d) return null; remember(); const endGot = ACH.filter(a => !a.live && a.got(d)); return { d, endGot, bonus: endGot.reduce((n, a) => n + a.pts, 0) }; }
  function scoreBox(code) {
    const eb = endBonus(code); if (!eb) return '';
    const road = E.points(S), live = a => a.live && S.got && S.got['a_' + a.id], w = S.wealthEnd || 0;
    const endGot = eb.endGot, bonus = eb.bonus;
    const li = a => { const on = live(a) || endGot.includes(a); return `<li class="ach ${on ? 'on' : 'off'}"><span class="ach-pts">+${a.pts}</span><b>${esc(a.name)}.</b> <span data-say>${on ? (a.live ? 'Earned on the road.' : 'Earned.') : esc(a.how)}</span></li>`; };
    return `<section class="box score"><h2>Your score: ${road + bonus} points</h2>
      <p data-say>You ended the road with ${road} points. ${w ? `Of those, ${w} are for your silver and goods. ` : ''}Achievements at the end added ${bonus} more.</p>
      <ul class="achs">${ACH.filter(a => live(a) || endGot.includes(a)).map(li).join('') || '<li class="ach off">No achievements yet.</li>'}</ul>
      ${ACH.some(a => !(live(a) || endGot.includes(a))) ? `<details class="more"><summary>Achievements still locked (${ACH.filter(a => !(live(a) || endGot.includes(a))).length})</summary><ul class="achs">${ACH.filter(a => !(live(a) || endGot.includes(a))).map(li).join('')}</ul></details>` : ''}
      <p class="fine">Your final travel code carries this score to your teacher.</p></section>`;
  }

  function cerCard(sc, miss, ok) {
    return `<section class="box cer ${ok ? 'ok' : 'no'}"><h2>${ok ? 'Why this choice was sound' : 'What the evidence showed'}</h2>
      ${miss ? `<p class="miss" data-say>${fmt(miss)}</p>` : ''}
      <dl data-say><div><dt>Claim</dt><dd>${fmt(sc.cer.c)}</dd></div><div><dt>Evidence</dt><dd>${fmt(sc.cer.e)}</dd></div><div><dt>Reasoning</dt><dd>${fmt(sc.cer.r)}</dd></div></dl></section>`;
  }
  const mark = g => g === 2 ? '<span class="okmark" role="img" aria-label="Right">✓</span>' : g === 1 ? '<span class="midmark" role="img" aria-label="Partly right">~</span>' : g === 0 ? '<span class="nomark" role="img" aria-label="Wrong">✗</span>' : '<span class="namark">–</span>';
  const stampWords = x => x.t === null || x.t === undefined ? 'No stamp.' : (x.t ? 'Trust. ' : 'Doubt. ') + (x.t ? WORLD.judge.yes : WORLD.judge.no)[x.r];
  /* the stamps a traveler made, opened after the choice: right ones get a line, the others get the reason */
  function reviewHtml(rv, died) {
    if (!rv || !rv.length) return '';
    const J = WORLD.judge;
    return `<section class="box stamps"><h2>Your stamps, opened</h2><ul class="rv">${rv.map(x => {
      const verdict = x.t === null ? 'No stamp.' : x.t ? 'Trust.' : 'Doubt.';
      const said = x.g === 2 ? verdict : x.g === 1 ? `${verdict} That is right. Stronger evidence: ${(x.trust ? J.yes : J.no)[x.best]}` : `You stamped ${verdict} This source deserved ${x.trust ? 'trust' : 'doubt'}.`;
      return `<li class="g${x.g}">${mark(x.g)}<div><b data-say>${esc(x.name)}.</b> <span data-say>${esc(said)}</span>${x.g === 2 ? '' : `<span class="rv-note" data-say>${fmt(x.note)}</span>`}</div></li>`;
    }).join('')}</ul>${died && rv.some(x => x.g === 0) ? `<p class="fine" data-say>Each wrong stamp is cleared. Stamp those sources again before you leave.</p>` : ''}</section>`;
  }
  /* one tap away, so that the feedback page stays short */
  const realBox = real => `<details class="more realmore"><summary>Was this real?</summary><p>${fmt(real.text)}</p>${sourceLine(real)}</details>`;
  /* which places belong to each stop of the road */
  function legMaps(stop) { return stop === 1 ? ['s1', 's2'] : stop === 2 ? ['s3', 's4'] : stop === 3 ? ['s5'] : stop === 4 ? [E.BRANCH[S.route || 'N'][0]] : E.BRANCH[S.route || 'N'].slice(1); }
  function tally() {
    const rec = S.rec || { st: {}, ln: {} }, st = Object.values(rec.st), ln = Object.values(rec.ln);
    return { stRight: st.filter(v => v === 2).length, stSeen: st.length, lnRight: ln.filter(v => v === 1).length, lnSeen: ln.length };
  }
  function stampRows(maps) {
    const rec = S.rec || { st: {}, ln: {} }, rows = [];
    for (const id of maps) for (const e of World.advisers(WORLD, id)) {
      const k = id + '.' + e.id, mine = ((S.st || {})[id] || {})[e.id];
      if (!(k in rec.st)) continue;
      rows.push(`<li>${mark(rec.st[k])}<div><b>${esc(World.advName(e))}, ${esc(STORY.places[STORY.scenes[id].place].name)}.</b> ${mine ? esc(stampWords(mine)) : (rec.st[k] === 2 ? 'Judged well on the first try.' : 'Misjudged on the first try.')}</div></li>`);
    }
    return rows.join('');
  }
  function codeBox(code, label) {
    return `<div class="codebox"><p class="label">${esc(label)}</p><p class="code" id="code">${code}</p>
      <button type="button" class="btn quiet" data-act="copy" data-text="${code}">Copy the code</button><p class="fine" id="copied" role="status"></p></div>`;
  }
  /* one line of facts for a stop card, so that the whole card fits in one screenshot on a Chromebook */
  function statLine(extra) {
    const t = tally();
    return `<p class="stop-stats" data-say><b>${esc(seat() || 'No seat')}</b> · ${esc(role().title)}${extra || ''} · Lives lost <b>${S.deaths}</b> · Sources judged right on the first try <b>${t.stRight} of ${t.stSeen}</b> · Real sources matched on the first try <b>${t.lnRight} of ${t.lnSeen}</b> · Goods found <b>${(S.cards || []).length + (S.cards0 || 0)} of ${TOTAL_CARDS()}</b> · Points <b>${E.points(S)}</b></p>`;
  }
  function stopCard(sc) {
    const n = V.note || {}, code = E.encode(STORY, WORLD, S, sc.stop), rows = stampRows(legMaps(sc.stop));
    return `<section class="stopcard" id="stopcard"><p class="label">Stop ${sc.stop} of 5 complete</p>
        <h1 class="h win">${esc(sc.leg)}</h1>
        ${codeBox(code, 'Travel code')}
        ${statLine()}
        ${rows ? `<h2 class="label">My stamps on this leg. The mark shows my first try.</h2><ul class="rv compact cols">${rows}</ul>` : ''}
        <p class="fine" data-say>Take a screenshot of this card for your teacher. The code also brings you back to this stop on any Chromebook.</p></section>
      <div class="read" data-say>${paras(sc.text)}</div>
      <section class="box rest"><h2>${sc.rest === false ? 'Saved' : 'You rest'}</h2><p data-say>${sc.rest === false ? '' : 'Your strength is full again.'} Your journey is saved on this device.${World.tradeCarry(STORY, S).length ? ' You carry ' + esc(World.tradeCarry(STORY, S).join(', ')) + '.' : ''}</p></section>
      ${sc.meanwhile ? `<details class="more"><summary>${esc(STORY.meanwhile[sc.meanwhile].where)}</summary><p>${fmt(STORY.meanwhile[sc.meanwhile].text)}</p></details>` : ''}
      <div class="row"><button type="button" class="btn" data-act="next">Keep going west</button><button type="button" class="btn quiet" data-act="home">Stop here for today</button></div>`;
  }
  /* Read mode sorting: one row per fact, two buttons, the same points */
  function readSort(id, e) {
    if (!e.sway) return '';
    const rec = S.sortRec || {}, J = WORLD.judge, miss = readMiss;
    const rows = Object.keys(e.asks).map(q => {
      const k = id + '.' + e.id + '.' + q;
      if (k in rec && (rec[k] === 1 || readSorted[k])) return `<li class="sorted ${e.sway[q] > 0 ? 'up' : 'down'}"><b>${e.sway[q] > 0 ? 'More believable' : 'Less believable'}:</b> <span data-say>${esc(J.q[q])}</span>${readTeach === k ? ` <span class="match teach" role="alert" data-say>This fact makes the claim ${e.sway[q] > 0 ? 'more' : 'less'} believable. ${esc((e.sway[q] > 0 ? J.yes : J.no)[q])}</span>` : ''}</li>`;
      return `<li><span data-say>${esc(J.q[q])}</span> <button type="button" class="btn quiet small" data-act="sortPick" data-k="${k}" data-d="-1">Less believable</button> <button type="button" class="btn quiet small" data-act="sortPick" data-k="${k}" data-d="1">More believable</button>
        ${miss === k ? `<span class="err" role="alert" data-say>Not quite. ${esc(WORLD.sortHint[q])}</span>` : ''}</li>`;
    }).join('');
    return `<div class="readsort"><p class="label">Sort the evidence</p><p class="fine" data-say>Does each answer make the claim more believable or less believable?</p><ul>${rows}</ul></div>`;
  }
  let readMiss = null, readMissN = 0, readTeach = null, readNote = ''; const readSorted = {};
  /* Read mode gets the same extras as the walk-around picture: rank-only people, silk trading, Bori, and sounds */
  function readExtras(id, m, strip) {
    let h = '';
    const f = m.faith && WORLD.faithText[m.faith]; if (f) h += `<p class="fine" data-say>♪ ${esc(f)}</p>`;
    for (const e of m.ents.filter(e => e.rank)) {
      const gk = 'g_' + id + '.' + e.id, done = S.flags[gk], art = /^[aeiou]/i.test(role().title) ? 'an' : 'a';
      h += `<section class="box"><h2>Only ${art} ${esc(role().title.toLowerCase())} meets this person</h2><p data-say><b>${esc(e.name)}.</b> ${e.lines.map(t => fmt(strip(t))).join(' ')}</p>
        ${!done ? `<div class="row"><button type="button" class="btn quiet" data-act="rankMeet" data-id="${e.id}">Talk with them</button></div>`
          : e.buys ? (S.flags['sold_' + gk] ? `<p class="fine" data-say>${fmt(strip(e.giftLine))}</p>` : S.tr.silk > 0 ? `<div class="row"><button type="button" class="btn quiet" data-act="rankSell" data-id="${e.id}">Sell one bale for ${money(e.buys)}</button></div>` : '')
          : (e.giftLine ? `<p class="fine" data-say>${fmt(strip(e.giftLine))}</p>` : '')}</section>`;
    }
    const stray = m.ents.find(e => e.stray);
    if (stray && !S.dog) h += `<section class="box"><h2>A stray dog</h2><p data-say>A thin dog sniffs at your bag. It smells your bread.</p><div class="row"><button type="button" class="btn quiet" data-act="adopt">Share my bread</button></div></section>`;
    if (S.dog) h += `<p class="bori-line" data-say>${S.dog.mood >= 3 ? 'Bori trots beside you, happy and strong.' : S.dog.mood === 2 ? 'Bori walks beside you. He is a little tired.' : 'Bori is thin and tired. Careful choices would help him.'}</p>`;
    return h;
  }
  /* Read mode: the same place as one page. People, questions, and answers are text, and stamps are menus. */
  function readPlace(sc) {
    const id = S.scene, m = WORLD.maps[id], J = WORLD.judge, st = World.stamps(S, id), ln = World.links(S, id), advs = World.advisers(WORLD, id), rdy = World.ready(WORLD, S, id);
    const strip = t => t.replace(/^>/, ''), dr = V.draft || {};
    const tried = E.triedAt(S, id);
    let html = `<div class="read" data-say>${paras(World.introFor(m, S.role))}</div>${newsBox()}${tried.n >= 2 ? `<section class="box no helpbox">${whyHelp(id)}</section>` : ''}<p class="prompt" data-say>Step 1. Judge each source.</p>`;
    html += advs.map(e => {
      const mine = st[e.id] || dr[e.id] || {}, qs = Object.keys(e.asks);
      return `<section class="adv"><h2>${esc(World.advName(e))} <span class="tag">Made for this game</span></h2>
        <div data-say>${paras(World.helloFor(e, S.role).map(strip).concat([strip(e.claim)]))}</div>
        <dl class="qa" data-say>${qs.map(q => `<div><dt>${esc(J.q[q])}</dt><dd>${fmt(strip(e.asks[q]))}</dd></div>`).join('')}</dl>
        ${readSort(id, e)}
        <div class="fields"><div class="field"><label for="v-${e.id}">Do you trust this source?</label><select id="v-${e.id}" data-stamp="${e.id}" data-part="t"><option value="">Choose</option><option value="1"${mine.t === 1 ? ' selected' : ''}>I trust this source.</option><option value="0"${mine.t === 0 ? ' selected' : ''}>I doubt this source.</option></select></div>
        <div class="field"><label for="r-${e.id}">${mine.t === undefined ? 'Your best evidence is the answer to:' : `Your best evidence, from the facts that make the claim ${mine.t ? 'more' : 'less'} believable:`}</label><select id="r-${e.id}" data-stamp="${e.id}" data-part="r"><option value="">Choose</option>${qs.filter(q => mine.t === undefined || !e.sway || e.sway[q] === (mine.t ? 1 : -1)).map(q => `<option value="${q}"${mine.r === q ? ' selected' : ''}>${esc(J.q[q])}</option>`).join('')}</select></div></div></section>`;
    }).join('');
    html += `<p class="prompt" data-say>Step 2. Match each real source.</p>` + World.sources(WORLD, id).map(e => {
      const src = sc.sources[e.idx], cur = ln[e.id];
      return sourceCard(src.id, src.says) + `<div class="field"><label for="m-${e.id}">Who here agrees with this source?</label><select id="m-${e.id}" data-match="${e.id}"${cur ? ' disabled' : ''}><option value="">Choose</option>${advs.map(a => `<option value="${a.id}"${cur === a.id ? ' selected' : ''}>${esc(World.advName(a))}</option>`).join('')}<option value="-">Nobody here</option></select></div>
        ${cur ? `<p class="match ok">Matched.</p>` : (V.miss === e.id ? `<p class="match no" role="alert">${esc(WORLD.wrongMatch)} ${esc(e.hint)}</p>` : '')}`;
    }).join('');
    const others = m.ents.filter(e => !e.claim && !e.rank && e.kind !== 'gate' && e.lines && World.linesFor(e, S.role).length);
    if (others.length) html += `<details class="more"><summary>Other people and things here</summary>${others.map(e => `<p data-say><b>${esc(e.name)}.</b> ${(e.rankLine && e.rankLine[S.role] ? [e.rankLine[S.role]] : []).concat(World.linesFor(e, S.role)).map(t => fmt(strip(t))).join(' ')}</p>`).join('')}</details>`;
    html += readExtras(id, m, strip);
    for (const e of m.ents.filter(e => e.recall)) { const k = Object.keys(e.recall).find(k => { const [sc, c] = k.split('.'); return (S.picks || {})[sc] === c; }); if (k) html += `<p data-say><b>${esc(e.name)} remembers.</b> ${fmt(e.recall[k])}</p>`; }
    const looks = m.ents.filter(e => e.see);
    if (looks.length) html += `<details class="more"><summary>Look around</summary>${looks.map(e => `<p data-say><b>${esc(e.name)}.</b> ${e.see.map(t => fmt(strip(t))).join(' ')}</p>`).join('')}</details>`;
    const sights = m.ents.filter(e => e.sight).map(e => WORLD.sights[e.sight]);
    if (sights.length) html += `<details class="more"><summary>A real place here: ${esc(sights.map(g => g.name).join(', '))}</summary>${sights.map(g => `<p data-say>${fmt(g.text)}</p><p class="fine" data-say>${fmt(g.where)} Source: ${esc(g.src)}.</p>`).join('')}</details>`;
    const order = E.shuffled(E.choicesFor(STORY, S, id), E.hashStr(id) ^ S.seed ^ (S.tries * 7919) ^ (S.deaths * 104729));
    html += readTrade();
    html += `<p class="prompt" data-say>Step 3. ${esc(sc.prompt)}</p>${rdy ? '' : `<p class="fine" data-say>${esc(WORLD.talkFirst)}</p>`}
      <div class="choices">${order.map(c => `<button type="button" class="choice${tried.c.includes(c.id) ? ' triedway' : ''}" data-act="choose" data-c="${c.id}"${rdy ? '' : ' disabled'}><span data-say>${fmt(c.text, true)}${tried.c.includes(c.id) ? ' <b class="tried">✗ You tried this, and it cost a life.</b>' : ''}</span></button>`).join('')}</div>`;
    return html;
  }

  /* ---------- trade: the same market as the picture, as text and buttons ---------- */
  const money = n => World.money(n, moneyWord() !== 'Silver');
  const balesW = n => n + (n === 1 ? ' bale' : ' bales');
  const lineOf = x => x[0] === '>' ? fmt(x.slice(1)) : x[0] === '#' ? fmt(x.slice(1)) : '“' + fmt(x) + '”';
  const townName = k => STORY.places[k === 'kashgar' ? 'kashgar' : STORY.scenes[k].place].name;
  function newsBox() {
    if (!S.news || S.news.at !== S.scene) return '';
    const L = World.tradeNews(STORY, S, money); if (!L.length) return '';
    return `<section class="box news"><h2>News on arrival</h2>${L.map(x => `<p data-say>${lineOf(x)}</p>`).join('')}</section>`;
  }
  /* what a traveler carries, the silk prices seen so far, the clue in this market once it is heard, and how past loads sold */
  function tradeSummary(clueHeard) {
    const T = STORY.trade, tr = S.tr, carry = World.tradeCarry(STORY, S), seen = Object.keys(T.silk).filter(k => tr.seen[k]), D = E.dealHere(STORY, S);
    return `<div class="tradenotes"><p data-say>${carry.length ? 'You carry ' + esc(carry.join(', ')) + '.' : 'You carry no trade goods.'}</p>
      <p data-say>${seen.length ? 'Silk prices you have seen, for one bale: ' + seen.map(k => `${esc(townName(k))} <b>${T.silk[k]}</b>`).join(' · ') + '.' : 'You have not seen a silk price yet.'}</p>
      ${D && clueHeard ? `<p data-say><b>${esc(D.clueName)}, in this market:</b> ${D.clue.map(lineOf).join(' ')}</p>` : ''}
      ${tr.log.length ? `<ul class="tradelog">${tr.log.map(([at, pick, won, got]) => { const X = T.deals[at]; return `<li class="${won ? 'won' : 'lost'}" data-say><b>${esc(townName(at))} to ${esc(X.next)}:</b> your ${esc(X[pick].name)} sold for ${got || 'nothing'}. ${fmt(X.why)}</li>`; }).join('')}</ul>` : ''}</div>`;
  }
  function readTrade() {
    const D = E.dealHere(STORY, S); if (!D) return '';
    const T = STORY.trade, tr = S.tr, p = E.silkPrice(STORY, S), max = E.silkMax(STORY, S), P = T.purple, Y = T.dye, who = E.dyeHere(STORY, S);
    const btn = (act, label, extra) => `<button type="button" class="btn quiet" data-act="${act}"${extra || ''}>${label}</button>`;
    let h = `<section class="box market" id="market"><h2>The market here</h2><p class="fine" data-say>Trading is your choice. ${fmt(T.text.first)} ${fmt(T.text.one)}</p>
      ${readNote ? `<p class="match ok" role="status" data-say>${readNote}</p>` : ''}
      <h3>${esc(D.clueName)}</h3><p data-say>${D.clue.map(lineOf).join(' ')}</p>`;
    for (const k of ['a', 'b']) {
      const g = D[k], mine = D.mine === k, lo = g.load[0].toLowerCase() + g.load.slice(1);
      h += `<h3>${esc(g.seller)}</h3><p data-say>“${fmt(g.pitch)}” ${esc(g.load)} costs ${money(D.cost)}. It will be sold for you in ${esc(D.next)}.${mine ? ' <b>You carry this load now.</b>' : ''}</p><div class="row">
        ${!D.mine && S.silver >= D.cost ? btn('tDeal', `Buy ${esc(lo)} for ${money(D.cost)}`, ` data-k="${k}"`) : ''}${mine ? btn('tDrop', `Give it back and take my ${money(D.cost)} back`) : ''}${D.mine && !mine ? btn('tDeal', `Swap my ${esc(D[D.mine].name)} for ${esc(g.name)}`, ` data-k="${k}"`) : ''}</div>`;
    }
    h += `<h3>The silk market</h3><p data-say>${fmt(T.text.board.slice(1))} Here, one bale costs ${money(p)}. You have ${money(S.silver)}. You carry ${balesW(tr.silk)} of silk${tr.purple ? ` and ${balesW(tr.purple)} of purple silk` : ''}.</p><div class="row">
      ${max >= 1 ? btn('tSilk', `Buy 1 bale for ${money(p)}`, ' data-n="1"') : ''}${max >= 2 ? btn('tSilk', `Buy ${max} bales for ${money(max * p)}`, ` data-n="${max}"`) : ''}${tr.silk >= 1 ? btn('tSilk', `Sell 1 bale for ${money(p)}`, ' data-n="-1"') : ''}${tr.silk >= 2 ? btn('tSilk', `Sell all ${tr.silk} bales for ${money(tr.silk * p)}`, ` data-n="-${tr.silk}"`) : ''}${tr.purple >= 1 ? btn('tSilk', `Sell 1 purple bale for ${money(p)}`, ' data-n="-1" data-p="1"') : ''}</div>
      ${max < 1 ? `<p class="fine" data-say>${fmt(E.silkRoom(STORY, S) < 1 ? T.text.full : T.text.poor)}</p>` : ''}${tr.purple ? `<p class="fine" data-say>${fmt(P.market)}</p>` : ''}`;
    if (who === 'seller') h += `<h3>${esc(P.seller)}</h3><p data-say>${P.pitch.map(lineOf).join(' ')} A bundle of purple root costs ${money(Y.cost)}.${tr.dye === 1 ? ' <b>You carry the purple root now.</b>' : ''}</p><div class="row">${!tr.dye && S.silver >= Y.cost ? btn('tDye', `Buy a bundle of purple root for ${money(Y.cost)}`, ' data-k="buy"') : ''}${tr.dye === 1 ? btn('tDye', `Give the root back and take my ${money(Y.cost)} back`, ' data-k="back"') : ''}</div>`;
    if (who === 'buyer') h += `<h3>${esc(P.buyer)}</h3><p data-say>${(tr.dye === 1 ? P.offer : P.buyerIdle).map(lineOf).join(' ')}</p>${tr.dye === 1 ? `<div class="row">${btn('tDye', `Sell the purple root for ${money(Y.offer)}`, ' data-k="sell"')}</div>` : ''}`;
    if (who === 'dyer') { const L = tr.dye === 1 ? (tr.silk ? P.dyerAsk : P.dyerNoSilk) : tr.dye === 3 ? P.dyerDone : P.dyerIdle;
      h += `<h3>${esc(P.dyer)}</h3><p data-say>${L.map(lineOf).join(' ')}</p>${tr.dye === 1 && tr.silk ? `<div class="row">${btn('tDye', `Give the dyer my purple root, and dye my ${balesW(tr.silk)} of silk purple`, ' data-k="use"')}</div>` : ''}`; }
    return h + `<details class="more"><summary>Your trade notes</summary>${tradeSummary(false)}</details></section>`;
  }
  /* the last market: everything a traveler still carries is sold where the road ends, and each piece of silver is a point */
  function saleBox() {
    const T = STORY.trade, w = E.wealth(STORY, S), tr = S.tr, relay = S.ended === 'relay', rows = [];
    const news = S.news && S.news.at === S.scene ? World.tradeNews(STORY, S, money) : [];
    rows.push(`<li><span>Silver in your bag</span><b>${w.silver}</b></li>`);
    if (tr.purple) rows.push(`<li><span>${balesW(tr.purple)} of purple silk at ${w.prices.purple} each</span><b>${w.purple}</b></li>`);
    if (tr.silk) rows.push(`<li><span>${balesW(tr.silk)} of silk at ${w.prices.silk} each</span><b>${w.silk}</b></li>`);
    if (w.dye) rows.push(`<li><span>Your purple root</span><b>${w.dye}</b></li>`);
    if (w.deal) rows.push(`<li><span>Your side load, sold back</span><b>${w.deal}</b></li>`);
    return `<section class="box sale"><h2>${relay ? 'You sell what you carry' : 'The last market'}</h2>
      ${news.map(x => `<p data-say>${lineOf(x)}</p>`).join('')}
      ${relay ? `<p data-say>${fmt(T.text.relayEnd)}</p>` : ''}${!relay && tr.purple ? `<p data-say>${fmt(T.text.palace)}</p>` : ''}${!relay && tr.silk ? `<p data-say>${fmt(T.text.endPlain)}</p>` : ''}${!relay && w.dye ? `<p data-say>${fmt(T.text.endDye)}</p>` : ''}${S.flags.robbed ? `<p data-say>${fmt(T.text.robbed)}</p>` : ''}
      <ul class="salelist">${rows.join('')}<li class="total"><span>You end the road with</span><b>${w.total}</b></li></ul>
      <p class="fine" data-say>Each piece of silver counts as 1 point.</p></section>`;
  }
  /* after two lives lost in one place: the ways already tried, and which sources deserved trust */
  function whyHelp(sceneId) {
    const sc = scene(sceneId), rec = E.triedAt(S, sceneId), ch = sc.choices.find(c => c.id === rec.last) || sc.choices[0], sound = ch.kind === 'best';
    const tried = sc.choices.filter(c => rec.c.includes(c.id) && c.kind !== 'best');
    return `<h2 class="over-h">You have lost ${rec.n} lives in this place</h2>
      <p data-say>${sound ? 'Your choice was sound. You could not pay for it, and the work took the last of your strength. Keep more silver, or sell some silk, before you choose.' : 'Slow down. A way that cost a life is marked with a red X. Check which sources deserved your trust before you choose again.'}</p>
      ${tried.length ? `<ul class="triedlist">${tried.map(c => `<li data-say><span class="nomark" aria-hidden="true">✗</span> ${fmt(c.text)}</li>`).join('')}</ul>` : ''}
      ${whyBox({ scene: sceneId }, sc, ch, sound)}`;
  }

  /* ---------- views ---------- */
  const views = {
    cut() {
      const { from, to, id } = V, P = STORY.places, sc = STORY.scenes[id], sea = to === 'constantinople', list = cutPlaces();
      const i0 = list.indexOf(from), i1 = list.indexOf(to), pos = i => list.length > 1 ? 100 - (Math.max(0, i) / (list.length - 1)) * 100 : 50;
      return `<section class="cut" aria-label="The road from ${esc(P[from].name)} to ${esc(P[to].name)}">
        <div class="cut-route" aria-hidden="true"><span class="cut-end">Constantinople</span><div class="cut-track">${list.map((p, i) => `<span class="cut-dot${i <= i0 ? ' past' : ''}${i === i1 ? ' next' : ''}" style="left:${pos(i)}%"></span>`).join('')}<span class="cut-me" style="left:${pos(i0)}%" data-to="${pos(i1)}"></span></div><span class="cut-end">Khanbaliq</span></div>
        <canvas class="cut-cv" width="200" height="94" role="img" aria-label="${sea ? 'A ship sails west across the sea.' : 'Your caravan walks west across the land.'}"></canvas>
        <div class="cut-cap"><p class="cut-date">${esc(sc.date)}</p><p class="cut-line" data-say>${sea ? 'By ship' : 'On the road'} from <b>${esc(the(P[from].name))}</b> to <b>${esc(the(P[to].name))}</b></p><p class="cut-note" data-say>${esc(ROAD_NOTE[to] || 'The caravan keeps walking west.')}</p></div>
        <div class="row"><button type="button" class="btn quiet" data-act="skipCut">Skip <kbd>Enter</kbd></button></div></section>`;
    },
    title() {
      return `<div class="title">
        <p class="where"><span class="l">Khanbaliq to Constantinople</span><span class="sep">/</span><span class="d">1338 CE</span></p>
        <h1><span class="a">Surviving</span><span class="b">the Silk Road</span></h1>
        <p class="tag" data-say>Cross Asia in 1338 CE. Judge your sources, or die trying.</p>
        <div class="row">${S
          ? `<button type="button" class="btn big" data-act="resume">Continue</button><button type="button" class="btn quiet" data-act="fresh">Start over as someone new</button>`
          : `<button type="button" class="btn big" data-act="play">Play</button>`}</div>
        <canvas class="scene-pic" data-art="scene:caravan" role="img" aria-label="A line of camels crosses the dunes at sunset, drawn in pixels."></canvas>
        <details class="codein"><summary>I have a travel code</summary>
          <div class="form" id="codeform" data-form><div class="field"><label for="f-code">Travel code from your last stop</label><input id="f-code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="36" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"></div>
          <p class="err" id="code-err" role="alert" hidden></p><div class="row"><button type="button" class="btn quiet" data-act="code">Go to my stop</button></div></div></details>
      </div>`;
    },
    scene() {
      const sc = scene(), t = sc.type;
      if (exploring()) return RPG.shell(`${whereLine(sc.place, sc.date)}<h1 class="h">${esc(curly(WORLD.maps[placeOf()].title || sc.title))}</h1>`);
      const modeLine = placeOf() ? `<p class="modeline">You are in Read mode. <button type="button" class="linkbtn" data-act="mode">Switch to Explore mode</button></p>` : '';
      let html = `${whereLine(sc.place, sc.date)}<h1 class="h">${esc(curly(sc.title))}</h1>`;
      if (S.pre) return html + `<div class="read" data-say><p>${esc(LOT.hello)}</p></div>` + lotteryForm() + modeLine;
      if (V.reveal) html += revealHtml(V.reveal);
      if (t === 'decision') return html + readPlace(sc) + modeLine;
      if (t === 'checkpoint') return stopCard(sc);
      html += `<div class="read" data-say>${paras(sc.text || [])}</div>`;
      if (t === 'relay' || t === 'fork') html += newsBox() + readTrade();
      if (t === 'relay') {
        html += `<p class="prompt" data-say>What do you do?</p><div class="choices">
          <button type="button" class="choice" data-act="relay" data-c="go"><span data-say>${fmt(sc.goText, true)}</span></button>
          <button type="button" class="choice" data-act="relay" data-c="stop"><span data-say>${fmt(sc.stopText, true)}</span></button></div>`;
      } else if (t === 'fork') {
        html += `<div class="roads">${sc.roads.map(r => `<section class="roadcard"><h2>${esc(r.name)}</h2><p data-say>${fmt(r.text)}</p><div><button type="button" class="btn" data-act="road" data-c="${r.id}">Take ${esc(r.name.toLowerCase())}</button></div></section>`).join('')}</div>`;
      } else if (t === 'ending') {
        const rt = sc.roleText; let mine = rt[S.role];
        if (S.role === 'merchant' && S.flags.robbed) mine = rt.merchantRobbed;
        if (S.role === 'envoy' && S.flags.paizaLost) mine = rt.envoyLost;
        html = `${whereLine(sc.place, sc.date)}<h1 class="h win">You reached Constantinople.</h1>
          <canvas class="scene-pic" data-art="scene:constantinople" role="img" aria-label="Constantinople seen from the water, drawn in pixels. A great dome stands above the sea walls."></canvas>
          <p class="fine" data-say>${fmt(sc.picture)}</p>
          <div class="read" data-say>${paras(sc.text)}<p>${fmt(mine)}</p></div>
          ${saleBox()}
          <section class="box real"><h2>How rare was this?</h2><div data-say>${paras(sc.rare)}</div>${sourceLine({ source: 'sauma' })}</section>
          <section class="box no"><h2>What came next</h2><p data-say>${fmt(sc.epilogue)}</p>${sourceLine({ source: 'stones' })}</section>
          <details class="more"><summary>${esc(STORY.meanwhile[sc.meanwhile].where)}</summary><p>${fmt(STORY.meanwhile[sc.meanwhile].text)}</p></details>
          <section class="stopcard"><p class="label">Stop 5 of 5 complete</p>${codeBox(E.encode(STORY, WORLD, S), 'Travel code: you reached Constantinople')}<p class="fine">Take a screenshot of this card for your teacher. The exit ticket comes next.</p></section>
          <div class="row"><button type="button" class="btn" data-act="toEt">Go to the exit ticket</button></div>`;
      } else if (t === 'relayEnd') {
        html += saleBox() + `<div class="row"><button type="button" class="btn" data-act="unrelay">Go on with Yusuf after all</button><button type="button" class="btn quiet" data-act="toEt">End my journey here</button></div>`;
      }
      return html + modeLine;
    },
    result() {
      const o = V.last, sc = scene(o.scene), ch = sc.choices.find(c => c.id === o.choice), best = ch.kind === 'best';
      let body = o.free && ch.resultFree ? ch.resultFree : (o.worked && ch.resultWork ? ch.resultWork : ch.result);
      const extra = ch.roleResult && ch.roleResult[S.role];
      body = o.free && extra ? [extra].concat(body) : (extra ? body.concat([extra]) : body);
      return `${whereLine(sc.place, sc.date)}<h1 class="h">${esc(curly(sc.title))}</h1>
        <div class="read" data-say>${paras(body)}</div>${chips(o)}
        ${cerCard(sc, best ? null : sc.miss[ch.id], best)}
        ${reviewHtml(o.review, false)}
        ${realBox(sc.real)}
        <div class="row"><button type="button" class="btn" data-act="next">Continue</button></div>`;
    },
    death() {
      const o = V.last, sc = scene(o.scene), ch = sc.choices.find(c => c.id === o.choice), f = STORY.fates[o.fate];
      const sound = o.fate === 'exhaustion' && ch.kind === 'best';
      const miss = sound ? `Your choice was sound. You had too little silver to pay for it, and the work took strength that you no longer had.${S.tr.silk + S.tr.purple > 0 ? ' Selling a bale of silk in the market first would have paid for it.' : ''}` : sc.miss[ch.id];
      return `${whereLine(sc.place, sc.date)}<h1 class="h death" data-say>${esc(curly(f.line))}</h1>
        <div class="read" data-say>${paras(f.text)}</div>
        ${S.dog ? `<p class="bori-line" data-say>Bori whines and licks your hand. He will wait with you at the start of this place.</p>` : ''}
        ${whyBox(o, sc, ch, sound)}
        ${cerCard(sc, (o.review || []).some(x => x.g === 0) ? null : miss, sound)}
        ${o.review && o.review.length ? `<details class="more"><summary>Your stamps, opened</summary>${reviewHtml(o.review, true)}</details>` : ''}
        ${realBox({ text: f.real, source: f.source, source2: f.source2, sourceText: f.sourceText })}
        <div class="chips"><span class="chip minus">Lives lost: ${S.deaths}</span><span class="chip">Fates found: ${allFates.length} of ${Object.keys(STORY.fates).length}</span></div>
        <div class="row"><button type="button" class="btn warn" data-act="retry">Try this place again</button><button type="button" class="btn quiet" data-act="panel" data-p="fates">See your fates</button></div>`;
    },
    et() {
      const i = V.part || 0, part = STORY.exitTicket.parts[i], picked = V.picked;
      const order = E.shuffled(part.options, E.hashStr('et' + i) ^ S.seed);
      const good = part.options.find(o => o.ok);
      let ctx = '';
      if (i >= 1) ctx += `<section class="box real"><h2>The claim</h2><p>${fmt(STORY.exitTicket.parts[0].options.find(o => o.ok).text)}</p></section>`;
      if (i >= 2) ctx += `<section class="box real"><h2>The evidence</h2><p>${fmt(STORY.exitTicket.parts[1].options.find(o => o.ok).text)}</p></section>`;
      const opts = order.map(o => {
        let cls = 'choice', dis = '';
        if (picked) { dis = ' disabled'; if (o.ok) cls += ' right'; else if (o.id === picked) cls += ' wrong'; }
        return `<button type="button" class="${cls}" data-act="etPick" data-c="${o.id}"${dis}><span data-say>${fmt(o.text, true)}</span></button>`;
      }).join('');
      let fb = '';
      if (picked) {
        const mine = part.options.find(o => o.id === picked);
        fb = mine.ok ? `<section class="box ok"><h2>Correct</h2><p data-say>${fmt(mine.why)}</p></section>`
          : `<section class="box no"><h2>Not this one</h2><p data-say>${fmt(mine.why)}</p></section><section class="box ok"><h2>The strongest choice</h2><p data-say>${fmt(good.why)}</p></section>`;
        fb += `<div class="row"><button type="button" class="btn" data-act="etNext">${i < 2 ? 'Next part' : 'See my results'}</button></div>`;
      }
      return `<p class="where"><span class="d">Exit ticket</span><span class="sep">/</span><span class="l">${esc(part.label)}</span></p>
        <h1 class="h" data-say>${esc(STORY.meta.question)}</h1>${ctx}
        <p class="prompt" data-say>${esc(part.ask)}</p><div class="choices">${opts}</div>${fb}`;
    },
    final() {
      const sum = E.skillSummary(STORY, S), arrived = S.ended === 'arrived';
      delete S.finalPts; const eb0 = endBonus(E.encode(STORY, WORLD, S)); if (eb0) S.finalPts = E.points(S) + eb0.bonus;
      const code = E.encode(STORY, WORLD, S);
      const rows = Object.entries(STORY.skills).map(([k, sk]) => {
        const s = sum[k]; if (!s.seen) return '';
        return `<tr><td>${esc(sk.name)}</td><td><span class="dots" role="img" aria-label="${s.right} of ${s.seen} on the first try">${s.items.map(it => `<span class="dot ${it.ok ? 'on' : 'off'}"></span>`).join('')}</span></td><td class="num">${s.right} of ${s.seen}</td></tr>`;
      }).join('');
      const etRow = STORY.exitTicket.parts.map((p, i) => `<tr><td>${esc(p.label.replace(/^Part \d: /, ''))}</td><td><span class="dots"><span class="dot ${S.et[i] ? 'on' : 'off'}"></span></span></td><td>${S.et[i] ? 'First try' : 'Missed'}</td></tr>`).join('');
      return `<section class="stopcard"><p class="where"><span class="l">${arrived ? 'Constantinople' : 'Kashgar'}</span><span class="sep">/</span><span class="d">Your record</span></p>
        <h1 class="h ${arrived ? 'win' : ''}">${arrived ? 'You crossed Asia.' : 'You stopped at Kashgar.'}</h1>
        <p class="read" data-say>${arrived ? `You needed ${plural(S.deaths + 1, 'life', 'lives')} to make a journey that real people had to make with one.` : `Most real traders did the same. The road west is still there when you want it.`}</p>
        ${codeBox(code, 'Final travel code for your teacher')}
        ${boriBox()}
        ${scoreBox(code)}
        <section class="box"><h2>Your passport</h2>${RPG.stampsHtml(S)}</section>
        ${statLine(` · ${S.route === 'N' ? 'North road' : S.route === 'S' ? 'South road' : 'To Kashgar'}`)}
        <details class="more"><summary>Your decisions and exit ticket</summary>
        <h2 class="label">Decisions, first try</h2>
        <div class="scroll"><table><tbody>${rows}</tbody></table></div>
        <h2 class="label" style="margin-top:1.2rem">Exit ticket</h2>
        <div class="scroll"><table><tbody>${etRow}</tbody></table></div></details>
        </section>
        <section class="box"><h2 style="color:var(--prompt)">On paper</h2><p data-say>${esc(STORY.meta.paperPrompt)}</p>
          <p class="cite-line">Words to use: ${Object.values(STORY.glossary).filter(g => g.star).map(g => esc(g.term)).join(', ')}. Your evidence is in “What is real?” below.</p></section>
        <div class="row"><button type="button" class="btn" data-act="fresh">Be born again</button><button type="button" class="btn quiet" data-act="panel" data-p="sources">What is real?</button><button type="button" class="btn quiet" data-act="panel" data-p="fates">See your fates</button></div>`;
    }
  };

  /* ---------- panels ---------- */
  const panels = {
    glossary() {
      const list = Object.values(STORY.glossary).sort((a, b) => a.term.localeCompare(b.term));
      return ['Glossary', `<p>Green words in the story open here. A star marks the three words to use in your exit ticket.</p>
        <ul class="gloss">${list.map(g => `<li><span class="t">${esc(g.term)}</span>${g.star ? ' <span class="star" title="Use this word in your exit ticket">★</span>' : ''}<br>${esc(curly(g.def))}
        <div class="langs"><span>Español: <b lang="es">${esc(g.es)}</b></span><span>Tiếng Việt: <b lang="vi">${esc(g.vi)}</b></span></div></li>`).join('')}</ul>`];
    },
    sources() {
      return ['What is real?', `<div>${paras(NOTES.realIntro)}</div>
        <h2>The real sources</h2>${Object.keys(STORY.sources).map(id => sourceCard(id, null, true)).join('')}
        <h2>Real facts on the ledger cards</h2><ul>${Object.values(WORLD.cards).map(c => `<li><b>${esc(c.name)}.</b> ${fmt(c.text)}</li>`).join('')}</ul>
        <h2>Real places in the pictures</h2><ul>${Object.values(WORLD.sights).map(g => `<li><b>${esc(g.name)}.</b> ${fmt(g.text)} ${fmt(g.where)}</li>`).join('')}</ul>
        <h2>Invented for this story</h2><ul>${NOTES.invented.map(t => `<li>${fmt(t)}</li>`).join('')}</ul>
        <h2>Honest guesses</h2>${NOTES.guesses.map(g => `<h3>${fmt(g.q)}</h3><p>${fmt(g.a)}</p>`).join('')}
        <p>${fmt(NOTES.nameNote)}</p>
        <h2>Where every fact comes from</h2><div class="scroll"><table class="biblio"><tbody>${NOTES.bibliography.map(b => `<tr><td>${esc(curly(b.use))}</td><td><a href="${esc(b.url)}" target="_blank" rel="noopener">${esc(curly(b.cite))}</a></td></tr>`).join('')}</tbody></table></div>`];
    },
    fates() {
      const keys = Object.keys(STORY.fates);
      return ['Fates', `<p>You have found ${allFates.length} of the ${keys.length} ways this road can end. Each one happened to real travelers.</p>
        <ul class="fates">${keys.map(k => { const f = STORY.fates[k]; return allFates.includes(k)
          ? `<li class="fate found"><h3>${esc(f.title)}</h3><p>${fmt(f.real)}</p>${sourceLine(f)}</li>`
          : `<li class="fate locked"><h3>Not found yet</h3><p>Somewhere on the road, this ending is waiting.</p></li>`; }).join('')}</ul>`];
    },
    role() {
      const odds = E.lotteryOdds(STORY);
      const rows = STORY.lottery.table.map(r => `<tr class="${r.role === S.role ? 'me' : ''}"><td>${esc(r.label)}</td><td>${esc(STORY.roles[r.role].title)}</td><td>${esc(STORY.roles[r.role].rankName.split(':')[0].replace(' rank', ''))}</td><td class="num">${odds.pct[r.role]}</td></tr>`).join('');
      return ['Who you are', roleCard() + `<div class="read">${paras(STORY.intro.lottery)}</div>
        <div class="scroll"><table><thead><tr><th>Birth number</th><th>Life</th><th>Rank</th><th>Of every 100 players</th></tr></thead><tbody>${rows}</tbody></table></div>
        <p class="fair">${fmt(STORY.intro.fair)}</p><p>${fmt(STORY.intro.nuance)}</p><p>${fmt(STORY.intro.realOdds)}</p>
        <h2>The world in 1338 CE</h2><div class="read">${paras(STORY.intro.world)}</div>`];
    },
    teacher() {
      if (!teacherOpen) return ['Teacher view', `<p>This view holds the answer key and the travel-code reader.</p>
        <div class="form" id="pin" data-form><div class="field"><label for="f-pin">Teacher word</label><input id="f-pin" type="password" autocomplete="off"></div>
        <p class="err" id="pin-err" role="alert" hidden>That is not the teacher word.</p><div class="row"><button type="button" class="btn" data-act="pin">Open</button></div></div>`];
      const T = NOTES.teacher, R = REPORT, m = STORY.meta, J = WORLD.judge;
      const all = E.COMMON.concat(E.BRANCH.N, E.BRANCH.S);
      const keyRows = all.map(id => { const sc = STORY.scenes[id]; const best = sc.choices.find(c => c.kind === 'best');
        return `<tr><td>${esc(STORY.places[sc.place].name)}<br><span class="cite-line">${id[0] === 'n' ? 'North' : id[0] === 'p' ? 'South' : 'Both roads'}</span></td><td>${esc(STORY.skills[sc.skill].name)}</td><td>${fmt(best.text)}</td><td><b>C</b> ${fmt(sc.cer.c)} <b>E</b> ${fmt(sc.cer.e)} <b>R</b> ${fmt(sc.cer.r)}</td></tr>`; }).join('');
      const srcRows = all.map(id => World.advisers(WORLD, id).map(e => `<tr><td>${esc(STORY.places[STORY.scenes[id].place].name)}</td><td>${esc(World.advName(e))}</td><td>${e.trust ? 'Trust' : 'Doubt'}</td><td>${e.best.map(q => esc((e.trust ? J.yes : J.no)[q])).join(' ')}</td></tr>`).join('')).join('');
      const et = STORY.exitTicket.parts.map(p => `<li><b>${esc(p.label)}.</b> ${fmt(p.options.find(o => o.ok).text)}</li>`).join('');
      return ['Teacher view', `
        <h2>What this is</h2>${T.what.map(t => `<p>${esc(curly(t))}</p>`).join('')}
        <h2>How it is played</h2>${T.explore.map(t => `<p>${esc(curly(t))}</p>`).join('')}
        <p><b>Question.</b> ${esc(m.question)}<br><b>Objective.</b> ${esc(m.objective)}</p>
        <h2>Read travel codes</h2>
        <p>Paste one student per line. Anything else on the line (a name, a form timestamp) is kept as the label. Nothing leaves this device.</p>
        <textarea id="codes" aria-label="Travel codes, one per line" placeholder="Maria G.  7K2M-0Q41-XA3B-99ZC"></textarea>
        <div class="row" style="margin-top:.6rem"><button type="button" class="btn" data-act="decode">Read the codes</button><button type="button" class="btn quiet" data-act="copyTable">Copy the table for Sheets</button><button type="button" class="btn quiet" data-act="board">Show the cohort board</button></div>
        <p class="fine" id="tcopied" role="status"></p><div id="decoded">${decoded ? decodedHtml() : ''}</div>
        <h2>Run it</h2><ol>${T.run.map(t => `<li>${esc(curly(t))}</li>`).join('')}</ol><p>${esc(curly(T.homework))}</p><p>${esc(curly(T.preview))}</p>
        <h2>Stops and time</h2><div class="scroll"><table><thead><tr><th>Stop</th><th>Places</th><th>Words on a careful first pass</th><th>Minutes at 100 words a minute, plus walking</th></tr></thead><tbody>${R.stops.map(x => `<tr><td>${esc(x.name)}</td><td>${esc(x.places)}</td><td class="num">${x.words}</td><td class="num">${x.minutes}</td></tr>`).join('')}</tbody></table></div>
        <h2>Decision key</h2><div class="scroll"><table><thead><tr><th>Where</th><th>Skill</th><th>Best choice</th><th>Claim, evidence, reasoning</th></tr></thead><tbody>${keyRows}</tbody></table></div>
        <h2>Source key</h2><div class="scroll"><table><thead><tr><th>Where</th><th>Source</th><th>Stamp</th><th>Evidence that counts as sound</th></tr></thead><tbody>${srcRows}</tbody></table></div>
        <h2>Trade key</h2><p>Silk for one bale: ${Object.keys(STORY.trade.silk).map(k => `${esc(townName(k))} ${STORY.trade.silk[k]}`).join(', ')}, and ${STORY.trade.end.plain} at the end of the road (purple silk ${STORY.trade.end.purple}). The purple root costs ${STORY.trade.dye.cost} at Shazhou. A merchant at Kashgar offers ${STORY.trade.dye.offer} for it. A dyer at Urgench or in Persia turns every bale a student carries purple.</p>
        <div class="scroll"><table><thead><tr><th>Market</th><th>Sold in</th><th>Load that sells well</th><th>Load that does not</th><th>Who shows the clue</th><th>The inference</th></tr></thead><tbody>${Object.entries(STORY.trade.deals).map(([k, D]) => { const g = D[D.good], b = D[D.good === 'a' ? 'b' : 'a']; return `<tr><td>${esc(townName(k))}</td><td>${esc(D.next)}</td><td>${esc(g.name)} (costs ${D.cost}, sells for ${D.pay})</td><td>${esc(b.name)} (sells for ${D.scrap || 'nothing'})</td><td>${esc(D.clueName)}</td><td>${esc(D.why)}</td></tr>`; }).join('')}</tbody></table></div>
        <h3>Exit ticket, version 1 (in the game)</h3><ol>${et}</ol>
        <h3>Exit ticket, version 2 (on paper)</h3><p>${esc(m.paperPrompt)} ${esc(m.paperPromptPlus)}</p>
        <h2>Standards</h2><div class="scroll"><table><tbody>${T.standards.map(x => `<tr><td style="white-space:nowrap">${esc(x.code)}</td><td>${esc(x.text)}</td></tr>`).join('')}</tbody></table></div>
        <h2>Machine checks on this build</h2>
        <ul><li>${R.words.toLocaleString()} words of student text at Flesch-Kincaid grade ${R.grade}. Longest box of talk: ${R.longestBox} words.</li>
        <li>Every complete path was played for every rank: ${Object.entries(R.paths).map(([r, p]) => `${STORY.roles[r].title.toLowerCase()} ${p.paths.toLocaleString()} paths`).join(', ')}. A careful reader succeeds for every rank on both roads, and no state is a dead end.</li>
        <li>${R.world.maps} places, ${R.world.people} people, ${R.world.advisers} sources to judge, ${R.world.sources} real-source markers, ${R.world.cards} ledger cards, and ${R.world.sights} cards for real places. Every one can be reached on foot, and the choices that can be made on foot match the story exactly.</li>
        <li>Lottery odds over all 366 birthdays: ${Object.entries(R.odds).map(([r, p]) => `${STORY.roles[r].title.toLowerCase()} ${p}%`).join(', ')}.</li>
        <li>Travel codes: ${R.typoCaught} of ${R.typoTotal} single-character typos rejected; ${R.codeFalsePositive} percent of random codes accepted. Every stop code restores the right stop.</li>
        ${R.trade ? `<li>Trading: every possible plan was tried for every rank. The most silver a traveler can end with is ${Object.entries(R.trade.best).map(([r, n]) => `${STORY.roles[r].title.toLowerCase()} ${n}`).join(', ')}. No trading plan can kill a traveler who makes every strong choice.</li>` : ''}
        <li>Style lint: no em dashes, no sentence fragments at paragraph ends, no rhetorical questions, and the best choice is never the longest option.</li></ul>
        <h2>Known limits and judgment calls</h2><ol>${T.limits.map(t => `<li>${esc(curly(t))}</li>`).join('')}</ol>
        <h2>Reuse</h2><p>${esc(curly(T.reuse))}</p>
        <p class="fine">Sources and the list of invented details are in “What is real?”.</p>`];
    }
  };

  function decodedHtml() {
    const rows = decoded, good = rows.filter(r => r.data), sk = Object.keys(STORY.skills);
    if (!rows.length) return '';
    const cell = x => x === null ? '<span class="namark">–</span>' : x ? '<span class="okmark">✓</span>' : '<span class="nomark">✗</span>';
    const reached = d => d.arrived ? 'Constantinople' : d.relay ? 'Stopped at Kashgar' : 'Stop ' + d.stop + ' of 5';
    const srcName = key => { const [m, id] = key.split('.'); const e = WORLD.maps[m].ents.find(x => x.id === id); return (e && e.claim ? World.advName(e) : 'Real source') + ' (' + STORY.places[STORY.scenes[m].place].name + ')'; };
    const tr = rows.map(r => {
      if (!r.data) return `<tr><td>${esc(r.label)}</td><td colspan="14" class="nomark">No valid code on this line</td></tr>`;
      const d = r.data, dec = d.items.filter(i => i.faced), missed = d.stampList.filter(x => !x.ok).map(x => srcName(x.key));
      return `<tr><td>${esc(r.label)}</td><td>${esc(STORY.meta.cohorts[d.cohort] || '')} ${d.number || ''}</td><td>${esc(STORY.roles[d.role].title)}</td><td>${reached(d)}</td><td>${d.route === 'N' ? 'North' : d.route === 'S' ? 'South' : '–'}</td><td class="num">${d.deaths}${d.deathsCapped ? '+' : ''}</td><td class="num">${dec.filter(i => i.ok).length}/${dec.length}</td><td class="num">${d.stamps.right}/${d.stamps.seen}</td><td class="num">${d.links.right}/${d.links.seen}</td><td class="num">${d.goods}</td><td class="num">${d.points === null ? '–' : d.points}</td><td>${d.silk === null ? '–' : d.silk + (d.purple ? ' + ' + d.purple + ' purple' : '')}</td><td class="num">${d.deals === null ? '–' : d.good + '/' + d.deals}</td><td>${d.et ? d.et.map(cell).join(' ') : 'not done'}</td><td>${missed.length ? esc(missed.join('; ')) : 'none'}</td></tr>`;
    }).join('');
    let summary = '';
    if (good.length) {
      const bars = sk.map(k => { let a = 0, b = 0; good.forEach(r => { a += r.data.skills[k].right; b += r.data.skills[k].seen; }); const p = b ? Math.round(100 * a / b) : 0;
        return `<div class="barrow"><span>${esc(STORY.skills[k].name)}</span><span class="track"><span class="fill" style="width:${p}%;display:block"></span></span><span class="pct">${b ? p + '%' : '–'}</span></div>`; }).join('');
      const miss = {}; good.forEach(r => r.data.stampList.forEach(x => { (miss[x.key] = miss[x.key] || [0, 0])[1]++; if (!x.ok) miss[x.key][0]++; }));
      const hardest = Object.entries(miss).map(([k, [a, b]]) => ({ k, a, b })).filter(x => x.a > 0).sort((x, y) => y.a / y.b - x.a / x.b).slice(0, 4).map(x => `${esc(srcName(x.k))}: ${x.a} of ${x.b} misjudged`).join('; ');
      const tot = good.reduce((a, r) => [a[0] + r.data.stamps.right, a[1] + r.data.stamps.seen, a[2] + r.data.links.right, a[3] + r.data.links.seen], [0, 0, 0, 0]);
      const etDone = good.filter(r => r.data.et);
      const etp = [0, 1, 2].map(i => etDone.length ? Math.round(100 * etDone.filter(r => r.data.et[i]).length / etDone.length) + '%' : '–');
      const avg = (good.reduce((a, r) => a + r.data.deaths, 0) / good.length).toFixed(1);
      summary = `<h3>Class summary (${good.length} valid ${good.length === 1 ? 'code' : 'codes'})</h3><p class="fine">Share of decisions made correctly on the first try, by skill.</p><div class="bars">${bars}</div>
        <p><b>Sources judged right on the first try:</b> ${tot[0]} of ${tot[1]}.<br><b>Real sources matched on the first try:</b> ${tot[2]} of ${tot[3]}.<br><b>Sources most often misjudged:</b> ${hardest || 'none yet'}.<br><b>Exit ticket, first try:</b> claim ${etp[0]}, evidence ${etp[1]}, reasoning ${etp[2]}.<br><b>Average lives lost:</b> ${avg}.</p>`;
    }
    return `${summary}<div class="scroll"><table id="dtable"><thead><tr><th>Label</th><th>Seat</th><th>Rank</th><th>Reached</th><th>Road</th><th>Lives lost</th><th>Decisions</th><th>Sources judged</th><th>Sources matched</th><th>Goods</th><th>Points</th><th>Silk</th><th>Good trades</th><th>C / E / R</th><th>Misjudged on the first try</th></tr></thead><tbody>${tr}</tbody></table></div>`;
  }

  /* ---------- render ---------- */
  function render(keepScroll) {
    World.arrange(WORLD, S);
    stopSpeaking(); closeSheet(); RPG.unmount();
    stage.innerHTML = views[V.name]();
    const ex = exploring();
    document.body.classList.toggle('exploring', ex); if (!ex) stage.classList.remove('rpgwide');
    document.body.classList.toggle('feedback', V.name === 'result' || V.name === 'death');
    document.body.classList.toggle('cutting', V.name === 'cut');
    document.body.classList.toggle('stopview', !!S && ((V.name === 'scene' && scene().type === 'checkpoint') || V.name === 'final'));
    updateHud(); updateFoot(); updateMap();
    Sfx.music(tuneNow(ex));
    document.documentElement.className = 'size-' + prefs.size;
    if (!keepScroll) { window.scrollTo(0, 0); stage.focus({ preventScroll: true }); }
    paintHeroes(stage);
    if (V.name === 'cut') runCut();
    if (ex) RPG.mount(host); else readView();
  }
  /* which tune fits this page: each place has its own, the title and the stops share the road tune, and reading pages stay quiet */
  function tuneNow(ex) {
    if (V.name === 'title') return 'road';
    if (V.name === 'result') return Sfx.state().want;
    if (V.name === 'final') return 'end';
    if (V.name !== 'scene' || !S) return null;
    const t = scene().type;
    if (t === 'checkpoint') return 'road';
    if (t === 'ending') return 'end';
    return ex ? Sfx.PLACE[World.mapFor(WORLD, S.scene)] || null : null;
  }
  function paintHeroes(root) {
    root.querySelectorAll('canvas[data-hero]').forEach(cv => { try { const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, cv.width, cv.height); x.drawImage(Art.person(WORLD.heroes[cv.dataset.hero], 'down', 0, false), 0, 0); } catch (e) { cv.hidden = true; } });
    /* pictures for ledger cards and sights: each art pixel becomes a whole number of screen pixels */
    root.querySelectorAll('canvas[data-art]').forEach(cv => { try {
      const [kind, name] = cv.dataset.art.split(':');
      const img = kind === 'icon' ? Art.icon(name) : kind === 'sprite' ? Art.sprite(name, false, 0) : kind === 'scene' ? Art.scene(name) : Art.building({ type: name, w: name === 'minaret' ? 1 : 3 }).c;
      const k = cv.classList.contains('sm') ? 2 : cv.classList.contains('big') ? (kind === 'sprite' ? 6 : 3) : 4;
      cv.width = img.width; cv.height = img.height; if (kind !== 'scene') { cv.style.width = img.width * k + 'px'; cv.style.height = img.height * k + 'px'; }
      const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(img, 0, 0);
    } catch (e) { cv.hidden = true; } });
  }
  function show(name, extra) { V = Object.assign({ name }, extra || {}); save(); render(); }
  function showPanel(name) {
    openPanel = name; stopSpeaking(); closeSheet();
    const [title, body] = panels[name]();
    panel.innerHTML = `<div class="panel-in"><div class="panel-head"><h1>${esc(title)}</h1><button type="button" class="btn quiet" data-act="closePanel">Back to the road</button></div>${body}</div>`;
    panel.hidden = false; panel.scrollTop = 0; document.body.style.overflow = 'hidden'; paintHeroes(panel);
    const b = $('[data-act="closePanel"]', panel); if (b) b.focus();
    if (location.hash !== '#' + name && name !== 'role') { try { location.hash = name; } catch (e) { /* hash is optional */ } }
  }
  function closePanel() {
    if (!openPanel) return; openPanel = null; panel.hidden = true; panel.innerHTML = ''; document.body.style.overflow = '';
    try { if (location.hash && location.hash !== '#road') location.hash = 'road'; } catch (e) { /* optional */ }
    updateFoot();
  }
  function openSheet(key) {
    const g = STORY.glossary[key]; if (!g) return;
    sheet.innerHTML = `<div class="sheet-in"><h2>${esc(g.term)}${g.star ? ' <span class="star">★</span>' : ''}</h2><p>${esc(curly(g.def))}</p>
      <div class="langs"><span>Español: <b lang="es">${esc(g.es)}</b></span><span>Tiếng Việt: <b lang="vi">${esc(g.vi)}</b></span></div></div>
      <button type="button" class="x" data-act="closeSheet" aria-label="Close the definition">Close</button>`;
    sheet.hidden = false;
  }
  function closeSheet() { sheet.hidden = true; sheet.innerHTML = ''; }

  /* ---------- read aloud ---------- */
  const canSpeak = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
  function listenLabel() { const b = $('#listen'); if (!b) return; b.setAttribute('aria-pressed', (speaking || autoRead) ? 'true' : 'false'); b.textContent = autoRead ? 'Listening' : speaking ? 'Stop' : 'Listen'; }
  function stopSpeaking() { if (canSpeak) { try { speechSynthesis.cancel(); } catch (e) { /* ignore */ } } speaking = false; listenLabel(); }
  function sayNow(root, sel) {
    const parts = []; if (!root) return;
    root.querySelectorAll(sel).forEach(el => { const t = (el.innerText || '').trim(); if (t) parts.push(/[.!?:”"]$/.test(t) ? t : t + '.'); });
    if (!parts.length) return;
    try {
      const u = new SpeechSynthesisUtterance(parts.join(' ').replace(/\bCE\b/g, 'C E'));
      u.lang = 'en-US'; u.rate = 0.92;
      const who = root.querySelector('[data-voice]');           // a person who talks gets a pitch and a pace of their own
      if (who) { const v = Sfx.voiceFor(who.dataset.voice, WORLD.cast[who.dataset.voice]); u.pitch = v.pitch; u.rate = v.rate; }
      u.onend = u.onerror = () => { speaking = false; listenLabel(); };
      speechSynthesis.cancel(); speechSynthesis.speak(u); speaking = true; listenLabel();
    } catch (e) { speaking = false; }
  }
  /* Listen is a switch. While it is on, every new screen and every new line of talk is read aloud. */
  function readView() {
    if (!canSpeak || !autoRead || openPanel) return;
    const over = $('#rpg-over'), dlg = $('#rpg-dlg');
    if (over && !over.hidden) sayNow(over, '[data-say]');
    else if (dlg) sayNow(dlg.querySelector('.dlg') ? dlg : $('#rpg-goal'), '[data-say]');
    else sayNow(stage, '[data-say]');
  }
  function speak() {
    if (!canSpeak) return;
    if (openPanel) { if (speaking) stopSpeaking(); else sayNow(panel, 'h1, h2, h3, p, li'); return; }
    autoRead = !autoRead; Sfx.speech(autoRead);
    if (autoRead) readView(); else stopSpeaking();
    listenLabel();
  }

  /* ---------- actions ---------- */
  function soundLabel() { const b = $('#snd'); if (!b) return; const lv = Sfx.getLevel(); b.setAttribute('aria-pressed', lv ? 'true' : 'false'); b.textContent = lv === 2 ? 'Sound + music' : lv === 1 ? 'Sound on' : 'Sound off'; b.setAttribute('aria-label', (lv === 2 ? 'Sounds and music are on.' : lv === 1 ? 'Sounds are on. Music is off.' : 'Sound is off.') + ' Press to change.'); }
  /* moving to a new place plays the road between them first (walk-around view only) */
  function goScene(id) {
    const from = S && STORY.scenes[S.scene] ? STORY.scenes[S.scene].place : null, to = STORY.scenes[id].place;
    if (from && to && from !== to && !S.pre && prefs.mode !== 'read' && STORY.places[from] && STORY.places[to]) return show('cut', { from, to, id });
    enterScene(id);
  }
  function enterScene(id) {
    readNote = ''; readTeach = null; readMiss = null;
    const note = E.enter(STORY, S, id), t = STORY.scenes[id].type;
    if (t === 'checkpoint') Sfx.play('stop'); else if (t === 'ending') Sfx.play('win');
    show('scene', { note });
  }
  /* ---------- cutscene: the road between two places ---------- */
  const ROAD_NOTE = {
    ganzhou: 'The caravan walks west through the Gansu Corridor, a strip of land between mountains and desert.',
    shazhou: 'Past the last towns of the corridor, the land turns to gravel and sand.',
    lop: 'Ahead lies the Desert of Lop. Caravans crossed it at night to escape the heat.',
    kashgar: 'The road skirts the edge of the Taklamakan Desert, from one oasis to the next.',
    issykkul: 'The north road climbs into the Tian Shan mountains toward a great lake.',
    urgench: 'Weeks of steppe and desert lead to Urgench, near the Amu Darya river.',
    tana: 'The caravan crosses the open grasslands of the Golden Horde toward the Sea of Azov.',
    pamir: 'The south road climbs into the Pamir Mountains, called the Roof of the World.',
    balkh: 'Down from the mountains, the road reaches the old city of Balkh.',
    persia: 'The road turns west across the highlands of Persia.',
    trebizond: 'The road runs north toward Trebizond on the Black Sea.',
    constantinople: 'Ships carry travelers and goods across the Black Sea to Constantinople.'
  };
  const the = n => /^(Desert|Roof)\b|Mountains$/.test(n) ? 'the ' + n : n;
  function cutPlaces() {
    const pl = id => STORY.scenes[id].place;
    return [...new Set(E.COMMON.map(pl).concat(S.route ? E.BRANCH[S.route].map(pl) : [], ['constantinople']))];
  }
  function walkMapFor(id) { let k = id; for (let n = 0; k && n < 4; n++) { const m = WORLD.maps[World.mapFor(WORLD, k)]; if (m) return m; k = STORY.scenes[k].next; } return null; }
  let cutRun = 0;
  function endCut() { if (V.name !== 'cut') return; const id = V.id; cutRun++; Sfx.ambient(null); enterScene(id); }
  function runCut() {
    const run = ++cutRun, cv = $('.cut-cv', stage); if (!cv) return;
    const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
    const to = V.to, m = walkMapFor(V.id), look = m ? m.look : { base: 'grass' }, sea = to === 'constantinople';
    const night = !!look.night, snow = look.weather === 'snow' || look.base === 'snow', base = look.base || 'grass', peaks = ['issykkul', 'pamir', 'balkh'].includes(to) || snow;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, t0 = performance.now(), DUR = 7600;
    const me = $('.cut-me', stage); if (me) requestAnimationFrame(() => requestAnimationFrame(() => { me.style.left = me.dataset.to + '%'; }));
    const PAL = {
      sand: { far: '#c9a070', mid: '#d9ad66', mid2: '#c48a43', ground: '#e2b872', dot: '#b98a4c' },
      grass: { far: '#7d9a8a', mid: '#7f9b4f', mid2: '#6a8640', ground: '#93a85e', dot: '#6c7f3c' },
      snow: { far: '#9fb0c6', mid: '#e4ebf2', mid2: '#c9d4df', ground: '#eef3f8', dot: '#b9c6d3' },
      stone: { far: '#8f8a96', mid: '#a28c6e', mid2: '#8a7458', ground: '#b49a74', dot: '#8f7656' },
      dirt: { far: '#9a8c80', mid: '#b2915f', mid2: '#99784a', ground: '#c09a68', dot: '#97764b' },
      plaza: { far: '#9a9488', mid: '#a9a184', mid2: '#938b6e', ground: '#bdb294', dot: '#928871' }
    }, pal = PAL[snow ? 'snow' : base] || PAL.grass;
    const W = 200, H = 94, GY = 70, hero = WORLD.heroes[S.role], seed = n => { let h = Engine.hashStr(to + n); return () => (h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0) / 4294967296; };
    const rnd = seed('stars'), stars = Array.from({ length: 30 }, () => [rnd() * W, rnd() * 44]);
    const ridge = (r, n, lo, hi) => { const a = Array.from({ length: n }, () => lo + r() * (hi - lo)); a[n - 1] = a[0]; return a; };   // ends match so the scrolling loops without a seam
    const far = ridge(seed('far'), 8, peaks ? 10 : 38, peaks ? 42 : 52), mid = ridge(seed('mid'), 6, 52, 64);
    const shipB = sea && Art.building({ type: 'ship', w: 5, h: 3, flag: S.route === 'S' ? 'genoa' : 'venice', sail: S.route === 'S' ? 'gold' : undefined }), ship = shipB && (shipB.c || shipB);
    function hills(pts, off, top, color, sharp) {
      const w = W / (pts.length - 1);
      for (const b0 of [off % W - W, off % W]) {
        c.fillStyle = color; c.beginPath(); c.moveTo(b0, H);
        pts.forEach((y, i) => { const x = b0 + i * w; if (sharp || !i) c.lineTo(x, y); else c.quadraticCurveTo(b0 + (i - .5) * w, Math.min(y, pts[i - 1]) - 3, x, y); });
        c.lineTo(b0 + W + 1, pts[pts.length - 1]); c.lineTo(b0 + W + 1, H); c.closePath(); c.fill();
        if (sharp && peaks) { c.fillStyle = 'rgba(255,255,255,.88)'; pts.forEach((y, i) => { if (y < top + 12) { const x = b0 + i * w; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 5, y + 6); c.lineTo(x + 5, y + 6); c.fill(); } }); }
      }
    }
    function draw(t) {
      const k = calm ? 0 : t / 1000, g = c.createLinearGradient(0, 0, 0, GY);
      if (night) { g.addColorStop(0, '#05081a'); g.addColorStop(1, '#1d2a4a'); } else if (snow) { g.addColorStop(0, '#8fa9c8'); g.addColorStop(1, '#dfe8f1'); } else if (base === 'sand') { g.addColorStop(0, '#5f9fd6'); g.addColorStop(1, '#f2d39b'); } else { g.addColorStop(0, '#5d97d0'); g.addColorStop(1, '#cfe3ef'); }
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      if (night) { c.fillStyle = '#fff'; for (const [x, y] of stars) c.fillRect(x | 0, y | 0, 1, 1); c.fillStyle = '#fff6d8'; c.beginPath(); c.arc(40, 16, 5, 0, 7); c.fill(); }
      else { c.fillStyle = base === 'sand' ? '#fff2b8' : '#fffbe6'; c.beginPath(); c.arc(162, 17, 6, 0, 7); c.fill(); }
      if (!sea) { hills(far, k * 3, peaks ? 10 : 38, night ? '#2b3550' : pal.far, true); hills(mid, k * 9, 52, night ? '#3a3f55' : pal.mid, false); }
      if (sea) {
        c.fillStyle = night ? '#1b2a44' : '#9fb3c4'; c.fillRect(0, 56, W, 3);
        c.fillStyle = night ? '#132544' : '#2f6f9e'; c.fillRect(0, 59, W, H - 59);
        c.fillStyle = 'rgba(255,255,255,.55)'; for (let i = 0; i < 20; i++) { const x = ((i * 31 + k * 20) % (W + 10)) - 6, y = 63 + (i * 11) % 30; c.fillRect(x | 0, y, 4, 1); }
        const bob = calm ? 0 : Math.round(Math.sin(t / 420) * 1.5);
        if (ship) c.drawImage(ship, 60, 80 - ship.height + bob);
        c.fillStyle = '#ffffff'; if (!calm) for (const [a, b2] of [[150, 22], [164, 28]]) { const wing = (t / 300 | 0) % 2; c.fillRect(a - 2, b2 - wing, 2, 1); c.fillRect(a, b2, 1, 1); c.fillRect(a + 1, b2 - wing, 2, 1); }
      } else {
        c.fillStyle = night ? '#3c3a46' : pal.ground; c.fillRect(0, GY, W, H - GY);
        c.fillStyle = night ? '#2e2c38' : pal.dot; for (let i = 0; i < 14; i++) { const x = ((i * 29 + k * 30) % (W + 12)) - 6; c.fillRect(x | 0, GY + 4 + (i * 7) % 18, 2 + (i % 3), 1); }
        const fr = calm ? 0 : ((t / 260 | 0) % 2) + 1, bob = calm ? 0 : (t / 260 | 0) % 2;
        const camel = Art.sprite('camel', false, Math.max(0, fr - 1)), heroIm = Art.person(hero, 'left', fr, false), dog = S.dog ? Art.sprite('dog', false, (t / 200 | 0) % 2) : null;
        c.strokeStyle = 'rgba(60,40,20,.75)'; c.lineWidth = 1; c.beginPath(); c.moveTo(58, GY - 11); c.lineTo(68, GY - 14); c.stroke();
        c.drawImage(heroIm, 46, GY - heroIm.height + 3);
        if (dog) c.drawImage(dog, 28, GY - dog.height + 2 - bob);
        [64, 96, 128].forEach((x, i) => c.drawImage(camel, x, GY - camel.height + 2 + ((i + bob) % 2)));
      }
      if (snow && !calm) { c.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 30; i++) { const x = ((i * 53 + k * 14) % (W + 6)), y = ((i * 29 + k * 22) % H); c.fillRect(x | 0, y | 0, 1, 1); } }
      if (night) { c.fillStyle = 'rgba(10,15,40,.22)'; c.fillRect(0, 0, W, H); }
    }
    Sfx.ambient(sea ? 'water' : snow ? 'cold' : 'wind'); let stepAt = 300, groaned = false;
    function frame(now) {
      if (run !== cutRun || V.name !== 'cut') return;
      const t = now - t0; draw(t);
      if (!sea && t > stepAt) { stepAt = t + 520; Sfx.step(snow ? 'snow' : base === 'sand' ? 'sand' : 'dirt'); }
      if (!sea && !groaned && t > 1800) { groaned = true; Sfx.play('camel'); }
      if (t > DUR) return endCut();
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  document.addEventListener('keydown', ev => { if (V && V.name === 'cut' && ['Enter', ' ', 'Escape'].includes(ev.key) && !(ev.target && ev.target.closest && ev.target.closest('button'))) { ev.preventDefault(); endCut(); } });
  function commit(choiceId) {
    const mapId = placeOf(), review = mapId && WORLD.maps[S.scene] ? World.seal(WORLD, S, mapId) : [];
    const o = E.choose(STORY, S, S.scene, choiceId);
    World.clearHeld(WORLD, S);
    if (o.died) { noteFate(o.fate); Sfx.play('death'); if (review.length) World.reopen(WORLD, S, mapId); }
    const last = { scene: o.scene, choice: o.choice.id, fate: o.fate, paid: o.paid, worked: o.worked, free: o.free, dSilver: o.dSilver, dHearts: o.dHearts, next: o.next, review };
    show(o.died ? 'death' : 'result', { last });
  }
  function afterTrade() { save(); render(true); const m = $('#market'); if (m && m.scrollIntoView) m.scrollIntoView({ block: 'nearest' }); }
  function takeRoad(id) { if (S.scene === 'relay') E.enter(STORY, S, 'fork'); const r = STORY.scenes.fork.roads.find(x => x.id === id); S.route = r.id; goScene(r.next); }
  /* what the walk-around view may ask of the game */
  const host = {
    state: () => S, fmt, sourceCard, moneyWord, commit, road: takeRoad, whyHelp, tradeSummary,
    blocked: () => !!openPanel || !sheet.hidden,
    wide(on) { stage.classList.toggle('rpgwide', !!on); },
    changed() { save(); updateHud(); },
    relayStop() { goScene('relayEnd'); },
    quiet() { if (speaking) stopSpeaking(); },
    spoke() { readView(); },
    painted(root) { paintHeroes(root); },
    sound() { actions.sound(); },
    lottery() { RPG.over('lottery', `<h2 class="over-h">The pass clerk</h2><p data-say>${esc(LOT.hello)}</p>${lotteryForm()}`, true); }
  };
  const actions = {
    /* These three were HTML forms. A viewer that shows the page in a sandboxed frame blocks form submission
       before any script hears of it, so they are plain buttons now. Enter in a text box presses the button. */
    lot() {
      draft.month = +$('#f-month').value; draft.day = +$('#f-day').value; draft.cohort = +$('#f-cohort').value; draft.number = $('#f-number').value.replace(/\D/g, '');
      const err = $('#lot-err');
      if (!draft.month || !draft.day) { err.textContent = 'Choose the month and the day of your birthday.'; err.hidden = false; return; }
      if (!E.validDate(draft.month, draft.day)) { err.textContent = 'That month does not have that many days. Check your birthday.'; err.hidden = false; return; }
      const dg = E.birthDigits(draft.month, draft.day);
      S = E.newState(STORY, E.roleForNumber(STORY, E.birthNumber(draft.month, draft.day)), draft.cohort, Math.min(63, +draft.number || 0));
      S.flags['v_' + STORY.scenes[STORY.start].place] = 1;      // the first place counts as visited, for the passport
      E.enter(STORY, S, STORY.start); Sfx.play('stamp');
      if (RPG.active()) { save(); updateHud(); RPG.closeOver(); RPG.over('reveal', revealHtml(dg), false, () => RPG.refresh(), 'Begin'); RPG.refresh(); }
      else show('scene', { note: null, reveal: dg });
    },
    code() {
      const got = E.resume(STORY, WORLD, $('#f-code').value || ''), err = $('#code-err');
      if (!got) { err.textContent = 'That code does not match a stop. Check each letter and number.'; err.hidden = false; return; }
      S = got; Sfx.unlock(); show('scene', { note: null });
    },
    pin() {
      if (($('#f-pin').value || '').trim().toUpperCase() === NOTES.pin) { teacherOpen = true; store.set(KEY_T, 1); showPanel('teacher'); }
      else $('#pin-err').hidden = false;
    },
    play() {
      S = E.newState(STORY, 'laborer', 0, 0); S.pre = true; E.enter(STORY, S, STORY.start);
      Sfx.unlock(); show('scene', { note: null });
    },
    resume() { const to = V.resumeTo; if (to && views[to.name] && to.name !== 'title') { V = to; save(); render(); } else show('scene'); },
    fresh(el) {
      if (S && !S.ended && el && !el.dataset.sure) { el.dataset.sure = '1'; el.textContent = 'Press again to erase this journey'; return; }
      draft.month = 0; draft.day = 0; actions.play();
    },
    choose(el) { commit(el.dataset.c); },
    mode() { prefs.mode = prefs.mode === 'read' ? 'explore' : 'read'; store.set(KEY_PREFS, prefs); render(); },
    sound() { const lv = Sfx.getLevel() === 2 ? 0 : Sfx.getLevel() + 1; prefs.sound = lv; Sfx.level(lv); store.set(KEY_PREFS, prefs); soundLabel(); if (lv) { Sfx.unlock(); Sfx.play('ask'); } },   // off, sounds only, sounds and music
    next() {
      if (V.name === 'result') return goScene(V.last.next);
      goScene(scene().next);
    },
    retry() { const note = E.restore(STORY, S); show('scene', { note }); },
    skipCut() { endCut(); },
    relay(el) { goScene(el.dataset.c === 'stop' ? 'relayEnd' : scene().next); },
    unrelay() { S.ended = null; delete S.finalPts; goScene('fork'); },
    road(el) { takeRoad(el.dataset.c); },
    toEt() { show('et', { part: 0, picked: null }); },
    rankMeet(el) {
      const id = S.scene, e = WORLD.maps[id].ents.find(x => x.id === el.dataset.id), gk = 'g_' + id + '.' + e.id; if (!e || S.flags[gk]) return;
      S.flags[gk] = true; E.award(S, 'rank_' + gk, 5, 'Met someone only your rank meets'); readNote = ''; if (e.gift) { if (e.gift.silver) S.silver = Math.max(0, S.silver + e.gift.silver); if (e.gift.hearts) S.hearts = Math.min(E.MAX_HEARTS, S.hearts + e.gift.hearts); }
      save(); render(true);
    },
    rankSell(el) {
      const id = S.scene, e = WORLD.maps[id].ents.find(x => x.id === el.dataset.id), gk = 'g_' + id + '.' + (e || {}).id; if (!e || !e.buys || S.flags['sold_' + gk] || S.tr.silk < 1) return;
      S.tr.silk--; S.silver += e.buys; S.flags['sold_' + gk] = true; save(); render(true);
    },
    /* Read mode trades: the same engine calls as the picture */
    tSilk(el) {
      const n = +el.dataset.n, purple = !!el.dataset.p;
      const k = n > 0 ? E.buySilk(STORY, S, n) : E.sellSilk(STORY, S, -n, purple);
      readNote = k ? `You ${n > 0 ? 'bought' : 'sold'} ${balesW(k)}${purple ? ' of purple silk' : ''}.` : ''; Sfx.play('pick'); afterTrade();
    },
    tDeal(el) {
      const D = E.dealHere(STORY, S), had = D && D.mine; if (!D || !E.takeDeal(STORY, S, el.dataset.k)) return;
      readNote = had ? `You hand back the ${esc(D[had].name)} and load the ${esc(D[el.dataset.k].name)}.` : 'You tie the load onto a camel.'; Sfx.play('pick'); afterTrade();
    },
    tDrop() { if (E.dropDeal(STORY, S)) { readNote = 'You hand the load back.'; Sfx.play('pick'); afterTrade(); } },
    tDye(el) {
      const k = el.dataset.k, P = STORY.trade.purple; let ok = false;
      if (k === 'buy') { ok = E.buyDye(STORY, S); readNote = fmt(P.got.slice(1)); }
      else if (k === 'back') { ok = E.returnDye(STORY, S); readNote = 'You hand the purple root back.'; }
      else if (k === 'sell') { ok = E.sellDye(STORY, S); readNote = fmt(P.sold.slice(1)); }
      else if (k === 'use') { ok = E.useDye(STORY, S) > 0; readNote = fmt(P.dyed.slice(1)) + ' ' + esc(P.after); }
      if (ok) { Sfx.play(k === 'use' ? 'right' : 'pick'); afterTrade(); } else readNote = '';
    },
    sortPick(el) {
      const k = el.dataset.k, [id, adv, q] = k.split('.'), e = WORLD.maps[id].ents.find(x => x.id === adv), ok = e.sway[q] === +el.dataset.d;
      S.sortRec = S.sortRec || {}; if (!(k in S.sortRec)) S.sortRec[k] = ok ? 1 : 0;
      readTeach = null;
      if (ok) { readSorted[k] = 1; readMiss = null; readMissN = 0; }
      else { readMissN = readMiss === k ? readMissN + 1 : 1; readMiss = k; if (readMissN >= 2) { readSorted[k] = 1; readTeach = k; readMiss = null; readMissN = 0; } }
      save(); updateHud(); render(true);
    },
    adopt() { if (!S.dog) { S.dog = { name: 'Bori', mood: 2 }; E.award(S, 'bori', 10, 'Bori joins you'); save(); render(true); } },
    etPick(el) {
      if (V.picked) return;
      const i = V.part || 0, opt = STORY.exitTicket.parts[i].options.find(o => o.id === el.dataset.c);
      if (S.et[i] === null) S.et[i] = !!opt.ok;
      V.picked = opt.id; save(); render(true); Sfx.play(opt.ok ? 'right' : 'wrong');
      const fb = stage.querySelector('.box.ok, .box.no'); if (fb && fb.scrollIntoView) fb.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    },
    etNext() { const i = (V.part || 0) + 1; if (i < 3) show('et', { part: i, picked: null }); else show('final'); },
    word(el) { openSheet(el.dataset.k); },
    closeSheet() { closeSheet(); },
    panel(el) { showPanel(el.dataset.p); },
    closePanel() { closePanel(); },
    home() { closePanel(); if (V.name !== 'title') { V = S && !S.pre ? { name: 'title', resumeTo: V } : { name: 'title' }; if (S && S.pre) S = null; render(); } },
    listen() { speak(); },
    size() { prefs.size = (prefs.size + 1) % 3; store.set(KEY_PREFS, prefs); document.documentElement.className = 'size-' + prefs.size; RPG.refit(); },
    copy(el) {
      const done = ok => { const n = $('#copied'); if (n) n.textContent = ok ? 'Copied.' : 'Copy did not work on this device. Write the code down instead.'; };
      try { navigator.clipboard.writeText(el.dataset.text).then(() => done(true), () => done(false)); } catch (e) { done(false); }
    },
    decode() {
      const lines = ($('#codes').value || '').split(/\r?\n/).map(l => E.parseLine(STORY, WORLD, l)).filter(Boolean);
      decoded = lines; $('#decoded').innerHTML = decodedHtml();
    },
    board() {
      const note = $('#tcopied'), good = (decoded || []).filter(r => r.data);
      if (!good.length) { note.textContent = 'Read some codes first.'; return; }
      // one entry per seat: keep the code that got furthest
      const seat = {}; for (const r of good) { const d = r.data, k = d.cohort + '.' + (d.number || r.label); if (!seat[k] || d.stop > seat[k].stop) seat[k] = d; }
      const groups = {}; for (const d of Object.values(seat)) { const g = groups[d.cohort] = groups[d.cohort] || { n: 0, right: 0, seen: 0, arrived: 0 };
        g.n++; g.right += d.stamps.right + d.links.right + d.items.filter(i => i.ok).length; g.seen += d.stamps.seen + d.links.seen + d.items.filter(i => i.faced).length; if (d.arrived) g.arrived++; }
      const rows = Object.entries(groups).map(([c, g]) => ({ name: STORY.meta.cohorts[c] || 'Other', n: g.n, arrived: g.arrived, pct: g.seen ? Math.round(100 * g.right / g.seen) : null })).sort((a, b) => (b.pct === null ? -1 : b.pct) - (a.pct === null ? -1 : a.pct) || b.n - a.n);
      const col = ['#39ff14', '#00e5ff', '#ff4df0', '#ffe600'];
      const top = Object.values(seat).filter(d => d.points !== null).sort((a, b) => b.points - a.points).slice(0, 8);
      const el = document.createElement('div'); el.className = 'boardview'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Cohort board');
      el.innerHTML = `<div class="board-in"><p class="label">Surviving the Silk Road</p><h2>Source judges: class standings</h2>
        <p class="fine">The bar is the share of sources stamped, real sources matched, and decisions made right on the first try. It counts each student once and shows no names.</p>
        <ol class="board-rows">${rows.map((r, i) => `<li><span class="b-name">${i === 0 && r.pct !== null && rows.length > 1 && r.pct > (rows[1].pct === null ? -1 : rows[1].pct) ? '<span aria-hidden="true">★ </span>' : ''}${esc(r.name)}</span><span class="b-track"><span class="b-fill" style="width:${r.pct === null ? 0 : Math.max(4, r.pct)}%;background:${col[i % 4]}"></span></span><span class="b-pct">${r.pct === null ? 'not yet' : r.pct + '%'}</span><span class="b-n">${r.n} ${r.n === 1 ? 'student' : 'students'}, ${r.arrived} reached Constantinople</span></li>`).join('')}</ol>
        ${top.length ? `<h2 class="board-h2">Top travelers by points</h2><ol class="board-top">${top.map(d => `<li><span class="b-seat">${esc(STORY.meta.cohorts[d.cohort] || 'Other')}${d.number ? ' ' + d.number : ''}</span><span class="b-role">${esc(STORY.roles[d.role].title)}</span><b>${d.points}</b></li>`).join('')}</ol><p class="fine">Points include silver and goods at the end of the road. Ranks do not start with the same money.</p>` : ''}
        <button type="button" class="btn" data-act="closeBoard">Close</button></div>`;
      document.body.appendChild(el); el.querySelector('button').focus();
      el.addEventListener('keydown', ev => { if (ev.key === 'Escape') actions.closeBoard(); });
    },
    closeBoard() { const b = document.querySelector('.boardview'); if (b) b.remove(); const t = document.querySelector('[data-act="board"]'); if (t) t.focus(); },
    copyTable() {
      const t = $('#dtable'), note = $('#tcopied'); if (!t) { note.textContent = 'Read some codes first.'; return; }
      const tsv = Array.from(t.rows).map(r => Array.from(r.cells).map(c => c.innerText.replace(/\s+/g, ' ').trim()).join('\t')).join('\n');
      try { navigator.clipboard.writeText(tsv).then(() => { note.textContent = 'Table copied. Paste it into a spreadsheet.'; }, () => { note.textContent = 'Copy did not work on this device.'; }); } catch (e) { note.textContent = 'Copy did not work on this device.'; }
    }
  };

  /* Read mode: stamps and matches are menus on the page */
  document.addEventListener('change', ev => {
    const el = ev.target; if (!S || !el || !el.dataset) return;
    const id = S.scene;
    if (el.dataset.stamp) {
      const who = el.dataset.stamp, tv = $('#v-' + who).value, ent = WORLD.maps[id].ents.find(e => e.id === who), st = World.stamps(S, id);
      let rv = $('#r-' + who).value; if (tv !== '' && rv && ent.sway && ent.sway[rv] !== (+tv ? 1 : -1)) rv = '';
      if (!V.draft) V.draft = {};
      V.draft[who] = { t: tv === '' ? undefined : +tv, r: rv || undefined };
      if (tv !== '' && rv) { for (const q of Object.keys(WORLD.maps[id].ents.find(e => e.id === who).asks)) World.asked(S, id, who)[q] = 1; st[who] = { t: +tv, r: rv }; Sfx.play('stamp'); } else delete st[who];
      save(); render(true);
    } else if (el.dataset.match && el.value) {
      const e = WORLD.maps[id].ents.find(x => x.id === el.dataset.match), ok = World.match(WORLD, S, id, e, el.value);
      V.miss = ok ? null : e.id; Sfx.play(ok ? 'right' : 'wrong'); save(); render(true);
    }
  });

  document.addEventListener('click', ev => {
    const el = ev.target.closest('[data-act]');
    if (!el) { if (!sheet.hidden && !ev.target.closest('#sheet')) closeSheet(); return; }
    if (el.disabled) return;
    const act = actions[el.dataset.act]; if (act) { ev.preventDefault(); act(el); }
  });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape') { if (!sheet.hidden) closeSheet(); else if (openPanel) closePanel(); }
    else if (ev.key === 'Enter' && ev.target && ev.target.tagName === 'INPUT') {     // Enter in a text box presses that box's button
      const box = ev.target.closest('[data-form]'), b = box && box.querySelector('button[data-act]');
      if (b) { ev.preventDefault(); b.click(); }
    }
  });
  window.addEventListener('hashchange', () => {
    const h = location.hash.replace('#', '');
    if (panels[h] && h !== 'role') { if (openPanel !== h) showPanel(h); } else if (openPanel) closePanel();
  });

  /* ---------- boot ---------- */
  function start(hot) {
    const saved = (hot && hot.S) ? hot : store.get(KEY);
    if (saved && saved.S && saved.S.v === 2 && !saved.S.pre && STORY.scenes[saved.S.scene] && STORY.roles[saved.S.role]) {
      S = E.upgrade(STORY, saved.S); const v = saved.V || {};
      V = { name: views[v.name] ? v.name : 'scene', last: v.last, part: v.part, picked: v.picked };
      if ((V.name === 'result' || V.name === 'death') && !V.last) V = { name: 'scene' };
      if (!(hot && hot.S)) V = { name: 'title', resumeTo: V };   // a returning player lands on the title with "Continue"
    }
    if (!canSpeak) { const b = $('#listen'); if (b) b.hidden = true; }
    const h = location.hash.replace('#', '');
    if (h === 'read' || h === 'explore') { prefs.mode = h; store.set(KEY_PREFS, prefs); }   // a teacher's link can start the class in one mode
    Sfx.level(h === 'quiet' || prefs.sound === false || prefs.sound === 0 ? 0 : prefs.sound === 1 ? 1 : 2); soundLabel();
    const wake = () => Sfx.unlock(); document.addEventListener('pointerdown', wake, { passive: true }); document.addEventListener('keydown', wake);                             // a link that ends in #quiet starts with sound off
    buildMap(); render();
    if (panels[h] && h !== 'role') showPanel(h);
    const first = $('[data-act="play"], [data-act="resume"]'); if (first && !openPanel) try { first.focus({ preventScroll: true }); } catch (e) { /* fine */ }
  }
  try { if (window.claude && window.claude.hot && window.claude.hot.snapshot) window.claude.hot.snapshot(() => { const v = V.resumeTo || V; return S ? { S, V: { name: v.name, last: v.last || null, part: v.part || 0, picked: v.picked || null } } : {}; }); } catch (e) { /* viewer only */ }
  if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(start); else start((window.claude && window.claude.hot && window.claude.hot.data) || {});
})();

