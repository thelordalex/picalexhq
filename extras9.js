/* extras9.js: round F for Picalex HQ. Named look presets built from stack effects. No new engine code. */
(function () {
'use strict';
if (!window.PX || !PX.stack || !PX.stack.addLibrary) return;
const n = (id, p, op, bl) => ({ id, p: p || {}, op, bl });
[
  ['Y2K blue', [n('wash', { hue: 215, amt: 30 }), n('grade', { contrast: 10, sat: 10, bright: 6 }), n('glow', { radius: 12, amt: 30 }), n('chroma', { amt: 4 })]],
  ['Backrooms', [n('wash', { hue: 55, amt: 38 }), n('grade', { sat: -28, warm: 30, contrast: -8 }), n('fade', { amt: 25 }), n('vignette', { amt: 45 }), n('grain', { amt: 28 })]],
  ['Liminal night', [n('wash', { hue: 260, amt: 25 }), n('grade', { bright: -10, sat: -20, contrast: 10 }), n('vignette', { amt: 55 }), n('grain', { amt: 30 })]],
  ['Dreamcore', [n('glow', { radius: 20, amt: 55 }), n('wash', { hue: 320, amt: 20 }), n('fade', { amt: 30 }), n('grade', { sat: 10, bright: 8 })]],
  ['Vaporwave', [n('wash', { hue: 300, amt: 35 }), n('grade', { sat: 25, contrast: 12 }), n('chroma', { amt: 8 }), n('scan', { amt: 25, gap: 3 })]],
  ['Frutiger aero', [n('grade', { sat: 25, bright: 8, contrast: 5 }), n('wash', { hue: 195, amt: 18 }), n('glow', { radius: 14, amt: 40 })]],
  ['Old CRT', [n('scan', { amt: 45, gap: 3 }), n('chroma', { amt: 6 }), n('grade', { sat: 10, contrast: 12 }), n('vignette', { amt: 50 }), n('glow', { radius: 8, amt: 25 })]],
  ['VHS tape', [n('chroma', { amt: 10 }), n('scan', { amt: 30, gap: 4 }), n('fade', { amt: 35 }), n('grade', { sat: -8, warm: 10 }), n('grain', { amt: 35 })]],
  ['Camcorder', [n('grade', { sat: -10, contrast: 8, warm: -8 }), n('chroma', { amt: 5 }), n('grain', { amt: 40 }), n('vignette', { amt: 30 })]],
  ['Disposable flash', [n('grade', { contrast: 22, sat: 10, bright: 6, warm: 12 }), n('vignette', { amt: 55 }), n('grain', { amt: 30 }), n('glow', { radius: 8, amt: 18 })]],
  ['Sepia memory', [n('wash', { hue: 35, amt: 45 }), n('grade', { sat: -40, contrast: 8 }), n('fade', { amt: 30 }), n('vignette', { amt: 40 }), n('grain', { amt: 25 })]],
  ['Cold noir', [n('grade', { sat: -80, contrast: 30, bright: -6 }), n('wash', { hue: 210, amt: 14 }), n('vignette', { amt: 60 }), n('grain', { amt: 35 })]],
  ['Neon night', [n('grade', { contrast: 22, sat: 30, bright: -8 }), n('glow', { radius: 16, amt: 55 }), n('chroma', { amt: 6 }), n('vignette', { amt: 40 })]],
  ['Golden hour', [n('wash', { hue: 30, amt: 25 }), n('grade', { warm: 35, sat: 12, contrast: 6 }), n('glow', { radius: 18, amt: 30 }), n('vignette', { amt: 25 })]],
  ['Washed film', [n('fade', { amt: 45 }), n('grade', { sat: -15, contrast: -10, warm: 8 }), n('grain', { amt: 32 })]],
  ['Teal and orange', [n('wash', { hue: 190, amt: 20 }), n('grade', { warm: 30, contrast: 18, sat: 10 }), n('vignette', { amt: 35 })]],
  ['Faded pastel', [n('fade', { amt: 40 }), n('grade', { sat: -10, bright: 10, contrast: -15 }), n('wash', { hue: 340, amt: 12 })]],
  ['Midnight blue', [n('wash', { hue: 225, amt: 40 }), n('grade', { bright: -14, contrast: 16, sat: -6 }), n('vignette', { amt: 50 })]]
].forEach(r => PX.stack.addLibrary('Looks', r[0], r[1]));
})();
