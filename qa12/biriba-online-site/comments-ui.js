// No free text. Send over a separate authenticated endpoint without touching S.busy or game state.
const QUICK_TEXT = {
  rookie: ['أهو ابتدى الجد','Now it gets serious!','⚡'],
  pure: ['بريبا بيور!','Pure Biriba!','✨'],
  triples: ['يلا كولكشن تلاتات','Let’s make a set of threes!','🎲'],
  celebrate: ['خد يا عم هيص','Take it and celebrate!','🎉'],
  sertina: ['حبيع السرتينة','I’ll give up the Sertina!','👑'],
  focus: ['ركز يا عم بدل ما اعلقك','Focus, or I’ll get you stuck!','🎯'],
  discard: ['يلا ببيع واضيع','Here goes the discard!','🃏'],
};
let localQuick={};
const quickContext=()=>S.mode==='online'?roomLink:S.mode==='local'?localQuick:null;
function resetLocalQuick(){clearTimeout(localQuick.quickTimer);localQuick={};}
const quickEnglish = () => document.documentElement.lang === 'en';
function quickPhrase(id){return QUICK_TEXT[id]?.[quickEnglish()?1:0] || '';}
function quickBadge(id){return '<span class="qc-badge qc-'+id+'" aria-hidden="true">'+QUICK_TEXT[id][2]+'</span>';}
function quickLevelAllows(id){return visibleProgressLevel()>=(id==='rookie'?2:id==='pure'?15:1);}
function quickCommentButton(){
  const link=quickContext();
  if(!link||S.G?.status!=='playing')return '';
  const title=quickEnglish()?'Quick comments':'تعليقات سريعة';
  return `<details class="quick-comments" ${link.quickOpen?'open':''}>
    <summary class="ib qc-trigger" aria-label="${title}" title="${title}"><span aria-hidden="true">💬</span></summary>
    <div class="qc-picker" aria-label="${title}"><b>${title}</b>
    ${Object.keys(QUICK_TEXT).filter(quickLevelAllows).map(id=>`<button type="button" data-quick-comment="${id}">${quickBadge(id)}<span>${quickPhrase(id)}</span></button>`).join('')}
    </div></details>`;
}
function quickCommentView(){
  const link=quickContext();
  if(!link||S.G?.status!=='playing')return '';
  return '<div class="qc-feed" aria-live="polite" aria-atomic="false"></div>';
}
function paintQuickComments(){
  const el=document.querySelector('.qc-feed'), link=quickContext();
  if(!el||!link)return;
  const now=Date.now(), entries=(link.quickLive||[]).filter(c=>c.until>now).slice(-2);
  const signature=entries.map(c=>c.key).join(',')+':'+quickEnglish();
  if(el.dataset.signature===signature)return;
  el.dataset.signature=signature;
  el.innerHTML=entries.map(c=>{
    const name=S.G?.seats?.find(p=>p?.id===c.sender)?.name || (quickEnglish()?'Player':'لاعب');
    return `<div class="qc-bubble">${quickBadge(c.id)}<span class="qc-copy"><bdi>${esc(name)}</bdi><span>${quickPhrase(c.id)}</span></span></div>`;
  }).join('');
}
function acceptQuickComments(link,list,serverNow){
  if(quickContext()!==link||!Array.isArray(list))return;
  const now=Date.now(), ref=Number.isFinite(serverNow)?serverNow:now+(link.clock||0);
  link.quickSeen??=new Map();
  for(const [key,expires] of link.quickSeen)if(expires<=now)link.quickSeen.delete(key);
  const active=(link.quickLive||[]).filter(c=>c.until>now);
  for(const c of list){
    if(!c||!Object.hasOwn(QUICK_TEXT,c.id)||typeof c.sender!=='string'||!Number.isFinite(c.at)||!S.G?.seats?.some(p=>p?.id===c.sender))continue;
    const key=c.sender+':'+c.at,age=Math.max(0,ref-c.at);
    if(age>=5400||link.quickSeen.has(key))continue;
    link.quickSeen.set(key,now+15000);
    active.push({...c,key,until:now+Math.min(3900,5400-age)});
  }
  active.sort((a,b)=>a.at-b.at);
  link.quickLive=active.slice(-4);
  paintQuickComments();
  clearTimeout(link.quickTimer);
  if(link.quickLive.length){
    const hide=()=>{
      if(quickContext()!==link)return;
      paintQuickComments();
      const pending=(link.quickLive||[]).filter(c=>c.until>Date.now());
      if(pending.length)link.quickTimer=setTimeout(hide, Math.max(25, Math.min(...pending.map(c=>c.until))-Date.now()+10));
    };
    link.quickTimer=setTimeout(hide, Math.max(25, Math.min(...link.quickLive.map(c=>c.until))-now+10));
  }
}
async function sendQuickComment(id){
  const link=quickContext();
  if(!link||S.G?.status!=='playing'||!Object.hasOwn(QUICK_TEXT,id)||!quickLevelAllows(id)||link.quickSending)return;
  if(Date.now()<(link.quickAfter||0)){
    toast(quickEnglish()?'Give it a second before sending another comment.':'استنى شوية قبل ما تبعت تعليق تاني.');
    return;
  }
  link.quickSending=true;
  try{
    if(S.mode==='local'){
      const now=Date.now(), seat=viewSeat();
      if(seat<0)return;
      link.quickAfter=now+4000;
      acceptQuickComments(link,[{id,sender:S.G.seats[seat].id,at:now}],now);
      return;
    }
    const j=await roomFetch('/api/comment',{code:link.code,id},link.token);
    if(quickContext()!==link)return;
    link.quickAfter=Date.now()+4000;
    acceptQuickComments(link,[j.comment],j.serverNow);
  }catch(e){if(quickContext()===link&&!terminalRoom(e))toast(roomErr(e));}
  finally{link.quickSending=false;}
}
document.addEventListener('click',e=>{
  const pick=e.target.closest?.('[data-quick-comment]');
  if(!pick)return;
  const details=pick.closest('.quick-comments');
  if(details)details.open=false;
  const link=quickContext(); if(link)link.quickOpen=false;
  void sendQuickComment(pick.dataset.quickComment);
});
document.addEventListener('toggle',e=>{
  const link=quickContext(); if(link&&e.target.matches?.('.quick-comments')&&e.target.isConnected)link.quickOpen=e.target.open;
},true);
