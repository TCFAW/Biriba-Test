// Opening drafts are server private. Replay only checked, bounded meld/flip actions on the public base.
function playDraft(g,seat,actions){
  const {opening,botPlan,...base}=g;
  let sim=base;
  for(const a of actions){
    const out=B.apply(sim,seat,a);
    if(out.err)return {err:out.err};
    sim=out.G;
  }
  const needed=g.r.need[seat%2];
  const points=sim.r.melds[seat%2].reduce((n,m)=>n+B.sum(m.c),0);
  return {sim,needed,points,advanced:sim.status!=='playing'||sim.r.phase==='packet'||sim.r.turn!==seat||sim.r.pk.join()!==g.r.pk.join()};
}
function applyRoomMove(g,seat,a,automated=false){
  const draft=g.opening;
  const own=draft?.seat===seat;
  const openingTurn=g.status==='playing'&&g.r.turn===seat&&g.r.phase==='play'&&
    g.r.need[seat%2]>0&&!g.r.startMelds&&(!g.r.melds[seat%2].length||own);
  if(a.k==='cancelOpening'||(a.k==='undo'&&own)){
    if(!own)return {err:'مفيش فتحة مستنية ترجع.'};
    const next={...g,v:g.v+1};delete next.opening;return {G:next};
  }
  if(a.k==='confirmOpening'){
    if(!own)return {err:'اختار ورق الفتحة الأول.'};
    const d=playDraft(g,seat,draft.actions);
    if(d.err)return d;
    if(d.points<d.needed)return {err:'كمّل الحد الأدنى قبل ما تثبّت الفتحة.'};
    d.sim.v=g.v+1;d.sim.r.undo=null;return {G:d.sim};
  }
  if(openingTurn&&(a.k==='meld'||(own&&a.k==='flip'))){
    const actions=[...(own?draft.actions:[]),a];
    if(actions.length>24)return {err:'الفتحة كبيرة. ثبّتها أو رجّع الورق.'};
    const d=playDraft(g,seat,actions);
    if(d.err)return d;
    if(d.advanced&&d.points<d.needed)return {err:'لازم تكمّل الحد الأدنى قبل ما تخلص الورق في إيدك.'};
    if(automated&&d.points>=d.needed){d.sim.v=g.v+1;d.sim.r.undo=null;return {G:d.sim};}
    return {G:{...g,v:g.v+1,opening:{seat,actions}}};
  }
  if(own)return {err:'ثبّت الفتحة لو جمّعت المطلوب، أو رجّع ورق الفتحة الأول.'};
  return B.apply(g,seat,a);
}
