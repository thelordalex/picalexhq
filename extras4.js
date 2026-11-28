/* extras4.js: round A for Picalex HQ. Effect Stack tool: stack several effects, reorder, remove, per-effect sliders,
   opacity and blend. Save / load / share presets (localStorage + .json), and a categorised preset library.
   Uses the PX hooks from script.js (PX.addTool, PX.runEffect, PX.effects). Offline, no AI, no server.
   Later rounds add effects with PX.stack.register() and presets with PX.stack.addLibrary(). */
(function () {
'use strict';
if (!window.PX || !PX.addTool || !PX.ui || !PX.runEffect) return;
const U = PX.ui;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const BLENDS = [['source-over', 'Normal'], ['multiply', 'Multiply'], ['screen', 'Screen'], ['overlay', 'Overlay'], ['soft-light', 'Soft'], ['lighten', 'Lighten'], ['darken', 'Darken']];
const BL_OK = new Set(BLENDS.map(b => b[0]));
const MAXN = 12;
const TYPES = new Map();
const LIB = [];
const LIBCATS = ['Film & TV', 'Print & Paper', 'Y2K', 'Drawing', 'Glitch', 'Light', 'Retro computing'];

/* ---------- canvas helpers ---------- */
const pool = {};
function sc(key, w, h) {
  let c = pool[key];
  if (!c) c = pool[key] = document.createElement('canvas');
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  return c;
}
function freePool() { for (const k in pool) { pool[k].width = pool[k].height = 0; delete pool[k]; } }
const HAS_FILTER = (() => { try { return 'filter' in CanvasRenderingContext2D.prototype; } catch (_) { return false; } })();
/* draw src blurred by r px into ctx (caller sets blend) */
function drawBlurred(ctx, src, w, h, r) {
  if (HAS_FILTER) {
    ctx.save(); ctx.filter = 'blur(' + r.toFixed(2) + 'px)'; ctx.drawImage(src, 0, 0, w, h); ctx.restore();
  } else {
    const f = clamp(Math.round(r / 2.5), 1, 24), s = sc('bs', Math.max(1, Math.round(w / f)), Math.max(1, Math.round(h / f))), sx = s.getContext('2d');
    sx.clearRect(0, 0, s.width, s.height); sx.imageSmoothingEnabled = true; sx.drawImage(src, 0, 0, s.width, s.height);
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(s, 0, 0, w, h); ctx.restore();
  }
}
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- registry ---------- */
const P = (k, label, min, max, def, fmt) => ({ k, label, min, max, def, fmt });
function register(def) {
  if (!def || !def.id || typeof def.run !== 'function') return;
  def.params = def.params || []; def.cat = def.cat || 'Adjust';
  TYPES.set(def.id, def);
}
function effectName(id) { const e = (PX.effects || []).find(o => o.id === id); return e ? e.name : null; }
const CATRX = [
  ['Film', /film|kodak|portra|fuji|35mm|8mm|super-8|negative|polaroid|lomo|cross-process|analog|instant|cinema|cinematic|street|memory|flashback|old-camera|retro-punch|toy|plastic|disposable/],
  ['Video & TV', /vhs|tape|crt|tv|camcorder|hi8|home-video|90s|tracking|scanline|lcd|broken-signal|lost/],
  ['Glow & light', /glow|bloom|flare|leak|halo|haze|hazy|star|sparkle|candle|stars|golden-hour|dust$/],
  ['Colour split', /rgb|shift|prism|chromatic|channel|ghost|echo|spectrum|fracture|3d-glasses|red-cyan|blue-yellow|purple-green/],
  ['Y2K & digicam', /y2k|ccd|digital-camera|early-digital|myspace|arcade|gameboy|pixel-pop|magazine$|pop-print|cyber-flash|retro-chrome/],
  ['Print & ink', /halftone|print|xerox|copy|risograph|ink|dot|comic|newspaper|newsprint|stencil|hatch|pop-art|large-dots|cmyk/],
  ['Glitch & code', /glitch|datamosh|corrupt|jpeg|compression|pixel|binary|ascii|matrix|error|data-leak|noise|drift/],
  ['Warp', /wave|ripple|swirl|twist|tunnel|bulge|fish|liquid|jelly|rubber|warp|shockwave|kaleidoscope|mirror/],
  ['Dark & night', /noir|night|midnight|dark|black|shadow|low-key|blackout|moon|infrared|underexposed|moody/],
  ['Soft & dream', /dream|soft|ethereal|cloud|fairy|pastel|milky|velvet|airbrush|romantic|heaven|sleepy|fantasy|mist|frosted|silver/]
];
function effCat(id) { const s = id.toLowerCase(); for (const c of CATRX) if (c[1].test(s)) return c[0]; return 'Other'; }
function defFor(id) {
  if (TYPES.has(id)) return TYPES.get(id);
  if (typeof id === 'string' && id.indexOf('fx:') === 0) {
    const eid = id.slice(3), nm = effectName(eid);
    if (!nm) return null;
    return { id, name: nm, cat: effCat(eid), params: [P('amt', 'Strength', 5, 100, 70, v => v + '%')], run: (ctx, w, h, p) => PX.runEffect(eid, ctx, w, h, p.amt / 100) };
  }
  return null;
}

/* ---------- native effects ---------- */
register({ id: 'grade', name: 'Colour grade', cat: 'Adjust', params: [P('contrast', 'Contrast', -100, 100, 0), P('sat', 'Saturation', -100, 100, 0), P('bright', 'Brightness', -50, 50, 0), P('warm', 'Warmth', -100, 100, 0)],
  run(ctx, w, h, p) {
    const im = ctx.getImageData(0, 0, w, h), d = im.data, c = 1 + p.contrast / 100, s = 1 + p.sat / 100, b = p.bright * 2.55, wm = p.warm * .4;
    const lut = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) lut[i] = (i - 128) * c + 128 + b;
    for (let i = 0; i < d.length; i += 4) {
      let r = d[i], g = d[i + 1], bl = d[i + 2]; const l = .299 * r + .587 * g + .114 * bl;
      r = l + (r - l) * s + wm; g = l + (g - l) * s; bl = l + (bl - l) * s - wm;
      d[i] = lut[r < 0 ? 0 : r > 255 ? 255 : r | 0]; d[i + 1] = lut[g < 0 ? 0 : g > 255 ? 255 : g | 0]; d[i + 2] = lut[bl < 0 ? 0 : bl > 255 ? 255 : bl | 0];
    }
    ctx.putImageData(im, 0, 0);
  } });
register({ id: 'glow', name: 'Glow', cat: 'Adjust', params: [P('radius', 'Radius', 2, 60, 18), P('amt', 'Amount', 0, 100, 45, v => v + '%')],
  run(ctx, w, h, p, u) {
    const t = sc('g', w, h), tx = t.getContext('2d'); tx.clearRect(0, 0, w, h); tx.drawImage(ctx.canvas, 0, 0);
    ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = p.amt / 100; drawBlurred(ctx, t, w, h, Math.max(1, p.radius * u)); ctx.restore();
  } });
register({ id: 'grain', name: 'Grain', cat: 'Adjust', params: [P('amt', 'Amount', 0, 100, 35, v => v + '%'), P('size', 'Size', 1, 6, 2)],
  run(ctx, w, h, p, u) {
    const g = Math.max(1, Math.round(p.size * u)), nw = Math.max(1, Math.ceil(w / g)), nh = Math.max(1, Math.ceil(h / g));
    const n = sc('n', nw, nh), nx = n.getContext('2d'), im = nx.createImageData(nw, nh), d = im.data, r = rng(1234567);
    for (let i = 0; i < d.length; i += 4) { const v = 128 + (r() + r() + r() - 1.5) * 90; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
    nx.putImageData(im, 0, 0);
    ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = clamp(p.amt / 100, 0, 1); ctx.imageSmoothingEnabled = g > 1; ctx.drawImage(n, 0, 0, w, h); ctx.restore();
  } });
register({ id: 'vignette', name: 'Vignette', cat: 'Adjust', params: [P('amt', 'Darkness', 0, 100, 45, v => v + '%'), P('size', 'Size', 20, 100, 60, v => v + '%')],
  run(ctx, w, h, p) {
    const R = Math.hypot(w, h) / 2, g = ctx.createRadialGradient(w / 2, h / 2, R * p.size / 140, w / 2, h / 2, R);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,' + (p.amt / 100 * .9).toFixed(3) + ')');
    ctx.save(); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.restore();
  } });
register({ id: 'blur', name: 'Blur', cat: 'Adjust', params: [P('radius', 'Radius', 1, 40, 6)],
  run(ctx, w, h, p, u) {
    const t = sc('bl', w, h), tx = t.getContext('2d'); tx.clearRect(0, 0, w, h); tx.drawImage(ctx.canvas, 0, 0);
    drawBlurred(ctx, t, w, h, Math.max(.5, p.radius * u));
  } });
register({ id: 'chroma', name: 'Colour fringe', cat: 'Adjust', params: [P('amt', 'Amount', 0, 30, 6)],
  run(ctx, w, h, p, u) {
    const s = p.amt * u; if (s < .3) return;
    const im = ctx.getImageData(0, 0, w, h), d = im.data, o = new Uint8ClampedArray(d), cx = w / 2, cy = h / 2, mx = Math.hypot(cx, cy) || 1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const dx = x - cx, dy = y - cy, k = s * Math.hypot(dx, dy) / mx / mx, ox = dx * k, oy = dy * k, i = (y * w + x) * 4;
      const rx = clamp(Math.round(x - ox), 0, w - 1), ry = clamp(Math.round(y - oy), 0, h - 1), bx = clamp(Math.round(x + ox), 0, w - 1), by = clamp(Math.round(y + oy), 0, h - 1);
      d[i] = o[(ry * w + rx) * 4]; d[i + 2] = o[(by * w + bx) * 4 + 2];
    }
    ctx.putImageData(im, 0, 0);
  } });
register({ id: 'scan', name: 'Scanlines', cat: 'Adjust', params: [P('amt', 'Strength', 0, 100, 35, v => v + '%'), P('gap', 'Line gap', 2, 8, 3)],
  run(ctx, w, h, p, u) {
    const g = Math.max(2, Math.round(p.gap * u)); ctx.save(); ctx.fillStyle = 'rgba(0,0,0,' + (p.amt / 100 * .7).toFixed(3) + ')';
    for (let y = 0; y < h; y += g) ctx.fillRect(0, y, w, Math.max(1, g / 2)); ctx.restore();
  } });
register({ id: 'fade', name: 'Faded blacks', cat: 'Adjust', params: [P('amt', 'Amount', 0, 100, 30, v => v + '%')],
  run(ctx, w, h, p) { const L = Math.round(p.amt * .55); ctx.save(); ctx.globalCompositeOperation = 'lighten'; ctx.fillStyle = 'rgb(' + L + ',' + L + ',' + L + ')'; ctx.fillRect(0, 0, w, h); ctx.restore(); } });
register({ id: 'wash', name: 'Colour wash', cat: 'Adjust', params: [P('hue', 'Hue', 0, 360, 30, v => v + '°'), P('amt', 'Strength', 0, 100, 30, v => v + '%')],
  run(ctx, w, h, p) { ctx.save(); ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = p.amt / 100; ctx.fillStyle = 'hsl(' + p.hue + ',85%,50%)'; ctx.fillRect(0, 0, w, h); ctx.restore(); } });

/* ---------- stack state ---------- */
let stack = [], uid = 0;
const ui = { open: new Set(), pick: false, pcat: 'All', q: '', ptab: 'lib', lcat: LIBCATS[0], mode: 'replace' };

function mkItem(id, o) {
  const d = defFor(id); if (!d) return null;
  o = o || {};
  const p = {}; d.params.forEach(q => { const v = o.p && typeof o.p[q.k] === 'number' && isFinite(o.p[q.k]) ? o.p[q.k] : q.def; p[q.k] = clamp(v, q.min, q.max); });
  return { uid: ++uid, id, on: o.on !== false, op: clamp(typeof o.op === 'number' && isFinite(o.op) ? Math.round(o.op) : 100, 0, 100), bl: BL_OK.has(o.bl) ? o.bl : 'source-over', p };
}
function serialize() { return stack.map(it => ({ id: it.id, on: it.on, op: it.op, bl: it.bl, p: Object.assign({}, it.p) })); }
function loadItems(arr, add) {
  let skipped = 0; const out = [];
  (arr || []).slice(0, MAXN).forEach(o => { const it = o && typeof o.id === 'string' ? mkItem(o.id, o) : null; if (it) out.push(it); else skipped++; });
  stack = add ? stack.concat(out).slice(0, MAXN) : out;
  U.render();
  return skipped;
}
function applyItem(ctx, w, h, it) {
  const d = defFor(it.id); if (!d || !it.on) return;
  const u = Math.max(w, h) / 1000, full = it.op >= 100 && it.bl === 'source-over';
  let base = null;
  if (!full) { base = sc('base', w, h); const bx = base.getContext('2d'); bx.clearRect(0, 0, w, h); bx.drawImage(ctx.canvas, 0, 0, w, h); }
  ctx.save(); try { d.run(ctx, w, h, it.p, u); } finally { ctx.restore(); }
  if (!full) {
    const res = sc('res', w, h), rx = res.getContext('2d'); rx.clearRect(0, 0, w, h); rx.drawImage(ctx.canvas, 0, 0, w, h);
    ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.clearRect(0, 0, w, h); ctx.drawImage(base, 0, 0, w, h);
    ctx.globalAlpha = it.op / 100; ctx.globalCompositeOperation = it.bl; ctx.drawImage(res, 0, 0, w, h); ctx.restore();
  }
}
function applyStack(ctx, w, h) {
  if (!stack.length || !stack.some(i => i.on)) return;
  stack.forEach(it => { try { applyItem(ctx, w, h, it); } catch (e) { console.warn('stack ' + it.id, e); } });
  if (w * h > 2.5e6) freePool();
}

/* ---------- presets storage ---------- */
const KEY = 'picalex.presets.v1';
let mem = [];
function readMine() { try { const s = localStorage.getItem(KEY); if (s) { const a = JSON.parse(s); if (Array.isArray(a)) return a; } return []; } catch (_) { return mem; } }
function writeMine(a) { mem = a; try { localStorage.setItem(KEY, JSON.stringify(a)); return true; } catch (_) { return false; } }
function cleanPreset(o) {
  if (!o || typeof o !== 'object' || typeof o.name !== 'string' || !Array.isArray(o.stack)) return null;
  const name = o.name.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40); if (!name) return null;
  const st = []; let skipped = 0;
  o.stack.slice(0, MAXN).forEach(s => {
    if (!s || typeof s.id !== 'string' || !/^[\w:.\-]{1,48}$/.test(s.id)) { skipped++; return; }
    const p = {}; if (s.p && typeof s.p === 'object') for (const k in s.p) if (/^\w{1,16}$/.test(k) && typeof s.p[k] === 'number' && isFinite(s.p[k])) p[k] = s.p[k];
    st.push({ id: s.id, on: s.on !== false, op: typeof s.op === 'number' ? s.op : 100, bl: typeof s.bl === 'string' ? s.bl : 'source-over', p });
  });
  return st.length ? { name, stack: st, skipped } : null;
}
function envelope(list) { return JSON.stringify({ app: 'PicalexHQ', kind: 'presets', version: 1, presets: list.map(p => ({ name: p.name, stack: p.stack })) }, null, 1); }
function importText(txt) {
  let j; try { j = JSON.parse(txt); } catch (_) { return { n: 0, err: 'That is not a valid preset file.' }; }
  const arr = j && j.app === 'PicalexHQ' && Array.isArray(j.presets) ? j.presets : null;
  if (!arr) return { n: 0, err: 'That file is not a Picalex preset file.' };
  const mine = readMine(); let n = 0, skipped = 0;
  arr.slice(0, 60).forEach(o => {
    const c = cleanPreset(o); if (!c) return;
    skipped += c.skipped; const i = mine.findIndex(m => m.name === c.name);
    const rec = { name: c.name, stack: c.stack };
    if (i >= 0) mine[i] = rec; else mine.push(rec);
    n++;
  });
  if (n) writeMine(mine.slice(-100));
  return { n, skipped };
}

/* ---------- library ---------- */
const lf = (id, amt, op, bl) => ({ id: 'fx:' + id, p: { amt: amt == null ? 70 : amt }, op, bl });
const ln = (id, p, op, bl) => ({ id, p: p || {}, op, bl });
function addLibrary(cat, name, items) {
  if (!LIBCATS.includes(cat)) LIBCATS.push(cat);
  const i = LIB.findIndex(x => x.cat === cat && x.name === name); const rec = { cat, name, items };
  if (i >= 0) LIB[i] = rec; else LIB.push(rec);
}
[
  ['Film & TV', 'Warm negative', [lf('kodak-warm', 65), ln('grain', { amt: 28, size: 2 }), ln('vignette', { amt: 30 })]],
  ['Film & TV', 'Cool daylight', [lf('fuji-green', 60), ln('grade', { contrast: 8, sat: -6 }), ln('grain', { amt: 22 })]],
  ['Film & TV', 'Soft portrait stock', [lf('portra-soft', 70), ln('glow', { radius: 14, amt: 25 }), ln('grain', { amt: 18 })]],
  ['Film & TV', 'Super 8 memory', [lf('super-8', 70), ln('fade', { amt: 28 }), ln('grain', { amt: 50, size: 3 }), ln('vignette', { amt: 40 })]],
  ['Film & TV', 'Cinema teal', [lf('cinematic-teal', 60), ln('grade', { contrast: 14, sat: -4 }), ln('vignette', { amt: 35 }), ln('grain', { amt: 16 })]],
  ['Film & TV', 'Night street', [lf('night-film', 65), ln('glow', { radius: 20, amt: 30 }), ln('grain', { amt: 34 })]],
  ['Film & TV', 'VHS home tape', [lf('vhs-classic', 65), ln('scan', { amt: 28, gap: 3 }), ln('chroma', { amt: 8 }), ln('grain', { amt: 24 })]],
  ['Film & TV', 'Camcorder 90s', [lf('90s-camcorder', 70), ln('chroma', { amt: 6 }), ln('grain', { amt: 20 })]],
  ['Film & TV', 'Bad signal', [lf('broken-signal', 60), lf('vhs-tracking', 45, 70), ln('chroma', { amt: 12 })]],
  ['Film & TV', 'Old tube TV', [lf('retro-tv', 70), ln('scan', { amt: 40, gap: 3 }), ln('vignette', { amt: 50, size: 45 }), ln('glow', { radius: 10, amt: 25 })]],
  ['Print & Paper', 'Halftone zine', [lf('halftone', 70), ln('fade', { amt: 18 }), ln('grain', { amt: 20 })]],
  ['Print & Paper', 'Riso two-tone', [lf('risograph', 75), ln('grain', { amt: 22, size: 2 })]],
  ['Print & Paper', 'Photocopy', [lf('xerox', 80), ln('grain', { amt: 26, size: 3 })]],
  ['Print & Paper', 'Newsprint', [lf('newsprint', 70), ln('grain', { amt: 30 }), ln('vignette', { amt: 20 })]],
  ['Print & Paper', 'Pop art poster', [lf('pop-art', 80), ln('grade', { contrast: 10, sat: 15 })]],
  ['Print & Paper', 'CMYK misprint', [lf('cmyk-print', 70), lf('channel-offset', 35, 60, 'screen'), ln('grain', { amt: 18 })]],
  ['Print & Paper', 'Ink bleed', [lf('ink-bleed', 70), ln('fade', { amt: 15 }), ln('grain', { amt: 22 })]],
  ['Print & Paper', 'Comic page', [lf('comic-ink', 75), lf('large-dots', 30, 50, 'multiply')]],
  ['Y2K', 'Y2K blue', [lf('y2k', 70), ln('glow', { radius: 16, amt: 40 }), ln('chroma', { amt: 7 })]],
  ['Y2K', 'CCD flash', [lf('ccd-flash', 70), ln('grain', { amt: 20 }), ln('vignette', { amt: 25 })]],
  ['Y2K', 'Early digicam', [lf('early-digital', 70), ln('grade', { contrast: 10, sat: 8 }), ln('chroma', { amt: 5 })]],
  ['Y2K', 'MySpace selfie', [lf('myspace', 70), ln('glow', { radius: 12, amt: 45 })]],
  ['Y2K', 'Chrome dream', [lf('chrome-y2k', 65), ln('glow', { radius: 20, amt: 35 }), ln('wash', { hue: 260, amt: 18 })]],
  ['Y2K', 'Cyber pop', [lf('cyber-y2k', 65), lf('rgb-split', 40, 80), ln('glow', { radius: 14, amt: 30 })]],
  ['Drawing', 'Pencil sketch', [lf('sketch', 80), ln('grain', { amt: 18 })]],
  ['Drawing', 'Comic ink', [lf('comic-ink', 85)]],
  ['Drawing', 'Cross-hatch', [lf('cross-hatch', 80), ln('fade', { amt: 12 })]],
  ['Drawing', 'Stencil', [lf('stencil', 80), ln('grade', { contrast: 14 })]],
  ['Drawing', 'Anime lines', [lf('anime', 75), ln('glow', { radius: 8, amt: 20 })]],
  ['Glitch', 'Digital glitch', [lf('glitch', 65), ln('chroma', { amt: 10 })]],
  ['Glitch', 'Block shift', [lf('glitch-blocks', 65), lf('rgb-split', 35, 80)]],
  ['Glitch', 'Datamosh', [lf('datamosh', 65), ln('grain', { amt: 20 })]],
  ['Glitch', 'Corrupt file', [lf('corrupt', 60), lf('jpeg-damage', 55, 80)]],
  ['Glitch', 'Pixel drift', [lf('pixel-drift', 65), ln('scan', { amt: 20, gap: 3 })]],
  ['Glitch', 'Cyber noise', [lf('cyber-noise', 60), ln('chroma', { amt: 8 })]],
  ['Light', 'Dream glow', [lf('dream-glow', 65), ln('glow', { radius: 24, amt: 35 })]],
  ['Light', 'Golden bloom', [lf('golden-bloom', 65), ln('wash', { hue: 38, amt: 22 })]],
  ['Light', 'Sun flare', [lf('sun-flare', 70), ln('glow', { radius: 16, amt: 25 })]],
  ['Light', 'Leaky camera', [lf('light-leak', 70), ln('grain', { amt: 22 })]],
  ['Light', 'Halo', [lf('halo', 60), ln('glow', { radius: 20, amt: 30 })]],
  ['Light', 'Candle night', [lf('candle-glow', 65), ln('vignette', { amt: 40 })]],
  ['Light', 'Star glow', [lf('star-glow', 65), ln('glow', { radius: 14, amt: 25 })]],
  ['Retro computing', 'Gameboy', [lf('gameboy', 85)]],
  ['Retro computing', 'ASCII terminal', [lf('ascii', 80), ln('glow', { radius: 8, amt: 25 })]],
  ['Retro computing', 'Green rain', [lf('matrix', 75), ln('scan', { amt: 25, gap: 3 })]],
  ['Retro computing', 'Arcade screen', [lf('arcade', 70), ln('scan', { amt: 35, gap: 3 }), ln('chroma', { amt: 7 })]],
  ['Retro computing', 'LCD pixels', [lf('lcd', 70), ln('scan', { amt: 22, gap: 2 })]],
  ['Retro computing', 'Old monitor', [lf('crt', 70), ln('vignette', { amt: 45, size: 45 }), ln('glow', { radius: 10, amt: 25 })]]
].forEach(r => addLibrary(r[0], r[1], r[2]));

/* ---------- UI ---------- */
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const btn = (txt, cls, fn) => { const b = el('button', 'btn ' + (cls || 'ghost'), txt); b.type = 'button'; b.addEventListener('click', fn); return b; };
let box = null;
const say = m => U.toast(m);
function refresh() { if (!box) return; box.innerHTML = ''; build(box); }
function allTypes() {
  const out = Array.from(TYPES.values());
  (PX.effects || []).forEach(e => { if (e.id !== 'none') { const d = defFor('fx:' + e.id); if (d) out.push(d); } });
  return out;
}
function catNames() {
  const s = new Set(); allTypes().forEach(d => s.add(d.cat));
  return Array.from(s).sort((a, b) => a === 'Adjust' ? -1 : b === 'Adjust' ? 1 : a === 'Other' ? 1 : b === 'Other' ? -1 : a.localeCompare(b));
}

function build(root) {
  const head = el('div', 'stk-head');
  head.appendChild(el('b', 'stk-count', stack.length ? stack.length + ' of ' + MAXN + ' effects' : 'Stack is empty'));
  const hb = el('div', 'stk-hb');
  hb.appendChild(btn('＋ Add effect', 'small gold', () => { ui.pick = !ui.pick; refresh(); }));
  if (stack.length) hb.appendChild(btn('Clear', 'small ghost', () => { stack = []; ui.open.clear(); U.render(); refresh(); }));
  head.appendChild(hb); root.appendChild(head);
  root.appendChild(U.hint('Effects run top to bottom, on top of the filter, effect and tools above. Tap an effect to open its sliders.'));
  if (ui.pick) root.appendChild(buildPicker());
  const list = el('div', 'stk-list');
  stack.forEach((it, i) => list.appendChild(buildItem(it, i)));
  root.appendChild(list);
  root.appendChild(buildPresets());
}

function buildPicker() {
  const wrap = el('div', 'stk-pick');
  const q = el('input', 'txtIn stk-q'); q.type = 'search'; q.placeholder = 'Search ' + allTypes().length + ' effects'; q.value = ui.q; q.autocomplete = 'off';
  wrap.appendChild(q);
  const cats = ['All'].concat(catNames());
  const res = el('div', 'stk-res');
  wrap.appendChild(U.chipRow(cats.map(c => [c, c]), ui.pcat, v => { ui.pcat = v; fill(); }));
  wrap.appendChild(res);
  function fill() {
    res.innerHTML = '';
    const s = ui.q.trim().toLowerCase(); let n = 0;
    allTypes().forEach(d => {
      if (ui.pcat !== 'All' && d.cat !== ui.pcat) return;
      if (s && d.name.toLowerCase().indexOf(s) < 0) return;
      n++;
      const b = el('button', 'stk-opt', d.name); b.type = 'button';
      b.addEventListener('click', () => {
        if (stack.length >= MAXN) { say('The stack is full (' + MAXN + '). Remove one first.'); return; }
        const it = mkItem(d.id); stack.push(it); ui.open.clear(); ui.open.add(it.uid); ui.pick = false; U.render(); refresh();
      });
      res.appendChild(b);
    });
    if (!n) res.appendChild(el('p', 'hint', 'No effect matches that.'));
  }
  q.addEventListener('input', () => { ui.q = q.value; fill(); });
  fill();
  return wrap;
}

function buildItem(it, i) {
  const d = defFor(it.id) || { name: it.id, params: [] };
  const card = el('div', 'stk-item' + (it.on ? '' : ' off') + (ui.open.has(it.uid) ? ' open' : ''));
  const row = el('div', 'stk-row');
  const eye = el('button', 'stk-ic' + (it.on ? ' on' : ''), it.on ? '●' : '○'); eye.type = 'button'; eye.setAttribute('aria-label', it.on ? 'Turn off' : 'Turn on');
  eye.addEventListener('click', () => { it.on = !it.on; U.render(); refresh(); });
  const nm = el('button', 'stk-name'); nm.type = 'button';
  nm.appendChild(el('span', 'stk-num', String(i + 1).padStart(2, '0'))); nm.appendChild(el('span', '', d.name));
  nm.addEventListener('click', () => { if (ui.open.has(it.uid)) ui.open.delete(it.uid); else ui.open.add(it.uid); refresh(); });
  const up = el('button', 'stk-ic', '↑'); up.type = 'button'; up.disabled = i === 0; up.setAttribute('aria-label', 'Move up');
  up.addEventListener('click', () => { [stack[i - 1], stack[i]] = [stack[i], stack[i - 1]]; U.render(); refresh(); });
  const dn = el('button', 'stk-ic', '↓'); dn.type = 'button'; dn.disabled = i === stack.length - 1; dn.setAttribute('aria-label', 'Move down');
  dn.addEventListener('click', () => { [stack[i + 1], stack[i]] = [stack[i], stack[i + 1]]; U.render(); refresh(); });
  const rm = el('button', 'stk-ic', '✕'); rm.type = 'button'; rm.setAttribute('aria-label', 'Remove');
  rm.addEventListener('click', () => { stack.splice(i, 1); ui.open.delete(it.uid); U.render(); refresh(); });
  [eye, nm, up, dn, rm].forEach(x => row.appendChild(x)); card.appendChild(row);
  if (ui.open.has(it.uid)) {
    const body = el('div', 'stk-body');
    d.params.forEach(q => body.appendChild(U.sl(q.label, q.min, q.max, () => it.p[q.k], v => { it.p[q.k] = v; }, q.fmt)));
    body.appendChild(U.sl('Opacity', 0, 100, () => it.op, v => { it.op = v; }, v => v + '%'));
    body.appendChild(U.chipRow(BLENDS, it.bl, v => { it.bl = v; U.render(); }));
    card.appendChild(body);
  }
  return card;
}

function download(name, text) {
  try {
    const blob = new Blob([text], { type: 'application/json' }), url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
  } catch (_) { say('Could not start the download. Use Copy instead.'); }
}
function copyText(t) {
  const fb = () => { try { const ta = el('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); say(ok ? 'Copied.' : 'Copy failed.'); } catch (_) { say('Copy failed.'); } };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(() => say('Copied.'), fb); else fb();
}
function applyPreset(items) {
  const sk = loadItems(items, ui.mode === 'add'); ui.open.clear(); refresh();
  U.toast(sk ? 'Applied. ' + sk + ' effect' + (sk > 1 ? 's' : '') + ' not available here were skipped.' : 'Preset applied.');
}

function buildPresets() {
  const wrap = el('div', 'stk-pre');
  wrap.appendChild(el('h4', '', 'Presets'));
  wrap.appendChild(U.chipRow([['lib', 'Library'], ['mine', 'My presets']], ui.ptab, v => { ui.ptab = v; refresh(); }));
  wrap.appendChild(U.chipRow([['replace', 'Replace stack'], ['add', 'Add on top']], ui.mode, v => { ui.mode = v; }));
  if (ui.ptab === 'lib') {
    wrap.appendChild(U.chipRow(LIBCATS.map(c => [c, c]), ui.lcat, v => { ui.lcat = v; refresh(); }));
    const g = el('div', 'stk-grid');
    LIB.filter(x => x.cat === ui.lcat).forEach(x => {
      const b = el('button', 'stk-card'); b.type = 'button';
      b.appendChild(el('b', '', x.name)); b.appendChild(el('small', '', x.items.length + ' effect' + (x.items.length > 1 ? 's' : '')));
      b.addEventListener('click', () => { if (!PX.hasPhoto()) { U.toast('Choose a photo first.'); return; } applyPreset(x.items); });
      g.appendChild(b);
    });
    if (!g.children.length) g.appendChild(el('p', 'hint', 'No presets in this category yet.'));
    wrap.appendChild(g);
  } else {
    const row = el('div', 'stk-save');
    const nm = el('input', 'txtIn'); nm.type = 'text'; nm.maxLength = 40; nm.placeholder = 'Name this stack'; nm.autocomplete = 'off';
    row.appendChild(nm);
    row.appendChild(btn('Save', 'small gold', () => {
      const name = nm.value.replace(/[<>]/g, '').trim();
      if (!stack.length) { say('Add at least one effect first.'); return; }
      if (!name) { say('Give the preset a name.'); return; }
      const mine = readMine(), rec = { name, stack: serialize() }, i = mine.findIndex(m => m.name === name);
      if (i >= 0) mine[i] = rec; else mine.push(rec);
      const ok = writeMine(mine.slice(-100));
      say(ok ? 'Saved "' + name + '".' : 'Saved for this visit only. The browser blocked storage, so use Export to keep it.'); refresh();
    }));
    wrap.appendChild(row);
    const mine = readMine(), g = el('div', 'stk-mine');
    mine.forEach((m, i) => {
      const r = el('div', 'stk-mrow');
      const a = el('button', 'stk-mname', m.name); a.type = 'button';
      a.addEventListener('click', () => { if (!PX.hasPhoto()) { U.toast('Choose a photo first.'); return; } applyPreset(m.stack); });
      const meta = el('small', '', m.stack.length + ' fx');
      const x = el('button', 'stk-ic', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Delete preset');
      x.addEventListener('click', () => { const l = readMine(); l.splice(i, 1); writeMine(l); refresh(); });
      r.appendChild(a); r.appendChild(meta); r.appendChild(x); g.appendChild(r);
    });
    if (!mine.length) g.appendChild(el('p', 'hint', 'Nothing saved yet. Build a stack, name it, press Save.'));
    wrap.appendChild(g);
    const sh = el('div', 'stk-share');
    sh.appendChild(btn('Export .json', 'small ghost', () => {
      const l = readMine(); if (!l.length) { say('Nothing to export yet.'); return; }
      download('picalex-presets.json', envelope(l));
    }));
    sh.appendChild(btn('Copy', 'small ghost', () => { const l = readMine(); if (!l.length) { say('Nothing to copy yet.'); return; } copyText(envelope(l)); }));
    const fi = el('input'); fi.type = 'file'; fi.accept = '.json,application/json'; fi.hidden = true; fi.id = 'stkImport';
    fi.addEventListener('change', () => {
      const f = fi.files && fi.files[0]; if (!f) return;
      if (f.size > 500000) { say('That file is too big for a preset file.'); fi.value = ''; return; }
      const r = new FileReader(); r.onload = () => { const o = importText(String(r.result || '')); say(o.err || 'Imported ' + o.n + ' preset' + (o.n === 1 ? '' : 's') + '.'); refresh(); }; r.readAsText(f); fi.value = '';
    });
    sh.appendChild(btn('Import file', 'small ghost', () => fi.click())); sh.appendChild(fi);
    sh.appendChild(btn('Paste', 'small ghost', () => {
      const t = window.prompt('Paste preset text here'); if (!t) return;
      const o = importText(t); say(o.err || 'Imported ' + o.n + ' preset' + (o.n === 1 ? '' : 's') + '.'); refresh();
    }));
    wrap.appendChild(sh);
    wrap.appendChild(U.hint('Presets are stored in this browser. Export a file to share them or move them to another device.'));
  }
  return wrap;
}

PX.addTool({
  id: 'stack', name: 'Effect Stack', icon: '<rect x="4" y="3" width="16" height="5" rx="1"/><rect x="4" y="10" width="16" height="5" rx="1"/><rect x="4" y="17" width="16" height="4" rx="1"/>',
  panel(p) { box = el('div', 'stk'); p.appendChild(box); build(box); },
  apply: applyStack,
  reset() { box = null; }
});

PX.stack = {
  register, addLibrary, defFor, P,
  get: serialize, set: items => { const n = loadItems(items, false); ui.open.clear(); refresh(); return n; }, free: freePool,
  types: () => allTypes().map(d => d.id),
  library: () => LIB.map(x => ({ cat: x.cat, name: x.name, items: x.items })),
  mine: readMine, importText, envelope,
  validate() { const bad = []; LIB.forEach(x => x.items.forEach(i => { if (!defFor(i.id)) bad.push(x.name + ':' + i.id); })); return bad; },
  blur: drawBlurred, scratch: sc, rng
};
})();
