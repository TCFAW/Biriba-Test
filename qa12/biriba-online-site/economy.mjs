const STORE=Object.freeze({
 'back-default':['back',0], 'back-royal':['back',100],
 'table-default':['table',0], 'table-midnight':['table',150],
 'frame-default':['frame',0], 'frame-gold':['frame',75],
 'avatar-default':['avatar',0],
 'avatar-king':['avatar',75], 'avatar-wizard':['avatar',75], 'avatar-pig':['avatar',75],
 'avatar-eagle':['avatar',75], 'avatar-owl':['avatar',75], 'avatar-fire':['avatar',75],
 'avatar-bio':['avatar',75], 'avatar-radiation':['avatar',75], 'avatar-joker':['avatar',75],
 'back-starter':['back',0,3], 'frame-rookie':['frame',0,5], 'table-royal':['table',0,10],
 'frame-king':['frame',0,30], 'table-emerald':['table',0,40], 'back-champion':['back',0,50], 'frame-elite':['frame',0,75], 'frame-legend':['frame',0,100],
});
const PROFILE_DEFAULT={back:'back-default',table:'table-default',frame:'frame-default',avatar:'avatar-default'};
const MAX_LEVEL=100, LEVEL_PRIZES=new Set([2,3,5,10,15,20,25,30,40,50,75,100]);
const LEVEL_XP=[0,0];
for(let i=2;i<=MAX_LEVEL;i++) LEVEL_XP[i]=LEVEL_XP[i-1]+(i<=5?100:i<=10?150:i<=20?200:i<=30?300:i<=50?350:i<=75?400:500);
const MINOR_LEVEL_XP=LEVEL_XP.filter((_,i)=>i>=2&&!LEVEL_PRIZES.has(i));
function progression(xp){
  let level=1;
  while(level<MAX_LEVEL&&xp>=LEVEL_XP[level+1])level++;
  return {level,levelXP:level<MAX_LEVEL?xp-LEVEL_XP[level]:0,nextLevelXP:level<MAX_LEVEL?LEVEL_XP[level+1]-LEVEL_XP[level]:null,maxLevel:MAX_LEVEL,
    levelBonusGold:MINOR_LEVEL_XP.filter(threshold=>threshold<=xp).length*25};
}
const CAIRO_DAYS=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'});
function cairoDay(at=Date.now()){
  const parts=Object.fromEntries(CAIRO_DAYS.formatToParts(new Date(at)).map(x=>[x.type,x.value]));
  return [parts.year,parts.month,parts.day].join('-');
}
const PROFILE_BALANCE_SQL=`WITH thresholds(xp) AS (VALUES ${MINOR_LEVEL_XP.map(x=>'('+x+')').join(',')}),
  reward AS (SELECT (SELECT COALESCE(SUM(xp),0) FROM match_rewards WHERE profile=?1)+(SELECT COALESCE(SUM(xp),0) FROM bot_matches WHERE profile=?1) AS xp,
    (SELECT COALESCE(SUM(gold),0) FROM match_rewards WHERE profile=?1)+(SELECT COALESCE(SUM(gold),0) FROM bot_matches WHERE profile=?1) AS base)
  SELECT xp,base+(SELECT COUNT(*)*25 FROM thresholds WHERE thresholds.xp<=reward.xp)
  +(SELECT COALESCE(SUM(gold),0) FROM daily_win_rewards WHERE profile=?1)
  -(SELECT COALESCE(SUM(gold),0) FROM purchases WHERE profile=?1) AS gold FROM reward`;
async function profileView(db,profile){
  const [balances,bought,shown,daily]=await Promise.all([
    db.prepare(PROFILE_BALANCE_SQL).bind(profile).first(),
    db.prepare('SELECT item FROM purchases WHERE profile=?').bind(profile).all(),
    db.prepare('SELECT category,item FROM equipped WHERE profile=?').bind(profile).all(),
    db.prepare('SELECT 1 FROM daily_win_rewards WHERE profile=? AND day=?').bind(profile,cairoDay()).first(),
  ]);
  const xp=balances.xp||0,state=progression(xp);
  const milestones=Object.entries(STORE).filter(([,item])=>item[2]&&state.level>=item[2]).map(([id])=>id);
  return {xp,...state,gold:balances.gold||0,gems:0,dailyWinClaimed:!!daily,owned:[...new Set([...bought.results.map(x=>x.item),...milestones])],equipped:{...PROFILE_DEFAULT,...Object.fromEntries(shown.results.map(x=>[x.category,x.item]))}};
}
// Games against the computer run on the phone, so the server cannot see them. They pay less than
// online matches, only once per ticket, only after a real match length, and only a few times a day.
const BOT_REWARD={easy:[20,10,5,3],medium:[30,15,10,4],hard:[40,20,15,5],pro:[50,25,20,6]}; // win xp, win gold, loss xp, loss gold
const BOT_MIN_MS=3*60*1000, BOT_MAX_MS=24*60*60*1000, BOT_DAILY=10, BOT_STARTS_DAILY=60;
async function botMatch(db,path,profile,v){
  const now=Date.now();
  if(path==='/api/botStart'){
    const level=Object.hasOwn(BOT_REWARD,v.level)?v.level:null;if(!level)return invalid();
    const opened=await db.prepare('SELECT COUNT(*) AS n FROM bot_matches WHERE profile=? AND started_at>?').bind(profile,now-24*60*60*1000).first();
    if((opened?.n||0)>=BOT_STARTS_DAILY)return err(429,'rate','استنى شوية قبل ماتش تاني.');
    const match=randomId();
    await db.prepare('INSERT INTO bot_matches(profile,match,level,started_at) VALUES (?,?,?,?)').bind(profile,match,level,now).run();
    if(secureRnd()<0.05)await db.prepare('DELETE FROM bot_matches WHERE claimed_at IS NULL AND started_at<?').bind(now-BOT_MAX_MS).run().catch(()=>{});
    return reply({match});
  }
  if(typeof v.match!=='string'||!/^[0-9a-f]{24}$/.test(v.match)||typeof v.win!=='boolean')return invalid();
  const row=await db.prepare('SELECT level,started_at,claimed_at FROM bot_matches WHERE profile=? AND match=?').bind(profile,v.match).first();
  if(!row||row.claimed_at!=null||now-row.started_at>BOT_MAX_MS)return err(404,'no_match','الماتش ده مش متسجل.');
  if(now-row.started_at<BOT_MIN_MS)return err(409,'too_fast','الماتش ده كان أقصر من إنه ياخد جايزة.');
  const [wx,wg,lx,lg]=BOT_REWARD[row.level],xp=v.win?wx:lx,gold=v.win?wg:lg,day=cairoDay(now);
  const res=await db.prepare('UPDATE bot_matches SET claimed_at=?1,day=?2,xp=?3,gold=?4 WHERE profile=?5 AND match=?6 AND claimed_at IS NULL AND (SELECT COUNT(*) FROM bot_matches WHERE profile=?5 AND day=?2)<?7')
    .bind(now,day,xp,gold,profile,v.match,BOT_DAILY).run();
  if(!res.meta.changes)return err(429,'daily_cap','خدت أقصى جوايز ماتشات الكمبيوتر النهارده. كمّل أونلاين!');
  return reply({reward:{xp,gold},profile:await profileView(db,profile)});
}
async function economy(req,path,db,v){
  const token=(req.headers.get('authorization')||'').match(/^Bearer ([A-Za-z0-9_-]{32,128})$/)?.[1];
  if(!token)return denied();
  const profile=await hash('profile:'+token);
  if(path==='/api/profile')return reply(await profileView(db,profile));
  if(path==='/api/botStart'||path==='/api/botResult')return botMatch(db,path,profile,v);
  if(typeof v.id!=='string'||!Object.hasOwn(STORE,v.id)||!['buy','equip'].includes(v.action))return invalid();
  const [category,price,unlockLevel]=STORE[v.id];
  if(unlockLevel){
    const balance=await db.prepare(PROFILE_BALANCE_SQL).bind(profile).first();
    if((balance?.xp||0)<LEVEL_XP[unlockLevel])return err(403,'level_locked','الشكل ده لسه مقفول على مستواك.');
  }
  if(v.action==='buy'){
    if(price){
      await db.prepare('INSERT OR IGNORE INTO purchases(profile,item,gold) SELECT ?1,?2,?3 WHERE (SELECT gold FROM ('+PROFILE_BALANCE_SQL+')) >= ?3').bind(profile,v.id,price).run();
      if(!await db.prepare('SELECT 1 FROM purchases WHERE profile=? AND item=?').bind(profile,v.id).first())return err(409,'insufficient_gold','الدهب مش كفاية.');
    }
  }else{
    if(price&&!await db.prepare('SELECT 1 FROM purchases WHERE profile=? AND item=?').bind(profile,v.id).first())return err(403,'not_owned','اشتري الشكل الأول.');
    await db.prepare('INSERT INTO equipped(profile,category,item) VALUES (?,?,?) ON CONFLICT(profile,category) DO UPDATE SET item=excluded.item').bind(profile,category,v.id).run();
  }
  return reply(await profileView(db,profile));
}
function matchRewards(db,g,matchJSON){
  if(g.status!=='over'||!g.matchId||!(g.winner===0||g.winner===1)||!g.hist.length)return [];
  const active=new Map();
  g.seats.forEach((seat,i)=>{
    const p=g.profilePlayers?.[seat?.id];
    if(p&&!seat.bot&&!active.has(p))active.set(p,i%2===g.winner);
  });
  if(active.size<2)return [];
  const day=g.rewardDay;
  return [...active].flatMap(([p,w])=>{
    const award=db.prepare('INSERT OR IGNORE INTO match_rewards(profile,match,xp,gold) SELECT ?,?,?,? WHERE EXISTS (SELECT 1 FROM rooms WHERE code=? AND rev=? AND game=?)').bind(p,g.matchId,w?100:40,w?50:15,g.code,g.v,matchJSON);
    if(!w)return [award];
    // Day and match are each unique per profile, so a retried result cannot create a second bonus after midnight.
    const daily=db.prepare('INSERT OR IGNORE INTO daily_win_rewards(profile,day,match,gold) SELECT ?,?,?,25 WHERE EXISTS (SELECT 1 FROM rooms WHERE code=? AND rev=? AND game=?)').bind(p,day,g.matchId,g.code,g.v,matchJSON);
    return [award,daily];
  });
}
