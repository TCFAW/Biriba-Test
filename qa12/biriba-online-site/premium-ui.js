/* Original home artwork and entrance choreography. The game uses its normal card renderer. */
const premiumPaths = {
  spade: 'M12 21h5-2.1c-1.7 0-2.5-1.8-2.8-4.1C10.2 19.3 4 19.3 3 14.6 1.8 9.3 8 6 12 2c4 4 10.2 7.3 9 12.6-1 4.7-7.2 4.7-9.1 2.3-.3 2.3-1.1 4.1-2.8 4.1H7z',
  heart: 'M12 21c-1.4-1-9.5-6.9-9.5-12.2C2.5 3 9.3 2.1 12 6.2 14.7 2.1 21.5 3 21.5 8.8 21.5 14.1 13.4 20 12 21z',
  diamond: 'm12 2 8 10-8 10-8-10z',
  club: 'M12 2a4.8 4.8 0 0 1 4.1 7.3 4.8 4.8 0 1 1-3 7.1c.2 2.6 1.3 4.3 3.8 4.6H7.1c2.6-.3 3.6-2 3.8-4.6a4.8 4.8 0 1 1-3-7.1A4.8 4.8 0 0 1 12 2z'
};
const premiumSuit = s => `<svg class="prem-suit" viewBox="0 0 24 24" aria-hidden="true"><path d="${premiumPaths[s]}" fill="currentColor"/></svg>`;
const premiumBadgePaths = {
  online: '<circle cx="8" cy="7" r="3"/><path d="M2 21v-3a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v3M16 4a3 3 0 0 1 0 6m2 4a5 5 0 0 1 4 5v2"/>',
  cpu: '<rect x="4" y="7" width="16" height="13" rx="4"/><path d="M12 4v3m-2 9h4M2 12v4m20-4v4"/><circle cx="8.5" cy="12.5" r=".55"/><circle cx="15.5" cy="12.5" r=".55"/>',
  local: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M10 18h4M3 7v10M21 7v10"/>',
  help: '<path d="M3 4.5h5a4 4 0 0 1 4 4V21a4 4 0 0 0-4-4H3zM21 4.5h-5a4 4 0 0 0-4 4V21a4 4 0 0 1 4-4h5z"/>',
  resume: '<path d="M12 3a9 9 0 1 1-8.4 12.3M3 5v6h6M3.4 10.5A9 9 0 0 1 12 3m0 4.5V12l3.4 2"/>',
  replay: '<rect x="9" y="6" width="9" height="13" rx="2"/><path d="M6 16H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5m11 3v4m-2-2h4"/>'
};
const premiumBadge = which => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${premiumBadgePaths[which]}</svg>`;
const premiumBtn = (act, icon, title, kind='') => `<button class="prem-action ${kind}" data-act="${act}"><span class="prem-action-glyph">${premiumBadge(icon)}</span><span>${title}</span></button>`;
const premiumCardPips = [
  ['10','heart',-2], ['J','diamond',-1], ['Q','club',1], ['K','heart',2], ['A','spade',0]
];
function premiumCard([rank,suit,position],i) {
  const red=suit==='heart'||suit==='diamond';
  return `<div class="prem-card" data-prem-card="${i}" style="--seat:${position};--seat-abs:${Math.abs(position)}"><div class="prem-card-turn"><div class="prem-card-face ${red?'prem-card-red':''}"><span class="prem-card-index"><b>${rank}</b>${premiumSuit(suit)}</span><span class="prem-card-crest">${premiumSuit(suit)}</span><span class="prem-card-index prem-card-index-end"><b>${rank}</b>${premiumSuit(suit)}</span></div><div class="prem-card-back"><span>${premiumSuit('spade')}</span></div></div></div>`;
}
function premiumHomeView() {
  return `<main class="wrap main-menu prem-home">
    <header class="hero prem-hero">
      <div class="prem-showcase">
        <div class="prem-table-art" aria-hidden="true"><span></span><i></i></div>
        <div class="prem-deck-silhouette" aria-hidden="true"></div>
        <div class="prem-deck" aria-hidden="true">${premiumCardPips.map(premiumCard).join('')}</div>
        <button class="prem-replay" data-act="replayHomeCards" title="حرّك الكروت تاني" aria-label="حرّك الكروت تاني">${premiumBadge('replay')}</button>
      </div>
      <div class="prem-lockup"><h1>بريبا</h1><small class="prem-release" aria-label="الإصدار">${RELEASE}</small></div>
    </header>
    <section class="prem-menu" aria-label="ابدأ">
      ${ROOM_API ? premiumBtn('onlineSetup','online','العب أونلاين','prem-primary') : premiumBtn('aiSetup','cpu','العب ضد الكمبيوتر','prem-primary')}
      <div class="prem-modes">
        ${ROOM_API ? premiumBtn('aiSetup','cpu','العب ضد الكمبيوتر') : ''}
        ${premiumBtn('local','local','العب على موبايل واحد')}
      </div>
      <div class="prem-utility">
        ${localSave() ? premiumBtn('resumeLocal','resume','كمّل الماتش المحفوظ','prem-resume') : ''}
        ${premiumBtn('help','help','طريقة اللعب','prem-rules')}
      </div>
    </section>
  </main>`;
}

let premiumDealAnimations = [];
let premiumReplayAt = -1000;
function premiumPlayCards(page, replay=false) {
  if (!page || document.hidden) return;
  const cards = [...page.querySelectorAll('[data-prem-card]')];
  if (!cards.length) return;
  const mutedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (mutedMotion || !cards[0].animate) {
    if (replay && typeof cueHomeCards === 'function') cueHomeCards([0]);
    return;
  }
  premiumDealAnimations.forEach(a => a.cancel());
  premiumDealAnimations=[];
  const bootDelay=replay?0:64, stagger=82;
  const delayFor=i=>bootDelay+i*stagger;
  cards.forEach((card,i)=>{
    const turn=card.firstElementChild;
    const opts={duration:630,delay:delayFor(i),easing:'linear',fill:'backwards'};
    premiumDealAnimations.push(card.animate([
      {opacity:.48,transform:'translate3d(calc(var(--deck-shift) * 2.7),calc(var(--card-w) * .46),0) rotate(20deg) scale(.82)',easing:'cubic-bezier(.15,.74,.32,1)'},
      {offset:.61,opacity:1,transform:'translate3d(calc(var(--card-x) * .94),calc(var(--card-y) - 12px),0) rotate(calc(var(--card-r) * 1.03)) scale(1.035)',easing:'cubic-bezier(.25,.7,.25,1)'},
      {offset:.84,opacity:1,transform:'translate3d(var(--card-x),calc(var(--card-y) + 3px),0) rotate(var(--card-r)) scale(.995)',easing:'ease-out'},
      {opacity:1,transform:'translate3d(var(--card-x),var(--card-y),0) rotate(var(--card-r)) scale(1)'}
    ],opts));
    premiumDealAnimations.push(turn.animate([
      {transform:'rotateY(-174deg)',easing:'ease-in'},
      {offset:.22,transform:'rotateY(-154deg)',easing:'cubic-bezier(.2,.8,.25,1)'},
      {offset:.64,transform:'rotateY(10deg)',easing:'ease-out'},
      {transform:'rotateY(0deg)'}
    ],opts));
  });
  if (typeof cueHomeCards === 'function') cueHomeCards(cards.map((_,i)=>delayFor(i)+58));
}
function premiumHomeMounted(page){ premiumPlayCards(page); }
function premiumReplayHome() {
  const now = performance.now();
  if (now-premiumReplayAt < 730) return;
  premiumReplayAt=now;
  premiumPlayCards(document.querySelector('.shell-page[data-screen=main]:not(.leaving)'),true);
}
function premiumRefreshHome(active,next) {
  const prevMenu=active.querySelector('.prem-menu'), nextMenu=next.querySelector('.prem-menu');
  if (!prevMenu || !nextMenu) return false;
  // Keep the artwork's live DOM/animations intact while polling or updating local save.
  if (prevMenu.innerHTML!==nextMenu.innerHTML) prevMenu.replaceWith(nextMenu);
  const prevRelease=active.querySelector('.prem-release'), nextRelease=next.querySelector('.prem-release');
  if (prevRelease?.outerHTML!==nextRelease?.outerHTML) prevRelease?.replaceWith(nextRelease);
  const prevTitle=active.querySelector('.prem-lockup h1'), nextTitle=next.querySelector('.prem-lockup h1');
  if (prevTitle?.textContent!==nextTitle?.textContent) prevTitle.textContent=nextTitle.textContent;
  const prevBtn=active.querySelector('.prem-replay'), nextBtn=next.querySelector('.prem-replay');
  for(const attr of ['aria-label','title']) if(prevBtn && nextBtn) prevBtn.setAttribute(attr,nextBtn.getAttribute(attr)||'');
  return true;
}
