/* extras6.js: round C for Picalex HQ. Effect Stack effects: Dither (9 palettes, 8 patterns), Pixel sort,
   and the retro computer family: ASCII art, Game Boy screen, Apple II, MacPaint 1-bit, PS1 look, Nokia LCD, Dot matrix print.
   Offline, no AI. Pixel sizes scale with the image so preview and export match. */
(function () {
'use strict';
if (!window.PX || !PX.stack || !PX.stack.register) return;
const S = PX.stack, P = S.P, sc = S.scratch, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const CR = 'Retro computing', CD = 'Dither & sort';

/* ---------- shared ---------- */
function lowres(ctx, w, h, px) {
  const sw = Math.max(2, Math.round(w / px)), sh = Math.max(2, Math.round(h / px)), c = sc('lr', sw, sh), x = c.getContext('2d', { willReadFrequently: true });
  x.clearRect(0, 0, sw, sh); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(ctx.canvas, 0, 0, sw, sh);
  return { c, x, sw, sh, im: x.getImageData(0, 0, sw, sh) };
}
function blit(ctx, w, h, L) {
  L.x.putImageData(L.im, 0, 0);
  ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.clearRect(0, 0, w, h); ctx.imageSmoothingEnabled = false; ctx.drawImage(L.c, 0, 0, w, h); ctx.restore();
}
function adjust(d, con, bri) {
  const c = 1 + con / 100, b = bri * 2.55, lut = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) lut[i] = (i - 128) * c + 128 + b;
  for (let i = 0; i < d.length; i += 4) { d[i] = lut[d[i]]; d[i + 1] = lut[d[i + 1]]; d[i + 2] = lut[d[i + 2]]; }
}
function bayer(n) { let m = [[0]]; while (m.length < n) { const s = m.length, o = []; for (let y = 0; y < s * 2; y++) { o.push([]); for (let x = 0; x < s * 2; x++) { const v = m[y % s][x % s] * 4, q = (y < s ? 0 : 2) + (x < s ? 0 : 1); o[y].push(v + [0, 2, 3, 1][q]); } } m = o; } return m; }
const normM = (m, n) => { const f = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) f[y * n + x] = (m[y][x] + .5) / (n * n) - .5; return f; };
const M2 = normM(bayer(2), 2), M4 = normM(bayer(4), 4), M8 = normM(bayer(8), 8);
const MDOT = (() => { const a = []; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) a.push([Math.hypot(x - 3.5, y - 3.5) + (x * 0.01 + y * 0.001), y * 8 + x]); a.sort((p, q) => p[0] - q[0]); const f = new Float32Array(64); a.forEach((q, i) => f[q[1]] = (i + .5) / 64 - .5); return f; })();
const MLINE = (() => { const f = new Float32Array(16); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) f[y * 4 + x] = (y + .5) / 4 - .5; return f; })();
const ORD = { 2: [M2, 2], 3: [M4, 4], 4: [M8, 8], 5: [MDOT, 8], 6: [MLINE, 4] };
const PATS = ['Floyd-Steinberg', 'Atkinson', 'Bayer 2x2', 'Bayer 4x4', 'Bayer 8x8', 'Halftone dots', 'Lines', 'Noise'];

/* palette = {name, cols:[[r,g,b]...] | levels, spread}; nearest(r,g,b) writes into out */
function nearestFor(pal, lvl) {
  if (pal.cols) {
    const cs = pal.cols, n = cs.length;
    return (r, g, b, o) => { let bi = 0, bd = 1e12; for (let i = 0; i < n; i++) { const c = cs[i], dr = r - c[0], dg = g - c[1], db = b - c[2], dd = dr * dr * .3 + dg * dg * .59 + db * db * .11; if (dd < bd) { bd = dd; bi = i; } } const c = cs[bi]; o[0] = c[0]; o[1] = c[1]; o[2] = c[2]; };
  }
  const L = lvl, k = 255 / (L - 1);
  return (r, g, b, o) => { o[0] = Math.round(clamp(r, 0, 255) / k) * k; o[1] = Math.round(clamp(g, 0, 255) / k) * k; o[2] = Math.round(clamp(b, 0, 255) / k) * k; };
}
function ditherCore(im, sw, sh, near, pat, strength, spread) {
  const d = im.data, o = [0, 0, 0], s = strength / 100;
  if (ORD[pat]) {
    const m = ORD[pat][0], n = ORD[pat][1], sp = spread * s;
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      const i = (y * sw + x) * 4, t = m[(y % n) * n + (x % n)] * sp;
      near(d[i] + t, d[i + 1] + t, d[i + 2] + t, o); d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2];
    }
  } else if (pat === 7) {
    const r = S.rng(99), sp = spread * s;
    for (let i = 0; i < d.length; i += 4) { const t = (r() - .5) * sp; near(d[i] + t, d[i + 1] + t, d[i + 2] + t, o); d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; }
  } else {
    const f = new Float32Array(sw * sh * 3); for (let i = 0, j = 0; i < d.length; i += 4, j += 3) { f[j] = d[i]; f[j + 1] = d[i + 1]; f[j + 2] = d[i + 2]; }
    const at = pat === 1, add = (x, y, k, e0, e1, e2) => { if (x < 0 || x >= sw || y >= sh) return; const j = (y * sw + x) * 3; f[j] += e0 * k; f[j + 1] += e1 * k; f[j + 2] += e2 * k; };
    for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
      const j = (y * sw + x) * 3, r = f[j], g = f[j + 1], b = f[j + 2];
      near(r, g, b, o); const i = (y * sw + x) * 4; d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2];
      const e0 = (r - o[0]) * s, e1 = (g - o[1]) * s, e2 = (b - o[2]) * s;
      if (at) { const k = 1 / 8; add(x + 1, y, k, e0, e1, e2); add(x + 2, y, k, e0, e1, e2); add(x - 1, y + 1, k, e0, e1, e2); add(x, y + 1, k, e0, e1, e2); add(x + 1, y + 1, k, e0, e1, e2); add(x, y + 2, k, e0, e1, e2); }
      else { add(x + 1, y, 7 / 16, e0, e1, e2); add(x - 1, y + 1, 3 / 16, e0, e1, e2); add(x, y + 1, 5 / 16, e0, e1, e2); add(x + 1, y + 1, 1 / 16, e0, e1, e2); }
    }
  }
}
function register(id, name, cat, params, run) { S.register({ id, name, cat, params, run }); }
const px = (p, u) => Math.max(1, p * u);

/* ---------- dither ---------- */
const PALS = [
  { name: 'Black & white', cols: [[0, 0, 0], [255, 255, 255]], spread: 255 },
  { name: 'Paper & ink', cols: [[30, 26, 22], [238, 230, 210]], spread: 255 },
  { name: 'Game Boy', cols: [[15, 56, 15], [48, 98, 48], [139, 172, 15], [155, 188, 15]], spread: 90 },
  { name: 'Amber CRT', cols: [[0, 0, 0], [90, 45, 0], [200, 110, 0], [255, 190, 40]], spread: 90 },
  { name: 'Green CRT', cols: [[0, 8, 0], [0, 80, 20], [20, 180, 60], [140, 255, 150]], spread: 90 },
  { name: 'CGA', cols: [[0, 0, 0], [85, 255, 255], [255, 85, 255], [255, 255, 255]], spread: 100 },
  { name: 'Sepia four', cols: [[28, 18, 10], [96, 66, 40], [182, 146, 104], [240, 225, 190]], spread: 90 },
  { name: '16 colour', cols: [[0, 0, 0], [29, 43, 83], [126, 37, 83], [0, 135, 81], [171, 82, 54], [95, 87, 79], [194, 195, 199], [255, 241, 232], [255, 0, 77], [255, 163, 0], [255, 236, 39], [0, 228, 54], [41, 173, 255], [131, 118, 156], [255, 119, 168], [255, 204, 170]], spread: 50 },
  { name: 'Your colours', levels: true, spread: 0 }
];
register('dither', 'Dither', CD, [P('pix', 'Pixel size', 1, 12, 3), P('pal', 'Palette', 0, PALS.length - 1, 0, v => PALS[v] ? PALS[v][0] || PALS[v].name : v), P('pat', 'Pattern', 0, PATS.length - 1, 0, v => PATS[v] || v), P('str', 'Strength', 0, 100, 100, v => v + '%'), P('lvl', 'Levels (Your colours)', 2, 8, 3), P('con', 'Contrast', -50, 50, 0), P('bri', 'Brightness', -50, 50, 0)],
  (ctx, w, h, p, u) => {
    const pal = PALS[clamp(Math.round(p.pal), 0, PALS.length - 1)], L = lowres(ctx, w, h, px(p.pix, u));
    adjust(L.im.data, p.con, p.bri);
    const lv = Math.round(p.lvl);
    ditherCore(L.im, L.sw, L.sh, nearestFor(pal, lv), Math.round(p.pat), p.str, pal.levels ? 255 / (lv - 1) : pal.spread);
    blit(ctx, w, h, L);
  });
PALS.forEach(q => { q[0] = q.name; });

/* ---------- pixel sort ---------- */
register('pixelsort', 'Pixel sort', CD, [P('dir', 'Direction', 0, 1, 1, v => v ? 'Vertical' : 'Horizontal'), P('lo', 'From brightness', 0, 100, 22, v => v + '%'), P('hi', 'To brightness', 0, 100, 85, v => v + '%'), P('by', 'Sort by', 0, 2, 0, v => ['Brightness', 'Hue', 'Red'][v] || v), P('rev', 'Reverse', 0, 1, 0, v => v ? 'On' : 'Off'), P('run', 'Max streak', 20, 1000, 300), P('cover', 'Coverage', 5, 100, 80, v => v + '%'), P('seed', 'Variation', 1, 30, 4)],
  (ctx, w, h, p, u) => {
    const im = ctx.getImageData(0, 0, w, h), d = im.data, vert = p.dir >= 1, lo = p.lo * 2.55, hi = Math.max(lo + 1, p.hi * 2.55), by = Math.round(p.by);
    const maxRun = Math.round(p.run * u), nl = vert ? w : h, len = vert ? h : w, step = vert ? w * 4 : 4, lstep = vert ? 4 : w * 4, buf = new Float64Array(len), r = S.rng(p.seed * 131);
    for (let l = 0; l < nl; l++) {
      if (r() * 100 > p.cover) continue;
      const base = l * lstep; let i = 0;
      while (i < len) {
        let q = base + i * step, L = .299 * d[q] + .587 * d[q + 1] + .114 * d[q + 2];
        if (L < lo || L > hi) { i++; continue; }
        let j = i, cnt = 0;
        while (j < len && cnt < maxRun) {
          q = base + j * step; const R = d[q], G = d[q + 1], B = d[q + 2]; L = .299 * R + .587 * G + .114 * B;
          if (L < lo || L > hi) break;
          let key;
          if (by === 0) key = L | 0; else if (by === 2) key = R; else { const mx = Math.max(R, G, B), mn = Math.min(R, G, B), dl = mx - mn; let hh = 0; if (dl) { hh = mx === R ? ((G - B) / dl + 6) % 6 : mx === G ? (B - R) / dl + 2 : (R - G) / dl + 4; } key = hh * 42.5 | 0; }
          buf[cnt++] = key * 16777216 + ((R << 16) | (G << 8) | B); j++;
        }
        if (cnt > 1) {
          const sub = buf.subarray(0, cnt); sub.sort();
          for (let k = 0; k < cnt; k++) { const v = sub[p.rev ? cnt - 1 - k : k] % 16777216; q = base + (i + k) * step; d[q] = (v / 65536) | 0; d[q + 1] = ((v / 256) | 0) & 255; d[q + 2] = v & 255; }
        }
        i = j + 1;
      }
    }
    ctx.putImageData(im, 0, 0);
  });

/* ---------- ASCII art ---------- */
const SETS = [' .:-=+*#%@', ' ░▒▓█', ' 01', ' .·:oO0@'];
register('asciiart', 'ASCII art', CR, [P('cell', 'Character size', 5, 24, 10), P('set', 'Characters', 0, 3, 0, v => ['Classic', 'Blocks', 'Binary', 'Dots'][v] || v), P('mode', 'Colour', 0, 2, 0, v => ['Green screen', 'Photo colours', 'White'][v] || v), P('con', 'Contrast', -50, 50, 20), P('base', 'Photo underneath', 0, 60, 0, v => v + '%')],
  (ctx, w, h, p, u) => {
    const cw = px(p.cell, u) * .62, ch = px(p.cell, u) * 1.25, cols = Math.max(2, Math.floor(w / cw)), rows = Math.max(2, Math.floor(h / ch)), sm = sc('as', cols, rows), sx = sm.getContext('2d', { willReadFrequently: true });
    sx.clearRect(0, 0, cols, rows); sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'high'; sx.drawImage(ctx.canvas, 0, 0, cols, rows);
    const im = sx.getImageData(0, 0, cols, rows), d = im.data; adjust(d, p.con, 0);
    const set = SETS[Math.round(p.set)], n = set.length, mode = Math.round(p.mode), cwf = w / cols, chf = h / rows;
    const orig = p.base > 0 ? sc('as2', w, h) : null; if (orig) { const ox = orig.getContext('2d'); ox.clearRect(0, 0, w, h); ox.drawImage(ctx.canvas, 0, 0, w, h); }
    ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = '#050805'; ctx.fillRect(0, 0, w, h);
    if (orig) { ctx.globalAlpha = p.base / 100; ctx.drawImage(orig, 0, 0, w, h); ctx.globalAlpha = 1; }
    ctx.font = Math.round(Math.min(chf * .95, cwf / .6)) + 'px ui-monospace,Menlo,Consolas,"Courier New",monospace'; ctx.textBaseline = 'top'; ctx.textAlign = 'center';
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const i = (y * cols + x) * 4, R = d[i], G = d[i + 1], B = d[i + 2], l = (.299 * R + .587 * G + .114 * B) / 255, k = Math.min(n - 1, Math.floor(l * n));
      if (!k) continue;
      ctx.fillStyle = mode === 1 ? 'rgb(' + R + ',' + G + ',' + B + ')' : mode === 0 ? 'rgb(' + Math.round(40 + l * 60) + ',' + Math.round(120 + l * 135) + ',' + Math.round(60 + l * 60) + ')' : 'rgb(' + Math.round(150 + l * 105) + ',' + Math.round(150 + l * 105) + ',' + Math.round(150 + l * 105) + ')';
      ctx.fillText(set[k], x * cwf + cwf / 2, y * chf);
    }
    ctx.restore();
  });

/* ---------- Game Boy ---------- */
const GB = [
  ['Original green', [[15, 56, 15], [48, 98, 48], [139, 172, 15], [155, 188, 15]]],
  ['Pocket grey', [[24, 24, 22], [86, 90, 80], [160, 166, 150], [214, 218, 200]]],
  ['Light blue-green', [[0, 50, 50], [20, 110, 110], [90, 190, 170], [190, 240, 210]]],
  ['Berry', [[40, 10, 40], [110, 40, 90], [200, 100, 130], [250, 210, 190]]]
];
register('gbscreen', 'Game Boy screen', CR, [P('pix', 'Pixel size', 2, 12, 4), P('tone', 'Screen colour', 0, GB.length - 1, 0, v => GB[v] ? GB[v][0] : v), P('dit', 'Dither', 0, 100, 70, v => v + '%'), P('con', 'Contrast', -50, 50, 15), P('grid', 'Pixel grid', 0, 100, 35, v => v + '%')],
  (ctx, w, h, p, u) => {
    const cols = GB[clamp(Math.round(p.tone), 0, GB.length - 1)][1], size = px(p.pix, u), L = lowres(ctx, w, h, size);
    adjust(L.im.data, p.con, 0); ditherCore(L.im, L.sw, L.sh, nearestFor({ cols }), 3, p.dit, 70); blit(ctx, w, h, L);
    if (p.grid > 0) { const cwf = w / L.sw, chf = h / L.sh; ctx.save(); ctx.fillStyle = 'rgba(' + cols[3].join(',') + ',' + (p.grid / 100 * .5).toFixed(3) + ')'; const t = Math.max(1, Math.round(size * .14)); for (let x = 1; x < L.sw; x++) ctx.fillRect(Math.round(x * cwf), 0, t, h); for (let y = 1; y < L.sh; y++) ctx.fillRect(0, Math.round(y * chf), w, t); ctx.restore(); }
  });

/* ---------- Apple II ---------- */
const AP = [[0, 0, 0], [255, 255, 255], [20, 245, 60], [255, 68, 253], [255, 106, 60], [20, 207, 253]];
register('apple2', 'Apple II', CR, [P('pix', 'Pixel size', 2, 8, 4), P('dit', 'Dither', 0, 100, 80, v => v + '%'), P('con', 'Contrast', -50, 50, 15), P('scan', 'Scanlines', 0, 100, 35, v => v + '%')],
  (ctx, w, h, p, u) => {
    const size = px(p.pix, u), L = lowres(ctx, w, h, size); adjust(L.im.data, p.con, 0);
    ditherCore(L.im, L.sw, L.sh, nearestFor({ cols: AP }), 3, p.dit, 110); blit(ctx, w, h, L);
    if (p.scan > 0) { const g = Math.max(2, Math.round(size)); ctx.save(); ctx.fillStyle = 'rgba(0,0,0,' + (p.scan / 100 * .5).toFixed(3) + ')'; for (let y = Math.round(g / 2); y < h; y += g) ctx.fillRect(0, y, w, Math.max(1, Math.round(g / 3))); ctx.restore(); }
  });

/* ---------- MacPaint ---------- */
const MPP = ['Atkinson', 'Floyd-Steinberg', 'Bayer 4x4', 'Halftone dots', 'Lines'], MPI = [1, 0, 3, 5, 6];
const PAPER = [[[250, 250, 246]], [[243, 236, 218]], [[222, 230, 220]]];
register('macpaint', 'MacPaint 1-bit', CR, [P('pix', 'Pixel size', 1, 8, 2), P('pat', 'Pattern', 0, MPP.length - 1, 0, v => MPP[v] || v), P('con', 'Contrast', -50, 50, 10), P('bri', 'Brightness', -50, 50, 0), P('paper', 'Paper', 0, 2, 0, v => ['White', 'Cream', 'Grey-green'][v] || v)],
  (ctx, w, h, p, u) => {
    const L = lowres(ctx, w, h, px(p.pix, u)); adjust(L.im.data, p.con, p.bri);
    ditherCore(L.im, L.sw, L.sh, nearestFor({ cols: [[18, 18, 18], PAPER[Math.round(p.paper)][0]] }), MPI[Math.round(p.pat)], 100, 255); blit(ctx, w, h, L);
  });

/* ---------- PS1 ---------- */
register('ps1', 'PS1 look', CR, [P('pix', 'Pixel size', 2, 8, 4), P('bits', 'Colour depth (bits)', 2, 6, 5), P('dit', 'Dither', 0, 100, 60, v => v + '%'), P('wob', 'Texture wobble', 0, 20, 4), P('sat', 'Saturation', -30, 60, 20), P('con', 'Contrast', -50, 50, 15)],
  (ctx, w, h, p, u) => {
    const L = lowres(ctx, w, h, px(p.pix, u)), sw = L.sw, sh = L.sh, d = L.im.data;
    adjust(d, p.con, 0);
    const s = 1 + p.sat / 100; for (let i = 0; i < d.length; i += 4) { const l = .299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]; d[i] = clamp(l + (d[i] - l) * s, 0, 255); d[i + 1] = clamp(l + (d[i + 1] - l) * s, 0, 255); d[i + 2] = clamp(l + (d[i + 2] - l) * s, 0, 255); }
    ditherCore(L.im, sw, sh, nearestFor({}, Math.pow(2, Math.round(p.bits))), 3, p.dit, 255 / (Math.pow(2, Math.round(p.bits)) - 1));
    if (p.wob > 0) { L.x.putImageData(L.im, 0, 0); const t = sc('ps', sw, sh), tx = t.getContext('2d'); tx.clearRect(0, 0, sw, sh); tx.drawImage(L.c, 0, 0); L.x.clearRect(0, 0, sw, sh); for (let y = 0; y < sh; y++) { const sh0 = Math.round(Math.sin(y * .45) * p.wob * .12 + Math.sin(y * .11) * p.wob * .1); L.x.drawImage(t, 0, y, sw, 1, sh0, y, sw, 1); } L.im = L.x.getImageData(0, 0, sw, sh); }
    blit(ctx, w, h, L);
  });

/* ---------- Nokia LCD ---------- */
register('nokia', 'Nokia LCD', CR, [P('pix', 'Pixel size', 4, 16, 8), P('con', 'Contrast', -50, 50, 15), P('dit', 'Dither', 0, 100, 60, v => v + '%'), P('grid', 'Pixel gap', 0, 100, 60, v => v + '%'), P('tint', 'Backlight', 0, 100, 30, v => v + '%')],
  (ctx, w, h, p, u) => {
    const size = px(p.pix, u), L = lowres(ctx, w, h, size), k = p.tint / 100, bg = [170 + 20 * k, 194 + 20 * k, 140 - 10 * k], fg = [34, 52, 30];
    adjust(L.im.data, p.con, 0); ditherCore(L.im, L.sw, L.sh, nearestFor({ cols: [fg, bg] }), 3, p.dit, 255);
    blit(ctx, w, h, L);
    if (p.grid > 0) { const cwf = w / L.sw, chf = h / L.sh, t = Math.max(1, Math.round(size * .16 * p.grid / 100 * 1.6)); ctx.save(); ctx.fillStyle = 'rgb(' + bg.map(Math.round).join(',') + ')'; ctx.globalAlpha = .85; for (let x = 0; x <= L.sw; x++) ctx.fillRect(Math.round(x * cwf) - (t >> 1), 0, t, h); for (let y = 0; y <= L.sh; y++) ctx.fillRect(0, Math.round(y * chf) - (t >> 1), w, t); ctx.restore(); }
  });

/* ---------- Dot matrix print ---------- */
const INK = [[[20, 20, 24], 'Black ribbon'], [[28, 44, 160], 'Blue ribbon'], [[150, 24, 50], 'Red ribbon'], [null, 'Photo colours']];
register('dotmatrix', 'Dot matrix print', CR, [P('cell', 'Dot spacing', 4, 24, 8), P('gain', 'Dot size', 20, 100, 70, v => v + '%'), P('ink', 'Ink', 0, 3, 0, v => INK[v] ? INK[v][1] : v), P('paper', 'Paper tone', 0, 100, 25, v => v + '%'), P('con', 'Contrast', -50, 50, 15)],
  (ctx, w, h, p, u) => {
    const cell = px(p.cell, u), cols = Math.max(2, Math.floor(w / cell)), rows = Math.max(2, Math.floor(h / cell)), sm = sc('dm', cols, rows), sx = sm.getContext('2d', { willReadFrequently: true });
    sx.clearRect(0, 0, cols, rows); sx.imageSmoothingEnabled = true; sx.imageSmoothingQuality = 'high'; sx.drawImage(ctx.canvas, 0, 0, cols, rows);
    const im = sx.getImageData(0, 0, cols, rows), d = im.data; adjust(d, p.con, 0);
    const cwf = w / cols, chf = h / rows, k = p.paper / 100, ink = INK[Math.round(p.ink)][0];
    ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = 'rgb(' + Math.round(250 - 14 * k) + ',' + Math.round(249 - 28 * k) + ',' + Math.round(244 - 60 * k) + ')'; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const i = (y * cols + x) * 4, l = (.299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]) / 255, dark = Math.pow(1 - l, .8), r = Math.min(cwf, chf) * .5 * (p.gain / 100) * (.25 + dark * .95);
      if (dark < .04) continue;
      ctx.fillStyle = ink ? 'rgb(' + ink[0] + ',' + ink[1] + ',' + ink[2] + ')' : 'rgb(' + Math.round(d[i] * .85) + ',' + Math.round(d[i + 1] * .85) + ',' + Math.round(d[i + 2] * .85) + ')';
      ctx.beginPath(); ctx.arc(x * cwf + cwf / 2, y * chf + chf / 2, r, 0, 6.2832); ctx.fill();
    }
    ctx.restore();
  });

/* ---------- presets ---------- */
const n = (id, p, op, bl) => ({ id, p: p || {}, op, bl });
[
  ['Retro computing', 'Classic Mac', [n('macpaint', { pix: 2, pat: 0 })]],
  ['Retro computing', 'Mac halftone', [n('macpaint', { pix: 2, pat: 3, paper: 1 })]],
  ['Retro computing', 'Game Boy dither', [n('gbscreen', { pix: 4, tone: 0 })]],
  ['Retro computing', 'Game Boy Pocket', [n('gbscreen', { pix: 4, tone: 1, grid: 25 })]],
  ['Retro computing', 'Apple II colour', [n('apple2', { pix: 4 })]],
  ['Retro computing', 'PlayStation 1', [n('ps1', { pix: 4, bits: 5, wob: 5 })]],
  ['Retro computing', 'PS1 horror', [n('ps1', { pix: 5, bits: 4, wob: 8, sat: -20, con: 25 }), n('grain', { amt: 25 }), n('vignette', { amt: 45 })]],
  ['Retro computing', 'Nokia screen', [n('nokia', { pix: 8 })]],
  ['Retro computing', 'Nokia backlit', [n('nokia', { pix: 7, tint: 80, grid: 40 }), n('glow', { radius: 10, amt: 25 })]],
  ['Retro computing', 'Terminal ASCII', [n('asciiart', { cell: 9, set: 0, mode: 0 }), n('scan', { amt: 25, gap: 3 }), n('glow', { radius: 8, amt: 30 })]],
  ['Retro computing', 'Colour ASCII', [n('asciiart', { cell: 10, set: 1, mode: 1, base: 20 })]],
  ['Retro computing', 'Binary rain', [n('asciiart', { cell: 11, set: 2, mode: 0 }), n('glow', { radius: 8, amt: 30 })]],
  ['Retro computing', 'Dot matrix printout', [n('dotmatrix', { cell: 8, ink: 0 })]],
  ['Retro computing', 'Blue ribbon print', [n('dotmatrix', { cell: 9, ink: 1, paper: 40 })]],
  ['Retro computing', 'Amber dither', [n('dither', { pix: 3, pal: 3, pat: 3 }), n('glow', { radius: 10, amt: 25 })]],
  ['Retro computing', 'Green phosphor', [n('dither', { pix: 3, pal: 4, pat: 3 }), n('scan', { amt: 30, gap: 3 })]],
  ['Retro computing', 'CGA four colours', [n('dither', { pix: 3, pal: 5, pat: 3, str: 85 })]],
  ['Retro computing', '16 colour pixels', [n('dither', { pix: 4, pal: 7, pat: 3, str: 70 })]],
  ['Retro computing', 'Atkinson 1-bit', [n('dither', { pix: 2, pal: 1, pat: 1 })]],
  ['Print & Paper', 'Halftone dither', [n('dither', { pix: 3, pal: 1, pat: 5 })]],
  ['Print & Paper', 'Line engraving', [n('dither', { pix: 2, pal: 1, pat: 6 })]],
  ['Print & Paper', 'Sepia dither', [n('dither', { pix: 2, pal: 6, pat: 2 })]],
  ['Glitch', 'Pixel sort vertical', [n('pixelsort', { dir: 1, lo: 22, hi: 85 })]],
  ['Glitch', 'Pixel sort horizontal', [n('pixelsort', { dir: 0, lo: 30, hi: 90, run: 400 })]],
  ['Glitch', 'Hue sort', [n('pixelsort', { dir: 1, by: 1, lo: 15, hi: 90, run: 200, cover: 70 })]],
  ['Glitch', 'Sorted + split', [n('pixelsort', { dir: 1, lo: 25, hi: 80 }), n('chroma', { amt: 10 })]]
].forEach(r => S.addLibrary(r[0], r[1], r[2]));
})();
