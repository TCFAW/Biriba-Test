let language=ls.get('biriba.language')==='en'?'en':'ar';
const western=s=>s.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d));
function tr(value){
 if(language!=='en'||typeof value!=='string'||!/[\u0600-\u06ff]/.test(value))return value;
 const s=western(value.trim());
 let t=EN_TEXT[s];
 if(t===undefined){
  const rules=[
   [/^اسم فريق (\d+)$/,'Team $1 name'],[/^اسم لاعب (\d+)$/,'Player $1 name'],[/^فريق (\d+)$/,'Team $1'],
   [/^لاعب (\d+)$/,'Player $1'],[/^كمبيوتر (\d+)$/,'Computer $1'],
   [/^(\d+) ثانية$/,'$1 seconds'],[/^وقت كل دور: (\d+) ثانية$/,'Turn timer: $1 seconds'],
   [/^مستنيين (\d+) كمان$/,'Waiting for $1 more'],[/^ارجع لترابيزة (.+)$/,'Rejoin room $1'],
   [/^الفتح (\d+)$/,'Opening: $1'],[/^(\d+) كارت في الإيد$/,'$1 cards in hand'],[/^(\d+) كارت$/,'$1 cards'],
   [/^الكومة: (\d+) — دوسة تعلّم ودوسة تسحب$/,'Stock: $1 cards — tap to select, then tap to draw'],
   [/^الأرض: (\d+) — دوسة تفتحها ودوسة تاخدها$/,'Discard pile: $1 cards — tap to view, then tap to take'],
   [/^أرض (.+)$/,'$1 melds'],[/^دور (.+)$/,"$1’s turn"],
   [/^سلّم الموبايل لـ(.+) من غير ما حد يبص على الورق\.$/,'Hand the phone to $1 without showing the cards.'],
   [/^اشتري بـ (\d+) دهب$/,'Buy for $1 gold'],
   [/^جولة (\d+) — (.*)$/,(_,n,msg)=>`Round ${n} — ${tr(msg)}`],
   [/^(.+) قفلوا كُنكان$/,'$1 went out'],
   [/^(.+) كسب الماتش!$/,'$1 won the match!'],
   [/^(.+) اتشال — 3 جولات ورا بعض من غير بيريبا$/,'$1 was eliminated after 3 rounds without a Biriba'],
   [/^(.+) في الجولة الأخيرة$/,(_,msg)=>`${tr(msg)} in the final round`],
   [/^رمى (.+)$/,'Discarded $1'],[/^اتنسخ: (.+)$/,'Copied: $1'],[/^انسخه بإيدك: (.+)$/,'Copy this code: $1'],
   [/^أول فتحات ليكم في الجولة دي لازم مجموعها (\d+) نقطة على الأقل \(دلوقتي (\d+)\)$/,'Your first melds must total at least $1 points (currently $2).'],
   [/^بيريبا (\S+)( نضيفة)?( قاطوع)?$/,(_,rank,pure,trump)=>`${pure?'Pure ':''}Biriba · ${rank==='آسات'?'Aces':rank}${trump?' · trump':''}`],
   [/^سيرتينا (\S+)( نضيفة)?( قاطوع)?$/,(_,suit,pure,trump)=>`${pure?'Pure ':''}Sertina · ${suit}${trump?' · trump':''}`],
   [/^(بريبا بيور|بيريبا|سيرتينا)( [✓♠♥♦♣︎ ]+)$/,(_,label,tail)=>tr(label)+tail],
   [/^(.*) \(إنت\)$/,'$1 (you)'],
  ];
  for(const [pattern,r] of rules)if(pattern.test(s)){t=s.replace(pattern,r);break;}
 }
 if(t===undefined)return western(value);
 return value.slice(0,value.length-value.trimStart().length)+t+value.slice(value.trimEnd().length);
}
function localize(root){
 if(language!=='en')return;
 const attrs=['aria-label','title','placeholder'];
 for(const el of root.querySelectorAll(attrs.map(x=>'['+x+']').join(','))){
  if(el.closest('[data-usertext]'))continue;
  for(const a of attrs)if(el.hasAttribute(a))el.setAttribute(a,tr(el.getAttribute(a)));
 }
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
 for(let n=walker.nextNode();n;n=walker.nextNode())if(!n.parentElement?.closest('[data-usertext]'))n.nodeValue=tr(n.nodeValue);
}
function languageDoc(){
 document.documentElement.lang=language;document.documentElement.dir=language==='en'?'ltr':'rtl';
}
function switchLanguage(){
 language=language==='en'?'ar':'en';ls.set('biriba.language',language);languageDoc();render();$('[data-act="language"]')?.focus({preventScroll:true});
}
const navPaths={
 settings:'<path d="M10 2h4l.6 2.5a8 8 0 0 1 1.7 1l2.5-.7 2 3.5-1.8 1.8a8 8 0 0 1 0 2l1.8 1.8-2 3.5-2.5-.7a8 8 0 0 1-1.7 1L14 22h-4l-.6-2.5a8 8 0 0 1-1.7-1l-2.5.7-2-3.5L5 13.9a8 8 0 0 1 0-2L3.2 10.1l2-3.5 2.5.7a8 8 0 0 1 1.7-1z"/><circle cx="12" cy="12" r="3"/>',
 store:'<path d="M2 4h2l2.2 10.5c.2.9 1 1.5 1.9 1.5h10a2 2 0 0 0 2-1.6L22 7H5"/><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/>',
 language:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18M5 7h14M5 17h14"/>'
};
function navIcon(key){return `<svg class="nav-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${navPaths[key]}</svg>`;}
function navButton(which,current=false){
 const key=which==='settings'?'cosSettings':which==='store'?'cosStore':'language';
 const label=which==='settings'?'الإعدادات':which==='store'?'المتجر':language==='ar'?'English':'العربية';
 return `<button class="btn nav-tile" data-act="${key}" ${current?'aria-current="page"':''}>${navIcon(which)}<span ${which==='language'?'data-usertext lang="'+(language==='ar'?'en':'ar')+'"':''}>${label}</span></button>`;
}
