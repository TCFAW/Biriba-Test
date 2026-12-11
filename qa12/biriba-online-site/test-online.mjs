import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import worker from './dist/server/index.js';
const sql=new DatabaseSync(':memory:');
for(const f of ['0000_rooms.sql','0001_room_expiry.sql','0002_match_rewards.sql','0003_purchases.sql','0004_equipped.sql','0005_quick_comments.sql','0006_daily_win_rewards.sql','0007_bot_matches.sql'])sql.exec(readFileSync('drizzle/'+f,'utf8'));
const DB={prepare(q){return {bind(...p){return {first:async()=>sql.prepare(q).get(...p)??null,run:async()=>({meta:sql.prepare(q).run(...p)}),all:async()=>({results:sql.prepare(q).all(...p)})};}}},async batch(stmts){sql.exec('BEGIN');try{const out=[];for(const st of stmts)out.push(await st.run());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};
const token=i=>String(i).padStart(64,'0');
async function req(path, json, key) {
  const headers={};if(key) headers.authorization='Bearer '+key;
  if(json)headers['content-type']='application/json';
  const r=await worker.fetch(new Request('https://example.test'+path,{method:json?'POST':'GET',headers,body:json?JSON.stringify(json):undefined}),{DB});
  return {status:r.status,data:await r.json()};
}
const host=await req('/api/create',{name:'منصور',timer:30,teamNames:['بحري','محرم بك'],token:token(1)});
assert.equal(host.status,200);
const {code}=host.data;
assert.match(code,/^[0-9A-HJKMNP-TV-Z]{16}$/);
assert.equal((await req('/api/state?code='+code)).status,403);
assert.equal((await req('/api/state?code='+code,null,token(99))).status,403);
const users=[host.data,...await Promise.all([2,3,4].map(async i=>{
  const out=await req('/api/join',{code,name:'Player '+i,token:token(i)});assert.equal(out.status,200);return out.data;
}))].sort((a,b)=>a.seat-b.seat);
assert.deepEqual(users.map(u=>u.seat),[0,1,2,3]);
assert.equal((await req('/api/join',{code,name:'Player 5',token:token(5)})).status,409);
assert.equal((await req('/api/join',{code,name:'rejoin',token:users[2].token})).data.seat,2);
const state=i=>req('/api/state?code='+code,null,users[i].token);
const move=(i,rev,a)=>req('/api/action',{code,rev,a},users[i].token);
let g=(await state(0)).data.game;
assert.equal((await move(1,g.v,{k:'start'})).status,400);
g=(await move(0,g.v,{k:'start'})).data.game;
assert.equal(g.status,'playing');assert.equal(g.timer,30);
for(let i=0;i<4;i++){
 const s=(await state(i)).data.game;
 assert.equal(s.r.hands[i].length,11);
 assert(s.r.hands[i].every(Number.isInteger));
 s.r.hands.forEach((h,j)=>{if(j!==i)assert(h.every(x=>x===null))});
 assert(s.r.stock.every(x=>x===null));
 assert(s.r.packets.flat().every(x=>x===null));
 assert.equal(s.r.undo,null);
}
const first=g.r.turn;
assert.equal((await move(first,g.v,{k:'expire'})).status,409);
assert.equal((await move((first+1)%4,g.v,{k:'draw',src:'stock'})).status,409);
const results=await Promise.all([move(first,g.v,{k:'draw',src:'stock'}),move(first,g.v,{k:'draw',src:'stock'})]);
assert.deepEqual(results.map(x=>x.status).sort(),[200,409]);
g=results.find(x=>x.status===200).data.game;
assert.equal(g.r.hands[first].length,12);
assert.equal(g.r.undo,'{}');
const clientScript=[...readFileSync('browser/index.html','utf8').matchAll(/<script>([\s\S]*?)<\/script>/g)].map(x=>x[1]).find(x=>x.includes('const B ='));
const clientEngine=vm.runInNewContext(clientScript+'\nB');
assert.deepEqual(g.r.log,[]);
assert.equal(clientEngine.apply(g,first,{k:'discard',card:g.r.hands[first][0]}).err,undefined);

assert.equal((await state((first+1)%4)).data.game.r.undo,null);
const raw=JSON.parse(sql.prepare('select game from rooms where code=?').get(code).game);
raw.r.tAt=Date.now()-31000;
sql.prepare('update rooms set game=? where code=?').run(JSON.stringify(raw),code);
const done=await move((first+1)%4,g.v,{k:'expire'});assert.equal(done.status,200);g=done.data.game;assert.notEqual(g.r.turn,first);
let actions=2;
while(g.status==='playing'&&actions<250){
 const i=g.r.turn,r=(await state(i)).data.game.r;
 const a=r.last?{k:'endLast'}:r.phase==='draw'?{k:'draw',src:'stock'}:{k:'discard',card:r.hands[i][0]};
 const m=await move(i,g.v,a);assert.equal(m.status,200,JSON.stringify(m.data));g=m.data.game;actions++;
}
assert.equal(g.status,'roundEnd');
assert.match((await state(2)).data.game.r.res.teams[0].items[0][0],/بيريبا/);
console.log('PASS: online setup, four independent seats, reconnect, hidden cards, same-revision race, expiry, full round and scoring:',actions,'moves');

const own2=(await req('/api/create',{name:'مضيف',token:token(10),timer:60})).data;
const invite2=own2.code;
const guest2=(await req('/api/join',{code:invite2,name:'صاحب',token:token(11)})).data;
let g2=guest2.game;
const a2=(tok,rev,a)=>req('/api/action',{code:invite2,rev,a},tok);
assert.equal((await a2(guest2.token,g2.v,{k:'addBot'})).status,400);
assert.equal((await a2(own2.token,g2.v,{k:'kick',seat:1})).status,400);
g2=(await a2(own2.token,g2.v,{k:'addBot',level:'easy'})).data.game;
assert.equal(g2.seats[2].bot,'pro');
assert.equal((await a2(guest2.token,g2.v,{k:'kick',seat:2})).status,400);
g2=(await a2(own2.token,g2.v,{k:'kick',seat:2})).data.game;
assert.equal(g2.seats[2],null);
for(let j=0;j<2;j++)g2=(await a2(own2.token,g2.v,{k:'addBot'})).data.game;
assert.equal(g2.seats.filter(p=>p?.bot==='pro').length,2);
g2=(await a2(own2.token,g2.v,{k:'start'})).data.game;
assert.equal(g2.status,'playing');
assert.equal((await a2(own2.token,g2.v,{k:'addBot'})).status,400);
assert.equal((await a2(guest2.token,g2.v,{k:'botTurn'})).status,409);
let botTurns=0;
for(let j=0;g2.status==='playing'&&j<220;j++){
  const seat=g2.r.turn;
  if(g2.seats[seat].bot){
    const current=JSON.parse(sql.prepare('select game from rooms where code=?').get(invite2).game);
    current.r.tAt=Date.now()-2500;current.r.botAt=Date.now()-20;sql.prepare('update rooms set game=? where code=?').run(JSON.stringify(current),invite2);
    const rr=await Promise.all([a2(guest2.token,g2.v,{k:'botTurn'}),a2(own2.token,g2.v,{k:'botTurn'})]);
    assert.deepEqual(rr.map(x=>x.status).sort(),[200,409]);
    const dto=rr.find(x=>x.status===200).data;g2=dto.game;
    assert(g2.r.hands[seat].every(x=>x===null));botTurns++;
  }else{
    const tok=seat===0?own2.token:guest2.token;
    const current=(await req('/api/state?code='+invite2,null,tok)).data.game;
    const a=g2.r.last?{k:'endLast'}:g2.r.phase==='draw'?{k:'draw',src:'stock'}:{k:'discard',card:current.r.hands[seat][0]};
    const m=await a2(tok,g2.v,a);assert.equal(m.status,200,JSON.stringify(m.data));g2=m.data.game;
  }
}
assert.notEqual(g2.status,'playing');
assert(botTurns>3);
console.log('PASS: host-only add/remove, hard level, privacy, double-trigger CAS, mixed round:',botTurns,'bot turns');
const oh=(await req('/api/create',{name:'مضيف',token:token(20),timer:90})).data;
const oc=oh.code,og=(await req('/api/join',{code:oc,name:'خصم',token:token(21)})).data;
const ot=(await req('/api/join',{code:oc,name:'زميل',token:token(22)})).data;
const oo=(await req('/api/join',{code:oc,name:'خصم تاني',token:token(23)})).data;
const oa=(rev,a,key=oh.token)=>req('/api/action',{code:oc,rev,a},key);
const ost=key=>req('/api/state?code='+oc,null,key);
let ob=(await oa(oo.game.v,{k:'start'})).data.game;
let seed=JSON.parse(sql.prepare('SELECT game FROM rooms WHERE code=?').get(oc).game);
seed.r.phase='play';seed.r.turn=0;seed.r.need[0]=90;seed.r.hands[0]=[7,8,9,10,11,12,20,21,22,31,36,45];
sql.prepare('UPDATE rooms SET game=? WHERE code=?').run(JSON.stringify(seed),oc);
const opening=(cards, to)=>oa(ob.v,{k:'meld',cards,...(to?{to}:{})});
ob=(await opening([7,8,9])).data.game;
assert.equal(ob.r.opening.points,30);assert.equal(ob.r.opening.complete,false);
assert.equal((await oa(ob.v,{k:'confirmOpening'})).status,409);
assert.equal((await oa(ob.v,{k:'discard',card:31})).status,409);
for(const other of [og,ot,oo]){
 const hidden=(await ost(other.token)).data.game;
 assert.deepEqual(hidden.r.melds[0],[]);
 assert.equal(hidden.r.hands[0].length,12);
 assert.equal(hidden.r.opening,undefined);
 assert.equal(hidden.opening,undefined);
}
ob=(await oa(ob.v,{k:'cancelOpening'})).data.game;
assert.equal(ob.r.hands[0].length,12);
assert.equal(ob.r.opening,undefined);
ob=(await opening([7,8,9])).data.game;
ob=(await opening([10,11,12])).data.game;
ob=(await opening([20,21,22])).data.game;
assert.equal(ob.r.opening.points,90);
assert.equal(ob.r.opening.complete,true);
assert.deepEqual((await ost(ot.token)).data.game.r.melds[0],[]);
ob=(await oa(ob.v,{k:'confirmOpening'})).data.game;
assert.equal(ob.r.opening,undefined);
assert.equal(ob.r.undo,null);
assert.equal((await ost(ot.token)).data.game.r.melds[0].length,3);
assert.equal((await ost(og.token)).data.game.r.hands[0].length,3);
assert.equal((await oa(ob.v,{k:'discard',card:31})).status,200);
console.log('PASS: 30-point draft hidden from teammate/opponents, cancel, 90-point private draft, explicit publish and discard');
const ph=(await req('/api/create',{name:'مضيف دهب',token:token(31),profileToken:token(41)})).data;
const pg=(await req('/api/join',{code:ph.code,name:'ضيف دهب',token:token(32),profileToken:token(42)})).data;
const pa=(r,a,k=ph.token)=>req('/api/action',{code:ph.code,rev:r,a},k);
let pr=(await pa(pg.game.v,{k:'addBot'})).data.game;
pr=(await pa(pr.v,{k:'addBot'})).data.game;
pr=(await pa(pr.v,{k:'start'})).data.game;
let finale=JSON.parse(sql.prepare('SELECT game FROM rooms WHERE code=?').get(ph.code).game);
finale.r.stock=[];finale.r.phase='play';finale.r.turn=0;finale.r.need=[0,0];
finale.r.hands[0]=[47,48];finale.noBir=[0,2];
finale.r.melds[0]=[{id:1,t:'r',s:0,lo:1,w:-1,c:[0,1,2,3,4,5,6]}];
sql.prepare('UPDATE rooms SET game=? WHERE code=?').run(JSON.stringify(finale),ph.code);
const win=await pa(pr.v,{k:'discard',card:47});
assert.equal(win.status,200);assert.equal(win.data.game.status,'over');
assert.equal(win.data.game.winner,0);assert.equal(win.data.game.matchId,undefined);
assert.equal((await pa(pr.v,{k:'discard',card:47})).status,409);
const afterWin=(await req('/api/profile',null,token(41))).data;
const afterLoss=(await req('/api/profile',null,token(42))).data;
assert.deepEqual([afterWin.xp,afterWin.level,afterWin.gold,afterWin.gems],[100,2,75,0]);
assert.deepEqual([afterLoss.xp,afterLoss.level,afterLoss.gold],[40,1,15]);
assert.equal((await req('/api/cosmetics',{action:'buy',id:'back-royal'},token(41))).status,409);
assert.equal((await req('/api/cosmetics',{action:'equip',id:'back-royal'},token(41))).status,403);
const winnerProfile=JSON.parse(sql.prepare('SELECT game FROM rooms WHERE code=?').get(ph.code).game).profilePlayers[ph.game.seats[0].id];
sql.prepare('INSERT INTO match_rewards VALUES(?,?,?,?)').run(winnerProfile,'second-test',0,75);
const buy=await Promise.all([req('/api/cosmetics',{action:'buy',id:'back-royal'},token(41)),req('/api/cosmetics',{action:'buy',id:'frame-gold'},token(41))]);
assert.deepEqual(buy.map(x=>x.status).sort(),[200,409]);
const bought=buy.find(x=>x.status===200).data.owned[0];
const repeat=(await req('/api/cosmetics',{action:'buy',id:bought},token(41))).data;
assert.equal(repeat.gold,150-(bought==='back-royal'?100:75));
const eq=(await req('/api/cosmetics',{action:'equip',id:bought},token(41))).data;
assert(Object.values(eq.equipped).includes(bought));
console.log('PASS: match awards exactly once, levels, shop balance, ownership, concurrent spending and equipping');

const closeOwner=(await req('/api/create',{name:'مضيف القفل',token:token(51),profileToken:token(61)})).data;
const closeGuest=(await req('/api/join',{code:closeOwner.code,name:'ضيف القفل',token:token(52),profileToken:token(62)})).data;
const closeAct=(rev,a,key=closeOwner.token)=>req('/api/action',{code:closeOwner.code,rev,a},key);
let closeGame=(await closeAct(closeGuest.game.v,{k:'addBot'})).data.game;
closeGame=(await closeAct(closeGame.v,{k:'addBot'})).data.game;
closeGame=(await closeAct(closeGame.v,{k:'start'})).data.game;
assert.equal((await req('/api/join',{code:closeOwner.code,token:token(53),name:'ضيف تاني'})).data.error,'started');
assert.equal((await closeAct(closeGame.v,{k:'closeRoom'},token(53))).status,403);
const guestClose=await closeAct(closeGame.v,{k:'closeRoom'},closeGuest.token);
assert.equal(guestClose.status,403);assert.equal(guestClose.data.error,'host_only');
assert.equal((await closeAct(closeGame.v-1,{k:'closeRoom'})).data.error,'stale');
const closeRaw=JSON.parse(sql.prepare('SELECT game FROM rooms WHERE code=?').get(closeOwner.code).game);
closeRaw.r.turn=2;closeRaw.r.botAt=Date.now()-100;
sql.prepare('UPDATE rooms SET game=? WHERE code=?').run(JSON.stringify(closeRaw),closeOwner.code);
const closeResults=await Promise.all([closeAct(closeGame.v,{k:'closeRoom'}),closeAct(closeGame.v,{k:'closeRoom'})]);
assert.deepEqual(closeResults.map(x=>x.status).sort(),[200,410]);
assert.deepEqual(closeResults.find(x=>x.status===200).data,{ok:true,closed:true});
for(const request of [req('/api/state?code='+closeOwner.code,null,closeGuest.token),req('/api/join',{code:closeOwner.code,name:'راجع',token:closeGuest.token}),req('/api/join',{code:closeOwner.code,name:'ضيف جديد',token:token(53)}),closeAct(closeGame.v,{k:'botTurn'}),closeAct(closeGame.v,{k:'expire'}),closeAct(closeGame.v,{k:'rematch'}),closeAct(closeGame.v,{k:'closeRoom'})]){
  const res=await request;assert.equal(res.status,410);assert.equal(res.data.error,'expired');assert.equal(res.data.closed,true);assert.equal(res.data.game,undefined);
}
const tombstone=sql.prepare('SELECT rev,game,members FROM rooms WHERE code=?').get(closeOwner.code);
assert.equal(tombstone.rev,closeGame.v+1);assert.equal(tombstone.members,'{}');
assert.deepEqual(JSON.parse(tombstone.game),{code:closeOwner.code,v:closeGame.v+1,status:'closed'});
assert.equal((await req('/api/profile',null,token(61))).data.xp,0);
assert.equal((await req('/api/profile',null,token(62))).data.xp,0);
console.log('PASS: host-only concurrent closure, stale retry, terminal joins/reconnect, frozen bots/expiry and no rewards');

const quick=(id,key=oh.token)=>req('/api/comment',{id,code:oc},key);
assert.equal((await quick('<script>')).status,400);
assert.equal((await quick('focus',token(999))).status,403);
const priorRev=(await ost(oh.token)).data.game.v;
assert.equal((await quick('triples')).status,200);
assert.equal((await quick('discard')).status,429);
assert.equal((await quick('focus',ot.token)).status,200);
const messages=await req('/api/state?code='+oc+'&comments=1',null,og.token);
assert.equal(messages.data.game.v,priorRev);
assert.deepEqual(messages.data.comments.map(x=>x.id).sort(),['focus','triples']);
assert.ok(messages.data.game.r.hands[0].every(x=>x===null));
console.log('PASS: fixed quick comments authenticated, throttled, delivered to others, leave game revision unchanged');

const rawEngine=readFileSync('browser/index.html','utf8');
const opener=readFileSync('opening.mjs','utf8')+readFileSync('local-opening.js','utf8');
const local=vm.runInNewContext([...rawEngine.matchAll(/<script>([\s\S]*?)<\/script>/g)]
 .map(x=>x[1]).find(x=>x.includes('const B ='))+'\n'+opener+'\n({moveLocalWithOpening,durableLocalGame})');
const fixture=JSON.parse(JSON.stringify(seed));fixture.r.melds[0]=[];fixture.r.phase='play';fixture.r.turn=0;fixture.r.startMelds=0;
const privateLocal=local.moveLocalWithOpening(fixture,0,{k:'meld',cards:[7,8,9]}).G;
assert.equal(privateLocal.r.opening.points,30);
assert.equal(privateLocal.r.opening.complete,false);
assert.equal(privateLocal.r.hands[0].length,9);
assert.equal(local.durableLocalGame(privateLocal).r.hands[0].length,12);
assert.equal(local.durableLocalGame(privateLocal).r.melds[0].length,0);
assert.ok(local.moveLocalWithOpening(privateLocal,0,{k:'confirmOpening'}).err);
const restored=local.moveLocalWithOpening(privateLocal,0,{k:'cancelOpening'}).G;
assert.equal(restored.r.hands[0].length,12);assert.equal(restored.r.melds[0].length,0);
assert.equal(restored.r.tAt,fixture.r.tAt);
console.log('PASS: local 30/90 can be cancelled immediately; all cards return without waiting for clock');

const avatarToken=token(71), otherAvatarToken=token(72), spareAvatarToken=token(73);
const avatarIds=['avatar-king','avatar-wizard','avatar-pig','avatar-eagle','avatar-owl','avatar-fire','avatar-bio','avatar-radiation','avatar-joker'];
const avatarProfile=(key=avatarToken)=>req('/api/profile',null,key);
const avatarAction=(action,id,key=avatarToken)=>req('/api/cosmetics',{action,id},key);
let avatar=await avatarProfile();
assert.equal(avatar.data.equipped.avatar,'avatar-default');
assert.deepEqual(avatar.data.owned,[]);assert.equal(avatar.data.gold,0);
assert.equal((await avatarAction('equip','avatar-king')).status,403);
assert.equal((await avatarAction('buy','avatar-king')).status,409);
assert.equal((await avatarAction('buy','avatar-sun')).status,400);
assert.equal((await avatarAction('equip','avatar-default')).status,200);
const avatarHash=async key=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('profile:'+key))),x=>x.toString(16).padStart(2,'0')).join('');
sql.prepare('INSERT INTO match_rewards VALUES(?,?,?,?)').run(await avatarHash(avatarToken),'avatars-test',0,75*avatarIds.length);
for(let i=0;i<avatarIds.length;i++){
  const id=avatarIds[i];
  const buy=await avatarAction('buy',id);
  assert.equal(buy.status,200);assert.equal(buy.data.gold,(avatarIds.length-i-1)*75);
  assert.ok(buy.data.owned.includes(id));
  assert.equal((await avatarAction('equip',id)).data.equipped.avatar,id);
  assert.equal((await avatarAction('equip',id,otherAvatarToken)).status,403);
}
avatar=await avatarProfile();
assert.deepEqual(avatar.data.equipped,{back:'back-default',table:'table-default',frame:'frame-default',avatar:'avatar-joker'});
assert.deepEqual(avatar.data.owned.slice().sort(),avatarIds.slice().sort());
assert.equal((await avatarAction('buy','avatar-joker')).data.gold,0);
assert.equal((await avatarAction('equip','avatar-default')).data.equipped.avatar,'avatar-default');
sql.prepare('INSERT INTO match_rewards VALUES(?,?,?,?)').run(await avatarHash(spareAvatarToken),'avatar-race',0,75);
const avatarRace=await Promise.all([avatarAction('buy','avatar-fire',spareAvatarToken),avatarAction('buy','avatar-bio',spareAvatarToken)]);
assert.deepEqual(avatarRace.map(x=>x.status).sort(),[200,409]);
assert.equal((await avatarProfile(spareAvatarToken)).data.gold,0);
console.log('PASS: nine 75-gold avatars, free default, unknown/unowned rejection, idempotent and concurrent spending');

const paceToken=token(81),paceKey=await avatarHash(paceToken);
const grantXP=(key,match,xp)=>sql.prepare('INSERT INTO match_rewards VALUES(?,?,?,?)').run(key,match,xp,0);
for(const [xp,level,inside,next] of [[0,1,0,100],[99,1,99,100],[100,2,0,100],[400,5,0,150],[1150,10,0,200],[3150,20,0,300],[6150,30,0,350],[13150,50,0,400],[23150,75,0,500],[35649,99,499,500],[35650,100,0,null],[40000,100,0,null]]){
  sql.prepare('DELETE FROM match_rewards WHERE profile=?').run(paceKey);
  grantXP(paceKey,'pace-test',xp);
  const pf=(await avatarProfile(paceToken)).data;
  assert.deepEqual([pf.level,pf.levelXP,pf.nextLevelXP,pf.maxLevel],[level,inside,next,100]);
}
const earnedCap=(await avatarProfile(paceToken)).data;
assert.equal(earnedCap.gold,87*25);
const unlocks=[['back-starter',200],['frame-rookie',400],['table-royal',1150],['frame-king',6150],['table-emerald',9650],['back-champion',13150],['frame-elite',23150],['frame-legend',35650]];
for(const [cosmetic,xp] of unlocks){
  sql.prepare('DELETE FROM match_rewards WHERE profile=?').run(paceKey);
  grantXP(paceKey,'locked-test',xp-1);
  assert.equal((await avatarAction('buy',cosmetic,paceToken)).data.error,'level_locked');
  assert.equal((await avatarAction('equip',cosmetic,paceToken)).status,403);
  grantXP(paceKey,'last-xp',1);
  const eligible=(await avatarProfile(paceToken)).data;
  assert.ok(eligible.owned.includes(cosmetic));
  const equip=await avatarAction('equip',cosmetic,paceToken);
  assert.equal(equip.status,200);assert.equal(equip.data.gold,eligible.gold);
}
const commentKey=await avatarHash(paceToken);
const commentG=JSON.parse(sql.prepare('SELECT game FROM rooms WHERE code=?').get(oc).game);
commentG.profilePlayers={[commentG.seats[0].id]:commentKey};
sql.prepare('UPDATE rooms SET game=? WHERE code=?').run(JSON.stringify(commentG),oc);
sql.prepare('DELETE FROM match_rewards WHERE profile=?').run(commentKey);
assert.equal((await quick('rookie')).data.error,'level_locked');
grantXP(commentKey,'rookie-comment',100);
sql.prepare('DELETE FROM quick_comments WHERE room=?').run(oc);
assert.equal((await quick('rookie')).status,200);
assert.equal((await quick('pure')).data.error,'level_locked');
grantXP(commentKey,'pure-comment',2050);
sql.prepare('DELETE FROM quick_comments WHERE room=?').run(oc);
assert.equal((await quick('pure')).status,200);
console.log('PASS: XP band boundaries and cap, earned gold, eight level-gated cosmetics and authenticated comments');

const winDayToken=token(82),loseDayToken=token(83),realDateNow=Date.now;
try{
  let dayRooms=0;
  const finishDaily=async stamp=>{
    Date.now=()=>Date.parse(stamp);
    const roomToken=token(90+2*dayRooms++), guestToken=token(89+2*dayRooms);
    const owner=(await req('/api/create',{name:'daily host',token:roomToken,profileToken:winDayToken})).data;
    const guest=(await req('/api/join',{code:owner.code,name:'daily guest',token:guestToken,profileToken:loseDayToken})).data;
    const act=(rev,a)=>req('/api/action',{code:owner.code,rev,a},roomToken);
    let match=(await act(guest.game.v,{k:'addBot'})).data.game;
    match=(await act(match.v,{k:'addBot'})).data.game;
    match=(await act(match.v,{k:'start'})).data.game;
    const end=JSON.parse(sql.prepare('SELECT game FROM rooms WHERE code=?').get(owner.code).game);
    end.r.stock=[];end.r.phase='play';end.r.turn=0;end.r.need=[0,0];
    end.r.hands[0]=[47,48];end.noBir=[0,2];
    end.r.melds[0]=[{id:1,t:'r',s:0,lo:1,w:-1,c:[0,1,2,3,4,5,6]}];
    sql.prepare('UPDATE rooms SET game=? WHERE code=?').run(JSON.stringify(end),owner.code);
    const won=await act(match.v,{k:'discard',card:47});
    assert.equal(won.data.game.status,'over');assert.equal(won.data.game.rewardDay,undefined);
    return (await avatarProfile(winDayToken)).data;
  };
  const a=await finishDaily('2026-12-09T21:56:00.000Z');
  assert.deepEqual([a.xp,a.gold,a.dailyWinClaimed],[100,75,true]);
  const b=await finishDaily('2026-12-09T21:59:00.000Z');
  assert.deepEqual([b.xp,b.gold,b.dailyWinClaimed],[200,125,true]);
  const c=await finishDaily('2026-12-09T22:01:00.000Z');
  assert.deepEqual([c.xp,c.gold,c.dailyWinClaimed],[300,225,true]); // 75 match/daily + 25 reaching minor level 4
  const loser=(await avatarProfile(loseDayToken)).data;
  assert.deepEqual([loser.xp,loser.gold,loser.dailyWinClaimed],[120,45,false]);
  assert.deepEqual(sql.prepare('SELECT day FROM daily_win_rewards WHERE profile=? ORDER BY day').all(await avatarHash(winDayToken)).map(row=>row.day),['2026-12-09','2026-12-10']);
}finally{Date.now=realDateNow;}
console.log('PASS: loss gold, one first-win prize per Cairo day, day rollover, and no level-bonus duplication');

const handSource=readFileSync('browser/index.html','utf8').match(/function splitHandRows\(hand\) \{[^}]+\}/)?.[0];
assert.ok(handSource);
const splitHandRows=vm.runInNewContext(handSource+'; splitHandRows');
for(const [n,sizes] of [[0,[0]],[9,[9]],[10,[10]],[11,[6,5]],[12,[6,6]],[20,[10,10]],[21,[11,10]],[37,[19,18]]]){
 const hand=Array.from({length:n},(_,i)=>i);
 const fan=splitHandRows(hand);
 assert.deepEqual(Array.from(fan,a=>a.length),sizes);
 assert.deepEqual(Array.from(fan.flat()),hand);
}
console.log('PASS: second hand row starts at 11, balances both rows and keeps every card in order');
{
  // Games against the computer: smaller rewards, one claim per ticket, minimum length, daily cap.
  const bot=token(91),other=token(92),realNow=Date.now;let clock=Date.parse('2026-12-11T10:00:00Z');
  try{
    Date.now=()=>clock;
    const start=async(level='pro',key=bot)=>(await req('/api/botStart',{level},key)).data.match;
    assert.equal((await req('/api/botStart',{level:'pro'})).status,403);
    assert.equal((await req('/api/botStart',{level:'godlike'},bot)).status,400);
    let m=await start();
    assert.match(m,/^[0-9a-f]{24}$/);
    assert.equal((await req('/api/botResult',{match:m,win:true},bot)).data.error,'too_fast');
    clock+=3*60*1000;
    assert.equal((await req('/api/botResult',{match:m,win:true},other)).status,404); // someone else's ticket
    const won=(await req('/api/botResult',{match:m,win:true},bot)).data;
    assert.deepEqual(won.reward,{xp:50,gold:25});
    assert.equal(won.profile.xp,50);assert.equal(won.profile.gold,25);
    assert.equal((await req('/api/botResult',{match:m,win:true},bot)).status,404); // paid once
    m=await start('easy');clock+=3*60*1000;
    assert.deepEqual((await req('/api/botResult',{match:m,win:false},bot)).data.reward,{xp:5,gold:3});
    for(let i=2;i<10;i++){m=await start('medium');clock+=3*60*1000;assert.equal((await req('/api/botResult',{match:m,win:true},bot)).status,200);}
    m=await start('pro');clock+=3*60*1000;
    assert.equal((await req('/api/botResult',{match:m,win:true},bot)).data.error,'daily_cap');
    const p=(await req('/api/profile',null,bot)).data;
    assert.equal(p.xp,50+5+8*30);assert.equal(p.gold,25+3+8*15+p.levelBonusGold);
    clock+=24*60*60*1000;
    m=await start('hard');clock+=3*60*1000;
    assert.deepEqual((await req('/api/botResult',{match:m,win:true},bot)).data.reward,{xp:40,gold:20}); // new Cairo day
  }finally{Date.now=realNow;}
  console.log('PASS: computer matches pay less, once per ticket, after three minutes, up to ten a day, and add to XP and gold');
}
