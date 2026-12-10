/* Private room transport: actions only, server calculates visible state. */
let roomLink = null;
const normalizeRoom = v => String(v || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^a-z0-9]/gi,'').toUpperCase().slice(0,16);
const newRoomKey = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2,'0')).join('');
function profileToken(){
  const k='biriba.profile-key.v1', saved=ls.get(k);
  if(saved)return saved;
  if(!profileToken.ephemeral)profileToken.ephemeral=newRoomKey();
  ls.set(k,profileToken.ephemeral);return profileToken.ephemeral;
}
const roomKey = code => 'biriba.room.key.' + code;
const terminalRoom = e => ['closed','unauthorized','not_found','forbidden','expired'].includes(e.code);
const isRoomHost = () => S.mode === 'online' && !!roomLink && S.G?.host === S.me.id;
function forgetRoom(code) {
  ls.set(roomKey(code),'');
  if (ls.get('biriba.online.last') === code) ls.set('biriba.online.last','');
  if (S.codeIn === code) S.codeIn = '';
  const url = new URL(location.href);
  if (normalizeRoom(url.searchParams.get('room')) === code) {
    url.searchParams.delete('room');
    try { history.replaceState(history.state,'',url.href); } catch (_) {}
  }
}
function returnFromRoom(link, msg) {
  if (roomLink !== link) return;
  forgetRoom(link.code);
  closeTable(); S.mode = 'home'; render(); toast(msg,true);
}
function closeRoomDialog() {
  if (!isRoomHost()) return '';
  return `<div class="ov" data-act="closeSheet"><div class="sheet end-room"><h2>إنهاء الترابيزة؟</h2>
  <p>الترابيزة هتتقفل لكل اللاعيبة والماتش مش هيكمّل. التقدم اللي اتحسب قبل كده هيفضل محفوظ.</p>
  <div class="row"><button class="btn" data-act="cancelRoomClose">كمّل اللعب</button><button class="btn room-danger" data-act="confirmRoomClose" ${S.busy ? 'disabled' : ''}>إنهاء الترابيزة</button></div></div></div>`;
}
async function confirmRoomClose() {
  if (!isRoomHost() || S.sheet !== 'closeRoom' || S.busy) return;
  const link = roomLink;
  const ok = await sendRoomAction({k:'closeRoom'});
  if (!ok && roomLink === link) armPoll(link,0);
}
const roomErr = e => e.detail || ({stale:'الترابيزة اتحدّثت. جرّب الحركة تاني.',not_found:'الترابيزة مش موجودة أو انتهت.',unauthorized:'المكان ده مش مربوط بالمتصفح ده.',full:'الترابيزة كملت أربع لاعيبة.'}[e.code]) || 'الاتصال وقف لحظة. جرّب تاني.';
async function roomFetch(path, body, token) {
  const ctrl = new AbortController();
  const timeout = setTimeout(() => ctrl.abort(), 7000);
  try {
    const result = await fetch(path, {
      method: body ? 'POST' : 'GET', credentials:'same-origin', cache:'no-store', signal:ctrl.signal,
      headers:{...(body ? {'Content-Type':'application/json'} : {}), ...(token ? {Authorization:'Bearer '+token} : {})},
      ...(body ? {body:JSON.stringify(body)} : {})
    });
    const j = await result.json();
    if (!result.ok || j.ok === false) {
      const e = new Error('room request failed');
      e.code = j.closed ? 'closed' : j.error || j.code || (result.status === 409 ? 'stale' : result.status === 401 || result.status === 403 ? 'unauthorized' : result.status === 404 ? 'not_found' : 'network');
      e.detail = typeof j.message === 'string' ? j.message : '';
      throw e;
    }
    return j;
  } finally { clearTimeout(timeout); }
}
function acceptRoom(link, dto) {
  if (roomLink !== link || !dto?.game) return;
  if (Number.isFinite(dto.serverNow)) link.clock = dto.serverNow - Date.now();
  if (S.G && S.G.v > dto.game.v) return;
  const changed = !S.G || dto.game.v !== S.G.v;
  S.G = dto.game;
  if (dto.game.seats[dto.seat]) S.me.id = dto.game.seats[dto.seat].id;
  S.online = new Set(dto.presence || []);
  S.loading = false;
  S.missing = false;
  if (changed) {
    S.mark = null;
    if (S.sheet === 'pile') S.sheet = null;
    onState();
  }
  acceptQuickComments(link,dto.comments,dto.serverNow);
}
function armPoll(link, after = 1450) {
  if (roomLink !== link) return;
  clearTimeout(link.timer);
  link.timer = setTimeout(async () => {
    if (roomLink !== link) return;
    let delay = document.hidden ? 5500 : (S.G?.status === 'playing' && S.G.seats[S.G.r.turn]?.bot) ? 600 : 1450;
    if (!S.busy) {
      try { acceptRoom(link, await roomFetch('/api/state?code='+encodeURIComponent(link.code)+'&comments=1', null, link.token)); link.fail = 0; }
      catch (e) {
        if (roomLink !== link) return;
        link.fail++;
        if (terminalRoom(e)) { returnFromRoom(link,roomErr(e)); return; }
        if (link.fail === 2) toast('الاتصال قطع. اللعبة بتحاول ترجع.');
        delay = 3000;
      }
    }
    armPoll(link, delay);
  }, after);
}
async function connectRoom(kind, rawCode) {
  if (S.busy || S.mode !== 'home') return;
  if(betaActive){toast('اقفل وضع التجربة من الإعدادات علشان تلعب أونلاين');return;}
  void refreshMatchLevel();
  const code = normalizeRoom(rawCode);
  if (kind !== 'resume' && !saveName()) return;
  const saved = code && ls.get(roomKey(code));
  if (kind === 'resume' && !saved) { ls.set('biriba.online.last',''); render(); toast('مفيش ترابيزة محفوظة هنا.'); return; }
  const token = saved || newRoomKey();
  if (kind === 'join' && !saved) ls.set(roomKey(code), token);
  S.busy = true;
  render();
  try {
    let j;
    if (kind === 'create') j = await roomFetch('/api/create', {name:S.me.name, timer:S.timer, teamNames:S.teamDraft.map(cleanTeamName), profileToken:profileToken(), choosePackets:true, token});
    else if (kind === 'resume') j = await roomFetch('/api/state?code='+encodeURIComponent(code)+'&comments=1', null, token);
    else j = await roomFetch('/api/join', {code, name:S.me.name, profileToken:profileToken(), token});
    const c = normalizeRoom(j.code || j.game?.code || code);
    if (!c || !j.game) throw Error('room not available');
    closeTable();
    S.mode = 'online'; S.code = c;
    const link = roomLink = {code:c, token:j.token || token, clock:0, fail:0, timer:null, tryAfter:0};
    ls.set(roomKey(c),link.token); ls.set('biriba.online.last',c);
    acceptRoom(link,j);
    armPoll(link);
  } catch (e) {
    if (e.code === 'closed' || (kind === 'resume' && terminalRoom(e))) forgetRoom(code);
    toast(roomErr(e));
  } finally { S.busy = false; render(); }
}
async function sendRoomAction(a, quiet = false) {
  const link = roomLink;
  if (!link || !S.G || S.busy) return false;
  const rev = S.G.v;
  S.busy = true;
  try {
    const j = await roomFetch('/api/action',{code:link.code,rev,a},link.token);
    if (roomLink !== link) return false;
    if (j.closed) { returnFromRoom(link,'انتهت الترابيزة لكل اللاعيبة.'); return true; }
    S.sel.clear(); S.mark = null; acceptRoom(link,j);
    return true;
  } catch (e) {
    if (roomLink === link && terminalRoom(e)) returnFromRoom(link,roomErr(e));
    else if (roomLink === link && !quiet) toast(roomErr(e));
    return false;
  } finally { if (roomLink === link) { S.busy = false; render(); armPoll(link,100); } }
}
function maybePlayRoomBot() {
  const link = roomLink, g = S.G;
  if (!link || document.hidden || S.busy || g?.status !== 'playing' || !g.seats[g.r.turn]?.bot) return;
  const now = Date.now();
  if (now < (link.botTryAfter || 0) || now + link.clock < (g.r.botAt || g.r.tAt + 2000) + 100) return;
  link.botTryAfter = now + 600;
  void sendRoomAction({k:'botTurn'}, true);
}
async function shareRoomLink() {
  if (!roomLink) return;
  const url = new URL('/',location.origin);
  url.searchParams.set('room',roomLink.code);
  try {
    if (navigator.share) await navigator.share({title:tr('بريبا أونلاين'),text:tr('تعالى على ترابيزة بريبا'),url:url.href});
    else if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(url.href); toast('لينك الترابيزة اتنسخ',true); }
    else window.prompt(tr('انسخ لينك الترابيزة'),url.href);
  } catch (e) { if (e.name !== 'AbortError') window.prompt(tr('انسخ لينك الترابيزة'),url.href); }
}
