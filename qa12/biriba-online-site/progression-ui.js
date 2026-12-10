const BETA_KEY='biriba.beta.wallet.v1';
const BETA_HASH='7067f81723b054351fd712275a59a7d9ca073620eb8f0c500cb571eb825b7c81';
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
function readBeta(){
 try{const saved=JSON.parse(ls.get(BETA_KEY));return saved&&Number.isSafeInteger(saved.xp)&&Number.isSafeInteger(saved.gold)?saved:null;}catch{return null;}
}
let betaWallet=readBeta(), betaActive=!!betaWallet&&ls.get('biriba.beta.active.v1')==='1';
function saveBeta(){ls.set(BETA_KEY,JSON.stringify(betaWallet));}
function betaProfile(){
 const {xp,gold,equipped,owned,winDay}=betaWallet,level=displayLevel(xp);
 return {xp,gold,equipped,owned:[...new Set([...owned,...COS.filter(x=>x.unlock&&level>=x.unlock).map(x=>x.id)])],level,gems:0,dailyWinClaimed:winDay===cairoRewardDay()};
}
async function enterBeta(){
 if(S.mode!=='home'||!onCosPage()||cosBusy)return;
 const input=$('#beta-code');if(!input)return;
 const code=input.value.trim().toUpperCase().replace(/^BRB[- ]?/,'').replace(/[-\s]/g,''); input.value='';
 try{
  if(!/^[A-F0-9]{24}$/.test(code)||!globalThis.crypto?.subtle)throw Error();
  const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code));
  if(Array.from(new Uint8Array(b),n=>n.toString(16).padStart(2,'0')).join('')!==BETA_HASH)throw Error();
  if(!onCosPage())return;
  betaWallet??={xp:0,gold:2000,owned:[],equipped:{...COS_DEFAULT},winDay:'',lastMatch:''};
  saveBeta();toggleBeta(true);
 }catch{cosNotice='الكود مش صحيح أو المتصفح مش بيدعم تفعيله.';repaintCosmetics();}
}
function toggleBeta(active){
 if(cosBusy||!betaWallet)return;
 betaActive=active;ls.set('biriba.beta.active.v1',active?'1':'0');
 if(!active)applyCosmetics(readCosmetics());
 void refreshCosmetics();
}
function setBetaLevel(n){
 if(!betaActive||!Number.isSafeInteger(n)||n<1||n>100)return;
 betaWallet.xp=XP_FLOORS[n];
 if(n===99)betaWallet.xp=XP_FLOORS[100]-100;
 const owned=betaProfile().owned;
 for(const [k,id] of Object.entries(betaWallet.equipped)){
  if(id!==COS_DEFAULT[k]&&!owned.includes(id))betaWallet.equipped[k]=COS_DEFAULT[k];
 }
 saveBeta();void refreshCosmetics();
}
function betaReward(win,match=''){
 if(!betaActive||!betaWallet||(match&&betaWallet.lastMatch===match))return null;
 const old=displayLevel(betaWallet.xp), now=cairoRewardDay();
 const first=win&&betaWallet.winDay!==now;
 const xp=win?100:40;let gold=(win?50:15)+(first?25:0);
 betaWallet.xp+=xp;
 const level=displayLevel(betaWallet.xp);
 for(let l=old+1;l<=level;l++)if(!MAJOR_LEVELS[l])gold+=25;
 betaWallet.gold+=gold;
 if(first)betaWallet.winDay=now;
 if(match)betaWallet.lastMatch=match;
 saveBeta();
 if(cosProfile)cosProfile=betaProfile();
 return {xp,gold,level};
}
function showBetaResult(win){
 const j=betaReward(win);
 if(!j)return;
 void refreshCosmetics();
 toast(language==='en'?'+ '+j.xp+' XP · + '+j.gold+' test gold':'+ '+AR(j.xp)+' XP · + '+AR(j.gold)+' دهب تجريبي',true);
}
function betaMatchResult(g){
 if(!betaActive||S.mode!=='local'||!S.ai||g?.status!=='over'||!g.betaMatchId||g.winner<0)return;
 return betaReward(g.winner===0,g.betaMatchId);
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
function betaView(){
 if(!betaActive)return `<details class="beta-settings" ${cosNotice==='الكود مش صحيح أو المتصفح مش بيدعم تفعيله.'?'open':''}><summary>وضع التجربة</summary><p class="note">الكود بيفتح رصيد منفصل عشان تجرب المتجر والجوائز على الجهاز ده.</p><div class="beta-actions"><input id="beta-code" type="password" dir="ltr" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="38" placeholder="كود التيم" aria-label="كود التيم"><button class="btn" data-act="enterBeta">فعّل الكود</button></div></details>`;
 if(!cosProfile)return '';
 const opts=Array.from({length:100},(_,i)=>`<option value="${i+1}" ${cosProfile.level===i+1?'selected':''}>${AR(i+1)}</option>`).join('');
 return `<section class="beta-settings"><h3>وضع التجربة</h3><p class="note">ده رصيد تجريبي على الجهاز ده بس. الماتشات الأونلاين العادية مش جزء من وضع التجربة.</p>
 <div class="beta-actions"><label for="beta-level">اختار ليفل</label><select id="beta-level">${opts}</select><button class="btn" data-act="betaLevel">طبّق</button></div>
 <p class="note">اختار ٩٩ وجرّب فوز علشان تشوف جايزة ١٠٠.</p>
 <div class="beta-actions"><button class="btn" data-act="betaWin">محاكاة فوز</button><button class="btn" data-act="betaLoss">محاكاة خسارة</button><button class="btn" data-act="exitBeta">الرجوع للرصيد العادي</button></div></section>`;
}
function makeBetaMatchId(){return globalThis.crypto?.randomUUID?.()||Date.now()+':'+Math.random();}
if(betaActive)applyCosmetics(betaWallet.equipped);
let lastGameEntry=false,matchLevel=1,matchLevelFetch=0;
async function refreshMatchLevel(){
 if(!ROOM_API||betaActive||Date.now()-matchLevelFetch<15000)return;
 matchLevelFetch=Date.now();
 try{
  const p=await roomFetch('/api/profile',null,profileToken());
  if(Number.isInteger(p?.level))matchLevel=p.level;
 }catch{}
}
function visibleProgressLevel(){return betaActive?displayLevel(betaWallet.xp):Math.max(matchLevel,cosProfile?.level||1);}
function paintProgressEntry(){
 const ingame=!!document.querySelector('.g');
 if(ingame&&!lastGameEntry&&visibleProgressLevel()>=25)document.body.classList.add('biriba-gold-entry');
 if(!ingame)document.body.classList.remove('biriba-gold-entry');
 lastGameEntry=ingame;
}
