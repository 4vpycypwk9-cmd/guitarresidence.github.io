/* Guitar Residence. Без бібліотек. Увесь звук синтезується у браузері.
   Джерело: _build/app.src.js. Файли app.js, en/app.js, ru/app.js збирає _build/build.py. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EN = document.documentElement.lang === 'en', track = window.grTrack || (() => {});
const hz = m => 440 * 2 ** ((m - 69) / 12);
const plural = (n, a, b, c) => EN ? (n === 1 ? a : c) : n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c;
const state = { song: null, ear: null, voice: null, teacher: null, plan: null };
try { Object.assign(state, JSON.parse(sessionStorage.getItem('gr_play') || '{}')); } catch (e) {}
const keep = () => { try { sessionStorage.setItem('gr_play', JSON.stringify({ song: state.song, ear: state.ear, voice: state.voice })); } catch (e) {} };

/* ---------- звук ---------- */
let ctx, out; const cache = new Map();
function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
    out = ctx.createGain(); out.gain.value = .8; out.connect(comp);
    const rev = ctx.createConvolver(), n = ctx.sampleRate * 1.6 | 0, b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.5; }
    rev.buffer = b; const wet = ctx.createGain(); wet.gain.value = .16; out.connect(rev); rev.connect(wet); wet.connect(comp);
  }
  if (ctx.state !== 'running') ctx.resume();
  return ctx;
}
// На iPhone звук дозволяється лише після завершення дотику
['pointerup', 'touchend', 'keydown'].forEach(e => addEventListener(e, () => { if (ctx && ctx.state !== 'running') ctx.resume(); }, { passive: true }));

function buffer(kind, m) {
  const key = kind + m; if (cache.has(key)) return cache.get(key);
  const sr = ctx.sampleRate, f = hz(m), len = sr * 2.6 | 0, b = ctx.createBuffer(1, len, sr), y = b.getChannelData(0);
  if (kind === 'guitar') { // модель струни Карплуса — Стронга
    const P = sr / f - .5, n = Math.floor(P), fr = P - n, d = m > 64 ? .9985 : .9965;
    let lp = 0;
    for (let i = 0; i < n + 2; i++) { lp += .55 * ((Math.random() * 2 - 1) - lp); y[i] = lp; }
    for (let i = n + 2; i < len; i++) y[i] = d * (.5 * (1 - fr) * y[i - n] + .5 * y[i - n - 1] + .5 * fr * y[i - n - 2]);
  } else {
    for (let k = 1; k <= 8 && f * k < sr / 2.2; k++) {
      const w = 2 * Math.PI * f * k * Math.sqrt(1 + .0004 * k * k) / sr, a = 1 / k ** 1.5, dec = (1.5 + k * .9) * (f / 260) ** .4 / sr;
      for (let i = 0; i < len; i++) y[i] += a * Math.sin(w * i) * Math.exp(-dec * i);
    }
    for (let i = 0; i < sr * .003; i++) y[i] *= i / (sr * .003);
  }
  let max = 0; for (let i = 0; i < len; i++) max = Math.max(max, Math.abs(y[i]));
  for (let i = 0; i < len; i++) y[i] *= .7 / max * Math.min(1, (len - i) / (sr * .2));
  cache.set(key, b); return b;
}
let live = [];
function note(kind, m, t = 0, gain = .6, dur = .5, vib = 0) {
  if (!audio()) return;
  const at = ctx.currentTime + t, g = ctx.createGain(); g.connect(kind === 'guitar' || kind === 'piano' || kind === 'vocal' ? out : box(kind));
  if (kind !== 'vocal') {
    const s = ctx.createBufferSource(); s.buffer = buffer(kind === 'piano' ? 'piano' : 'guitar', m); g.gain.value = gain; s.connect(g); s.start(at);
    live.push(s); s.onended = () => live = live.filter(x => x !== s); return;
  }
  const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m);
  if (vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.4; lg.gain.value = vib; l.connect(lg); lg.connect(o.detune); l.start(at); l.stop(at + dur + .2); }
  [[700, 6, 1], [1150, 9, .5], [2700, 11, .18]].forEach(([fq, q, a]) => { const bp = ctx.createBiquadFilter(), bg = ctx.createGain(); bp.type = 'bandpass'; bp.frequency.value = fq; bp.Q.value = q; bg.gain.value = a; o.connect(bp); bp.connect(bg); bg.connect(g); });
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain * 1.5, at + .07); g.gain.setValueAtTime(gain * 1.5, at + Math.max(.08, dur - .06)); g.gain.linearRampToValueAtTime(0, at + dur + .1);
  o.start(at); o.stop(at + dur + .15); live.push(o); o.onended = () => live = live.filter(x => x !== o);
}
const hush = () => { live.forEach(s => { try { s.stop(); } catch (e) {} }); live = []; };
// Різні інструменти з однієї моделі струни: міняється лише обробка
const boxes = {};
function box(kind) {
  if (boxes[kind]) return boxes[kind];
  const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.connect(g); g.connect(out);
  if (kind === 'nylon') { f.type = 'lowpass'; f.frequency.value = 1700; g.gain.value = 1.5; }
  if (kind === 'bass') { f.type = 'lowpass'; f.frequency.value = 650; g.gain.value = 1.9; }
  if (kind === 'uke') { f.type = 'highpass'; f.frequency.value = 330; g.gain.value = 1.2; }
  if (kind === 'electric') {
    const pre = ctx.createGain(), sh = ctx.createWaveShaper(), n = 1024, c = new Float32Array(n);
    for (let i = 0; i < n; i++) c[i] = Math.tanh((i / n * 2 - 1) * 9); sh.curve = c; sh.oversample = '4x'; pre.gain.value = 1.6;
    f.type = 'lowpass'; f.frequency.value = 3200; g.gain.value = .26; pre.connect(sh); sh.connect(f); return boxes[kind] = pre;
  }
  return boxes[kind] = f;
}

/* ---------- живі записи: файли з папки audio, якщо вони там є ---------- */
const LANG = document.documentElement.lang, AUDIO = (LANG === 'uk' ? '' : '../') + 'audio/', found = {}, clips = {};
const FILE = { acoustic: 'guitar-acoustic', electric: 'guitar-electric', nylon: 'guitar-classical', bass: 'guitar-bass', uke: 'guitar-ukulele', elise: 'piano-classical', pop: 'piano-pop', jazz: 'piano-jazz', accomp: 'piano-accompaniment' };
function find(name) { // адреса запису або порожній рядок
  return found[name] || (found[name] = (async () => {
    for (const ext of ['.mp3', '.m4a']) try { if ((await fetch(AUDIO + name + ext, { method: 'HEAD' })).ok) return AUDIO + name + ext; } catch (e) {}
    return '';
  })());
}
async function clip(name) { // розкодований запис; null, якщо його немає або не вдалося прочитати
  if (clips[name]) return clips[name];
  const load = async () => {
    const url = await find(name); if (!url) return null;
    const buf = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer()), d = buf.getChannelData(0), n = 110, step = Math.floor(d.length / n), peaks = [];
    for (let i = 0; i < n; i++) { let m = 0; for (let k = i * step; k < (i + 1) * step; k += 8) m = Math.max(m, Math.abs(d[k])); peaks.push(m); }
    const top = Math.max(...peaks) || 1; return clips[name] = { buf, peaks: peaks.map(p => p / top) };
  };
  try { return await Promise.race([load(), new Promise(r => setTimeout(r, 7000, null))]); } catch (e) { return null; }
}
function playClip(c) { const s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = .9; s.buffer = c.buf; s.connect(g); g.connect(ctx.destination); s.start(); live.push(s); }
const near = (el, f) => { if (el) { const o = new IntersectionObserver(e => { if (e[0].isIntersecting) { o.disconnect(); f(); } }, { rootMargin: '700px' }); o.observe(el); } };

/* ---------- перший екран: спільна гра ---------- */
const SONGS = {
  shchedryk: { title: '“Shchedryk”', midi: [70, 69, 70, 67, 70, 69, 70, 67, 70, 69, 70, 67, 70, 69, 70, 67], strings: [62, 67, 69, 70, 74, 79],
    words: ['Shche', 'dryk, ', 'shche', 'dryk, ', 'shche', 'dri', 'voch', 'ka, ', 'pry', 'le', 'ti', 'la ', 'las', 'ti', 'voch', 'ka'],
    bass: { 0: [55, 58], 4: [53, 58], 8: [51, 55], 12: [50, 57], 15: [43, 55] }, end: [43, 50, 55, 58, 62, 67] },
  ode: { title: '“Ode to Joy”', midi: [64, 64, 65, 67, 67, 65, 64, 62, 60, 60, 62, 64, 62, 60, 60], strings: [59, 60, 62, 64, 65, 67],
    bass: { 0: [48, 55], 4: [43, 55], 8: [48, 52], 12: [43, 53], 13: [48, 52] }, end: [48, 52, 55, 60, 64, 67] },
  free: { strings: [55, 58, 62, 65, 67, 70] }
};
const NOTE = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'], nm = m => NOTE[(m % 12 + 12) % 12];
SONGS.ode.words = SONGS.ode.midi.map(m => nm(m) + ' ');
const neck = $('#neck'), lyrics = $('#lyrics'), hint = $('#hint'), bravo = $('#bravo');
let song, pos = 0, t0 = 0, view;
const views = {}, low = () => view.kind === 'vocal' ? 'piano' : view.kind; // під голос акомпанує фортепіано
const nextMidi = () => { const s = SONGS[song]; return s && s.midi && pos < s.midi.length ? s.midi[pos] : null; };
function mark() {
  const s = SONGS[song]; view.mark(nextMidi());
  if (s.words) lyrics.innerHTML = s.words.map((w, i) => `<span class="${i < pos ? 'on' : i === pos ? 'now' : ''}">${w.trim()}</span>${w.endsWith(' ') ? ' ' : ''}`).join('');
  else lyrics.textContent = view.free;
}
function press(m) {
  if (!bravo.hidden) return;
  view.shake(m); note(view.kind, m, 0, .75);
  if (nextMidi() !== m) return;
  const s = SONGS[song]; if (!pos) t0 = performance.now();
  (s.bass[pos] || []).forEach((b, k) => note(low(), b, .015 * k, .5));
  pos++; mark(); if (pos === s.midi.length) finish(s);
}
function finish(s) {
  const sec = Math.max(1, Math.round((performance.now() - t0) / 1000)), n = s.midi.length;
  state.song = s.title; keep(); intro(); track('song_finished', { song, seconds: sec, instrument: view.kind });
  setTimeout(() => { if (pos === n) { s.end.forEach((m, i) => note(low(), m, i * .05, .5)); view.all(); } }, 450);
  setTimeout(() => {
    if (pos !== n) return;
    $('#bravoSong').textContent = s.title;
    $('#bravoText').textContent = `${n} notes in ${sec} ${plural(sec, 'second', 'seconds', 'seconds')}, with the school on bass. At the trial lesson you’ll play a simple fragment on a real instrument.`;
    if (view.kind === 'vocal') $('#bravoText').textContent = `${n} notes in ${sec} ${plural(sec, 'second', 'seconds', 'seconds')}, with the school accompanying. At the trial lesson you’ll sing a simple fragment with your own voice.`;
    bravo.hidden = false;
  }, 1500);
}
function setSong(k) {
  song = k; pos = 0; bravo.hidden = true; if (view.tune) view.tune(k);
  $$('[data-song]').forEach(b => b.setAttribute('aria-pressed', b.dataset.song === k));
  hint.textContent = k === 'free' ? view.freeHint : 'No sound? Turn off silent mode on your phone.';
  mark();
}
function startGame(v, first) {
  views[v.kind] = v; if (view) return; // на сторінці «Онлайн» інструментів кілька, перемикач нижче
  view = v; $$('[data-song]').forEach(b => b.addEventListener('click', () => setSong(b.dataset.song)));
  $('#again').addEventListener('click', () => { setSong(song); $$('button', neck).find(b => b.offsetParent).focus({ preventScroll: true }); }); setSong(first);
}
const typing = e => e.metaKey || e.ctrlKey || e.altKey || e.repeat || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || $('dialog[open]') || neck.getBoundingClientRect().bottom < 80 || neck.getBoundingClientRect().top > innerHeight - 80;
function glide(area, at, hit, hover) { // торкання, ведення й наведення
  let last = -1, down = false;
  area.addEventListener('pointerdown', e => { if (e.button) return; down = true; last = at(e); hit(last); });
  area.addEventListener('pointermove', e => {
    const i = at(e); if (i === last) return;
    if (down) { if (last < 0 || i < 0) { if (i >= 0) hit(i); } else { const st = Math.sign(i - last); for (let k = last + st; k !== i + st; k += st) hit(k); } }
    else if (hover && e.pointerType === 'mouse') hover(i);
    last = i;
  });
  ['pointerup', 'pointercancel', 'blur'].forEach(n => addEventListener(n, () => { down = false; }));
}

/* ---------- струни: мелодії та акорди ---------- */
if ($('#strings')) {
  const svg = $('#strings'), lanes = $('#lanes'), chords = neck.dataset.mode === 'chords';
  const NS = 'http://www.w3.org/2000/svg', el = (n, a = {}) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
  const OPEN = [40, 45, 50, 55, 59, 64], thick = [7, 6, 5, 4, 3, 2.4], WINE = '#4A0E22', SUN = '#FFC52E', TEAL = '#00B89C';
  const CH = { Am: ['A minor', [-1, 0, 2, 2, 1, 0], [0, 0, 2, 3, 1, 0]], C: ['C major', [-1, 3, 2, 0, 1, 0], [0, 3, 2, 0, 1, 0]], G: ['G major', [3, 2, 0, 0, 0, 3], [2, 1, 0, 0, 0, 3]],
    Em: ['E minor', [0, 2, 2, 0, 0, 0], [0, 2, 3, 0, 0, 0]], D: ['D major', [-1, -1, 0, 2, 3, 2], [0, 0, 0, 1, 3, 2]], E: ['E major', [0, 2, 2, 1, 0, 0], [0, 2, 3, 1, 0, 0]] };
  let W = 0, H = 0, raf = 0, tune = OPEN, chord = 'Am', next = -1;
  const swing = Array(6).fill(0), born = Array(6).fill(0), pathsA = [], pathsB = [];
  const side = () => W > 520 ? W * .09 : chords ? 14 : 0, X = i => side() + (W - 2 * side()) * (i + .5) / 6;
  const clip = el('circle'), cp = el('clipPath', { id: 'hole' }), under = el('g'), gA = el('g', { fill: 'none', stroke: chords ? SUN : WINE }), gB = el('g', { fill: 'none', stroke: SUN, 'clip-path': 'url(#hole)' }), over = el('g');
  cp.append(clip); svg.append(cp, under, gA, gB, over);
  thick.forEach(w => { const a = el('path', { 'stroke-width': w }), b = el('path', { 'stroke-width': w }); gA.append(a); gB.append(b); pathsA.push(a); pathsB.push(b); });
  const rings = chords ? [] : [1.26, 1.2, 1.09, 1].map((k, i) => { const c = el('circle', i === 3 ? { fill: WINE } : { fill: 'none', stroke: WINE, 'stroke-width': [3, 10, 3][i] }); c.k = k; under.append(c); return c; });
  const halo = el('circle', { r: 27, fill: TEAL, class: 'halo marker' }), marker = el('circle', { r: 27, fill: TEAL, stroke: '#fff', 'stroke-width': 4, class: 'marker' }); if (!chords) over.append(halo, marker);
  for (let i = 0; i < 6; i++) { const b = document.createElement('button'); b.type = 'button'; b.className = 'lane'; b.innerHTML = '<span></span>'; lanes.append(b); b.addEventListener('click', e => { if (e.detail === 0) hit(i); }); }
  function draw() {
    const now = performance.now(); let moving = false;
    for (let i = 0; i < 6; i++) {
      const age = (now - born[i]) / 1000, a = swing[i] * Math.exp(-age * 2.6); let dx = 0;
      if (Math.abs(a) > .3) { moving = true; dx = a * Math.cos(age * (52 + i * 9)); }
      const x = X(i), d = `M${x} -4Q${x + dx * 2} ${H * .46} ${x} ${H + 4}`; pathsA[i].setAttribute('d', d); pathsB[i].setAttribute('d', d);
    }
    raf = moving ? requestAnimationFrame(draw) : 0;
  }
  const shake = (i, a = 14) => { if (calm) return; swing[i] = a; born[i] = performance.now(); if (!raf) raf = requestAnimationFrame(draw); };
  function fretboard() {
    under.replaceChildren(); over.replaceChildren();
    const L = X(0) - (X(1) - X(0)) * .5, R = X(5) + (X(1) - X(0)) * .5, top = Math.max(46, H * .1), step = (H - top) / 4.35, r = Math.min(26, (X(1) - X(0)) * .4, step * .34);
    under.append(el('rect', { x: L, y: top, width: R - L, height: H, fill: WINE }), el('rect', { x: L, y: top - 10, width: R - L, height: 12, fill: '#fff' }));
    for (let k = 1; k < 5; k++) under.append(el('rect', { x: L, y: top + k * step, width: R - L, height: 4, fill: '#a5707f' }));
    under.append(el('circle', { cx: W / 2, cy: top + step * 2.5, r: 9, fill: '#74324a' }));
    const [, fr, fi] = CH[chord];
    fr.forEach((f, i) => {
      pathsA[i].style.opacity = f < 0 ? .25 : 1;
      if (f <= 0) { const t = el('text', { x: X(i), y: top - 18, 'text-anchor': 'middle', fill: WINE, stroke: SUN, 'stroke-width': 7, 'paint-order': 'stroke', 'font-size': 24, 'font-weight': 700 }); t.textContent = f < 0 ? '×' : '○'; over.append(t); return; }
      const y = top + (f - .5) * step, t = el('text', { x: X(i), y: y + r * .36, 'text-anchor': 'middle', fill: '#05231e', 'font-size': r, 'font-weight': 700 }); t.textContent = fi[i];
      over.append(el('circle', { cx: X(i), cy: y, r, fill: '#8FE0D2' }), t);
    });
  }
  function size() {
    W = neck.clientWidth; H = neck.clientHeight; if (!W) return; lanes.style.paddingInline = side() + 'px'; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const r = Math.min(W * .37, H * .345), cy = H * .455;
    [clip, ...rings].forEach(c => { c.setAttribute('cx', W / 2); c.setAttribute('cy', cy); c.setAttribute('r', chords ? 0 : r * (c.k || 1)); });
    [marker, halo].forEach(c => c.setAttribute('cy', cy)); draw(); if (chords) fretboard(); else place();
  }
  function place() { [marker, halo].forEach(c => { c.style.display = next < 0 ? 'none' : ''; if (next >= 0) { c.setAttribute('cx', X(next)); c.style.cx = X(next) + 'px'; } }); }
  function hit(i) {
    if (!chords) return press(tune[i]);
    const f = CH[chord][1][i]; if (f < 0) return; shake(i); note('guitar', OPEN[i] + f, 0, .7);
  }
  function setChord(k) {
    chord = k; $$('[data-chord]').forEach(b => b.setAttribute('aria-pressed', b.dataset.chord === k)); lyrics.textContent = `${k}, ${CH[k][0]}`;
    $$('.lane', lanes).forEach((b, i) => { b.setAttribute('aria-label', `String ${i + 1}, ${nm(OPEN[i])}`); b.firstChild.textContent = nm(OPEN[i]); }); if (W) fretboard();
  }
  function strum(up, t = 0, gain = .5) {
    const ix = [0, 1, 2, 3, 4, 5].filter(i => CH[chord][1][i] >= 0); if (up) ix.reverse().splice(4);
    ix.forEach((i, n) => { note('guitar', OPEN[i] + CH[chord][1][i], t + n * .018, gain); setTimeout(() => shake(i, 11), (t + n * .018) * 1000); });
  }
  let wait = [];
  const loopBtn = $('#loop'), endLoop = () => { wait.forEach(clearTimeout); wait = []; hush(); loopBtn.textContent = 'Play the progression'; };
  if (chords) {
    $$('[data-chord]').forEach(b => b.addEventListener('click', () => { if (wait.length) endLoop(); setChord(b.dataset.chord); strum(); }));
    loopBtn.addEventListener('click', () => {
      if (wait.length) return endLoop(); if (!audio()) return; loopBtn.textContent = 'Stop'; track('chord_loop');
      ['G', 'D', 'Em', 'C', 'G', 'D', 'C', 'G'].forEach((c, k) => wait.push(setTimeout(() => { setChord(c); if (k === 7) return strum(false, 0, .6); [[0, 0], [.5, 0], [.75, 1], [1.25, 1], [1.5, 0], [1.75, 1]].forEach(([t, u]) => strum(u, t * .92, u ? .34 : .5)); }, k * 1840)));
      wait.push(setTimeout(endLoop, 8 * 1840 + 900));
    });
    setChord('Am');
  } else startGame({ kind: 'guitar', free: 'Run across all the strings at once', freeHint: 'Press and drag across the strings, or play with keys 1–6. Everything sounds good together here.',
    tune: k => { tune = SONGS[k].strings; }, shake: m => shake(tune.indexOf(m), 15), all: () => { for (let i = 0; i < 6; i++) setTimeout(() => shake(i), i * 50); },
    mark: m => { next = m === null ? -1 : tune.indexOf(m); $$('.lane', lanes).forEach((b, i) => { b.classList.toggle('next', i === next); b.firstChild.textContent = nm(tune[i]); b.setAttribute('aria-label', `String ${i + 1}, ${nm(tune[i])}` + (i === next ? ', play this one' : '')); }); place(); } }, 'shchedryk');
  new ResizeObserver(size).observe(neck); size();
  glide(lanes, e => Math.max(0, Math.min(5, Math.floor((e.clientX - neck.getBoundingClientRect().left - side()) / (W - 2 * side()) * 6))), hit, i => shake(i, 5));
  addEventListener('keydown', e => { if (!typing(e) && (chords || view.kind === 'guitar') && e.key >= '1' && e.key <= '6') hit(+e.key - 1); });
  if (!calm) setTimeout(() => { for (let i = 0; i < 6; i++) setTimeout(() => shake(i, 16), i * 75); }, 500);
}

/* ---------- клавіатура ---------- */
if ($('#keys')) {
  const keys = $('#keys'), whites = [60, 62, 64, 65, 67, 69, 71, 72], blacks = { 61: 1, 63: 2, 66: 4, 68: 5, 70: 6 }, map = {};
  whites.concat(Object.keys(blacks).map(Number)).forEach(m => {
    const b = document.createElement('button'), dark = m in blacks; b.type = 'button'; b.className = 'key' + (dark ? ' black' : ''); b.dataset.m = m; if (dark) b.style.left = blacks[m] * 12.5 + '%';
    b.innerHTML = `<span>${nm(m)}</span>`; b.setAttribute('aria-label', nm(m)); b.addEventListener('click', e => { if (e.detail === 0) press(m); }); keys.append(b); map[m] = b;
  });
  const flash = m => { const b = map[m]; if (!b) return; b.classList.add('down'); setTimeout(() => b.classList.remove('down'), 160); };
  startGame({ kind: 'piano', free: 'Play anything', freeHint: 'On a computer you can play with A S D F G H J K; the black keys are in the row above.', shake: flash, all: () => {}, mark: m => Object.values(map).forEach(b => b.classList.toggle('next', +b.dataset.m === m)) }, 'ode');
  let last = 0, down = false; const at = e => { const b = document.elementFromPoint(e.clientX, e.clientY); return b && b.closest('.key') ? +b.closest('.key').dataset.m : 0; };
  keys.addEventListener('pointerdown', e => { if (e.button) return; if (e.target.hasPointerCapture && e.target.hasPointerCapture(e.pointerId)) e.target.releasePointerCapture(e.pointerId); down = true; last = at(e); if (last) press(last); });
  keys.addEventListener('pointermove', e => { if (!down) return; const m = at(e); if (m && m !== last) press(m); last = m; });
  ['pointerup', 'pointercancel', 'blur'].forEach(n => addEventListener(n, () => { down = false; }));
  const codes = { KeyA: 60, KeyW: 61, KeyS: 62, KeyE: 63, KeyD: 64, KeyF: 65, KeyT: 66, KeyG: 67, KeyY: 68, KeyH: 69, KeyU: 70, KeyJ: 71, KeyK: 72 };
  addEventListener('keydown', e => { if (!typing(e) && view.kind !== 'guitar' && codes[e.code]) press(codes[e.code]); });
}

/* ---------- онлайн: «Щедрик» на обраному інструменті ---------- */
if ($('[data-play]')) {
  views.vocal = { ...views.piano, kind: 'vocal' };
  const pick = k => {
    hush(); view = views[k]; const g = k === 'guitar'; $('#strings').toggleAttribute('hidden', !g); $('#lanes').hidden = !g; $('#keys').hidden = g;
    $$('[data-play]').forEach(b => b.setAttribute('aria-pressed', b.dataset.play === k)); setSong('shchedryk');
  };
  $$('[data-play]').forEach(b => b.addEventListener('click', () => pick(b.dataset.play))); pick('guitar');
  $('a', bravo).addEventListener('click', () => { state.teacher = null; choose(view.kind); });
}

/* ---------- голос: яку ноту ви тягнете ---------- */
function pitch(buf, sr) { // нормалізована автокореляція, повертає частоту або 0
  const n = buf.length, half = n >> 1; let e = 0; for (let i = 0; i < n; i++) e += buf[i] * buf[i]; if (Math.sqrt(e / n) < .012) return 0;
  const lo = Math.floor(sr / 1000), hi = Math.min(half, Math.ceil(sr / 70)), v = new Float32Array(hi + 1); let max = 0;
  for (let l = lo; l <= hi; l++) { let a = 0, b = 0; for (let i = 0; i < half; i++) { const x = buf[i], y = buf[i + l]; a += x * y; b += x * x + y * y; } v[l] = b ? 2 * a / b : 0; if (v[l] > max) max = v[l]; }
  if (max < .82) return 0;
  for (let l = lo + 1; l < hi; l++) if (v[l] > max * .92 && v[l] >= v[l - 1] && v[l] >= v[l + 1]) { const d = 2 * v[l] - v[l - 1] - v[l + 1]; return sr / (l + (d ? (v[l + 1] - v[l - 1]) / (2 * d) : 0)); }
  return 0;
}
if ($('#voice')) {
  const cv = $('#voice'), g = cv.getContext('2d'), btn = $('#voiceBtn'), st = $('#voiceStatus'), big = $('#voiceNote'), bar = $('#voiceBar');
  let stream = null, src, an, buf, raf = 0, trail = [], hold = null, low = 999, high = 0, wins = 0, W, H;
  const Y = m => H - (m - 38) / 48 * H;
  function paint(now) {
    const r = devicePixelRatio || 1; W = cv.clientWidth; H = cv.clientHeight; if (cv.width !== Math.round(W * r)) cv.width = Math.round(W * r); if (cv.height !== Math.round(H * r)) cv.height = Math.round(H * r);
    g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, H); g.font = '600 14px Commissioner, sans-serif'; g.textBaseline = 'bottom';
    [40, 45, 50, 55, 60, 65, 70, 75, 80].forEach(m => { g.fillStyle = '#4a0e2238'; g.fillRect(0, Y(m), W, 2); g.fillStyle = '#4A0E22'; g.fillText(nm(m), 14, Y(m) - 3); });
    if (!stream && !trail.length) { g.strokeStyle = '#4A0E22'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); for (let x = W * .16; x < W * .88; x += 6) g.lineTo(x, H * .56 + Math.sin(x / W * 15) * H * .06 * (1 - x / W)); g.stroke(); return; }
    g.fillStyle = '#4A0E22'; trail.forEach(([t, m]) => { const x = W * .9 - (now - t) / 6000 * W; if (x > 0) { g.beginPath(); g.arc(x, Y(m), 7, 0, 7); g.fill(); } });
  }
  function stopMic(text) {
    cancelAnimationFrame(raf); if (stream) stream.getTracks().forEach(t => t.stop()); if (src) src.disconnect(); stream = null; btn.textContent = 'Turn on microphone'; bar.style.width = 0; if (text) st.textContent = text;
  }
  function loop() {
    if (!stream) return; const now = performance.now(); an.getFloatTimeDomainData(buf); const f = pitch(buf, ctx.sampleRate);
    trail = trail.filter(p => now - p[0] < 6000);
    if (f) {
      const m = 69 + 12 * Math.log2(f / 440); trail.push([now, m]); big.textContent = nm(Math.round(m));
      if (hold && Math.abs(m - hold.m) < .75) { hold.m += (m - hold.m) * .06; hold.last = now; } else if (!hold || now - hold.last > 140) hold = { m, start: now, last: now };
    } else if (hold && now - hold.last > 300) hold = null;
    const held = hold ? (hold.last - hold.start) / 1000 : 0; bar.style.width = Math.min(100, held / 3 * 100) + '%';
    if (held > .4) { const k = Math.round(hold.m); low = Math.min(low, k); high = Math.max(high, k); }
    if (held >= 3 && !hold.won) {
      hold.won = true; wins++; const k = nm(Math.round(hold.m)); state.voice = k; keep(); intro(); if (wins === 1) track('voice_note_held');
      st.textContent = high - low > 2 ? `Yes! Today you’re comfortable from ${nm(low)} to ${nm(high)}. Lessons will widen that range.` : `Yes! You held the note ${k}. Now try a higher or lower one.`;
    }
    paint(now); raf = requestAnimationFrame(loop);
  }
  btn.addEventListener('click', async () => {
    if (stream) return stopMic('Microphone is off');
    if (!navigator.mediaDevices || !audio()) { st.textContent = 'This browser doesn’t give access to the microphone. Try Chrome or Safari.'; return; }
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
      src = ctx.createMediaStreamSource(stream); an = ctx.createAnalyser(); an.fftSize = 2048; buf = new Float32Array(2048); src.connect(an);
      trail = []; hold = null; btn.textContent = 'Turn off microphone'; st.textContent = 'Listening. Hold “ah” at one pitch'; track('voice_start'); loop();
    } catch (x) { stream = null; st.textContent = 'No access to the microphone. Allow it in your browser settings and click again.'; }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && stream) stopMic('Microphone is off'); });
  new ResizeObserver(() => paint(performance.now())).observe(cv); if (document.fonts) document.fonts.ready.then(() => paint(performance.now()));
}

/* ---------- онлайн: години школи за місцевим часом ---------- */
if ($('#zone')) {
  const zone = $('#zone'), line = $('#clockLine'), day = $('#day'), mine = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Kyiv';
  const list = [['Kyiv', 'Europe/Kyiv'], ['Warsaw', 'Europe/Warsaw'], ['Berlin', 'Europe/Berlin'], ['Prague', 'Europe/Prague'], ['Vienna', 'Europe/Vienna'], ['Rome', 'Europe/Rome'], ['Madrid', 'Europe/Madrid'], ['Paris', 'Europe/Paris'], ['Lisbon', 'Europe/Lisbon'], ['London', 'Europe/London'], ['Dublin', 'Europe/Dublin'], ['New York', 'America/New_York'], ['Toronto', 'America/Toronto'], ['Chicago', 'America/Chicago'], ['Los Angeles', 'America/Los_Angeles'], ['Tel Aviv', 'Asia/Jerusalem'], ['Dubai', 'Asia/Dubai'], ['Sydney', 'Australia/Sydney']];
  const same = list.find(z => z[1] === mine || (z[1] === 'Europe/Kyiv' && mine === 'Europe/Kiev'));
  if (!same) list.unshift([mine.split('/').pop().replace(/_/g, ' '), mine]);
  zone.append(...list.map(z => new Option(z[0], z[1]))); zone.value = same ? same[1] : mine;
  const mins = tz => { const p = new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date()), v = k => +p.find(x => x.type === k).value; return Date.UTC(v('year'), v('month') - 1, v('day'), v('hour'), v('minute')) / 6e4; };
  const hm = m => { m = (m % 1440 + 1440) % 1440; return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
  function clock() {
    const d = mins(zone.value) - mins('Europe/Kyiv'), now = (mins(zone.value) % 1440 + 1440) % 1440, a = 540 + d, z = 1320 + d;
    $('#myTime').textContent = hm(now); line.textContent = `For you the school is open ${hm(a)}–${hm(z)}, on Sundays ${hm(a + 60)}–${hm(z - 60)}`;
    $$('b', day).forEach(b => b.remove()); const s = (a % 1440 + 1440) % 1440, L = z - a;
    [[s, Math.min(1440, s + L)], s + L > 1440 ? [0, s + L - 1440] : null].filter(Boolean).forEach(([x, y]) => { const b = document.createElement('b'); b.style.left = x / 14.4 + '%'; b.style.width = (y - x) / 14.4 + '%'; day.prepend(b); });
    $('.day-now').style.left = now / 14.4 + '%'; const c = $('#city'); if (c && !c.dataset.own) c.value = zone.selectedOptions[0].text;
  }
  zone.addEventListener('change', clock); setInterval(clock, 20000); setTimeout(clock);
  const city = $('#city'); if (city) city.addEventListener('input', () => { city.dataset.own = 1; });
  $$('[data-ready]').forEach(f => f.addEventListener('change', () => { const all = $$('input', f), on = all.filter(x => x.checked).length, ok = on === all.length; f.classList.toggle('ok', ok); $('.ready-status', f).textContent = ok ? 'All set, you can start' : `${on} of ${all.length} ready`; }));
}

/* ---------- як звучить кожен напрям ---------- */
let demo = null;
function endDemo() { if (!demo) return; hush(); clearTimeout(demo.t); demo.b.classList.remove('on'); demo = null; }
const strums = (kind, seq, step, gap = .02) => seq.flatMap((c, k) => c.map((m, i) => [k * step + i * gap, m, kind, .5]));
const DEMO = {
  acoustic: () => [[43, 47, 50, 55, 59, 67], [43, 47, 50, 55, 59, 67], [50, 57, 62, 66], [50, 57, 62, 66], [40, 47, 52, 55, 59, 64], [40, 47, 52, 55, 59, 64], [48, 52, 55, 60, 64], [48, 52, 55, 60, 64], [43, 47, 50, 55, 59, 67]].flatMap((c, k) => strums('guitar', [c], 0).map(e => [e[0] + k * .5, ...e.slice(1)])),
  nylon: () => [52, 51, 52, 51, 52, 47, 50, 48, 45].map((n, i) => [i * .27, n + 12, 'nylon', .8]).concat([[2.16, 45, 'nylon', .7], [2.43, 52, 'nylon', .6], [2.7, 57, 'nylon', .6], [2.97, 48, 'nylon', .7], [3.24, 52, 'nylon', .7], [3.51, 57, 'nylon', .7], [3.78, 59, 'nylon', .8]]),
  electric: () => [0, 0, 5, 0].flatMap((r, b) => [7, 7, 9, 9, 10, 10, 9, 7].flatMap((x, i) => [[b * 1.44 + (i >> 1) * .36 + (i % 2) * .23, 40 + r, 'electric', .42], [b * 1.44 + (i >> 1) * .36 + (i % 2) * .23, 40 + r + x, 'electric', .42]])).concat([[5.76, 40, 'electric', .5], [5.76, 47, 'electric', .5], [5.76, 52, 'electric', .5]]),
  bass: () => [33, 33, 36, 38, 40, 38, 36, 31, 33, 33, 36, 38, 40, 43, 40, 45].map((m, i) => [i * .25, m, 'bass', .9]),
  uke: () => strums('uke', [[67, 60, 64, 72], [67, 60, 64, 72], [69, 60, 64, 69], [69, 60, 64, 69], [69, 60, 65, 69], [69, 60, 65, 69], [67, 62, 67, 71], [67, 62, 67, 71], [67, 60, 64, 72]], .38, .025),
  elise: () => [76, 75, 76, 75, 76, 71, 74, 72, 69].map((m, i) => [i * .24, m, 'piano', .6]).concat([[1.92, 45, 'piano', .5], [2.16, 52, 'piano', .4], [2.4, 57, 'piano', .4], [2.64, 60, 'piano', .5], [2.88, 64, 'piano', .5], [3.12, 69, 'piano', .5], [3.36, 71, 'piano', .6], [3.36, 40, 'piano', .5], [3.6, 52, 'piano', .4], [3.84, 56, 'piano', .4]]),
  pop: () => [[45, 60, 64, 69], [41, 60, 65, 69], [48, 60, 64, 67], [43, 59, 62, 67]].flatMap((c, k) => [0, 1, 2, 3].flatMap(q => c.slice(1).map(m => [k * 1.6 + q * .4, m, 'piano', q ? .3 : .42])).concat([[k * 1.6, c[0], 'piano', .55], [k * 1.6 + 1, c[0] + 12, 'piano', .4]])).concat([[6.4, 45, 'piano', .5], [6.4, 60, 'piano', .4], [6.4, 64, 'piano', .4], [6.4, 69, 'piano', .4]]),
  jazz: () => [[[38, 53, 57, 60, 64], 0], [[43, 53, 57, 59, 64], 1.5], [[36, 52, 55, 59, 62], 3]].flatMap(([c, t]) => c.map((m, i) => [t + i * .012, m, 'piano', .4]).concat(c.slice(1).map(m => [t + .87, m, 'piano', .28]))).concat([[.5, 69, 0], [.83, 72, 0], [1, 74, 0], [1.33, 76, 0], [1.5, 77, 0], [1.83, 74, 0], [2, 71, 0], [2.33, 68, 0], [2.5, 67, 0], [3, 64, 0], [3.5, 67, 0], [3.83, 71, 0], [4, 74, 0]].map(([t, m]) => [t, m, 'piano', .5])),
  accomp: () => [[43, 62, 67, 71], [38, 62, 66, 69], [40, 59, 64, 67], [36, 60, 64, 67], [43, 62, 67, 71]].flatMap((c, k) => k === 4 ? c.map(m => [k * 1.5, m, 'piano', .45]) : [c[0], c[1], c[2], c[3], c[2], c[1]].map((m, i) => [k * 1.5 + i * .25, m, 'piano', i ? .36 : .55]))
};
$$('[data-demo]').forEach(b => {
  const li = b.closest('li'); b.setAttribute('aria-label', 'Listen: ' + $('h3', li).textContent);
  b.addEventListener('click', async () => {
    const same = demo && demo.b === b; endDemo(); stop(); if (same || !audio()) return;
    const me = demo = { b, t: 0 }; b.classList.add('on');
    const c = await clip(FILE[b.dataset.demo]); if (demo !== me) return;
    if (c) { playClip(c); me.t = setTimeout(endDemo, c.buf.duration * 1000 + 150); return; }
    const ev = DEMO[b.dataset.demo](); ev.forEach(([t, m, k, v]) => note(k, m, t + .08, v));
    me.t = setTimeout(endDemo, (Math.max(...ev.map(e => e[0])) + 1.6) * 1000);
  });
});

if ($('#doubtGrid')) {
/* ---------- сумніви ---------- */
$$('.doubt').forEach(b => b.addEventListener('click', () => {
  const wide = innerWidth > 860, open = b.getAttribute('aria-expanded') === 'true';
  if (open && wide) return;
  const y = b.getBoundingClientRect().top;
  $$('.doubt').forEach(o => { const on = o === b && !open; o.setAttribute('aria-expanded', on); $('#' + o.getAttribute('aria-controls')).hidden = !on; });
  if (!wide) scrollBy({ top: b.getBoundingClientRect().top - y, behavior: 'instant' });
}));
/* ---------- тест слуху ---------- */
const gaps = [9, 5, 3, 2, 1], earB = $$('.ear-note'), earS = $('#earStatus'), earGo = $('#earStart'), earRe = $('#earRepeat');
let round = 0, score = 0, pair = [], timers = [];
const later = (f, ms) => timers.push(setTimeout(f, ms));
function playPair(first) {
  timers.forEach(clearTimeout); timers = [];
  earB.forEach(b => { b.disabled = true; b.classList.remove('good', 'sound'); }); earRe.disabled = true;
  pair.forEach((m, i) => { note('piano', m, .15 + i * .95, .7);
    later(() => earB[i].classList.add('sound'), 150 + i * 950); later(() => earB[i].classList.remove('sound'), 850 + i * 950); });
  later(() => { earB.forEach(b => b.disabled = false); earRe.disabled = false; earS.textContent = `Round ${round + 1} of 5. Which note is higher?`; }, 1900);
  if (first) earS.textContent = `Round ${round + 1} of 5. Listen…`;
}
function nextRound() {
  const low = 60 + Math.floor(Math.random() * 8), hi = low + gaps[round]; pair = Math.random() < .5 ? [low, hi] : [hi, low]; playPair(true);
}
earGo.addEventListener('click', () => { round = score = 0; earGo.hidden = true; earRe.hidden = false; nextRound(); });
earRe.addEventListener('click', () => playPair());
earB.forEach((b, i) => b.addEventListener('click', () => {
  const right = pair[i] > pair[1 - i]; if (right) score++;
  earB.forEach((x, k) => { x.disabled = true; x.classList.toggle('good', pair[k] > pair[1 - k]); }); earRe.disabled = true;
  earS.textContent = right ? 'Yes, this one is higher.' : 'This time the other one was higher.'; round++;
  later(round < 5 ? nextRound : earEnd, 1100);
}));
function earEnd() {
  state.ear = score; keep(); intro(); track('ear_test', { score }); earB.forEach(b => b.classList.remove('good')); earRe.hidden = true; earGo.hidden = false; earGo.textContent = 'Take it again';
  earS.textContent = score === 5 ? '5 out of 5, and in the last round the notes were only a semitone apart. Your ear is just fine.'
    : score >= 3 ? `${score} out of 5. You can hear the difference, and small intervals are trained in lessons.`
    : `${score} out of 5. Try it with headphones. You don’t need perfect pitch for music, and an ordinary ear develops with practice.`;
}
}

/* ---------- шлях ---------- */
const PATH = {
  guitar: { cta: 'Book a guitar lesson', t: ['First chords or a simple fragment of a familiar song.', 'You accompany yourself in simple songs.', 'You play 10–15 songs with confidence and use barre chords.'] },
  piano: { cta: 'Book a piano lesson', t: ['First notes and a simple melody.', 'You play simple songs with both hands.', 'You accompany yourself and have a repertoire of 10–15 songs.'] },
  vocal: { cta: 'Book a vocal lesson', t: ['Breathing, warm-up and a first simple song.', 'You sing simple songs in tune.', 'A steady voice and a repertoire of 10–15 songs.'] }
};
let inst = ($('#path') && $('#path').dataset.inst) || 'guitar', playing = null, playRaf = 0;
function score3(level) { // [час, висота, тривалість, гучність]
  const beat = [.6, .48, .4][level], bars = level === 2 ? 8 : 4, ev = [], roots = [55, 53, 51, 50];
  const arps = [[43, 50, 55, 58, 62, 58], [41, 50, 53, 58, 62, 58], [39, 46, 51, 55, 58, 55], [38, 45, 50, 54, 57, 54]];
  for (let b = 0; b < bars; b++) {
    const T = b * 3 * beat, up = level === 2 && b > 3 ? [74, 72, 74, 70] : [70, 69, 70, 67], last = b === bars - 1;
    [[0, 1], [1, .5], [1.5, .5], [2, 1]].forEach(([q, l], i) => ev.push([T + q * beat, up[i], l * beat, .62]));
    if (level === 1) ev.push([T, roots[b % 4], 2.8 * beat, .42]);
    if (level === 2 && inst !== 'vocal') arps[b % 4].forEach((m, i) => ev.push([T + i * beat / 2, m, beat, .34]));
    if (level === 2 && inst === 'vocal') ev.push([T, roots[b % 4], 2.8 * beat, .3], [T, [58, 58, 55, 57][b % 4], 2.8 * beat, .26]);
    if (last) ev.push([T + 3 * beat, 67, 2 * beat, .6], [T + 3 * beat, 55, 2 * beat, .4]);
    if (last && level === 2) ev.push([T + 3 * beat, 70, 2 * beat, .4], [T + 3 * beat, 62, 2 * beat, .4]);
  }
  return ev;
}
const total = ev => Math.max(...ev.map(e => e[0] + e[2]));
function roll(level, at = -1) {
  const c = $$('#steps canvas')[level], w = c.clientWidth, h = c.clientHeight, r = devicePixelRatio || 1; if (!w) return;
  if (c.width !== Math.round(w * r)) c.width = Math.round(w * r); if (c.height !== Math.round(h * r)) c.height = Math.round(h * r);
  const g = c.getContext('2d'), ev = score3(level), len = 13.2, rec = clips[inst + '-' + (level + 1)]; g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h);
  if (rec) { const n = rec.peaks.length, s = w / n; rec.peaks.forEach((p, i) => { const y = Math.max(3, p * (h - 8)); g.fillStyle = at >= i / n * rec.buf.duration ? '#FFC52E' : '#F6B9C0'; g.fillRect(i * s, (h - y) / 2, Math.max(1.5, s * .6), y); }); return; }
  ev.forEach(([t, m, d]) => { g.fillStyle = at >= t && at < t + d + .08 ? '#FFC52E' : m >= 66 ? '#F6B9C0' : '#8a4a5e'; g.fillRect(t / len * w, h - 6 - (m - 38) / 37 * (h - 12), Math.max(3, d / len * w - 2), 5); });
}
function stop() { if (!playing) return; hush(); cancelAnimationFrame(playRaf); const l = playing.level; playing.btn.classList.remove('on'); playing = null; label(l); roll(l); }
function label(l) { const b = $$('.play[data-level]')[l]; b.setAttribute('aria-label', (playing && playing.level === l ? 'Stop: ' : 'Listen: ') + $$('#steps h3')[l].textContent.toLowerCase()); }
function setInst(k) {
  stop(); inst = k; $$('button[data-inst]').forEach(b => b.setAttribute('aria-pressed', b.dataset.inst === k));
  if ($('#pathCta')) { $$('#steps li p:not(.who)').forEach((p, i) => p.textContent = PATH[k].t[i]); $('#pathCta').textContent = PATH[k].cta; $('#pathMore').href = k + '.html'; }
  [0, 1, 2].forEach(i => { roll(i); label(i); }); if (looked) credits();
}
let looked = false; const sound = $('#soundNote'), synth = sound && sound.textContent;
async function credits() { // хто грає і чи це живий запис
  looked = true; const k = inst, has = await Promise.all([1, 2, 3].map(n => find(k + '-' + n))); if (k !== inst) return;
  $$('#steps .who').forEach(p => p.remove()); const all = has.filter(Boolean).length;
  has.forEach((url, i) => {
    const v = (window.GR_PLAYERS || {})[k + '-' + (i + 1)], name = v && typeof v === 'object' ? v[LANG] || v.uk : v; if (!url || !name) return;
    const p = document.createElement('p'); p.className = 'who'; p.textContent = k === 'vocal' ? `Sung by ${name}` : `Played by ${name}`; $$('#steps li > div')[i].append(p);
  });
  if (sound) sound.textContent = all === 3 ? 'These are live recordings, not synthesised sound.' : all ? 'Some of these are live recordings, the rest is generated by your browser.' : synth;
}
$$('.play[data-level]').forEach(b => b.addEventListener('click', async () => {
  const level = +b.dataset.level, same = playing && playing.level === level; stop(); endDemo(); if (same || !audio()) return;
  const me = playing = { level, btn: b }; b.classList.add('on'); label(level);
  const c = await clip(inst + '-' + (level + 1)); if (playing !== me) return;
  const ev = score3(level), start = ctx.currentTime + (c ? 0 : .12), end = c ? c.buf.duration : total(ev);
  if (c) playClip(c); else ev.forEach(([t, m, d, g]) => note(inst, m, t + .12, g, d, inst === 'vocal' ? [0, 12, 28][level] : 0));
  (function tick() { if (playing !== me) return; const at = ctx.currentTime - start; if (at > end + .3) { stop(); return; } roll(level, at); playRaf = requestAnimationFrame(tick); })();
}));
$$('button[data-inst]').forEach(b => b.addEventListener('click', () => setInst(b.dataset.inst)));
if ($('#pathCta')) $('#pathCta').addEventListener('click', () => { choose(inst); state.teacher = null; go(); });
if ($('#steps')) { new ResizeObserver(() => [0, 1, 2].forEach(i => roll(i))).observe($('#steps')); setInst(inst); near($('#steps'), credits); }
near($('[data-demo]'), () => $$('[data-demo]').forEach(b => find(FILE[b.dataset.demo])));

/* ---------- відео учнів: список у videos.js ---------- */
if ($('#videoRow')) {
  const sec = $('#videos'), inst = sec.dataset.videos, row = $('#videoRow'), lang = document.documentElement.lang, player = $('#player'), box = $('#playerBox');
  const text = v => v && typeof v === 'object' ? v[lang] || v.uk || '' : v || '', vid = s => (String(s || '').match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/) || [])[1];
  const mine = (window.GR_VIDEOS || []).filter(v => !inst || v.inst === inst), ready = mine.filter(v => vid(v.link));
  const label = { guitar: 'Guitar', vocal: 'Vocals', piano: 'Piano' };
  if (ready.length) ready.forEach(v => {
    const id = vid(v.link), tall = /shorts\//.test(v.link), b = document.createElement('button'), img = new Image(), cap = document.createElement('span'), who = document.createElement('b'), what = document.createElement('span');
    b.type = 'button'; b.className = 'video' + (tall ? ' tall' : ''); img.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`; img.alt = ''; img.loading = 'lazy';
    who.textContent = text(v.name) || label[v.inst] || ''; what.textContent = text(v.song); cap.className = 'video-cap'; cap.append(who, what);
    const pl = document.createElement('i'); pl.className = 'play'; b.append(img, pl, cap); b.setAttribute('aria-label', 'Watch the video: ' + who.textContent + ' ' + what.textContent);
    b.addEventListener('click', () => {
      endDemo(); stop(); const f = document.createElement('iframe'); f.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin'; f.title = who.textContent + ' ' + what.textContent;
      box.className = tall ? 'tall' : ''; box.replaceChildren(f); player.showModal(); track('student_video', { video_id: id });
    }); row.append(b);
  });
  else if (window.GR_SHOW_EMPTY) (inst ? [inst, inst, inst] : ['guitar', 'vocal', 'piano']).forEach(k => { const d = document.createElement('div'); d.className = 'video empty'; d.innerHTML = `<i class="play"></i><span class="video-cap"><b>${label[k]}</b><span>Our students will be heard here soon</span></span>`; row.append(d); });
  else sec.hidden = true;
  player.addEventListener('close', () => box.replaceChildren());
}

/* ---------- викладачі ---------- */
const TEACH = { roman: ['Roman', 'guitar'], anastasiia: ['Anastasiia', 'guitar'], kateryna: ['Kateryna', 'vocal'], maryna: ['Maryna', 'vocal'], vladyslav: ['Vladyslav', 'piano'], ihor: ['Ihor', 'piano'] };
const bio = $('#bio');
$$('[data-teacher]').forEach(p => p.addEventListener('click', () => {
  const k = p.dataset.teacher; $('#bioImg').src = $('img', p).src; $('#bioImg').alt = TEACH[k][0]; $('#bioText').innerHTML = $('#bio-' + k).innerHTML; bio.showModal(); bio.scrollTop = 0; track('teacher_open', { teacher: k });
}));
$$('dialog').forEach(d => { $('.close', d).addEventListener('click', () => d.close()); d.addEventListener('click', e => { if (e.target === d) d.close(); }); });
document.addEventListener('click', e => {
  const t = e.target.closest('[data-book-teacher]'), i = e.target.closest('[data-book-inst]');
  if (t) { state.teacher = t.dataset.bookTeacher; choose(TEACH[state.teacher][1]); bio.close(); go(); }
  if (i) { state.teacher = null; choose(i.dataset.bookInst); go(); }
});

/* ---------- ціни ---------- */
function rhythm(n) { $$('[data-rhythm]').forEach(b => b.setAttribute('aria-pressed', b.dataset.rhythm === n)); $$('.ticket').forEach(t => t.classList.toggle('hot', t.dataset.plan === n)); }
$$('[data-rhythm]').forEach(b => b.addEventListener('click', () => rhythm(b.dataset.rhythm))); rhythm('8');
$$('[data-pick-plan]').forEach(b => b.addEventListener('click', () => { state.plan = b.dataset.pickPlan; rhythm(state.plan); go(); }));
if ($('#open')) {
/* ---------- студія: чи відчинено ---------- */
(() => {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Kyiv', weekday: 'short', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
  const v = k => p.find(x => x.type === k).value, h = +v('hour'), sun = v('weekday') === 'Sun', a = sun ? 10 : 9, z = sun ? 21 : 22, on = h >= a && h < z, o = $('#open');
  o.classList.toggle('yes', on);
  o.textContent = on ? `Open now, until ${z}:00` : h < a ? `Closed now, opens at ${a}:00` : `Closed now, opens tomorrow at ${v('weekday') === 'Sat' ? 10 : 9}:00`;
})();
}

/* ---------- запис ---------- */
const form = $('#form'), INST = { guitar: 'Guitar', piano: 'Piano', vocal: 'Vocals', not_sure: 'we’ll choose together' };
const val = n => (form.querySelector(`[name="${n}"]:checked`) || {}).value;
function choose(d) { form.querySelector(`[name=direction][value=${d}]`).checked = true; $('#eDir').textContent = ''; ticket(); }
function go() { ticket(); $('#booking').scrollIntoView(); }
function ticket() {
  const d = val('direction'), song = $('#dream').value.trim();
  if (state.teacher && d !== TEACH[state.teacher][1]) state.teacher = null;
  $('#pSong').textContent = song ? `«${song.replace(/[«»"]/g, '')}»` : 'Your first song'; $('#pName').textContent = $('#name').value.trim() || 'you';
  $('#pInst').textContent = INST[d] || 'to be chosen'; $('#pTeach').textContent = state.teacher ? TEACH[state.teacher][0] : 'we’ll match you'; $('#pTime').textContent = val('time') || 'to be agreed'; $('#pPlace').textContent = val('format') === 'online' ? 'Online' : 'Khreshchatyk 6';
}
function intro() {
  const a = []; if (state.song) a.push(`played ${state.song}`); if (state.ear >= 3) a.push(`told apart ${state.ear} ${plural(state.ear, 'pair', 'pairs', 'pairs')} of notes out of 5`);
  if (state.voice) a.push(`held the note ${state.voice}`);
  if (a.length) $('#bookingIntro').textContent = `You’ve already ${a.join(' and ')}. All that’s left is to meet: leave your number and we’ll call within a few working hours.`;
}
form.addEventListener('input', ticket); form.addEventListener('change', ticket);
const phone = $('#phone');
phone.addEventListener('input', () => {
  const raw = phone.value.trim(), d0 = raw.replace(/\D/g, ''); if (phone.selectionStart < phone.value.length) return;
  if (raw[0] === '+' && !'380'.startsWith(d0.slice(0, 3))) { phone.value = '+' + d0.slice(0, 15); return; }
  if (d0.length < 3 && '380'.startsWith(d0)) return;
  let d = d0.startsWith('380') ? d0.slice(2) : d0; if (d[0] !== '0') d = '0' + d; d = d.slice(0, 10);
  phone.value = '+38 (' + d.slice(0, 3) + (d.length > 3 ? ') ' + d.slice(3, 6) : '') + (d.length > 6 ? ' ' + d.slice(6, 8) : '') + (d.length > 8 ? ' ' + d.slice(8) : '');
});
function err(id, field, text) { $(id).textContent = text; if (field) text ? field.setAttribute('aria-invalid', 'true') : field.removeAttribute('aria-invalid'); return !text; }
const checks = [
  () => err('#eDir', null, val('direction') ? '' : 'Choose an instrument or “Help me choose”.') || form.direction[0],
  () => err('#eName', $('#name'), $('#name').value.trim().length > 1 ? '' : 'Tell us how to address you.') || $('#name'),
  () => { const d = phone.value.replace(/\D/g, ''), ok = d.startsWith('380') ? d.length === 12 : phone.value.trim()[0] === '+' && d.length > 7 && d.length < 16; return err('#ePhone', phone, ok ? '' : 'Check the number: include the country code, for example +44 7700 900123.') || phone; },
  () => err('#eConsent', $('#consent'), $('#consent').checked ? '' : 'We can’t accept the request without your consent.') || $('#consent')
];
[['#name', '#eName'], ['#phone', '#ePhone'], ['#consent', '#eConsent']].forEach(([f, e]) => $(f).addEventListener('input', () => err(e, $(f), '')));
$$('[name=direction]').forEach(r => r.addEventListener('change', () => err('#eDir', null, '')));
form.addEventListener('submit', async e => {
  e.preventDefault();
  const bad = checks.map(c => c()).filter(x => x !== true); if (bad.length) { bad[0].focus(); return; }
  const m = []; if (val('time')) m.push('Зручний час: ' + val('time')); if (state.teacher) m.push('Викладач: ' + TEACH[state.teacher][0]); if ($('#dream').value.trim()) m.push('Пісня мрії: ' + $('#dream').value.trim());
  if (state.plan) m.push('Цікавить абонемент: ' + state.plan); if (state.song) m.push('Зіграли на сайті: ' + state.song); if (state.ear !== null) m.push('Тест слуху: ' + state.ear + ' із 5'); if (state.voice) m.push('Втримали ноту: ' + state.voice);
  if (val('format') === 'online') m.unshift('Формат: онлайн'); if ($('#city') && $('#city').value.trim()) m.push('Місто: ' + $('#city').value.trim());
  $('#message').value = m.join('. ');
  const btn = $('#send'), st = $('#status'); btn.disabled = true; btn.textContent = 'Sending…'; st.textContent = '';
  try {
    const r = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } }); if (!r.ok) throw 0;
    try {
      const id = window.crypto && crypto.randomUUID ? crypto.randomUUID() : 'lead-' + Date.now() + '-' + Math.random().toString(16).slice(2);
      sessionStorage.setItem('gr_lead_pending', JSON.stringify({ id, createdAt: Date.now() }));
      sessionStorage.setItem('gr_ticket', JSON.stringify(Object.assign({ online: val('format') === 'online' }, Object.fromEntries(['pSong', 'pName', 'pInst', 'pTeach', 'pTime', 'pPlace'].map(k => [k, $('#' + k).textContent])))));
    } catch (e) {}
    location.href = 'thank-you.html';
  } catch (x) { btn.disabled = false; btn.textContent = 'Book a trial'; st.innerHTML = 'We couldn’t send it. Try again or call us: <a href="tel:+380954054344">+380 95 405 43 44</a>.'; }
});
ticket();

/* ---------- нижня панель на телефоні ---------- */
const seen = { top: true, booking: false }, dock = $('#dock');
const io = new IntersectionObserver(es => { es.forEach(e => seen[e.target.id] = e.isIntersecting); dock.classList.toggle('show', !seen.top && !seen.booking); });
io.observe($('#top')); io.observe($('#booking'));
if (state.song || state.voice || state.ear !== null) intro();
})();
