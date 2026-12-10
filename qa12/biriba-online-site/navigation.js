/* Permanent chrome; only the viewport swaps. The game itself keeps the full screen. */
const mainBack = (extra='') => `<button class="btn nav-back ${extra}" data-act="closeSheet"><span aria-hidden="true">‹</span> الرجوع للقائمة الرئيسية</button>`;
const sideScreen = (label, contents) => `<main class="flow-screen"><div class="flow-head">${mainBack()}<h2 tabindex="-1">${label}</h2></div>${contents}</main>`;
const SHELL_TABS = [
  ['main', 'homeScreen', 'الرئيسية', '<path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-6h6v6"/>'],
  ['onlineSetup', 'onlineSetup', 'أونلاين', '<circle cx="8" cy="8" r="3"/><path d="M2 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2M16 5a3 3 0 0 1 0 6m1 3a4 4 0 0 1 5 4v2"/>'],
  ['aiSetup', 'aiSetup', 'ضد الكمبيوتر', '<rect x="4" y="7" width="16" height="12" rx="3"/><path d="M12 4v3M2 13h2m16 0h2m-12 2h4"/><circle cx="9" cy="11" r=".5"/><circle cx="15" cy="11" r=".5"/>'],
  ['store', 'cosStore', 'المتجر', ''],
  ['settings', 'cosSettings', 'الإعدادات', ''],
];
const stageAnimation = {duration:240,easing:'cubic-bezier(.2,.75,.25,1)'};
function htmlFragment(h) {
  const t=document.createElement('template'); t.innerHTML=h; localize(t.content); return t.content;
}
function openStartScreen(which) {
  if (S.mode !== 'home' || S.busy) return;
  S.sheet=which; render();
  $('.flow-head h2')?.focus({preventScroll:true});
}
function shellHeader(){
  return `<div class="shell-brand"><span aria-hidden="true">♠</span><b>بريبا</b></div><div class="shell-controls"><div class="shell-lang">${navButton('language')}</div><button class="profile-button" data-act="cosSettings" aria-label="البروفايل">${avatarBadge("shell-avatar")}</button></div>`;
}
function shellDock(key){
  return SHELL_TABS.filter(([page])=>ROOM_API||page!=='onlineSetup').map(([page,act,label,path])=>{
    const icon=path ? `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${path}</svg>` : navIcon(page);
    return `<button class="dock-key" data-act="${act}" ${key===page?'aria-current="page"':''}>${icon}<span>${label}</span></button>`;
  }).join('');
}
function decorateInactive(node){
  node.inert=true; node.setAttribute('aria-hidden','true');
  node.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
  return node;
}
function makePage(key,h){
  const pane=document.createElement('section');
  pane.className='shell-page';
  pane.dataset.screen=key;
  if(key==='settings'){
    // Settings appears as a focus panel over a dimmed, inert hall in landscape.
    const context=decorateInactive(document.createElement('div'));
    context.className='shell-context'; context.append(htmlFragment(homeView())); decorateInactive(context);
    const panel=document.createElement('div'); panel.className='shell-panel'; panel.append(htmlFragment(h));
    pane.append(context,panel);
  }else pane.append(htmlFragment(h));
  return pane;
}
function mountView(h){
  const app=$('#app');
  if(S.mode!=='home'){app.replaceChildren(htmlFragment(h));return;}
  const key=S.sheet||'main';
  let shell=app.firstElementChild;
  if(!shell?.classList.contains('app-shell')){
    app.innerHTML='<div class="app-shell"><header class="shell-top"></header><div class="shell-stage"></div><nav class="shell-dock"></nav></div>';
    shell=app.firstElementChild;
    if(!ROOM_API)shell.classList.add('offline-shell');
  }
  const head=shell.querySelector('.shell-top'), dock=shell.querySelector('.shell-dock'), stage=shell.querySelector('.shell-stage');
  const chromeKey=language+'|'+cosAvatar+'|'+avatarRevision+'|'+key;
  if(shell.dataset.chrome!==chromeKey){
    head.replaceChildren(htmlFragment(shellHeader()));
    dock.setAttribute('aria-label',tr('أقسام بريبا'));
    dock.replaceChildren(htmlFragment(shellDock(key)));
    shell.dataset.chrome=chromeKey;
  }
  const active=stage.querySelector('.shell-page:not(.leaving)');
  const next=makePage(key,h);
  if(active?.dataset.screen===key){
    // Fetch/poll rerenders must not reset the scroll position or restart a transition.
    active.replaceChildren(...next.childNodes);return;
  }
  stage.querySelectorAll('.leaving').forEach(el=>el.remove());
  stage.append(next);
  if(!active)return;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches || !next.animate){active.remove();return;}
  decorateInactive(active);active.classList.add('leaving');
  const index=k=>Math.max(0,SHELL_TABS.findIndex(x=>x[0]===k));
  const offset=(document.documentElement.dir==='rtl'?-1:1)*(index(key)<index(active.dataset.screen)||key==='main'?-1:1);
  if(key==='settings'){
    next.querySelector('.shell-panel')?.animate([{opacity:0,transform:'translateY(10px) scale(.97)'},{opacity:1,transform:'translateY(0) scale(1)'}],stageAnimation);
    next.querySelector('.shell-context')?.animate([{opacity:0},{opacity:.38}],stageAnimation);
  }else next.animate([{opacity:.15,transform:`translate3d(${offset*28}px,0,0)`},{opacity:1,transform:'translate3d(0,0,0)'}],stageAnimation);
  active.animate([{opacity:1},{opacity:0,transform:`translate3d(${-offset*13}px,0,0)`}],{duration:190,easing:'ease-out'}).finished.then(()=>active.remove(),()=>active.remove());
}
