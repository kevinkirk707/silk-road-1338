/* Sounds, voices, and music made in the browser with no audio files.
   Sound never carries information that the screen does not also show.
   Level 0 is silent, level 1 is sounds only, level 2 is sounds and music. */
const Sfx = (function () {
  'use strict';
  let ctx = null, level = 2, speech = false, fx = null, mus = null, amb = null, noiseBuf = null;
  let want = null, cur = null, timer = null, stepI = 0, nextT = 0, swapping = false, wantAmb = null, ambNow = null;
  const last = {}, MUSIC_VOL = .42;                     // music sits under the sounds and the voices
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  function wire(c) {
    fx = c.createGain(); fx.gain.value = 1; fx.connect(c.destination);
    mus = c.createGain(); mus.gain.value = 0; mus.connect(c.destination);
    amb = c.createGain(); amb.gain.value = 0; amb.connect(c.destination);
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = noiseBuf.getChannelData(0); let s = 22222;
    for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s / 1073741823.5 - 1; }
  }
  function unlock() {
    if (level === 0) return;
    if (!ctx) { try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) { ctx = new AC(); wire(ctx); } } catch (e) { ctx = null; } }
    if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* fine */ } }
    if (ctx) { syncMusic(); syncAmb(); }
  }

  /* ---------- building blocks ---------- */
  function tone(freq, at, dur, type, vol, slide, dest) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || fx); o.start(t); o.stop(t + dur + 0.02);
  }
  function noiseAt(t, dur, vol, type, freq, q, dest) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q || .8;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(dest || fx); s.start(t, (t * 7.3) % .8); s.stop(t + dur + 0.02);
  }
  const noise = (at, dur, vol, type, freq, q) => noiseAt(ctx.currentTime + at, dur, vol, type, freq, q);
  /* a rough animal voice: a low buzz that wobbles and falls */
  function growl(f0, f1, at, dur, vol, wob, cut) {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), l = ctx.createOscillator(), lg = ctx.createGain(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    l.frequency.value = wob; lg.gain.value = f0 * .07; l.connect(lg); lg.connect(o.frequency);
    lp.type = 'lowpass'; lp.frequency.value = cut || 480;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .05); g.gain.setValueAtTime(vol, t + dur * .6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(lp); lp.connect(g); g.connect(fx); o.start(t); l.start(t); o.stop(t + dur + .03); l.stop(t + dur + .03);
  }

  const SOUNDS = {
    bump() { tone(95, 0, .09, 'square', .045, 60); },
    talk() { tone(520, 0, .045, 'square', .03); },
    ask() { tone(440, 0, .05, 'square', .03); tone(587, .05, .06, 'square', .03); },
    look() { tone(392, 0, .05, 'triangle', .04); tone(523, .05, .08, 'triangle', .04); },
    stamp() { tone(150, 0, .09, 'square', .06, 85); tone(300, .02, .05, 'triangle', .05); },
    pick() { tone(660, 0, .06, 'square', .035); tone(880, .06, .06, 'square', .035); tone(1320, .12, .1, 'square', .035); },
    right() { tone(523, 0, .08, 'square', .035); tone(784, .08, .14, 'square', .035); },
    wrong() { tone(220, 0, .14, 'square', .035, 160); },
    gate() { tone(196, 0, .1, 'triangle', .06); tone(262, .1, .1, 'triangle', .06); tone(392, .2, .18, 'triangle', .06); },
    death() { tone(392, 0, .16, 'square', .04); tone(311, .16, .16, 'square', .04); tone(233, .32, .16, 'square', .04); tone(147, .48, .4, 'square', .04, 80); },
    stop() { [392, 523, 659].forEach((f, i) => tone(f, i * .12, .16, 'triangle', .06)); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .11, .14, 'square', .04)); tone(1319, .44, .35, 'square', .04); },
    camel() { growl(96, 66, 0, .6, .07, 16); },
    horse() { noise(0, .1, .04, 'bandpass', 800, .7); const t = ctx.currentTime + .1, o = ctx.createOscillator(), l = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(820, t); o.frequency.exponentialRampToValueAtTime(390, t + .5); l.frequency.value = 13; lg.gain.value = 60; l.connect(lg); lg.connect(o.frequency); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.05, t + .04); g.gain.exponentialRampToValueAtTime(.0001, t + .5); o.connect(g); g.connect(fx); o.start(t); l.start(t); o.stop(t + .55); l.stop(t + .55); },
    yak() { growl(72, 56, 0, .45, .08, 8, 380); },
    donkey() { growl(480, 430, 0, .16, .04, 30, 1600); growl(240, 200, .2, .36, .05, 22, 1100); },
    sheep() { growl(330, 300, 0, .4, .04, 38, 1500); },
    water() { tone(420, 0, .09, 'sine', .06, 900); noise(.03, .14, .018, 'bandpass', 1500); },
    fire() { for (let i = 0; i < 6; i++) noise(i * .06 + ((i * 37) % 5) * .008, .012, .05, 'highpass', 3200); noise(0, .4, .012, 'lowpass', 500); },
    creak() { growl(180, 140, 0, .28, .03, 6, 900); },
    murmur() {   // a far-off crowd: a few soft, low voices
      for (let i = 0; i < 5; i++) { const f = 130 + Math.random() * 120, a = i * .11 + Math.random() * .05; const o = ctx.createOscillator(), g = ctx.createGain(), bp = ctx.createBiquadFilter();
        o.type = 'sawtooth'; o.frequency.setValueAtTime(f, ctx.currentTime + a); o.frequency.linearRampToValueAtTime(f * (Math.random() < .5 ? 1.08 : .93), ctx.currentTime + a + .09);
        bp.type = 'bandpass'; bp.frequency.value = 700 + Math.random() * 500; bp.Q.value = 1.1; g.gain.setValueAtTime(.0001, ctx.currentTime + a); g.gain.exponentialRampToValueAtTime(.012, ctx.currentTime + a + .02); g.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + a + .1);
        o.connect(bp); bp.connect(g); g.connect(fx); o.start(ctx.currentTime + a); o.stop(ctx.currentTime + a + .12); }
    },
    bark() { growl(560, 400, 0, .09, .05, 40, 2400); growl(540, 380, .15, .09, .045, 40, 2400); },
    sniff() { for (let i = 0; i < 3; i++) noise(i * .08, .04, .02, 'highpass', 3200); },
    stomp() { for (const a of [0, .2]) { tone(70, a, .09, 'sine', .08, 48); noise(a, .06, .03, 'lowpass', 420); } },
    spit() { growl(120, 80, 0, .3, .05, 12); noise(.25, .16, .05, 'bandpass', 2300, 2); },
    gong() { tone(98, 0, 3.4, 'sine', .08); tone(196.6, 0, 2.8, 'sine', .03); tone(270, 0, 2.2, 'sine', .022); tone(529, 0, 1.2, 'sine', .01); },
    bell() { for (const a of [0, 1.1]) { tone(587, a, 2.4, 'sine', .045); tone(1174, a, 1.4, 'sine', .018); tone(1409, a, 1, 'sine', .012); tone(293, a, 2.6, 'sine', .02); } },
    board() { [0, .32, .64, .8, .96, 1.28, 1.44, 1.6, 1.92].forEach(a => { tone(330, a, .07, 'triangle', .055, 290); noise(a, .03, .03, 'bandpass', 1200, 2); }); },
    call() {
      // a far-off singing voice: one held, rising and falling line, softened by distance
      const t = ctx.currentTime, o = ctx.createOscillator(), v = ctx.createOscillator(), vg = ctx.createGain(), f1 = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = 'sawtooth'; v.frequency.value = 5.2; vg.gain.value = 4; v.connect(vg); vg.connect(o.frequency);
      const line = [[247, 0], [277, .7], [294, 1.3], [277, 2.4], [247, 2.9], [220, 3.6]];
      o.frequency.setValueAtTime(line[0][0], t); for (const [f, a] of line.slice(1)) o.frequency.setTargetAtTime(f, t + a, .12);
      f1.type = 'bandpass'; f1.frequency.value = 760; f1.Q.value = 3; lp.type = 'lowpass'; lp.frequency.value = 1300;
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.04, t + .5); g.gain.setValueAtTime(.04, t + 3.6); g.gain.exponentialRampToValueAtTime(.0001, t + 4.6);
      o.connect(f1); f1.connect(lp); lp.connect(g); g.connect(fx); o.start(t); v.start(t); o.stop(t + 4.7); v.stop(t + 4.7);
    }
  };
  /* a footstep sounds like the ground under it */
  const STEPS = {
    stone() { tone(210, 0, .03, 'triangle', .03); noise(0, .02, .02, 'highpass', 2600); },
    dirt() { tone(150, 0, .04, 'triangle', .032); noise(0, .04, .012, 'lowpass', 900); },
    sand() { noise(0, .075, .034, 'lowpass', 1100); },
    grass() { noise(0, .05, .024, 'bandpass', 1700, 1); },
    snow() { noise(0, .05, .032, 'bandpass', 2600, 1.4); noise(.045, .04, .022, 'bandpass', 1900, 1.4); },
    wood() { tone(125, 0, .05, 'sine', .07, 90); tone(250, 0, .03, 'triangle', .02); }
  };
  function play(name) {
    if (level === 0 || !SOUNDS[name]) return;
    unlock(); if (!ctx) return;
    const now = Date.now(), gap = name === 'bump' ? 260 : 0;
    if (gap && now - (last[name] || 0) < gap) return;
    last[name] = now;
    try { SOUNDS[name](); } catch (e) { /* sound is a convenience only */ }
  }
  function step(ground) {
    if (level === 0) return;
    unlock(); if (!ctx) return;
    const now = Date.now(); if (now - (last.step || 0) < 120) return; last.step = now;
    try { (STEPS[ground] || STEPS.dirt)(); } catch (e) { /* fine */ }
  }

  /* ---------- voices: every speaker gets a pitch, a tone, and a pace of their own ---------- */
  function pale(hex) { if (!hex || hex[0] !== '#') return false; const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 3 + ((n >> 8) & 255) * 6 + (n & 255)) / 10 > 170; }
  function voiceFor(key, look) {
    const h = hash(String(key || 'x')), L = look || {};
    let f = 150 + (h % 9) * 13, wave = ['triangle', 'square', 'sawtooth'][(h >>> 4) % 3], gap = .076 + ((h >>> 8) % 4) * .006;
    if (L.voice === 'child' || L.small) { f = 470; wave = 'triangle'; gap = .06; }
    else if (L.voice === 'high') { f = 290 + (h % 5) * 16; wave = 'triangle'; }
    else if (L.voice === 'low' || pale(L.beard)) { f = 112 + (h % 4) * 8; gap = .096; }
    else if (L.hat === 'helmet' || L.hat === 'plume') { f = 128 + (h % 5) * 8; wave = 'square'; gap = .068; }
    return { f, wave, gap, pitch: +clamp(.7 + (f - 112) / 358 * .9, .6, 1.6).toFixed(2), rate: f < 135 ? .86 : f > 400 ? 1 : .92 };
  }
  function voice(key, look, words) {
    if (level === 0 || speech) return;
    unlock(); if (!ctx) return;
    try {
      const v = voiceFor(key, look), n = clamp(Math.round((words || 6) * .7), 3, 9), t0 = ctx.currentTime + .01;
      let h = hash(key + ':' + words);
      for (let i = 0; i < n; i++) {
        h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
        const endNote = i === n - 1, f = v.f * Math.pow(2, (endNote ? -3 : [0, 2, 3, 5, -2, 7, 0, 4][h % 8]) / 12), t = t0 + i * v.gap;
        const o = ctx.createOscillator(), g = ctx.createGain(), bp = ctx.createBiquadFilter();
        o.type = v.wave; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * ((h & 16) ? 1.06 : .95), t + v.gap * .7);
        bp.type = 'bandpass'; bp.frequency.value = 560 + (h % 5) * 230 + v.f; bp.Q.value = 1.3;
        g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v.wave === 'triangle' ? .1 : .055, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + v.gap * .86);
        o.connect(bp); bp.connect(g); g.connect(fx); o.start(t); o.stop(t + v.gap);
      }
    } catch (e) { /* fine */ }
  }

  /* ---------- wind and water ---------- */
  function syncAmb() {
    if (!ctx || !amb) return;
    const kind = level > 0 ? wantAmb : null;
    if (ambNow && ambNow.kind === kind) return;
    const t = ctx.currentTime;
    if (ambNow) { const old = ambNow; ambNow = null; try { old.g.gain.cancelScheduledValues(t); old.g.gain.setTargetAtTime(0, t, .25); old.s.stop(t + 1.2); old.l.stop(t + 1.2); } catch (e) { /* fine */ } }
    if (!kind) return;
    try {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
      s.buffer = noiseBuf; s.loop = true;
      if (kind === 'water') { f.type = 'lowpass'; f.frequency.value = 700; l.frequency.value = .21; lg.gain.value = .012; lg.connect(g.gain); g.gain.value = .02; }
      else { f.type = 'bandpass'; f.frequency.value = kind === 'cold' ? 620 : 380; f.Q.value = .9; l.frequency.value = .11; lg.gain.value = kind === 'cold' ? 260 : 150; lg.connect(f.frequency); g.gain.value = kind === 'cold' ? .03 : .024; }
      l.connect(lg); s.connect(f); f.connect(g); g.connect(amb); amb.gain.setTargetAtTime(1, t, .4); s.start(t); l.start(t);
      ambNow = { kind, s, g, l };
    } catch (e) { ambNow = null; }
  }
  function ambient(kind) { wantAmb = kind || null; syncAmb(); }

  /* ---------- music: short tunes that loop. Each one uses a scale from the music of its region. ---------- */
  const SCALES = {
    gong: [0, 2, 4, 7, 9],              // five notes, the most common scale in Chinese folk music
    yu: [0, 3, 5, 7, 10],               // five notes, the minor form
    lop: [0, 1, 5, 7, 8],               // five notes with a dark half step, for the empty desert
    dorian: [0, 2, 3, 5, 7, 9, 10],     // a mode shared by Central Asian and medieval European tunes
    hijaz: [0, 1, 4, 5, 7, 8, 10],      // the Hijaz family of the maqam tradition
    shur: [0, 1.5, 3, 5, 7, 8, 10],     // Persian Shur: the second note lies between two piano keys
    phrygian: [0, 1, 3, 5, 7, 8, 10],   // a chant-like mode over a held note
    major: [0, 2, 4, 5, 7, 9, 11],
    minor: [0, 2, 3, 5, 7, 8, 10]
  };
  /* m = melody, one token per step: a scale degree (8 is the octave in a seven-note scale, 6 in a five-note scale),
     "-" holds the note, "." rests, "_5" is a degree one octave down. bass and drum repeat every bar. */
  const TUNES = {
    road: { key: 220, scale: 'minor', step: .34, bar: 8, lead: 'pluck', bass: '1 . . . 5 . . .', drum: 'b . . . b . . .', drone: 0,
      m: '1 - 5 - 4 3 4 - | 5 - 7 - 5 - - - | 8 - 7 5 4 - 3 4 | 5 - 4 - 2 - - - | 1 - 5 - 4 3 4 - | 5 - 7 - 8 - - - | 7 5 4 3 4 - 2 - | 1 - - - - - . .' },
    china: { key: 293.66, scale: 'gong', step: .325, bar: 8, lead: 'pluck', bass: '1 . . . 4 . . .', drum: '', drone: 0,
      m: '4 - 5 4 3 - 2 - | 3 4 5 6 5 - 4 - | 6 - 7 6 5 - 4 5 | 3 - 2 3 1 - - - | 4 - 5 4 3 - 2 - | 3 4 5 6 8 - 7 - | 6 5 4 5 3 - 2 3 | 1 - - - . . . .' },
    oasis: { key: 220, scale: 'yu', step: .36, bar: 8, lead: 'flute', bass: '1 . . . 4 . . .', drum: '', drone: 0,
      m: '6 - 5 4 5 - - - | 4 5 4 3 2 - 1 - | 2 3 4 - 5 4 3 2 | 3 - - - 4 - - - | 6 - 5 4 5 - 6 - | 7 - 6 5 4 - 5 - | 4 3 2 3 1 - 2 - | 1 - - - . . . .' },
    desert: { key: 164.81, scale: 'lop', step: .5, bar: 8, lead: 'flute', bass: '', drum: '', drone: 1, up: 1,
      m: '1 - - - . . 2 1 | 3 - - - - - . . | 4 - 5 4 3 - - - | 2 - 1 - - - . . | . . 3 4 5 - - - | 6 - 5 - 4 - 3 - | 2 - - 1 2 - - - | 1 - - - - - . .' },
    kashgar: { key: 293.66, scale: 'dorian', step: .27, bar: 8, lead: 'pluck', bass: '1 . . . 1 . 5 .', drum: 'D . t t D . t .', drone: 0,
      m: '5 5 6 5 4 3 4 5 | 4 3 2 3 1 - - - | 5 5 6 5 8 7 6 5 | 6 5 4 5 5 - - - | 8 8 7 6 7 6 5 4 | 5 4 3 4 2 - - - | 3 4 5 6 5 4 3 2 | 1 - 1 - 1 - - -' },
    steppe: { key: 220, scale: 'gong', step: .26, bar: 6, lead: 'pluck', bass: '', drum: 'D . t D t .', drone: 1,
      m: '4 - 5 4 - 3 | 2 - 3 1 - - | 4 - 5 6 - 5 | 4 - - - - . | 6 - 7 6 - 5 | 4 - 5 3 - 2 | 3 - 2 1 - 2 | 1 - - - - .' },
    urgench: { key: 146.83, scale: 'hijaz', step: .37, bar: 8, lead: 'reed', bass: '', drum: 'D . . t . . t .', drone: 1, up: 1,
      m: '1 - 2 3 2 1 - - | 3 4 5 - 4 3 2 - | 5 - 6 5 4 3 4 5 | 4 3 2 3 1 - - - | 5 - 6 7 8 - 7 6 | 5 - 4 3 4 - 5 - | 4 3 2 1 2 3 2 - | 1 - - - - - . .' },
    tana: { key: 220, scale: 'dorian', step: .21, bar: 6, lead: 'flute', bass: '', drum: 'D . . D . t', drone: 1, up: 1,
      m: '1 - 2 3 - 4 | 5 - 4 3 - 2 | 3 - 4 5 - 7 | 5 - - 5 - - | 8 - 7 5 - 6 | 5 - 4 3 - 2 | 3 - 2 1 - 2 | 1 - - 1 - -' },
    pamir: { key: 164.81, scale: 'yu', step: .45, bar: 8, lead: 'flute', bass: '', drum: '', drone: 1, up: 1,
      m: '4 - - - 5 - 4 - | 3 - 2 - 1 - - - | 2 - 3 - 4 - - - | 6 - - - 5 - - - | 4 - - - 5 - 6 - | 7 - 6 - 5 - 4 - | 3 - 4 - 2 - 3 - | 1 - - - - - . .' },
    persia: { key: 146.83, scale: 'shur', step: .25, bar: 6, lead: 'pluck', bass: '', drum: 'D . t D t t', drone: 1, up: 1,
      m: '1 - 2 3 - 2 | 3 - 2 1 - - | 3 - 4 5 - 4 | 3 - 2 3 - - | 5 - 6 5 - 4 | 3 - 4 2 - 3 | 2 - 3 2 - 1 | 1 - - - - .' },
    trebizond: { key: 164.81, scale: 'phrygian', step: .42, bar: 8, lead: 'choir', bass: '', drum: 'g . . . . . . .', drone: 1, up: 1,
      m: '1 - - 2 3 - 2 1 | 2 - 3 - 4 - - - | 5 - 4 3 4 - 3 2 | 3 - 2 - 1 - - - | 5 - - 6 5 - 4 3 | 4 - 5 - 7 - 6 5 | 4 - 3 2 3 - 2 - | 1 - - - - - . .' },
    end: { key: 293.66, scale: 'major', step: .3, bar: 8, lead: 'reed', bass: '1 . . . 5 . . .', drum: 'D . t . D . t t', drone: 0,
      m: '1 - 3 - 5 - 5 - | 6 - 5 - 3 - - - | 4 - 6 - 8 - 8 - | 7 - 6 - 5 - - - | 8 - 7 6 5 - 3 - | 4 - 5 6 5 - - - | 6 - 5 4 3 - 2 - | 1 - - - 1 - . .' }
  };
  const PLACE = { s1: 'china', s2: 'china', s3: 'oasis', s4: 'desert', s5: 'desert', kashgar: 'kashgar', n1: 'steppe', n2: 'urgench', n3: 'tana', p1: 'pamir', p2: 'persia', p3: 'trebizond' };
  function parse(str, sc) {                                // tokens -> one entry per step: null, or { semis, len }
    const toks = str.replace(/\|/g, ' ').trim().split(/\s+/).filter(Boolean), out = [];
    let open = null;
    for (const tk of toks) {
      if (tk === '-') { if (open) open.len++; out.push(null); continue; }
      if (tk === '.') { open = null; out.push(null); continue; }
      const low = tk[0] === '_', n = parseInt(low ? tk.slice(1) : tk, 10);
      if (!(n >= 1)) { out.push({ bad: tk }); open = null; continue; }
      open = { semis: sc[(n - 1) % sc.length] + 12 * Math.floor((n - 1) / sc.length) - (low ? 12 : 0), len: 1 };
      out.push(open);
    }
    return out;
  }
  function ready(name) {
    const T = TUNES[name]; if (!T) return null;
    if (!T.mel) { const sc = SCALES[T.scale]; T.mel = parse(T.m, sc); T.len = T.mel.length; T.total = T.len + (T.rest === undefined ? 2 : T.rest) * T.bar; T.bs = T.bass ? parse(T.bass, sc) : []; T.dr = T.drum ? T.drum.split(/\s+/) : []; }
    return T;
  }
  const hz = (T, semis, oct) => T.key * Math.pow(2, (semis + 12 * (oct || 0)) / 12);
  const INSTR = {
    pluck(f, t, dur, vol) {
      const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain(), d = Math.min(1.1, Math.max(.22, dur * 1.3));
      o.type = 'triangle'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.setValueAtTime(3200, t); lp.frequency.exponentialRampToValueAtTime(700, t + d);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.connect(lp); lp.connect(g); g.connect(mus); o.start(t); o.stop(t + d + .03);
    },
    flute(f, t, dur, vol) {
      const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g2 = ctx.createGain(), g = ctx.createGain(), end = t + Math.max(.12, dur);
      o.type = 'sine'; o.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f * 2.004; g2.gain.value = .18;
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .05); g.gain.setValueAtTime(vol, Math.max(t + .06, end - .07)); g.gain.linearRampToValueAtTime(.0001, end);
      o.connect(g); o2.connect(g2); g2.connect(g); g.connect(mus); o.start(t); o2.start(t); o.stop(end + .03); o2.stop(end + .03);
    },
    reed(f, t, dur, vol) {
      const o = ctx.createOscillator(), bp = ctx.createBiquadFilter(), g = ctx.createGain(), end = t + Math.max(.1, dur * .94);
      o.type = 'sawtooth'; o.frequency.value = f; bp.type = 'bandpass'; bp.frequency.value = Math.min(2400, f * 3.2); bp.Q.value = .8;
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol * .9, t + .025); g.gain.setValueAtTime(vol * .9, Math.max(t + .03, end - .05)); g.gain.linearRampToValueAtTime(.0001, end);
      o.connect(bp); bp.connect(g); g.connect(mus); o.start(t); o.stop(end + .03);
    },
    choir(f, t, dur, vol) { INSTR.flute(f, t, dur, vol * .8); INSTR.flute(f / 2, t, dur, vol * .5); },
    pad(f, t, dur, vol) {
      for (const cents of [-5, 5]) {
        const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
        o.type = 'sawtooth'; o.frequency.value = f * Math.pow(2, cents / 1200); lp.type = 'lowpass'; lp.frequency.value = 520;
        g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .25); g.gain.setValueAtTime(vol, t + dur - .05); g.gain.linearRampToValueAtTime(.0001, t + dur + .3);
        o.connect(lp); lp.connect(g); g.connect(mus); o.start(t); o.stop(t + dur + .35);
      }
    }
  };
  const DRUMS = {
    D(t) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(118, t); o.frequency.exponentialRampToValueAtTime(52, t + .14); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.11, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + .18); o.connect(g); g.connect(mus); o.start(t); o.stop(t + .2); },
    t(t) { noiseAt(t, .035, .035, 'bandpass', 2400, 1.2, mus); },
    b(t) { for (const [f, v] of [[1320, .028], [1985, .014]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + .3); o.connect(g); g.connect(mus); o.start(t); o.stop(t + .32); } },
    g(t) { for (const [f, v] of [[196, .05], [529, .018], [392.5, .02]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + 2.2); o.connect(g); g.connect(mus); o.start(t); o.stop(t + 2.3); } }
  };
  function playStep(T, i, t) {
    const m = i < T.len ? T.mel[i] : null; if (m && !m.bad) INSTR[T.lead](hz(T, m.semis, T.up || 0), t, m.len * T.step, T.lead === 'pluck' ? .1 : T.lead === 'reed' ? .066 : .042);
    const k = i % T.bar;
    if (T.bs.length) { const b = T.bs[k % T.bs.length]; if (b && !b.bad) INSTR.pluck(hz(T, b.semis, -1), t, b.len * T.step * 1.6, .07); }
    if (T.dr.length) { const d = T.dr[k % T.dr.length]; if (DRUMS[d]) DRUMS[d](t); }
    if (T.drone && k === 0) { const dur = T.bar * T.step; INSTR.pad(hz(T, 0, T.up ? 0 : -1), t, dur, .01); INSTR.pad(hz(T, 7, T.up ? 0 : -1), t, dur, .0065); }
  }
  function tick() {
    if (!ctx || !cur || ctx.state !== 'running') return;
    if (nextT < ctx.currentTime) nextT = ctx.currentTime + .06;
    while (nextT < ctx.currentTime + .4) { try { playStep(cur, stepI, nextT); } catch (e) { /* skip a note rather than stop */ } stepI = (stepI + 1) % cur.total; nextT += cur.step; }
  }
  function begin(name) {
    cur = ready(name); if (!cur) return;
    cur.name = name; stepI = 0; nextT = ctx.currentTime + .1;
    mus.gain.cancelScheduledValues(ctx.currentTime); mus.gain.setTargetAtTime(speech ? MUSIC_VOL * .3 : MUSIC_VOL, ctx.currentTime, .3);
    if (!timer) timer = setInterval(tick, 110);
    tick();
  }
  function syncMusic() {
    if (!ctx || !mus) return;
    const name = level === 2 && TUNES[want] ? want : null;
    if ((cur && cur.name) === name || swapping) return;
    if (cur) {                                             // let the old tune fade, then start the new one
      swapping = true; cur = null; mus.gain.cancelScheduledValues(ctx.currentTime); mus.gain.setTargetAtTime(0, ctx.currentTime, .12);
      setTimeout(() => { swapping = false; syncMusic(); }, 520);
      return;
    }
    if (name) begin(name); else if (timer) { clearInterval(timer); timer = null; }
  }
  function music(name) { want = name || null; syncMusic(); }
  function setSpeech(on) { speech = !!on; if (ctx && mus && cur) mus.gain.setTargetAtTime(speech ? MUSIC_VOL * .3 : MUSIC_VOL, ctx.currentTime, .2); }

  function setLevel(n) {
    level = n === 0 || n === 1 ? n : 2;
    try { if (ctx) { if (level === 0) ctx.suspend(); else ctx.resume(); } } catch (e) { /* fine */ }
    if (level > 0 && ctx) { syncMusic(); syncAmb(); }
  }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { try { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (level > 0) ctx.resume(); } catch (e) { /* fine */ } });

  /* problems in the tune data, for the checks: bad tokens, bars that do not add up, places with no tune */
  function check() {
    const bad = [];
    for (const [name, T0] of Object.entries(TUNES)) {
      const T = ready(name);
      if (!SCALES[T0.scale]) bad.push(`${name}: unknown scale`);
      if (!INSTR[T0.lead]) bad.push(`${name}: unknown lead ${T0.lead}`);
      if (T.len % T.bar) bad.push(`${name}: ${T.len} steps do not fill bars of ${T.bar}`);
      if (T.mel.some(x => x && x.bad) || T.bs.some(x => x && x.bad)) bad.push(`${name}: a token is not a note`);
      if (T.bs.length && T.bs.length !== T.bar) bad.push(`${name}: the bass line is not one bar long`);
      if (T.dr.length && T.dr.length !== T.bar) bad.push(`${name}: the drum line is not one bar long`);
      if (T.dr.some(d => d !== '.' && !DRUMS[d])) bad.push(`${name}: unknown drum`);
      const notes = T.mel.filter(Boolean); if (notes.length < 12) bad.push(`${name}: too few notes`);
      if (notes[notes.length - 1].semis % 12 !== 0) bad.push(`${name}: the tune does not end on its home note`);
      for (let i = 1; i < notes.length; i++) if (Math.abs(notes[i].semis - notes[i - 1].semis) > 9) bad.push(`${name}: a leap wider than a sixth`);
    }
    for (const [p, t] of Object.entries(PLACE)) if (!TUNES[t]) bad.push(`place ${p}: no tune ${t}`);
    return bad;
  }
  /* play a tune into memory and measure it. Used by the browser test, since nobody can listen there. */
  function measure(name, seconds) {
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext, keep = [ctx, fx, mus, amb, noiseBuf];
    const off = new OAC(1, Math.round(seconds * 22050), 22050);
    try {
      ctx = off; wire(off); mus.gain.value = MUSIC_VOL;
      const T = ready(name); let i = 0, t = .05, n = 0;
      while (t < seconds - .3) { playStep(T, i, t); if (i < T.len && T.mel[i]) n++; i = (i + 1) % T.total; t += T.step; }
      return off.startRendering().then(buf => { const d = buf.getChannelData(0); let peak = 0, sum = 0; for (let k = 0; k < d.length; k++) { const a = Math.abs(d[k]); if (a > peak) peak = a; sum += d[k] * d[k]; } return { name, notes: n, peak: +peak.toFixed(3), rms: +Math.sqrt(sum / d.length).toFixed(4), loop: +(T.total * T.step).toFixed(1) }; });
    } finally { [ctx, fx, mus, amb, noiseBuf] = keep; }
  }
  return {
    play, step, voice, voiceFor, music, ambient, unlock, speech: setSpeech, level: setLevel, getLevel: () => level,
    set(m) { setLevel(m ? 0 : 2); }, muted: () => level === 0,
    state: () => ({ level, tune: cur ? cur.name : null, want, ambient: ambNow ? ambNow.kind : null, running: !!ctx && ctx.state === 'running' }),
    check, measure, TUNES, PLACE, SCALES, SOUNDS: Object.keys(SOUNDS), STEPS: Object.keys(STEPS)
  };
})();

if (typeof module !== 'undefined') module.exports = Sfx;

