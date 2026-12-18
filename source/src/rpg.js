/* The walk-around view. It draws one place from WORLD with Art, lets the player walk, talk, and carry
   things, and hands every real decision to the host (ui.js), which hands it to the engine. */
const RPG = (function () {
  'use strict';
  const T = 16, STEP_MS = 135;
  const TEST = /[?&]test=1/.test(location.search);
  const PRE_LOOK = { hat: 'hair', hatC: '#2b1d14', cloth: '#8d8fa3', skin: 'b' };   // the traveler before the birth lottery
  const KEYDIR = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' };
  const VEC = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const BACK = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const $ = sel => document.querySelector(sel);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const still = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  let H = null;     // the host: state, text helpers, and the doors back into the game rules
  let W = null;     // the live place
  let el = null;    // page pieces
  let raf = 0, lastT = 0, touchSeen = false;

  /* ---------- page shell (ui.js puts this in the stage) ---------- */
  function shell(head) {
    return `<div class="rpg" id="rpg">
      <div class="rpg-head">${head}</div>
      <div class="rpg-screen" id="rpg-screen" tabindex="0" role="application" aria-label="The place you are in. Walk with the arrow keys and talk with the space bar. Number keys pick an answer. Read mode gives the same game as a page of text.">
        <canvas id="rpg-canvas" width="320" height="192"></canvas>
        <div class="keys-hint" id="rpg-keys" aria-hidden="true" hidden></div>
      </div>
      <div class="rpg-side" id="rpg-side">
        <div class="rpg-goal" id="rpg-goal"></div>
        <div class="rpg-dlg" id="rpg-dlg" aria-live="polite"></div>
        <nav class="rpg-menu" aria-label="Tools for this place">
          <button type="button" class="tool" data-rpg="journal">Journal <kbd>J</kbd></button>
          <button type="button" class="tool" data-rpg="bag">Bag <span class="badge" id="rpg-goods"></span> <kbd>B</kbd></button>
          <button type="button" class="tool" data-act="mode">Read mode</button>
        </nav>
      </div>
      <div class="rpg-over" id="rpg-over" role="dialog" aria-label="Notes" hidden></div>
    </div>`;
  }

  /* ---------- start and stop ---------- */
  function mount(host) {
    unmount();
    H = host;
    const S = H.state(), mapId = World.mapFor(WORLD, S.scene), m = WORLD.maps[mapId];
    el = { root: $('#rpg'), screen: $('#rpg-screen'), canvas: $('#rpg-canvas'), side: $('#rpg-side'), goal: $('#rpg-goal'), dlg: $('#rpg-dlg'), over: $('#rpg-over') };
    const ents = m.ents.map(e => Object.assign({ dir: e.face || 'down' }, e, World.size(WORLD, e), m.look.snow && e.kind === 'bld' ? { snow: true } : null));
    W = {
      mapId, m, sceneId: S.scene, grid: World.grid(WORLD, mapId), gates: World.gateTiles(WORLD, mapId), ents, byId: {},
      p: { x: m.start.x, y: m.start.y, tx: m.start.x, ty: m.start.y, fx: m.start.x, fy: m.start.y, dir: m.start.dir || 'down', moving: false, prog: 0, step: 0 },
      free: { x: m.start.x, y: m.start.y }, path: [], goal: null, keys: [], pad: null, dlg: null, over: null, t: 0, tap: null, pet: null,
      local: m.ents.reduce((a, e) => a.concat((e.offers || []).filter(o => o.item).map(o => o.item)), []),
      view: { cols: WORLD.cols, rows: WORLD.rows, z: 2 }, base: [Art.paintMap(WORLD, mapId, 0), Art.paintMap(WORLD, mapId, 1)],
      touch: touchSeen || !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches), statics: [], looks: {}, prints: [], fxs: [], month: MONTHS.indexOf(String(STORY.scenes[S.scene].date || '').split(' ')[0])
    };
    for (const e of ents) W.byId[e.id] = e;
    // things that stand up, sorted back to front once (only the player moves)
    for (let ty = 0; ty < WORLD.rows; ty++) for (let tx = 0; tx < WORLD.cols; tx++) if (m.rows[ty][tx] === 'T') W.statics.push({ key: (ty + 1) * T, tree: true, x: tx, y: ty });
    for (const e of ents) if (e.kind !== 'gate') W.statics.push({ key: (e.y + e.h) * T, e });
    W.statics.sort((a, b) => a.key - b.key);
    document.addEventListener('keydown', onKey); document.addEventListener('keyup', onKeyUp);
    window.addEventListener('resize', layout); window.addEventListener('blur', onBlur);
    el.root.addEventListener('click', onClick); el.canvas.addEventListener('click', onTap);
    el.root.addEventListener('pointerdown', onPad); el.root.addEventListener('pointerup', offPad); el.root.addEventListener('pointercancel', offPad);
    showGoal(); showIdle(); layout(); petCheck();
    const placeId = STORY.scenes[S.scene].place, firstVisit = !S.pre && !S.flags['v_' + placeId];
    if (!S.pre) S.flags['v_' + placeId] = 1;
    if (firstVisit) arrival(placeId, STORY.scenes[S.scene].date);
    { const cap = el.screen.querySelector('.soundcap'); if (cap) cap.hidden = true; }
    W.dog = S.dog && !S.pre ? { x: m.start.x, y: m.start.y, tx: m.start.x, ty: m.start.y, fx: m.start.x, fy: m.start.y, flip: false } : null;
    Sfx.ambient(m.look.weather === 'snow' ? 'cold' : m.rows.some(r => r.indexOf('~') >= 0) ? 'water' : (m.look.base === 'sand' || m.look.night) ? 'wind' : null);
    const h = World.heard(S, mapId);
    showKeys();
    if (!S.pre) { const first = !h._in; if (first) { h._in = 1; H.changed(); } say(first ? World.introFor(m, S.role).map(t => '>' + t) : [], null, arriveNews); }
    lastT = performance.now(); raf = requestAnimationFrame(frame);
    try { el.screen.focus({ preventScroll: true }); } catch (e) { /* focus is a convenience */ }
  }
  function unmount() {
    if (!W) return;
    cancelAnimationFrame(raf);
    document.removeEventListener('keydown', onKey); document.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('resize', layout); window.removeEventListener('blur', onBlur);
    if (H) H.wide(false);
    Sfx.ambient(null);
    W = null; el = null;
  }

  /* ---------- size: whole pixels only, as many tiles as fit ---------- */
  function layout(ev) {
    if (!W) return;
    // phone browsers change height a little when their toolbars slide away; do not resize the picture for that
    if (ev && W.touch && W.sized && W.sized.w === window.innerWidth && Math.abs(W.sized.h - window.innerHeight) < 110) return;
    W.sized = { w: window.innerWidth, h: window.innerHeight };
    const wide = window.innerWidth >= 900 && window.innerHeight >= 430;
    el.root.classList.toggle('wide', wide); el.root.classList.toggle('touch', W.touch); H.wide(wide);
    const bar = $('.bar'), barH = bar ? bar.getBoundingClientRect().height : 0;
    const rootW = el.root.getBoundingClientRect().width;
    let availW, availH;
    if (wide) { el.side.style.minHeight = ''; availW = rootW - Math.min(320, rootW * .32) - 28; availH = window.innerHeight - barH - 40; }
    else {
      // the talk box takes the place of the goal and the tools while someone is speaking, so keep that much room
      if (!W.dlg || !W.sideH) { el.side.classList.remove('talking'); el.side.style.minHeight = ''; W.sideH = Math.ceil(el.side.getBoundingClientRect().height); el.side.classList.toggle('talking', !!W.dlg); }
      el.side.style.minHeight = W.sideH + 'px';
      availW = rootW - 4; availH = window.innerHeight - barH - $('.rpg-head').getBoundingClientRect().height - W.sideH - 34;
    }
    let z = 2;
    if (Math.floor(availW / (T * 4)) >= 18 && Math.floor(availH / (T * 4)) >= 11) z = 4;
    else if (Math.floor(availW / (T * 3)) >= 13 && Math.floor(availH / (T * 3)) >= 8) z = 3;
    const cols = clamp(Math.floor(availW / (T * z)), 8, WORLD.cols), rows = clamp(Math.floor(availH / (T * z)), 5, WORLD.rows);
    W.view = { cols, rows, z };
    el.canvas.width = cols * T; el.canvas.height = rows * T;
    el.canvas.style.width = (cols * T * z) + 'px'; el.canvas.style.height = (rows * T * z) + 'px';
    W.ctx = el.canvas.getContext('2d'); W.ctx.imageSmoothingEnabled = false; W.dark = null;
    draw();
  }
  function camera(v) {
    const vw = v.cols * T, vh = v.rows * T;
    return { x: clamp(Math.round(W.p.fx * T + 8 - vw / 2), 0, WORLD.cols * T - vw), y: clamp(Math.round(W.p.fy * T + 8 - vh / 2), 0, WORLD.rows * T - vh) };
  }

  /* ---------- the loop ---------- */
  function frame(now) {
    if (!W) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(60, now - lastT); lastT = now; W.t += dt; faithTick(); chatterTick(); murmurTick(); nudgeTick(dt); dogTick(dt);
    update(dt);
    // full speed while something moves; about 15 pictures a second while the place is still
    const lively = W.p.moving || W.path.length || W.keys.length || W.pad || (W.bump && W.t - W.bump.t < 200) || (W.pop && W.t - W.pop.t < 600) || (W.tap && W.t - W.tap.t < 460) || !!W.dogGo;
    if (lively || now - (W.drawn || 0) >= 66) { W.drawn = now; draw(); }
  }
  const busy = () => !!(W.dlg || W.over || H.blocked());
  function update(dt) {
    const p = W.p;
    if (p.moving) {
      p.prog += dt / STEP_MS;
      if (p.prog < 1) {
        p.fx = p.x + (p.tx - p.x) * p.prog; p.fy = p.y + (p.ty - p.y) * p.prog;
        if (W.pet) { W.pet.fx = W.pet.x + (W.pet.tx - W.pet.x) * p.prog; W.pet.fy = W.pet.y + (W.pet.ty - W.pet.y) * p.prog; }
        if (W.dog && !W.dogGo) { W.dog.fx = W.dog.x + (W.dog.tx - W.dog.x) * p.prog; W.dog.fy = W.dog.y + (W.dog.ty - W.dog.y) * p.prog; }
        return;
      }
      const from = W.gates[p.x + ',' + p.y];
      W.carry = Math.min(.5, p.prog - 1);            // time left over goes into the next step, so walking stays even
      p.x = p.tx; p.y = p.ty; p.fx = p.x; p.fy = p.y; p.moving = false; p.prog = 0; p.step++;
      if (W.pet) { W.pet.x = W.pet.tx; W.pet.y = W.pet.ty; W.pet.fx = W.pet.x; W.pet.fy = W.pet.y; }
      if (W.dog && !W.dogGo) { W.dog.x = W.dog.tx; W.dog.y = W.dog.ty; W.dog.fx = W.dog.x; W.dog.fy = W.dog.y; }
      const gid = W.gates[p.x + ',' + p.y];
      if (!gid) W.free = { x: p.x, y: p.y };
      showAct();
      if (gid && !from) { openGate(W.byId[gid]); return; }
    }
    if (busy()) { W.carry = 0; return; }
    if (W.path.length) {
      const [nx, ny] = W.path[0];
      if (W.grid[ny][nx]) { W.path = []; W.goal = null; } else { W.path.shift(); step(nx, ny); }
    } else if (W.goal) {
      const g = W.goal; W.goal = null; p.dir = g.face; showAct(); interact(g.ent);
    } else {
      // a key tapped during a step is remembered, so quick turns are not lost
      let d = W.pad || W.keys[W.keys.length - 1];
      if (!d && W.tapDir && W.t - W.tapDir.t < 260) d = W.tapDir.d;
      const fresh = W.fresh; W.tapDir = null; W.fresh = false;
      if (d) {
        const nx = p.x + VEC[d][0], ny = p.y + VEC[d][1]; if (p.dir !== d) { p.dir = d; showAct(); }
        if (nx >= 0 && ny >= 0 && nx < WORLD.cols && ny < WORLD.rows && !W.grid[ny][nx]) step(nx, ny);
        else if (fresh && (() => { const be = entAt(nx, ny); if (be && be.kind === 'animal' && be.sprite === 'camel' && !H.state().flags.spat) { spit(be); return true; } return false; })()) { /* the camel answers */ }
        else if (fresh) { W.bump = { d, t: W.t }; Sfx.play('bump'); W.bumps = (W.bumps || 0) + 1; if (W.bumps === 8) curiosity('wall', null); }
      }
    }
  }
  function step(nx, ny) {
    const p = W.p;
    p.dir = nx < p.x ? 'left' : nx > p.x ? 'right' : ny < p.y ? 'up' : 'down';
    if (W.dog && !W.dogGo) { const L = W.pet || p; W.dog.tx = L.x; W.dog.ty = L.y; if (L.x !== W.dog.x) W.dog.flip = L.x > W.dog.x; }
    if (W.pet) { W.pet.tx = p.x; W.pet.ty = p.y; if (p.x !== W.pet.x) W.pet.flip = p.x > W.pet.x; }
    p.tx = nx; p.ty = ny; p.moving = true; p.prog = W.carry || 0; W.carry = 0; W.bumps = 0; const gr = groundOf(nx, ny); Sfx.step(gr);
    animalNear(nx, ny); dogSniff(); lookAtMe();
    if (gr === 'sand' || gr === 'snow') { W.prints.push({ x: p.x, y: p.y, dir: p.dir, t: W.t, k: W.prints.length % 2, gr }); if (W.prints.length > 40) W.prints.shift(); }
  }
  /* A traveler who walks around for 45 seconds without getting anywhere gets a nudge: an arrow over the next
     person or source, and Bori trots ahead to it. Reading and talking do not count as wandering. */
  const NUDGE_MS = 45000;
  function nudgeTick(dt) {
    const S = H.state(); if (S.pre) return;
    const key = Object.keys(World.stamps(S, W.mapId)).length + '.' + Object.keys(World.links(S, W.mapId)).length + '.' + JSON.stringify((S.ask || {})[W.mapId] || {}).length + '.' + World.held(S).length;
    if (key !== W.progKey) { W.progKey = key; W.idleMs = 0; W.nudge = null; W.dogGo = null; return; }
    if (W.dlg || W.over || H.blocked()) return;
    W.idleMs = (W.idleMs || 0) + dt;
    if (W.nudge || W.idleMs < (W.nudgeMs || NUDGE_MS)) return;
    const e = nextGoal();
    W.nudge = { e: e || null, t: W.t };
    if (!e) { const b = $('#rpg-go'); if (b) b.classList.add('pulse'); return caption('You are ready to choose. Press "Show my ways out" to see every way to go on.', '➜'); }
    if (W.dog) { const a = World.approach(WORLD, W.mapId, W.grid, { x: W.dog.x, y: W.dog.y }, e); if (a && a.path.length) { W.dogGo = { path: a.path, i: 0, prog: 0 }; Sfx.play('bark'); W.dogFx = { k: '!', t: W.t }; } }
    caption(W.dogGo ? 'Bori runs ahead. He wants to show you something. Follow him, or press "Next step".' : 'Not sure what to do? Follow the arrow, or press "Next step".', '➜');
  }
  /* Bori walks on his own while he leads the way, and waits there until you come close */
  function dogTick(dt) {
    const g = W.dogGo, q = W.dog; if (!g || !q) return;
    if (g.i >= g.path.length) { if (Math.max(Math.abs(W.p.x - q.x), Math.abs(W.p.y - q.y)) <= 2) W.dogGo = null; return; }
    const [nx, ny] = g.path[g.i]; g.prog += dt / 170;
    if (nx !== q.x) q.flip = nx > q.x;
    if (g.prog >= 1) { q.x = q.tx = q.fx = nx; q.y = q.ty = q.fy = ny; g.prog = 0; g.i++; if (g.i >= g.path.length) { Sfx.play('bark'); W.dogFx = { k: '!', t: W.t }; } }
    else { q.fx = q.x + (nx - q.x) * g.prog; q.fy = q.y + (ny - q.y) * g.prog; }
  }
  /* what the feet land on, for the sound of a step */
  function groundOf(x, y) { const ch = W.m.rows[y][x], L = W.m.look; return ch === '=' ? 'wood' : (ch === ',' || ch === '+') ? (L.path === 'stone' ? 'stone' : 'dirt') : L.base === 'plaza' ? 'stone' : L.base; }
  /* does the player lead an animal here? */
  function petCheck() {
    const S = H.state(), item = W.local.find(i => WORLD.follows[i] && World.has(S, i)), p = W.p;
    if (!item) { W.pet = null; return; }
    if (!W.pet || W.pet.item !== item) W.pet = { item, sprite: WORLD.follows[item], x: p.x, y: p.y, tx: p.x, ty: p.y, fx: p.x, fy: p.y, flip: false };
  }
  const BORI = [
    ['>Bori limps beside you. He needs you to choose well.', '>Bori lies down and will not get up until you scratch his ears.'],
    ['>Bori is thin and tired. Careful choices would help him.', '>Bori licks your hand. His nose is dry.'],
    ['>Bori leans against your leg. He is a little tired.', '>Bori sniffs your bag. He is hoping for bread.', '>Bori watches the road ahead with his ears up.'],
    ['>Bori wags his whole body. He is happy, and so are you.', '>Bori drops a stick at your feet and waits.', '>Bori rolls in the dust, then shakes it all over you.']
  ];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const DOG = { id: '_dog', kind: 'dogf', name: 'Bori', x: 0, y: 0, w: 1, h: 1 };
  function entAt(x, y) { const e = World.entAt(WORLD, W.mapId, x, y); return e ? W.byId[e.id] : null; }
  function facing() {
    const p = W.p, e = entAt(p.x + VEC[p.dir][0], p.y + VEC[p.dir][1]);
    if (e && e.kind !== 'gate' && World.talks(e)) return e;
    if (W.dog && W.dog.x === p.x + VEC[p.dir][0] && W.dog.y === p.y + VEC[p.dir][1]) return DOG;
    const gid = W.gates[p.x + ',' + p.y];
    return gid ? W.byId[gid] : null;
  }
  const lower = name => /^(A|An|The|Your) /.test(name) ? name[0].toLowerCase() + name.slice(1) : name;
  function actLabel(e) {
    if (!e) return 'Talk';
    if (e.kind === 'gate') return 'Go this way';
    if (e.kind === 'source') return 'Read the real source';
    return (e.kind === 'npc' ? 'Talk to ' : 'Look at ') + lower(e.name);
  }

  /* ---------- drawing ---------- */
  const TINT = { warm: 'rgba(255,196,120,.07)', gold: 'rgba(255,214,120,.09)', cold: 'rgba(110,150,255,.09)' };
  function shadow(c, cx, by, w) { c.fillStyle = 'rgba(0,0,0,.24)'; c.fillRect(cx - (w >> 1) + 1, by - 3, w - 2, 1); c.fillRect(cx - (w >> 1), by - 2, w, 2); c.fillRect(cx - (w >> 1) + 1, by, w - 2, 1); }
  function chevrons(c, px, py, dir, a) {
    c.fillStyle = `rgba(255,159,28,${a})`;
    for (const k of [4, 9]) for (let i = 0; i < 4; i++) {
      if (dir === 'left') { c.fillRect(px + k + i, py + 7 - i, 2, 1); c.fillRect(px + k + i, py + 8 + i, 2, 1); }
      else if (dir === 'right') { c.fillRect(px + 14 - k - i, py + 7 - i, 2, 1); c.fillRect(px + 14 - k - i, py + 8 + i, 2, 1); }
      else if (dir === 'up') { c.fillRect(px + 7 - i, py + k + i, 1, 2); c.fillRect(px + 8 + i, py + k + i, 1, 2); }
      else { c.fillRect(px + 7 - i, py + 14 - k - i, 1, 2); c.fillRect(px + 8 + i, py + 14 - k - i, 1, 2); }
    }
  }
  function gateDir(e) { return e.x === 0 ? 'left' : e.x + e.w === WORLD.cols ? 'right' : e.y === 0 ? 'up' : e.y + e.h === WORLD.rows ? 'down' : null; }
  function redX(c, x, y) { c.fillStyle = '#0a0a12'; c.fillRect(x - 1, y - 1, 11, 11); c.fillStyle = '#ff3b5c'; for (let i = 0; i < 9; i++) { c.fillRect(x + i, y + i, 1, 1); c.fillRect(x + 8 - i, y + i, 1, 1); if (i < 8) { c.fillRect(x + i + 1, y + i, 1, 1); c.fillRect(x + 7 - i, y + i, 1, 1); } } }
  /* a coin with a square hole, like the cash coins of China */
  function coinMark(c, x, y) { c.fillStyle = '#0a0a12'; c.fillRect(x, y - 1, 5, 7); c.fillRect(x - 1, y, 7, 5); c.fillStyle = '#ffd23f'; c.fillRect(x, y, 5, 5); c.fillStyle = '#fff6b8'; c.fillRect(x, y, 2, 1); c.fillRect(x, y, 1, 2); c.fillStyle = '#0a0a12'; c.fillRect(x + 2, y + 2, 1, 1); }
  function arrowMark(c, cx, y, color) { c.fillStyle = '#0a0a12'; c.fillRect(cx - 4, y - 1, 8, 6); c.fillRect(cx - 6, y + 4, 12, 4); c.fillRect(cx - 4, y + 7, 8, 3); c.fillRect(cx - 2, y + 9, 4, 3); c.fillStyle = color; c.fillRect(cx - 3, y, 6, 4); c.fillRect(cx - 5, y + 4, 10, 2); c.fillRect(cx - 3, y + 6, 6, 2); c.fillRect(cx - 1, y + 8, 2, 2); }
  function drawGate(c, e, t) {
    const a = still() ? .85 : .55 + .35 * Math.sin(t / 300), dir = gateDir(e);
    if (dir) { for (const [x, y] of World.tiles(WORLD, e)) chevrons(c, x * T, y * T, dir, a); if ((W.dead || {})[e.id]) redX(c, e.x * T + (e.w * T >> 1) - 4, e.y * T + (e.h * T >> 1) - 4); return; }
    c.fillStyle = `rgba(255,159,28,${a})`;
    const x0 = e.x * T, y0 = e.y * T, w = e.w * T, h = e.h * T;
    for (let i = 0; i < w; i += 4) { c.fillRect(x0 + i, y0, 2, 1); c.fillRect(x0 + i + 1, y0 + h - 1, 2, 1); }
    for (let i = 0; i < h; i += 4) { c.fillRect(x0, y0 + i, 1, 2); c.fillRect(x0 + w - 1, y0 + i + 1, 1, 2); }
    chevrons(c, x0 + (w >> 1) - 8, y0 + (h >> 1) - 8, 'down', a);
    if ((W.dead || {})[e.id]) redX(c, x0 + (w >> 1) - 4, y0 + (h >> 1) - 4);
  }
  function render(c, v, cam) {
    const t = W.t, S = H.state(), p = W.p, calm = still(), h = World.heard(S, W.mapId);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(W.base[calm ? 0 : (t / 600 | 0) % 2], -cam.x, -cam.y);
    c.translate(-cam.x, -cam.y);
    const night = !!W.m.look.night;
    if (!night) for (const e of W.ents) if (e.kind === 'gate') drawGate(c, e, t);
    if (W.tap && t - W.tap.t < 450) { const k = (t - W.tap.t) / 450, s = 3 + k * 5; c.strokeStyle = `rgba(25,227,255,${1 - k})`; c.lineWidth = 1; c.strokeRect(Math.round(W.tap.x * T + 8 - s) + .5, Math.round(W.tap.y * T + 8 - s) + .5, Math.round(s * 2), Math.round(s * 2)); }
    // footprints in sand and snow fade after a few seconds; a puff of dust or snow rises as a foot lands
    if (!calm) for (const f of W.prints) {
      const age = t - f.t; if (age > 7000) continue;
      const a = .32 * (1 - age / 7000), side = (f.dir === 'up' || f.dir === 'down'), ox = side ? (f.k ? 5 : 9) : 7, oy = side ? 8 : (f.k ? 10 : 13);
      c.fillStyle = f.gr === 'snow' ? `rgba(120,140,175,${a})` : `rgba(120,85,40,${a})`; c.fillRect(f.x * T + ox, f.y * T + oy, side ? 2 : 3, side ? 3 : 2);
      if (age < 320) { const k = age / 320; c.fillStyle = f.gr === 'snow' ? `rgba(255,255,255,${.7 * (1 - k)})` : `rgba(235,210,160,${.7 * (1 - k)})`; for (let i = 0; i < 3; i++) c.fillRect(Math.round(f.x * T + 4 + i * 4 + (i - 1) * k * 4), Math.round(f.y * T + 13 - k * 5 - (i % 2)), 2, 1); }
    }
    // everything that stands, back to front, with the player slotted in by the feet
    const ppx = Math.round(p.fx * T), ppy = Math.round(p.fy * T);
    const bk = W.bump && t - W.bump.t < 110 ? 2 : 0, bx = bk ? bk * VEC[W.bump.d][0] : 0, by = bk ? bk * VEC[W.bump.d][1] : 0;
    const hero = () => {
      shadow(c, ppx + 8, ppy + 15, 10);
      // a thin ring on the ground shows which person is you
      c.fillStyle = 'rgba(25,227,255,.8)'; c.fillRect(ppx + 4, ppy + 12, 8, 1); c.fillRect(ppx + 4, ppy + 17, 8, 1); c.fillRect(ppx + 2, ppy + 13, 2, 1); c.fillRect(ppx + 12, ppy + 13, 2, 1); c.fillRect(ppx + 1, ppy + 14, 1, 2); c.fillRect(ppx + 14, ppy + 14, 1, 2); c.fillRect(ppx + 2, ppy + 16, 2, 1); c.fillRect(ppx + 12, ppy + 16, 2, 1);
      const fr = p.moving ? (((p.step + (p.prog > .5 ? 1 : 0)) % 2) ? 2 : 1) : 0;
      const im = Art.person(S.pre ? PRE_LOOK : WORLD.heroes[S.role], p.dir, fr, false);
      c.drawImage(im, ppx - 1 + bx, ppy + T + 1 - im.height + by);
    };
    const movers = [{ key: p.fy * T + T + .5, draw: hero }];
    if (W.pet && (W.pet.fx !== p.fx || W.pet.fy !== p.fy)) {
      const q = W.pet, img = Art.sprite(q.sprite, q.flip, 0), bob = p.moving && !calm ? Math.round(Math.sin(t / 70)) : 0;
      movers.push({ key: q.fy * T + T + .4, draw: () => { const x = Math.round(q.fx * T + 8 - img.width / 2), y = Math.round(q.fy * T + T - img.height + 1); shadow(c, x + (img.width >> 1), y + img.height - 2, 22); c.drawImage(img, x, y + bob); } });
      movers.sort((a, b) => a.key - b.key);
    }
    if (W.dog && (W.dog.fx !== p.fx || W.dog.fy !== p.fy)) {
      const q = W.dog, mood = (H.state().dog || {}).mood, tired = mood <= 1, img = Art.sprite('dog', q.flip, tired ? 2 : (p.moving && !calm && ((t / 140) | 0) % 2) ? 1 : 0);
      movers.push({ key: q.fy * T + T + .3, draw: () => { const x = Math.round(q.fx * T + 8 - img.width / 2), y = Math.round(q.fy * T + T - img.height + 1);
        const fxk = W.dogFx && t - W.dogFx.t < 1600 ? W.dogFx.k : null, hop = fxk === '!' && !calm && t - W.dogFx.t < 500 ? 2 : 0;
        shadow(c, x + (img.width >> 1), y + img.height - 2, 12); c.drawImage(img, x, y - hop);
        if (fxk === '!') { const ex = x + (q.flip ? img.width - 3 : 2); c.fillStyle = '#ffe84a'; c.fillRect(ex, y - 11, 2, 5); c.fillRect(ex, y - 5, 2, 2); }
        if (fxk === 'sniff') { c.fillStyle = '#ffffff'; const n = Math.min(3, ((t - W.dogFx.t) / 220) | 0); for (let i = 0; i < n; i++) c.fillRect(q.flip ? x + img.width + 1 + i * 3 : x - 2 - i * 3, y + 3 - i, 1, 1); }
        if (!calm && (t % 7000) < 1400) { c.fillStyle = mood >= 3 ? '#ff4d8a' : tired ? '#7fc8ff' : 'rgba(0,0,0,0)'; const hx = x + (q.flip ? 3 : img.width - 6), hy = y - 6 - Math.round((t % 7000) / 400);
          if (mood >= 3) { c.fillRect(hx, hy, 2, 2); c.fillRect(hx + 3, hy, 2, 2); c.fillRect(hx, hy + 2, 5, 1); c.fillRect(hx + 1, hy + 3, 3, 1); c.fillRect(hx + 2, hy + 4, 1, 1); }
          else if (tired) { c.fillRect(hx + 1, hy, 1, 1); c.fillRect(hx, hy + 1, 3, 2); } } } });
      movers.sort((a, b) => a.key - b.key);
    }
    for (const s of W.statics) {
      while (movers.length && movers[0].key < s.key) movers.shift().draw();
      if (s.tree) { const im = Art.tree(W.m.look.tree, W.m.look.snow), behind = Math.abs(p.fx - s.x) < .8 && p.fy < s.y && p.fy > s.y - 1.7; if (behind) c.globalAlpha = .45; c.drawImage(im, s.x * T + 8 - (im.width >> 1), (s.y + 1) * T + 1 - im.height); c.globalAlpha = 1; continue; }
      const e = s.e;
      if (e.kind === 'bld') { const b = Art.building(e), behind = b.ov > 12 && p.fx > e.x - .8 && p.fx < e.x + e.w - .2 && p.fy < e.y && p.fy > e.y - b.ov / T - .4; if (behind) c.globalAlpha = .5; c.drawImage(b.c, e.x * T - 1 + (b.dx || 0), e.y * T - b.ov - 1); c.globalAlpha = 1; }
      else if (e.kind === 'npc') {
        shadow(c, e.x * T + 8, e.y * T + 15, 10);
        const blink = !calm && ((t + e.x * 977 + e.y * 613) % 4100) < 130;
        const im = Art.person(WORLD.cast[e.look], e.dir, 0, blink);
        c.drawImage(im, e.x * T - 1, e.y * T + T + 1 - im.height + (!calm && ((t + e.x * 733 + e.y * 389) % 2600) < 420 ? 1 : 0));
      } else if (e.kind === 'source') {
        const bob = calm ? 0 : Math.round(Math.sin(t / 420 + e.x) * 1.5), read = !!World.links(S, W.mapId)[e.id];
        shadow(c, e.x * T + 8, e.y * T + 15, 8);
        if (!read && !calm) { c.fillStyle = `rgba(255,255,255,${.1 + .1 * Math.sin(t / 260)})`; c.fillRect(e.x * T - 1, e.y * T - 5 + bob, 18, 18); }
        c.drawImage(Art.diamond(read), e.x * T, e.y * T - 4 + bob);
      } else {
        const img = Art.sprite(e.sprite, e.flip, e.sprite === 'firepit' && !calm ? (t / 220 | 0) % 2 : 0);
        if (e.kind === 'animal' && e.sprite !== 'huddle') shadow(c, e.x * T + e.w * 8, (e.y + e.h) * T - 1, e.w * 12);
        if (e.small) { const w2 = Math.round(img.width * .6), h2 = Math.round(img.height * .6), bob = calm ? 0 : ((t / 700 | 0) % 2); c.drawImage(img, e.x * T + ((e.w * T - w2) >> 1), (e.y + e.h) * T - h2 + 1 - bob, w2, h2); }
        else c.drawImage(img, e.x * T + ((e.w * T - img.width) >> 1), (e.y + e.h) * T - img.height + 1);
      }
    }
    while (movers.length) movers.shift().draw();
    if (night) {
      const d = W.dark && W.dark.width === v.cols * T && W.dark.height === v.rows * T ? W.dark : (W.dark = Art.mk(v.cols * T, v.rows * T)), x = d.getContext('2d');
      x.globalCompositeOperation = 'source-over'; x.fillStyle = '#273470'; x.fillRect(0, 0, d.width, d.height);
      x.globalCompositeOperation = 'destination-out';
      const hole = (cx, cy, r, k) => { const g = x.createRadialGradient(cx, cy, r * .2, cx, cy, r); g.addColorStop(0, `rgba(0,0,0,${k})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); };
      hole(ppx + 8 - cam.x, ppy + 6 - cam.y, 46, .92);
      for (const e of W.ents) if (e.kind !== 'gate' && World.talks(e)) hole((e.x + e.w / 2) * T - cam.x, e.y * T + 6 - cam.y, e.kind === 'source' ? 16 : 20, e.kind === 'source' ? .7 : .5);
      for (const e of W.ents) if (e.fx === 'bells') hole(6 - cam.x, (e.y + e.h / 2) * T - cam.y, 30, .6);
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'multiply'; c.drawImage(d, 0, 0); c.globalCompositeOperation = 'source-over'; c.translate(-cam.x, -cam.y);
      for (const e of W.ents) {
        if (e.kind !== 'gate') continue;
        drawGate(c, e, t);
        const cy = (e.y + e.h / 2) * T;
        if (e.fx === 'bells') { for (let i = 0; i < 3; i++) { const sw = calm ? 0 : Math.round(Math.sin(t / 240 + i * 2) * 1.5); c.drawImage(Art.bell(), 18 + i * 9 + sw, cy - 14 + (i % 2) * 7); } }
        if (e.fx === 'voice') { const a = calm ? .9 : .55 + .45 * Math.sin(t / 380); c.globalAlpha = a; c.drawImage(Art.bubble(), e.x * T - 24, cy - 16); c.drawImage(Art.bubble(), e.x * T - 14, cy + 4); c.globalAlpha = 1; }
      }
    }
    // smoke rises from fires and chimneys
    if (!calm) for (const e of W.ents) {
      const fire = e.sprite === 'firepit', chim = e.type === 'wood' || e.type === 'hut'; if (!fire && !chim) continue;
      const bx = fire ? e.x * T + 8 : e.x * T + (e.type === 'hut' ? 10 : e.w * T - 12), by = fire ? (e.y + 1) * T - 14 : e.y * T - (e.type === 'hut' ? 12 : 8);
      for (let i = 0; i < 4; i++) { const ph = ((t / 1800) + i / 4) % 1, x = bx + Math.sin(ph * 6 + i) * 3 + ph * 6, y = by - ph * 22; c.fillStyle = `rgba(220,220,230,${.45 * (1 - ph)})`; const r = 1 + Math.round(ph * 2); c.fillRect(Math.round(x), Math.round(y), r, r); }
    }
    // now and then a few birds cross the sky. None fly in the high Pamir, where Marco Polo said he saw no birds.
    if (!calm && !night && W.mapId !== 'p1' && !W.m.look.weather) {
      const cyc = 26000, ph = (t + W.mapId.length * 7777) % cyc;
      if (ph < 9000) {
        const cyN = Math.floor((t + W.mapId.length * 7777) / cyc); if (W.dog && ph > 1400 && W.barkCyc !== cyN) { W.barkCyc = cyN; Sfx.play('bark'); W.dogFx = { k: '!', t }; }
        const k = ph / 9000, x0 = -20 + k * (WORLD.cols * T + 40), y0 = 20 + Math.sin(k * 3) * 10 + (W.mapId.charCodeAt(1) % 4) * 14;
        c.fillStyle = 'rgba(40,30,50,.75)';
        for (let i = 0; i < 4; i++) { const bx = Math.round(x0 - i * 9 - (i % 2) * 3), by = Math.round(y0 + (i % 2) * 5 + i * 2), up = ((t / 160 + i) | 0) % 2; c.fillRect(bx, by, 1, 1); c.fillRect(bx - 2, by - up, 2, 1); c.fillRect(bx + 1, by - up, 2, 1); }
      }
    }
    if (W.shout && t - W.shout.t < 3500 && !calm) { const e = W.shout.e, bx = e.x * T + 3, by = e.y * T - 14 - ((t / 400 | 0) % 2); c.fillStyle = '#ffffff'; c.fillRect(bx, by, 11, 7); c.fillRect(bx + 2, by + 7, 2, 2); c.fillStyle = '#20202a'; for (let i = 0; i < 3; i++) c.fillRect(bx + 2 + i * 3, by + 3, 1, 1); }
    // animals answer: a camel's groan, a horse's dust, a camel's spit
    W.fxs = W.fxs.filter(f => t - f.t < 1400);
    for (const f of W.fxs) {
      const k = (t - f.t) / 1400, ex = f.e.x * T + f.e.w * 8, ey = f.e.y * T;
      if (f.k === 'groan') { c.fillStyle = `rgba(255,255,255,${1 - k})`; for (let i = 0; i < 5; i++) c.fillRect(ex - 4 + i * 2, ey - 6 - Math.round(k * 6) + (i % 2), 2, 1); }
      if (f.k === 'dust') { c.fillStyle = `rgba(200,180,140,${.7 * (1 - k)})`; for (let i = 0; i < 4; i++) c.fillRect(ex - 8 + i * 5 - Math.round(k * 4) + i * Math.round(k * 2), (f.e.y + f.e.h) * T - 3 - Math.round(k * 3), 3, 2); }
      if (f.k === 'spit' && k < .5) { const kk = k * 2, sx = ex + (f.to.x * T + 8 - ex) * kk, sy = ey + 4 + (f.to.y * T + 6 - ey - 4) * kk - Math.sin(kk * Math.PI) * 10; c.fillStyle = '#e8f4d0'; c.fillRect(Math.round(sx), Math.round(sy), 2, 2); c.fillRect(Math.round(sx) - 2, Math.round(sy) + 2, 1, 1); }
    }
    // the season of the story: cold breath in winter, heat shimmer on summer sand, the North Star at night
    const winter = [11, 0, 1].includes(W.month), summerSand = [5, 6, 7].includes(W.month) && W.m.look.base === 'sand' && !night;
    if (winter && !calm) { const bp = (t % 1700) / 1700; if (bp < .5) { c.fillStyle = `rgba(255,255,255,${.6 * (1 - bp * 2)})`; const side = W.p.dir === 'left' ? -1 : W.p.dir === 'right' ? 1 : 0; c.fillRect(ppx + 8 + side * (6 + bp * 6), ppy + 5 - bp * 5 + (W.p.dir === 'down' ? 3 : 0), 2, 2); } }
    if (winter || summerSand || night) {
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0); const vw3 = v.cols * T, vh3 = v.rows * T;
      if (winter) { c.fillStyle = 'rgba(120,160,255,.10)'; c.fillRect(0, 0, vw3, vh3); }
      if (summerSand) { c.fillStyle = 'rgba(255,170,60,.07)'; c.fillRect(0, 0, vw3, vh3); if (!calm) { c.fillStyle = 'rgba(255,255,255,.07)'; for (let i = 0; i < 36; i++) c.fillRect(Math.round((i * 53 + t / 45) % vw3), Math.round(24 + (i % 9) * 20 + Math.sin(t / 220 + i) * 1.5), 12, 1); } }
      if (night) { const sx = vw3 >> 1, tw = calm ? 1 : .65 + .35 * Math.sin(t / 300); c.fillStyle = `rgba(255,250,210,${tw})`; c.fillRect(sx - 1, 6, 3, 3); c.fillRect(sx, 3, 1, 9); c.fillRect(sx - 4, 7, 9, 1);
        c.fillStyle = 'rgba(255,255,255,.55)'; for (const [a, b] of [[40, 14], [90, 8], [150, 20], [230, 10], [262, 24], [300, 6], [24, 30], [200, 4]]) c.fillRect(a % vw3, b, 1, 1); }
      c.restore();
    }
    const look = W.m.look;
    if (!night && (look.light || look.weather)) {
      const vw2 = v.cols * T, vh2 = v.rows * T;
      c.setTransform(1, 0, 0, 1, 0, 0);
      if (TINT[look.light]) { c.fillStyle = TINT[look.light]; c.fillRect(0, 0, vw2, vh2); }
      if (look.weather === 'snow') {                                // each flake is placed by the clock, so nothing has to be remembered
        const tt = calm ? 0 : t;
        for (let i = 0; i < 44; i++) {
          const fall = 8 + (i % 5) * 3.5, fx2 = (i * 53.7 + Math.sin(tt / 1100 + i * 1.7) * 7 + tt * .003 * (1 + i % 3)) % vw2, fy2 = (i * 37.3 + tt * fall / 1000) % vh2, bigF = i % 4 === 0;
          c.fillStyle = i % 3 ? 'rgba(255,255,255,.92)' : 'rgba(214,228,246,.85)'; c.fillRect(Math.round(fx2), Math.round(fy2), bigF ? 2 : 1, bigF ? 2 : 1);
        }
      }
      c.translate(-cam.x, -cam.y);
    }
    // marks that float over the picture: "still to hear" bubbles, and an arrow over the player at the start
    const st = World.stamps(S, W.mapId), got = S.cards || [];
    for (const e of W.ents) {
      const cx = e.x * T + e.w * 8, top = e.kind === 'npc' ? e.y * T - (WORLD.cast[e.look] && WORLD.cast[e.look].small ? 19 : 23) : e.y * T - 12, bob = calm ? 0 : Math.round(Math.sin(t / 300 + e.x * 2) * 1.2);
      if (e.claim) {
        if (S.pre) continue;
        if (!st[e.id]) c.drawImage(Art.bubble(), cx - 5, top + bob);
        else { const k = W.pop && W.pop.id === e.id ? Math.min(1, (t - W.pop.t) / 260) : 1; sealMark(c, cx - 4, Math.round(top + 2 - (1 - k) * 6), !!st[e.id].t); }
      } else if (((e.card && !got.includes(e.card)) || (e.sight && !h['_s' + e.sight])) && !S.pre && Math.max(Math.abs(e.x + (e.w >> 1) - W.p.x), Math.abs(e.y - W.p.y)) <= 5) sparkle(c, cx + (e.kind === 'bld' ? 0 : 3), (e.kind === 'bld' ? e.y * T + 2 : top + 3) + bob, t, calm);
      if (!S.pre && e.kind !== 'gate') {
        const tr = S.tr || {}, k = e.trade, deal = tr.deal && tr.deal.at === W.mapId;
        if ((W.dead || {})[e.id]) redX(c, cx + 3, top - 2 + bob);
        else if (e.silkboard || ((k === 'a' || k === 'b') && !deal) || (k === 'dye' && !tr.dye) || ((k === 'dyebuy' || k === 'dyer') && tr.dye === 1)) coinMark(c, cx - 2, top + 3 + bob);
        else if (k === 'clue' && !h._clue) sparkle(c, cx + 3, top + 3 + bob, t, calm);
      }
      if (W.nudge && W.nudge.e === e) arrowMark(c, cx, top - 12 + (calm ? 0 : Math.round(Math.sin(t / 160) * 2)), '#19e3ff');
      if (S.pre && e.lottery) { const b2 = calm ? 0 : Math.round(Math.sin(t / 160) * 2); c.fillStyle = '#ff9f1c'; c.fillRect(cx - 3, top - 6 + b2, 6, 4); c.fillRect(cx - 5, top - 2 + b2, 10, 2); c.fillRect(cx - 3, top + b2, 6, 2); c.fillRect(cx - 1, top + 2 + b2, 2, 2); }
    }
    if (t < 4200 && !calm) { const bob = Math.round(Math.sin(t / 180) * 1.5); c.fillStyle = '#19e3ff'; c.fillRect(ppx + 5, ppy - 19 + bob, 6, 1); c.fillRect(ppx + 6, ppy - 18 + bob, 4, 1); c.fillRect(ppx + 7, ppy - 17 + bob, 2, 1); }
    c.setTransform(1, 0, 0, 1, 0, 0);
    // a way out that is off the picture gets a mark at the edge that points to it
    const vw = v.cols * T, vh = v.rows * T, pulse = calm ? .9 : .6 + .35 * Math.sin(t / 300);
    const rdyNow = !S.pre && World.ready(WORLD, S, W.mapId);
    for (const e of W.ents) {
      const nud = W.nudge && W.nudge.e === e;
      if (e.kind !== 'gate' && !nud) continue;
      const gx = (e.x + e.w / 2) * T - cam.x, gy = (e.y + e.h / 2) * T - cam.y;
      if (gx > 2 && gx < vw - 2 && gy > 2 && gy < vh - 2) continue;
      const ex = Math.round(clamp(gx, 8, vw - 8)), ey = Math.round(clamp(gy, 8, vh - 8)), dir = gx <= 2 ? 'left' : gx >= vw - 2 ? 'right' : gy <= 2 ? 'up' : 'down';
      if (rdyNow || nud) { c.fillStyle = 'rgba(10,10,18,.78)'; c.fillRect(ex - 9, ey - 9, 18, 18); c.fillStyle = nud ? '#19e3ff' : '#ff9f1c'; c.fillRect(ex - 9, ey - 9, 18, 1); c.fillRect(ex - 9, ey + 8, 18, 1); c.fillRect(ex - 9, ey - 9, 1, 18); c.fillRect(ex + 8, ey - 9, 1, 18); }
      chevrons(c, ex - 8, ey - 8, dir, rdyNow || nud ? 1 : pulse);
      if (e.kind !== 'gate') continue;
      if ((W.dead || {})[e.id]) redX(c, ex - 4, ey - 4);
      const sway = calm ? 0 : Math.round(Math.sin(t / 240) * 1.5);
      if (e.fx === 'bells') { c.drawImage(Art.bell(), dir === 'left' ? ex + 9 : ex - 18, ey - 9 + sway); c.drawImage(Art.bell(), dir === 'left' ? ex + 19 : ex - 28, ey - 1 - sway); }
      if (e.fx === 'voice') { c.globalAlpha = pulse; c.drawImage(Art.bubble(), dir === 'right' ? ex - 21 : ex + 9, ey - 6); c.globalAlpha = 1; }
    }
  }
  function draw() { if (W && W.ctx) render(W.ctx, W.view, camera(W.view)); }

  /* ---------- the panel under the picture ---------- */
  /* a stamp over a judged source: a check for trust, a question mark for doubt (two shapes, so color is never the only cue) */
  const GLYPH = { yes: ['.....', '....#', '...#.', '#.#..', '.#...'], no: ['.###.', '#...#', '..##.', '..#..', '.....', '..#..'] };
  function sealMark(c, x, y, trust) {
    c.fillStyle = '#0a0a12'; c.fillRect(x + 1, y, 7, 10); c.fillRect(x, y + 1, 9, 8);
    c.fillStyle = trust ? '#39ff88' : '#ff9f1c'; c.fillRect(x + 1, y + 1, 7, 8);
    c.fillStyle = '#0a0a12'; const g = trust ? GLYPH.yes : GLYPH.no;
    g.forEach((row, j) => { for (let i = 0; i < 5; i++) if (row[i] === '#') c.fillRect(x + 2 + i, y + 2 + j, 1, 1); });
  }
  function sparkle(c, x, y, t, calm) {
    const big = calm || ((t / 380) | 0) % 2 === 0;
    c.fillStyle = '#0a0a12'; c.fillRect(x - 1, y - 3, 3, 7); c.fillRect(x - 3, y - 1, 7, 3);
    c.fillStyle = '#ffe14d'; c.fillRect(x, y - 2, 1, 5); c.fillRect(x - 2, y, 5, 1);
    if (big) { c.fillStyle = '#fff'; c.fillRect(x, y, 1, 1); }
  }
  function showGoal() {
    const S = H.state(), pr = World.progress(WORLD, S, W.mapId), rdy = World.ready(WORLD, S, W.mapId);
    const carry = World.held(S).filter(i => W.local.includes(i)).map(i => esc(WORLD.items[i].name)).concat(S.pre ? [] : World.tradeCarry(STORY, S).map(esc));
    W.dead = deadWays(S);
    const step = (done, html) => `<li class="${done ? 'done' : ''}"><span class="tick" aria-hidden="true"></span><span data-say>${html}</span></li>`;
    let steps = '';
    if (S.pre) steps = step(false, 'Talk to the pass clerk.');
    else {
      if (pr.st[1]) steps += step(pr.st[0] === pr.st[1], `Ask and stamp each source. <b>${pr.st[0]} of ${pr.st[1]}</b>`);
      if (pr.ln[1]) steps += step(pr.ln[0] === pr.ln[1], `Match each real source. <b>${pr.ln[0]} of ${pr.ln[1]}</b>`);
      steps += step(false, H.fmt(W.m.goal));
    }
    { const g = $('#rpg-goods'); if (g) g.textContent = ((S.cards || []).length + (S.cards0 || 0)) + '/' + Object.keys(WORLD.cards).length; }
    let bar = el.screen.querySelector('.readybar');
    if (!bar) { bar = document.createElement('div'); bar.className = 'readybar'; bar.setAttribute('role', 'status'); el.screen.appendChild(bar); }
    const small = el.screen.clientHeight < 300;
    bar.hidden = !(rdy && !S.pre); bar.classList.toggle('small', small); bar.textContent = readyText(S);
    const D = S.pre ? null : Engine.dealHere(STORY, S), market = D ? `<p class="carry market" data-say><span class="roomy">A market is here, if you want it. </span>Silk costs <b>${Engine.silkPrice(STORY, S)}</b> a bale here<span class="roomy">, and two traders sell loads for <b>${esc(D.next)}</b></span>.</p>` : '';
    el.goal.innerHTML = journeyStrip() + `<p class="label">Goal here</p><ol class="steps${rdy && !S.pre ? ' ready' : ''}">${steps}</ol>${market}${carry.length ? `<p class="carry">You carry: <b>${carry.join(', ')}</b></p>` : ''}`;
    { const g = $('#rpg-go'); if (g) g.innerHTML = goLabel(S); }
  }
  /* The ready banner says how choices are made in this place: some are people to join, and some are exits to walk into. */
  function readyText(S) {
    const gates = W.ents.filter(e => e.kind === 'gate'), people = W.ents.some(e => e.kind !== 'gate' && World.offers(WORLD, S, e).some(o => o.kind !== 'back'));
    const keyed = gates.reduce((a, g) => a.concat(...g.rules.map(r => r.has)), []);
    if (!gates.length) return 'Ready! Talk to the one you trust to choose.';
    if (keyed.length) return keyed.some(i => World.has(S, i)) ? 'Ready! Walk into a glowing exit.' : 'Ready! Talk to the one you trust. Then use a glowing exit.';
    return people ? 'Ready! Talk to someone, or walk into a glowing exit.' : 'Ready! Walk into a glowing exit.';
  }
  /* every way to make the choice here, and the ones that already cost a life */
  function waysOut(S) {
    const tried = Engine.triedAt(S, W.sceneId).c, gates = W.ents.filter(e => e.kind === 'gate'), out = [];
    for (const e of W.ents) {
      if (e.kind === 'gate') { const r = World.gateRule(WORLD, S, e); out.push({ e, label: `Walk to ${lower(e.name)}.`, dead: !!(r && r.choice && tried.includes(r.choice)) }); continue; }
      const mine = World.offers(WORLD, S, e).filter(o => o.kind !== 'back'); if (!mine.length) continue;
      const ends = o => o.offer.choice ? [o.offer.choice] : o.offer.item ? gates.reduce((a, g) => a.concat(g.rules.filter(r => r.has.includes(o.offer.item) && r.choice).map(r => r.choice)), []) : [];
      const dead = mine.every(o => { const c = ends(o); return c.length > 0 && c.every(x => tried.includes(x)); });
      out.push({ e, label: `Talk to ${lower(e.name)}.`, dead });
    }
    return out;
  }
  const deadWays = S => S.pre ? {} : waysOut(S).reduce((a, w) => { if (w.dead) a[w.e.id] = 1; return a; }, {});
  /* where you are on the whole road: Khanbaliq on the right, Constantinople on the left, as on a map */
  function journeyStrip() {
    const S = H.state(), route = S.route, P = STORY.places, scs = E2 => E2.map(id => STORY.scenes[id].place);
    const list = [...new Set(scs(Engine.COMMON).concat(['kashgar'], route ? scs(Engine.BRANCH[route]) : ['?1', '?2', '?3'], ['constantinople']))];
    const here = STORY.scenes[W.sceneId].place, at = list.indexOf(here);
    const name = id => P[id] ? P[id].name : 'Not chosen yet';
    const dots = list.map((id, i) => `<span class="jd ${i < at ? 'past' : i === at ? 'here' : ''}${id === 'constantinople' ? ' goal' : ''}" title="${esc(name(id))}"></span>`).reverse().join('');
    return `<div class="journey"><p class="j-line" data-say><b class="j-stop">Stop ${at + 1} of ${list.length}</b> Travel <b>west</b> to <b>Constantinople</b>.</p>
      ${W.m.look.night ? '<p class="j-line fine" data-say>The bright star at the top is the North Star. Keep it on your right hand, and you face west.</p>' : ''}
      <div class="j-row" aria-hidden="true"><span class="j-end">Constantinople</span><span class="j-arrow">◀</span>${dots}<span class="j-end">Khanbaliq</span></div></div>`;
  }

  /* the controls, as pictures of keys on the picture itself, until the first source is stamped */
  function showKeys() {
    const S = H.state(), k = $('#rpg-keys'); if (!k) return;
    const on = !!S.pre || (W.mapId === STORY.start && !S.tut);
    k.hidden = !on; if (!on) return;
    const tri = d => `<kbd class="kc ${d}"><svg viewBox="0 0 10 10"><path d="M5 1.5 9 8.5H1z"/></svg></kbd>`;
    k.innerHTML = W.touch ? `<span class="kc-lab">Tap to walk. Tap a person to talk.</span>`
      : `<span class="kc-pad">${tri('up')}<span class="kc-row">${tri('left')}${tri('down')}${tri('right')}</span></span><span class="kc-lab">Walk</span><kbd class="kc wide">Space</kbd><span class="kc-lab">Talk</span><kbd class="kc">G</kbd><span class="kc-lab">Go to next step</span>`;
  }
  const goLabel = S => (!S.pre && World.ready(WORLD, S, W.mapId) ? 'Show my ways out' : 'Next step') + (W.touch ? '' : ' <kbd>G</kbd>');
  function showIdle() {
    const hint = '';
    const pad = W.touch ? `<div class="pad"><button type="button" class="pu" data-dir="up" aria-label="Walk up"><svg viewBox="0 0 10 10" aria-hidden="true"><path d="M5 1.5 9 8.5H1z"/></svg></button><button type="button" class="pl" data-dir="left" aria-label="Walk left"><svg viewBox="0 0 10 10" aria-hidden="true"><path d="M5 1.5 9 8.5H1z"/></svg></button><button type="button" class="pr" data-dir="right" aria-label="Walk right"><svg viewBox="0 0 10 10" aria-hidden="true"><path d="M5 1.5 9 8.5H1z"/></svg></button><button type="button" class="pd" data-dir="down" aria-label="Walk down"><svg viewBox="0 0 10 10" aria-hidden="true"><path d="M5 1.5 9 8.5H1z"/></svg></button></div>` : '';
    el.dlg.innerHTML = `<div class="idle">${pad}<div class="idle-main"><p class="hint-line">${hint}</p><button type="button" class="btn act" id="rpg-act" data-rpg="act" disabled>Talk</button><button type="button" class="btn quiet go" id="rpg-go" data-rpg="go">${goLabel(H.state())}</button></div></div>`;
    showAct();
  }
  function showAct() {
    if (!W || W.dlg) return;
    const b = $('#rpg-act'); if (!b) return;
    const e = facing(); b.disabled = !e; b.textContent = actLabel(e);
  }
  /* the first two times a glossary word comes up in talk, its meaning shows under the line */
  function glossFor(raw) {
    const S = H.state(), out = []; if (!S.gl) S.gl = {};
    raw.replace(/\[\[v\|([^\]|]+)(?:\|([^\]]+))?\]\]/g, (m, shown, key) => { const k = (key || shown).toLowerCase(), g = STORY.glossary[k]; if (g && (S.gl[k] || 0) < 2 && !out.some(x => x.k === k)) out.push({ k, g }); return m; });
    for (const x of out) S.gl[x.k] = (S.gl[x.k] || 0) + 1;
    return out;
  }
  function showDlg() {
    const d = W.dlg;
    H.quiet(); el.side.classList.toggle('talking', !!d);
    el.root.classList.toggle('menu', !!d && d.mode === 'ask' && d.opts.length > 2);   // a long menu gets more room
    if (!d) { showIdle(); return; }
    if (d.mode === 'say') {
      const raw = d.lines[d.i], kind = raw[0] === '>' ? 'tell' : raw[0] === '#' ? 'sys' : 'talk', text = kind === 'talk' ? raw : raw.slice(1);
      const who = kind === 'talk' && d.ent ? d.ent : null, last = d.i === d.lines.length - 1;
      if (!d.gl) d.gl = {};
      if (!d.gl[d.i]) { d.gl[d.i] = glossFor(text); if (kind === 'talk' && d.ent && d.ent.kind === 'npc') Sfx.voice(d.ent.look, WORLD.cast[d.ent.look], text.split(/\s+/).length); else Sfx.play('talk'); }
      el.dlg.innerHTML = `<div class="dlg ${kind}"${who && who.kind === 'npc' ? ` data-voice="${esc(who.look)}"` : ''}>${who ? `<p class="dlg-name">${who.kind === 'npc' ? '<canvas class="dlg-face" width="18" height="18" aria-hidden="true"></canvas>' : ''}<span data-say>${esc(who.name)}</span></p>` : ''}
        <p class="dlg-text" data-say>${H.fmt(text)}</p>
        ${d.gl[d.i].map(x => `<p class="gloss-line"><b>${esc(x.g.term)}</b>: ${esc(x.g.def)} <span class="langs"><span lang="es">${esc(x.g.es)}</span> · <span lang="vi">${esc(x.g.vi)}</span></span></p>`).join('')}
        ${last && d.chips ? `<div class="chips">${d.chips}</div>` : ''}
        <div class="dlg-foot"><span class="dlg-count">${d.ent && kind !== 'sys' ? 'Made for this game' : ''}</span><button type="button" class="btn dlg-next" data-rpg="next">Next</button></div></div>`;
      const face = el.dlg.querySelector('.dlg-face');
      if (face && who) { const fx = face.getContext('2d'); fx.imageSmoothingEnabled = false; fx.drawImage(Art.portrait(WORLD.cast[who.look]), 0, 0); }
    } else {
      el.dlg.innerHTML = `<div class="dlg ask">${d.head ? `<p class="dlg-name"><span data-say>${esc(d.head)}</span></p>` : ''}<p class="dlg-text" data-say>${H.fmt(d.ask)}</p>
        <div class="dlg-opts">${d.opts.map((o, i) => `<button type="button" class="${o.quiet ? 'btn quiet' : 'choice nb'}${o.done ? ' done' : ''}" data-rpg="opt" data-i="${i}"><span class="num" aria-hidden="true">${i + 1}</span><span data-say>${H.fmt(o.label, true)}</span></button>`).join('')}</div>
        ${d.foot ? `<p class="dlg-hint" data-say>${esc(d.foot)}</p>` : ''}${!d.focus && !W.touch ? `<p class="dlg-hint">Click an answer, or press its number.</p>` : ''}</div>`;
      if (d.focus) { const b = el.dlg.querySelector('[data-rpg="opt"]:not(.done)'); if (b) try { b.focus({ preventScroll: true }); } catch (e) { /* fine */ } }
    }
    H.spoke();
  }
  function say(lines, ent, done, chips) {
    lines = (lines || []).filter(Boolean);
    if (!lines.length) { if (done) done(); return; }
    W.path = []; W.goal = null;
    W.dlg = { mode: 'say', lines, i: 0, ent, done, chips, since: performance.now() }; showDlg();
  }
  function ask(text, opts, more) { W.path = []; W.goal = null; W.dlg = Object.assign({ mode: 'ask', ask: text, opts, since: performance.now() }, more || {}); showDlg(); }
  function next() {
    const d = W && W.dlg; if (!d || d.mode !== 'say') return;
    const now = performance.now(); if (now - d.since < 180) return;
    d.since = now;
    if (d.i < d.lines.length - 1) { d.i++; showDlg(); return; }
    const done = d.done; W.dlg = null;
    if (done) done(); else endDlg();
    if (W && !W.dlg) showDlg();
  }
  function endDlg() { if (!W) return; W.dlg = null; showDlg(); try { el.screen.focus({ preventScroll: true }); } catch (e) { /* fine */ } }
  function pick(i) {
    const d = W && W.dlg; if (!d || d.mode !== 'ask' || performance.now() - d.since < 250) return;
    const o = d.opts[i]; if (o) o.run();
  }

  /* ---------- talking, judging, taking, leaving ---------- */
  const stampText = (e, s) => (s.t ? 'Trust. ' : 'Doubt. ') + (s.t ? WORLD.judge.yes : WORLD.judge.no)[s.r];
  function afterJudge() {
    const S = H.state(), h = World.heard(S, W.mapId);
    showGoal(); showKeys();
    if (World.ready(WORLD, S, W.mapId) && !h._ok) { h._ok = 1; H.changed(); say(['#' + WORLD.readyLine], null, endDlg); } else endDlg();
  }
  /* a curiosity: a small hidden find. Four are real objects of the time, and one is a joke. */
  const EGGS = 5;
  function curiosity(id, e) {
    if ((H.state().eggs || []).length + 1 >= EGGS) Engine.award(H.state(), 'a_eggs', 25, 'Achievement: Curious mind');
    const S = H.state(); S.eggs = S.eggs || [];
    if (S.eggs.includes(id)) return;
    S.eggs.push(id); H.changed(); Sfx.play('pick');
    const line = e ? e.egg : '>You walk into the wall again, and the wall wins again. A camel driver laughs so hard that he has to sit down.';
    say([line, `#Curiosity found: ${S.eggs.length} of ${EGGS}. Look in your journal to see them all.`], e, endDlg);
  }
  const SOUND_OF = { camel: 'camel', huddle: 'camel', horse: 'horse', yak: 'yak', donkey: 'donkey', argali: 'sheep', well: 'water', firepit: 'fire', ship: 'creak', boat: 'creak', wagon: 'creak', cart: 'creak' };
  function interact(e) {
    const S = H.state();
    if (e.kind === 'npc') e.dir = BACK[W.p.dir];
    if (S.pre) { if (e.lottery) { W.path = []; W.goal = null; return H.lottery(); } return say(['#' + WORLD.pre], null, endDlg); }
    if (e.kind === 'source') return readSource(e);
    if (e.kind === 'dogf') {
      const md = (S.dog || {}).mood, L = BORI[Math.max(0, Math.min(3, md))], line = L[(W.boriN = ((W.boriN || 0) + 1)) % L.length];
      Sfx.play(md >= 2 ? 'bark' : 'sniff'); W.dogFx = { k: md >= 2 ? '!' : 'sniff', t: W.t }; return say([line], null, endDlg);
    }
    if (e.stray) {
      Sfx.play('look');
      return say(['>A thin dog sniffs at your bag. It smells your bread.'], null, () => ask('Share your bread with the dog?', [
        { label: 'Yes, share my bread.', run: () => { S.dog = { name: 'Bori', mood: 2 }; Engine.award(S, 'bori', 10, 'Bori joins you'); H.changed(); Sfx.play('pick');
          W.ents = W.ents.filter(x => x !== e); W.statics = W.statics.filter(x => x.e !== e); delete W.byId[e.id];
          W.dog = { x: e.x, y: e.y, tx: e.x, ty: e.y, fx: e.x, fy: e.y, flip: false };
          say(['>The dog eats the bread and wags its whole body. You name him Bori. He follows you now.', '#Bori does well when you choose well. Careless choices make him tired.'], null, endDlg); } },
        { label: 'Not now.', quiet: true, run: endDlg }]));
    }
    if (e.rank) {
      const gk = 'g_' + W.mapId + '.' + e.id, first = !S.flags[gk];
      const lines = (first ? ['#Only ' + (/^[aeiou]/i.test(STORY.roles[S.role].title) ? 'an ' : 'a ') + STORY.roles[S.role].title.toLowerCase() + ' meets this person. Your rank shapes your road.'] : []).concat(e.lines);
      return say(lines, e, () => {
        if (!first) return e.buys ? buyerAsk(e, gk) : endDlg();
        S.flags[gk] = true; Engine.award(S, 'rank_' + gk, 5, 'Met someone only your rank meets');
        if (e.gift) { if (e.gift.silver) S.silver = Math.max(0, S.silver + e.gift.silver); if (e.gift.hearts) S.hearts = Math.min(Engine.MAX_HEARTS, S.hearts + e.gift.hearts); Sfx.play(e.gift.silver < 0 ? 'wrong' : 'pick'); }
        H.changed();
        if (e.buys) return buyerAsk(e, gk);
        if (e.giftLine) return say([e.giftLine], null, endDlg);
        endDlg();
      });
    }
    if (e.silkboard) return silkBoard(e);
    if (e.trade) return tradeTalk(e);
    if (e.rankLine && e.rankLine[S.role]) { const h = World.heard(S, W.mapId); if (!h['_k' + e.id]) { h['_k' + e.id] = 1; H.changed(); return say([e.rankLine[S.role]], e, () => interact(e)); } }
    if (e.claim) return meet(e);
    if (e.recall) {
      const k = Object.keys(e.recall).find(k => { const [sc, c] = k.split('.'); return (S.picks || {})[sc] === c; }), h = World.heard(S, W.mapId);
      if (k && !h['_r' + e.id]) { h['_r' + e.id] = 1; H.changed(); return say([e.recall[k]], e, () => interact(e)); }
    }
    if (e.sight) return showSight(e);
    if (e.kind !== 'npc') Sfx.play(SOUND_OF[e.sprite] || SOUND_OF[e.type] || 'look');
    if (e.egg && !(H.state().eggs || []).includes(e.id)) return curiosity(e.id, e);
    if (e.see) { const n = (W.looks[e.id] = (W.looks[e.id] || 0) + 1); return say([e.see[(n - 1) % e.see.length]], e, endDlg); }
    const after = () => (e.card ? showCard(e, () => offer(e)) : offer(e));
    const lines = World.linesFor(e, S.role);
    if (lines.length) say(lines, e, () => { World.heard(S, W.mapId)[e.id] = 1; after(); }); else after();
  }
  /* a source with a claim: hear it, ask questions, then stamp it */
  function meet(e) {
    const S = H.state(), a = World.asked(S, W.mapId, e.id), first = !a._met;
    a._met = 1; H.changed();
    say((first ? World.helloFor(e, S.role) : []).concat([e.claim]), e, () => menu(e));
  }
  function menu(e) {
    const S = H.state(), a = World.asked(S, W.mapId, e.id), st = World.stamps(S, W.mapId)[e.id], J = WORLD.judge;
    const qs = Object.keys(e.asks), n = qs.filter(q => a[q]).length;
    const opts = qs.map(q => ({ label: J.q[q], done: !!a[q], run: () => { a[q] = 1; H.changed(); Sfx.play('ask'); say([e.asks[q]], e, () => menu(e)); } }));
    opts.push({ label: st ? 'Change my stamp.' : 'Stamp this source.', done: !!st, run: () => (n ? sortThen(e, () => verdict(e)) : say(['#' + WORLD.askFirst], null, () => menu(e))) });
    if (World.ready(WORLD, S, W.mapId)) for (const o of World.offers(WORLD, S, e)) opts.push({ label: o.label + triedNote(S, e, o), run: () => take(e, o) });
    opts.push({ label: 'Leave', quiet: true, run: endDlg });
    ask('Pick a question to ask.', opts, { head: World.advName(e), focus: true, foot: st ? 'Your stamp: ' + stampText(e, st) : '' });
    const bq = (e.best || []).find(q => !a[q]);
    if (bq) { const shown = W.dlg; clearTimeout(W.hintT); W.hintT = setTimeout(() => { if (W && W.dlg === shown) { const b = el.dlg.querySelector(`[data-rpg="opt"][data-i="${qs.indexOf(bq)}"]`); if (b) { b.classList.add('hint'); b.setAttribute('title', 'Try this question first.'); } } }, 9000); }
  }
  /* ---------- the sorting game: before you stamp, sort what you learned ---------- */
  const sortKey = (e, q) => W.mapId + '.' + e.id + '.' + q;
  function sortThen(e, cb) {
    const S = H.state(), a = World.asked(S, W.mapId, e.id), rec = S.sortRec = S.sortRec || {};
    const list = Object.keys(e.asks).filter(q => a[q] && e.sway && e.sway[q] && !(sortKey(e, q) in rec));
    if (!list.length) return cb();
    W.dlg = null; showIdle();
    openOver('sort', '', () => {}, { bare: true, sort: { e, list, i: 0, miss: false, cb } });
    drawSort();
  }
  function drawSort() {
    const S = H.state(), o = W.over.sort, e = o.e, rec = S.sortRec, J = WORLD.judge;
    const placed = Object.keys(e.asks).filter(q => e.sway && sortKey(e, q) in rec && (!o.list.slice(o.i).includes(q) || q === o.shown));
    const bin = d => placed.filter(q => e.sway[q] === d).map(q => `<li data-say>${H.fmt(e.asks[q])}</li>`).join('') || '<li class="empty">Nothing yet</li>';
    const q = o.list[o.i], done = o.i >= o.list.length;
    setOver(`<p class="label">Sort the evidence</p><h2>${esc(World.advName(e))}</h2><p class="sort-claim" data-say>Claim: ${H.fmt(e.claim)}</p>
      ${done ? `<p class="prompt" data-say>You sorted everything you learned. Look at both piles, then decide: trust or doubt?</p>`
        : `<div class="sort-card" tabindex="-1"><p class="fine">${esc(J.q[q])}</p><p class="sort-fact" data-say>${H.fmt(e.asks[q])}</p></div>
           <p class="prompt" data-say>Does this make the claim more believable or less believable?</p>
           ${o.shown ? `<p class="match teach" role="alert" data-say>This fact makes the claim <b>${e.sway[q] > 0 ? 'more' : 'less'} believable</b>. ${esc((e.sway[q] > 0 ? J.yes : J.no)[q])} It is in the right pile now.</p><div class="sort-btns"><button type="button" class="btn" data-rpg="sort" data-d="0">Next fact</button></div>`
             : `<div class="sort-btns"><button type="button" class="btn sort-down" data-rpg="sort" data-d="-1"><span aria-hidden="true">◀ </span>Less believable</button><button type="button" class="btn sort-up" data-rpg="sort" data-d="1">More believable<span aria-hidden="true"> ▶</span></button></div>
           ${o.miss ? `<p class="match no" role="alert" data-say>Not quite. ${esc(WORLD.sortHint[q])}</p>` : ''}`}`}
      <div class="sort-bins"><div class="bin bin-down"><p class="label">Less believable</p><ul>${bin(-1)}</ul></div><div class="bin bin-up"><p class="label">More believable</p><ul>${bin(1)}</ul></div></div>
      <div class="row">${done ? `<button type="button" class="btn" data-rpg="sortdone">Stamp this source</button>` : `<span class="fine">Keys: left arrow for less, right arrow for more.</span>`}</div>`);
    const b = el.over.querySelector(done ? '[data-rpg="sortdone"]' : o.shown ? '[data-rpg="sort"]' : '.sort-card'); if (b) try { b.focus({ preventScroll: true }); } catch (x) { /* fine */ }   // focus the fact, never one answer
  }
  function sortPick(d) {
    const S = H.state(), o = W.over && W.over.sort; if (!o || o.i >= o.list.length) return;
    if (o.shown) { o.shown = null; o.i++; o.miss = false; o.n = 0; return drawSort(); }     // "Next fact" after the game showed the right pile
    const q = o.list[o.i], ok = o.e.sway[q] === d, k = sortKey(o.e, q);
    if (!(k in S.sortRec)) S.sortRec[k] = ok ? 1 : 0;
    H.changed();
    if (ok) { Sfx.play('right'); o.i++; o.miss = false; o.n = 0; }
    else { Sfx.play('wrong'); o.miss = true; o.n = (o.n || 0) + 1; if (o.n >= 2) o.shown = q; }
    drawSort();
  }
  function sortDone() { const o = W.over && W.over.sort; if (!o) return; W.over.since = 0; closeOver(); o.cb(); }
  function verdict(e) {
    ask('Do you trust this source?', [
      { label: 'I trust this source.', run: () => evidence(e, 1) },
      { label: 'I doubt this source.', run: () => evidence(e, 0) },
      { label: 'Back', quiet: true, run: () => menu(e) }
    ], { head: World.advName(e) });
  }
  function evidence(e, t) {
    const S = H.state(), a = World.asked(S, W.mapId, e.id), J = WORLD.judge, all = Object.keys(e.asks), qs = all.filter(q => a[q]);
    /* trust is argued from the pile that made the claim more believable, and doubt from the pile that made it less */
    const pile = qs.filter(q => !e.sway || e.sway[q] === (t ? 1 : -1));
    if (!pile.length) return ask(`Nothing in your piles makes this claim ${t ? 'more' : 'less'} believable. Look at how you sorted the facts.`, [{ label: t ? 'I doubt this source after all.' : 'I trust this source after all.', run: () => evidence(e, t ? 0 : 1) }, { label: 'Back', quiet: true, run: () => verdict(e) }], { head: World.advName(e) + ': ' + (t ? 'Trust' : 'Doubt') });
    ask(`Pick your best evidence from your "${t ? 'More' : 'Less'} believable" pile.`, pile.map(q => ({ label: (t ? J.yes : J.no)[q], run: () => stamp(e, t, q) })).concat([{ label: 'Back', quiet: true, run: () => verdict(e) }]),
      { head: World.advName(e) + ': ' + (t ? 'Trust' : 'Doubt'), foot: qs.length < all.length ? 'Each question you ask unlocks one more kind of evidence.' : '' });
  }
  function stamp(e, t, q) {
    const S = H.state();
    World.stamps(S, W.mapId)[e.id] = { t, r: q }; S.tut = 1; H.changed();
    Sfx.play('stamp'); W.pop = { id: e.id, t: W.t };
    afterJudge();
  }
  /* a real source: read it, then match it to someone here who agrees with it */
  function readSource(e) {
    const S = H.state(), src = STORY.scenes[W.sceneId].sources[e.idx];
    const advs = Engine.shuffled(World.advisers(WORLD, W.mapId), Engine.hashStr(W.mapId + e.id) ^ S.seed);   // the order tells nothing
    const body = () => {
      const cur = World.links(S, W.mapId)[e.id], o = W.over;
      const met = advs.every(a => World.asked(S, W.mapId, a.id)._met);
      return H.sourceCard(src.id, src.says) + (cur
        ? `<p class="match ok" data-say>Matched. ${esc(World.advName(W.byId[cur]))} agrees with this source.</p>`
        : `<p class="prompt" data-say>Who here agrees with this source?</p>
          <div class="dlg-opts">${advs.map((a, i) => `<button type="button" class="choice nb" data-rpg="match" data-a="${a.id}"><span class="num" aria-hidden="true">${i + 1}</span><span data-say>${esc(World.advName(a))}</span></button>`).join('')}
          <button type="button" class="choice nb" data-rpg="match" data-a="-"><span class="num" aria-hidden="true">${advs.length + 1}</span><span data-say>Nobody here</span></button></div>
          ${o && o.miss ? `<p class="match no" role="alert" data-say>${esc(WORLD.wrongMatch)} ${esc(e.hint)}</p>` : ''}
          ${met ? '' : `<p class="fine" data-say>If you are not sure yet, close this and talk to people first.</p>`}`);
    };
    openOver('source', body(), afterJudge, { ent: e, body });
  }
  function tryMatch(advId) {
    const o = W && W.over; if (!o || o.kind !== 'source' || !o.ent || performance.now() - o.since < 300) return;
    const ok = World.match(WORLD, H.state(), W.mapId, o.ent, advId);
    H.changed(); o.miss = !ok; o.since = performance.now(); Sfx.play(ok ? 'right' : 'wrong');
    setOver(o.body()); showGoal();
  }
  /* a sight: a real place or thing in the picture, with what is known about it and what the game changed */
  function showSight(e) {
    const S = H.state(), g = WORLD.sights[e.sight], h = World.heard(S, W.mapId);
    if (!h['_s' + e.sight]) { h['_s' + e.sight] = 1; Engine.award(S, 'sight_' + e.sight, 3, 'New sight'); H.changed(); Sfx.play('pick'); }
    openOver('sight', `<article class="card sight"><p class="label">Look closer: a real place</p><canvas class="pic big" data-art="${esc(g.art)}" role="img" aria-label="${esc(g.name)}, drawn in pixels"></canvas>
      <h2 class="over-h" data-say>${esc(g.name)}</h2><p class="card-text" data-say>${H.fmt(g.text)}</p>
      <p class="fine" data-say>${H.fmt(g.where)}</p><p class="fine">Source: ${esc(g.src)}. The full list is in “What is real?”.</p></article>`, endDlg);
  }
  /* a ledger card: a real fact about a good or an invention, found by looking at things */
  function showCard(e, then) {
    const S = H.state(); if (!S.cards) S.cards = [];
    const c = WORLD.cards[e.card], fresh = !S.cards.includes(e.card), total = Object.keys(WORLD.cards).length;
    if (!fresh && (e.lines || e.offers)) return then();
    if (fresh) { S.cards.push(e.card); H.changed(); Sfx.play('pick'); }
    openOver('card', `<article class="card"><p class="label">Ledger: goods and ideas on the move</p><canvas class="pic" data-art="icon:${esc(e.card)}" role="img" aria-label="${esc(c.name)}, drawn in pixels"></canvas><h2 class="over-h">${esc(c.name)}</h2><p class="card-text" data-say>${H.fmt(c.text)}</p>
      <p class="fine" data-say>${fresh ? 'Added to your ledger.' : 'This is already in your ledger.'} You have ${S.cards.length + (S.cards0 || 0)} of ${total}. This is a real fact. Its source is listed in “What is real?”.</p></article>`, then);
  }
  function offer(e) {
    const S = H.state(), list = World.offers(WORLD, S, e);
    if (!list.length) return endDlg();
    if (!World.ready(WORLD, S, W.mapId)) return say(['#' + WORLD.talkFirst], null, endDlg);
    ask('What do you do?', list.map(o => ({ label: o.label + triedNote(S, e, o), run: () => take(e, o) })).concat([{ label: 'Not now', quiet: true, run: endDlg }]));
  }
  /* a way that already cost a life says so */
  const TRIED = ' ✗ You tried this, and it cost a life.';
  function triedNote(S, e, o) { return o.kind !== 'back' && (W.dead || {})[e.id] ? TRIED : ''; }
  const chip = (id, sign) => `<span class="chip ${sign > 0 ? 'plus' : 'minus'}">${sign > 0 ? '+' : '−'} ${esc(WORLD.items[id].name)}</span>`;
  function take(e, o) {
    const S = H.state();
    if (o.kind === 'back') { const said = World.giveBack(WORLD, S, o.item); H.changed(); showGoal(); petCheck(); return say(said, null, endDlg, chip(o.item, -1)); }
    const f = o.offer;
    if (o.kind === 'take') {
      const before = World.held(S), said = World.take(WORLD, S, f), after = World.held(S); H.changed(); showGoal(); petCheck();
      return say(said, null, endDlg, chip(f.item, 1) + before.filter(i => !after.includes(i)).map(i => chip(i, -1)).join(''));
    }
    if (f.needs && !World.has(S, f.needs)) return say([f.lack], null, endDlg);
    const go = () => { W.dlg = null; if (f.relay) H.relayStop(); else H.commit(f.choice); };
    if (f.choice && Engine.triedAt(S, W.sceneId).c.includes(f.choice)) return ask('You tried this before, and it cost a life. Do you do it again?', [{ label: 'No. Show me the other ways.', run: () => { endDlg(); waysMenu(); } }, { label: 'Yes. I do it again.', run: go }]);
    go();
  }
  function openGate(e) {
    const S = H.state(); W.path = []; W.goal = null; W.keys = []; W.pad = null;
    const back = () => { endDlg(); const p = World.bfs(W.grid, W.p.x, W.p.y, (x, y) => x === W.free.x && y === W.free.y); if (p && p.length) W.path = p; };
    if (S.pre) return say(['#' + WORLD.pre], null, back);
    if (!World.ready(WORLD, S, W.mapId)) return say(['#' + WORLD.locked], null, back);
    const r = World.gateRule(WORLD, S, e);
    if (r.msg) return say(['#' + r.msg], null, back);
    const tried = r.choice && Engine.triedAt(S, W.sceneId).c.includes(r.choice);
    const yes = { label: tried ? 'Yes. I go this way again.' : 'Yes', run: () => { W.dlg = null; Sfx.play('gate'); if (r.road) H.road(r.road); else H.commit(r.choice); } };
    /* a way that already cost a life takes a second look: the first answer turns back and shows the other ways */
    if (tried) return ask('You tried this way before, and it cost a life. ' + r.ask, [{ label: 'No. Show me the other ways.', run: () => { endDlg(); waysMenu(); } }, yes]);
    ask(r.ask, [yes, { label: 'Not yet', quiet: true, run: back }]);
  }
  function act() {
    if (!W || busy() || W.p.moving) return;
    const e = facing(); if (!e) return;
    if (e.kind === 'gate') openGate(e); else interact(e);
  }

  /* ---------- journal, bag, and source cards cover the picture ---------- */
  /* focus goes to a menu or to Close, never to a match button: a mashed space bar must not answer */
  function openOver(kind, html, onClose, more) {
    H.quiet(); W.path = []; W.goal = null; W.keys = []; W.pad = null;
    W.over = Object.assign({ kind, onClose, since: performance.now() }, more || {});
    setOver(html);
    el.over.hidden = false; el.over.scrollTop = 0;
    const mine = W.over; setTimeout(() => { if (W && W.over === mine) { const b = el.over.querySelector('select, [data-rpg="close"]'); if (b) try { b.focus({ preventScroll: true }); } catch (e) { /* fine */ } } }, 340);
  }
  function setOver(html) {
    el.over.innerHTML = `<div class="over-in">${html}${W.over.bare ? '' : `<div class="row"><button type="button" class="btn" data-rpg="close">${esc(W.over.label || 'Close')}</button></div>`}</div>`;
    H.painted(el.over); H.spoke();
  }
  function closeOver() {
    if (!W || !W.over || performance.now() - W.over.since < 300) return;
    const o = W.over; W.over = null; el.over.hidden = true; el.over.innerHTML = ''; H.quiet();
    if (o.onClose) o.onClose();
    try { el.screen.focus({ preventScroll: true }); } catch (e) { /* fine */ }
  }
  function ledgerHtml() {
    const S = H.state(), got = S.cards || [], total = Object.keys(WORLD.cards).length;
    return `<p data-say>You have found ${got.length + (S.cards0 || 0)} of ${total} goods and inventions.</p>` + (got.length ? `<ul class="bag pics">${got.map(id => `<li><canvas class="pic sm" data-art="icon:${esc(id)}" aria-hidden="true"></canvas><b data-say>${esc(WORLD.cards[id].name)}</b><span data-say>${H.fmt(WORLD.cards[id].text)}</span></li>`).join('')}</ul>` : `<p data-say>Look at stalls, loads, and animals to find more.</p>`);
  }
  function journal() {
    const S = H.state(), sc = STORY.scenes[W.sceneId], J = WORLD.judge, st = World.stamps(S, W.mapId), ln = World.links(S, W.mapId);
    const advs = World.advisers(WORLD, W.mapId).filter(e => World.asked(S, W.mapId, e.id)._met);
    const srcs = World.sources(WORLD, W.mapId).filter(e => ln[e.id]);
    return `<h2 class="over-h">Journal</h2><p class="j-top" data-say>Points <b>${Engine.points(S)}</b> · Lives lost <b>${S.deaths}</b> · Goods <b>${(S.cards || []).length + (S.cards0 || 0)} of ${Object.keys(WORLD.cards).length}</b></p>
      <p class="label">Sources you have met here</p>
      ${advs.length ? advs.map(e => { const a = World.asked(S, W.mapId, e.id), mine = st[e.id]; return `<div class="jr"><p class="dlg-name"><span data-say>${esc(World.advName(e))}</span> <span class="tag">Made for this game</span></p><p data-say>${H.fmt(e.claim.replace(/^>/, ''))}</p>
        ${Object.keys(e.asks).filter(q => a[q]).map(q => `<p data-say><b>${esc(J.q[q])}</b> ${H.fmt(e.asks[q].replace(/^>/, ''))}</p>`).join('')}
        <p class="jr-stamp" data-say>${mine ? 'Your stamp: ' + esc(stampText(e, mine)) : 'You have not stamped this source yet.'}</p></div>`; }).join('') : `<p data-say>You have not talked to a source here yet.</p>`}
      <p class="label">Real sources you have matched here</p>
      ${srcs.length ? srcs.map(e => H.sourceCard(sc.sources[e.idx].id, sc.sources[e.idx].says)).join('') : `<p data-say>You have not matched a real source here yet.</p>`}
      <p class="label">Trade</p>${H.tradeSummary(World.heard(S, W.mapId)._clue)}
      <p class="label">Ledger</p>${ledgerHtml()}
      <p class="label">Curiosities</p><p data-say>${curioText()}</p>
      <p class="label">Your diary</p>${diaryHtml(S)}
      <p class="label">Passport stamps</p>${stampsHtml(S)}
      <p class="label">How to earn points</p><ul class="ptsrules"><li><b>+10</b> a strong decision on your first try. <b>−5</b> a weak one.</li><li><b>+5</b> a source judged right. <b>−2</b> one judged wrong.</li><li><b>+5</b> a real source matched. <b>−2</b> a wrong match.</li><li><b>+2</b> a fact sorted right. <b>−1</b> a fact sorted wrong.</li><li><b>+5</b> new goods. <b>+15</b> a curiosity. <b>+3</b> a new sight card.</li><li><b>+10</b> Bori joins you. <b>+5</b> someone only your rank meets. <b>+25</b> some achievements.</li><li><b>−15</b> each life you lose. The same deadly way, tried again, costs no more points.</li><li><b>+1</b> at the end of the road for every piece of silver you hold, and for every piece your silk and goods sell for.</li></ul><p class="fine">Your stamps are scored when you choose your way out of a place.</p>`;
  }
  /* ---------- trading ----------
     Every town has a silk market, two traders with one load each for the next stop, and something that shows
     which load the next stop wants. The rules and the numbers are in the engine and the story file. */
  const TR = () => STORY.trade;
  const money = n => World.money(n, H.moneyWord() !== 'Silver');
  const bales = n => n + (n === 1 ? ' bale' : ' bales');
  const traded = (snd) => { H.changed(); Sfx.play(snd || 'pick'); showGoal(); };
  /* what happened on the way in: wages, and the side load that was sold here */
  function arriveNews() {
    const S = H.state(), L = [], h = World.heard(S, W.mapId);
    if (S.news && S.news.at === S.scene && !S.news.shown) { S.news.shown = 1; L.push(...World.tradeNews(STORY, S, money)); }
    if (Engine.dyeHere(STORY, S) === 'buyer' && S.tr.dye === 1 && !h._call) { h._call = 1; L.push(TR().purple.call); }
    if (L.length) { H.changed(); Sfx.play('pick'); showGoal(); }
    say(L, null, deathHelp);
  }
  /* after two lives lost in one place, the help opens by itself */
  function deathHelp() {
    const S = H.state(), rec = Engine.triedAt(S, W.sceneId); S.helped = S.helped || {};
    /* the help first, and then the list of ways out, with the ways not yet tried at the top */
    if (rec.n >= 2 && S.helped[W.sceneId] !== rec.n) { S.helped[W.sceneId] = rec.n; H.changed(); W.dlg = null; showDlg(); return openOver('why', H.whyHelp(W.sceneId), () => (World.ready(WORLD, S, W.mapId) ? waysMenu() : endDlg())); }
    endDlg();
  }
  function tradeTalk(e) {
    const k = e.trade;
    if (k === 'clue') { const S = H.state(), D = Engine.dealHere(STORY, S); World.heard(S, W.mapId)._clue = 1; H.changed(); return say(D.clue, e, endDlg); }
    if (k === 'a' || k === 'b') return dealTalk(e, k);
    if (k === 'dye') return dyeSeller(e);
    if (k === 'dyebuy') return dyeBuyer(e);
    return dyeMaster(e);
  }
  function dealTalk(e, k) {
    const S = H.state(), D = Engine.dealHere(STORY, S), g = D[k], other = D[k === 'a' ? 'b' : 'a'], T = TR().text;
    say([g.pitch], e, () => {
      const mine = Engine.dealHere(STORY, S).mine, opts = [], lo = g.load[0].toLowerCase() + g.load.slice(1);
      if (!mine && S.silver >= D.cost) opts.push({ label: `Buy ${lo} for ${money(D.cost)}.`, run: () => { Engine.takeDeal(STORY, S, k); traded(); say(['>You tie the load onto a camel.', '#' + T.one], null, endDlg); } });
      if (mine === k) opts.push({ label: `Give it back and take my ${money(D.cost)} back.`, run: () => { Engine.dropDeal(STORY, S); traded(); endDlg(); } });
      if (mine && mine !== k) opts.push({ label: `Swap my ${other.name} for ${g.name}.`, run: () => { Engine.takeDeal(STORY, S, k); traded(); say([`>You hand back the ${other.name} and load the ${g.name}.`], null, endDlg); } });
      opts.push({ label: 'Not now', quiet: true, run: endDlg });
      const heardClue = World.heard(S, W.mapId)._clue;
      ask(`${g.load} costs ${money(D.cost)}. It will be sold for you in ${D.next}.`, opts, { head: e.name, foot: !mine && S.silver < D.cost ? T.poor : mine === k ? 'You carry this load now.' : heardClue ? '' : T.first });
    });
  }
  function silkBoard(e) {
    const S = H.state(), p = Engine.silkPrice(STORY, S), lines = [TR().text.board + ` Here, one bale costs ${money(p)}.`];
    Sfx.play('look');
    if (Object.keys(S.tr.seen).length >= 2 && !S.silkTip) { S.silkTip = 1; H.changed(); lines.push('#' + TR().text.seen); }
    say(lines, null, () => silkMenu());
  }
  function silkMenu(note) {
    const S = H.state(), p = Engine.silkPrice(STORY, S), tr = S.tr, max = Engine.silkMax(STORY, S), T = TR().text, opts = [];
    const again = (n, word) => { traded(); silkMenu(`You ${word} ${bales(n)}.`); };
    if (max >= 1) opts.push({ label: `Buy 1 bale for ${money(p)}.`, run: () => again(Engine.buySilk(STORY, S, 1), 'bought') });
    if (max >= 2) opts.push({ label: `Buy ${max} bales for ${money(max * p)}.`, run: () => again(Engine.buySilk(STORY, S, max), 'bought') });
    if (tr.silk >= 1) opts.push({ label: `Sell 1 bale for ${money(p)}.`, run: () => again(Engine.sellSilk(STORY, S, 1), 'sold') });
    if (tr.silk >= 2) opts.push({ label: `Sell all ${tr.silk} bales for ${money(tr.silk * p)}.`, run: () => again(Engine.sellSilk(STORY, S, tr.silk), 'sold') });
    if (tr.purple >= 1) opts.push({ label: `Sell 1 purple bale for ${money(p)}.`, run: () => { Engine.sellSilk(STORY, S, 1, true); traded(); silkMenu(T.market); } });
    opts.push({ label: 'Leave', quiet: true, run: endDlg });
    const have = `You have ${money(S.silver)}. You carry ${bales(tr.silk)} of silk${tr.purple ? ` and ${bales(tr.purple)} of purple silk` : ''}.`;
    ask(have, opts, { head: 'The silk market', foot: note || (max < 1 ? (Engine.silkRoom(STORY, S) < 1 ? T.full : T.poor) : tr.purple ? T.market : '') });
  }
  function dyeSeller(e) {
    const S = H.state(), Y = TR().dye, P = TR().purple;
    say(P.pitch, e, () => {
      const opts = [];
      if (!S.tr.dye && S.silver >= Y.cost) opts.push({ label: `Buy a bundle of purple root for ${money(Y.cost)}.`, run: () => { Engine.buyDye(STORY, S); traded(); say([P.got], null, endDlg); } });
      if (S.tr.dye === 1) opts.push({ label: `Give the root back and take my ${money(Y.cost)} back.`, run: () => { Engine.returnDye(STORY, S); traded(); endDlg(); } });
      opts.push({ label: 'Not now', quiet: true, run: endDlg });
      ask(`A bundle of purple root costs ${money(Y.cost)}.`, opts, { head: e.name, foot: !S.tr.dye && S.silver < Y.cost ? TR().text.poor : S.tr.dye === 1 ? 'You carry the purple root now.' : '' });
    });
  }
  function dyeBuyer(e) {
    const S = H.state(), Y = TR().dye, P = TR().purple;
    if (S.tr.dye !== 1) return say(P.buyerIdle, e, endDlg);
    say(P.offer, e, () => ask('Do you sell your purple root?', [
      { label: `Sell the purple root for ${money(Y.offer)}.`, run: () => { Engine.sellDye(STORY, S); traded(); say([P.sold], null, endDlg); } },
      { label: 'Keep the purple root.', quiet: true, run: endDlg }], { head: e.name }));
  }
  function dyeMaster(e) {
    const S = H.state(), P = TR().purple, tr = S.tr;
    if (tr.dye !== 1) return say(tr.dye === 3 ? P.dyerDone : P.dyerIdle, e, endDlg);
    if (!tr.silk) return say(P.dyerNoSilk, e, endDlg);
    say(P.dyerAsk, e, () => ask('Do you give the dyer your purple root?', [
      { label: `Yes. Dye my ${bales(tr.silk)} of silk purple.`, run: () => { Engine.useDye(STORY, S); traded('right'); say([P.dyed, '#' + P.after], null, endDlg); } },
      { label: 'Not now', quiet: true, run: endDlg }], { head: e.name }));
  }
  /* a merchant-only buyer: a quick sale now, at the cost of a bale to sell farther west */
  function buyerAsk(e, gk) {
    const S = H.state();
    if (S.flags['sold_' + gk] || S.tr.silk < 1) return endDlg();
    ask(`Do you sell one bale of silk for ${money(e.buys)}?`, [
      { label: `Yes. Sell one bale for ${money(e.buys)}.`, run: () => { S.tr.silk--; S.silver += e.buys; S.flags['sold_' + gk] = true; traded(); say([e.giftLine], null, endDlg); } },
      { label: 'No. I keep my silk.', quiet: true, run: endDlg }], { head: e.name });
  }
  /* ---------- the world answers back ---------- */
  function animalNear(x, y) {
    if (W.t < (W.annoy || 0)) return;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const e = entAt(x + dx, y + dy); if (!e || e.kind !== 'animal' || e.small) continue;
      if (Math.random() > (W.forceAnimals ? 1 : .4)) return;
      W.annoy = W.t + 9000;
      if (e.sprite === 'camel') { Sfx.play('camel'); W.fxs.push({ k: 'groan', e, t: W.t }); }
      else if (e.sprite === 'horse') { Sfx.play('stomp'); W.fxs.push({ k: 'dust', e, t: W.t }); }
      return;
    }
  }
  function spit(e) {
    const S = H.state(); S.flags.spat = 1; Engine.award(S, 'spit', -1, 'A camel spat on you'); H.changed(); Sfx.play('spit');
    W.fxs.push({ k: 'spit', e, t: W.t, to: { x: W.p.x, y: W.p.y } });
    say(['>The camel spits at you! Camels spit when someone crowds them. Give them room.'], null, endDlg);
  }
  const FOOD = ['foodman', 'fruit', 'supplier'];
  function dogSniff() {
    if (!W.dog || W.t < (W.sniffT || 0)) return;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const e = entAt(W.dog.tx + dx, W.dog.ty + dy);
      if (e && (e.type === 'stall' || FOOD.includes(e.id))) { W.sniffT = W.t + 12000; W.dogFx = { k: 'sniff', t: W.t }; Sfx.play('sniff'); return; }
    }
  }
  function faithTick() {
    const f = W && W.m.faith; if (!f || H.state().pre) return;
    if (W.faithAt === undefined) W.faithAt = W.t + 7000;
    if (W.t < W.faithAt || W.dlg) return;
    W.faithAt = W.t + 45000; Sfx.play(f); caption(WORLD.faithText[f]);
  }
  /* ---------- immersion ---------- */
  function arrival(placeId, date) {
    const P = STORY.places[placeId]; if (!P) return;
    el.screen.querySelectorAll('.arrival').forEach(x => x.remove());
    const a = document.createElement('div'); a.className = 'arrival'; a.setAttribute('role', 'status');
    a.innerHTML = `<p class="ar-date">${esc(date || '')}</p><p class="ar-name">${esc(P.name)}</p><p class="ar-now">${P.say ? `Say it: ${esc(P.say)}. ` : ''}${P.now ? `Today: ${esc(P.now)}` : ''}</p>`;
    el.screen.appendChild(a); setTimeout(() => a.remove(), 4200);
  }
  function chatterTick() {
    const L = WORLD.chatter[W.mapId]; if (!L || H.state().pre) return;
    if (W.chatAt === undefined) { W.chatAt = W.t + 5000; W.chatN = 0; }
    if (W.t < W.chatAt || W.dlg || W.over || W.t < (W.capBusy || 0)) return;
    W.chatAt = W.t + 16000 + Math.random() * 8000;
    const [sp, text] = L[W.chatN++ % L.length], e = sp && W.byId[sp];
    if (e) { W.shout = { e, t: W.t }; Sfx.voice(e.id, WORLD.cast[e.look], text.split(' ').length); }
    caption(`${e ? e.name : 'A voice in the crowd'}: “${text}”`, '\u{1F4AC}');
  }
  function murmurTick() {
    if (!WORLD.towns.includes(W.mapId) || H.state().pre || W.t < (W.murAt || 0)) return;
    W.murAt = W.t + 2500 + Math.random() * 4000; Sfx.play('murmur');
  }
  /* people nearby turn to look at you; when you leave, they turn back */
  function lookAtMe() {
    const p = W.p;
    for (const e of W.ents) {
      if (e.kind !== 'npc') continue;
      const dx = p.x - e.x, dy = p.y - e.y, near = Math.max(Math.abs(dx), Math.abs(dy)) <= 2;
      e.dir = near ? (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')) : (e.face || 'down');
    }
  }
  function diaryHtml(S) {
    const order = Engine.COMMON.concat(S.route ? Engine.BRANCH[S.route] : []), rows = order.filter(id => (S.picks || {})[id]).map(id => {
      const sc = STORY.scenes[id], ch = sc.choices.find(c => c.id === S.picks[id]);
      return ch ? `<li data-say><b>${esc(sc.date)}, ${esc(STORY.places[sc.place].name)}.</b> ${H.fmt(ch.text)}</li>` : '';
    }).join('');
    return rows ? `<ol class="diary">${rows}</ol>` : `<p class="fine" data-say>Your diary is empty. Each choice you make on the road will be written here.</p>`;
  }
  function caption(text, icon) {
    if (W) W.capBusy = W.t + 6000;
    let c = el.screen.querySelector('.soundcap');
    if (!c) { c = document.createElement('div'); c.className = 'soundcap'; c.setAttribute('role', 'status'); el.screen.appendChild(c); }
    c.classList.toggle('small', el.screen.clientHeight < 300); c.textContent = (icon || '♪') + ' ' + text; c.hidden = false; clearTimeout(capT); capT = setTimeout(() => { c.hidden = true; }, 5500);
  }
  let capT = 0;
  /* ---------- passport stamps ---------- */
  const STAMP = {
    khanbaliq: ['...##...', '.######.', '########', '.#.##.#.', '.######.', '########', '.#....#.', '.#.##.#.'],
    ganzhou: ['########', '#......#', '#.####.#', '#.#..#.#', '#.#..#.#', '#.####.#', '#......#', '########'],
    shazhou: ['........', '.######.', '##.##.##', '#..##..#', '#..##..#', '########', '########', '........'],
    lop: ['........', '...#....', '..###...', '..###...', '.#####..', '....###.', '.#######', '########'],
    kashgar: ['...##...', '..####..', '.######.', '.######.', '########', '#.#..#.#', '#.#..#.#', '########'],
    issykkul: ['........', '.#..#..#', '#.##.##.', '........', '.#..#..#', '#.##.##.', '........', '########'],
    urgench: ['...##...', '...##...', '..####..', '...##...', '...##...', '...##...', '..####..', '.######.'],
    tana: ['...#....', '...##...', '...###..', '...#....', '########', '.######.', '..####..', '#.#.#.#.'],
    pamir: ['....#...', '...###..', '..##.##.', '.##...#.', '.#..#..#', '##.###.#', '#.#####.', '########'],
    persia: ['...##...', '..####..', '.##..##.', '##....##', '#..##..#', '#..##..#', '#..##..#', '########'],
    trebizond: ['#.#..#.#', '######.#', '#....#.#', '#.##.#.#', '#.##.###', '#....#.#', '######.#', '########'],
    constantinople: ['...#....', '..###...', '.#####..', '#######.', '#.#.#.##', '########', '#.#.#.#.', '########']
  };
  const INK = ['#ff4df0', '#19e3ff', '#ffe84a', '#62ff3d', '#ff9f1c'];
  function stampList(S) {
    const sc = id => STORY.scenes[id].place;
    return [...new Set(Engine.COMMON.map(sc).concat(['kashgar'], S.route ? Engine.BRANCH[S.route].map(sc) : ['?1', '?2', '?3'], ['constantinople']))];
  }
  function stampsHtml(S) {
    return `<div class="passport">${stampList(S).map((id, i) => {
      const got = S.flags['v_' + id] || (id === 'constantinople' && S.ended === 'arrived'), name = STORY.places[id] ? STORY.places[id].name : 'Not chosen yet';
      if (!got || !STAMP[id]) return `<figure class="stamp empty"><div class="st-box" aria-hidden="true">?</div><figcaption>${esc(name)}</figcaption></figure>`;
      const ink = INK[i % INK.length], rot = ((Engine.hashStr(id) % 15) - 7);
      const px = STAMP[id].map((r, y) => [...r].map((ch, x) => ch === '#' ? `<rect x="${10 + x * 2}" y="${10 + y * 2}" width="2" height="2"/>` : '').join('')).join('');
      return `<figure class="stamp"><svg viewBox="0 0 36 36" class="st-svg" style="transform:rotate(${rot}deg)" role="img" aria-label="Stamp from ${esc(name)}"><circle cx="18" cy="18" r="16" fill="none" stroke="${ink}" stroke-width="1.6" stroke-dasharray="3 1.4"/><circle cx="18" cy="18" r="13" fill="none" stroke="${ink}" stroke-width=".6"/><g fill="${ink}" shape-rendering="crispEdges">${px}</g></svg><figcaption>${esc(name)}</figcaption></figure>`;
    }).join('')}</div>`;
  }
  function curioText() {
    const n = (H.state().eggs || []).length;
    return n >= EGGS ? 'You found all five curiosities. Well done, sharp eyes.' : `You have found ${n} of ${EGGS} curiosities. Some things are worth a second look, and one wall is worth a few bumps.`;
  }
  function bag() {
    const S = H.state(), lost = (S.role === 'merchant' && S.flags.robbed) || (S.role === 'envoy' && S.flags.paizaLost);
    const ids = (lost ? [] : [WORLD.roleItem[S.role]]).concat(World.held(S));
    const paper = H.moneyWord() !== 'Silver';
    const money = `${S.silver} ${paper ? (S.silver === 1 ? 'paper note' : 'paper notes') : (S.silver === 1 ? 'piece of silver' : 'pieces of silver')}`;
    return `<h2 class="over-h">Bag</h2><ul class="bag">
      <li><b data-say>${esc(money)}</b><span data-say>${paper ? `Paper money with the Great Khan's seal.` : `Small pieces of silver.`}</span></li>
      ${ids.map(id => `<li><b data-say>${esc(WORLD.items[id].name)}</b><span data-say>${H.fmt(WORLD.items[id].desc)}</span></li>`).join('')}
      ${World.tradeCarry(STORY, S).map(x => `<li><b data-say>${esc(x[0].toUpperCase() + x.slice(1))}</b><span data-say>Trade goods. Your journal has the details.</span></li>`).join('')}</ul>`;
  }

  /* ---------- input ---------- */
  function onKey(ev) {
    if (!W || H.blocked() || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    const tag = ev.target && ev.target.tagName, k = ev.key, dir = KEYDIR[k], go = k === ' ' || k === 'Enter' || k === 'Spacebar';
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    const onButton = tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY';
    if (W.over) {
      if (W.over.kind === 'sort') {
        const o = W.over.sort, done = o.i >= o.list.length;
        if (!done && (k === 'ArrowLeft' || k === '1')) { ev.preventDefault(); sortPick(-1); }
        else if (!done && (k === 'ArrowRight' || k === '2')) { ev.preventDefault(); sortPick(1); }
        else if (done && (k === 'Enter' || k === ' ') && !onButton) { ev.preventDefault(); sortDone(); }
        else if (k === 'Escape') { ev.preventDefault(); W.over.since = 0; closeOver(); }
        return;
      }
      if (k === 'Escape' && !W.over.bare) { ev.preventDefault(); W.over.since = 0; closeOver(); }
      else if (/^[1-9]$/.test(k)) { const b = el.over.querySelectorAll('[data-rpg="match"]')[+k - 1]; if (b) { ev.preventDefault(); tryMatch(b.dataset.a); } }
      return;
    }
    if (W.dlg) {
      if (ev.repeat) { if (dir || go) ev.preventDefault(); return; }
      if (W.dlg.mode === 'say') {
        if (go) { ev.preventDefault(); next(); }
        else if (dir) ev.preventDefault();
      } else {
        const opts = Array.from(el.dlg.querySelectorAll('[data-rpg="opt"]')), i = opts.indexOf(document.activeElement);
        if (dir === 'up' || dir === 'down') { ev.preventDefault(); const n = i < 0 ? (dir === 'down' ? 0 : opts.length - 1) : (i + (dir === 'down' ? 1 : opts.length - 1)) % opts.length; opts[n].focus(); }
        else if (dir) ev.preventDefault();
        else if (go && i < 0) ev.preventDefault();
        else if (/^[1-9]$/.test(k) && +k <= W.dlg.opts.length) { ev.preventDefault(); pick(+k - 1); }
        else if (k === 'Escape') { ev.preventDefault(); const quiet = W.dlg.opts.findIndex(o => o.quiet); if (quiet >= 0) { W.dlg.since = 0; pick(quiet); } }
      }
      return;
    }
    if (dir) { ev.preventDefault(); W.path = []; W.goal = null; if (!W.keys.includes(dir)) W.keys.push(dir); if (!ev.repeat) { W.tapDir = { d: dir, t: W.t }; W.fresh = true; } return; }
    if (go || k === 'e' || k === 'E') { if (onButton && go) return; ev.preventDefault(); if (!ev.repeat) act(); return; }
    if (k === 'g' || k === 'G') { ev.preventDefault(); goNext(); return; }
    if (k === 'j' || k === 'J') openOver('journal', journal());
    else if (k === 'b' || k === 'B') openOver('bag', bag());
    else if (k === 'm' || k === 'M') H.sound();
  }
  function onKeyUp(ev) { const dir = KEYDIR[ev.key]; if (W && dir) W.keys = W.keys.filter(d => d !== dir); }
  function onBlur() { if (W) { W.keys = []; W.pad = null; } }
  function onClick(ev) {
    const b = ev.target.closest('[data-rpg]'); if (!b || !W || b.disabled || H.blocked()) return;
    const a = b.dataset.rpg;
    if (a === 'next') next();
    else if (a === 'opt') pick(+b.dataset.i);
    else if (a === 'act') act();
    else if (a === 'close') closeOver();
    else if (a === 'match') tryMatch(b.dataset.a);
    else if (a === 'sort') sortPick(+b.dataset.d);
    else if (a === 'sortdone') sortDone();
    else if (a === 'go') { if (!W.dlg && !W.over) goNext(); }
    else if (!W.dlg && !W.over && a === 'journal') openOver('journal', journal());
    else if (!W.dlg && !W.over && a === 'bag') openOver('bag', bag());
  }
  function onPad(ev) {
    if (ev.pointerType === 'touch' && !touchSeen) { touchSeen = true; if (W && !W.touch) { W.touch = true; el.root.classList.add('touch'); if (!W.dlg) showIdle(); W.sideH = 0; layout(); } }
    const b = ev.target.closest('[data-dir]'); if (!b || !W) return;
    ev.preventDefault(); W.path = []; W.goal = null; W.pad = b.dataset.dir;
    try { b.setPointerCapture(ev.pointerId); } catch (e) { /* older browsers */ }
  }
  function offPad() { if (W) W.pad = null; }
  function onTap(ev) {
    if (!W || busy()) return;
    const r = el.canvas.getBoundingClientRect(), cam = camera(W.view);
    const mx = (ev.clientX - r.left) / r.width * el.canvas.width + cam.x, my = (ev.clientY - r.top) / r.height * el.canvas.height + cam.y;
    const tx = clamp(Math.floor(mx / T), 0, WORLD.cols - 1), ty = clamp(Math.floor(my / T), 0, WORLD.rows - 1);
    walkTo(tx, ty, my - ty * T);
  }
  /* walk to a tile; a tap on a person or thing walks up to it and talks */
  /* the next thing to do here, for the G key: the pass clerk, then a source not yet stamped, then a real source not yet matched */
  function nextGoal() {
    const S = H.state();
    if (S.pre) return W.ents.find(e => e.lottery);
    const st = World.stamps(S, W.mapId), ln = World.links(S, W.mapId), p = W.p, d = e => Math.abs(e.x - p.x) + Math.abs(e.y - p.y);
    const todo = World.advisers(WORLD, W.mapId).filter(e => !st[e.id]).map(e => W.byId[e.id]);
    const src = World.sources(WORLD, W.mapId).filter(e => !ln[e.id]).map(e => W.byId[e.id]);
    const list = (todo.length ? todo : src).filter(Boolean).sort((a, b) => d(a) - d(b));
    return list[0] || null;
  }
  function goNext() {
    if (W.dlg || W.over) return;
    const e = nextGoal();
    W.nudge = null;
    if (e) return walkTo(e.x, e.y);
    waysMenu();
  }
  function waysMenu() {
    const S = H.state(), ways = waysOut(S).sort((a, b) => a.dead - b.dead);
    const go = w => { endDlg(); if (w.e.kind === 'gate') { const tl = World.tiles(WORLD, w.e).find(([x, y]) => World.pathTo(WORLD, W.mapId, W.grid, { x: W.p.x, y: W.p.y }, x, y)); if (tl) walkTo(tl[0], tl[1]); } else walkTo(w.e.x, w.e.y); };
    ask('You have judged every source. Each way out is a different choice. Where do you go?', ways.map(w => ({ label: w.label + (w.dead ? TRIED : ''), run: () => go(w) })).concat([{ label: 'Stay here for now', quiet: true, run: endDlg }]), { head: 'Ways out', focus: true });
  }
  function walkTo(tx, ty, inTile) {
    const p = W.p, from = p.moving ? { x: p.tx, y: p.ty } : { x: p.x, y: p.y };
    let e = entAt(tx, ty);
    if ((!e || !World.talks(e)) && inTile !== undefined && inTile > 6) { const below = entAt(tx, ty + 1); if (below && (below.kind === 'npc' || below.kind === 'source')) e = below; }
    W.tap = { x: tx, y: ty, t: W.t }; W.keys = [];
    if (e && e.kind !== 'gate' && World.talks(e)) {
      const a = World.approach(WORLD, W.mapId, W.grid, from, e);
      if (a) { W.path = a.path; W.goal = { ent: e, face: a.face }; }
      return;
    }
    let path = W.grid[ty][tx] ? null : World.pathTo(WORLD, W.mapId, W.grid, from, tx, ty);
    if (!path) for (const [dx, dy] of World.STEPS) { const nx = tx + dx, ny = ty + dy; if (nx < 0 || ny < 0 || nx >= WORLD.cols || ny >= WORLD.rows || W.grid[ny][nx]) continue; const q = World.pathTo(WORLD, W.mapId, W.grid, from, nx, ny); if (q && (!path || q.length < path.length)) path = q; }
    if (path) { W.path = path; W.goal = null; }
  }

  /* ---------- hooks for the browser tests ---------- */
  const test = {
    state: () => H && H.state(),
    faith() { W.faithAt = 0; },
    nudge(ms) { W.nudgeMs = ms === undefined ? 1 : ms; W.idleMs = ms === undefined ? 5 : 0; },
    nudged: () => W && { on: !!W.nudge, to: W.nudge && W.nudge.e ? W.nudge.e.id : null, dogGo: !!W.dogGo, dog: W.dog ? [W.dog.x, W.dog.y] : null },
    ways: () => W ? waysOut(H.state()).map(w => ({ id: w.e.id, label: w.label, dead: w.dead })) : [],
    banner: () => W ? readyText(H.state()) : '',
    chatter() { W.chatAt = 0; W.capBusy = 0; W.dlg = null; },
    ent: id => W && W.byId[id],
    sorting: () => W && W.over && W.over.sort ? { left: W.over.sort.list.length - W.over.sort.i, miss: W.over.sort.miss } : null,
    animals(on) { W.forceAnimals = !!on; W.annoy = 0; },
    fx: () => W && { fxs: W.fxs.map(f => f.k), dog: !!W.dog, dogFx: W.dogFx ? W.dogFx.k : null, month: W.month },
    info() { if (!W) return null; const S = H.state(); return { pet: W.pet ? W.pet.sprite : null, map: W.mapId, x: W.p.x, y: W.p.y, dir: W.p.dir, moving: W.p.moving || W.path.length > 0 || !!W.goal, dlg: W.dlg ? W.dlg.mode : null, over: W.over ? W.over.kind : null, view: W.view, touch: W.touch, ready: World.ready(WORLD, S, W.mapId), held: World.held(S), heard: Object.keys(World.heard(S, W.mapId)), pre: !!S.pre, progress: World.progress(WORLD, S, W.mapId), cards: (S.cards || []).length }; },
    /* make a decision or pick a road, as the gates and offers do, for whole-journey tests */
    commit(c) { H.commit(c); }, road(r) { H.road(r); },
    /* judge every source here correctly, as a careful reader would */
    solve() { World.solve(WORLD, H.state(), W.mapId); H.state().tut = 1; H.changed(); showGoal(); showKeys(); },
    /* jump beside a thing and use it, or jump into a gate */
    go(id) {
      const e = W.byId[id], p = W.p; if (!e) return false;
      if (e.kind === 'gate') { const t = World.tiles(WORLD, e).find(([x, y]) => World.pathTo(WORLD, W.mapId, W.grid, W.free, x, y)); if (!t) return false; p.x = p.tx = p.fx = t[0]; p.y = p.ty = p.fy = t[1]; openGate(e); return true; }
      const a = World.approach(WORLD, W.mapId, W.grid, { x: p.x, y: p.y }, e); if (!a) return false;
      const end = a.path.length ? a.path[a.path.length - 1] : [p.x, p.y];
      p.x = p.tx = p.fx = end[0]; p.y = p.ty = p.fy = end[1]; p.dir = a.face; W.free = { x: p.x, y: p.y }; interact(e); return true;
    },
    /* where a thing is on the page, for real taps */
    spot(id) { const e = W.byId[id], r = el.canvas.getBoundingClientRect(), cam = camera(W.view), k = r.width / el.canvas.width; return { x: r.left + ((e.x + e.w / 2) * T - cam.x) * k, y: r.top + ((e.y + e.h / 2) * T - cam.y) * k, inView: (e.x + e.w / 2) * T > cam.x && (e.x + e.w / 2) * T < cam.x + el.canvas.width && (e.y + e.h / 2) * T > cam.y && (e.y + e.h / 2) * T < cam.y + el.canvas.height }; },
    /* the keys a player would press to walk up to a thing */
    keysTo(id) {
      const e = W.byId[id], p = W.p; let path, face;
      if (e.kind === 'gate') { const t = World.tiles(WORLD, e)[0]; path = World.pathTo(WORLD, W.mapId, W.grid, { x: p.x, y: p.y }, t[0], t[1]); face = null; }
      else { const a = World.approach(WORLD, W.mapId, W.grid, { x: p.x, y: p.y }, e); if (!a) return null; path = a.path; face = a.face; }
      if (!path) return null;
      const keys = []; let x = p.x, y = p.y;
      for (const [nx, ny] of path) { keys.push(nx < x ? 'ArrowLeft' : nx > x ? 'ArrowRight' : ny < y ? 'ArrowUp' : 'ArrowDown'); x = nx; y = ny; }
      return { keys, face, end: [x, y] };
    },
    /* a picture of the whole place, three screen pixels per art pixel */
    shot(scale) {
      const v = { cols: WORLD.cols, rows: WORLD.rows }, a = Art.mk(v.cols * T, v.rows * T), keep = W.dark; W.dark = null;
      render(a.getContext('2d'), v, { x: 0, y: 0 }); W.dark = keep;
      const k = scale || 3, b = Art.mk(a.width * k, a.height * k), x = b.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(a, 0, 0, b.width, b.height);
      return b.toDataURL('image/png');
    }
  };

  return {
    shell, mount, unmount, stampsHtml, test: TEST ? test : undefined, active: () => !!W, refit() { if (W) { W.sideH = 0; layout(); } },
    /* the page layer uses these for the birth lottery, which happens inside the first place */
    over(kind, html, bare, onClose, label) { if (W) openOver(kind, html, () => { if (onClose) onClose(); endDlg(); }, { bare: !!bare, label }); },
    closeOver() { if (W && W.over) { W.over.since = 0; closeOver(); } },
    refresh() { if (W) { showGoal(); showKeys(); petCheck(); showAct(); W.sideH = 0; layout(); } }
  };
})();

