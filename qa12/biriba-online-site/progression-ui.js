const MAJOR_LEVELS={
 2:'تعليق «أهو ابتدى الجد»',3:'ضهر كوتشينة أخضر',5:'فريم البداية',10:'أرض رويال جرين',
 15:'تعليق «بريبا بيور!»',20:'لقب «معلم البريبا»',25:'دخلة دهبية للترابيزة',30:'لقب وفريم «ملك البريبا»',
 40:'أرض زمردية',50:'ضهر كوتشينة الأبطال',75:'فريم المحترفين',100:'لقب وفريم «أسطورة البريبا»'
};
function displayXPFor(level){
 let total=0;
 for(let l=2;l<=level;l++)total+=l<=5?100:l<=10?150:l<=20?200:l<=30?300:l<=50?350:l<=75?400:500;
 return total;
}
const XP_FLOORS=Array.from({length:101},(_,i)=>displayXPFor(i));
function displayLevel(xp){
 let l=100;
 while(l>1&&xp<XP_FLOORS[l])l--;
 return l;
}
function cairoRewardDay(now=new Date()){
 const parts=new Intl.DateTimeFormat('en',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 return ['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('-');
}
// The old on-device test wallet is gone; forget anything it left behind.
try{localStorage.removeItem('biriba.beta.wallet.v1');localStorage.removeItem('biriba.beta.active.v1');}catch{}
/* Games against the computer earn a smaller reward. The server opens a ticket when the match starts
   and pays once when it ends, with a minimum match length and a daily cap. */
const BOT_REWARD_ERRORS={too_fast:'الماتش ده كان أقصر من إنه ياخد جايزة.',daily_cap:'خدت أقصى جوايز ماتشات الكمبيوتر النهارده. كمّل أونلاين!'};
async function botMatchStart(){
 if(!ROOM_API||S.mode!=='local'||!S.ai||!S.G)return;
 const g=S.G;g.botMatch=null;g.botClaimed=false;
 try{
  const j=await roomFetch('/api/botStart',{level:S.G.seats[1]?.bot||'medium'},profileToken());
  if(S.G===g&&typeof j?.match==='string'){g.botMatch=j.match;saveLocal();}
 }catch{}
}
async function botMatchResult(g){
 if(!ROOM_API||S.mode!=='local'||!S.ai||g?.status!=='over'||g.botClaimed||!(g.winner===0||g.winner===1))return;
 g.botClaimed=true;saveLocal();
 if(!g.botMatch){toast('جوايز ماتشات الكمبيوتر محتاجة نت أول الماتش.',true);return;}
 try{
  const j=await roomFetch('/api/botResult',{match:g.botMatch,win:g.winner===0},profileToken());
  if(j?.reward){
   toast(language==='en'?'+ '+j.reward.xp+' XP · + '+j.reward.gold+' gold':'+ '+AR(j.reward.xp)+' خبرة · + '+AR(j.reward.gold)+' دهب',true);
   if(j.profile)acceptCosmetics(j.profile);
   matchLevel=Math.max(matchLevel,j.profile?.level||1);
  }
 }catch(e){toast(BOT_REWARD_ERRORS[e.code]||'مقدرناش نسجّل جايزة الماتش. اتأكد من النت.',true);}
}
function progressionFrameTitle(l){
 return l>=100?'أسطورة البريبا':l>=30?'ملك البريبا':l>=20?'معلم البريبا':'';
}
function progressionView(){
 if(!cosProfile)return '';
 const {xp,level}=cosProfile;
 const title=progressionFrameTitle(level),cap=level>=100;
 const target=cap?1:cosProfile.nextLevelXP??(XP_FLOORS[level+1]-XP_FLOORS[level]);
 const progress=cap?1:cosProfile.levelXP??Math.max(0,xp-XP_FLOORS[level]);
 const label=cap?'وصلت لأعلى مستوى':(language==='en'?'XP to next level':'الخبرة للمستوى الجاي')+' · '+AR(Math.min(target,progress))+' / '+AR(target);
 return `<section class="progress-card" aria-label="التقدم والجوائز">
 ${title?`<strong class="progress-title">${title}</strong>`:''}
 <label>${label}<progress max="${target}" value="${Math.min(target,progress)}"></progress></label>
 <details><summary>جوائز المستويات</summary><ol>${Object.entries(MAJOR_LEVELS).map(([l,x])=>`<li><b>${AR(l)}</b><span>${x}</span>${level>=+l?'<span aria-label="اتفتحت">✓</span>':''}</li>`).join('')}</ol><p class="note">باقي المستويات بتديك ٢٥ دهب.</p></details>
 </section>`;
}
let lastGameEntry=false,matchLevel=1,matchLevelFetch=0;
async function refreshMatchLevel(){
 if(!ROOM_API||Date.now()-matchLevelFetch<15000)return;
 matchLevelFetch=Date.now();
 try{
  const p=await roomFetch('/api/profile',null,profileToken());
  if(Number.isInteger(p?.level))matchLevel=p.level;
 }catch{}
}
function visibleProgressLevel(){return Math.max(matchLevel,cosProfile?.level||1);}
function paintProgressEntry(){
 const ingame=!!document.querySelector('.g');
 if(ingame&&!lastGameEntry&&visibleProgressLevel()>=25)document.body.classList.add('biriba-gold-entry');
 if(!ingame)document.body.classList.remove('biriba-gold-entry');
 lastGameEntry=ingame;
}
