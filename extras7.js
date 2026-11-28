/* extras7.js: round D for Picalex HQ. Effect Stack effects: Halftone (mono + CMYK), Riso print, Receipt print,
   Xerox copy, Paper texture, Ink bleed, Spray paint. Offline, no AI. Sizes scale with the image so preview and export match. */
(function () {
'use strict';
if (!window.PX || !PX.stack || !PX.stack.register) return;
const S = PX.stack, P = S.P, sc = S.scratch, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const CP = 'Print & paper';
function register(id, name, cat, params, run) { S.register({ id, name, cat, params, run }); }
const px = (p, u) => Math.max(1, p * u);
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/* cheap deterministic per-pixel noise 0..1 */
function hash(x, y, s) { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 2147483647)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
const PAPERS = [[250, 249, 244], [243, 235, 215], [226, 224, 210]];
function small(ctx, w, h, sw, sh, key) { const c = sc(key, sw, sh), x = c.getContext('2d', { willReadFrequently: true }); x.clearRect(0, 0, sw, sh); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(ctx.canvas, 0, 0, sw, sh); return x.getImageData(0, 0, sw, sh); }
function paperFill(ctx, w, h, rgb) { ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = 'rgb(' + rgb.join(',') + ')'; ctx.fillRect(0, 0, w, h); ctx.restore(); }

/* ---------- Halftone ---------- */
const SHAPES = ['Round dots', 'Squares', 'Lines'];
register('halftone2', 'Halftone', CP, [P('cell', 'Dot spacing', 3, 24, 8), P('ang', 'Screen angle', 0, 90, 45, v => v + '°'), P('shape', 'Shape', 0, 2, 0, v => SHAPES[v] || v), P('mode', 'Ink', 0, 1, 0, v => v ? 'CMYK colour' : 'Black on paper'), P('gain', 'Dot gain', 50, 150, 100, v => v + '%'), P('paper', 'Paper', 0, 2, 0, v => ['White', 'Cream', 'Newsprint'][v] || v)],
  (ctx, w, h, p, u) => {
    const cell = px(p.cell, u), sw = Math.max(2, Math.round(w / cell * 2)), sh = Math.max(2, Math.round(h / cell * 2)), im = small(ctx, w, h, sw, sh, 'ht'), d = im.data, fx = sw / w, fy = sh / h;
    const samp = (x, y) => { const sx = clamp(Math.round(x * fx), 0, sw - 1), sy = clamp(Math.round(y * fy), 0, sh - 1), i = (sy * sw + sx) * 4; return [d[i], d[i + 1], d[i + 2]]; };
    const paper = PAPERS[Math.round(p.paper)], gain = p.gain / 100, R = Math.hypot(w, h) / 2 + cell;
    paperFill(ctx, w, h, paper);
    const plane = (ang, amountOf, color, comp) => {
      const a = ang * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), n = Math.ceil(R / cell) + 1;
      ctx.save(); ctx.globalCompositeOperation = comp; ctx.fillStyle = color; ctx.beginPath();
      for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
        const gx = i * cell, gy = j * cell, x = w / 2 + gx * ca - gy * sa, y = h / 2 + gx * sa + gy * ca;
        if (x < -cell || y < -cell || x > w + cell || y > h + cell) continue;
        const k = clamp(amountOf(samp(x, y)) * gain, 0, 1.15); if (k < .03) continue;
        if (p.shape < 1) { const r = Math.sqrt(k) * cell * .62; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 6.2832); }
        else if (p.shape < 2) { const s2 = Math.sqrt(k) * cell * .5; ctx.moveTo(x - s2 * ca + s2 * sa, y - s2 * sa - s2 * ca); ctx.lineTo(x + s2 * ca + s2 * sa, y + s2 * sa - s2 * ca); ctx.lineTo(x + s2 * ca - s2 * sa, y + s2 * sa + s2 * ca); ctx.lineTo(x - s2 * ca - s2 * sa, y - s2 * sa + s2 * ca); ctx.closePath(); }
        else { const hw = cell * .5, t = k * cell * .5; ctx.moveTo(x - hw * ca + t * sa, y - hw * sa - t * ca); ctx.lineTo(x + hw * ca + t * sa, y + hw * sa - t * ca); ctx.lineTo(x + hw * ca - t * sa, y + hw * sa + t * ca); ctx.lineTo(x - hw * ca - t * sa, y - hw * sa + t * ca); ctx.closePath(); }
      }
      ctx.fill(); ctx.restore();
    };
    if (p.mode < 1) plane(p.ang, c => 1 - (.299 * c[0] + .587 * c[1] + .114 * c[2]) / 255, 'rgb(22,20,22)', 'source-over');
    else {
      const cmyk = c => { const r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, k = 1 - Math.max(r, g, b), q = 1 - k || 1; return [(1 - r - k) / q, (1 - g - k) / q, (1 - b - k) / q, k]; };
      plane(15 + p.ang - 45, c => cmyk(c)[0], 'rgb(0,174,239)', 'multiply');
      plane(75 + p.ang - 45, c => cmyk(c)[1], 'rgb(236,0,140)', 'multiply');
      plane(0 + p.ang - 45, c => cmyk(c)[2], 'rgb(255,242,0)', 'multiply');
      plane(45 + p.ang - 45, c => cmyk(c)[3], 'rgb(20,18,20)', 'multiply');
    }
  });

/* ---------- Riso ---------- */
const RISO = [['Blue + pink', [0, 120, 191], [255, 72, 176]], ['Teal + orange', [0, 131, 138], [255, 108, 47]], ['Green + red', [0, 169, 92], [255, 76, 76]], ['Purple + yellow', [118, 91, 167], [255, 232, 0]], ['Black + red', [30, 30, 36], [255, 65, 54]], ['Navy + mint', [34, 52, 120], [120, 210, 180]]];
register('riso', 'Riso print', CP, [P('pal', 'Inks', 0, RISO.length - 1, 0, v => RISO[v] ? RISO[v][0] : v), P('grain', 'Ink grain', 0, 100, 55, v => v + '%'), P('mis', 'Misregistration', 0, 20, 5), P('den', 'Density', -50, 50, 0), P('paper', 'Paper', 0, 2, 1, v => ['White', 'Cream', 'Newsprint'][v] || v)],
  (ctx, w, h, p, u) => {
    const im = ctx.getImageData(0, 0, w, h), d = im.data, L = new Float32Array(w * h);
    for (let i = 0, j = 0; i < d.length; i += 4, j++) L[j] = (.299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]) / 255;
    const ink = RISO[Math.round(p.pal)], paper = PAPERS[Math.round(p.paper)], dn = p.den / 100, gr = p.grain / 100, mx = Math.round(p.mis * u * .6), my = Math.round(-p.mis * u * .4), gs = Math.max(1, Math.round(u * .8));
    const c1 = ink[1], c2 = ink[2];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const j = y * w + x, l1 = L[j], l2 = L[clamp(y + my, 0, h - 1) * w + clamp(x + mx, 0, w - 1)];
      const dk1 = clamp((1 - l1) * 1.25 + dn, 0, 1), dk2 = clamp(Math.pow(1 - l2, .6) * .85 + dn - dk1 * .25, 0, 1);
      const n1 = hash((x / gs) | 0, (y / gs) | 0, 3), n2 = hash((x / gs) | 0, (y / gs) | 0, 17);
      const a1 = sstep(.32 * gr, 1 - .0 * gr, dk1 - (n1 - .5) * gr * .9 + .08), a2 = sstep(.3 * gr, 1, dk2 - (n2 - .5) * gr * .9 + .05) * .85;
      const i = j * 4;
      d[i] = paper[0] * (1 - a1 * (1 - c1[0] / 255)) * (1 - a2 * (1 - c2[0] / 255));
      d[i + 1] = paper[1] * (1 - a1 * (1 - c1[1] / 255)) * (1 - a2 * (1 - c2[1] / 255));
      d[i + 2] = paper[2] * (1 - a1 * (1 - c1[2] / 255)) * (1 - a2 * (1 - c2[2] / 255)); d[i + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
  });

/* ---------- Receipt ---------- */
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
register('receipt', 'Receipt print', CP, [P('pix', 'Dot size', 1, 6, 2), P('con', 'Contrast', -50, 50, 15), P('fade', 'Faded ink', 0, 100, 30, v => v + '%'), P('band', 'Print bands', 0, 100, 35, v => v + '%'), P('paper', 'Paper', 0, 2, 0, v => ['White', 'Cream', 'Newsprint'][v] || v)],
  (ctx, w, h, p, u) => {
    const size = px(p.pix, u), sw = Math.max(2, Math.round(w / size)), sh = Math.max(2, Math.round(h / size)), im = small(ctx, w, h, sw, sh, 'rc'), d = im.data, c = 1 + p.con / 100, paper = PAPERS[Math.round(p.paper)], ink = [46, 44, 52], fd = p.fade / 100;
    for (let y = 0; y < sh; y++) {
      const band = 1 - (p.band / 100) * .35 * (.5 + .5 * Math.sin(y * .23 + hash(0, (y / 6) | 0, 5) * 6));
      for (let x = 0; x < sw; x++) {
        const i = (y * sw + x) * 4; let l = (.299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]); l = (l - 128) * c + 128;
        const on = l < ((B4[(y & 3) * 4 + (x & 3)] + .5) / 16) * 255 ? 1 : 0, k = on * (1 - fd * .6) * band;
        d[i] = paper[0] + (ink[0] - paper[0]) * k; d[i + 1] = paper[1] + (ink[1] - paper[1]) * k; d[i + 2] = paper[2] + (ink[2] - paper[2]) * k; d[i + 3] = 255;
      }
    }
    const t = sc('rc2', sw, sh), tx = t.getContext('2d'); tx.putImageData(im, 0, 0);
    ctx.save(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.imageSmoothingEnabled = false; ctx.drawImage(t, 0, 0, w, h);
    const g = ctx.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(120,100,60,.14)'); g.addColorStop(.08, 'rgba(120,100,60,0)'); g.addColorStop(.92, 'rgba(120,100,60,0)'); g.addColorStop(1, 'rgba(120,100,60,.14)');
    ctx.fillStyle = g; ctx.globalCompositeOperation = 'multiply'; ctx.fillRect(0, 0, w, h); ctx.restore();
  });

/* ---------- Xerox ---------- */
register('xerox2', 'Xerox copy', CP, [P('con', 'Contrast', 0, 100, 60, v => v + '%'), P('tone', 'Toner noise', 0, 100, 40, v => v + '%'), P('streak', 'Streaks', 0, 100, 30, v => v + '%'), P('dust', 'Dust', 0, 100, 40, v => v + '%'), P('edge', 'Edge shadow', 0, 100, 40, v => v + '%'), P('seed', 'Variation', 1, 30, 5)],
  (ctx, w, h, p, u) => {
    const im = ctx.getImageData(0, 0, w, h), d = im.data, k = 1 + p.con / 100 * 2.6, tn = p.tone / 100, gs = Math.max(1, Math.round(u)), sd = p.seed;
    const lut = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) lut[i] = 255 * sstep(0, 1, ((i / 255 - .5) * k + .5));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4, l = lut[(.299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]) | 0], n = hash((x / gs) | 0, (y / gs) | 0, sd);
      const v = clamp(l - (l > 128 ? (1 - n) * tn * 60 * (l / 255) : -(n) * tn * 0) - (n < tn * .09 ? 70 : 0), 0, 255) * .96 + 6;
      d[i] = v; d[i + 1] = v; d[i + 2] = v * .985;
    }
    ctx.putImageData(im, 0, 0);
    const r = S.rng(sd * 977);
    ctx.save(); ctx.globalCompositeOperation = 'multiply';
    const ns = Math.round(p.streak / 100 * 14 * w / 1000 + 1);
    for (let i = 0; i < (p.streak ? ns : 0); i++) { const x = r() * w, ww = Math.max(1, (.5 + r() * 2) * u), a = .08 + r() * .22 * p.streak / 100; ctx.fillStyle = 'rgba(0,0,0,' + a.toFixed(3) + ')'; ctx.fillRect(x, 0, ww, h); }
    ctx.globalCompositeOperation = 'source-over';
    const nd = Math.round(p.dust / 100 * 260 * (w * h) / 1e6);
    for (let i = 0; i < nd; i++) { ctx.fillStyle = 'rgba(15,15,15,' + (.35 + r() * .55).toFixed(2) + ')'; const rr = (.5 + r() * r() * 3) * u; ctx.beginPath(); ctx.arc(r() * w, r() * h, rr, 0, 6.2832); ctx.fill(); }
    if (p.edge > 0) { const e = p.edge / 100, f = (a, b, c2, dd) => { const g = ctx.createLinearGradient(a, b, c2, dd); g.addColorStop(0, 'rgba(0,0,0,' + (.75 * e).toFixed(3) + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; }; const m = 28 * u * (1 + e); f(0, 0, m, 0); ctx.fillRect(0, 0, m, h); f(w, 0, w - m * .6, 0); ctx.fillRect(w - m * .6, 0, m * .6, h); f(0, 0, 0, m * .8); ctx.fillRect(0, 0, w, m * .8); f(0, h, 0, h - m * 1.2); ctx.fillRect(0, h - m * 1.2, w, m * 1.2); }
    ctx.restore();
  });

/* ---------- Paper texture ---------- */
const TEX = {};
function texture(type) {
  if (TEX[type]) return TEX[type];
  const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), im = x.createImageData(N, N), d = im.data, r = S.rng(type * 4099 + 7);
  const oct = [[8, .5], [16, .3], [64, .15], [N, .12]];
  const grids = oct.map(o => { const g = new Float32Array((o[0] + 1) * (o[0] + 1)); for (let i = 0; i < g.length; i++) g[i] = r(); return g; });
  const vn = (gi, G, X, Y) => { const fx = X / N * G, fy = Y / N * G, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0, W = G + 1, a = grids[gi][(y0 % G) * W + (x0 % G)], b = grids[gi][(y0 % G) * W + ((x0 + 1) % G)], c2 = grids[gi][((y0 + 1) % G) * W + (x0 % G)], d2 = grids[gi][((y0 + 1) % G) * W + ((x0 + 1) % G)], sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty); return (a + (b - a) * sx) * (1 - sy) + (c2 + (d2 - c2) * sx) * sy; };
  const W0 = [[.5, .3, .2, .35], [.2, .3, .3, .5], [.3, .5, .15, .3], [.6, .3, .2, .25], [.7, .2, .1, .1]][type];
  for (let y = 0; y < N; y++) for (let X = 0; X < N; X++) { let v = 0; for (let k = 0; k < 4; k++) v += (vn(k, oct[k][0], X, y) - .5) * oct[k][1] * W0[k] * 2.4; const i = (y * N + X) * 4; const g = clamp(128 + v * 255, 0, 255); d[i] = d[i + 1] = d[i + 2] = g; d[i + 3] = 255; }
  x.putImageData(im, 0, 0);
  if (type === 0 || type === 1 || type === 2) { x.globalAlpha = .18; x.strokeStyle = '#fff'; for (let i = 0; i < 400; i++) { const a = r() * 6.28, l = 6 + r() * 18, px0 = r() * N, py0 = r() * N; x.beginPath(); x.moveTo(px0, py0); x.lineTo(px0 + Math.cos(a) * l, py0 + Math.sin(a) * l); x.stroke(); } x.strokeStyle = '#000'; x.globalAlpha = .1; for (let i = 0; i < 300; i++) { const a = r() * 6.28, l = 6 + r() * 18, px0 = r() * N, py0 = r() * N; x.beginPath(); x.moveTo(px0, py0); x.lineTo(px0 + Math.cos(a) * l, py0 + Math.sin(a) * l); x.stroke(); } }
  if (type === 3) { x.globalAlpha = .08; x.fillStyle = '#000'; for (let i = 0; i < 4000; i++) { x.fillRect(r() * N, r() * N, 1.5, 1.5); } }
  if (type === 4) { x.globalAlpha = .35; for (let i = 0; i < 38; i++) { x.strokeStyle = i % 2 ? '#fff' : '#000'; x.lineWidth = 1 + r() * 2; x.beginPath(); let a = r() * N, b = r() * N; x.moveTo(a, b); for (let k = 0; k < 6; k++) { a += (r() - .5) * 140; b += (r() - .5) * 140; x.lineTo(a, b); } x.stroke(); } }
  return TEX[type] = c;
}
const TN = ['Cream paper', 'Newsprint', 'Kraft', 'Watercolour', 'Crumpled'], TC = [[245, 236, 214], [226, 222, 205], [196, 160, 118], [244, 242, 236], [240, 238, 232]];
register('papertex', 'Paper texture', CP, [P('type', 'Paper', 0, 4, 0, v => TN[v] || v), P('amt', 'Strength', 0, 100, 55, v => v + '%'), P('scale', 'Texture size', 1, 10, 4), P('tint', 'Paper colour', 0, 100, 40, v => v + '%')],
  (ctx, w, h, p, u) => {
    const type = Math.round(p.type), t = texture(type), s = p.scale * u * .5, tw = 512 * s;
    ctx.save();
    if (p.tint > 0) { ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = p.tint / 100 * .9; ctx.fillStyle = 'rgb(' + TC[type].join(',') + ')'; ctx.fillRect(0, 0, w, h); }
    ctx.globalCompositeOperation = type === 4 ? 'soft-light' : 'overlay'; ctx.globalAlpha = clamp(p.amt / 100, 0, 1); ctx.imageSmoothingEnabled = true;
    for (let y = 0; y < h; y += tw) for (let x = 0; x < w; x += tw) { ctx.drawImage(t, x, y, tw + 1, tw + 1); }
    ctx.restore();
  });

/* ---------- Ink bleed ---------- */
register('inkbleed', 'Ink bleed', CP, [P('spread', 'Spread', 1, 12, 3), P('rough', 'Rough edges', 0, 100, 55, v => v + '%'), P('lvl', 'Ink level', 20, 80, 50, v => v + '%'), P('amt', 'Amount', 0, 100, 85, v => v + '%'), P('paper', 'Paper', 0, 2, 1, v => ['White', 'Cream', 'Newsprint'][v] || v)],
  (ctx, w, h, p, u) => {
    const src = ctx.getImageData(0, 0, w, h), o = new Uint8ClampedArray(src.data), t = sc('ib', w, h), tx = t.getContext('2d'); tx.clearRect(0, 0, w, h); tx.drawImage(ctx.canvas, 0, 0);
    ctx.save(); ctx.globalAlpha = 1; S.blur(ctx, t, w, h, Math.max(.6, p.spread * u)); ctx.restore();
    const bl = ctx.getImageData(0, 0, w, h), b = bl.data, d = src.data, paper = PAPERS[Math.round(p.paper)], rg = p.rough / 100, th = p.lvl / 100, am = p.amt / 100, gs = Math.max(1, Math.round(u * .7));
    for (let i = 0, j = 0; i < d.length; i += 4, j++) {
      const x = j % w, y = (j / w) | 0, dk = 1 - (.299 * b[i] + .587 * b[i + 1] + .114 * b[i + 2]) / 255, n = hash((x / gs) | 0, (y / gs) | 0, 41);
      const a = sstep(th - .08, th + .08, dk + (n - .5) * rg * .6) * am;
      for (let c = 0; c < 3; c++) { const ink = o[i + c] * .38 * .85 + 12, pap = (o[i + c] * .45 + paper[c] * .55); d[i + c] = pap + (ink - pap) * a; }
      d[i + 3] = 255;
    }
    ctx.putImageData(src, 0, 0);
  });

/* ---------- Spray paint ---------- */
const SPRAY = [['Street', [[22, 24, 30], [230, 60, 70], [250, 210, 60], [245, 245, 235]]], ['Neon', [[16, 12, 40], [255, 40, 160], [30, 220, 255], [250, 255, 120]]], ['Mono', [[18, 18, 18], [90, 90, 92], [170, 170, 172], [244, 244, 240]]], ['Warm', [[40, 18, 20], [190, 60, 40], [245, 150, 50], [255, 235, 190]]], ['Forest', [[12, 30, 24], [30, 110, 80], [150, 200, 120], [245, 240, 210]]]];
const WALL = [[168, 166, 160], [232, 230, 224], [150, 100, 86]];
register('spray', 'Spray paint', CP, [P('pal', 'Colours', 0, SPRAY.length - 1, 0, v => SPRAY[v] ? SPRAY[v][0] : v), P('lvl', 'Layers', 2, 4, 4), P('mist', 'Overspray', 0, 100, 55, v => v + '%'), P('smooth', 'Smoothing', 0, 10, 3), P('wall', 'Wall', 0, 2, 0, v => ['Concrete', 'White', 'Brick'][v] || v), P('seed', 'Variation', 1, 30, 3)],
  (ctx, w, h, p, u) => {
    const t = sc('sp', w, h), tx = t.getContext('2d'); tx.clearRect(0, 0, w, h); tx.drawImage(ctx.canvas, 0, 0);
    ctx.save(); S.blur(ctx, t, w, h, Math.max(.5, p.smooth * u)); ctx.restore();
    const im = ctx.getImageData(0, 0, w, h), d = im.data, cols = SPRAY[Math.round(p.pal)][1], n = Math.round(p.lvl), wall = WALL[Math.round(p.wall)], ms = p.mist / 100, gs = Math.max(1, Math.round(u * .75)), sd = p.seed;
    for (let i = 0, j = 0; i < d.length; i += 4, j++) {
      const x = j % w, y = (j / w) | 0, l = (.299 * d[i] + .587 * d[i + 1] + .114 * d[i + 2]) / 255, nz = hash((x / gs) | 0, (y / gs) | 0, sd), v = clamp(l + (nz - .5) * ms * .55, 0, .999), k = Math.floor(v * n);
      const c = n === 4 ? cols[k] : cols[Math.min(3, Math.round(k * 3 / (n - 1)))];
      const edge = Math.abs(v * n - Math.round(v * n)); const wallMix = k === n - 1 ? .12 : 0;
      d[i] = c[0] * (1 - wallMix) + wall[0] * wallMix; d[i + 1] = c[1] * (1 - wallMix) + wall[1] * wallMix; d[i + 2] = c[2] * (1 - wallMix) + wall[2] * wallMix; d[i + 3] = 255; if (edge < 0) d[i] = 0;
    }
    ctx.putImageData(im, 0, 0);
  });

/* ---------- presets ---------- */
const n = (id, p, op, bl) => ({ id, p: p || {}, op, bl });
[
  ['Print & Paper', 'Newspaper halftone', [n('halftone2', { cell: 7, ang: 45, mode: 0, paper: 2 }), n('papertex', { type: 1, amt: 40, tint: 30 })]],
  ['Print & Paper', 'CMYK comic print', [n('halftone2', { cell: 8, mode: 1, ang: 45 }), n('papertex', { type: 0, amt: 35, tint: 20 })]],
  ['Print & Paper', 'Line halftone', [n('halftone2', { cell: 7, shape: 2, ang: 20 }), n('grain', { amt: 15 })]],
  ['Print & Paper', 'Square halftone', [n('halftone2', { cell: 9, shape: 1, ang: 45, paper: 1 })]],
  ['Print & Paper', 'Riso blue pink', [n('riso', { pal: 0 })]],
  ['Print & Paper', 'Riso teal orange', [n('riso', { pal: 1, grain: 60 })]],
  ['Print & Paper', 'Riso zine', [n('riso', { pal: 4, mis: 7, grain: 70 }), n('papertex', { type: 1, amt: 35, tint: 25 })]],
  ['Print & Paper', 'Shop receipt', [n('receipt', { pix: 2 })]],
  ['Print & Paper', 'Faded till roll', [n('receipt', { pix: 2, fade: 65, band: 55, paper: 1 })]],
  ['Print & Paper', 'Hard photocopy', [n('xerox2', { con: 70, tone: 45, streak: 35, dust: 45 })]],
  ['Print & Paper', 'Zine xerox', [n('xerox2', { con: 55, tone: 50, edge: 60 }), n('papertex', { type: 1, amt: 30, tint: 20 })]],
  ['Print & Paper', 'Kraft paper', [n('papertex', { type: 2, amt: 60, tint: 70 }), n('grade', { contrast: 5, sat: -20 })]],
  ['Print & Paper', 'Watercolour paper', [n('papertex', { type: 3, amt: 65, tint: 30, scale: 5 }), n('fade', { amt: 10 })]],
  ['Print & Paper', 'Crumpled paper', [n('papertex', { type: 4, amt: 70, tint: 40 })]],
  ['Print & Paper', 'Old ink print', [n('inkbleed', { spread: 3, rough: 60, lvl: 50 }), n('papertex', { type: 0, amt: 40, tint: 40 })]],
  ['Print & Paper', 'Heavy ink bleed', [n('inkbleed', { spread: 6, rough: 75, lvl: 45, amt: 95 })]],
  ['Drawing', 'Street spray', [n('spray', { pal: 0, lvl: 4, mist: 55, wall: 0 })]],
  ['Drawing', 'Neon spray', [n('spray', { pal: 1, lvl: 4, mist: 60, wall: 1 }), n('glow', { radius: 10, amt: 20 })]],
  ['Drawing', 'Mono stencil spray', [n('spray', { pal: 2, lvl: 3, mist: 40, wall: 1 })]],
  ['Drawing', 'Warm wall mural', [n('spray', { pal: 3, lvl: 4, mist: 50, wall: 2 })]]
].forEach(r => S.addLibrary(r[0], r[1], r[2]));
})();
