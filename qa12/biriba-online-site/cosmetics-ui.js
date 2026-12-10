const AVATAR_SHOP=[
 ['avatar-king','الملك','🤴🏼'],['avatar-wizard','الساحر','🧙🏼'],['avatar-pig','الخنزير','🐷'],
 ['avatar-eagle','النسر','🦅'],['avatar-owl','البومة','🦉'],['avatar-fire','النار','🔥'],
 ['avatar-bio','الخطر البيولوجي','☣️'],['avatar-radiation','الإشعاع','☢️'],['avatar-joker','الجوكر','🃏']
];
const COS=[
 ['back-default','back','ضهر كلاسيك',0],['back-royal','back','ضهر ملكي',100],
 ['table-default','table','الترابيزة الخضرا',0],['table-midnight','table','ترابيزة نص الليل',150],
 ['frame-default','frame','إطار بسيط',0],['frame-gold','frame','إطار دهبي',75],
 ['avatar-default','avatar','الرمز المجاني',0,'☀️'],
 ...AVATAR_SHOP.map(([id,name,emoji])=>[id,'avatar',name,75,emoji]),
 ['back-starter','back','ضهر كوتشينة أخضر',0,null,3],
 ['frame-rookie','frame','فريم البداية',0,null,5],
 ['table-royal','table','أرض رويال جرين',0,null,10],
 ['frame-king','frame','فريم ملك البريبا',0,null,30],
 ['table-emerald','table','أرض زمردية',0,null,40],
 ['back-champion','back','ضهر كوتشينة الأبطال',0,null,50],
 ['frame-elite','frame','فريم المحترفين',0,null,75],
 ['frame-legend','frame','فريم أسطورة البريبا',0,null,100],
].map(([id,group,name,price,emoji,unlock])=>({id,group,name,price,emoji,unlock}));
const COS_DEFAULT={back:'back-default',table:'table-default',frame:'frame-default',avatar:'avatar-default'};
const COS_AVATARS=['♠︎','♥︎','♦︎','♣︎','☀️'];
let cosProfile=null,cosPreview={...COS_DEFAULT},cosBusy=false,cosNotice='';
let cosAvatar=ls.get('biriba.cos.avatar')||'♠︎';
if(!COS_AVATARS.includes(cosAvatar))cosAvatar='♠︎';
const PHOTO_KEY='biriba.cos.photo.v1', AVATAR_MODE='biriba.cos.avatar.mode';
const isPhotoData = data => typeof data==='string' && data.length<95000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(data);
let cosPhoto=ls.get(PHOTO_KEY), cosAvatarMode=ls.get(AVATAR_MODE)||'symbol', avatarRevision=0;
if(!isPhotoData(cosPhoto))cosPhoto='';
function setAvatarMode(mode){cosAvatarMode=mode;ls.set(AVATAR_MODE,mode);avatarRevision++;}
function setAvatarSymbol(symbol){
 if(!COS_AVATARS.includes(symbol))return;
 cosAvatar=symbol;ls.set('biriba.cos.avatar',symbol);setAvatarMode('symbol');
 cosPreview.avatar='avatar-default';render();
}
function avatarBody(preview=null) {
 const chosen=(preview&&preview!=='avatar-default')?preview:
   (betaActive||cosAvatarMode==='store')?(cosProfile?.equipped.avatar||(betaActive?betaWallet?.equipped?.avatar:readCosmetics()?.avatar)):null;
 const premium=AVATAR_SHOP.find(([id])=>id===chosen);
 if(premium)return '<span class="avatar-glyph">'+premium[2]+'</span>';
 if(cosAvatarMode==='photo'&&cosPhoto)return '<img class="avatar-photo" src="'+cosPhoto+'" alt="">';
 return '<span class="avatar-glyph">'+cosAvatar+'</span>';
}
function avatarBadge(extra='',preview=null){return '<span class="cos-avatar '+extra+'" aria-hidden="true">'+avatarBody(preview)+'</span>';}
async function setAvatarPhoto(file){
 if(!file||!onCosPage())return;
 if(file.size>24*1024*1024||/svg/i.test(file.type||file.name)){
   cosNotice='اختار صورة JPG أو PNG حجمها أقل من ٢٤ ميجا.';repaintCosmetics();return;
 }
 const url=URL.createObjectURL(file);
 try{
   const img=new Image();
   await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url;});
   const canvas=document.createElement('canvas');canvas.width=canvas.height=192;
   const side=Math.min(img.naturalWidth,img.naturalHeight);if(side<1)throw Error('empty image');
   const ctx=canvas.getContext('2d',{alpha:false});ctx.fillStyle='#073b28';ctx.fillRect(0,0,192,192);
   ctx.drawImage(img,(img.naturalWidth-side)/2,(img.naturalHeight-side)/2,side,side,0,0,192,192);
   const data=canvas.toDataURL('image/jpeg',.82);if(!isPhotoData(data))throw Error('image too large');
   ls.set(PHOTO_KEY,data);if(ls.get(PHOTO_KEY)!==data)throw Error('cannot save');
   cosPhoto=data;cosPreview.avatar='avatar-default';setAvatarMode('photo');cosNotice='الصورة اتحفظت على الجهاز ده بس.';
 }catch{cosNotice='معرفناش نحفظ الصورة. جرّب صورة JPG أو PNG تانية.';}
 finally{URL.revokeObjectURL(url);if(S.mode==='home')render();}
}
function removeAvatarPhoto(){cosPhoto='';ls.set(PHOTO_KEY,'');if(cosAvatarMode==='photo')setAvatarMode('symbol');avatarRevision++;repaintCosmetics();}
document.addEventListener('change',e=>{if(e.target.matches?.('.avatar-input'))void setAvatarPhoto(e.target.files?.[0]);});

function validEquipped(obj){return Object.fromEntries(Object.entries(COS_DEFAULT).map(([group,fallback])=>[group,COS.some(x=>x.id===obj?.[group]&&x.group===group)?obj[group]:fallback]));}
function applyCosmetics(eq){for(const [key,id] of Object.entries(validEquipped(eq)))document.documentElement.dataset[key]=id;}
function readCosmetics(){try{return JSON.parse(ls.get('biriba.cos.equipped'));}catch{return null;}}
applyCosmetics(readCosmetics());
const onCosPage=()=>S.mode==='home'&&['settings','store'].includes(S.sheet);
const cosOwns=item=>(!item.price&&!item.unlock)||!!cosProfile?.owned?.includes(item.id);
function repaintCosmetics(){if(onCosPage())render();}
function acceptCosmetics(p){
 if(!p||!Array.isArray(p.owned)||!p.equipped||![p.xp,p.level,p.gold,p.gems].every(n=>Number.isFinite(n)&&n>=0))throw Error('invalid profile');
 const equipped=validEquipped(p.equipped);if(cosProfile?.equipped.avatar!==equipped.avatar)avatarRevision++;
 cosProfile={...p,equipped};
 if(!betaActive)ls.set('biriba.cos.equipped',JSON.stringify(cosProfile.equipped));
 applyCosmetics(cosProfile.equipped);
}
async function refreshCosmetics(){
 if(cosBusy)return;
 if(betaActive){acceptCosmetics(betaProfile());cosPreview={...cosProfile.equipped};cosNotice='';repaintCosmetics();return;}
 if(!ROOM_API){acceptCosmetics({owned:[],equipped:validEquipped(readCosmetics()),xp:0,level:1,gold:0,gems:0});cosPreview={...cosProfile.equipped,avatar:cosAvatarMode==='store'?cosProfile.equipped.avatar:'avatar-default'};repaintCosmetics();return;}
 cosBusy=true;cosNotice='';repaintCosmetics();
 try{acceptCosmetics(await roomFetch('/api/profile',null,profileToken()));cosPreview={...cosProfile.equipped,avatar:cosAvatarMode==='store'?cosProfile.equipped.avatar:'avatar-default'};}
 catch{cosNotice='مقدرناش نحمّل رصيدك دلوقتي. جرّب تاني.';}
 finally{cosBusy=false;repaintCosmetics();}
}
async function changeCosmetic(action,id){
 const item=COS.find(x=>x.id===id);
 if(!item||!cosProfile||cosBusy||!onCosPage())return;
 if(action==='buy'&&(item.unlock||cosOwns(item)||cosProfile.gold<item.price))return;
 if(action==='equip'&&!cosOwns(item))return;
 if(betaActive){
  if(action==='buy'){betaWallet.owned.push(id);betaWallet.gold-=item.price;}
  else{betaWallet.equipped[item.group]=id;}
  saveBeta();acceptCosmetics(betaProfile());cosPreview={...cosProfile.equipped};
  cosNotice=action==='buy'?'اتضافت لمقتنياتك. دوس «استخدم» عشان تظهر في اللعب.':'اتحفظ اختيارك.';
  repaintCosmetics();return;
 }
 if(!ROOM_API){cosProfile.equipped[item.group]=id;acceptCosmetics(cosProfile);cosNotice='اتحفظ اختيارك.';repaintCosmetics();return;}
 cosBusy=true;cosNotice='';repaintCosmetics();
 try{acceptCosmetics(await roomFetch('/api/cosmetics',{action,id},profileToken()));if(action==='equip'&&item.group==='avatar'){setAvatarMode(id==='avatar-default'?'symbol':'store');cosPreview.avatar=id;}cosNotice=action==='buy'?'اتضافت لمقتنياتك. دوس «استخدم» عشان تظهر في اللعب.':'اتحفظ اختيارك.';}
 catch(e){cosNotice=e?.code==='insufficient_gold'?'الدهب مش كفاية.':'معرفناش نكمّل الطلب. جرّب تاني.';}
 finally{cosBusy=false;repaintCosmetics();}
}
function openCosmetics(page){
 if(S.mode!=='home')return;
 const wasOn=onCosPage();S.sheet=page;cosNotice='';
 if(!wasOn){cosPreview={...validEquipped(cosProfile?.equipped||readCosmetics())};if(cosAvatarMode!=='store')cosPreview.avatar='avatar-default';}
 render();$('.shell-dock [aria-current="page"]')?.focus({preventScroll:true});
 if(!wasOn)refreshCosmetics();
}
function cosButton(item){
 const owned=cosOwns(item),eq=cosProfile?.equipped[item.group]===item.id&&(item.group!=='avatar'||betaActive||cosAvatarMode==='store');
 const locked=item.unlock&&!owned;
 const text=locked?(language==='en'?'Unlocks at level ':'بيتفتح عند ليفل ')+AR(item.unlock):eq?'مُستخدَم':owned?'استخدم':`اشتري بـ ${AR(item.price)} دهب`;
 const disabled=locked||eq||cosBusy||!cosProfile||(!owned&&cosProfile.gold<item.price);
 return `<article class="cos-item ${item.group==='avatar'?'cos-item-avatar':''}"><div>${item.emoji?`<span class="cos-avatar item-avatar" aria-hidden="true"><span class="avatar-glyph">${item.emoji}</span></span>`:''}<strong>${item.name}</strong>${!owned&&cosProfile&&cosProfile.gold<item.price?'<small>رصيد الدهب مش كفاية</small>':''}</div><div class="cos-actions"><button class="btn" data-act="cosPreview" data-id="${item.id}" aria-pressed="${cosPreview[item.group]===item.id}">عاين</button><button class="btn pri" data-act="${owned?'cosEquip':'cosBuy'}" data-id="${item.id}" ${disabled?'disabled':''}>${text}</button></div></article>`;
}
function cosmeticsView(){
 const store=S.sheet==='store',name=esc(S.me.name||'لاعب بريبا');
 const labels={back:'ضهر الكوتشينة',table:'شكل الترابيزة',frame:'إطار البروفايل'};
 return `<main class="cos-page" aria-label="${store?'متجر بريبا':'إعدادات بريبا'}">
 ${mainBack("cos-back")}
 <h2>${store?'متجر بريبا':'إعدادات المظهر'}</h2>
 ${cosProfile?`<dl class="cos-wallet"><div><dt>المستوى</dt><dd>${AR(cosProfile.level)}</dd></div><div><dt>الخبرة</dt><dd>${AR(cosProfile.xp)}</dd></div><div><dt>الدهب</dt><dd>${AR(cosProfile.gold)}</dd></div><div><dt>الجواهر</dt><dd>${AR(cosProfile.gems)}</dd></div></dl>`:''}
 ${progressionView()}
 ${betaActive?'<p class="beta-tag">رصيد تجريبي</p>':''}
 <p class="note">${!ROOM_API&&!betaActive?'نسخة الأوفلاين: جرّب المعاينات هنا، والشراء بالدهب من نسخة الأونلاين.':store&&!betaActive?'في الماتش الأونلاين المكتمل: ٥٠ دهب للفوز، ١٥ للخسارة، و٢٥ زيادة لأول فوز النهارده. لازم لاعبين حقيقيين على الأقل.':!store?'الصورة بتتحفظ على الجهاز ده بس ومش بتتشاف عند باقي اللاعيبة.':''}</p>
 ${!store?betaView():''}
 <div class="cos-preview" data-table="${cosPreview.table}" data-back="${cosPreview.back}" data-frame="${cosPreview.frame}" aria-label="معاينة الشكل"><div>${avatarBadge("profile-preview",cosPreview.avatar)}<b>${name}</b></div><div class="cd back" aria-hidden="true"></div><small>معاينة</small></div>
 <p class="note cos-status" role="status">${cosBusy?'ثواني…':cosNotice}</p>
 ${!cosBusy&&!cosProfile?'<button class="btn" data-act="cosRetry">حاول تاني</button>':''}
 ${store?`<section><h3>أفاتارات المتجر</h3><div class="avatar-store">${COS.filter(x=>x.group==='avatar'&&x.price).map(cosButton).join('')}</div></section>${COS.filter(x=>x.group!=='avatar'&&(x.price||x.unlock)).map(cosButton).join('')}`:`
 <fieldset class="cos-avatars"><legend>صورة ورمز البروفايل</legend><div class="avatar-grid">
 ${COS_AVATARS.map((v,i)=>`<button class="btn avatar-choice" data-act="cosAvatar" data-n="${i}" aria-label="رمز ${['البستوني','القلب','الديناري','السباتي','الشمس'][i]}" aria-pressed="${cosAvatarMode==='symbol'&&v===cosAvatar}"><span class="avatar-glyph">${v}</span></button>`).join('')}
 <label class="avatar-choice avatar-add" title="ضيف صورة من موبايلك"><span aria-hidden="true">+</span><input class="avatar-input" type="file" accept="image/*" aria-label="ضيف صورة من موبايلك"></label></div>
 ${cosPhoto?'<button class="btn avatar-remove" data-act="cosPhotoRemove">امسح الصورة</button>':''}</fieldset>
 ${COS.some(x=>x.group==='avatar'&&x.price&&cosOwns(x))?`<section><h3>أفاتاراتك</h3><div class="avatar-store">${COS.filter(x=>x.group==='avatar'&&x.price&&cosOwns(x)).map(cosButton).join('')}</div></section>`:''}
 ${Object.entries(labels).map(([k,label])=>`<section><h3>${label}</h3>${COS.filter(x=>x.group===k&&cosOwns(x)).map(cosButton).join('')}</section>`).join('')}`}
 </main>`;
}
