/* extras11.js - Light / Dark theme toggle (dark is the default) */
(function(){
  'use strict';
  var KEY='picalex-theme', root=document.documentElement;
  var SUN='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  var MOON='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
  var buttons=[];
  function cur(){return root.getAttribute('data-theme')==='light'?'light':'dark';}
  function meta(){
    var m=document.querySelector('meta[name="theme-color"]');
    if(!m){m=document.createElement('meta');m.name='theme-color';document.head.appendChild(m);}
    var c=getComputedStyle(root).getPropertyValue('--bg').trim();
    m.content=c||(cur()==='light'?'#f3eee5':'#0b0b0f');
  }
  function paint(){
    var light=cur()==='light';
    buttons.forEach(function(b){
      b.innerHTML=(light?MOON:SUN)+' <span>'+(light?'Dark':'Light')+'</span>';
      b.setAttribute('aria-label','Switch to '+(light?'dark':'light')+' theme');
      b.title='Switch to '+(light?'dark':'light')+' theme';
    });
    meta();
  }
  function set(t){
    root.setAttribute('data-theme',t);
    try{localStorage.setItem(KEY,t);}catch(e){}
    paint();
  }
  function make(id,cls){
    if(document.getElementById(id))return document.getElementById(id);
    var b=document.createElement('button');
    b.type='button';b.id=id;b.className='btn small ghost themeBtn'+(cls?' '+cls:'');
    b.addEventListener('click',function(){set(cur()==='light'?'dark':'light');});
    buttons.push(b);return b;
  }
  function init(){
    var hero=document.getElementById('hero');
    if(hero){var h=make('heroTheme');hero.appendChild(h);}
    var dl=document.getElementById('dl');
    if(dl&&dl.parentNode){dl.parentNode.insertBefore(make('edTheme'),dl);}
    var add=document.getElementById('cAdd');
    if(add&&add.parentNode){add.parentNode.insertBefore(make('colTheme'),add);}
    paint();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
