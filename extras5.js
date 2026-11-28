/* extras5.js: round B for Picalex HQ. New adjustable effects for the Effect Stack (extras4.js):
   Duotone, Gradient map, Threshold, Cyanotype, Thermal, Emboss, Halation, Motion blur, Radial blur, Spin blur,
   Star filter, Light trails, Interlacing, Strobe, Camera shake. Offline, no AI. Sizes scale with the image so preview and export match. */
(function () {
'use strict';
if (!window.PX || !PX.stack || !PX.stack.register) return;
const S = PX.stack, P = S.P, sc = S.scratch, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const C1 = 'Colour & tone', C2 = 'Light', C3 = 'Blur & motion', C4 = 'Video & relief';

/* ---------- helpers ---------- */
function hsl(h, s, l) {
  h = ((h % 360) + 360) % 360 / 360; s /= 100; l /= 100;
  const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h * 12) % 12; return (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255; };
  return [f(0), f(8), f(4)];
}
/* LUT (256 x rgb) from colour stops [[pos 0..1, [r,g,b]], ...] */
function lutFrom(stops) {
  const L = new Uint8ClampedArray(768);
  for (let i = 0; i < 256; i++) {
    const t = i / 255; let a = stops[0], b = stops[stops.length - 1];
    for (let k = 0; k < stops.length - 1; k++) if (t >= stops[k][0] && t <= stops[k + 1][0]) { a = stops[k]; b = stops[k + 1]; break; }
    const f = b[0] === a[0] ? 0 : (t - a[0]) / (b[0] - a[0]);
    for (let c = 0; c < 3; c++) L[i * 3 + c] = a[1][c] + (b[1][c] - a[1][c]) * f;
  }
  return L;
}
/* replace colours by lut[luma]; contrast around mid grey, shift moves the midpoint */
function mapLuma(ctx, w, h, lut, contrast, shift) {
  const im = ctx.getImageData(0, 0, w, h), d = im.data, c = 1 + (contrast || 0) / 100, s = shift || 0;
  const ix = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) ix[i] = (i - 128) * c + 128 + s;
  for (let i = 0; i < d.length; i += 4) {
    let l = .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]; l = ix[l | 0] * 3;
    d[i] = lut[l]; d[i + 1] = lut[l + 1]; d[i + 2] = lut[l + 2];
  }
  ctx.putImageData(im, 0, 0);
}
function copyOf(ctx, w, h, key) { const t = sc(key, w, h), x = t.getContext('2d'); x.clearRect(0, 0, w, h); x.drawImage(ctx.canvas, 0, 0, w, h); return t; }
/* blur the whole canvas in place; the sharp image stays underneath so the edges do not fade */
function blurInPlace(ctx, w, h, r) {
  if (r < .4) return;
  const t = copyOf(ctx, w, h, 'bip'); S.blur(ctx, t, w, h, r);
}
/* sample positions in -0.5..0.5, odd count, the first one is 0 so the first draw covers the whole canvas */
function spread(n) { n = n % 2 ? n : n + 1; const a = []; for (let i = 0; i < n; i++) a.push(i / (n - 1) - .5); return a.sort((x, y) => Math.abs(x) - Math.abs(y)); }
/* progressive average of N draws, each given by fn(ctx, k) that draws the source transformed */
function average(ctx, w, h, src, n, place) {
  const a = sc('avg', w, h), x = a.getContext('2d'); x.clearRect(0, 0, w, h);
  for (let k = 0; k < n; k++) { x.save(); x.globalAlpha = 1 / (k + 1); place(x, k); x.drawImage(src, 0, 0, w, h); x.restore(); }
  ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.clearRect(0, 0, w, h); ctx.drawImage(a, 0, 0, w, h); ctx.restore();
}
/* bright areas as a smaller canvas: colour * ((luma - th) / (255 - th)); tint 0..1 pulls them toward rgb tc */
function highlights(ctx, w, h, th, f, tc, tint) {
  const sw = Math.max(1, Math.round(w / f)), sh = Math.max(1, Math.round(h / f)), c = sc('hl', sw, sh), x = c.getContext('2d');
  x.clearRect(0, 0, sw, sh); x.imageSmoothingEnabled = true; x.drawImage(ctx.canvas, 0, 0, sw, sh);
  const im = x.getImageData(0, 0, sw, sh), d = im.data, t = th * 2.55, k = 1 / Math.max(1, 255 - t);
  for (let i = 0; i < d.length; i += 4) {
    const v = ((.299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]) - t) * k;
    if (v <= 0) { d[i] = d[i + 1] = d[i + 2] = 0; continue; }
    const q = v > 1 ? 1 : v * v;
    if (tc) { d[i] = q * (d[i] + (tc[0] - d[i]) * tint); d[i + 1] = q * (d[i + 1] + (tc[1] - d[i + 1]) * tint); d[i + 2] = q * (d[i + 2] + (tc[2] - d[i + 2]) * tint); }
    else { d[i] *= q; d[i + 1] *= q; d[i + 2] *= q; }
  }
  x.putImageData(im, 0, 0);
  return { c, sw, sh };
}
/* smear a small canvas along an angle with additive blending; oneSided streaks only go forward */
function streak(src, dst, sw, sh, ang, len, n, oneSided, power) {
  const x = dst.getContext('2d'), dx = Math.cos(ang) * len / n, dy = Math.sin(ang) * len / n, ws = [];
  let sum = 0; for (let k = oneSided ? 0 : -n; k <= n; k++) { const w = Math.pow(1 - Math.abs(k) / (n + 1), power || 2); ws.push([k, w]); sum += w; }
  x.save(); x.globalCompositeOperation = 'lighter';
  ws.forEach(q => { x.globalAlpha = clamp(2.2 * q[1] / sum, 0, 1); x.drawImage(src, dx * q[0], dy * q[0], sw, sh); });
  x.restore();
}
function lightOver(ctx, w, h, small, amt) { ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = clamp(amt / 100, 0, 1); ctx.imageSmoothingEnabled = true; ctx.drawImage(small, 0, 0, w, h); ctx.restore(); }
function focusRestore(ctx, w, h, base, cx, cy, focus) {
  if (focus < 1) return;
  const m = sc('fm', w, h), x = m.getContext('2d'), R = Math.hypot(w, h) * .5;
  x.clearRect(0, 0, w, h); x.globalCompositeOperation = 'source-over'; x.drawImage(base, 0, 0, w, h);
  const g = x.createRadialGradient(cx, cy, R * focus / 130, cx, cy, R * focus / 100 + R * .15);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.globalCompositeOperation = 'destination-in'; x.fillStyle = g; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-over';
  ctx.save(); ctx.drawImage(m, 0, 0, w, h); ctx.restore();
}

/* ---------- colour & tone ---------- */
register('duotone', 'Duotone', C1, [P('h1', 'Shadow hue', 0, 360, 235, v => v + '°'), P('h2', 'Highlight hue', 0, 360, 38, v => v + '°'), P('sat', 'Colour', 0, 100, 70, v => v + '%'), P('bal', 'Balance', -50, 50, 0), P('con', 'Contrast', -50, 50, 10)],
  (ctx, w, h, p) => {
    const a = hsl(p.h1, p.sat, 13), m = hsl((p.h1 + p.h2) / 2 + (Math.abs(p.h1 - p.h2) > 180 ? 180 : 0), p.sat * .75, 44), b = hsl(p.h2, p.sat * .85, 80);
    mapLuma(ctx, w, h, lutFrom([[0, a], [.5, m], [1, b]]), p.con, p.bal * 2.55 / 2);
  });
const PALS = [
  ['Sunset', [[0, [20, 10, 50]], [.35, [170, 40, 90]], [.7, [250, 140, 60]], [1, [255, 235, 170]]]],
  ['Ocean', [[0, [2, 12, 40]], [.5, [20, 110, 160]], [1, [200, 245, 240]]]],
  ['Fire', [[0, [10, 0, 0]], [.35, [160, 20, 10]], [.7, [255, 150, 20]], [1, [255, 250, 200]]]],
  ['Toxic', [[0, [5, 15, 5]], [.5, [60, 180, 40]], [1, [230, 255, 150]]]],
  ['Bubblegum', [[0, [60, 20, 90]], [.5, [240, 90, 170]], [1, [255, 235, 250]]]],
  ['Noir gold', [[0, [8, 8, 8]], [.6, [150, 110, 40]], [1, [255, 240, 200]]]],
  ['Infrared', [[0, [10, 0, 30]], [.4, [200, 20, 90]], [.75, [255, 200, 200]], [1, [255, 255, 255]]]],
  ['Mint', [[0, [10, 35, 40]], [.5, [80, 190, 170]], [1, [250, 250, 225]]]]
];
const PALLUT = PALS.map(q => lutFrom(q[1]));
register('gradmap', 'Gradient map', C1, [P('pal', 'Palette', 0, PALS.length - 1, 0, v => PALS[v] ? PALS[v][0] : v), P('con', 'Contrast', -50, 50, 0), P('bal', 'Balance', -50, 50, 0)],
  (ctx, w, h, p) => mapLuma(ctx, w, h, PALLUT[clamp(Math.round(p.pal), 0, PALS.length - 1)], p.con, p.bal * 2.55 / 2));
register('threshold', 'Threshold', C1, [P('lvl', 'Level', 0, 100, 50, v => v + '%'), P('soft', 'Softness', 0, 30, 3), P('inv', 'Invert', 0, 1, 0, v => v ? 'On' : 'Off')],
  (ctx, w, h, p) => {
    const im = ctx.getImageData(0, 0, w, h), d = im.data, t = p.lvl * 2.55, s = Math.max(.5, p.soft * 2.55 / 2);
    const lut = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) { let v = clamp((i - t) / (2 * s) + .5, 0, 1); v = v * v * (3 - 2 * v); lut[i] = (p.inv ? 1 - v : v) * 255; }
    for (let i = 0; i < d.length; i += 4) { const v = lut[(.299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]) | 0]; d[i] = d[i + 1] = d[i + 2] = v; }
    ctx.putImageData(im, 0, 0);
  });
register('cyanotype', 'Cyanotype', C1, [P('con', 'Contrast', -50, 50, 15), P('tone', 'Paper tone', 0, 100, 30, v => v + '%')],
  (ctx, w, h, p) => {
    const k = p.tone / 100, hi = [226 + (246 - 226) * k, 238 + (236 - 238) * k, 238 + (212 - 238) * k];
    mapLuma(ctx, w, h, lutFrom([[0, [6, 24, 56]], [.5, [24, 84, 140]], [1, hi]]), p.con, 0);
  });
const THERM = lutFrom([[0, [0, 0, 20]], [.2, [60, 0, 120]], [.4, [190, 20, 90]], [.6, [255, 100, 0]], [.8, [255, 210, 30]], [1, [255, 255, 230]]]);
register('thermal', 'Thermal', C1, [P('smooth', 'Smoothing', 0, 30, 6), P('con', 'Contrast', -50, 50, 20)],
  (ctx, w, h, p, u) => { blurInPlace(ctx, w, h, p.smooth * u); mapLuma(ctx, w, h, THERM, p.con, 0); });

/* ---------- light ---------- */
register('halation', 'Halation', C2, [P('th', 'Threshold', 30, 95, 68, v => v + '%'), P('rad', 'Spread', 2, 80, 34), P('amt', 'Amount', 0, 100, 90, v => v + '%'), P('hue', 'Tint hue', 0, 60, 8, v => v + '°'), P('tint', 'Tint strength', 0, 100, 80, v => v + '%')],
  (ctx, w, h, p, u) => {
    const f = 2, hl = highlights(ctx, w, h, p.th, f, hsl(p.hue, 100, 55), p.tint / 100), o = sc('hl2', hl.sw, hl.sh), ox = o.getContext('2d');
    ox.clearRect(0, 0, hl.sw, hl.sh); S.blur(ox, hl.c, hl.sw, hl.sh, Math.max(1, p.rad * u / f));
    lightOver(ctx, w, h, o, p.amt * 1.4);
  });
register('star', 'Star filter', C2, [P('th', 'Threshold', 40, 98, 82, v => v + '%'), P('rays', 'Rays', 2, 8, 4), P('len', 'Length', 10, 150, 60), P('ang', 'Rotation', 0, 90, 20, v => v + '°'), P('amt', 'Amount', 0, 100, 70, v => v + '%')],
  (ctx, w, h, p, u) => {
    const f = 2, hl = highlights(ctx, w, h, p.th, f, null, 0), o = sc('st', hl.sw, hl.sh), ox = o.getContext('2d'); ox.clearRect(0, 0, hl.sw, hl.sh);
    const n = Math.round(p.rays);
    for (let i = 0; i < n; i++) streak(hl.c, o, hl.sw, hl.sh, (p.ang + i * 180 / n) * Math.PI / 180, p.len * u / f, 12, false, 2.4);
    lightOver(ctx, w, h, o, p.amt);
  });
register('trails', 'Light trails', C2, [P('th', 'Threshold', 30, 95, 62, v => v + '%'), P('len', 'Length', 20, 300, 120), P('ang', 'Direction', 0, 360, 0, v => v + '°'), P('amt', 'Amount', 0, 100, 75, v => v + '%')],
  (ctx, w, h, p, u) => {
    const f = 2, hl = highlights(ctx, w, h, p.th, f, null, 0), o = sc('tr', hl.sw, hl.sh), ox = o.getContext('2d'); ox.clearRect(0, 0, hl.sw, hl.sh);
    streak(hl.c, o, hl.sw, hl.sh, p.ang * Math.PI / 180, p.len * u / f, 22, true, 1.4);
    lightOver(ctx, w, h, o, p.amt);
  });

/* ---------- blur & motion ---------- */
register('motion', 'Motion blur', C3, [P('len', 'Length', 1, 120, 24), P('ang', 'Direction', 0, 180, 0, v => v + '°')],
  (ctx, w, h, p, u) => {
    const len = p.len * u, a = p.ang * Math.PI / 180, dx = Math.cos(a) * len, dy = Math.sin(a) * len, src = copyOf(ctx, w, h, 'mb'), ts = spread(clamp(Math.round(len / 1.5), 3, 31));
    average(ctx, w, h, src, ts.length, (x, k) => { x.translate(dx * ts[k], dy * ts[k]); });
  });
register('radial', 'Radial blur', C3, [P('amt', 'Amount', 0, 100, 35, v => v + '%'), P('cx', 'Centre X', 0, 100, 50, v => v + '%'), P('cy', 'Centre Y', 0, 100, 50, v => v + '%'), P('focus', 'Sharp centre', 0, 80, 20, v => v + '%')],
  (ctx, w, h, p) => {
    const cx = w * p.cx / 100, cy = h * p.cy / 100, z = p.amt / 100 * .3, n = 23, src = copyOf(ctx, w, h, 'rb');
    average(ctx, w, h, src, n, (x, k) => { const s = 1 + z * k / (n - 1); x.translate(cx - cx * s, cy - cy * s); x.scale(s, s); });
    focusRestore(ctx, w, h, src, cx, cy, p.focus);
  });
register('spin', 'Spin blur', C3, [P('amt', 'Angle', 0, 40, 8, v => v + '°'), P('cx', 'Centre X', 0, 100, 50, v => v + '%'), P('cy', 'Centre Y', 0, 100, 50, v => v + '%'), P('focus', 'Sharp centre', 0, 80, 25, v => v + '%')],
  (ctx, w, h, p) => {
    const cx = w * p.cx / 100, cy = h * p.cy / 100, src = copyOf(ctx, w, h, 'sb'), ang = p.amt * Math.PI / 180, ts = spread(23);
    average(ctx, w, h, src, ts.length, (x, k) => { x.translate(cx, cy); x.rotate(ang * ts[k]); x.translate(-cx, -cy); });
    focusRestore(ctx, w, h, src, cx, cy, p.focus);
  });
register('shake', 'Camera shake', C3, [P('amt', 'Amount', 0, 100, 40, v => v + '%'), P('seed', 'Variation', 1, 30, 7)],
  (ctx, w, h, p, u) => {
    const r = S.rng(p.seed * 7919), n = 14, src = copyOf(ctx, w, h, 'sk'), m = p.amt * u * .5, offs = [];
    for (let k = 0; k < n; k++) offs.push(k ? [(r() - .5) * 2 * m, (r() - .5) * 2 * m, (r() - .5) * p.amt * .0006] : [0, 0, 0]);
    average(ctx, w, h, src, n, (x, k) => { const o = offs[k]; x.translate(w / 2 + o[0], h / 2 + o[1]); x.rotate(o[2]); x.translate(-w / 2, -h / 2); });
  });

/* ---------- video & relief ---------- */
register('interlace', 'Interlacing', C4, [P('gap', 'Line height', 1, 6, 2), P('shift', 'Field shift', 0, 40, 8), P('dark', 'Dim second field', 0, 80, 25, v => v + '%')],
  (ctx, w, h, p, u) => {
    const g = Math.max(1, Math.round(p.gap * u)), sh = Math.round(p.shift * u), src = copyOf(ctx, w, h, 'il');
    ctx.save();
    for (let y = g, odd = true; y < h; y += g * 2) {
      const hh = Math.min(g, h - y);
      ctx.clearRect(0, y, w, hh);
      ctx.drawImage(src, 0, y, w, hh, sh, y, w, hh); if (sh) ctx.drawImage(src, 0, y, w, hh, sh - w, y, w, hh);
      if (p.dark) { ctx.fillStyle = 'rgba(0,0,0,' + (p.dark / 100).toFixed(3) + ')'; ctx.fillRect(0, y, w, hh); }
    }
    ctx.restore();
  });
register('strobe', 'Strobe', C4, [P('n', 'Flashes', 2, 8, 4), P('gap', 'Spacing', 5, 200, 60), P('ang', 'Direction', 0, 360, 0, v => v + '°'), P('fade', 'Persistence', 20, 90, 60, v => v + '%'), P('flash', 'Flash glow', 0, 100, 30, v => v + '%')],
  (ctx, w, h, p, u) => {
    const src = copyOf(ctx, w, h, 'sv'), a = p.ang * Math.PI / 180, n = Math.round(p.n);
    ctx.save(); ctx.globalCompositeOperation = 'lighten';
    for (let k = n; k >= 1; k--) { ctx.globalAlpha = Math.pow(p.fade / 100, k) * .9; ctx.drawImage(src, -Math.cos(a) * p.gap * u * k, -Math.sin(a) * p.gap * u * k, w, h); }
    ctx.restore();
    if (p.flash) { const R = Math.hypot(w, h) / 2, g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, R * .8); g.addColorStop(0, 'rgba(255,255,255,' + (p.flash / 100 * .55).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.restore(); }
  });
register('emboss', 'Emboss', C4, [P('ang', 'Light angle', 0, 360, 135, v => v + '°'), P('depth', 'Depth', 1, 10, 3), P('mix', 'Relief only', 0, 100, 60, v => v + '%')],
  (ctx, w, h, p, u) => {
    const im = ctx.getImageData(0, 0, w, h), d = im.data, o = new Uint8ClampedArray(d), a = p.ang * Math.PI / 180, r = Math.max(1, Math.round(p.depth * u)), dx = Math.round(Math.cos(a) * r), dy = Math.round(-Math.sin(a) * r), m = p.mix / 100;
    const L = new Float32Array(w * h); for (let i = 0, j = 0; i < o.length; i += 4, j++) L[j] = .299 * o[i] + .587 * o[i + 1] + .114 * o[i + 2];
    for (let y = 0; y < h; y++) {
      const y1 = clamp(y + dy, 0, h - 1), y2 = clamp(y - dy, 0, h - 1);
      for (let x = 0; x < w; x++) {
        const e = 128 + (L[y1 * w + clamp(x + dx, 0, w - 1)] - L[y2 * w + clamp(x - dx, 0, w - 1)]) * 1.4, i = (y * w + x) * 4;
        d[i] = o[i] * (1 - m) + e * m; d[i + 1] = o[i + 1] * (1 - m) + e * m; d[i + 2] = o[i + 2] * (1 - m) + e * m;
      }
    }
    ctx.putImageData(im, 0, 0);
  });

function register(id, name, cat, params, run) { S.register({ id, name, cat, params, run }); }

/* ---------- presets ---------- */
const n = (id, p, op, bl) => ({ id, p: p || {}, op, bl });
const f = (id, amt, op, bl) => ({ id: 'fx:' + id, p: { amt: amt == null ? 70 : amt }, op, bl });
[
  ['Colour & tone', 'Ink and amber duotone', [n('duotone', { h1: 230, h2: 40, sat: 70 }), n('grain', { amt: 20 })]],
  ['Colour & tone', 'Risograph blue-pink', [n('duotone', { h1: 225, h2: 340, sat: 85, con: 20 }), n('grain', { amt: 26, size: 2 })]],
  ['Colour & tone', 'Sunset map', [n('gradmap', { pal: 0 }), n('glow', { radius: 14, amt: 25 })]],
  ['Colour & tone', 'Ocean map', [n('gradmap', { pal: 1, con: 8 })]],
  ['Colour & tone', 'Bubblegum map', [n('gradmap', { pal: 4 }), n('glow', { radius: 12, amt: 30 })]],
  ['Colour & tone', 'Blueprint', [n('cyanotype', { con: 20 }), n('grain', { amt: 18 })]],
  ['Colour & tone', 'Thermal camera', [n('thermal', { smooth: 7, con: 22 }), n('scan', { amt: 15, gap: 3 })]],
  ['Colour & tone', 'Hard ink', [n('threshold', { lvl: 52, soft: 2 })]],
  ['Light', 'Red halation', [n('halation', { th: 66, rad: 30, amt: 70 }), n('grain', { amt: 24 })]],
  ['Light', 'Night halation', [n('halation', { th: 60, rad: 40, amt: 80, hue: 14 }), n('vignette', { amt: 30 })]],
  ['Light', 'Star filter', [n('star', { th: 80, rays: 4, len: 70, amt: 75 })]],
  ['Light', 'Six point sparkle', [n('star', { th: 78, rays: 6, len: 55, ang: 0, amt: 70 }), n('glow', { radius: 10, amt: 20 })]],
  ['Light', 'Light trails', [n('trails', { th: 58, len: 150, ang: 0, amt: 80 })]],
  ['Light', 'Rain light streaks', [n('trails', { th: 62, len: 130, ang: 70, amt: 70 }), n('grade', { contrast: 8, sat: 6 })]],
  ['Film & TV', 'Halation film', [f('kodak-warm', 55), n('halation', { th: 70, rad: 26, amt: 60 }), n('grain', { amt: 30 })]],
  ['Film & TV', 'Interlaced tape', [f('vhs-classic', 55), n('interlace', { gap: 2, shift: 8, dark: 25 }), n('chroma', { amt: 8 })]],
  ['Film & TV', 'Strobe night', [n('strobe', { n: 4, gap: 70, ang: 0, fade: 60, flash: 35 }), n('grade', { contrast: 10 })]],
  ['Film & TV', 'Handheld shake', [n('shake', { amt: 45, seed: 7 }), f('night-film', 50)]],
  ['Glitch', 'Spin warp', [n('spin', { amt: 14, focus: 25 }), n('chroma', { amt: 10 })]],
  ['Glitch', 'Warp speed', [n('radial', { amt: 55, focus: 15 }), n('chroma', { amt: 8 })]],
  ['Glitch', 'Motion smear', [n('motion', { len: 40, ang: 0 }), n('chroma', { amt: 8 })]],
  ['Print & Paper', 'Embossed paper', [n('emboss', { ang: 135, depth: 2, mix: 55 }), n('fade', { amt: 15 }), n('grain', { amt: 16 })]],
  ['Print & Paper', 'Silver relief', [n('emboss', { ang: 135, depth: 3, mix: 100 }), n('grain', { amt: 18 })]]
].forEach(r => S.addLibrary(r[0], r[1], r[2]));
})();
