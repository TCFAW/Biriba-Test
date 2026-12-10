/* Match-engine state is kept separately from the human player's private preview. */
let localOpeningBase = null;
function moveLocalWithOpening(view,seat,a) {
  const base=localOpeningBase||view;
  const out=applyRoomMove(base,seat,a);
  if(out.err)return out;
  if(!out.G.opening){localOpeningBase=null;return out;}
  const safe=out.G,d=playDraft(safe,seat,safe.opening.actions);
  if(d.err)return {err:d.err};
  localOpeningBase=safe;
  const r={...safe.r,mid:d.sim.r.mid,melds:d.sim.r.melds,
    hands:safe.r.hands.map((h,i)=>i===seat?(d.advanced?[]:d.sim.r.hands[seat]):h),
    opening:{points:d.points,needed:d.needed,complete:d.points>=d.needed}};
  return {G:{...safe,r}};
}
function durableLocalGame(view) {
  if(!localOpeningBase)return view;
  const {opening,...base}=localOpeningBase;
  return base;
}
function recoverLegacyOpening(game) {
  if(game.status!=='playing')return game;
  const r=game.r,t=r.turn%2;
  if(r.phase!=='play'||r.startMelds||!r.need[t]||!r.melds[t].length||!r.undo||
     r.melds[t].reduce((n,m)=>n+B.sum(m.c),0)>=r.need[t])return game;
  return B.apply(game,r.turn,{k:'undo'}).G||game;
}
function packetTray(r,mine) {
 const choices=B.availablePackets(r);
 const pick=mine&&r.phase==='packet';
 return `<div class="packet-tray" role="group" aria-label="الباكيهين">${[0,1].map(i=>`<button class="packet-slot ${choices.includes(i)?'':'taken'}" data-act="choosePacket" data-packet="${i}" ${!pick||!choices.includes(i)||S.busy?'disabled':''} aria-label="${(choices.includes(i)?'باكيه ':'اتاخد باكيه ')+AR(i+1)}"><span class="packet-back" aria-hidden="true">${choices.includes(i)?'♠':'✓'}</span></button>`).join('')}</div>`;
}
