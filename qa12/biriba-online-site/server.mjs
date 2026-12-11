const ROOM = /^[0-9A-HJKMNP-TV-Z]{16}$/;
const KEY = /^[A-Za-z0-9_-]{32,128}$/;
const LIFE = 12 * 60 * 60 * 1000;
const headers = {'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
const reply = (payload,status=200)=>Response.json(payload,{status,headers});
const err = (status,error,message)=>reply({error,message},status);
const invalid=()=>err(400,'invalid','راجع البيانات وحاول تاني.');
const missing=()=>err(404,'expired','الترابيزة مش موجودة أو انتهت صلاحيتها.');
const closed=()=>reply({ok:false,error:'expired',closed:true,message:'صاحب الترابيزة أنهى اللعب.'},410);
const denied=()=>err(403,'forbidden','الدخول للترابيزة محتاج دعوة ومكان فاضي.');
const stale=()=>err(409,'stale','الترابيزة اتحدّثت. جرّب الحركة تاني.');
const txt=(v,n)=>typeof v==='string'?Array.from(v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,'').trim()).slice(0,n).join(''):'';
const rng=n=>crypto.getRandomValues(new Uint8Array(n));
const HEX='0123456789abcdef', ALPH='0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const randomId=()=>Array.from(rng(12),b=>HEX[b>>4]+HEX[b&15]).join('');
const roomCode=()=>Array.from(rng(16),b=>ALPH[b&31]).join('');
const hash=async t=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t))),x=>x.toString(16).padStart(2,'0')).join('');
const secureRnd=()=>crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
const cards=a=>Array.isArray(a)&&a.length>=1&&a.length<=13&&a.every(x=>Number.isInteger(x)&&x>=0&&x<108)&&new Set(a).size===a.length;
const id=x=>Number.isSafeInteger(x)&&x>0&&x<1000;
const pick=(o,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(o,k)).map(k=>[k,o[k]]));
function projection(g,seat){
  const game=pick(g,['v','code','status','seats','host','timer','scores','hist','dealer','rn','noBir','extra','winner','why','teamNames','packetChoiceEnabled']);
  game.r=null;
  if(g.r){
    const r=g.r;
    game.r=pick(r,['n','trump','pile','pk','pkHolder','pkPlayed','melds','mid','turn','phase','tn','need','startMelds','last','res','tAt','botAt','botNote','packetChoice']);
    game.r.hands=r.hands.map((h,i)=>i===seat?h:h.map(()=>null));
    game.r.stock=r.stock.map(()=>null);game.r.packets=r.packets.map(h=>h.map(()=>null));
    // The browser previews legal moves with the same engine; never expose the server log.
    game.r.log=[];
    game.r.undo=r.turn===seat&&r.undo?'{}':null;
    if(g.opening?.seat===seat){
      const d=playDraft(g,seat,g.opening.actions);
      if(!d.err){
        game.r.melds=d.sim.r.melds;
        game.r.mid=d.sim.r.mid;
        game.r.hands[seat]=d.advanced?[]:d.sim.r.hands[seat];
        game.r.opening={points:d.points,needed:d.needed,complete:d.points>=d.needed};
      }
    }
  }
  return game;
}
function info(g,seat,token,comments){return reply({game:projection(g,seat),seat,code:g.code,serverNow:Date.now(),...(token?{token}:{}),...(comments?{comments}:{})});}
function stamp(before,after){
  if(after.status==='playing'){
    const p=before.status==='playing'?before.r:null,r=after.r;
    if(!p||p.n!==r.n||p.turn!==r.turn||p.pk.join()!==r.pk.join()||(p.phase!=='packet'&&r.phase==='packet')||!r.tAt)r.tAt=Date.now();
  }
  return after;
}
function timerMove(g,onAction){
  let next=g;const seat=g.r.turn;
  const play=a=>{const out=B.apply(next,seat,a);if(out.err)return false;next=out.G;onAction?.(a);return true;};
  const live=()=>next.status==='playing'&&next.r.turn===seat;
  const finish=()=>{if(!play({k:'endLast'})){play({k:'undo'});play({k:'endLast'});}};
  if(next.r.phase==='packet')play({k:'choosePacket',packet:B.availablePackets(next.r)[0]});
  else if(next.r.last)finish();
  else{
    if(next.r.phase==='draw'&&!play({k:'draw',src:'stock'}))play({k:'draw',src:'pile'});
    if(live()&&next.r.last)finish();
    else if(live()&&next.r.phase==='play'){
      const discard=()=>AI.throwOrder(next,seat).some(card=>play({k:'discard',card}));
      if(!discard()&&play({k:'undo'}))discard();
    }
  }
  return next===g?null:stamp(g,next);
}
function botMove(g){
  const seat=g.r.turn,key=[g.r.n,g.r.tn,seat].join(':');
  let moves=g.botPlan?.key===key?g.botPlan.moves:[];
  if(!moves.length){
    moves=[];
    const plan=playDraft(g,seat,g.opening?.actions||[]).sim || g;
    AI.turn(plan,seat,'pro',secureRnd,a=>moves.push(a));
    if(!moves.length)timerMove(plan,a=>moves.push(a));
  }
  if(!moves.length)return null;
  const a=moves[0];
  let out=applyRoomMove(g,seat,a,true);
  if(out.err){
    const base={...g};delete base.opening;
    moves=[];timerMove(base,action=>moves.push(action));
    if(!moves.length)return null;
    out=applyRoomMove(base,seat,moves[0],true);if(out.err)return null;
  }
  const next=stamp(g,out.G);delete next.botPlan;
  if(next.r){
    delete next.r.botAt;
    // Show only public moves. Pending opening counts and cards never appear here.
    if(!next.opening)next.r.botNote={seat,label:a.k==='draw'?(a.src==='pile'?'خد الأرض':'سحب من الكومة'):a.k==='meld'?(a.to?'زوّد على فتحة':'نزّل فتحة'):a.k==='discard'?'رمى '+B.label(a.card):a.k==='endLast'?'قفل الجولة':'لعب حركة',at:Date.now()};
  }
  if(next.status==='playing'&&next.r.turn===seat&&next.r.tn===g.r.tn){
    if(moves.length>1)next.botPlan={key,moves:moves.slice(1)};
    next.r.botAt=Date.now()+(a.k==='draw'?2300:1900);
  }
  return next;
}
function resolveAction(g,seat,raw){
  const me=g.seats[seat];if(!raw||typeof raw.k!=='string'||!me)return null;
  const host=g.host===me.id;
  switch(raw.k){
    case 'start':return host?{k:'start',rnd:secureRnd}:null;
    case 'next':case 'rematch':return {k:raw.k,rnd:secureRnd};
    case 'timer':return host&&[30,60,90].includes(raw.sec)?{k:'timer',sec:raw.sec}:null;
    case 'addBot':return host&&g.status==='lobby'?{k:'addBot',level:'pro'}:null;
    case 'kick':return host&&g.status==='lobby'&&Number.isInteger(raw.seat)&&raw.seat>=0&&raw.seat<4&&g.seats[raw.seat]?.bot?{k:'kick',seat:raw.seat}:null;
    case 'sit':return Number.isInteger(raw.seat)&&raw.seat>=0&&raw.seat<4?{k:'sit',seat:raw.seat,id:me.id,name:me.name}:null;
    case 'choosePacket':return [0,1].includes(raw.packet)?{k:'choosePacket',packet:raw.packet}:null;
    case 'draw':return ['stock','pile'].includes(raw.src)?{k:'draw',src:raw.src}:null;
    case 'meld':return cards(raw.cards)&&(raw.to==null||id(raw.to))?{k:'meld',cards:raw.cards,to:raw.to??undefined}:null;
    case 'flip':return id(raw.id)?{k:'flip',id:raw.id}:null;
    case 'discard':return cards([raw.card])?{k:'discard',card:raw.card}:null;
    case 'undo':case 'endLast':case 'confirmOpening':case 'cancelOpening':return {k:raw.k};
    default:return null;
  }
}
async function body(req){
  if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')||''))throw Error('bad-request');
  const rd=req.body?.getReader();if(!rd)throw Error('bad-request');
  let size=0,chunks=[];
  for(;;){const {done,value}=await rd.read();if(done)break;size+=value.byteLength;if(size>4096){await rd.cancel();throw Error('bad-request');}chunks.push(value);}
  const b=new Uint8Array(size);let at=0;for(const ch of chunks){b.set(ch,at);at+=ch.byteLength;}
  try{const v=JSON.parse(new TextDecoder().decode(b));if(v&&typeof v==='object'&&!Array.isArray(v))return v;}catch{}
  throw Error('bad-request');
}
const pickKey=v=>typeof v==='string'&&KEY.test(v)?v:null;
const load=(db,code)=>db.prepare('SELECT rev,game,members FROM rooms WHERE code=? AND expires_at>?').bind(code,Date.now()).first();
async function writeConflict(db,code){
  const current=await load(db,code);
  return !current?missing():JSON.parse(current.game).status==='closed'?closed():stale();
}
async function save(db,g,members,rev){
  if(g.status==='over')g.rewardDay=cairoDay();
  const matchJSON=JSON.stringify(g);
  const update=db.prepare('UPDATE rooms SET rev=?,game=?,members=?,expires_at=? WHERE code=? AND rev=? AND expires_at>?').bind(g.v,matchJSON,JSON.stringify(members),Date.now()+LIFE,g.code,rev,Date.now());
  const rewards=matchRewards(db,g,matchJSON);
  if(!rewards.length)return update.run();
  return (await db.batch([update,...rewards]))[0];
}
const creationRate=new Map();
function canCreate(req){
  // Per-instance burst protection; retain only temporary buckets, not a visitor log.
  const key=req.headers.get('cf-connecting-ip');if(!key)return true;
  const now=Date.now();if(creationRate.size>512) for(const [k,v] of creationRate)if(v.until<=now)creationRate.delete(k);
  if(creationRate.size>=1024&&!creationRate.has(key))return false;
  const current=creationRate.get(key);
  if(!current||current.until<=now){creationRate.set(key,{n:1,until:now+60000});return true;}
  return ++current.n<=12;
}
async function handler(req,env){
  const u=new URL(req.url),path=u.pathname;
  if(req.method==='GET'&&(path==='/'||path==='/index.html'))return new Response(SITE_HTML,{headers:{...headers,'content-type':'text/html; charset=utf-8','content-security-policy':SITE_CSP}});
  if(!['/api/create','/api/join','/api/state','/api/action','/api/profile','/api/cosmetics','/api/comment','/api/botStart','/api/botResult'].includes(path))return err(404,'not_found','الصفحة مش موجودة.');
  if(req.method!==(path==='/api/state'||path==='/api/profile'?'GET':'POST'))return err(405,'method','الطلب ده غير متاح.');
  if(req.method==='POST'&&req.headers.get('sec-fetch-site')==='cross-site')return denied();
  const db=env.DB,v=req.method==='POST'?await body(req):{code:u.searchParams.get('code')};
  if(['/api/profile','/api/cosmetics','/api/botStart','/api/botResult'].includes(path))return economy(req,path,db,v);
  if(path==='/api/create'){
    const name=txt(v.name,16),token=pickKey(v.token);if(!name||!token)return invalid();
    if(!canCreate(req))return err(429,'rate','استنى دقيقة قبل ما تعمل ترابيزة تانية.');
    const digest=await hash(token),profile=pickKey(v.profileToken)?await hash('profile:'+v.profileToken):null;
    for(let i=0;i<3;i++){
      const code=roomCode(),host=randomId(),g=B.newGame(code,host);
      const m={[host]:digest};g.packetChoiceEnabled=v.choosePackets===true;g.matchId=randomId();g.profilePlayers=profile?{[host]:profile}:{};g.seats[0]={id:host,name};g.teamNames=[txt(v.teamNames?.[0],24),txt(v.teamNames?.[1],24)];g.timer=[30,60,90].includes(v.timer)?v.timer:60;
      const res=await db.prepare('INSERT OR IGNORE INTO rooms(code,rev,game,members,expires_at) VALUES (?,?,?,?,?)').bind(code,g.v,JSON.stringify(g),JSON.stringify(m),Date.now()+LIFE).run();
      if(res.meta.changes){
        if(secureRnd()<0.05)await db.prepare('DELETE FROM rooms WHERE code IN (SELECT code FROM rooms WHERE expires_at<? LIMIT 40)').bind(Date.now()).run().catch(()=>{});
        return info(g,0,token);
      }
    }
    return err(503,'busy','مقدرناش نعمل ترابيزة دلوقتي. جرّب تاني.');
  }
  if(typeof v.code!=='string'||!ROOM.test(v.code))return invalid();
  const joining=path==='/api/join';
  const token=joining?pickKey(v.token):(req.headers.get('authorization')||'').match(/^Bearer ([A-Za-z0-9_-]{32,128})$/)?.[1];
  if(!token)return denied();
  const digest=await hash(token);
  for(let i=0;i<(joining?4:1);i++){
    const row=await load(db,v.code);if(!row)return missing();
    const g=JSON.parse(row.game);
    if(g.status==='closed')return closed();
    const members=JSON.parse(row.members);
    const seat=g.seats.findIndex(x=>x&&members[x.id]===digest);
    if(joining){
      if(seat>=0)return info(g,seat,token);
      if(g.status!=='lobby')return err(409,'started','الماتش بدأ. مفيش دخول بعد توزيع الورق.');
      const vacant=g.seats.findIndex(x=>!x);if(vacant<0)return err(409,'full','الترابيزة كاملة.');
      const name=txt(v.name,16);if(!name)return invalid();
      const pid=randomId();g.seats[vacant]={id:pid,name};members[pid]=digest;g.v++;
      if(pickKey(v.profileToken)){g.profilePlayers??={};g.profilePlayers[pid]=await hash('profile:'+v.profileToken);}
      if((await save(db,g,members,row.rev)).meta.changes)return info(g,vacant,token);
      continue;
    }
    if(seat<0)return denied();
    if(path==='/api/comment')return writeQuickComment(db,g.code,g.seats[seat].id,g,v.id);
    if(path==='/api/state')return info(g,seat,undefined,u.searchParams.get('comments')==='1'?await readQuickComments(db,g.code):undefined);
    if(v.a?.k==='closeRoom'){
      if(g.seats[seat]?.id!==g.host)return err(403,'host_only','صاحب الترابيزة بس هو اللي يقدر يقفلها.');
      if(v.rev!==row.rev)return stale();
      // Keep a short-lived tombstone so clients receive a terminal response; drop the whole match and all member keys.
      const tombstone={code:g.code,v:row.rev+1,status:'closed'};
      const out=await db.prepare("UPDATE rooms SET rev=?,game=?,members='{}' WHERE code=? AND rev=? AND expires_at>?").bind(tombstone.v,JSON.stringify(tombstone),g.code,row.rev,Date.now()).run();
      return out.meta.changes?reply({ok:true,closed:true}):writeConflict(db,g.code);
    }
    if(v.rev!==row.rev)return stale();
    let next;
    const botTurn=g.status==='playing'&&['hard','pro'].includes(g.seats[g.r.turn]?.bot);
    const age=g.status==='playing' ? Date.now()-(g.r.tAt||Date.now()) : -1;
    const timed=!botTurn&&g.status==='playing'&&age>=(g.timer||60)*1000;
    if(v.a?.k==='botTurn'){
      if(!botTurn||Date.now()<(g.r.botAt||g.r.tAt+2000))return err(409,'early','استنى دور الكمبيوتر.');
      next=botMove(g);if(!next)return err(409,'illegal','دور الكمبيوتر لسه مخلصش.');
    }else if(v.a?.k==='expire'){
      if(!timed)return err(409,'early','وقت الدور لسه مخلصش.');
      const base={...g};delete base.opening;
      next=timerMove(base);if(!next)return err(409,'illegal','الدور محتاج حركة من اللاعب.');
    }else{
      if(timed)return err(409,'late','وقت الدور خلص.');
      const action=resolveAction(g,seat,v.a);if(!action)return invalid();
      const res=applyRoomMove(g,seat,action);if(res.err)return err(409,'illegal',res.err);
      next=stamp(g,res.G);
      if(action.k==='rematch'){next.matchId=randomId();delete next.rewardDay;}
      if(next.r){delete next.r.botNote;delete next.r.botAt;}
    }
    if(!(await save(db,next,members,row.rev)).meta.changes)return writeConflict(db,g.code);
    const newSeat=next.seats.findIndex(x=>x?.id===g.seats[seat].id);
    return info(next,newSeat);
  }
  return stale();
}
export default {async fetch(req,env){try{return await handler(req,env);}catch(e){if(e?.message==='bad-request')return invalid();console.error('Biriba request failed',e?.name);return err(503,'unavailable','الاتصال بالترابيزة وقف لحظة. جرّب تاني.');}}};
