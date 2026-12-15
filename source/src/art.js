/* Original pixel art, drawn by code at 16 pixels per tile and scaled up with hard edges.
   Nothing in this file is copied or traced from any game. Revision 4 repaints everything: taller people in
   period dress, larger animals, textured ground with cast shadows, regional buildings, and a few real landmarks.
   The pictures are impressions. The teacher notes say which details rest on a source. */
const Art = (function () {
  'use strict';
  const T = 16, OUT = '#1b1422';
  const PW = 16, PH = 26, HY = 8;                 // a person: buffer size, and the row where the head starts
  const HATS = ['turban', 'furcap', 'furhat', 'helmet', 'plume', 'cap', 'band', 'straw', 'hood', 'scarf', 'hair', 'wide', 'boqta'];
  const SPRITES = ['dog', 'camel', 'horse', 'yak', 'donkey', 'huddle', 'argali', 'crates', 'barrel', 'well', 'sign', 'notice', 'grave', 'firepit', 'rock', 'bundle', 'table', 'cairn'];
  const BUILDINGS = ['china', 'stall', 'mud', 'wood', 'church', 'wagon', 'cart', 'tent', 'yurt', 'hut', 'stone', 'ship', 'boat', 'stupa', 'minaret', 'caves'];
  const cache = {};

  /* ---------- small tools ---------- */
  function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function rng(seed) { let x = (seed >>> 0) || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; }
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  function mix(a, b, t) { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
  const lite = (c, t) => mix(c, '#fff6e0', t === undefined ? .25 : t);        // highlights lean warm
  const dark = (c, t) => mix(c, '#140c24', t === undefined ? .25 : t);        // shadows lean violet
  const bright = c => { const v = rgb(c); return (v[0] * 3 + v[1] * 6 + v[2]) / 10 > 150; };
  const R = ctx => (x, y, w, h, c) => { if (w <= 0 || h <= 0) return; ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  /* steady noise: the same picture on every device and every visit */
  function h2(x, y, s) { let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul((s | 0) + 7, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
  function vnoise(x, y, sc, s) {
    const fx = x / sc, fy = y / sc, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const a = h2(x0, y0, s), b = h2(x0 + 1, y0, s), c = h2(x0, y0 + 1, s), d = h2(x0 + 1, y0 + 1, s);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }

  /* a tiny pixel buffer, so shapes can be shaded and outlined before they become a canvas */
  function G(w, h) {
    const a = new Array(w * h).fill(null);
    return { w, h, a,
      set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < w && y < h) a[y * w + x] = c; },
      get(x, y) { return (x >= 0 && y >= 0 && x < w && y < h) ? a[y * w + x] : null; } };
  }
  function rect(g, x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) g.set(x + i, y + j, c); }
  function ell(g, cx, cy, rx, ry, c) {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + .5 - cx) / rx, dy = (y + .5 - cy) / ry; if (dx * dx + dy * dy <= 1) g.set(x, y, c);
    }
  }
  function line(g, x0, y0, x1, y1, wd, c) {
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2) + 1;
    for (let i = 0; i <= n; i++) { const t = i / n; rect(g, Math.round(x0 + (x1 - x0) * t - wd / 2), Math.round(y0 + (y1 - y0) * t - wd / 2), Math.max(1, Math.round(wd)), Math.max(1, Math.round(wd)), c); }
  }
  /* light from the upper left: top and left edges get lighter, bottom and right edges darker */
  function rim(g, up, down) {
    const src = g.a.slice(), U = up === undefined ? .22 : up, D = down === undefined ? .22 : down;
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
      const i = y * g.w + x, c = src[i]; if (!c) continue;
      const top = y === 0 || !src[i - g.w], bot = y === g.h - 1 || !src[i + g.w], lf = x === 0 || !src[i - 1], rt = x === g.w - 1 || !src[i + 1];
      if (top) g.a[i] = lite(c, U); else if (bot) g.a[i] = dark(c, D); else if (rt) g.a[i] = dark(c, D * .6); else if (lf) g.a[i] = lite(c, U * .5);
    }
  }
  /* the underside of a body falls into shade */
  function belly(g, fromY, amt) { for (let y = fromY; y < g.h; y++) for (let x = 0; x < g.w; x++) { const i = y * g.w + x; if (g.a[i]) g.a[i] = dark(g.a[i], amt * Math.min(1, (y - fromY + 1) / 3)); } }
  function toCanvas(g, flip) {
    const c = mk(g.w + 2, g.h + 2), x = c.getContext('2d');
    x.fillStyle = OUT;
    for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) if (g.a[j * g.w + i]) { const px = flip ? g.w - 1 - i : i; x.fillRect(px, j + 1, 3, 1); x.fillRect(px + 1, j, 1, 3); }
    for (let j = 0; j < g.h; j++) for (let i = 0; i < g.w; i++) { const v = g.a[j * g.w + i]; if (v) { x.fillStyle = v; x.fillRect((flip ? g.w - 1 - i : i) + 1, j + 1, 1, 1); } }
    return c;
  }
  /* a dark edge around anything already painted on a canvas */
  function edged(src) {
    const w = src.width, h = src.height, d = src.getContext('2d').getImageData(0, 0, w, h).data;
    const c = mk(w + 2, h + 2), x = c.getContext('2d');
    x.fillStyle = OUT;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (d[(j * w + i) * 4 + 3] > 40) { x.fillRect(i, j + 1, 3, 1); x.fillRect(i + 1, j, 1, 3); }
    x.drawImage(src, 1, 1);
    return c;
  }
  const once = (key, fn) => cache[key] || (cache[key] = fn());

  /* ---------- people ----------
     Robes cross left over right, as Chinese and Mongol robes of the time did. Four cuts of clothing:
     robe, coat (fur trim, for the steppe), armor (rows of small plates), tunic (belted, with hose, for the Italians). */
  const SKIN = { a: '#f0c8a0', b: '#dba777', c: '#b97d50', d: '#8a583a' };
  function hat(g, type, c, hy, hair, view) {
    const L = lite(c, .32), D = dark(c, .3), back = view === 'up';
    if (back && (type === 'hood' || type === 'scarf')) rect(g, 4, hy, 8, 7, c);
    switch (type) {
      case 'turban': rect(g, 4, hy - 3, 8, 1, c); rect(g, 3, hy - 2, 10, 3, c); rect(g, 5, hy - 3, 4, 1, L); rect(g, 4, hy - 2, 2, 1, L);
        g.set(5, hy - 1, D); g.set(7, hy - 2, D); g.set(9, hy - 1, D); g.set(11, hy - 2, D); g.set(6, hy, D); g.set(10, hy, D); rect(g, 12, hy - 1, 1, 2, D);
        if (back) rect(g, 7, hy + 1, 2, 4, c); break;
      case 'furcap': rect(g, 5, hy - 3, 6, 1, c); rect(g, 4, hy - 2, 8, 2, c); rect(g, 5, hy - 3, 3, 1, L); rect(g, 3, hy, 10, 2, lite(c, .5)); for (let x = 3; x <= 12; x += 2) g.set(x, hy + 1, c); g.set(7, hy - 4, '#b8322a'); g.set(8, hy - 4, '#b8322a'); break;
      case 'furhat': rect(g, 4, hy - 4, 8, 1, c); rect(g, 3, hy - 3, 10, 4, c); rect(g, 3, hy + 1, 1, 5, c); rect(g, 12, hy + 1, 1, 5, D); rect(g, 3, hy, 10, 1, lite(c, .45));
        for (let x = 3; x <= 12; x += 2) { g.set(x, hy - 3, L); g.set(x + 1, hy - 1, L); } rect(g, 12, hy - 3, 1, 3, D); break;
      case 'helmet': case 'plume': rect(g, 6, hy - 4, 4, 1, c); rect(g, 5, hy - 3, 6, 1, c); rect(g, 4, hy - 2, 8, 2, c); rect(g, 3, hy, 10, 1, D); rect(g, 5, hy - 3, 2, 2, lite(c, .6)); rect(g, 10, hy - 2, 2, 2, D);
        rect(g, 3, hy + 1, 1, 6, D); rect(g, 12, hy + 1, 1, 6, dark(c, .45)); g.set(7, hy - 5, c); g.set(8, hy - 5, c);
        if (type === 'plume') { rect(g, 7, hy - 8, 2, 3, '#d8342a'); g.set(9, hy - 7, '#d8342a'); g.set(6, hy - 6, '#a8241e'); } break;
      case 'cap': rect(g, 5, hy - 3, 6, 1, c); rect(g, 4, hy - 2, 8, 2, c); rect(g, 4, hy, 8, 1, D); rect(g, 5, hy - 3, 3, 1, L); g.set(11, hy - 2, D); g.set(11, hy - 1, D); break;
      case 'band': rect(g, 4, hy - 2, 8, 2, hair); rect(g, 6, hy - 4, 4, 2, hair); g.set(7, hy - 4, lite(hair, .2)); rect(g, 4, hy, 8, 1, c); g.set(4, hy + 1, hair); g.set(11, hy + 1, hair); if (back) rect(g, 4, hy + 1, 8, 4, hair); break;
      case 'straw': g.set(7, hy - 4, c); g.set(8, hy - 4, c); rect(g, 6, hy - 3, 4, 1, c); rect(g, 4, hy - 2, 8, 1, c); rect(g, 2, hy - 1, 12, 1, c); rect(g, 1, hy, 14, 1, D);
        rect(g, 6, hy - 3, 2, 1, L); for (let x = 3; x <= 12; x += 3) g.set(x, hy - 1, D); break;
      case 'hood': rect(g, 4, hy - 2, 8, 2, c); rect(g, 3, hy - 1, 1, 9, c); rect(g, 12, hy - 1, 1, 9, D); rect(g, 4, hy, 8, 1, D); rect(g, 5, hy - 2, 3, 1, L); break;
      case 'scarf': rect(g, 4, hy - 2, 8, 2, c); rect(g, 3, hy - 1, 10, 2, c); rect(g, 3, hy + 1, 1, 7, c); rect(g, 12, hy + 1, 1, 7, D); rect(g, 5, hy - 2, 4, 1, L); if (!back && view !== 'side') rect(g, 5, hy + 7, 6, 1, c); break;
      case 'hair': rect(g, 4, hy - 2, 8, 2, c); rect(g, 3, hy - 1, 10, 2, c); rect(g, 3, hy + 1, 1, 3, c); rect(g, 12, hy + 1, 1, 3, D); rect(g, 5, hy - 2, 3, 1, L); if (back) rect(g, 4, hy + 1, 8, 5, c); break;
      case 'wide': rect(g, 5, hy - 4, 6, 3, c); rect(g, 5, hy - 4, 3, 1, L); rect(g, 5, hy - 2, 6, 1, D); rect(g, 2, hy - 1, 12, 1, c); rect(g, 3, hy, 10, 1, D); break;
      case 'boqta': rect(g, 4, hy - 2, 8, 2, c); rect(g, 6, hy - 7, 4, 5, c); rect(g, 5, hy - 8, 6, 1, '#e8b93a'); rect(g, 6, hy - 5, 4, 1, '#e8b93a'); rect(g, 6, hy - 7, 1, 2, L); rect(g, 9, hy - 7, 1, 5, D); rect(g, 4, hy, 8, 1, '#e8b93a'); break;
    }
  }
  function paintPerson(look, view, frame, blink) {
    const g = G(PW, PH);
    const skin = SKIN[look.skin] || SKIN.b, skinD = dark(skin, .2);
    const cloth = look.cloth, cD = dark(cloth, .26), cDD = dark(cloth, .46), cL = lite(cloth, .22), trim = look.trim || lite(cloth, .55), sleeve = dark(cloth, .13);
    const hair = look.hat === 'hair' ? look.hatC : (look.beard && !bright(look.beard) ? look.beard : '#2b1d14');
    const style = look.style || (look.hat === 'helmet' || look.hat === 'plume' ? 'armor' : look.hat === 'furcap' || look.hat === 'furhat' ? 'coat' : 'robe');
    const eye = '#22161a', fur = '#e6dac2', plate = mix(cloth, '#b9c0c8', .55), plateD = dark(plate, .3), plateL = lite(plate, .4), belt = '#3a2a1e';
    const boots = style === 'tunic' ? '#4a2f22' : '#33241c', legC = style === 'tunic' ? (look.hose || dark(cloth, .5)) : style === 'coat' ? '#5a4632' : boots;
    const small = !!look.small, hy = HY + (small ? 4 : 0), by = hy + 7, bh = small ? 5 : 9, fy = by + bh, f1 = frame === 1, f2 = frame === 2;
    const hem = small || style === 'robe' ? bh : style === 'tunic' ? 6 : 7;          // rows of cloth below the shoulders; legs show under it
    const al = small ? 3 : 4, sash = look.sash || cDD;
    if (view === 'side') {
      const legTop = by + hem, legH = fy + 2 - legTop;
      if (f1) { rect(g, 5, legTop, 2, legH, legC); rect(g, 9, legTop, 2, legH - 1, legC); rect(g, 4, fy, 3, 2, boots); rect(g, 9, fy - 1, 3, 2, boots); }
      else { rect(g, 7, legTop, 2, legH, legC); rect(g, 6, fy, 4, 2, boots); g.set(5, fy + 1, boots); }
      rect(g, 6, by, 5, Math.min(5, hem), cloth); if (hem > 5) rect(g, 5, by + 5, 6, hem - 5, cloth);
      if (f1 && style === 'robe' && !small) rect(g, 4, fy - 2, 8, 2, cloth);
      rect(g, 10, by, 1, Math.min(5, hem), cD); if (hem > 5) { rect(g, 10, by + 5, 1, hem - 5, cD); rect(g, 5, by + 5, 1, hem - 5, cL); rect(g, f1 && style === 'robe' && !small ? 4 : 5, by + hem - 1, f1 && style === 'robe' && !small ? 8 : 6, 1, cD); }
      rect(g, 6, by, 1, Math.min(4, hem), cL);
      if (style === 'armor') { for (let y = by + 1; y < by + hem; y++) rect(g, y < by + 5 ? 6 : 5, y, y < by + 5 ? 5 : 6, 1, (y - by) % 2 ? plate : plateD); rect(g, 6, by, 5, 1, plateL); if (!small) rect(g, 6, by + 4, 5, 1, belt); }
      else if (!small) rect(g, 6, by + 4, 5, 1, style === 'tunic' || style === 'coat' ? belt : sash);
      if (style === 'coat') { rect(g, 6, by, 5, 1, fur); if (hem > 5) rect(g, 5, by + hem - 1, 6, 1, fur); }
      const ax = f1 ? 6 : f2 ? 8 : 7;
      rect(g, ax, by + 1, 2, al, style === 'armor' ? plateD : sleeve); rect(g, ax + 1, by + 1, 1, al, style === 'armor' ? dark(plateD, .2) : cD); rect(g, ax, by + 1 + al, 2, 1, skin); if (style === 'coat') rect(g, ax, by + al, 2, 1, fur);
      rect(g, 4, hy, 8, 7, skin); g.set(4, hy, null); g.set(11, hy, null); g.set(4, hy + 6, null); g.set(11, hy + 6, null);
      g.set(3, hy + 3, skin); g.set(3, hy + 4, skinD); rect(g, 5, hy + 6, 6, 1, skinD);
      rect(g, 9, hy, 3, 6, hair); g.set(11, hy, null); g.set(8, hy + 3, skinD);
      if (blink) g.set(5, hy + 4, skinD); else rect(g, 5, hy + 3, 1, 2, eye);
      if (look.beard) { rect(g, 4, hy + 5, 4, 2, look.beard); if (!small) rect(g, 4, hy + 7, 3, 1, look.beard); }
      hat(g, look.hat, look.hatC, hy, hair, 'side');
      return g;
    }
    const la = f1 ? -1 : f2 ? 1 : 0, lL = f2 ? 1 : 0, rL = f1 ? 1 : 0, bootH = (style === 'coat' || style === 'armor') && !small ? 3 : 2;
    /* legs and boots first; the lifted foot rises a pixel */
    rect(g, 5, by + hem, 2, fy + 2 - by - hem - lL, legC); rect(g, 9, by + hem, 2, fy + 2 - by - hem - rL, legC);
    rect(g, 5, fy + 2 - bootH - lL, 2, bootH, boots); rect(g, 9, fy + 2 - bootH - rL, 2, bootH, boots);
    if (view === 'down') { g.set(4, fy + 1 - lL, boots); g.set(11, fy + 1 - rL, boots); }
    /* shoulders, chest, and the skirt of the robe */
    rect(g, 3, by, 10, 1, cloth); rect(g, 5, by + 1, 6, Math.min(4, hem - 1), cloth);
    if (hem > 5) { rect(g, 4, by + 5, 8, hem - 5, cloth); rect(g, 4, by + 5, 1, hem - 5, cL); rect(g, 11, by + 5, 1, hem - 5, cD); rect(g, 4, by + hem - 1, 8, 1, cD); if (style === 'robe') rect(g, 6, by + 5, 1, hem - 6, cD); }
    g.set(3, by, cL); g.set(12, by, cD);
    if (style === 'armor') {
      for (let y = by + 1; y < by + hem; y++) rect(g, y < by + 5 ? 5 : 4, y, y < by + 5 ? 6 : 8, 1, (y - by) % 2 ? plate : plateD);
      rect(g, 2, by, 4, 2, plate); rect(g, 10, by, 4, 2, plateD); rect(g, 2, by, 4, 1, plateL); rect(g, 6, by, 4, 1, plate); if (!small) { rect(g, 5, by + 4, 6, 1, belt); g.set(7, by + 4, '#e8b93a'); }
      for (let x = 5; x <= 10; x += 2) g.set(x, by + 2, plateL);
    } else if (view === 'down') {
      g.set(7, by, skinD); g.set(8, by, skinD);
      if (style === 'tunic') { g.set(6, by, trim); g.set(9, by, trim); rect(g, 7, by + 1, 2, 1, trim); }
      else { g.set(9, by, trim); g.set(8, by + 1, trim); g.set(7, by + 2, trim); g.set(6, by + 3, trim); g.set(6, by, cD); }
    }
    if (style !== 'armor' && !small) { rect(g, 5, by + 4, 6, 1, style === 'robe' ? sash : belt); if (view === 'down') g.set(style === 'robe' ? 6 : 8, by + 4, style === 'robe' ? trim : '#e8b93a'); }
    if (style === 'coat') { if (view === 'down') { g.set(9, by, fur); g.set(8, by + 1, fur); g.set(7, by + 2, fur); g.set(6, by, fur); } else rect(g, 5, by, 6, 1, fur); if (hem > 5) rect(g, 4, by + hem - 1, 8, 1, fur); }
    if (style === 'tunic' && hem > 5) rect(g, 4, by + 5, 8, 1, cD);
    /* arms swing against the legs */
    const sl = style === 'armor' ? plate : sleeve;
    rect(g, 3, by + 1, 2, al + la, sl); rect(g, 3, by + 1, 1, al + la, style === 'armor' ? plateL : cloth); rect(g, 3, by + 1 + al + la, 2, 1, skin);
    rect(g, 11, by + 1, 2, al - la, sl); rect(g, 12, by + 1, 1, al - la, style === 'armor' ? plateD : cD); rect(g, 11, by + 1 + al - la, 2, 1, skinD);
    if (style === 'coat') { rect(g, 3, by + al + la, 2, 1, fur); rect(g, 11, by + al - la, 2, 1, fur); }
    /* the head */
    rect(g, 4, hy, 8, 7, skin); g.set(4, hy, null); g.set(11, hy, null); g.set(4, hy + 6, null); g.set(11, hy + 6, null);
    if (view === 'down') {
      g.set(3, hy + 3, skin); g.set(12, hy + 3, skinD); rect(g, 11, hy + 1, 1, 5, skinD); rect(g, 5, hy + 6, 6, 1, skinD);
      if (blink) { g.set(6, hy + 4, skinD); g.set(9, hy + 4, skinD); } else { rect(g, 6, hy + 3, 1, 2, eye); rect(g, 9, hy + 3, 1, 2, eye); }
      if (look.beard) { rect(g, 5, hy + 5, 6, 2, look.beard); g.set(4, hy + 4, look.beard); g.set(11, hy + 4, look.beard); g.set(7, hy + 5, dark(look.beard, .3)); g.set(8, hy + 5, dark(look.beard, .3)); if (!small) rect(g, 6, hy + 7, 4, 1, look.beard); }
      else { g.set(7, hy + 5, skinD); g.set(8, hy + 5, skinD); }
      if (['cap', 'band', 'wide', 'straw', 'furcap'].includes(look.hat)) { g.set(4, hy + 1, hair); g.set(11, hy + 1, hair); g.set(4, hy + 2, hair); }
    } else { rect(g, 4, hy, 8, 6, hair); g.set(4, hy, null); g.set(11, hy, null); g.set(3, hy + 3, skinD); g.set(12, hy + 3, skinD); rect(g, 6, hy + 6, 4, 1, skinD); }
    hat(g, look.hat, look.hatC, hy, hair, view);
    return g;
  }
  /* dir: up, down, left, right. frame: 0 standing, 1 and 2 walking. */
  function person(look, dir, frame, blink) {
    const key = ['p', look.hat, look.hatC, look.cloth, look.skin, look.beard || '', look.style || '', look.trim || '', look.small ? 1 : 0, dir, frame, blink ? 1 : 0].join('|');
    return once(key, () => toCanvas(paintPerson(look, dir === 'left' || dir === 'right' ? 'side' : dir, frame, blink), dir === 'right'));
  }
  /* head and shoulders, for the talk box */
  function portrait(look) {
    return once('face|' + [look.hat, look.hatC, look.cloth, look.skin, look.beard || '', look.style || '', look.small ? 1 : 0].join('|'), () => {
      const src = person(look, 'down', 0, false), top = look.small ? 7 : look.hat === 'plume' || look.hat === 'boqta' ? 0 : 3, c = mk(18, 18), x = c.getContext('2d');
      x.drawImage(src, 0, top, 18, 18, 0, 0, 18, 18); return c;
    });
  }

  /* ---------- animals (all face left; the caller may flip them) ---------- */
  function fur(g, pts, c) { for (const [x, y] of pts) g.set(x, y, c); }
  /* The two-humped Bactrian camel carried most loads on the eastern roads. */
  function camelG(headDown) {
    const g = G(34, 24), c = '#c69a5e', dk = '#a17a44', sh = '#8a6436', hoof = '#4e3822';
    for (const [x, far] of [[9, 0], [12, 1], [23, 0], [26, 1]]) { rect(g, x, 14, 2, 8, far ? dk : c); g.set(x - 1, 18, far ? dk : c); rect(g, x - 1, 22, 3, 1, hoof); }
    ell(g, 18, 12, 10.4, 4.6, c);
    ell(g, 13.6, 6.8, 3.3, 4.2, c); ell(g, 21.6, 6.8, 3.3, 4.2, c);
    if (headDown) { line(g, 9, 12, 5.5, 18, 3.4, c); ell(g, 4.4, 20.2, 3.3, 2.1, c); rect(g, 0, 21, 3, 2, c); g.set(6, 18, c); }
    else { line(g, 9, 10.5, 5.6, 4.6, 3.4, c); ell(g, 4.6, 3, 3.3, 2.2, c); rect(g, 0, 3, 3, 3, c); g.set(6, 0, c); g.set(7, 1, dk); }
    line(g, 28.6, 10, 30, 15, 1.4, dk); g.set(30, 16, sh);
    rim(g, .2, .2); belly(g, 14, .18);
    /* the winter coat: shaggy humps, throat, and upper legs */
    fur(g, [[12, 3], [14, 2], [15, 3], [20, 3], [22, 2], [23, 3], [13, 4], [21, 4]], sh);
    if (headDown) fur(g, [[9, 14], [8, 16], [9, 17], [7, 18]], sh); else fur(g, [[9, 8], [8, 9], [9, 10], [8, 11], [7, 7], [9, 12], [8, 13]], sh);
    fur(g, [[8, 14], [9, 15], [10, 14], [11, 15], [12, 14], [13, 15], [22, 14], [23, 15], [25, 15], [26, 14]], sh);
    if (headDown) { g.set(3, 20, '#22161a'); g.set(1, 22, sh); } else { g.set(3, 2, '#22161a'); g.set(1, 5, sh); g.set(0, 4, sh); }
    /* the load: a saddle frame between the humps, a patterned cloth, and a tied bale on the flank */
    rect(g, 15, 4, 5, 3, '#7a5632'); rect(g, 15, 4, 5, 1, '#9a7446');
    rect(g, 13, 7, 9, 3, '#a8342c'); rect(g, 13, 7, 9, 1, '#cf5a48'); for (let x = 14; x < 22; x += 2) g.set(x, 8, '#e8b93a'); rect(g, 13, 9, 9, 1, '#e8b93a');
    rect(g, 12, 10, 11, 5, '#d9c9a2'); rect(g, 12, 10, 11, 1, '#efe2c0'); rect(g, 12, 14, 11, 1, '#b5a47c'); rect(g, 22, 11, 1, 3, '#b5a47c');
    rect(g, 15, 10, 1, 5, '#6b4a2b'); rect(g, 19, 10, 1, 5, '#6b4a2b'); rect(g, 12, 12, 11, 1, '#8a6a42');
    if (!headDown) { g.set(8, 13, '#e8b93a'); g.set(8, 14, '#b88a26'); }
    return g;
  }
  /* The steppe horse was small and tough, with a thick neck and a short back. */
  function horseG() {
    const g = G(32, 24), c = '#9a6a3c', dk = '#7a5028', mane = '#2a1a12';
    for (const [x, far] of [[9, 0], [12, 1], [22, 0], [25, 1]]) { rect(g, x, 14, 2, 8, far ? dk : c); rect(g, x, 20, 2, 2, far ? '#3a2616' : '#4a3020'); rect(g, x - (x < 15 ? 1 : 0), 22, 3, 1, '#1e1410'); }
    ell(g, 17.5, 11.6, 9.4, 4.5, c);
    line(g, 10.4, 10.5, 6.6, 5.4, 4.6, c);
    ell(g, 4.8, 5.2, 3.4, 2.5, c); rect(g, 0, 5, 3, 3, c); g.set(6, 1, c); g.set(6, 2, c); g.set(7, 2, dk);
    rim(g, .2, .22); belly(g, 13, .16);
    rect(g, 0, 7, 2, 1, '#c9a68a'); g.set(3, 4, '#1a1010'); g.set(0, 6, '#3a2616');
    line(g, 7.4, 1.6, 12, 8, 2.2, mane); g.set(5, 2, mane); g.set(4, 3, mane); g.set(8, 5, mane); g.set(9, 7, mane);
    line(g, 27, 9, 29.6, 16, 2.4, mane); g.set(29, 18, mane); g.set(30, 17, mane);
    rect(g, 3, 5, 1, 3, '#5a2a22'); g.set(4, 7, '#5a2a22'); line(g, 4, 7, 10, 9, 1, '#5a2a22');
    rect(g, 13, 8, 8, 4, '#2c5fa8'); rect(g, 13, 8, 8, 1, '#5b8fd0'); rect(g, 13, 11, 8, 1, '#e8b93a'); g.set(15, 9, '#e8b93a'); g.set(18, 9, '#e8b93a');
    rect(g, 14, 6, 6, 2, '#6b4226'); g.set(14, 5, '#8a5a34'); g.set(19, 5, '#8a5a34'); g.set(20, 6, '#4f3018');
    rect(g, 16, 12, 1, 3, '#3a2a1e'); rect(g, 15, 15, 3, 1, '#b9c0c8');
    return g;
  }
  function yakG() {
    const g = G(32, 24), c = '#43342c', dk = '#2c211c', lt = '#5e4c40', horn = '#ece4d2';
    for (const x of [9, 12, 22, 25]) { rect(g, x, 16, 2, 6, dk); rect(g, x, 22, 2, 1, '#15100e'); }
    ell(g, 18, 11.4, 10.6, 5.6, c); ell(g, 12.4, 7.6, 5, 4, c);
    ell(g, 5.6, 12, 3.8, 3.5, c);
    line(g, 29, 9.5, 30.4, 16, 2.6, dk); rect(g, 29, 16, 3, 3, c);
    rim(g, .16, .2);
    for (let x = 7; x <= 28; x++) { const d = 3 + ((x * 7) % 4); rect(g, x, 15, 1, d, (x % 3) ? c : dk); g.set(x, 15 + d, dk); }
    fur(g, [[10, 5], [12, 4], [14, 5], [16, 6], [19, 6], [22, 6], [9, 8], [13, 9], [17, 9], [21, 10], [25, 9]], lt);
    rect(g, 1, 13, 3, 2, '#7a665a'); g.set(1, 14, '#2a1a1a'); g.set(5, 11, '#e8dcc8'); g.set(6, 11, '#1a1010');
    line(g, 4, 9, 2, 6.4, 1, horn); g.set(2, 5, horn); g.set(3, 4, horn); line(g, 8, 8.6, 9.6, 6, 1, horn); g.set(10, 5, '#cfc6b2');
    rect(g, 14, 3, 10, 4, '#a4161a'); rect(g, 14, 3, 10, 1, '#cf4a3a'); rect(g, 14, 6, 10, 1, '#e8b93a'); for (let x = 15; x < 24; x += 3) g.set(x, 4, '#e8b93a');
    rect(g, 16, 0, 6, 3, '#c9a678'); rect(g, 16, 0, 6, 1, '#e3c79a'); rect(g, 18, 0, 1, 3, '#6b4a2b');
    return g;
  }
  function donkeyG() {
    const g = G(22, 18), c = '#9b948b', dk = '#7c766e';
    for (const [x, far] of [[6, 0], [8, 1], [14, 0], [16, 1]]) { rect(g, x, 11, 1, 6, far ? dk : c); g.set(x, 17, '#2a2420'); }
    ell(g, 11.5, 9.4, 6.2, 3.1, c);
    line(g, 6.6, 8.4, 4.6, 5.4, 2.6, c); ell(g, 3.5, 5, 2.6, 1.9, c);
    rect(g, 4, 0, 1, 4, c); rect(g, 6, 1, 1, 3, dk);
    line(g, 18, 8.4, 19.4, 12.6, 1, dk); g.set(19, 13, '#3a342e');
    rim(g, .2, .2); belly(g, 10, .14);
    rect(g, 0, 5, 2, 2, '#ddd6ca'); g.set(3, 4, '#1a1010'); rect(g, 7, 11, 8, 1, '#c9c2b6'); line(g, 6, 4, 9, 7, 1, '#5a544c');
    rect(g, 8, 4, 8, 5, '#b08a5a'); rect(g, 8, 4, 8, 1, '#cfa873'); for (let x = 9; x < 16; x += 2) rect(g, x, 5, 1, 4, '#8a683e'); rect(g, 8, 8, 8, 1, '#6b4a2b');
    rect(g, 9, 2, 4, 2, '#8e3b46'); rect(g, 13, 1, 3, 3, '#e3d3b0'); g.set(13, 1, '#f5ead0');
    return g;
  }
  /* The great wild sheep of the Pamir. Marco Polo wrote about its horns, and it now carries his name. */
  function argaliG() {
    const g = G(24, 20), c = '#b89a72', dk = '#8f744e', horn = '#e6dab8', hd = '#a8986e';
    for (const [x, far] of [[10, 0], [12, 1], [17, 0], [19, 1]]) { rect(g, x, 13, 1, 6, far ? dk : '#d8ccb4'); g.set(x, 19, '#2a2018'); }
    ell(g, 14.5, 11, 6.2, 3.4, c); line(g, 9.4, 10.4, 6.6, 7.6, 3.2, c); ell(g, 4.6, 8.4, 2.6, 2.1, c); rect(g, 1, 9, 2, 2, c);
    rect(g, 20, 9, 2, 3, '#efe6d2');
    rim(g, .2, .2);
    rect(g, 10, 13, 9, 1, '#efe6d2'); rect(g, 7, 10, 2, 3, '#efe6d2'); g.set(4, 8, '#1a1010'); g.set(1, 10, '#3a2a1e');
    /* one heavy horn that curls back, down, and forward again */
    for (let y = 0; y < 10; y++) for (let x = 3; x < 14; x++) { const d = Math.hypot(x + .5 - 8.5, y + .5 - 5.2); if (d <= 4.6 && d > 2.2 && !(x < 6 && y > 5)) g.set(x, y, (Math.round(Math.atan2(y - 5.2, x - 8.5) * 2.6) % 2) ? hd : horn); }
    g.set(8, 5, '#6b5a3e'); g.set(9, 5, '#6b5a3e'); g.set(8, 4, '#8f744e'); g.set(5, 9, horn); g.set(4, 10, hd);
    return g;
  }

  /* A big herding dog of the steppe, original to this game. frame 0 tail up, 1 tail down (tired). */
  function dogG(frame) {
    const g = G(16, 12), c = '#8a6a4a', dk = '#6a4e34', lt = '#b8946a', tired = frame === 2;
    for (const [x, far] of [[4, 0], [6, 1], [11, 0], [13, 1]]) { rect(g, x, 8, 1, 3, far ? dk : c); g.set(x, 11, '#2a1e16'); }
    ell(g, 9, 6.6, 5, 2.6, c); ell(g, 3.6, tired ? 5.6 : 4.2, 2.6, 2.2, c); rect(g, 0, tired ? 6 : 4, 2, 2, c);
    rect(g, 3, tired ? 3 : 1, 2, 2, dk); g.set(5, tired ? 3 : 2, dk);
    rim(g, .22, .2);
    g.set(0, tired ? 6 : 4, '#1a1010'); g.set(3, tired ? 5 : 3, '#1a1010'); rect(g, 6, 5, 6, 1, lt); rect(g, 5, 8, 3, 1, '#e6d8c0');
    if (frame === 0) { g.set(14, 4, c); g.set(15, 3, c); g.set(15, 2, lt); } else { g.set(14, 7, c); g.set(15, 8, c); g.set(15, 9, dk); }
    rect(g, 4, tired ? 7 : 6, 3, 1, '#b8322a');
    return g;
  }

  /* ---------- things ---------- */
  const THINGS = {
    /* wrapped bales, a chest, and one bolt of silk that shows its color */
    crates() { const g = G(16, 18);
      rect(g, 0, 9, 10, 8, '#d7c7a0'); rect(g, 0, 9, 10, 1, '#efe2c0'); rect(g, 0, 16, 10, 1, '#a8976e'); rect(g, 9, 10, 1, 6, '#b5a47c'); rect(g, 3, 9, 1, 8, '#7a5a36'); rect(g, 7, 9, 1, 8, '#7a5a36'); rect(g, 0, 12, 10, 1, '#8a6a42');
      rect(g, 8, 3, 8, 7, '#a9763f'); rect(g, 8, 3, 8, 1, '#cf9c5c'); rect(g, 8, 9, 8, 1, '#7a5228'); rect(g, 15, 4, 1, 5, '#80582c'); rect(g, 8, 6, 8, 1, '#5e3d1c'); g.set(11, 6, '#e8b93a'); g.set(12, 6, '#e8b93a'); g.set(11, 7, '#b88a26');
      rect(g, 10, 11, 6, 6, '#c9a066'); rect(g, 10, 11, 6, 1, '#e3bf86'); rect(g, 10, 16, 6, 1, '#9a7440'); rect(g, 12, 11, 1, 6, '#7a5a36');
      rect(g, 1, 5, 7, 4, '#c2255c'); rect(g, 1, 5, 7, 1, '#f06595'); rect(g, 1, 8, 7, 1, '#8f1a44'); g.set(0, 6, '#f8d7e3'); g.set(0, 7, '#e0b4c4'); g.set(3, 6, '#e64980'); g.set(6, 7, '#e64980');
      return g; },
    /* a barrel with wooden hoops and a tall clay jar */
    barrel() { const g = G(16, 18);
      rect(g, 1, 5, 9, 12, '#9a6a3a'); rect(g, 0, 7, 11, 8, '#9a6a3a'); ell(g, 5.5, 5.4, 4.4, 1.8, '#c79558'); ell(g, 5.5, 5.4, 3, 1, '#7d5428');
      for (const x of [2, 4, 7, 9]) rect(g, x, 7, 1, 9, '#7d5428'); rect(g, 0, 8, 11, 1, '#4a3320'); rect(g, 0, 13, 11, 1, '#4a3320'); rect(g, 1, 16, 9, 1, '#5e3d1c'); rect(g, 0, 9, 1, 4, '#c79558');
      ell(g, 13, 12.5, 2.6, 4.2, '#b5673a'); rect(g, 12, 6, 2, 3, '#b5673a'); rect(g, 11, 5, 4, 1, '#d48a56'); g.set(11, 8, '#8a4a26'); g.set(14, 8, '#8a4a26'); g.set(12, 11, '#d48a56'); g.set(12, 12, '#d48a56'); rect(g, 11, 14, 4, 1, '#8a4a26');
      return g; },
    well() { const g = G(18, 20);
      rect(g, 2, 2, 2, 12, '#7a5a36'); rect(g, 14, 2, 2, 12, '#7a5a36'); rect(g, 2, 2, 1, 12, '#9a7446'); rect(g, 1, 0, 16, 2, '#8f6a40'); rect(g, 1, 0, 16, 1, '#b08a58');
      rect(g, 5, 3, 8, 2, '#a07a4a'); rect(g, 5, 3, 8, 1, '#c49a62'); g.set(16, 4, '#5e4428'); g.set(17, 4, '#5e4428'); g.set(17, 5, '#5e4428');
      rect(g, 9, 5, 1, 5, '#e3d3a8'); rect(g, 8, 9, 3, 3, '#7a5632'); rect(g, 8, 9, 3, 1, '#9a7446');
      ell(g, 9, 14.5, 8, 4.6, '#a9a7b4'); ell(g, 9, 13.6, 5.6, 2.7, '#1b3a5c'); rect(g, 6, 13, 3, 1, '#5d9bd1'); g.set(10, 14, '#3f76ad');
      for (const x of [2, 6, 10, 14]) rect(g, x, 16, 1, 2, '#7d7b88'); rect(g, 2, 18, 14, 1, '#6d6b78'); rect(g, 1, 12, 1, 4, '#c9c7d2');
      return g; },
    sign() { const g = G(16, 18);
      rect(g, 7, 8, 2, 9, '#7a5a36'); rect(g, 7, 8, 1, 9, '#9a7446'); rect(g, 5, 16, 6, 1, '#5e4428');
      rect(g, 1, 1, 13, 4, '#d2a569'); rect(g, 14, 2, 1, 2, '#d2a569'); g.set(15, 2, '#d2a569'); rect(g, 1, 1, 13, 1, '#ecc88e'); rect(g, 1, 4, 13, 1, '#9a7440'); rect(g, 3, 2, 8, 1, '#5a3d22');
      rect(g, 2, 6, 13, 4, '#c79a5e'); rect(g, 1, 7, 1, 2, '#c79a5e'); g.set(0, 7, '#c79a5e'); rect(g, 2, 6, 13, 1, '#e3bd84'); rect(g, 2, 9, 13, 1, '#8f6a3a'); rect(g, 5, 7, 7, 1, '#5a3d22');
      return g; },
    notice() { const g = G(16, 18);
      rect(g, 2, 9, 2, 8, '#7a5a36'); rect(g, 12, 9, 2, 8, '#7a5a36'); rect(g, 0, 0, 16, 11, '#8f6a40'); rect(g, 0, 0, 16, 1, '#b08a58'); rect(g, 0, 10, 16, 1, '#6b4a2b');
      rect(g, 2, 2, 12, 7, '#ece0b4'); rect(g, 2, 2, 12, 1, '#f8f0cf'); for (const [y, w] of [[3, 9], [5, 10], [7, 5]]) rect(g, 3, y, w, 1, '#5a4c36');
      rect(g, 10, 6, 3, 2, '#b8322a'); g.set(11, 6, '#e0584a'); g.set(13, 8, '#c9b77c'); g.set(2, 8, '#c9b77c');
      return g; },
    /* a river stone with a cross cut into it, like the grave markers found near the lake */
    grave() { const g = G(16, 16);
      ell(g, 8, 13.6, 7, 2, '#7a6248'); ell(g, 8, 8.6, 5.6, 6.2, '#a9a49c'); ell(g, 6.8, 7, 3.4, 4, '#bdb8b0'); rect(g, 3, 13, 10, 1, '#8a857c');
      rect(g, 7, 4, 2, 8, '#56524c'); rect(g, 5, 6, 6, 2, '#56524c'); g.set(8, 5, '#6e6a64'); g.set(8, 9, '#6e6a64');
      g.set(12, 11, '#8a857c'); g.set(4, 12, '#6b8a4a'); g.set(12, 13, '#6b8a4a'); g.set(3, 13, '#6b8a4a');
      return g; },
    rock() { const g = G(16, 16); ell(g, 8, 11.4, 7, 3.8, '#958c80'); ell(g, 7, 10, 5.2, 2.6, '#b6ad9f'); ell(g, 5.6, 9.2, 2.4, 1, '#cfc7ba'); rect(g, 3, 14, 10, 1, '#746c62'); g.set(11, 12, '#746c62'); g.set(12, 11, '#857c70'); return g; },
    /* rolls of felt, tied for the road */
    bundle() { const g = G(16, 18);
      rect(g, 2, 9, 12, 8, '#a8845a'); rect(g, 1, 11, 14, 5, '#a8845a'); rect(g, 2, 9, 12, 1, '#c49f72'); rect(g, 2, 16, 12, 1, '#7d5f3c'); rect(g, 5, 9, 1, 8, '#5e4428'); rect(g, 10, 9, 1, 8, '#5e4428');
      for (const x of [1, 6, 11]) { rect(g, x, 3, 4, 6, '#e8e2d2'); rect(g, x, 3, 4, 1, '#ffffff'); rect(g, x, 8, 4, 1, '#bdb6a4'); g.set(x + 1, 5, '#a8a190'); g.set(x + 2, 5, '#cfc8b6'); g.set(x + 2, 6, '#a8a190'); g.set(x + 3, 4, '#cfc8b6'); }
      return g; },
    /* a writing table: paper, a brush, an ink stone, and a small scale for silver */
    table() { const g = G(18, 18);
      rect(g, 2, 14, 2, 4, '#5e3d1c'); rect(g, 14, 14, 2, 4, '#5e3d1c'); rect(g, 0, 7, 18, 7, '#a87945'); rect(g, 0, 7, 18, 1, '#cfa063'); rect(g, 0, 13, 18, 1, '#7d552c'); for (const x of [5, 11]) rect(g, x, 8, 1, 5, '#96683a');
      rect(g, 2, 8, 6, 4, '#f1ead6'); rect(g, 3, 9, 4, 1, '#8a8474'); rect(g, 3, 10, 3, 1, '#8a8474'); rect(g, 9, 9, 2, 2, '#22252b'); g.set(9, 9, '#3f444d'); line(g, 8, 6, 10, 8, 1, '#6b4a2b');
      rect(g, 14, 3, 1, 5, '#b9c0c8'); rect(g, 12, 3, 5, 1, '#b9c0c8'); rect(g, 12, 4, 1, 2, '#8a9098'); rect(g, 16, 4, 1, 2, '#8a9098'); rect(g, 11, 6, 3, 1, '#e8b93a'); rect(g, 15, 6, 3, 1, '#e8b93a');
      return g; },
    firepit(f) { const g = G(16, 18);
      ell(g, 8, 13.6, 7, 3.6, '#8a8690'); ell(g, 8, 13.2, 5, 2.3, '#33241e'); for (const [x, y] of [[2, 13], [5, 16], [10, 16], [13, 13], [4, 11], [11, 11]]) g.set(x, y, '#a9a5b0');
      line(g, 5, 14, 11, 12, 1.4, '#6b4a2b'); line(g, 5, 12, 11, 14, 1.4, '#553519');
      const h = f ? 8 : 7; rect(g, 7, 13 - h, 2, h, '#ff8a1c'); rect(g, 6, 15 - h, 4, h - 3, '#ff8a1c'); rect(g, 5, 17 - h, 6, h - 6, '#f0641a'); rect(g, 7, 15 - h, 2, h - 3, '#ffe84a'); g.set(f ? 6 : 9, 13 - h, '#ff8a1c'); g.set(f ? 10 : 5, 10, '#ffb84a'); g.set(8, f ? 3 : 4, '#ffd76a');
      return g; },
    /* a heap of stones and wild sheep horns: a waymark on a mountain road */
    cairn() { const g = G(22, 20), horn = '#e6dab8', hd = '#a8986e';
      ell(g, 11, 16.4, 10, 3.4, '#7f8898'); ell(g, 11, 14, 7.4, 3.2, '#99a2b2'); ell(g, 10.4, 12, 4.6, 2.4, '#b4bccb');
      for (const [x, y] of [[4, 16], [9, 17], [15, 15], [7, 13], [13, 14], [18, 17], [11, 12]]) { g.set(x, y, '#636c7e'); g.set(x + 1, y, '#636c7e'); } rect(g, 3, 19, 16, 1, '#636c7e');
      for (const fl of [0, 1]) { const X = x => fl ? 21 - x : x;
        for (const [x0, y0, x1, y1] of [[8, 10, 4.5, 7.5], [4.5, 7.5, 3.5, 4], [3.5, 4, 6, 1.5], [6, 1.5, 8.5, 2.5]]) line(g, X(x0), y0, X(x1), y1, 2.2, horn);
        for (const [x, y] of [[6, 9], [4, 7], [3, 5], [4, 3], [6, 1], [8, 2]]) g.set(X(x), y, hd); }
      ell(g, 11, 9.4, 2.6, 2.8, '#efe8d6'); rect(g, 10, 11, 2, 3, '#efe8d6'); g.set(10, 9, '#3a3040'); g.set(12, 9, '#3a3040'); g.set(11, 13, '#8a8474'); g.set(10, 8, '#ffffff');
      rect(g, 6, 15, 5, 1, '#f4f8fc'); rect(g, 14, 13, 3, 1, '#f4f8fc'); g.set(4, 17, '#f4f8fc'); g.set(16, 17, '#f4f8fc');
      return g; }
  };
  const RAW = ['firepit', 'cairn', 'grave'];           // these are shaded by hand
  /* name -> canvas. Sprites sit on the bottom edge of their tiles. */
  function sprite(name, flip, frame) {
    return once(['s', name, flip ? 1 : 0, frame || 0].join('|'), () => {
      if (name === 'camel') return toCanvas(camelG(false), flip);
      if (name === 'horse') return toCanvas(horseG(), flip);
      if (name === 'yak') return toCanvas(yakG(), flip);
      if (name === 'donkey') return toCanvas(donkeyG(), flip);
      if (name === 'argali') return toCanvas(argaliG(), flip);
      if (name === 'dog') return toCanvas(dogG(frame || 0), flip);
      if (name === 'huddle') {
        const c = mk(72, 40), x = c.getContext('2d'), a = toCanvas(camelG(true), false), b = toCanvas(camelG(true), true);
        x.drawImage(b, 19, 0); x.drawImage(a, 0, 10); x.drawImage(a, 36, 10);
        return c;
      }
      const g = THINGS[name](frame || 0); if (!RAW.includes(name)) rim(g, .12, .16);
      return toCanvas(g, flip);
    });
  }
  /* small signs that float over the picture */
  function bubble() { return once('bubble', () => { const g = G(9, 8); rect(g, 1, 0, 7, 5, '#ffffff'); rect(g, 0, 1, 9, 3, '#ffffff'); g.set(3, 5, '#ffffff'); g.set(4, 5, '#ffffff'); g.set(3, 6, '#ffffff'); g.set(2, 2, OUT); g.set(4, 2, OUT); g.set(6, 2, OUT); return toCanvas(g); }); }
  function diamond(read) {
    return once('dia' + (read ? 1 : 0), () => {
      const g = G(13, 13), edge = read ? '#62ff3d' : '#ffffff';
      for (let y = 0; y < 13; y++) for (let x = 0; x < 13; x++) { const d = Math.abs(x - 6) + Math.abs(y - 6); if (d <= 6) g.set(x, y, d >= 5 ? edge : '#0b0b12'); }
      if (read) { g.set(4, 6, edge); g.set(5, 7, edge); g.set(6, 6, edge); g.set(7, 5, edge); g.set(8, 4, edge); } else { rect(g, 6, 3, 1, 4, edge); g.set(6, 8, edge); }
      return toCanvas(g);
    });
  }
  function bell() { return once('bell', () => { const g = G(7, 8); rect(g, 3, 0, 1, 1, '#f2c14e'); rect(g, 2, 1, 3, 2, '#f2c14e'); rect(g, 1, 3, 5, 2, '#f2c14e'); rect(g, 0, 5, 7, 1, '#f2c14e'); g.set(3, 6, '#ffe9a8'); g.set(2, 2, '#ffe9a8'); return toCanvas(g); }); }

  /* ---------- trees ---------- */
  function blob(g, cx, cy, rx, ry, c, seed) {                  // a leafy mass with a broken edge
    for (let y = Math.floor(cy - ry) - 1; y <= Math.ceil(cy + ry) + 1; y++) for (let x = Math.floor(cx - rx) - 1; x <= Math.ceil(cx + rx) + 1; x++) {
      const dx = (x + .5 - cx) / rx, dy = (y + .5 - cy) / ry, d = dx * dx + dy * dy;
      if (d <= 1 + (h2(x, y, seed) - .5) * .5) g.set(x, y, c);
    }
  }
  function leafLight(g, c, lt, dk, seed) {                     // light falls from the upper left
    const src = g.a.slice();
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
      const i = y * g.w + x; if (src[i] !== c) continue;
      let up = 0, dn = 0; for (let k = 1; k <= 4; k++) { if (src[i - k * g.w - k] === c || src[i - k * g.w] === c) up++; if (src[i + k * g.w + k] === c || src[i + k * g.w] === c) dn++; }
      const n = h2(x, y, seed);
      if (up <= 1 || (up === 2 && n < .5)) g.a[i] = lt; else if (dn <= 1 || (dn === 2 && n < .45)) g.a[i] = dk; else if (n < .1) g.a[i] = lt; else if (n > .9) g.a[i] = dk;
    }
  }
  function tree(kind, snow) {
    return once('t' + kind + (snow ? 1 : 0), () => {
      let g;
      if (kind === 'poplar') {
        g = G(16, 34); const c = '#5f9a44';
        rect(g, 7, 26, 2, 7, '#7a5a3a'); g.set(7, 28, '#5a4028'); g.set(6, 32, '#7a5a3a'); g.set(9, 32, '#5a4028');
        blob(g, 8, 14, 4.2, 13, c, 3); blob(g, 8, 22, 3.4, 4, c, 4);
        leafLight(g, c, '#8cc763', '#3f7a32', 5);
      } else if (kind === 'pine') {
        g = G(20, 32); const c = '#2f6b45';
        rect(g, 9, 26, 2, 5, '#5a3d22'); g.set(9, 27, '#7a5632');
        const tier = (top, h, half) => { for (let y = 0; y < h; y++) { const w = Math.max(1, Math.round((y + 1) * half / h)) + (y === h - 1 ? 0 : (h2(top, y, 7) < .3 ? 1 : 0)); rect(g, 10 - w, top + y, w * 2, 1, c); if (y === h - 1) for (let x = 10 - w; x < 10 + w; x += 2) g.set(x + (h2(x, top, 8) < .5 ? 1 : 0), top + y + 1, c); } };
        tier(1, 8, 4); tier(6, 9, 6); tier(12, 9, 8); tier(18, 9, 9);
        leafLight(g, c, '#4f9166', '#1f4d32', 6);
        if (snow) for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const v = g.get(x, y); if (v && v !== '#5a3d22' && v !== '#7a5632' && !g.get(x, y - 1) && h2(x, y, 9) < .8) { g.set(x, y, '#f4f8fc'); if (g.get(x, y + 1) && h2(x, y, 11) < .5) g.set(x, y + 1, '#d3dfec'); } }
      } else if (kind === 'bare') {
        g = G(20, 30); const b = '#5a4030', bl = '#7a5a44';
        rect(g, 9, 15, 2, 14, b); rect(g, 9, 15, 1, 14, bl); g.set(8, 28, b); g.set(11, 28, b);
        for (const [x0, y0, x1, y1] of [[10, 18, 4, 10], [10, 17, 16, 9], [10, 15, 10, 4], [6, 13, 2, 11], [14, 12, 18, 13], [10, 9, 6, 4], [10, 10, 14, 4], [4, 10, 3, 6], [16, 9, 17, 5]]) line(g, x0, y0, x1, y1, 1, b);
        if (snow) for (const [x, y] of [[4, 9], [16, 8], [10, 3], [2, 10], [6, 3], [14, 3], [13, 11], [3, 5], [17, 4], [8, 12]]) g.set(x, y, '#f4f8fc');
      } else {
        g = G(22, 30); const c = '#3f8a3e';
        rect(g, 10, 20, 2, 9, '#6b4a2b'); rect(g, 10, 20, 1, 9, '#8a6238'); g.set(9, 28, '#6b4a2b'); g.set(12, 28, '#553519'); line(g, 11, 22, 14, 18, 1, '#553519'); line(g, 10, 22, 7, 19, 1, '#6b4a2b');
        blob(g, 11, 11, 9, 8.4, c, 1); blob(g, 6, 15, 4.6, 4, c, 2); blob(g, 16, 15, 4.6, 4, c, 8);
        leafLight(g, c, '#69b556', '#28662f', 2);
      }
      return toCanvas(g);
    });
  }

  /* ---------- buildings (painted straight onto a canvas, then edged) ---------- */
  function lantern(r, lx, y) { r(lx + 1, y, 1, 3, '#3a2a22'); r(lx, y + 3, 3, 5, '#d8342a'); r(lx - 1, y + 4, 5, 3, '#d8342a'); r(lx, y + 3, 3, 1, '#e8b93a'); r(lx, y + 8, 3, 1, '#e8b93a'); r(lx + 1, y + 9, 1, 2, '#e8b93a'); r(lx, y + 5, 1, 1, '#ff8a7a'); }
  function wheel(r, cx, cy, rad) {
    for (let y = -rad; y <= rad; y++) for (let x = -rad; x <= rad; x++) { const d = Math.sqrt(x * x + y * y); if (d <= rad + .3) r(cx + x, cy + y, 1, 1, d > rad - 1.4 ? '#3a2416' : (x === 0 || y === 0 || Math.abs(x) === Math.abs(y)) ? '#6b4a2b' : '#b08a58'); }
    r(cx, cy, 1, 1, OUT);
  }
  /* small flecks of lighter and darker color, so a flat wall reads as plaster, mud, or stone */
  function fleck(r, x0, y0, w, h, c, seed, amt) {
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const n = h2(x, y, seed); if (n < amt) r(x, y, 1, 1, dark(c, .1)); else if (n > 1 - amt) r(x, y, 1, 1, lite(c, .14)); }
  }
  function courses(r, x0, y0, w, h, c, bw, bh, seed) {         // rows of cut stone or brick
    for (let y = y0, k = 0; y < y0 + h; y += bh, k++) for (let x = x0 - ((k % 2) ? (bw >> 1) : 0); x < x0 + w; x += bw) {
      const n = h2(x, y, seed), col = n < .25 ? dark(c, .08) : n > .78 ? lite(c, .1) : c, xa = Math.max(x, x0), xb = Math.min(x + bw, x0 + w), hh = Math.min(bh, y0 + h - y);
      if (xb <= xa) continue;
      r(xa, y, xb - xa, hh, col); r(xa, y + hh - 1, xb - xa, 1, dark(c, .2)); if (x + bw <= x0 + w) r(x + bw - 1, y, 1, hh, dark(c, .16));
    }
  }
  function dome(r, cx, base, rad, c, seed) {                    // a round dome, lit from the upper left
    for (let y = 0; y <= rad; y++) { const half = Math.round(rad * Math.sqrt(1 - Math.pow((rad - y) / (rad + .5), 2))); for (let x = -half; x < half; x++) { const k = (x + half) / (2 * half || 1), n = h2(cx + x, y, seed); r(cx + x, base - rad + y, 1, 1, k < .22 ? lite(c, .3) : k < .45 ? lite(c, .12) : k > .8 ? dark(c, .3) : k > .62 ? dark(c, .14) : n < .12 ? dark(c, .08) : c); } }
  }
  const GOODS = {
    cloth(r) { for (const [gx, cc] of [[3, '#c2255c'], [9, '#2f6fb5'], [15, '#e8b93a'], [21, '#7b3fa0']]) { r(gx, 21, 6, 6, cc); r(gx, 21, 6, 1, lite(cc, .4)); r(gx, 26, 6, 1, dark(cc, .3)); r(gx + 5, 22, 1, 4, dark(cc, .2)); r(gx + 2, 23, 2, 2, lite(cc, .25)); r(gx + 2, 24, 1, 1, dark(cc, .35)); } r(27, 20, 2, 7, '#2f9e6a'); r(27, 20, 2, 1, '#69d49a'); },
    pots(r) { for (const gx of [4, 12, 21]) { r(gx + 1, 18, 3, 1, '#f4f7fb'); r(gx + 1, 19, 3, 2, '#dfe6ee'); r(gx, 21, 5, 5, '#f4f7fb'); r(gx - 1, 22, 7, 3, '#f4f7fb'); r(gx, 26, 5, 1, '#c9d2dc'); r(gx - 1, 23, 7, 1, '#2456a8'); r(gx + 1, 21, 1, 1, '#2456a8'); r(gx + 3, 21, 1, 1, '#2456a8'); r(gx + 1, 25, 3, 1, '#2456a8'); r(gx + 5, 22, 1, 3, '#c9d2dc'); } r(17, 22, 3, 5, '#f4f7fb'); r(18, 23, 1, 3, '#2456a8'); r(27, 24, 2, 3, '#f4f7fb'); r(27, 25, 2, 1, '#2456a8'); },
    fruit(r) { r(3, 22, 7, 5, '#d9b84a'); r(4, 21, 5, 1, '#d9b84a'); r(4, 22, 2, 1, '#f0d878'); r(3, 24, 7, 1, '#b8983a'); r(6, 21, 1, 6, '#b8983a'); for (const [gx, gy] of [[12, 23], [14, 22], [13, 25], [15, 24], [16, 26], [12, 26]]) { r(gx, gy, 2, 2, '#6a3a8a'); r(gx, gy, 1, 1, '#9a6aba'); } for (const gx of [19, 23]) { r(gx, 22, 4, 5, '#c8402f'); r(gx + 1, 21, 2, 1, '#c8402f'); r(gx + 1, 22, 1, 1, '#f08a7a'); r(gx + 1, 20, 2, 1, '#7a5a36'); } r(27, 24, 2, 3, '#e8963a'); r(27, 24, 1, 1, '#f8c07a'); },
    furs(r) { for (const [gx, cc, len] of [[4, '#7a5a36', 9], [10, '#c9c2b6', 8], [16, '#4a3520', 10], [22, '#b5622a', 9]]) { r(gx + 2, 15, 1, 2, '#3a2a22'); r(gx + 1, 17, 4, len, cc); r(gx, 18, 6, len - 4, cc); r(gx + 1, 17, 1, len, lite(cc, .3)); r(gx + 4, 18, 1, len - 2, dark(cc, .25)); r(gx + 2, 17 + len, 2, 2, cc); r(gx + 2, 18 + len, 1, 1, dark(cc, .3)); } },
    food(r) { r(3, 23, 8, 4, '#c9a066'); r(3, 23, 8, 1, '#e3bf86'); r(3, 25, 8, 1, '#8a6a3a'); for (const gx of [4, 7]) { r(gx, 21, 3, 2, '#f1ead6'); r(gx, 21, 2, 1, '#ffffff'); } r(13, 24, 7, 3, '#8a4a32'); r(12, 23, 9, 1, '#a8644a'); r(14, 22, 5, 1, '#e8dcb0'); r(15, 21, 2, 1, '#f4ecd0'); r(22, 22, 6, 5, '#b9a078'); r(22, 22, 6, 1, '#d9c49a'); r(23, 21, 4, 1, '#efe6d2'); r(24, 20, 2, 1, '#efe6d2'); },
    rice(r) { for (const [gx, cc] of [[3, '#f4f0e2'], [11, '#e2c25a'], [19, '#a8442e']]) { r(gx, 22, 7, 5, '#b9a078'); r(gx, 22, 1, 5, '#d9c49a'); r(gx + 6, 23, 1, 4, '#8f7a56'); r(gx + 1, 21, 5, 2, cc); r(gx + 2, 20, 3, 1, cc); r(gx + 2, 20, 1, 1, lite(cc, .4)); r(gx + 4, 22, 1, 1, dark(cc, .15)); } r(27, 23, 2, 4, '#7a5a36'); r(26, 22, 4, 1, '#9a7446'); },
    spice(r) { for (const [gx, cc] of [[3, '#2e2622'], [9, '#e0b030'], [15, '#d9772a'], [21, '#c9a878']]) { r(gx, 23, 6, 4, '#b9a078'); r(gx, 23, 1, 4, '#d9c49a'); r(gx + 5, 24, 1, 3, '#8f7a56'); r(gx + 1, 22, 4, 2, cc); r(gx + 2, 21, 2, 1, cc); r(gx + 2, 21, 1, 1, lite(cc, .35)); } r(27, 22, 2, 5, '#7a4a2a'); r(27, 22, 1, 5, '#9a6a44'); r(26, 19, 1, 3, '#8a5a34'); r(28, 20, 1, 2, '#8a5a34'); },
    cotton(r) { r(3, 23, 9, 4, '#8a6a3a'); r(3, 23, 9, 1, '#b08a58'); for (const [gx, gy] of [[3, 21], [6, 20], [9, 21], [5, 22], [8, 22]]) { r(gx, gy, 3, 2, '#f8f8f4'); r(gx + 1, gy - 1, 1, 1, '#ffffff'); r(gx + 2, gy + 1, 1, 1, '#d8d8d0'); } for (let i = 0; i < 4; i++) { r(15, 25 - i * 2, 9, 2, i % 2 ? '#efefe8' : '#fbfbf8'); r(15, 26 - i * 2, 9, 1, '#cfcfc6'); } r(26, 22, 3, 5, '#e9e4d6'); r(26, 22, 3, 1, '#ffffff'); r(27, 24, 1, 2, '#bdb6a4'); },
    tea(r) { for (const [gx, gy] of [[3, 24], [3, 21], [9, 24], [9, 21], [6, 18]]) { r(gx, gy, 6, 3, '#4a3424'); r(gx, gy, 6, 1, '#6e523a'); r(gx + 5, gy + 1, 1, 2, '#33241a'); r(gx + 2, gy + 1, 2, 1, '#7a5e44'); } r(17, 23, 6, 4, '#8a5a3a'); r(18, 22, 4, 1, '#a8744e'); r(23, 24, 2, 1, '#8a5a3a'); r(19, 21, 2, 1, '#6b4226'); r(26, 25, 3, 2, '#dfe6ee'); r(26, 25, 3, 1, '#6a8a4a'); },
    bread(r) { for (const [gx, gy] of [[3, 25], [4, 23], [3, 21]]) { r(gx, gy, 8, 2, '#d9a55a'); r(gx + 1, gy, 6, 1, '#f0c684'); r(gx + 3, gy, 2, 1, '#a8703a'); } for (const [gx, gy] of [[14, 25], [16, 24], [18, 25], [15, 26], [17, 26]]) r(gx, gy, 2, 1, '#e8963a'); r(13, 26, 8, 1, '#8a6a3a'); r(23, 22, 5, 5, '#e9dcb6'); r(23, 22, 5, 1, '#fbf3d6'); r(24, 21, 3, 1, '#e9dcb6'); r(27, 23, 1, 3, '#bfb08a'); }
  };
  const BLD = {
    /* A hall in the Chinese style: a tile roof with lifted corners, painted beams, red posts, a stone base. */
    china(w, o) {
      const W = w * T, OV = 10, c = mk(W, 48 + OV), x = c.getContext('2d'), r = R(x), mid = W >> 1;
      const P = o.roof === 'blue' ? { a: '#5f7592', l: '#8097b6', d: '#465a76', t: '#2f5283', tl: '#6b93c6' } : { a: '#6e737e', l: '#9095a0', d: '#555a65', t: '#3f7a5c', tl: '#6aae8a' };
      const yR = 6, yE = 29;
      r(3, 31, W - 6, 22, '#eadfc6'); fleck(r, 3, 36, W - 6, 17, '#eadfc6', W, .06);
      r(3, 31, W - 6, 2, '#3a3040'); r(3, 33, W - 6, 3, '#2f6a58'); r(3, 33, W - 6, 1, '#4f8f78'); for (let bx = 5; bx < W - 6; bx += 5) { r(bx, 33, 3, 2, '#b8322a'); r(bx + 1, 34, 1, 2, '#e8b93a'); }
      r(1, 53, W - 2, 5, '#a59f96'); r(1, 53, W - 2, 1, '#c9c4bc'); r(1, 57, W - 2, 1, '#7d786f'); for (let bx = 6; bx < W - 2; bx += 9) r(bx, 54, 1, 3, '#8a857c');
      r(mid - 9, 55, 18, 3, '#b9b4ab'); r(mid - 9, 55, 18, 1, '#d8d4cc');
      for (const cx of [4, W - 7, mid - 10, mid + 7]) { r(cx, 36, 3, 17, '#a8342c'); r(cx, 36, 1, 17, '#cf5a48'); r(cx + 2, 36, 1, 17, '#7d2420'); r(cx - 1, 52, 5, 1, '#8a857c'); }
      r(mid - 7, 36, 14, 3, '#2a4a8a'); r(mid - 7, 36, 14, 1, '#e8b93a'); r(mid - 7, 38, 14, 1, '#e8b93a'); r(mid - 4, 37, 8, 1, '#e8b93a');
      r(mid - 6, 39, 12, 14, '#6a2a20'); r(mid - 6, 39, 12, 1, '#3d1a12'); r(mid, 40, 1, 13, '#3d1a12'); r(mid - 6, 39, 1, 14, '#8a3a2c'); for (const dy of [43, 47]) { r(mid - 4, dy, 1, 1, '#e8b93a'); r(mid - 2, dy, 1, 1, '#e8b93a'); r(mid + 2, dy, 1, 1, '#e8b93a'); r(mid + 4, dy, 1, 1, '#e8b93a'); }
      const wl = Math.round((7 + mid - 11) / 2 - 5);
      for (const wx of [wl, W - wl - 10]) { r(wx, 38, 10, 11, '#6a3a22'); r(wx + 1, 39, 8, 9, '#f6e9b4'); for (let i = 2; i < 9; i += 2) r(wx + i, 39, 1, 9, '#8a5a34'); r(wx + 1, 42, 8, 1, '#8a5a34'); r(wx + 1, 45, 8, 1, '#8a5a34'); r(wx, 49, 10, 1, '#4a2a18'); }
      for (let px = 0; px < W; px++) {
        const e = Math.min(px, W - 1 - px), top = yR + (e < 12 ? Math.round((12 - e) * 1.75) : 0), eave = yE - (e < 5 ? Math.round((5 - e) * .8) : 0);
        for (let py = top; py <= eave; py++) {
          let col = px % 3 === 0 ? P.l : px % 3 === 1 ? P.a : P.d;
          if ((py - yR) % 5 === 4) col = dark(col, .2);
          if (e < 12) col = px < mid ? lite(col, .1) : dark(col, .16);
          r(px, py, 1, 1, col);
        }
        if (top <= eave) { r(px, eave + 1, 1, 1, dark(P.d, .45)); if (px % 3 === 0) r(px, eave, 1, 1, P.tl); if (e < 12) { r(px, top, 1, 1, P.t); r(px, top - 1, 1, 1, px < mid ? P.tl : P.t); } }
      }
      r(11, yR - 3, W - 22, 3, P.t); r(11, yR - 3, W - 22, 1, P.tl); r(11, yR - 1, W - 22, 1, dark(P.t, .3));
      for (const ex of [9, W - 12]) { r(ex, yR - 5, 3, 5, P.t); r(ex + (ex < mid ? 0 : 1), yR - 6, 2, 1, P.tl); r(ex + (ex < mid ? 2 : 0), yR - 6, 1, 1, P.t); }
      if (o.sign) { lantern(r, mid + 11, 34); r(8, 32, 1, 3, '#5a4028'); r(6, 35, 5, 11, '#c8402f'); r(6, 35, 5, 1, '#e8b93a'); r(6, 45, 5, 1, '#e8b93a'); r(10, 36, 1, 9, '#9a2a20'); r(8, 38, 1, 5, '#f2d16b'); }
      return { c: edged(c), ov: OV };
    },
    /* A market stall: a wooden frame, a striped cloth roof, and goods you can tell apart. */
    stall(w, o) {
      const W = 32, OV = 8, c = mk(W, 32 + OV), x = c.getContext('2d'), r = R(x);
      const col = { red: '#c8402f', blue: '#2f6fb5', green: '#3f9a4a' }[o.color] || '#c8402f', cream = '#f4ecd8';
      const goods = o.goods || { red: 'cloth', blue: 'pots', green: 'fruit' }[o.color] || 'cloth';
      r(1, 13, 2, 27, '#7a5a36'); r(29, 13, 2, 27, '#7a5a36'); r(1, 13, 1, 27, '#9a7446'); r(30, 13, 1, 27, '#5e4428');
      r(3, 15, 26, 12, '#2a2220'); r(3, 15, 26, 2, '#1a1416'); r(3, 15, 26, 1, '#7a5a36');
      for (let i = 0; i < 8; i++) {
        const cc = i % 2 ? cream : col;
        for (let y = 4; y < 15; y++) r(i * 4, y, 4, 1, y < 6 ? lite(cc, .3) : y > 11 ? dark(cc, .14) : cc);
        r(i * 4, 15, 4, 1, dark(cc, .3)); r(i * 4 + 1, 16, 2, 1, cc); r(i * 4 + 3, 4, 1, 11, dark(cc, .1));
      }
      r(0, 3, W, 1, '#8a6a42'); r(0, 3, W, 1, '#9a7a52');
      r(2, 27, 28, 2, '#d9a968'); r(2, 27, 28, 1, '#f0c68a'); r(2, 29, 28, 8, '#9a6c3c'); r(2, 29, 28, 1, '#6b4a2b'); for (const px of [8, 15, 22]) r(px, 30, 1, 7, '#7d552c'); r(2, 36, 28, 1, '#6b4a2b'); r(3, 37, 2, 3, '#5e4428'); r(27, 37, 2, 3, '#5e4428');
      (GOODS[goods] || GOODS.cloth)(r);
      if (o.snow) { r(0, 2, W, 2, '#f4f8fc'); r(0, 2, W, 1, '#ffffff'); for (let px = 0; px < W; px++) if (h2(px, 3, 5) < .55) r(px, 4, 1, 1 + (h2(px, 9, 6) < .3 ? 1 : 0), '#f4f8fc'); }
      return { c: edged(c), ov: OV };
    },
    /* A flat-roofed house of sun-dried brick, as people built across Central Asia and Persia. */
    mud(w, o) {
      const W = w * T, OV = (o.dome || o.flag) ? 16 : 8, c = mk(W, 48 + OV), x = c.getContext('2d'), r = R(x), y0 = OV, mid = W >> 1;
      const wall = '#cfa878', wd = '#b08a5e', top = '#e2c496';
      r(0, y0, W, 11, top); fleck(r, 1, y0 + 1, W - 2, 8, top, W + 3, .08); r(0, y0, W, 1, lite(top, .4)); r(0, y0, 1, 11, lite(top, .2)); r(W - 1, y0, 1, 11, wd); r(0, y0 + 9, W, 2, wd); r(0, y0 + 9, W, 1, '#c29c6c');
      r(0, y0 + 11, W, 37, wall);
      for (let y = y0 + 15; y < y0 + 46; y += 4) for (let bx = ((y >> 2) % 2) * 4; bx < W; bx += 8) if (h2(bx, y, W) < .55) r(bx, y, 5, 1, dark(wall, .09));
      fleck(r, 1, y0 + 12, W - 2, 34, wall, W + 9, .07);
      r(0, y0 + 11, W, 2, dark(wall, .3)); r(0, y0 + 44, W, 4, wd); r(0, y0 + 47, W, 1, dark(wd, .2)); r(W - 2, y0 + 11, 2, 37, wd); r(0, y0 + 11, 1, 37, lite(wall, .22));
      for (let bx = 4; bx < W - 3; bx += 7) { r(bx, y0 + 13, 2, 2, '#7a5230'); r(bx, y0 + 13, 1, 1, '#a87a4a'); r(bx, y0 + 15, 2, 1, dark(wall, .25)); }
      r(mid - 6, y0 + 25, 12, 23, '#e6d2a8'); r(mid - 5, y0 + 24, 10, 1, '#e6d2a8'); r(mid - 3, y0 + 23, 6, 1, '#e6d2a8'); r(mid - 6, y0 + 25, 1, 23, '#f4e6c4');
      r(mid - 4, y0 + 28, 8, 20, '#6b4423'); r(mid - 3, y0 + 27, 6, 1, '#6b4423'); r(mid - 1, y0 + 26, 2, 1, '#6b4423'); r(mid - 4, y0 + 28, 1, 20, '#8a5c34'); r(mid, y0 + 27, 1, 21, '#4a2c14'); for (const dy of [32, 37, 42]) { r(mid - 3, y0 + dy, 2, 1, '#8a5c34'); r(mid + 2, y0 + dy, 2, 1, '#8a5c34'); } r(mid + 1, y0 + 38, 1, 2, '#e8b93a');
      const wl = Math.round(mid / 2) - 4;
      for (const wx of [wl, W - wl - 7]) { r(wx - 1, y0 + 21, 9, 10, '#e6d2a8'); r(wx, y0 + 22, 7, 8, '#33241c'); for (let i = 1; i < 7; i += 2) r(wx + i, y0 + 22, 1, 8, '#9a7445'); r(wx, y0 + 25, 7, 1, '#9a7445'); r(wx - 1, y0 + 31, 9, 1, wd); }
      if (w >= 5) { r(6, y0 + 4, 1, 40, '#7a5a36'); r(11, y0 + 4, 1, 40, '#5e4428'); for (let y = y0 + 8; y < y0 + 44; y += 5) r(6, y, 6, 1, '#8a6a42'); }
      r(W - 9, y0 + 40, 5, 7, '#b5673a'); r(W - 8, y0 + 39, 3, 1, '#d48a56'); r(W - 9, y0 + 41, 1, 5, '#d48a56'); r(W - 5, y0 + 42, 1, 4, '#8a4a26');
      if (o.snow) { r(0, y0, W, 9, '#f4f8fc'); r(0, y0, W, 1, '#ffffff'); for (let px = 0; px < W; px++) { const n = vnoise(px, 2, 6, 3); if (n > .5) r(px, y0 + 3 + Math.round(n * 4), 1, 1, '#d6e2ee'); if (h2(px, 1, 8) < .5) r(px, y0 + 9, 1, 1 + (h2(px, 2, 8) < .3 ? 1 : 0), '#f4f8fc'); } r(0, y0 + 8, W, 1, '#c3d2e2'); for (const wx of [wl, W - wl - 7]) r(wx - 1, y0 + 30, 9, 1, '#f4f8fc'); }
      if (o.dome) { const dr = 11; r(mid - dr - 1, y0 - 2, dr * 2 + 2, 5, '#c79a66'); r(mid - dr - 1, y0 - 2, dr * 2 + 2, 1, '#e3be8a'); for (let bx = mid - dr; bx < mid + dr; bx += 3) r(bx, y0, 2, 2, '#2aa198'); r(mid - dr - 1, y0 + 2, dr * 2 + 2, 1, '#9a7448'); dome(r, mid, y0 - 2, dr, '#cfa06a', 5); r(mid - 1, y0 - dr - 5, 2, 3, '#e8b93a'); r(mid - 1, y0 - dr - 5, 1, 1, '#fff0b0'); if (o.snow) for (let y = 0; y < 5; y++) r(mid - 2 - y * 2, y0 - 2 - dr + y, 3 + y * 3, 1, y < 4 ? '#f4f8fc' : '#d6e2ee'); }
      if (o.flag) { const fx = W - 8; r(fx, y0 - 14, 1, 22, '#5a4630'); r(fx - 1, y0 - 15, 3, 1, '#e8b93a'); r(fx, y0 - 16, 1, 1, '#e8b93a'); for (let i = 0; i < 5; i++) { r(fx - 2 + (i % 2), y0 - 13 + i * 2, 5 - (i % 2) * 2, 2, i < 2 ? '#2b2118' : '#3d2f22'); } r(fx - 1, y0 - 3, 1, 2, '#2b2118'); r(fx + 1, y0 - 3, 1, 3, '#2b2118'); }
      if (o.sign) lantern(r, mid + 9, y0 + 13);
      return { c: edged(c), ov: OV };
    },
    /* A house of spruce logs, for the cold country near the mountain lake. */
    wood(w, o) {
      const W = w * T, OV = 10, c = mk(W, 48 + OV), x = c.getContext('2d'), r = R(x), mid = W >> 1, top = OV + 20;
      for (let y = top; y < OV + 48; y += 4) { r(2, y, W - 4, 4, '#a9743f'); r(2, y, W - 4, 1, '#c99258'); r(2, y + 3, W - 4, 1, '#7d5428'); for (let k = 9 + (y % 8); k < W - 6; k += 13) r(k, y + 1, 3, 1, '#96683a'); for (const ex of [0, W - 3]) { r(ex, y, 3, 4, '#c99258'); r(ex + 1, y + 1, 1, 2, '#8a5c30'); r(ex, y + 3, 3, 1, '#7d5428'); } }
      for (let y = 1; y < top; y++) { const inset = Math.max(0, Math.round((top - 1 - y) * 7 / (top - 2))); for (let px = inset; px < W - inset; px++) { const board = ((px - inset) >> 2) % 2, n = h2(px >> 2, y >> 2, 3); r(px, y, 1, 1, (y % 4 === 3) ? '#4a2e18' : board ? (n < .4 ? '#7b5030' : '#86583a') : (n < .4 ? '#6a4226' : '#73492c')); } r(inset, y, 1, 1, '#9a6c42'); r(W - inset - 1, y, 1, 1, '#4a2e18'); }
      r(7, 0, W - 14, 2, '#96683c'); r(7, 0, W - 14, 1, '#b8884e'); r(0, top, W, 1, '#33200f'); r(1, top + 1, W - 2, 1, '#5e3d1c');
      r(mid - 4, OV + 30, 8, 18, '#4f3018'); r(mid - 5, OV + 29, 10, 1, '#33200f'); r(mid - 4, OV + 30, 1, 18, '#6b4423'); r(mid, OV + 30, 1, 18, '#33200f'); r(mid + 2, OV + 39, 1, 2, '#e8b93a');
      for (const wx of [5, W - 14]) { r(wx, OV + 27, 9, 9, '#4f3018'); r(wx + 1, OV + 28, 7, 7, '#ffd76a'); r(wx + 1, OV + 28, 7, 2, '#fff0b0'); r(wx + 4, OV + 28, 1, 7, '#4f3018'); r(wx + 1, OV + 31, 7, 1, '#4f3018'); r(wx - 1, OV + 36, 11, 1, '#33200f'); }
      r(W - 14, 0, 5, 9, '#84808a'); r(W - 14, 0, 5, 1, '#a9a5b0'); r(W - 14, 3, 5, 1, '#6a6670'); r(W - 12, 6, 1, 1, '#6a6670'); r(W - 10, 1, 1, 8, '#6a6670');
      for (let i = 0; i < 3; i++) { r(mid + 7 + i * 3, OV + 44 - i, 3, 4 + i, '#8a5c30'); r(mid + 7 + i * 3, OV + 44 - i, 3, 1, '#d9b98a'); r(mid + 8 + i * 3, OV + 45 - i, 1, 1, '#6b4423'); }
      if (o.sign) lantern(r, mid - 10, top + 2);
      return { c: edged(c), ov: OV };
    },
    /* A small church of the Church of the East, whose traders and priests lived along these roads. */
    church(w, o) {
      const W = 48, OV = 14, c = mk(W, 48 + OV), x = c.getContext('2d'), r = R(x), y0 = OV, wall = '#e8e0cc';
      r(3, y0 + 20, 42, 28, wall); fleck(r, 3, y0 + 21, 42, 22, wall, 77, .07); r(3, y0 + 20, 1, 28, '#f8f2e2'); r(43, y0 + 20, 2, 28, '#c4baa2');
      courses(r, 2, y0 + 42, 44, 6, '#9c958a', 7, 3, 5);
      for (let y = 9; y <= y0 + 21; y++) { const half = Math.round((y - 9) * 25 / (y0 + 12)); for (let px = 24 - half; px < 24 + half; px++) r(px, y, 1, 1, (y % 3 === 0) ? '#6e5036' : (px + y) % 5 === 0 ? '#9a7a5a' : px < 24 ? '#8c6a4c' : '#7a5a40'); r(24 - half, y, 1, 1, '#b08a6c'); r(24 + half - 1, y, 1, 1, '#5e4430'); }
      r(0, y0 + 22, 48, 1, '#33241a'); r(1, y0 + 23, 46, 1, '#a89c84');
      r(20, 4, 8, 7, wall); r(20, 4, 8, 1, '#f8f2e2'); r(27, 5, 1, 6, '#c4baa2'); r(22, 6, 4, 5, '#33241c'); r(23, 7, 2, 3, '#e8b93a'); r(23, 7, 1, 1, '#fff0b0'); r(24, 10, 1, 1, '#b88a26');
      r(23, 0, 2, 4, '#e8b93a'); r(21, 1, 6, 1, '#e8b93a'); r(21, 0, 1, 3, '#e8b93a'); r(26, 0, 1, 3, '#e8b93a'); r(22, 3, 1, 1, '#e8b93a'); r(25, 3, 1, 1, '#e8b93a');
      r(19, y0 + 31, 10, 17, '#d8cfb8'); r(20, y0 + 30, 8, 1, '#d8cfb8'); r(22, y0 + 29, 4, 1, '#d8cfb8'); r(20, y0 + 32, 8, 16, '#5a3a22'); r(21, y0 + 31, 6, 1, '#5a3a22'); r(20, y0 + 32, 1, 16, '#7a5232'); r(24, y0 + 31, 1, 17, '#3d2614'); r(26, y0 + 40, 1, 2, '#e8b93a');
      r(23, y0 + 24, 2, 5, '#8a3a2c'); r(21, y0 + 25, 6, 2, '#8a3a2c');
      for (const wx of [8, 36]) { r(wx, y0 + 29, 4, 8, '#33241c'); r(wx + 1, y0 + 28, 2, 1, '#33241c'); r(wx + 1, y0 + 30, 1, 6, '#7aa0c8'); r(wx - 1, y0 + 37, 6, 1, '#c4baa2'); }
      return { c: edged(c), ov: OV };
    },
    wagon(w, o) {
      const W = 32, OV = 8, c = mk(W, 32 + OV), x = c.getContext('2d'), r = R(x);
      r(5, 9, 11, 9, '#e3d3b0'); r(5, 9, 11, 1, '#f8ecd0'); r(9, 9, 1, 9, '#8a6a42'); r(15, 10, 1, 8, '#b7a67f'); r(15, 7, 11, 11, '#8e3b46'); r(15, 7, 11, 1, '#b85c68'); r(20, 7, 1, 11, '#6c2a34'); r(25, 8, 1, 10, '#6c2a34');
      r(8, 4, 9, 5, '#b08a5a'); r(8, 4, 9, 1, '#d4ae78'); r(12, 4, 1, 5, '#7a5a36'); r(20, 3, 6, 4, '#4f8a8b'); r(20, 3, 6, 1, '#7ab4b5'); r(4, 12, 24, 1, '#6b4a2b');
      r(3, 18, 26, 12, '#9a6a3a'); r(3, 18, 26, 2, '#c08e52'); for (let px = 7; px < 29; px += 5) r(px, 20, 1, 10, '#7d5428'); r(3, 29, 26, 1, '#5e3d1c'); r(0, 24, 4, 2, '#7d5428'); r(0, 24, 4, 1, '#9a7446');
      wheel(r, 9, 33, 6); wheel(r, 23, 33, 6);
      return { c: edged(c), ov: OV };
    },
    /* A felt tent that rides on a cart. Travelers on the steppe wrote about them. */
    cart(w, o) {
      const W = 32, OV = 12, c = mk(W, 32 + OV), x = c.getContext('2d'), r = R(x), y0 = OV, felt = '#ebe5d6';
      for (let y = 0; y <= 21; y++) { const half = Math.round(13 * Math.sqrt(1 - Math.pow((21 - y) / 21.5, 2))); for (let px = 16 - half; px < 16 + half; px++) { const k = (px - 16 + half) / (2 * half || 1); r(px, y0 - 8 + y, 1, 1, k < .2 ? '#ffffff' : k > .78 ? '#bdb6a2' : k > .6 ? '#d3ccb9' : felt); } }
      for (const y of [y0 - 1, y0 + 6]) { const half = Math.round(13 * Math.sqrt(1 - Math.pow((21 - (y - y0 + 8)) / 21.5, 2))); r(16 - half, y, half * 2, 1, '#8a6a42'); }
      r(14, y0 - 9, 4, 2, '#5e4428'); r(15, y0 - 10, 2, 1, '#33241c');
      r(12, y0 + 2, 8, 12, '#b8322a'); r(12, y0 + 2, 8, 1, '#e8b93a'); r(12, y0 + 2, 1, 12, '#e8b93a'); r(19, y0 + 2, 1, 12, '#e8b93a'); r(15, y0 + 5, 2, 2, '#e8b93a'); r(15, y0 + 9, 2, 2, '#e8b93a');
      r(1, y0 + 14, 30, 6, '#8a5f33'); r(1, y0 + 14, 30, 1, '#b88a4e'); for (let px = 5; px < 30; px += 6) r(px, y0 + 15, 1, 5, '#6b4423'); r(1, y0 + 19, 30, 1, '#5e3d1c');
      wheel(r, 8, y0 + 24, 7); wheel(r, 24, y0 + 24, 7);
      return { c: edged(c), ov: OV };
    },
    tent(w, o) {
      const W = 32, OV = 8, c = mk(W, 32 + OV), x = c.getContext('2d'), r = R(x), cream = '#ece2c8';
      const col = { red: '#b8322a', blue: '#2f6fb5' }[o.color] || '#c98b3a';
      r(16, 0, 1, 6, '#6b4a2b'); r(17, 0, 5, 2, col); r(17, 2, 3, 1, col); r(17, 0, 5, 1, lite(col, .3));
      for (let y = 5; y <= 38; y++) { const half = Math.round((y - 5) * 15 / 33); for (let px = 16 - half; px <= 16 + half; px++) { const sideR = px > 16, n = h2(px, y, 4); r(px, y, 1, 1, sideR ? (n < .1 ? '#c9bea2' : '#d6ccb0') : (n < .1 ? '#f8f0da' : cream)); } r(16 - half, y, 2, 1, col); r(16 + half - 1, y, 2, 1, dark(col, .25)); if (y % 9 === 4 && half > 5) { r(16 - half + 3, y, half - 3, 1, '#d9cfb4'); r(17, y, half - 3, 1, '#c2b79a'); } }
      r(16, 5, 1, 12, dark(cream, .25));
      for (let y = 18; y <= 38; y++) { const h2w = Math.round((y - 18) * 5 / 20); r(16 - h2w, y, h2w * 2 + 1, 1, '#2a2220'); if (y > 22) r(16 - h2w - 1, y, 1, 1, col); }
      for (let y = 20; y <= 38; y++) { const h2w = Math.round((y - 18) * 5 / 20); if (h2w > 1) r(16 + h2w - 1, y, 2, 1, '#c2b79a'); }
      r(0, 37, 2, 2, '#6b4a2b'); r(30, 37, 2, 2, '#6b4a2b'); for (let i = 0; i < 6; i++) { r(1 + i, 36 - i * 2, 1, 1, '#8a6a42'); r(30 - i, 36 - i * 2, 1, 1, '#8a6a42'); }
      return { c: edged(c), ov: OV };
    },
    /* A round felt tent on a wooden frame, the home of herders from Mongolia to the Black Sea. */
    yurt(w, o) {
      const W = 32, OV = 6, c = mk(W, 32 + OV), x = c.getContext('2d'), r = R(x), felt = '#e9e3d2';
      for (let y = 0; y <= 15; y++) { const half = Math.round(15 * Math.sqrt(1 - Math.pow((15 - y) / 15.5, 2)) * (0.42 + .58 * y / 15)); for (let px = 16 - half; px < 16 + half; px++) { const k = (px - 16 + half) / (2 * half || 1); r(px, 4 + y, 1, 1, k < .22 ? '#ffffff' : k > .8 ? '#b9b29e' : k > .62 ? '#d0c9b6' : felt); } }
      r(13, 3, 6, 2, '#5e4428'); r(14, 2, 4, 1, '#7a5a36'); r(15, 3, 2, 1, '#22161a');
      for (const [dx, dy] of [[-9, 1], [-5, 1], [5, 1], [9, 1]]) for (let i = 0; i < 12; i++) r(16 + Math.round(dx * i / 11 * 1.5), 5 + i, 1, 1, '#a89878');
      r(1, 20, 30, 15, felt); for (let px = 1; px < 31; px++) { const k = (px - 1) / 30; if (k < .14) r(px, 20, 1, 15, '#ffffff'); else if (k > .86) r(px, 20, 1, 15, '#b9b29e'); else if (k > .7) r(px, 20, 1, 15, '#d0c9b6'); }
      r(1, 19, 30, 1, '#8a6a42'); r(1, 24, 30, 1, '#8a6a42'); r(1, 30, 30, 1, '#8a6a42'); r(1, 35, 30, 1, '#a89878'); r(2, 36, 28, 2, '#bdb6a2');
      r(11, 21, 10, 15, '#c8552a'); r(11, 21, 10, 1, '#e8b93a'); r(11, 21, 1, 15, '#e8843a'); r(20, 21, 1, 15, '#8a3a1c'); r(16, 22, 1, 14, '#8a3a1c'); r(13, 25, 2, 2, '#e8b93a'); r(18, 25, 2, 2, '#e8b93a'); r(13, 30, 2, 2, '#2f6fb5'); r(18, 30, 2, 2, '#2f6fb5');
      r(10, 18, 12, 3, '#d8d0bc'); r(10, 18, 12, 1, '#f4eedc'); r(10, 20, 12, 1, '#a89878');
      return { c: edged(c), ov: OV };
    },
    /* A low house of dry stone under a flat roof, with fuel stacked on top for the winter. */
    hut(w, o) {
      const W = 48, OV = 8, c = mk(W, 48 + OV), x = c.getContext('2d'), r = R(x), y0 = OV;
      r(1, y0 + 14, 46, 34, '#6e6a74');
      for (let y = y0 + 15, k = 0; y < y0 + 47; y += 5, k++) for (let sx = 1 + ((k * 5) % 7) - 3; sx < 46; ) { const bw = 5 + Math.floor(h2(sx, y, 2) * 5), xa = Math.max(1, sx), xb = Math.min(47, sx + bw); if (xb > xa) { const n = h2(sx, y, 9), col = n < .3 ? '#8c8892' : n > .7 ? '#a6a2ac' : '#98949e'; r(xa, y, xb - xa - 1, 4, col); r(xa, y, xb - xa - 1, 1, lite(col, .22)); } sx += bw; }
      r(45, y0 + 14, 2, 34, '#5a5660');
      r(0, y0 + 2, 48, 13, '#f4f8fc'); r(0, y0 + 2, 48, 1, '#ffffff'); for (let px = 0; px < 48; px++) { const n = vnoise(px, 3, 5, 4); if (n > .55) r(px, y0 + 4 + Math.round(n * 4), 1, 1, '#d6e2ee'); } r(0, y0 + 12, 48, 3, '#c0d0e2'); for (const ix of [4, 11, 19, 30, 37, 44]) r(ix, y0 + 15, 1, 2 + (ix % 2), '#dbe8f4');
      r(30, y0 - 4, 12, 7, '#8a6a42'); for (let i = 0; i < 6; i++) r(30 + i * 2, y0 - 5 + (i % 2), 2, 1, '#a8864e'); r(30, y0 - 4, 12, 1, '#f4f8fc'); r(34, y0 - 6, 5, 2, '#f4f8fc');
      r(8, y0 - 2, 4, 5, '#5a5660'); r(8, y0 - 2, 4, 1, '#8c8892'); r(9, y0 - 6, 1, 3, '#c9d2de'); r(10, y0 - 8, 1, 2, '#dfe6ee');
      r(19, y0 + 27, 10, 2, '#5e4428'); r(20, y0 + 29, 8, 19, '#7a5632'); r(20, y0 + 29, 8, 1, '#4a3320'); for (let px = 21; px < 28; px += 2) r(px, y0 + 30, 1, 18, '#5e4428'); r(20, y0 + 29, 1, 19, '#9a7446');
      for (const wx of [7, 35]) { r(wx, y0 + 27, 6, 6, '#33241c'); r(wx + 1, y0 + 28, 4, 4, '#ffd76a'); r(wx + 1, y0 + 28, 4, 1, '#fff0b0'); r(wx + 3, y0 + 28, 1, 4, '#33241c'); r(wx - 1, y0 + 33, 8, 1, '#f4f8fc'); }
      return { c: edged(c), ov: OV };
    },
    /* A stone house with a clay tile roof, as in the trading towns on the Black Sea. */
    stone(w, o) {
      const W = w * T, OV = o.flag ? 18 : 8, c = mk(W, 48 + OV), x = c.getContext('2d'), r = R(x), y0 = OV, mid = W >> 1;
      const rf = o.roof === 'blue' ? ['#6a86a4', '#52708e', '#8eaac6'] : ['#c4603f', '#a54a2e', '#e08a68'];
      courses(r, 1, y0 + 19, W - 2, 29, '#e2d5ba', 9, 5, w); r(1, y0 + 19, W - 2, 3, '#b5a688'); r(1, y0 + 19, 1, 29, '#f4ead2'); r(W - 3, y0 + 19, 2, 29, '#bfb092'); r(1, y0 + 45, W - 2, 3, '#b5a688'); r(1, y0 + 45, W - 2, 1, '#cfc2a4');
      for (let y = y0 - 6; y <= y0 + 16; y++) { const inset = Math.max(0, Math.round((y0 + 16 - y) * 5 / 22)); for (let px = inset; px < W - inset; px++) { const k = px % 4; let col = k === 0 ? rf[2] : k === 3 ? rf[1] : rf[0]; if ((y - y0) % 4 === 0) col = dark(col, .2); r(px, y, 1, 1, col); } r(inset, y, 1, 1, rf[2]); r(W - inset - 1, y, 1, 1, dark(rf[1], .2)); }
      r(5, y0 - 8, W - 10, 2, rf[1]); r(5, y0 - 8, W - 10, 1, rf[2]);
      r(0, y0 + 17, W, 2, rf[1]); for (let px = 0; px < W; px += 4) r(px, y0 + 17, 2, 1, rf[2]); r(0, y0 + 18, W, 1, dark(rf[1], .35));
      r(mid - 6, y0 + 30, 12, 18, '#f3ead6'); r(mid - 5, y0 + 29, 10, 1, '#f3ead6'); r(mid - 3, y0 + 28, 6, 1, '#f3ead6'); r(mid - 6, y0 + 30, 1, 18, '#fffaf0'); r(mid + 5, y0 + 30, 1, 18, '#cfc2a4');
      r(mid - 4, y0 + 31, 8, 17, '#5a3d2a'); r(mid - 3, y0 + 30, 6, 1, '#5a3d2a'); r(mid - 4, y0 + 31, 1, 17, '#7a5a40'); r(mid, y0 + 30, 1, 18, '#3f2a1c'); for (const dy of [35, 41]) { r(mid - 3, y0 + dy, 2, 1, '#8a8a92'); r(mid + 2, y0 + dy, 2, 1, '#8a8a92'); } r(mid + 1, y0 + 39, 1, 2, '#e8b93a');
      const wl = Math.round(mid / 2) - 3;
      for (const wx of [wl, W - wl - 6]) { r(wx - 1, y0 + 24, 8, 11, '#f3ead6'); r(wx, y0 + 25, 6, 9, '#22303f'); r(wx + 1, y0 + 24, 4, 1, '#22303f'); r(wx + 1, y0 + 26, 2, 3, '#6f8aa5'); r(wx - 3, y0 + 25, 2, 9, '#3f7a5a'); r(wx + 7, y0 + 25, 2, 9, '#2f6248'); r(wx - 3, y0 + 25, 1, 9, '#5a9a76'); r(wx - 2, y0 + 35, 10, 1, '#b5a688'); }
      if (o.flag) { r(W - 10, 0, 1, y0 - 2, '#5a4630'); r(W - 9, 1, 8, 6, '#c8402f'); r(W - 9, 1, 8, 1, '#e8685a'); r(W - 6, 2, 2, 4, '#f2c14e'); r(W - 7, 3, 4, 2, '#f2c14e'); r(W - 1, 2, 1, 4, '#9a2a20'); }
      return { c: edged(c), ov: OV };
    },
    /* A round merchant ship of the inland sea: a deep hull, a high stern, and a slanted three-cornered sail. */
    ship(w, o) {
      const W = 80, OV = 16, c = mk(W, 48 + OV), x = c.getContext('2d'), r = R(x), y0 = OV;
      const hull = '#7b5030', hd = '#5a381c', hl = '#b07a44';
      const sail = { red: ['#b8322a', '#8f241e'], white: ['#efe9da', '#cfc7b2'], gold: ['#e0b040', '#b88a26'], dark: ['#4a4458', '#373246'] }[o.sail] || ['#efe9da', '#cfc7b2'];
      const topAt = px => y0 + 19 - (px < 14 ? Math.round((14 - px) * .7) : 0) - (px > 56 ? Math.round((px - 56) * .45) : 0);
      const botAt = px => { const t = (px - 40) / 36; return y0 + 41 - Math.round(11 * t * t * t * t) - Math.round(3 * t * t); };
      r(38, 1, 2, y0 + 19, '#4a3320'); r(38, 1, 1, y0 + 19, '#6b4a2b');
      /* the long yard runs from low at the bow to high at the stern, and the sail hangs under it */
      const yardY = px => 16 - (px - 10) * 13 / 58;
      for (let px = 12; px <= 66; px++) { const ty = Math.round(yardY(px)) + 1, by = Math.round(y0 + 15 - Math.abs(px - 24) * (px < 24 ? .9 : .32)); for (let py = ty; py < by; py++) { const band = (px + 2) % 9 === 0; r(px, py, 1, 1, band ? sail[1] : (py - ty) < 2 ? lite(sail[0], .3) : px > 50 ? dark(sail[0], .1) : sail[0]); } if (by > ty) r(px, by - 1, 1, 1, sail[1]); }
      for (let px = 10; px <= 68; px++) { r(px, Math.round(yardY(px)), 1, 1, '#4a3320'); if (px % 2) r(px, Math.round(yardY(px)) - 1, 1, 1, '#6b4a2b'); }
      for (let i = 0; i <= 26; i++) { r(Math.round(39 + i * 30 / 26), Math.round(4 + i * (y0 + 6) / 26), 1, 1, '#33241c'); r(Math.round(38 - i * 26 / 26), Math.round(8 + i * (y0 + 6) / 26), 1, 1, '#33241c'); }
      const fl = o.flag === 'genoa' ? ['#f4f4f0', '#c8102e'] : ['#c8102e', '#f2c14e'];
      r(40, 0, 7, 5, fl[0]); r(40, 0, 7, 1, lite(fl[0], .2)); if (o.flag === 'genoa') { r(43, 0, 1, 5, fl[1]); r(40, 2, 7, 1, fl[1]); } else { r(42, 1, 3, 3, fl[1]); r(41, 2, 1, 1, fl[1]); r(45, 3, 1, 1, fl[1]); } r(47, 1, 1, 3, dark(fl[0], .2));
      r(57, y0 + 4, 19, 10, hl); r(57, y0 + 4, 19, 1, lite(hl, .35)); r(57, y0 + 9, 19, 1, hd); for (const wx of [60, 65, 70]) { r(wx, y0 + 6, 2, 2, '#22303f'); r(wx, y0 + 11, 2, 2, '#22303f'); } for (let px = 57; px < 76; px += 3) r(px, y0 + 2, 2, 2, hl); r(75, y0 + 4, 1, 10, hd);
      r(4, y0 + 8, 8, 5, hl); r(4, y0 + 8, 8, 1, lite(hl, .35)); r(4, y0 + 12, 8, 1, hd);
      for (let px = 4; px <= 75; px++) { const t = topAt(px), b = botAt(px); r(px, t, 1, b - t, hull); r(px, t, 1, 2, hl); r(px, t + 2, 1, 1, hd); for (let y = t + 6; y < b - 1; y += 4) r(px, y, 1, 1, hd); if ((px % 11) === 3) r(px, t + 3, 1, Math.max(0, b - t - 4), dark(hull, .18)); r(px, b - 1, 1, 1, hd); }
      r(74, y0 + 14, 2, 24, hd); r(76, y0 + 24, 2, 14, hull);
      for (const px of [22, 30, 46, 54]) { r(px, y0 + 21, 2, 2, '#22161a'); }
      x.fillStyle = 'rgba(47,116,184,.62)'; for (let px = 4; px <= 77; px++) { const b = px > 75 ? y0 + 38 : botAt(px); if (b > y0 + 35) x.fillRect(px, y0 + 35, 1, b - (y0 + 35)); }
      for (let px = 6; px <= 73; px += 2) r(px, y0 + 35, 1, 1, '#c9e9f8');
      return { c: edged(c), ov: OV };
    },
    boat(w, o) {
      const W = 48, OV = 14, c = mk(W, 32 + OV), x = c.getContext('2d'), r = R(x), y0 = OV;
      r(23, y0 - 13, 2, 18, '#4a3320'); r(23, y0 - 13, 1, 18, '#6b4a2b'); for (let px = 12; px <= 36; px++) { const ty = Math.round(y0 - 4 - (px - 12) * 8 / 24); for (let py = ty; py < y0 + 1 - Math.abs(px - 20) * .3; py++) r(px, py, 1, 1, (px % 7 === 0) ? '#cfc7b2' : py === ty ? '#fffaf0' : '#efe9da'); r(px, ty - 1, 1, 1, '#4a3320'); }
      r(9, y0 + 4, 10, 9, '#b8894f'); r(9, y0 + 4, 10, 1, '#d6a96c'); r(13, y0 + 5, 1, 8, '#8f6636'); r(27, y0 + 2, 9, 11, '#a87a42'); r(27, y0 + 2, 9, 1, '#cb9c5c'); r(31, y0 + 3, 1, 10, '#80582c'); r(19, y0 + 6, 8, 7, '#e3d3b0'); r(19, y0 + 6, 8, 1, '#f5ead0'); r(22, y0 + 6, 1, 7, '#8a6a42');
      for (let px = 2; px <= 45; px++) { const t = (px - 23.5) / 21.5, b = y0 + 25 - Math.round(8 * t * t * t * t) - Math.round(3 * t * t), tp = y0 + 13 - (Math.abs(t) > .8 ? 2 : 0); r(px, tp, 1, b - tp, '#6f4c2c'); r(px, tp, 1, 1, '#a8743f'); r(px, tp + 1, 1, 1, '#8a5c34'); if (px % 9 === 4) r(px, tp + 2, 1, b - tp - 3, '#5e3d1c'); r(px, b - 1, 1, 1, '#4f3218'); }
      x.fillStyle = 'rgba(47,116,184,.62)'; for (let px = 2; px <= 45; px++) x.fillRect(px, y0 + 17, 1, 10);
      for (let px = 3; px <= 44; px += 2) r(px, y0 + 17, 1, 1, '#c9e9f8');
      const d = x.getImageData(0, 0, W, 32 + OV); // the tint must not paint outside the hull
      const hullMask = (px, py) => { const t = (px - 23.5) / 21.5, b = y0 + 25 - Math.round(8 * t * t * t * t) - Math.round(3 * t * t); return px >= 2 && px <= 45 && py < b; };
      for (let py = y0 + 17; py < 32 + OV; py++) for (let px = 0; px < W; px++) if (!hullMask(px, py)) d.data[(py * W + px) * 4 + 3] = 0;
      x.putImageData(d, 0, 0);
      return { c: edged(c), ov: OV };
    },
    /* The White Stupa of Khanbaliq, finished in 1279 CE. It still stands in Beijing. */
    stupa(w, o) {
      const W = 48, OV = 16, c = mk(W, 48 + OV), x = c.getContext('2d'), r = R(x), mid = 24, wh = '#f1eee4';
      /* the temple wall and gate in front */
      r(0, 50, W, 14, '#a8342c'); fleck(r, 0, 52, W, 10, '#a8342c', 3, .08); r(0, 61, W, 3, '#8f8a82'); r(0, 61, W, 1, '#b5b0a8');
      for (let px = 0; px < W; px++) r(px, 47 + (px % 3 === 0 ? 0 : 1), 1, 3, px % 3 === 0 ? '#8e939e' : px % 3 === 1 ? '#6e737e' : '#555a65'); r(0, 50, W, 1, '#3a3040');
      r(mid - 5, 52, 10, 12, '#5a2a1e'); r(mid - 5, 52, 10, 1, '#e8b93a'); r(mid, 53, 1, 11, '#3d1a12'); r(mid - 3, 57, 1, 1, '#e8b93a'); r(mid + 2, 57, 1, 1, '#e8b93a');
      /* three stepped terraces */
      for (const [yy, half, hh] of [[42, 19, 6], [37, 16, 5], [33, 13, 4]]) { r(mid - half, yy, half * 2, hh, '#d9d5c8'); r(mid - half, yy, half * 2, 1, '#f8f6ee'); r(mid + half - 3, yy, 3, hh, '#b9b5a8'); r(mid - half, yy + hh - 1, half * 2, 1, '#a9a598'); for (let px = mid - half + 3; px < mid + half - 2; px += 5) r(px, yy + 2, 1, hh - 3, '#c4c0b2'); }
      for (let px = mid - 12; px < mid + 12; px += 3) { r(px, 31, 2, 2, '#e8dfc4'); r(px, 31, 1, 1, '#ffffff'); }
      /* the body, shaped like an upturned bowl, with iron bands */
      for (let y = 0; y <= 15; y++) { const t = y / 15, half = Math.round(8 + 5.5 * Math.sin(Math.min(1, t * 1.25) * Math.PI / 2) - (t > .8 ? (t - .8) * 9 : 0)); for (let px = mid - half; px < mid + half; px++) { const k = (px - mid + half) / (2 * half); r(px, 15 + y, 1, 1, k < .2 ? '#ffffff' : k > .82 ? '#bcb8aa' : k > .64 ? '#d6d2c4' : wh); } if (y === 4 || y === 8 || y === 12) { r(mid - half, 15 + y, half * 2, 1, '#8f8a7c'); } }
      r(mid - 6, 12, 12, 3, '#d9d5c8'); r(mid - 6, 12, 12, 1, '#f8f6ee'); r(mid + 4, 12, 2, 3, '#b9b5a8');
      /* the spire of thirteen rings, the bronze canopy, and the gilded tip */
      for (let i = 0; i < 9; i++) { const half = Math.max(1, Math.round(4.6 - i * .42)); r(mid - half, 11 - i, half * 2, 1, i % 2 ? '#d9cfae' : '#f1e8c8'); r(mid + half - 1, 11 - i, 1, 1, '#a89c78'); }
      r(mid - 5, 1, 10, 1, '#b88a26'); r(mid - 4, 2, 8, 1, '#8a6a1c'); for (let px = mid - 5; px < mid + 5; px += 2) r(px, 2, 1, 2, '#e8b93a'); r(mid - 1, 0, 2, 1, '#fff0b0');
      return { c: edged(c), ov: OV };
    },
    /* The great brick minaret of Urgench, about 60 meters tall. It still stands in Turkmenistan. */
    minaret(w, o) {
      const W = 22, OV = 48, c = mk(W, 16 + OV), x = c.getContext('2d'), r = R(x), mid = 11, H = 16 + OV, br = '#c99a62';
      const halfAt = y => 3 + 4.6 * (y - 7) / (H - 10);
      for (let y = 7; y < H - 3; y++) { const half = Math.round(halfAt(y)); for (let px = mid - half; px < mid + half; px++) { const k = (px - mid + half) / (2 * half), n = h2(px, y, 6); let col = k < .25 ? lite(br, .26) : k > .75 ? dark(br, .26) : n < .2 ? dark(br, .08) : br; if (y % 3 === 0) col = dark(col, .1); r(px, y, 1, 1, col); } }
      for (const y of [13, 21, 30, 40, 50]) { const half = Math.round(halfAt(y)); r(mid - half, y, half * 2, 2, '#8a5a34'); for (let px = mid - half; px < mid + half; px += 2) r(px, y, 1, 1, '#e8d2a0'); r(mid - half, y + 1, half * 2, 1, y === 21 || y === 40 ? '#2aa198' : '#a8744a'); }
      r(mid - 5, 5, 10, 2, '#a8744a'); r(mid - 5, 5, 10, 1, '#e3be8a'); r(mid - 3, 1, 6, 4, br); r(mid - 3, 1, 2, 4, lite(br, .26)); r(mid + 1, 1, 2, 4, dark(br, .26)); r(mid - 1, 2, 2, 3, '#33241c'); r(mid - 3, 0, 6, 1, '#a8744a');
      r(mid - 9, H - 3, 18, 3, '#b08a5e'); r(mid - 9, H - 3, 18, 1, '#d8b888');
      return { c: edged(c), ov: OV, dx: -3 };
    },
    /* A cliff of cave temples, with wooden porches and painted doorways. */
    caves(w, o) {
      const W = w * T, OV = 12, c = mk(W, 32 + OV), x = c.getContext('2d'), r = R(x), H = 32 + OV, rock = '#c9a56e';
      for (let px = 0; px < W; px++) { const top = Math.round(3 + 3 * vnoise(px, 0, 7, 2) + (px < 3 ? 3 - px : px > W - 4 ? px - (W - 4) : 0)); for (let py = top; py < H; py++) { const n = vnoise(px, py * 2.2, 5, 8), k = (py - top) / (H - top); r(px, py, 1, 1, py - top < 2 ? lite(rock, .3) : n < .34 ? dark(rock, .12 + k * .1) : n > .7 ? lite(rock, .1) : dark(rock, k * .12)); } }
      for (let py = 9; py < H - 4; py += 7) for (let px = 0; px < W; px++) if (h2(px, py, 3) < .7) r(px, py + Math.round(vnoise(px, py, 9, 1) * 2), 1, 1, dark(rock, .22));
      const door = (dx, dy, dw, dh) => { r(dx, dy + 1, dw, dh - 1, '#2a1c1a'); r(dx + 1, dy, dw - 2, 1, '#2a1c1a'); r(dx, dy + dh - 1, dw, 1, '#5a3a28'); r(dx + dw, dy + 2, 1, dh - 2, lite(rock, .2)); };
      for (const [dx, dy] of [[4, 10], [13, 9], [W - 20, 10], [W - 9, 9]]) door(dx, dy, 4, 6);
      for (const [dx, dy] of [[3, 30], [12, 29], [W - 8, 30]]) door(dx, dy, 5, 9);
      r(2, 17, W - 4, 1, '#7a5632'); r(2, 18, W - 4, 1, '#5e4428'); for (let px = 3; px < W - 3; px += 5) r(px, 19, 1, 3, '#5e4428'); r(2, 14, W - 4, 1, '#9a7446'); for (let px = 2; px < W - 2; px += 4) r(px, 15, 1, 2, '#7a5632');
      /* one painted wooden porch in front of a larger cave */
      const px0 = (W >> 1) - 5;
      r(px0 - 1, 24, 14, 2, '#6e737e'); for (let i = 0; i < 14; i += 3) r(px0 - 1 + i, 24, 1, 2, '#9095a0'); r(px0 - 2, 26, 16, 1, '#3a3040'); r(px0 - 2, 23, 1, 2, '#6e737e'); r(px0 + 13, 23, 1, 2, '#6e737e');
      r(px0, 27, 12, 13, '#2a1c1a'); r(px0, 27, 2, 13, '#a8342c'); r(px0 + 10, 27, 2, 13, '#8a2a24'); r(px0, 27, 12, 2, '#2f6a58'); r(px0 + 2, 28, 8, 1, '#e8b93a'); r(px0 + 5, 31, 2, 6, '#c9953a'); r(px0 + 4, 33, 4, 4, '#c9953a'); r(px0 + 5, 30, 2, 1, '#e8b93a');
      for (let i = 0; i < 5; i++) r(px0 - 7 + i, H - 2 - i * 2, 3, 2, '#b08a58');
      return { c: edged(c), ov: OV };
    }
  };
  function building(e) {
    return once(['b', e.type, e.w, e.roof || '', e.color || '', e.goods || '', e.sail || '', e.dome ? 1 : 0, e.flag || '', e.sign ? 1 : 0, e.snow ? 1 : 0].join('|'), () => BLD[e.type](e.w, e));
  }

  /* ---------- ground ---------- */
  const GROUND = {
    plaza: ['#c2b49c', '#b6a890', '#cdc0a9', '#a39680', '#d6cab5'],
    dirt:  ['#bf9966', '#b38d5b', '#c9a574', '#977446', '#d6b688'],
    sand:  ['#e9cf8e', '#e0c584', '#f0d99c', '#c9a967', '#f8e6b4'],
    grass: ['#6aa84f', '#5f9d46', '#78b45a', '#467d36', '#96cc74'],
    snow:  ['#edf2f8', '#d9e4ef', '#ffffff', '#c1d0e1', '#f8fbfe']
  };
  const TRACK = {
    plaza: ['#dcd4c2', '#c9c0ad', '#ebe4d4', '#a89f8c'],
    dirt:  ['#d8bc8e', '#c9ab7a', '#e4cca2', '#b3945f'],
    sand:  ['#d6b678', '#c7a666', '#e2c68c', '#b08f52'],
    grass: ['#cbad7a', '#bb9b66', '#d9bf90', '#a38450'],
    snow:  ['#bfae98', '#ad9b84', '#d0c2ae', '#948268']
  };
  function groundAt(kind, X, Y) {
    const p = GROUND[kind];
    if (kind === 'plaza') {                                        // flagstones, laid in rows
      const k = Y >> 3, off = (k * 5) % 12, sx = Math.floor((X + off) / 12), ix = (X + off) % 12, iy = Y & 7;
      if (iy === 7 || ix === 11) return p[3];
      const n = h2(sx, k, 1), base = n < .24 ? p[1] : n > .8 ? p[2] : p[0];
      if (iy === 0 && n > .45) return p[4];
      return h2(X, Y, 2) < .035 ? p[1] : base;
    }
    if (kind === 'sand') {                                         // thin ripples that the wind leaves
      const v = Math.sin((X * .38 + Y * 1.2) / 1.9 + vnoise(X, Y, 14, 3) * 7), n = vnoise(X, Y, 26, 5);
      if (h2(X, Y, 4) < .008) return p[3];
      if (v > .93 && n > .3) return p[4];
      if (v < -.95 && n < .7) return p[1];
      return n > .7 ? p[2] : n < .26 ? p[1] : p[0];
    }
    if (kind === 'snow') {
      const n = vnoise(X, Y, 15, 6) * .7 + vnoise(X, Y, 5, 7) * .3;
      if (h2(X, Y, 8) < .008) return p[2];
      return n < .34 ? p[3] : n < .46 ? p[1] : n > .74 ? p[4] : p[0];
    }
    const n = vnoise(X, Y, 11, kind === 'grass' ? 4 : 9) * .68 + vnoise(X, Y, 5, 5) * .32, s = h2(X, Y, 6);
    if (kind === 'grass') { if (s < .012) return p[3]; if (s > .99) return p[4]; return n < .4 ? p[1] : n > .62 ? p[2] : p[0]; }
    if (s < .01) return p[3]; if (s > .99) return p[4];
    return n < .38 ? p[1] : n > .66 ? p[2] : p[0];
  }
  const isTrack = v => v === ',' || v === '+';
  function paintMap(world, mapId, frame) {
    const m = world.maps[mapId], L = m.look, hasWater = m.rows.some(row => row.indexOf('~') >= 0);
    return once('map|' + mapId + '|' + (hasWater ? frame : 0), () => {
      const CW = world.cols * T, CH = world.rows * T, c = mk(CW, CH), x = c.getContext('2d'), r = R(x);
      const at = (tx, ty) => (tx >= 0 && ty >= 0 && ty < world.rows && tx < world.cols) ? m.rows[ty][tx] : null;
      const img = x.createImageData(CW, CH), D = img.data, hex = {};
      const put = (X, Y, h) => { const v = hex[h] || (hex[h] = rgb(h)), i = (Y * CW + X) * 4; D[i] = v[0]; D[i + 1] = v[1]; D[i + 2] = v[2]; D[i + 3] = 255; };
      const tr = TRACK[L.base], stoneRoad = L.path === 'stone';
      for (let ty = 0; ty < world.rows; ty++) for (let tx = 0; tx < world.cols; tx++) {
        const ch = m.rows[ty][tx], px = tx * T, py = ty * T;
        const tk = isTrack(ch), open = (a, b) => { const v = at(a, b); return v === null || isTrack(v); };
        const eu = tk && !open(tx, ty - 1), ed = tk && !open(tx, ty + 1), el = tk && !open(tx - 1, ty), er = tk && !open(tx + 1, ty);
        const runH = tk && (open(tx - 1, ty) || open(tx + 1, ty)), runV = tk && (open(tx, ty - 1) || open(tx, ty + 1));
        const water = ch === '~', wl = (a, b) => { const v = at(a, b); return v !== null && v !== '~'; };
        const nb = water ? [wl(tx - 1, ty), wl(tx + 1, ty), wl(tx, ty - 1), wl(tx, ty + 1), wl(tx - 1, ty - 1), wl(tx + 1, ty - 1), wl(tx - 1, ty + 1), wl(tx + 1, ty + 1)] : null;
        for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
          const X = px + i, Y = py + j;
          if (water) {
            let d = 99;
            if (nb[0]) d = Math.min(d, i); if (nb[1]) d = Math.min(d, 15 - i); if (nb[2]) d = Math.min(d, j); if (nb[3]) d = Math.min(d, 15 - j);
            if (nb[4]) d = Math.min(d, Math.hypot(i, j)); if (nb[5]) d = Math.min(d, Math.hypot(15 - i, j)); if (nb[6]) d = Math.min(d, Math.hypot(i, 15 - j)); if (nb[7]) d = Math.min(d, Math.hypot(15 - i, 15 - j));
            d += (vnoise(X, Y, 4, 2) - .5) * 2.4;
            const glint = ((Y + frame * 3 + (X >> 3) * 2) % 7 === 0) && h2(X >> 1, Y + frame * 11, 5) < .5;
            let col;
            if (d < 1.2) col = (X + Y + frame) % 3 ? '#dff3fb' : '#9fd6ee';
            else if (d < 3.4) col = '#6fb6e2';
            else if (d < 7) col = glint ? '#8ccdf0' : '#4b95cf';
            else if (d < 12) col = glint ? '#6fb6e2' : '#3b82c2';
            else col = glint ? '#5aa2d8' : (vnoise(X, Y, 9, 1) < .4 ? '#2b66a6' : '#3072b4');
            put(X, Y, col); continue;
          }
          if (tk) {
            const de = Math.min(eu ? j : 99, ed ? 15 - j : 99, el ? i : 99, er ? 15 - i : 99), wob = h2(X, Y, 12);
            if (stoneRoad) {
              if (de === 0) { put(X, Y, tr[3]); continue; }
              const k2 = Y >> 3, off = (k2 % 2) * 8, ix = (X + off) % 16, iy = Y & 7, n = h2(Math.floor((X + off) / 16), k2, 3);
              put(X, Y, (iy === 7 || ix === 15) ? tr[1] : iy === 0 && n > .5 ? tr[2] : n < .3 ? tr[1] : n > .85 ? tr[2] : wob < .03 ? tr[1] : tr[0]); continue;
            }
            if (de < 1 + (wob < .45 ? 1 : 0) + (wob < .12 ? 1 : 0)) { put(X, Y, groundAt(L.base, X, Y)); continue; }
            const n = vnoise(X, Y, 9, 14) * .7 + vnoise(X, Y, 4, 16) * .3, ruts = L.base === 'dirt' || L.base === 'grass';
            let col = de < 2 ? tr[1] : n < .34 ? tr[1] : n > .7 ? tr[2] : tr[0];
            if (ruts && ((runH && (j === 5 || j === 10)) || (runV && !runH && (i === 5 || i === 10))) && h2(X >> 2, Y >> 2, 15) < .55) col = tr[1];
            if (wob > .99) col = tr[3];
            put(X, Y, col); continue;
          }
          put(X, Y, groundAt(L.base, X, Y));
        }
      }
      x.putImageData(img, 0, 0);
      const g0 = GROUND[L.base];
      /* soft shade, cast toward the lower right */
      const shade = (sx, sy, sw, sh, a) => { x.fillStyle = `rgba(38,22,58,${a === undefined ? .2 : a})`; x.fillRect(Math.round(sx), Math.round(sy), Math.round(sw), Math.round(sh)); };
      for (const e of m.ents) {
        if (e.kind !== 'bld' || e.type === 'ship' || e.type === 'boat') continue;
        const bx = e.x * T, by = e.y * T, bw = e.w * T, bh = (e.h || 1) * T;
        if (e.type === 'minaret') { for (let i = 0; i < 26; i++) shade(bx + 12 + i, by + 9 + i * .42, 1, Math.max(2, 7 - i * .2), .2); continue; }
        if (e.type === 'tent' || e.type === 'yurt' || e.type === 'cart' || e.type === 'wagon' || e.type === 'stupa') { for (let j = 0; j < 5; j++) shade(bx + 5 + j * 2, by + bh - 3 + j, bw - 4 - j, 1, j < 3 ? .2 : .12); continue; }
        const deep = e.type === 'stall' ? 4 : 6;
        shade(bx + 3, by + bh, bw - 1, 3, .22); shade(bx + 5, by + bh + 3, bw - 3, 1, .13);
        for (let i = 0; i < deep; i++) shade(bx + bw + i, by + 10 + i, 1, bh - 8 - i + (i < 3 ? 2 : 0), i < deep - 2 ? .2 : .1);
      }
      for (let ty = 0; ty < world.rows; ty++) for (let tx = 0; tx < world.cols; tx++) {
        const ch = m.rows[ty][tx], px = tx * T, py = ty * T;
        if (ch === 'T') { for (let j = 0; j < 5; j++) { const half = [5, 7, 8, 7, 5][j]; shade(px + 11 - half, py + 11 + j, half * 2, 1, .17); } }
        if (ch !== '#' && ch !== '~' && ch !== '^' && ch !== 'D') {
          if (at(tx, ty - 1) === '#' && at(tx, ty) !== '#') { shade(px, py, T, 3, .2); shade(px, py + 3, T, 1, .1); }
          if (at(tx - 1, ty) === '#') { shade(px, py, 2, T, .16); }
        }
      }
      /* features that sit on the ground */
      const rnd0 = rng(mapId.length * 131 + 7);
      for (let ty = 0; ty < world.rows; ty++) for (let tx = 0; tx < world.cols; tx++) {
        const ch = m.rows[ty][tx], px = tx * T, py = ty * T, rnd = rng(tx * 7919 + ty * 104729 + 17);
        if (ch === '.' || ch === '*') {                             // tufts, pebbles, and drifts, placed by chance
          const k = rnd();
          if (L.base === 'grass' && k < .5) { const gx = px + 2 + (rnd() * 11 | 0), gy = py + 4 + (rnd() * 9 | 0); r(gx, gy, 1, 3, g0[3]); r(gx + 1, gy + 1, 1, 2, g0[3]); r(gx + 2, gy, 1, 3, g0[1]); r(gx + 1, gy, 1, 1, g0[4]); }
          if (L.base === 'dirt' && k < .22) { const gx = px + 2 + (rnd() * 10 | 0), gy = py + 4 + (rnd() * 9 | 0); r(gx, gy, 3, 2, g0[3]); r(gx, gy, 2, 1, g0[4]); r(gx + 3, gy + 1, 1, 1, '#7a6a4e'); }
          else if (L.base === 'dirt' && k > .86) { const gx = px + 3 + (rnd() * 9 | 0), gy = py + 5 + (rnd() * 8 | 0); r(gx, gy, 1, 2, '#7d8a4a'); r(gx + 1, gy - 1, 1, 3, '#94a25a'); r(gx + 2, gy, 1, 2, '#7d8a4a'); }
          if (L.base === 'sand' && k < .1) { const gx = px + 3 + (rnd() * 9 | 0), gy = py + 5 + (rnd() * 8 | 0); r(gx, gy, 2, 1, '#b5975a'); r(gx + 3, gy + 1, 1, 1, '#a88a50'); r(gx, gy - 1, 1, 1, g0[4]); }
          if (L.base === 'snow' && k < .16) { const gx = px + 3 + (rnd() * 8 | 0), gy = py + 5 + (rnd() * 7 | 0); r(gx, gy, 4, 2, '#8e96a6'); r(gx, gy, 3, 1, '#b8c0ce'); r(gx, gy - 1, 3, 1, '#ffffff'); r(gx + 1, gy + 2, 4, 1, g0[3]); }
          else if (L.base === 'snow' && k > .9) { const gx = px + 3 + (rnd() * 9 | 0), gy = py + 6 + (rnd() * 7 | 0); r(gx, gy - 3, 1, 4, '#8a7a5a'); r(gx - 1, gy - 2, 1, 1, '#8a7a5a'); r(gx + 1, gy - 3, 1, 1, '#8a7a5a'); }
          if (L.base === 'plaza' && k < .07) { const gx = px + 3 + (rnd() * 9 | 0), gy = py + 4 + (rnd() * 8 | 0); r(gx, gy, 1, 1, '#7d8a4a'); r(gx + 1, gy + 1, 1, 1, '#94a25a'); }
        }
        if (ch === '~') continue;
        if (ch === '#') {
          const st = L.wall === 'stone', P = st ? { top: '#a7a7b5', tl: '#c4c4d0', face: '#8a8a98', fd: '#6c6c7a', m: '#5a5a66' } : { top: '#d2b082', tl: '#e8cca2', face: '#b59064', fd: '#96764c', m: '#a07e52' };
          const isW = (a, b) => at(a, b) === '#';
          if (isW(tx, ty + 1)) {
            r(px, py, T, T, P.top);
            for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { const n = h2(px + i, py + j, 21); if (n < .07) r(px + i, py + j, 1, 1, P.fd); else if (n > .93) r(px + i, py + j, 1, 1, P.tl); }
            if (st) { r(px, py + 7, T, 1, P.face); r(px, py + 15, T, 1, P.face); }
            if (!isW(tx - 1, ty)) r(px, py, 2, T, P.tl); if (!isW(tx + 1, ty)) { r(px + T - 3, py, 3, T, P.face); r(px + T - 1, py, 1, T, P.fd); } if (!isW(tx, ty - 1)) r(px, py, T, 2, P.tl);
            if (L.snow) { const x0 = isW(tx - 1, ty) ? 0 : 1, x1 = isW(tx + 1, ty) ? T : T - 3; for (let j = 0; j < T; j++) for (let i = x0; i < x1; i++) { const n = vnoise(px + i, py + j, 6, 44); r(px + i, py + j, 1, 1, n < .3 ? '#d3deea' : n > .75 ? '#ffffff' : '#edf2f8'); } }
          } else {
            r(px, py, T, 6, P.top); r(px, py, T, 1, P.tl); r(px, py + 5, T, 1, P.fd);
            if (st) { for (let i = 0; i < T; i += 8) { r(px + i, py, 5, 3, P.tl); r(px + i + 5, py, 3, 2, P.face); } }
            else { for (let i = 0; i < T; i++) if (h2(px + i, py, 23) < .3) r(px + i, py + 1 + (h2(px + i, py, 24) * 3 | 0), 1, 1, P.tl); }
            r(px, py + 6, T, 10, P.face);
            if (st) { for (let j = 6, k2 = 0; j < 16; j += 3, k2++) { r(px, py + j + 2, T, 1, P.m); for (let i = (k2 % 2) * 4 + ((tx * 3) % 4); i < T; i += 8) r(px + i, py + j, 1, 2, P.m); } for (let i = 0; i < T; i++) if (h2(px + i, py, 25) < .2) r(px + i, py + 7 + (h2(px + i, py, 26) * 8 | 0), 1, 1, '#9c9caa'); }
            else { for (let j = 8; j < 15; j += 3) for (let i = 0; i < T; i++) if (h2(px + i, py + j, 27) < .5) r(px + i, py + j, 1, 1, P.m); for (let k2 = 0; k2 < 3; k2++) { const gx = px + (h2(tx, ty, 30 + k2) * 12 | 0), gy = py + 8 + (h2(tx, ty, 40 + k2) * 5 | 0); r(gx, gy, 3, 2, P.top); r(gx, gy + 2, 3, 1, P.fd); } }
            r(px, py + 6, T, 1, P.fd); r(px, py + 15, T, 1, P.fd);
            if (L.snow) { r(px, py, T, 5, '#edf2f8'); r(px, py, T, 1, '#ffffff'); for (let i = 0; i < T; i++) { const n = h2(px + i, py, 45); r(px + i, py + 4, 1, 1, n < .5 ? '#d3deea' : '#edf2f8'); if (n < .35) r(px + i, py + 5, 1, 1 + (n < .12 ? 1 : 0), '#edf2f8'); } }
          }
        } else if (ch === 'D') {                                    // big dunes: a bright crest, then a face in shade
          const isD = (a, b) => { const v = at(a, b); return v === 'D' || v === null; };
          const nL = !isD(tx - 1, ty), nR = !isD(tx + 1, ty), nU = !isD(tx, ty - 1), nB = !isD(tx, ty + 1);
          const cUL = !isD(tx - 1, ty - 1), cUR = !isD(tx + 1, ty - 1), cBL = !isD(tx - 1, ty + 1), cBR = !isD(tx + 1, ty + 1);
          for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
            const X = px + i, Y = py + j;
            let d = 99, lee = false;                                // how far inside the dune field this pixel lies
            if (nL && i < d) { d = i; lee = false; } if (nU && j < d) { d = j; lee = false; }
            if (nR && 15 - i < d) { d = 15 - i; lee = true; } if (nB && 15 - j < d) { d = 15 - j; lee = true; }
            if (cUL) { const q = Math.hypot(i, j); if (q < d) { d = q; lee = false; } } if (cUR) { const q = Math.hypot(15 - i, j); if (q < d) { d = q; lee = true; } }
            if (cBL) { const q = Math.hypot(i, 15 - j); if (q < d) { d = q; lee = true; } } if (cBR) { const q = Math.hypot(15 - i, 15 - j); if (q < d) { d = q; lee = true; } }
            const edge = 1.5 + vnoise(X, Y, 7, 91) * 6.5;
            if (d < edge) { if (lee && d > edge - 2.6) r(X, Y, 1, 1, '#d4b26e'); continue; }
            if (d < edge + 1.5) { r(X, Y, 1, 1, lee ? '#bd9454' : '#fff1c8'); continue; }
            const u = (((Y + .34 * X + 3.2 * Math.sin(X / 9.5) + 2 * Math.sin(X / 23 + 1)) % 16) + 16) % 16, n = h2(X, Y, 31);
            r(X, Y, 1, 1, u < 1.2 ? '#fff1c8' : u < 3 ? '#b88e50' : u < 6.2 ? (n < .5 ? '#c59c5c' : '#cba463') : u < 9 ? '#d9b874' : u < 13 ? (n < .12 ? '#e9cf8e' : '#e2c683') : '#f0d99c');
          }
        } else if (ch === 'd') {                                    // a low ripple you can walk over
          for (let i = 1; i < T - 1; i++) { const cy = py + 7 + Math.round(Math.sin((tx * 16 + i) / 6 + ty * 2) * 2.2), end = i < 3 || i > 12; r(px + i, cy, 1, 1, '#fff1c8'); r(px + i, cy + 1, 1, end ? 1 : 2, '#c9a560'); if (!end) r(px + i, cy + 3, 1, 1, '#d9b874'); }
        } else if (ch === 'f') {
          const w = '#8a6238', d = '#5e3d1c', l = '#b0854f', vert = at(tx, ty - 1) === 'f' || at(tx, ty + 1) === 'f' || isTrack(at(tx, ty - 1)) || isTrack(at(tx, ty + 1));
          if (vert) { shade(px + 9, py + 2, 2, T, .14); r(px + 7, py, 1, T, l); r(px + 8, py, 1, T, w); r(px + 6, py + 3, 4, 10, w); r(px + 6, py + 3, 4, 1, l); r(px + 6, py + 4, 1, 9, l); r(px + 9, py + 4, 1, 9, d); r(px + 6, py + 12, 4, 1, d); }
          else { shade(px, py + 13, T, 2, .14); for (const dy of [5, 10]) { r(px, py + dy, T, 2, w); r(px, py + dy, T, 1, l); } for (const dx of [2, 10]) { r(px + dx, py + 2, 3, 12, w); r(px + dx, py + 2, 3, 1, l); r(px + dx + 2, py + 3, 1, 11, d); } }
        } else if (ch === '*') {
          if (L.base === 'grass') for (const [dx, dy, cc] of [[3, 4, '#ffffff'], [9, 7, '#ffe84a'], [5, 11, '#f08ad0'], [12, 12, '#ffffff'], [12, 3, '#ffe84a']]) { r(px + dx, py + dy, 2, 2, cc); r(px + dx + 1, py + dy + 1, 1, 1, dark(cc, .2)); r(px + dx, py + dy + 2, 1, 2, g0[3]); }
          else if (L.base === 'sand') { for (const [dx, dy, len] of [[5, 10, 5], [8, 9, 6], [11, 10, 4]]) { r(px + dx, py + dy - len, 1, len, '#8a7a4a'); r(px + dx - 1, py + dy - len + 1, 1, 2, '#a8985a'); r(px + dx + 1, py + dy - len, 1, 2, '#a8985a'); } r(px + 4, py + 10, 9, 1, '#b5975a'); }
          else if (L.base === 'snow') { r(px + 4, py + 8, 7, 4, '#8e96a6'); r(px + 4, py + 8, 6, 1, '#c9d2de'); r(px + 5, py + 7, 5, 1, '#ffffff'); r(px + 5, py + 12, 7, 1, g0[3]); }
          else { r(px + 3, py + 9, 4, 2, g0[3]); r(px + 3, py + 9, 3, 1, g0[4]); r(px + 10, py + 5, 3, 2, g0[3]); r(px + 10, py + 5, 2, 1, g0[4]); r(px + 8, py + 12, 1, 2, '#7d8a4a'); r(px + 9, py + 11, 1, 3, '#94a25a'); }
        } else if (ch === '=') {                                    // a dock of planks on posts
          r(px, py, T, T, '#a9824f'); for (let i = 0; i < T; i++) { const n = h2(px + i, py >> 2, 51); if (n < .3) r(px + i, py, 1, T, '#9c7645'); } for (const dy of [3, 7, 11, 15]) r(px, py + dy, T, 1, '#7d5c34'); r(px, py, T, 1, '#c9a26a');
          for (const [dx, dy] of [[2, 1], [12, 9], [7, 5], [4, 13], [14, 2]]) r(px + dx, py + dy, 1, 1, '#4e3822');
          if (at(tx - 1, ty) === '~') { r(px, py, 2, T, '#5e4428'); r(px, py + 4, 3, 4, '#6b4a2b'); } if (at(tx + 1, ty) === '~') { r(px + T - 2, py, 2, T, '#5e4428'); r(px + T - 3, py + 9, 3, 4, '#6b4a2b'); }
          if (at(tx, ty + 1) === '~') { r(px, py + T - 2, T, 2, '#5e4428'); r(px + 3, py + T - 2, 3, 2, '#3f2c1a'); r(px + 11, py + T - 2, 3, 2, '#3f2c1a'); }
          if (at(tx, ty - 1) === '~') r(px, py, T, 1, '#dcbd8a');
        } else if (ch === 'g' || (ch === 'T' && L.base === 'sand')) {   // green ground at a spring
          const isG = (a, b) => { const v = at(a, b); return v === 'g' || v === 'T'; };
          const up = isG(tx, ty - 1), dn = isG(tx, ty + 1), lf = isG(tx - 1, ty), rt = isG(tx + 1, ty);
          for (let y = 0; y < T; y++) for (let i = 0; i < T; i++) {
            const wob = h2(px + i, py + y, 61), d = Math.min(lf ? 99 : i, rt ? 99 : 15 - i, up ? 99 : y, dn ? 99 : 15 - y);
            const cx = (!lf && i < 6) ? 6 - i : (!rt && i > 9) ? i - 9 : 0, cy = (!up && y < 6) ? 6 - y : (!dn && y > 9) ? y - 9 : 0;
            if (d < 1 + (wob < .4 ? 1 : 0) || (cx && cy && cx * cx + cy * cy > 30 - wob * 8)) continue;
            r(px + i, py + y, 1, 1, d < 3 ? (wob < .5 ? '#8a9a4a' : GROUND.grass[1]) : groundAt('grass', px + i, py + y));
          }
          for (let k2 = 0; k2 < 3; k2++) { const gx = px + 4 + (rnd() * 8 | 0), gy = py + 5 + (rnd() * 6 | 0); r(gx, gy, 1, 3, GROUND.grass[3]); r(gx + 1, gy + 1, 1, 2, GROUND.grass[3]); r(gx + 1, gy, 1, 1, GROUND.grass[4]); }
        }
      }
      /* mountains, painted from the back row forward so near peaks cover far ones */
      const rk = L.snow ? ['#8791a3', '#aeb8c8', '#636c7e', '#4e5666'] : ['#8d7c68', '#b19d85', '#6a5b4c', '#54473a'];
      for (let ty = 0; ty < world.rows; ty++) for (let tx = 0; tx < world.cols; tx++) {
        if (m.rows[ty][tx] !== '^') continue;
        const px = tx * T, py = ty * T;
        for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) { const n = vnoise(px + i, py + j, 6, 71); r(px + i, py + j, 1, 1, n < .42 ? rk[3] : rk[2]); }
      }
      const peak = (ax, ay, base, slope, cap, seed) => {
        for (let y = Math.max(0, ay); y < base; y++) {
          const k = y - ay, half = Math.max(1, Math.round(k * slope)), ridge = ax + Math.round(Math.sin(k * .55 + seed) * 1.6 + k * .12);
          for (let X = Math.max(0, ax - half); X < Math.min(CW, ax + half); X++) {
            const lit = X < ridge, n = h2(X, y, 75), line2 = cap - (lit ? 0 : 3) + Math.round(Math.sin(X * 1.3 + seed) * 1.5);
            let col = lit ? (n < .07 ? rk[0] : rk[1]) : (n < .07 ? rk[2] : rk[0]);
            if (k < line2) col = lit ? '#ffffff' : (n < .12 ? '#b9c8da' : '#d3deea');
            else if (!lit && X >= ax + half - 2) col = rk[2];
            else if (lit && X === ridge - 1 && k > 2) col = lite(rk[1], .25);
            r(X, y, 1, 1, col);
          }
          if (k > 1 && ax - half - 1 >= 0) r(ax - half - 1, y, 1, 1, rk[3]);
        }
      };
      for (let ty = 0; ty < world.rows; ty++) for (let tx = 0; tx < world.cols; tx++) {
        if (m.rows[ty][tx] !== '^') continue;
        const px = tx * T, py = ty * T, up = at(tx, ty - 1) === '^' || at(tx, ty - 1) === null, below = at(tx, ty + 1), rimRow = below === null && !up;
        const q = h2(tx, ty, 72), big = q < .45, base = py + T, snowCap = (L.snow ? 8 : 4) + (h2(tx, ty, 74) * 4 | 0);
        if (rimRow) peak(px + 8 + (tx % 2 ? 5 : -4), py + 6 + (h2(tx, ty, 78) * 3 | 0), base, .8, snowCap - 3, tx + ty);
        const H = up ? (big ? 23 + (h2(tx, ty, 73) * 7 | 0) : 14 + (h2(tx, ty, 73) * 5 | 0)) : 14;
        if (up && !big && q > .8) continue;                         // some tiles stay as bare slope
        peak(px + 3 + (h2(tx, ty, 76) * 10 | 0), base - H, base, rimRow ? .85 : big ? .6 : .7, snowCap + (big ? 3 : 0), tx * 3 + ty);
        if (below !== '^' && below !== null) { for (let i = 0; i < T; i++) { const hgt = 1 + (h2(px + i, py, 77) * 3 | 0); r(px + i, py + T - hgt, 1, hgt, rk[3]); } if (L.snow) for (let i = 0; i < T; i += 3) r(px + i, py + T - 1, 2, 1, '#dbe5ef'); }
      }
      for (const d of (L.decor || [])) { const im = sprite(d.sprite, !!d.flip, 0); x.drawImage(im, Math.round(d.x * T), Math.round(d.y * T - im.height)); }
      return c;
    });
  }

  /* ---------- pictures for the ledger cards ---------- */
  const ICONS = {
    silk(g) {
      rect(g, 4, 5, 15, 9, '#c2255c'); rect(g, 4, 5, 15, 2, '#f06595'); rect(g, 4, 12, 15, 2, '#8f1a44'); for (const x of [8, 12, 16]) rect(g, x, 7, 1, 5, '#a61e4d');
      ell(g, 4.5, 9.5, 2.6, 4.6, '#e64980'); ell(g, 4.5, 9.5, 1.2, 2.4, '#8f1a44'); g.set(4, 8, '#f8d7e3');
      rect(g, 15, 12, 6, 3, '#c2255c'); rect(g, 16, 15, 6, 3, '#d6336c'); rect(g, 14, 18, 8, 4, '#c2255c');
      rect(g, 15, 12, 6, 1, '#f06595'); rect(g, 16, 15, 6, 1, '#f783ac'); rect(g, 14, 18, 8, 1, '#f06595'); rect(g, 14, 21, 8, 1, '#e8b93a'); g.set(21, 13, '#8f1a44'); g.set(16, 16, '#a61e4d'); g.set(21, 19, '#8f1a44');
    },
    rice(g) {
      line(g, 5, 22, 9, 4, 1, '#8a9a3a'); for (const [x, y] of [[8, 4], [10, 5], [7, 7], [10, 8], [6, 10], [9, 11], [8, 2], [11, 3]]) { rect(g, x, y, 2, 2, '#e8c860'); g.set(x, y, '#fbe9a0'); }
      line(g, 6, 14, 2, 10, 1, '#8a9a3a'); line(g, 6, 17, 3, 15, 1, '#6a7a2a');
      ell(g, 16, 17.5, 6.6, 4.6, '#7fb59a'); ell(g, 16, 15.4, 6.6, 2.2, '#f8f6ec'); ell(g, 16, 14.4, 4.6, 2, '#ffffff'); for (const [x, y] of [[13, 14], [16, 13], [19, 15], [15, 16], [18, 13]]) g.set(x, y, '#d8d4c4');
      rect(g, 10, 17, 13, 1, '#5a9a7c'); rect(g, 13, 21, 6, 1, '#4a8068'); rect(g, 11, 19, 1, 2, '#a6d4be');
    },
    horses(g) {
      const c = '#9a6a3c', dk = '#7a5028', mane = '#2a1a12';
      line(g, 17, 22, 13, 10, 8, c); ell(g, 9.5, 9.5, 5.6, 3.8, c); rect(g, 2, 9, 5, 5, c); rect(g, 12, 2, 2, 4, c); g.set(14, 4, dk);
      rim(g, .22, .22);
      rect(g, 2, 12, 3, 2, '#c9a68a'); g.set(3, 12, '#3a2616'); g.set(9, 8, '#1a1010'); g.set(10, 8, '#1a1010'); g.set(9, 7, '#e8dcc8');
      line(g, 14, 3, 21, 16, 3, mane); for (const [x, y] of [[12, 6], [11, 5], [20, 19], [21, 21]]) g.set(x, y, mane);
      line(g, 6, 9, 8, 14, 1, '#a8342c'); line(g, 12, 6, 13, 13, 1, '#a8342c'); line(g, 4, 11, 12, 12, 1, '#a8342c'); g.set(7, 11, '#e8b93a'); g.set(12, 9, '#e8b93a');
    },
    iron(g) {
      for (const [x, y, w] of [[3, 17, 12], [9, 12, 12], [5, 7, 11]]) { rect(g, x, y, w, 5, '#6a7078'); rect(g, x, y, w, 1, '#aab2bc'); rect(g, x, y + 4, w, 1, '#3f444d'); rect(g, x + w - 1, y + 1, 1, 3, '#4f555e'); rect(g, x + 2, y + 2, w - 5, 1, '#858c96'); }
      for (const [x, y] of [[17, 18], [19, 19], [16, 20], [20, 21], [18, 21]]) { rect(g, x, y, 3, 2, '#22232a'); g.set(x, y, '#4a4c58'); }
      for (const [x, y, cc] of [[6, 4, '#ff8a1c'], [8, 3, '#ffe84a'], [11, 4, '#ff8a1c'], [13, 5, '#f0641a']]) g.set(x, y, cc);
    },
    papermoney(g) {
      rect(g, 6, 1, 13, 22, '#e6d8ae'); rect(g, 6, 1, 13, 1, '#f6ecc8'); rect(g, 18, 2, 1, 21, '#c2b388'); rect(g, 7, 2, 11, 1, '#3f4a5c'); rect(g, 7, 21, 11, 1, '#3f4a5c'); rect(g, 7, 2, 1, 20, '#3f4a5c'); rect(g, 17, 2, 1, 20, '#3f4a5c');
      rect(g, 9, 4, 7, 2, '#3f4a5c'); rect(g, 9, 7, 7, 1, '#6a7486');
      for (const y of [9, 11, 13]) for (const x of [9, 11, 13, 15]) g.set(x, y, '#3f4a5c'); for (const y of [9, 11, 13]) rect(g, 9, y + 1, 7, 1, '#b5a67c');
      rect(g, 9, 16, 3, 4, '#3f4a5c'); rect(g, 13, 16, 3, 4, '#3f4a5c'); g.set(10, 17, '#e6d8ae'); g.set(14, 18, '#e6d8ae');
      rect(g, 12, 9, 5, 5, '#c8402f'); rect(g, 13, 10, 3, 3, '#e6d8ae'); g.set(14, 11, '#c8402f'); rect(g, 8, 15, 3, 3, '#c8402f'); g.set(9, 16, '#e6d8ae');
    },
    porcelain(g) {
      const wh = '#f4f7fb', bl = '#2456a8', sh = '#c5d0dc';
      rect(g, 9, 1, 6, 1, wh); rect(g, 10, 2, 4, 4, wh); ell(g, 12, 13, 6.6, 7.4, wh); rect(g, 9, 20, 6, 2, wh);
      for (let y = 6; y < 21; y++) for (let x = 15; x < 20; x++) if (g.get(x, y) && !g.get(x + 2, y)) g.set(x, y, sh); rect(g, 13, 2, 1, 4, sh); rect(g, 14, 20, 1, 2, sh);
      rect(g, 10, 3, 3, 1, bl); rect(g, 10, 5, 3, 1, bl); for (let x = 7; x < 18; x++) if (g.get(x, 8)) g.set(x, 8, bl); for (let x = 6; x < 19; x++) if (g.get(x, 18)) g.set(x, 18, bl); rect(g, 9, 21, 5, 1, bl);
      for (const [x, y] of [[8, 11], [9, 10], [10, 11], [11, 12], [12, 11], [13, 10], [14, 11], [15, 12], [16, 11], [9, 14], [10, 15], [11, 14], [12, 13], [13, 14], [14, 15], [15, 14], [8, 13], [16, 14], [12, 16], [11, 16], [13, 16]]) g.set(x, y, bl);
      g.set(8, 10, '#ffffff'); g.set(8, 12, '#ffffff'); g.set(7, 13, '#ffffff');
    },
    gunpowder(g) {
      ell(g, 10.5, 14.5, 7.4, 7.4, '#3a3c46'); ell(g, 8.4, 12, 3, 2.6, '#5a5d6a'); g.set(7, 11, '#8a8d9a'); g.set(8, 11, '#8a8d9a');
      for (let y = 8; y < 23; y++) for (let x = 13; x < 19; x++) if (g.get(x, y) && (x - 10.5) * (x - 10.5) + (y - 14.5) * (y - 14.5) > 36) g.set(x, y, '#26272e');
      rect(g, 9, 6, 4, 2, '#5a5d6a'); rect(g, 9, 6, 4, 1, '#8a8d9a');
      line(g, 11, 6, 14, 3, 1, '#b08a58'); line(g, 14, 3, 17, 4, 1, '#b08a58');
      for (const [x, y, cc] of [[18, 4, '#ffe84a'], [19, 3, '#ff8a1c'], [20, 5, '#ff8a1c'], [19, 5, '#ffffff'], [21, 2, '#ffe84a'], [17, 2, '#ff8a1c'], [20, 1, '#f0641a'], [22, 4, '#f0641a'], [18, 6, '#ffe84a']]) g.set(x, y, cc);
    },
    tea(g) {
      rect(g, 2, 4, 12, 9, '#4a3424'); rect(g, 2, 4, 12, 1, '#7a5e44'); rect(g, 2, 12, 12, 1, '#2f2018'); rect(g, 13, 5, 1, 7, '#33241a'); rect(g, 4, 6, 8, 5, '#5e4632'); rect(g, 7, 6, 2, 5, '#4a3424'); rect(g, 4, 8, 8, 1, '#4a3424'); g.set(5, 7, '#8a6e52'); g.set(10, 10, '#8a6e52');
      ell(g, 15, 18.4, 6.8, 4, '#dfe6ee'); ell(g, 15, 16.4, 6.8, 2.2, '#f4f7fb'); ell(g, 15, 16.4, 5.2, 1.5, '#8a9a3a'); g.set(13, 16, '#b0c060'); rect(g, 12, 22, 6, 1, '#b5c0cc'); rect(g, 20, 18, 1, 3, '#b5c0cc'); rect(g, 9, 18, 1, 2, '#ffffff');
      for (const [x, y] of [[14, 12], [15, 10], [14, 8], [17, 11], [18, 9]]) g.set(x, y, '#e9eef4');
    },
    book(g) {
      rect(g, 3, 6, 18, 12, '#efe2bc'); rect(g, 3, 6, 18, 1, '#fbf3d6'); rect(g, 3, 17, 18, 1, '#c9b88a');
      rect(g, 1, 4, 3, 16, '#8a5a34'); rect(g, 1, 4, 1, 16, '#b07a4a'); rect(g, 1, 3, 3, 1, '#5e3d1c'); rect(g, 1, 20, 3, 1, '#5e3d1c');
      rect(g, 20, 5, 3, 14, '#e2d3a8'); rect(g, 22, 5, 1, 14, '#b5a47c'); rect(g, 20, 5, 3, 1, '#fbf3d6');
      rect(g, 5, 8, 5, 8, '#d9c48a'); rect(g, 6, 9, 3, 3, '#a8342c'); g.set(7, 9, '#f0c8a0'); rect(g, 6, 13, 3, 2, '#3f4a5c'); g.set(7, 12, '#e8b93a');
      for (const x of [11, 13, 15, 17, 19]) for (let y = 8; y < 16; y++) if (h2(x, y, 5) < .78) g.set(x, y, '#3a3a44');
    },
    paper(g) {
      for (const [x, y, cc] of [[2, 8, '#e4dabb'], [4, 6, '#efe7cc'], [6, 4, '#faf5e2']]) { rect(g, x, y, 13, 15, cc); rect(g, x, y, 13, 1, lite(cc, .5)); rect(g, x + 12, y + 1, 1, 14, dark(cc, .14)); rect(g, x, y + 14, 13, 1, dark(cc, .18)); }
      for (const y of [8, 11, 14]) rect(g, 8, y, 8, 1, '#c9c2a8');
      line(g, 13, 21, 21, 7, 2, '#7a4a2a'); line(g, 14, 20, 21, 8, 1, '#a8703a'); rect(g, 12, 20, 2, 3, '#22252b'); g.set(11, 22, '#22252b'); g.set(21, 6, '#e8b93a'); g.set(22, 5, '#e8b93a');
    },
    pepper(g) {
      line(g, 3, 2, 12, 9, 1, '#6a7a2a'); ell(g, 6, 3.5, 3, 1.8, '#5a9742'); g.set(5, 3, '#96cc74'); ell(g, 13.5, 6, 2.6, 1.6, '#467d36');
      for (const [x, y] of [[9, 8], [11, 10], [8, 11], [10, 13], [12, 12], [9, 15]]) { rect(g, x, y, 2, 2, '#2e2622'); g.set(x, y, '#6a5a50'); }
      rect(g, 12, 14, 10, 8, '#b9a078'); rect(g, 12, 14, 1, 8, '#d9c49a'); rect(g, 21, 15, 1, 7, '#8f7a56'); rect(g, 12, 21, 10, 1, '#8f7a56'); rect(g, 13, 12, 8, 3, '#2e2622'); rect(g, 15, 11, 4, 1, '#2e2622');
      for (const [x, y] of [[14, 12], [17, 11], [19, 13], [16, 13]]) g.set(x, y, '#6a5a50'); for (const [x, y] of [[4, 20], [7, 21], [9, 19]]) { rect(g, x, y, 2, 2, '#2e2622'); g.set(x, y, '#6a5a50'); }
    },
    cotton(g) {
      line(g, 12, 23, 12, 15, 2, '#7a5632'); line(g, 12, 18, 6, 21, 1, '#7a5632'); ell(g, 5, 20.6, 2.6, 1.6, '#5a9742');
      for (const [cx, cy] of [[8.5, 8.5], [15.5, 8.5], [8.5, 13.5], [15.5, 13.5], [12, 6], [12, 11]]) ell(g, cx, cy, 4, 3.6, '#f8f8f4');
      for (const [x, y] of [[6, 7], [7, 6], [13, 4], [14, 7], [10, 5], [6, 12]]) g.set(x, y, '#ffffff');
      for (const [x, y] of [[11, 9], [12, 10], [13, 9], [10, 14], [18, 12], [17, 15], [9, 16], [14, 16], [18, 9]]) g.set(x, y, '#cfd2c8');
      for (const [x, y] of [[5, 16], [6, 17], [18, 16], [19, 15], [11, 17], [12, 17], [13, 17]]) g.set(x, y, '#8a6a42');
    },
    compass(g) {
      ell(g, 12, 14, 10.4, 7.4, '#b98a5a'); ell(g, 12, 12.6, 10.4, 6, '#d9b07a'); ell(g, 12, 12.6, 8.6, 4.6, '#2f6fb0'); ell(g, 10, 11.6, 4, 1.6, '#4b95cf');
      rect(g, 3, 17, 18, 1, '#8a6238'); rect(g, 6, 20, 12, 1, '#6b4a2b');
      line(g, 7, 14, 17, 11, 1, '#e3e8ee'); rect(g, 15, 11, 3, 1, '#d8342a'); g.set(18, 10, '#d8342a'); g.set(6, 14, '#aab2bc'); rect(g, 11, 12, 2, 2, '#e8c860'); g.set(11, 12, '#fbe9a0');
      for (const [x, y] of [[12, 7], [12, 18], [3, 12], [21, 12]]) g.set(x, y, '#6b4a2b');
    }
  };
  function icon(name) { return once('icon|' + name, () => { const g = G(24, 24); (ICONS[name] || ICONS.silk)(g); return toCanvas(g); }); }

  /* ---------- two larger pictures: the title page and the last page ---------- */
  function scene(name) {
    return once('scene|' + name, () => {
      const W = 200, H = name === 'caravan' ? 60 : 76, c = mk(W, H), x = c.getContext('2d'), r = R(x);
      const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
      const bands = (cols, rows) => { for (let y = 0; y < rows; y++) { const k = y / rows * (cols.length - 1), i = Math.floor(k), f = k - i; for (let X = 0; X < W; X++) r(X, y, 1, 1, (BAYER[(y & 3) * 4 + (X & 3)] + .5) / 16 < f ? cols[Math.min(cols.length - 1, i + 1)] : cols[i]); } };
      if (name === 'caravan') {
        bands(['#120f2e', '#1d1546', '#33195c', '#5a1f6e', '#8f2a78', '#c7407a', '#ee6a6a', '#ff9a52', '#ffc26a'], 42);
        for (let i = 0; i < 28; i++) { const X = (h2(i, 1, 9) * W) | 0, y = (h2(i, 2, 9) * 15) | 0; r(X, y, 1, 1, i % 4 ? '#cfd6ff' : '#ffffff'); }
        for (let y = -11; y <= 11; y++) for (let X = -11; X <= 11; X++) if (X * X + y * y <= 121) r(150 + X, 35 + y, 1, 1, X * X + y * y > 92 ? '#ffd76a' : '#fff0b0');
        for (let X = 0; X < W; X++) { const top = 34 - Math.round(vnoise(X, 0, 17, 5) * 9 + vnoise(X, 0, 5, 6) * 3); r(X, top, 1, 48 - top, '#4a1f5a'); r(X, top, 1, 1, '#7a2f72'); }
        const back = X => 41 + Math.round(Math.sin(X / 23 + 1) * 3 + Math.sin(X / 61) * 2);
        for (let X = 0; X < W; X++) { const t = back(X); r(X, t, 1, H - t, '#7a2f4a'); r(X, t, 1, 1, '#ffb07a'); r(X, t + 1, 1, 1, '#c7566a'); if (h2(X, t, 4) < .3) r(X, t + 3 + (h2(X, 1, 5) * 3 | 0), 1, 1, '#8f3a56'); }
        const ridge = X => 48 + Math.round(Math.sin(X / 31 + 2.2) * 2.6 + Math.sin(X / 9) * .6);
        for (let X = 0; X < W; X++) { const t = ridge(X); for (let y = t; y < H; y++) r(X, y, 1, 1, y === t ? '#5a2440' : y > H - 5 ? '#000000' : y - t < 4 ? '#22112a' : '#120a18'); }
        /* the caravan, small and dark against the last light: a walker, then camels on a lead rope */
        const CAMEL = ['..XX..............', '.XXXX....XX..XX...', '.XXX....XXXXXXXX..', '..XX...XXXXXXXXXXX', '..XX..XXXXXXXXXXXX', '..XXXXXXXXXXXXXXXX', '...XXXXXXXXXXXXXX.', '....XXXXXXXXXXXXX.', '.....XX.XX..XX.XX.', '.....XX.XX..XX.XX.', '.....X..X...X..X..', '.....X..X...X..X..', '.....X..X...X..X..'];
        const MAN = ['.XX..', '.XX..', 'XXXX.', '.XXX.', '.XXX.', '.XXX.', '.XXX.', '.XXX.', '.X.X.', '.X.X.', '.X.X.'];
        const stamp = (rows, X, foot) => rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === 'X') r(X + i, foot - rows.length + j, 1, 1, '#0d0714'); });
        let last = null;
        for (const [X, k] of [[22, 'm'], [34, 'c'], [60, 'c'], [86, 'c'], [116, 'm'], [128, 'c'], [154, 'c']]) {
          const rows = k === 'c' ? CAMEL : MAN, foot = ridge(X + (rows[0].length >> 1)) + 1; stamp(rows, X, foot);
          if (k === 'c' && last !== null) { const y0 = last.foot - 8, y1 = foot - 11; for (let i = last.X; i <= X + 2; i++) r(i, Math.round(y0 + (y1 - y0) * (i - last.X) / Math.max(1, X + 2 - last.X) + Math.sin((i - last.X) / Math.max(1, X + 2 - last.X) * Math.PI) * 1.5), 1, 1, '#0d0714'); }
          last = k === 'c' ? { X: X + 17, foot } : { X: X + 3, foot: foot + 3 };
        }
        return c;
      }
      /* Constantinople from the water in 1339: sea walls, the city on its hill, and the great church with no towers beside it */
      bands(['#2a3f7a', '#3f5a9a', '#6f86bd', '#a9b0d0', '#e6c4b8', '#ffd9a8'], 50);
      for (const [cx, cy, w] of [[26, 11, 26], [118, 5, 34], [168, 15, 22]]) { r(cx, cy, w, 1, '#f6e6da'); r(cx + 4, cy - 1, w - 10, 1, '#ffffff'); r(cx + 6, cy + 1, w - 14, 1, '#d9c8c8'); }
      const hill = X => 47 - Math.round(11 * Math.exp(-Math.pow((X - 118) / 46, 2)) + 3 * Math.exp(-Math.pow((X - 40) / 30, 2)));
      for (let X = 0; X < W; X++) { const t = hill(X); r(X, t, 1, 56 - t, '#b9a184'); r(X, t, 1, 1, '#d0ba9c'); }
      for (let i = 0; i < 90; i++) {
        const X = 1 + (h2(i, 3, 12) * (W - 8) | 0), t = hill(X + 2), y = t + 2 + (h2(i, 4, 12) * Math.max(1, 47 - t) | 0), w = 4 + (h2(i, 5, 12) * 4 | 0);
        if (X > 88 && X < 146 && y < hill(118) + 9) continue;
        r(X, y, w, 4, i % 3 ? '#e9dcc0' : '#d9c7a4'); r(X, y - 1, w, 2, i % 2 ? '#c4603f' : '#a54a2e'); r(X, y - 1, w, 1, i % 2 ? '#e08a68' : '#c4603f'); r(X + 1, y + 2, 1, 1, '#4a3a30'); r(X + w - 1, y + 1, 1, 3, '#b5a688');
      }
      for (const X of [10, 60, 84, 152, 180, 194]) { const t = hill(X); r(X, t - 5, 2, 9, '#2f5a3a'); r(X, t - 6, 1, 1, '#2f5a3a'); r(X, t - 4, 1, 6, '#4a7a52'); }
      const cx = 118, by = hill(cx) + 6;
      r(cx - 22, by - 14, 44, 16, '#d9a882'); r(cx - 22, by - 14, 44, 1, '#f0c8a0'); r(cx + 17, by - 13, 5, 15, '#b5805e');
      r(cx - 27, by - 9, 6, 11, '#c99872'); r(cx - 27, by - 9, 6, 1, '#e8bc96'); r(cx + 21, by - 9, 6, 11, '#a87552');
      for (const wx of [-17, -11, 9, 15]) { r(cx + wx, by - 8, 2, 4, '#3a2a30'); r(cx + wx, by - 9, 2, 1, '#5a4048'); } r(cx - 2, by - 5, 4, 7, '#3a2a30'); r(cx - 2, by - 6, 4, 1, '#5a4048');
      r(cx - 22, by - 3, 44, 1, '#b5805e'); for (let X = -6; X <= 5; X += 2) r(cx + X, by - 12, 1, 2, '#3a2a30'); for (let X = -8; X <= 7; X++) r(cx + X, by - 14 - Math.round(Math.sqrt(Math.max(0, 64 - X * X)) * .25), 1, 1, '#f0c8a0');
      for (const sgn of [-1, 1]) for (let y = 0; y < 7; y++) { const half = Math.round(9 * Math.sqrt(1 - Math.pow((6.5 - y) / 7, 2))); for (let X = -half; X < half; X++) r(cx + sgn * 15 + X, by - 21 + y, 1, 1, X < -half * .4 ? '#b7bfcc' : X > half * .5 ? '#6a7282' : '#8f97a6'); }
      r(cx - 13, by - 23, 26, 5, '#cfa07c'); r(cx - 13, by - 23, 26, 1, '#e8c4a0'); for (let X = cx - 12; X < cx + 12; X += 3) r(X, by - 21, 1, 3, '#3a2a30');
      for (let y = 0; y < 10; y++) { const half = Math.round(13 * Math.sqrt(1 - Math.pow((9.5 - y) / 10, 2))); for (let X = -half; X < half; X++) r(cx + X, by - 33 + y, 1, 1, X < -half * .45 ? '#c3cad6' : X > half * .5 ? '#6a7282' : '#949cab'); }
      r(cx, by - 37, 1, 4, '#e8b93a'); r(cx - 1, by - 36, 3, 1, '#e8b93a');
      r(0, 50, W, 6, '#d6c6a4'); r(0, 50, W, 1, '#efe2c4'); r(0, 55, W, 1, '#a89878'); for (let X = 0; X < W; X += 3) r(X, 49, 2, 1, '#d6c6a4'); for (let X = 3; X < W; X += 7) r(X, 52, 1, 2, '#b5a584');
      for (let X = 8; X < W; X += 26) { r(X, 45, 8, 11, '#decfae'); r(X, 45, 8, 1, '#f4e8cc'); r(X + 6, 46, 2, 10, '#b5a584'); for (let k = 0; k < 8; k += 3) r(X + k, 44, 2, 1, '#decfae'); r(X + 3, 48, 2, 3, '#4a3a30'); }
      for (let y = 56; y < H; y++) for (let X = 0; X < W; X++) { const gl = ((y * 3 + X + (y % 2) * 5) % 11 === 0) && h2(X >> 1, y, 21) < .6; r(X, y, 1, 1, y === 56 ? '#9fd6ee' : gl ? (Math.abs(X - 150) < 28 ? '#ffe6b0' : '#7cc0ee') : y < 61 ? '#3f86c8' : y < 68 ? '#3274b6' : '#2a63a2'); }
      for (const [sx, sy, fl] of [[38, 67, 0], [162, 63, 1]]) {
        r(sx, sy, 16, 3, '#6b4423'); r(sx + 1, sy + 3, 14, 1, '#4f3018'); r(sx, sy, 16, 1, '#a8743f'); r(sx + (fl ? 0 : 13), sy - 2, 3, 2, '#8a5c34'); r(sx + 8, sy - 13, 1, 13, '#3a2a1e');
        for (let i = 0; i < 10; i++) r(fl ? sx + 8 - i : sx + 9, sy - 12 + i, i + 1, 1, i < 2 ? '#fffaf0' : '#efe9da'); r(sx + 8, sy - 15, 3, 2, fl ? '#c8102e' : '#f4f4f0'); r(sx + 1, sy + 4, 14, 1, '#9fd6ee');
      }
      return c;
    });
  }

  return { T, PW, PH, HATS, SPRITES, BUILDINGS, ICONS: Object.keys(ICONS), person, portrait, sprite, building, tree, icon, scene, bubble, diamond, bell, paintMap, lite, dark, mk };
})();

if (typeof module !== 'undefined') module.exports = Art;

