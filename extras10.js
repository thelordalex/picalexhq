/* Round H: one desktop workspace on every device. Replaces round G. */
(() => {
  'use strict';
  const editor = document.getElementById('editor');
  const stage = document.getElementById('stage');
  const panels = document.getElementById('toolPanels');
  if (!editor || !stage || !panels) return;
  const make = (tag, id) => { const n = document.createElement(tag); n.id = id; return n; };
  const rail = make('nav', 'pxRail'); rail.setAttribute('aria-label', 'Editor sections');
  const tools = make('aside', 'pxTools'); tools.setAttribute('aria-label', 'Tools');
  const desk = make('div', 'pxDesk');
  const photo = make('div', 'pxPhoto');
  const inspector = make('aside', 'pxInspector'); inspector.setAttribute('aria-label', 'Settings');
  const browser = make('div', 'pxBrowser');
  const title = make('div', 'pxToolTitle'); title.textContent = 'TOOLS';
  tools.append(title, document.getElementById('toolGrid'));
  photo.append(stage); desk.append(photo, document.getElementById('tabs'));
  const groups = Array.from(editor.querySelectorAll(':scope > .group'));
  let selected;
  function select(group) {
    if (window.PX && PX.ui && PX.ui.closeTool) PX.ui.closeTool();
    selected = group;
    groups.forEach(g => g.classList.toggle('px-selected', g === group));
    rail.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.section === group.dataset.pxSection)));
    browser.scrollTop = 0;
  }
  groups.forEach((group, i) => {
    if (group.id === 'toolsGroup') return;
    const label = group.querySelector('h2');
    const name = label ? label.textContent : 'Adjust';
    group.dataset.pxSection = String(i);
    const b = document.createElement('button'); b.type = 'button'; b.textContent = name;
    b.dataset.section = String(i); b.addEventListener('click', () => select(group));
    rail.append(b); browser.append(group);
    if (name === 'Adjust') selected = group;
  });
  // Keep every original ID and event listener; move nodes, never clone controls.
  panels.remove(); document.getElementById('toolsGroup').remove();
  inspector.append(browser, panels); editor.append(rail, tools, desk, inspector);
  editor.classList.add('px-workspace'); select(selected || groups[0]);
  function activePanel() {
    const active = Array.from(panels.children).find(p => !p.hidden);
    inspector.classList.toggle('px-tool-open', !!active);
    if (active && active !== activePanel.last) { inspector.scrollTop = panels.scrollTop = 0; rail.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', 'false')); }
    if (!active && activePanel.last && selected) rail.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.section === selected.dataset.pxSection)));
    activePanel.last = active;
  }
  new MutationObserver(activePanel).observe(panels, {childList:true, subtree:true, attributes:true, attributeFilter:['hidden']});
  function fitStage() {
    const ratio = Number(getComputedStyle(stage).getPropertyValue('--ar')) || .8;
    const w = Math.max(1, Math.min(photo.clientWidth - 32, (photo.clientHeight - 32) * ratio));
    stage.style.width = w + 'px'; stage.style.height = w / ratio + 'px';
    const col = document.getElementById('cStage');
    const r = Number(getComputedStyle(col).getPropertyValue('--ar')) || .8;
    col.style.width = Math.min(window.innerWidth * .55 - 32, (window.innerHeight - 110) * r) + 'px';
  }
  let lastW = 0, lastH = 0, sizeRaf = 0;
  function applySize() {
    sizeRaf = 0;
    const vv = window.visualViewport;
    // Pinch-zoom changes the visual viewport on every frame; the layout must not follow it.
    if (vv && vv.scale > 1.01) return;
    const vw = document.documentElement.clientWidth;
    const vh = vv ? vv.height : window.innerHeight;
    if (vw === lastW && vh === lastH) return;
    lastW = vw; lastH = vh;
    const s = Math.min(1, vw / 800);
    editor.style.zoom = s;
    editor.style.width = vw / s + 'px';
    editor.style.height = vh / s + 'px';
    editor.classList.toggle('px-narrow', s < .8);
    fitStage();
  }
  function size() { if (!sizeRaf) sizeRaf = requestAnimationFrame(applySize); }
  new ResizeObserver(fitStage).observe(photo);
  let lastAR = '';
  // Resize and output-format changes both retain the image's true aspect ratio.
  const arObserver = new MutationObserver(() => {
    const ar = stage.style.getPropertyValue('--ar');
    if (ar !== lastAR) { lastAR = ar; fitStage(); }
  });
  arObserver.observe(stage, {attributes:true, attributeFilter:['style']});
  new MutationObserver(() => { lastW = 0; size(); }).observe(editor, {attributes:true, attributeFilter:['hidden']});
  window.addEventListener('resize', size);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', size);
  applySize();
})();
