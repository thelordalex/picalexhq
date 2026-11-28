/* extras8.js: round E for Picalex HQ. Effect Stack effects: Pencil drawing, Hatching, Scribble, Stippling,
   Pointillism, Contour lines, Painterly. Offline, no AI. Sizes scale with the image so preview and export match. */
(function () {
'use strict';
if (!window.PX || !PX.stack || !PX.stack.register) return;
const S = PX.stack, P = S.P, sc = S.scratch, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const CD = 'Drawing';
function register(id, name, params, run) { S.register({ id, name, cat: CD, params, run }); }
const px = (p, u) => Math.max(1, p * u);
function hash(x, y, s) { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2147483647)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
const PAPERS = [[250, 248, 240], [240, 230, 206], [28, 30, 34]];
function small(ctx, w, h, sw, sh, key) { const c = sc(key, sw, sh), x = c.getContext('2d', { willReadFrequently: true }); x.clearRect(0, 0, sw, sh); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(ctx.canvas, 0, 0, sw, sh); return x.getImageData(0, 0, sw, sh); }
function paperFill(ctx, w, h, rgb) { ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = 'rgb(' + rgb.join(',') + ')'; ctx.fillRect(0, 0, w, h); ctx.restore(); }
function blurred(ctx, w, h, r, key) {
  const c = sc(key, w, h), x = c.getContext('2d', { willReadFrequently: true }); x.clearRect(0, 0, w, h);
  if ('filter' in x) { x.filter = 'blur(' + r.toFixed(2) + 'px)'; x.drawImage(ctx.canvas, 0, 0); x.filter = 'none'; }
  else { const f = Math.max(1, Math.round(r)), sw = Math.max(2, Math.round(w / f)), sh = Math.max(2, Math.round(h / f)), t = sc(key + 't', sw, sh), tx = t.getContext('2d'); tx.clearRect(0, 0, sw, sh); tx.drawImage(ctx.canvas, 0, 0, sw, sh); x.imageSmoothingEnabled = true; x.drawImage(t, 0, 0, w, h); }
  return x.getImageData(0, 0, w, h);
}
function grayOf(im) { const d = im.data, n = d.length >> 2, g = new Uint8Array(n); for (let i = 0, j = 0; j < n; i += 4, j++) g[j] = (.299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]) | 0; return g; }
const PAP = v => ['White', 'Cream', 'Dark'][v] || v;

/* ---------- Pencil drawing ---------- */
register('pencil', 'Pencil drawing', [P('detail', 'Line softness', 1, 30, 8, v => v), P('dark', 'Darkness', 0, 100, 50, v => v + '%'), P('col', 'Colour', 0, 100, 0, v => v + '%'), P('grain', 'Paper grain', 0, 100, 40, v => v + '%'), P('paper', 'Paper', 0, 1, 0, PAP)],
  (ctx, w, h, p, u) => {
    const im = ctx.getImageData(0, 0, w, h), d = im.data, n = w * h, g = grayOf(im);
    const inv = sc('pin', w, h), ix = inv.getContext('2d', { willReadFrequently: true }), ii = ix.createImageData(w, h), id = ii.data;
    for (let i = 0, j = 0; j < n; i += 4, j++) { const v = 255 - g[j]; id[i] = id[i + 1] = id[i + 2] = v; id[i + 3] = 255; }
    ix.putImageData(ii, 0, 0);
    const bl = blurred(ix, w, h, px(p.detail * .4, u), 'pbl'), bd = bl.data, gm = 1 + p.dark / 35, cm = p.col / 100, pap = PAPERS[Math.round(p.paper)], gs = Math.max(1, Math.round(u * .9)), ga = p.grain * .7;
    for (let i = 0, j = 0; j < n; i += 4, j++) {
      let v = Math.min(255, g[j] * 255 / (256 - bd[i])); v = 255 * Math.pow(v / 255, gm);
      const x = j % w, y = (j / w) | 0, nz = (hash((x / gs) | 0, (y / gs) | 0, 7) - .5) * ga, gg = Math.max(g[j], 24);
      for (let k = 0; k < 3; k++) { const c = v * (1 - cm) + clamp(d[i + k] * v / gg, 0, 255) * cm; d[i + k] = clamp(c * pap[k] / 255 + nz * (1 - c / 300), 0, 255); }
    }
    ctx.putImageData(im, 0, 0);
  });

/* ---------- Hatching ---------- */
register('hatching', 'Hatching', [P('gap', 'Line spacing', 3, 20, 7, v => v), P('layers', 'Cross layers', 1, 4, 3, v => v), P('weight', 'Line weight', 20, 80, 45, v => v + '%'), P('col', 'Colour', 0, 100, 0, v => v + '%'), P('paper', 'Paper', 0, 2, 0, PAP)],
  (ctx, w, h, p, u) => {
    const src = ctx.getImageData(0, 0, w, h), sd = src.data, bl = blurred(ctx, w, h, px(1.3, u), 'hbl'), g = grayOf(bl), n = w * h, im = ctx.createImageData(w, h), d = im.data;
    const gap = px(p.gap, u), pap = PAPERS[Math.round(p.paper)], dk = Math.round(p.paper) === 2, L = Math.round(p.layers), cm = p.col / 100, wt = p.weight / 100;
    const A = [45, 135, 0, 90].map(a => [Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180)]), TH = [.78, .58, .42, .26];
    for (let i = 0, j = 0; j < n; i += 4, j++) {
      const x = j % w, y = (j / w) | 0, l = dk ? 1 - g[j] / 255 : g[j] / 255; let ink = 0;
      for (let k = 0; k < L; k++) { if (l >= TH[k]) continue; const t = (x * A[k][0] + y * A[k][1]) / gap, f = t - Math.floor(t), wd = clamp(wt * (.5 + (TH[k] - l) * 2), 0, .9); const e = Math.min(f, 1 - f) * 2; ink = Math.max(ink, clamp((wd - e) * gap * .8 / Math.max(1, u) + .5, 0, 1)); }
      for (let c = 0; c < 3; c++) { const inkc = dk ? 235 * (1 - cm) + sd[i + c] * cm : 18 * (1 - cm) + sd[i + c] * .35 * cm; d[i + c] = pap[c] * (1 - ink * .92) + inkc * ink * .92; }
      d[i + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
  });

/* ---------- Scribble ---------- */
register('scribble', 'Scribble', [P('gap', 'Line spacing', 4, 24, 9, v => v), P('ang', 'Angle', 0, 90, 20, v => v + '°'), P('weight', 'Line weight', 20, 100, 50, v => v + '%'), P('wild', 'Wildness', 0, 100, 50, v => v + '%'), P('paper', 'Paper', 0, 2, 0, PAP)],
  (ctx, w, h, p, u) => {
    const sw = Math.max(2, Math.round(w / 3)), sh = Math.max(2, Math.round(h / 3)), im = small(ctx, w, h, sw, sh, 'scr'), d = im.data, dk = Math.round(p.paper) === 2;
    const dark = (x, y) => { const sx = clamp((x / 3) | 0, 0, sw - 1), sy = clamp((y / 3) | 0, 0, sh - 1), i = (sy * sw + sx) * 4, l = (.299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]) / 255; return dk ? l : 1 - l; };
    paperFill(ctx, w, h, PAPERS[Math.round(p.paper)]);
    const gap = px(p.gap, u), a = p.ang * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), R = Math.hypot(w, h) / 2 + gap * 2, st = gap * .5, wild = p.wild / 100;
    ctx.save(); ctx.strokeStyle = dk ? 'rgba(238,238,230,.92)' : 'rgba(20,18,20,.92)'; ctx.lineWidth = Math.max(.6, gap * p.weight / 100 * .3); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.beginPath();
    for (let gy = -R, row = 0; gy <= R; gy += gap, row++) {
      let first = true, k = 0;
      for (let gx = -R; gx <= R; gx += st, k++) {
        const x0 = w / 2 + gx * ca - gy * sa, y0 = h / 2 + gx * sa + gy * ca;
        if (x0 < -gap || y0 < -gap || x0 > w + gap || y0 > h + gap) { first = true; continue; }
        const dv = dark(x0, y0), amp = gap * (.1 + dv * 1.3) * (.6 + wild * .8), sg = (k & 1) ? 1 : -1, j = (hash(k, row, 3) - .5) * gap * .5 * wild;
        const ox = -sg * 0 + j * .3, oy = sg * amp * dv * 1.2 + j;
        const x = x0 + ox * ca - oy * sa, y = y0 + ox * sa + oy * ca;
        if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y);
      }
    }
    ctx.stroke(); ctx.restore();
  });

/* ---------- Stippling ---------- */
register('stipple', 'Stippling', [P('gap', 'Dot spacing', 2, 14, 4, v => v), P('size', 'Dot size', 30, 120, 70, v => v + '%'), P('dens', 'Density', 40, 200, 100, v => v + '%'), P('mode', 'Colour', 0, 2, 0, v => ['Ink dots', 'Colour dots', 'Light on dark'][v] || v), P('paper', 'Paper', 0, 2, 0, PAP)],
  (ctx, w, h, p, u) => {
    const gap = px(p.gap, u), sw = Math.max(2, Math.round(w / gap)), sh = Math.max(2, Math.round(h / gap)), im = small(ctx, w, h, sw, sh, 'stp'), d = im.data, mode = Math.round(p.mode), dk = mode === 2 || Math.round(p.paper) === 2;
    paperFill(ctx, w, h, PAPERS[mode === 2 ? 2 : Math.round(p.paper)]);
    const dens = p.dens / 100, rad = gap * .36 * p.size / 100;
    ctx.save();
    for (let pass = 0; pass < 2; pass++) {
      ctx.beginPath(); ctx.fillStyle = mode === 1 ? '#000' : dk ? 'rgb(236,236,226)' : 'rgb(22,20,22)';
      for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) {
        const o = (j * sw + i) * 4, l = (.299 * d[o] + .587 * d[o + 1] + .114 * d[o + 2]) / 255, dv = dk ? l : 1 - l, pr = Math.pow(dv, 1.25) * dens * 1.5 - pass * .0;
        const hv = hash(i, j, 11 + pass);
        if (hv > pr) continue;
        const x = (i + hash(i, j, 21 + pass)) * gap, y = (j + hash(i, j, 31 + pass)) * gap, r = rad * (.65 + hash(i, j, 41) * .6) * (pass ? .6 : 1);
        if (mode === 1) { ctx.fillStyle = 'rgb(' + d[o] + ',' + d[o + 1] + ',' + d[o + 2] + ')'; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill(); }
        else { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 6.2832); }
      }
      if (mode !== 1) ctx.fill();
      if (pass === 0 && dens < 1.4 && mode !== 1) break;
      if (mode === 1) break;
    }
    ctx.restore();
  });

/* ---------- Pointillism ---------- */
register('pointillism', 'Pointillism', [P('size', 'Dot size', 2, 14, 5, v => v), P('cover', 'Coverage', 60, 240, 140, v => v + '%'), P('vib', 'Colour pop', 0, 100, 40, v => v + '%'), P('jit', 'Colour jitter', 0, 60, 18, v => v + '%'), P('paper', 'Canvas', 0, 1, 1, v => ['White', 'Cream'][v] || v)],
  (ctx, w, h, p, u) => {
    const r = px(p.size, u), sw = Math.max(2, Math.round(w / (r * .8))), sh = Math.max(2, Math.round(h / (r * .8))), im = small(ctx, w, h, sw, sh, 'pt'), d = im.data;
    paperFill(ctx, w, h, PAPERS[Math.round(p.paper)]);
    ctx.save(); ctx.globalAlpha = .45; ctx.imageSmoothingEnabled = true; const t = sc('ptb', sw, sh); t.getContext('2d').putImageData(im, 0, 0); ctx.drawImage(t, 0, 0, w, h); ctx.restore();
    const n = Math.round(w * h / (r * r * 1.1) * p.cover / 100), vib = 1 + p.vib / 60, jt = p.jit / 100 * 60;
    for (let k = 0; k < n; k++) {
      const x = hash(k, 1, 5) * w, y = hash(k, 2, 5) * h, sx = clamp((x * sw / w) | 0, 0, sw - 1), sy = clamp((y * sh / h) | 0, 0, sh - 1), o = (sy * sw + sx) * 4;
      const m = (d[o] + d[o + 1] + d[o + 2]) / 3, jj = (hash(k, 3, 5) - .5) * jt;
      ctx.fillStyle = 'rgb(' + clamp(m + (d[o] - m) * vib + jj, 0, 255) + ',' + clamp(m + (d[o + 1] - m) * vib + jj * .6, 0, 255) + ',' + clamp(m + (d[o + 2] - m) * vib - jj * .5, 0, 255) + ')';
      ctx.beginPath(); ctx.arc(x, y, r * (.5 + hash(k, 4, 5) * .55), 0, 6.2832); ctx.fill();
    }
  });

/* ---------- Contour lines ---------- */
register('contour', 'Contour lines', [P('levels', 'Levels', 4, 40, 14, v => v), P('smooth', 'Smoothing', 1, 20, 6, v => v), P('weight', 'Line weight', 1, 6, 2, v => v), P('mode', 'Style', 0, 2, 0, v => ['Ink on paper', 'Over photo', 'Colour map'][v] || v), P('paper', 'Paper', 0, 1, 1, v => ['White', 'Cream'][v] || v)],
  (ctx, w, h, p, u) => {
    const src = ctx.getImageData(0, 0, w, h), sd = src.data, bl = blurred(ctx, w, h, px(p.smooth, u), 'cbl'), g = grayOf(bl), n = w * h, L = Math.round(p.levels), mode = Math.round(p.mode), t = Math.max(1, Math.round(px(p.weight * .6, u)));
    const q = new Uint8Array(n); for (let j = 0; j < n; j++) q[j] = (g[j] * L / 256) | 0;
    const pap = PAPERS[Math.round(p.paper)], hue = k => { const a = k / L * 6.283 * .8; return [140 + 110 * Math.sin(a), 140 + 110 * Math.sin(a + 2.1), 140 + 110 * Math.sin(a + 4.2)]; };
    for (let i = 0, j = 0; j < n; i += 4, j++) {
      const x = j % w, y = (j / w) | 0, a = q[j], line = (x + t < w && q[j + t] !== a) || (y + t < h && q[j + t * w] !== a);
      let c;
      if (mode === 0) c = line ? [28, 24, 22] : pap; else if (mode === 1) c = line ? [255, 255, 255] : [sd[i] * .55, sd[i + 1] * .55, sd[i + 2] * .55]; else c = line ? [20, 20, 24] : hue(a);
      sd[i] = c[0]; sd[i + 1] = c[1]; sd[i + 2] = c[2];
    }
    ctx.putImageData(src, 0, 0);
  });

/* ---------- Painterly ---------- */
register('painterly', 'Painterly', [P('size', 'Brush size', 3, 30, 9, v => v), P('len', 'Stroke length', 1, 8, 3, v => v), P('detail', 'Fine detail', 0, 100, 60, v => v + '%'), P('vib', 'Colour pop', 0, 100, 25, v => v + '%'), P('tex', 'Canvas texture', 0, 100, 25, v => v + '%')],
  (ctx, w, h, p, u) => {
    const r = px(p.size, u), sw = Math.max(4, Math.round(w / (r * .6))), sh = Math.max(4, Math.round(h / (r * .6))), im = small(ctx, w, h, sw, sh, 'pa'), d = im.data;
    const gray = i => (.299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]), vib = 1 + p.vib / 70;
    ctx.save(); ctx.imageSmoothingEnabled = true; const t = sc('pab', sw, sh); t.getContext('2d').putImageData(im, 0, 0); ctx.drawImage(t, 0, 0, w, h); ctx.restore();
    ctx.lineCap = 'round';
    const layer = (rr, count, seed, len) => {
      for (let k = 0; k < count; k++) {
        const x = hash(k, 1, seed) * w, y = hash(k, 2, seed) * h, sx = clamp((x * sw / w) | 0, 1, sw - 2), sy = clamp((y * sh / h) | 0, 1, sh - 2), o = (sy * sw + sx) * 4;
        const gx = gray(o + 4) - gray(o - 4), gy = gray(o + sw * 4) - gray(o - sw * 4), mag = Math.hypot(gx, gy), ang = mag > 6 ? Math.atan2(gy, gx) + Math.PI / 2 : hash(k, 3, seed) * 3.14;
        const m = (d[o] + d[o + 1] + d[o + 2]) / 3, L = rr * len * (.7 + hash(k, 4, seed) * .6) * (mag > 40 ? .6 : 1), ca = Math.cos(ang) * L / 2, sa = Math.sin(ang) * L / 2, lum = (hash(k, 5, seed) - .5) * 14;
        ctx.strokeStyle = 'rgb(' + clamp(m + (d[o] - m) * vib + lum, 0, 255) + ',' + clamp(m + (d[o + 1] - m) * vib + lum, 0, 255) + ',' + clamp(m + (d[o + 2] - m) * vib + lum, 0, 255) + ')';
        ctx.lineWidth = rr; ctx.beginPath(); ctx.moveTo(x - ca, y - sa); ctx.lineTo(x + ca, y + sa); ctx.stroke();
      }
    };
    layer(r, Math.round(w * h / (r * r * 1.6)), 1, p.len);
    if (p.detail > 0) layer(r * .5, Math.round(w * h / (r * r * .5) * p.detail / 100), 2, p.len * .9);
    if (p.tex > 0) { const im2 = ctx.getImageData(0, 0, w, h), o = im2.data, a = p.tex * .35, gs = Math.max(1, Math.round(u * 1.2)); for (let i = 0, j = 0; i < o.length; i += 4, j++) { const x = j % w, y = (j / w) | 0, wv = (hash((x / gs) | 0, y, 9) + hash(x, (y / gs) | 0, 10) - 1) * a; o[i] = clamp(o[i] + wv, 0, 255); o[i + 1] = clamp(o[i + 1] + wv, 0, 255); o[i + 2] = clamp(o[i + 2] + wv, 0, 255); } ctx.putImageData(im2, 0, 0); }
  });

/* ---------- presets ---------- */
const n = (id, p, op, bl) => ({ id, p: p || {}, op, bl });
[
  ['Pencil sketch', [n('pencil', { detail: 8, dark: 50, col: 0, grain: 40 })]],
  ['Soft pencil', [n('pencil', { detail: 14, dark: 30, grain: 55 })]],
  ['Coloured pencil', [n('pencil', { detail: 7, dark: 40, col: 70, grain: 50, paper: 1 })]],
  ['Graphite on cream', [n('pencil', { detail: 9, dark: 70, col: 0, grain: 60, paper: 1 })]],
  ['Crosshatch', [n('hatching', { gap: 7, layers: 4, weight: 45 })]],
  ['Fine hatch', [n('hatching', { gap: 4, layers: 3, weight: 40, paper: 1 })]],
  ['Chalk on slate', [n('hatching', { gap: 6, layers: 3, weight: 45, paper: 2 })]],
  ['Coloured hatch', [n('hatching', { gap: 6, layers: 3, weight: 50, col: 80 })]],
  ['Scribble art', [n('scribble', { gap: 9, ang: 20, weight: 50 })]],
  ['Wild scribble', [n('scribble', { gap: 7, ang: 60, weight: 60, wild: 90 })]],
  ['Chalk scribble', [n('scribble', { gap: 9, ang: 10, weight: 55, paper: 2 })]],
  ['Stipple portrait', [n('stipple', { gap: 4, size: 70, dens: 100 })]],
  ['Dense stipple', [n('stipple', { gap: 3, size: 60, dens: 150 })]],
  ['Light stipple', [n('stipple', { gap: 4, size: 70, mode: 2 })]],
  ['Colour stipple', [n('stipple', { gap: 5, size: 90, mode: 1, paper: 1 })]],
  ['Pointillism', [n('pointillism', { size: 5, cover: 140 })]],
  ['Seurat dots', [n('pointillism', { size: 7, cover: 160, vib: 60, jit: 25 })]],
  ['Fine dots', [n('pointillism', { size: 3, cover: 150, vib: 30 })]],
  ['Contour map', [n('contour', { levels: 14, smooth: 6, weight: 2, mode: 0 })]],
  ['Topo lines', [n('contour', { levels: 24, smooth: 4, weight: 1, mode: 1 })]],
  ['Heat map lines', [n('contour', { levels: 12, smooth: 8, weight: 2, mode: 2 })]],
  ['Oil painting', [n('painterly', { size: 9, len: 3, detail: 60 })]],
  ['Impasto', [n('painterly', { size: 16, len: 3, detail: 40, vib: 40, tex: 45 })]],
  ['Loose brush', [n('painterly', { size: 12, len: 6, detail: 30, vib: 30 })]],
  ['Fine paint', [n('painterly', { size: 5, len: 2, detail: 80 })]]
].forEach(r => S.addLibrary(CD, r[0], r[1]));
})();
