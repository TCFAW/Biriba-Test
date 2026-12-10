/* Track what the viewer can see, never hidden card identities or a restored room's history. */
let cardMotionPrev=null;
function paintCardMotion(){
  const g=S.G,r=g?.r, table=$('.g');
  if(!r||!table||g.status!=='playing'){cardMotionPrev=null;return;}
  const key=JSON.stringify([S.mode,g.code,r.n,viewSeat()]);
  const cards=[...table.querySelectorAll('.hand2 .cd[data-c]')];
  const melds=[...table.querySelectorAll('.zone .ml[data-id]')];
  const top=table.querySelector('.pile2 .cd.p:last-child');
  const now={ key, hand:new Set(cards.map(e=>e.dataset.c)), meld:new Set(melds.map(e=>e.dataset.id)), pile:top?.dataset.c,pileSize:r.pile.length };
  const prev=cardMotionPrev;cardMotionPrev=now;
  if(!prev||prev.key!==key||document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  for(const e of cards)if(!prev.hand.has(e.dataset.c))e.classList.add('move-enter');
  for(const e of melds)if(!prev.meld.has(e.dataset.id))e.classList.add('move-enter');
  if(top&&now.pile!==prev.pile&&r.pile.length>(prev.pileSize??0))top.classList.add('move-enter');
}
