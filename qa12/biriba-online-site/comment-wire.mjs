// Quick comments are fixed IDs, kept separately from game state and revisions.
const QUICK_COMMENT_IDS=new Set(['triples','celebrate','sertina','focus','discard','rookie','pure']);
const QUICK_COMMENT_LEVEL={rookie:2,pure:15};
const QUICK_COMMENT_COOLDOWN=4000, QUICK_COMMENT_TTL=5400;
async function writeQuickComment(db,code,sender,game,msg){
  if(game.status!=='playing')return err(409,'comment_inactive','التعليقات أثناء اللعب بس.');
  if(typeof msg!=='string'||!QUICK_COMMENT_IDS.has(msg))return invalid();
  const required=QUICK_COMMENT_LEVEL[msg];
  if(required){
    const profile=game.profilePlayers?.[sender];
    const xp=profile?(await db.prepare('SELECT COALESCE(SUM(xp),0) AS xp FROM match_rewards WHERE profile=?').bind(profile).first())?.xp||0:0;
    if(xp<LEVEL_XP[required])return err(403,'level_locked','التعليق ده لسه مقفول على مستواك.');
  }
  const at=Date.now();
  const out=await db.prepare(`INSERT INTO quick_comments (room,sender,message,sent_at)
    SELECT code,?,?,? FROM rooms WHERE code=? AND expires_at>? AND json_extract(game,'$.status')='playing'
    ON CONFLICT(room,sender) DO UPDATE SET message=excluded.message,sent_at=excluded.sent_at
    WHERE quick_comments.sent_at<=?`).bind(sender,msg,at,code,at,at-QUICK_COMMENT_COOLDOWN).run();
  if(!out.meta.changes){
    const room=await load(db,code);
    if(!room)return missing();
    if(JSON.parse(room.game).status==='closed')return closed();
    return err(429,'comment_slow','استنى شوية قبل ما تبعت تعليق تاني.');
  }
  return reply({ok:true,comment:{sender,id:msg,at},serverNow:Date.now()});
}
async function readQuickComments(db,code){
  const {results}=await db.prepare('SELECT sender,message AS id,sent_at AS at FROM quick_comments WHERE room=? AND sent_at>? ORDER BY sent_at,sender').bind(code,Date.now()-QUICK_COMMENT_TTL).all();
  return results;
}
