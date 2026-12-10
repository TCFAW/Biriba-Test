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
// The earlier home's hand of seven (7 8 9 Joker J Q K) that fans in from below, card by card.
function premiumFanHTML() {
  const fan = [['H', 7], ['H', 8], ['H', 9], ['J'], ['H', 11], ['H', 12], ['H', 13]];
  return fan.map((f, i) => card(f[0] === 'J' ? 104 : 13 + f[1] - 1).replace('class="cd', `data-prem-card="${i}" style="transform:translateX(-50%) rotate(${(i - 3) * 11}deg)" class="cd`)).join('');
}
function premiumHomeView() {
  return `<main class="wrap main-menu prem-home">
    <header class="hero prem-hero">
      <div class="prem-showcase">
        <div class="fan prem-fan" aria-hidden="true">${premiumFanHTML()}</div>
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

let premiumReplayAt = -1000;
function premiumPlayCards(page, replay=false) {
  if (!page || document.hidden) return;
  const cards = [...page.querySelectorAll('[data-prem-card]')];
  if (!cards.length) return;
  if (replay) cards.forEach(card => { card.style.animation = 'none'; void card.offsetWidth; card.style.animation = ''; });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { if (replay && typeof cueHomeCards === 'function') cueHomeCards([0]); return; }
  // One soft card snap as each card lands (matches the fanIn delays in claude-theme.css).
  if (typeof cueHomeCards === 'function') cueHomeCards(cards.filter((_,i)=>i%2===0).map((_,i)=>i*80+120));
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
