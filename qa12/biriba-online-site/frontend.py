from pathlib import Path
import re,sys,json
p=Path(sys.argv[1])
standalone='--standalone' in sys.argv[3:]
s=p.read_text()
def rep(a,b,n=1):
 global s
 assert s.count(a)==n,(a[:70],s.count(a))
 s=s.replace(a,b)
for f in (() if standalone else ('manifest','apple-touch-icon','icon')):
 s,n=re.subn(r'^<link rel="'+f+r'" [^\n]+>\n','',s,flags=re.M);assert n==1
if not standalone: rep('<title>بريبا</title>','<title>بريبا أونلاين</title>')
rep("const RELEASE = 'v9 Preview';","const RELEASE = 'بريبا أونلاين · تجريبية';\nconst ROOM_API = true;")
rep("const LOCAL_SAVE = 'biriba.local.v9';","const LOCAL_SAVE = 'biriba.online-site.local.v9';")
rep("G: null, code: '', codeIn: '',","G: null, code: '', codeIn: (new URLSearchParams(location.search).get('room') || '').replace(/[^a-z0-9]/gi,'').toUpperCase().slice(0,16),")
rep("const online = S.ready && S.db, hasNet = !!(window.claude && window.claude.use) || !!window.FB_CONFIG;","const online = S.ready, hasNet = ROOM_API;")
rep("const last = ls.get('biriba.last');","const last = ls.get('biriba.online.last');")
rep("  else if (hasNet && !S.db)", "  else if (!ROOM_API && hasNet && !S.db)")
rep('>ترابيزة جديدة</button>','>اعمل ترابيزة لأصحابك</button>')
rep('<div class="row"><input id="cin" inputmode="numeric" maxlength="5" placeholder="رقم الترابيزة"', '<div class="row"><input id="cin" inputmode="text" maxlength="16" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="كود الترابيزة" placeholder="كود الترابيزة"')
rep('<div class="code">${esc(G.code)}</div>', '<div class="code" dir="ltr">${esc(G.code)}</div>')
rep('>انسخ الرقم</button>${S.net === \'fb\' && navigator.share ?', '>انسخ الكود</button><button class="btn pri" data-act="shareRoom">شارك لينك الترابيزة</button>${!ROOM_API && S.net === \'fb\' && navigator.share ?')
rep('ابعت الرقم لصحابك: يفتحوا اللعبة ويكتبوه في «ادخل ترابيزة صاحبك».','ابعت اللينك لأصحابك بس. يفتحوه، يكتبوا أساميهم ويدخلوا.')
rep('''  ${host && !full ? `<div class="hostbots"><p class="note">ناقصكم لاعيبة؟ حط كمبيوتر في مكان فاضي:</p>${levelPicker()}<button class="btn" data-act="addBot" ${S.busy ? 'disabled' : ''}>حط كمبيوتر ${LVN[S.level]}</button></div>` : ''}''', '''  ${host && !full ? `<div class="hostbots"><button class="btn" data-act="addBot" ${S.busy ? 'disabled' : ''}>ضيف كمبيوتر محترف</button><p class="note">الكمبيوتر هيملا مكان فاضي. لو صاحبك وصل قبل البداية، شيله وسيب له المكان.</p></div>` : ''}''')
rep('${LVN[x.bot]} · ${esc(tName(t))}', "محترف · ${esc(tName(t))}")
rep('>شيله</button>', '>شيل الكمبيوتر</button>')
rep('''<div class="av">${esc(x.bot ? String(nameOf(s)).trim().slice(-1) : String(nameOf(s)).trim().charAt(0).toUpperCase() || '?')}''',
    '''<div class="av${x.bot ? ' bot-av' : ''}">${x.bot ? botPortrait(s) : esc(String(nameOf(s)).trim().charAt(0).toUpperCase() || '?')}''')
rep('${LVN[x.bot]}</span>', "${ROOM_API && S.mode === 'online' ? 'محترف' : LVN[x.bot]}</span>")
rep("function scheduleBots() {", "function scheduleBots() {\n  if (ROOM_API && S.mode === 'online') return;")
rep("function clockTick() {", "function clockTick() {\n  if (ROOM_API && S.mode === 'online') maybePlayRoomBot();")
rep('<button class="btn" data-act="stand" ${S.busy ? \'disabled\' : \'\'}>قوم من مكانك</button>', '${ROOM_API ? \'\' : `<button class="btn" data-act="stand" ${S.busy ? \'disabled\' : \'\'}>قوم من مكانك</button>`}')
rep("(Date.now() - r.tAt) / 1000","(Date.now() + (roomLink?.clock || 0) - r.tAt) / 1000")
rep('  const {turn: seat, tAt} = G.r, x = G.seats[seat];','  if (ROOM_API && S.mode === \'online\') {\n    if (roomLink && Date.now() >= roomLink.tryAfter) { roomLink.tryAfter = Date.now() + 2500; return sendRoomAction({k:\'expire\'}, true); }\n    return;\n  }\n  const {turn: seat, tAt} = G.r, x = G.seats[seat];')
rep("async function act(a) {\n  if", "async function act(a) {\n  if (S.mode === 'online') return sendRoomAction(a);\n  if")
rep("  if (S.mode === 'local') return act(a);","  if (S.mode === 'local') return act(a);\n  if (S.mode === 'online') return sendRoomAction(a);")
rep('  S.busy = false; upBusy = null;','  S.busy = false; upBusy = null;\n  if (roomLink) { clearTimeout(roomLink.timer); roomLink = null; }')
rep("async function openTable(code) {\n  closeTable();","async function openTable(code) {\n  if (ROOM_API) return connectRoom('join', code);\n  closeTable();")
rep("async function createTable() {\n  if","async function createTable() {\n  if (ROOM_API) return connectRoom('create', '');\n  if")
rep("if (e.target.id === 'cin') { S.codeIn = toWest(e.target.value).slice(0, 5);", "if (e.target.id === 'cin') { S.codeIn = normalizeRoom(e.target.value);")
rep("case 'join': { const c = toWest(($('#cin') || {}).value || ''); if (c.length !== 5) { toast('رقم الترابيزة ٥ أرقام'); break; } if (saveName()) openTable(c); break; }", "case 'join': { const c = normalizeRoom($('#cin')?.value || ''); if (!c || c.length !== 16) { toast('اكتب كود الترابيزة اللي صاحبك بعته'); break; } if (saveName()) openTable(c); break; }")
rep("case 'rejoin': if (saveName()) openTable(ls.get('biriba.last')); break;", "case 'rejoin': connectRoom('resume', ls.get('biriba.online.last')); break;\n    case 'shareRoom': shareRoomLink(); break;")
rep("const online = S.mode === 'online' && !x.bot;", "const online = !ROOM_API && S.mode === 'online' && !x.bot;")
rep("if (sel.length === 1 && !r.last", "if (sel.length === 1 && !r.opening && !r.last")
rep("if (myTurn && r.last) pills", "if (myTurn && r.last && !r.opening) pills")
rep("  h += zone(1 - myT) + zone(myT);", '''  h += zone(1 - myT) + zone(myT);
  if (myTurn && r.opening) {
    const open = r.opening;
    h += `<div class="opening-bar" aria-label="فتحة خاصة"><small>فتحة مخفية: <b>${AR(open.points)} / ${AR(open.needed)}</b></small>
      <button class="btn" data-act="cancelOpening" ${S.busy ? 'disabled' : ''}>رجّع ورق الفتحة</button>
      <button class="btn pri" data-act="confirmOpening" ${S.busy || !open.complete ? 'disabled' : ''}>ثبّت الفتحة</button></div>`;
  }''')
rep("case 'takePile': if", "case 'confirmOpening': case 'cancelOpening': act({k:a}); break;\n    case 'takePile': if")
rep("</head>", '''<style>
.opening-bar{grid-area:us;align-self:end;z-index:5;position:relative;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:4px;padding:5px;border:1px solid var(--gold);border-radius:10px;background:#0a3428;color:var(--ink);box-shadow:0 2px 12px #0007}
.opening-bar .btn{min-height:36px;padding:4px 8px;font-size:12px}.opening-bar small{font-size:12px;margin-inline-end:4px}.g:has(.opening-bar) .zone.zus .melds{padding-bottom:52px}
</style></head>''')
rep("  let pills = '';", '''  let pills = '';
  if (ROOM_API && r.botNote) pills += `<span class="bot-note" aria-label="آخر حركة للكمبيوتر" title="${esc(nameOf(r.botNote.seat))}">${esc(r.botNote.label)}</span>`;''')
rep(".opening-bar .btn{", ".bot-note{display:block;color:var(--gold);font-size:11px}.opening-bar .btn{")
rep('<section class="start" aria-label="ابدأ">', '''<nav class="cos-home" aria-label="البروفايل والمتجر"><span class="cos-avatar" aria-hidden="true">${cosAvatar}</span><button class="btn" data-act="cosSettings">الإعدادات</button><button class="btn" data-act="cosStore">المتجر</button></nav>
  <section class="start" aria-label="ابدأ">''')
rep("if (S.mode === 'home') h = S.sheet === 'help'", "if (S.mode === 'home') h = onCosPage() ? cosmeticsView() : S.sheet === 'help'")
rep("    case 'help': S.sheet = 'help';", '''    case 'cosSettings': openCosmetics('settings'); break;
    case 'cosStore': openCosmetics('store'); break;
    case 'cosRetry': refreshCosmetics(); break;
    case 'cosAvatar': if (onCosPage()) setAvatarSymbol(COS_AVATARS[+el.dataset.n]); break;
    case 'cosPhotoRemove': if (onCosPage()) removeAvatarPhoto(); break;
    case 'cosPreview': { const item=COS.find(x=>x.id===el.dataset.id); if(onCosPage()&&item){cosPreview[item.group]=item.id;render();} break; }
    case 'cosEquip': changeCosmetic('equip',el.dataset.id); break;
    case 'cosBuy': changeCosmetic('buy',el.dataset.id); break;
    case 'enterBeta': enterBeta(); break;
    case 'exitBeta': toggleBeta(false); break;
    case 'betaLevel': setBetaLevel(Number($('#beta-level')?.value)); break;
    case 'betaWin': showBetaResult(true); break;
    case 'betaLoss': showBetaResult(false); break;
    case 'help': S.sheet = 'help';''')
rep("S.sheet === 'localSetup' ? 'local' : ''", "S.sheet === 'localSetup' ? 'local' : S.sheet === 'settings' ? 'cosSettings' : S.sheet === 'store' ? 'cosStore' : ''")
rep('</head>', '<style>'+Path(__file__).with_name('cosmetics.css').read_text()+'</style></head>')
# Bilingual navigation and display. The game engine continues using language-neutral IDs.
words=Path(__file__).with_name('locale.en.tsv')
en=dict(line.split('\t',1) for line in words.read_text().splitlines() if line.strip())
js_locale='const EN_TEXT = '+json.dumps(en,ensure_ascii=False)+';\n'
js_locale+='const EN_RULES = '+json.dumps(Path(__file__).with_name('rules.en.html').read_text(),ensure_ascii=False)+';\n'
js_locale+=Path(__file__).with_name('locale-ui.js').read_text()+'\n'
rep('<nav class="cos-home" aria-label="البروفايل والمتجر"><span class="cos-avatar" aria-hidden="true">${cosAvatar}</span><button class="btn" data-act="cosSettings">الإعدادات</button><button class="btn" data-act="cosStore">المتجر</button></nav>', '<nav class="cos-home" aria-label="البروفايل والمتجر"><span class="cos-avatar" aria-hidden="true">${cosAvatar}</span>${navButton("settings")}${navButton("store")}${navButton("language")}</nav>')
rep("function helpHTML() {", "function helpHTML() {\n  if(language==='en')return EN_RULES;")
rep("t.textContent = m; t.className", "t.textContent = tr(m); t.className")
rep("document.title = my ? '● دورك — بريبا' : 'بريبا';", "document.title = tr(my ? '● دورك — بريبا' : 'بريبا');")
rep("const AR = n => String(n).replace", "const AR = n => language==='en' ? String(n) : String(n).replace")
rep("const defaultTeamName = t => 'فريق ' + AR(t + 1);","const defaultTeamName = t => tr('فريق ' + AR(t + 1));")
rep("  $('#app').innerHTML = h;", "  if(language==='en'){const view=document.createElement('template');view.innerHTML=h;localize(view.content);$('#app').replaceChildren(view.content);}else $('#app').innerHTML = h;")
rep("    case 'cosSettings':", "    case 'language': switchLanguage(); break;\n    case 'cosSettings':")
rep("el.textContent = 'دوس تاني عشان تخرج';", "el.textContent = tr('دوس تاني عشان تخرج');")
rep('<h3><bdi>${esc(tName(t))}</bdi></h3>', '<h3><bdi data-usertext>${esc(tName(t))}</bdi></h3>')
rep('<bdi>${esc(tName(0))}</bdi>', '<bdi data-usertext>${esc(tName(0))}</bdi>')
rep('<bdi>${esc(tName(1))}</bdi>', '<bdi data-usertext>${esc(tName(1))}</bdi>')
rep("addEventListener('resize', () => { cancelAnimationFrame(rzT);", "languageDoc();\naddEventListener('resize', () => { cancelAnimationFrame(rzT);")
rep('<input id="nm" maxlength="16"', '<input id="nm" dir="auto" maxlength="16"')
rep('<bdi class="team-caption" title="${esc(tName(t))}">', '<bdi class="team-caption" title="${esc(tName(t))}" data-usertext>', 2)
rep('<small>${esc(tName(t))}</small>', '<small data-usertext dir="auto">${esc(tName(t))}</small>', 2)
rep('<span>${esc(x.name)}<small>محترف · ${esc(tName(t))}</small>', '<span>${esc(x.name)}<small>محترف · <bdi data-usertext>${esc(tName(t))}</bdi></small>')
rep('''if (x.bot) return `<div class="seat s${i} t${t}"><span>${esc(x.name)}<small>محترف · <bdi data-usertext>${esc(tName(t))}</bdi></small>${host ? `<button class="kick" data-act="kick" data-s="${i}" ${S.busy ? 'disabled' : ''}>شيل الكمبيوتر</button>` : ''}</span></div>`;''',
    '''if (x.bot) return `<div class="seat bot-seat s${i} t${t}"><div class="bot-seat-info"><span class="bot-av bot-lobby-av">${botPortrait(i)}</span><span class="bot-seat-copy"><b>${esc(x.name)}</b><small>محترف · <bdi data-usertext>${esc(tName(t))}</bdi></small></span></div>${host ? `<button class="kick" data-act="kick" data-s="${i}" ${S.busy ? 'disabled' : ''}>شيل الكمبيوتر</button>` : ''}</div>`;''')
rep('</head>', '<style>'+Path(__file__).with_name('locale.css').read_text()+'</style></head>')
# Phone-sized screens instead of one long home form; shared by web and Android.
home_start=s.index('  const online = S.ready, hasNet = ROOM_API;')
home_end=s.index('\n}\n\nfunction lobbyView()',home_start)
oldhome=s[home_start:home_end]
controls=re.search(r'    <label for="nm">[\s\S]+?    </fieldset>',oldhome).group()
network=oldhome.split('${hasNet ? `',1)[1].split('    <div class="or">أو العب ضد الكمبيوتر',1)[0]
newhome='''  return `<main class="wrap main-menu">
  <header class="hero"><div class="fan" aria-hidden="true">${fanHTML}</div>
    <h1>بريبا</h1><small aria-label="الإصدار">${RELEASE}</small></header>
  <nav class="cos-home" aria-label="البروفايل والمتجر"><span class="cos-avatar" aria-hidden="true">${cosAvatar}</span>${navButton("settings")}${navButton("store")}${navButton("language")}</nav>
  <section class="start" aria-label="ابدأ">
    ${ROOM_API ? '<button class="btn pri" data-act="onlineSetup">العب أونلاين</button>' : ''}
    <button class="btn" data-act="aiSetup">العب ضد الكمبيوتر</button>
    <button class="btn" data-act="local">العب على موبايل واحد</button>
    ${localSave() ? '<button class="btn" data-act="resumeLocal">كمّل الماتش المحفوظ</button>' : ''}
    <button class="btn" data-act="help">طريقة اللعب</button>
  </section></main>`;
}
function setupControls(includeName=true) {
  return `${includeName ? `'''+controls.split('    <label>وقت كل دور',1)[0]+'''` : ''}
    <label>وقت كل دور'''+controls.split('    <label>وقت كل دور',1)[1]+'''`;
}
function setupView() {
  if (S.sheet === 'aiSetup') return sideScreen('العب ضد الكمبيوتر', `<section class="start">${setupControls()}${levelPicker()}
    <button class="btn pri" data-act="ai">ابدأ ضد الكمبيوتر</button><p class="note">إنت وزميلك كمبيوتر، قصاد فريق كمبيوتر.</p></section>`);
  const online=S.ready && !S.busy, last=ls.get('biriba.online.last');
  const st=S.ready ? '' : '<p class="note">بيتصل بالسيرفر…</p>';
  return sideScreen('العب أونلاين', `<section class="start">${setupControls()}
    '''+network+'''</section>`);'''
s=s[:home_start]+newhome+s[home_end:]
rep('''<button class="x" data-act="exit">خروج</button>''','''<button class="btn nav-back" data-act="exit">الرجوع للقائمة الرئيسية</button>''')
rep('''    <h2 style="font-size:24px">ترابيزة رقم</h2>''','''    <h2 style="font-size:24px">ترابيزة رقم</h2>
    ${host ? '<button class="btn room-danger" data-act="closeRoom">إنهاء الترابيزة</button>' : ''}''')
rep("  </div>`;\n}\n\nfunction chip", "  </div>${S.sheet === 'closeRoom' ? closeRoomDialog() : ''}`;\n}\n\nfunction chip")
rep('function sheetView() {', "function sheetView() {\n  if (S.sheet === 'closeRoom') return closeRoomDialog();")
rep('''    <button class="btn" data-act="exit">${S.mode === 'local' ? 'إنهاء اللعبة' : 'اخرج من الترابيزة'}</button>''','''    ${isRoomHost() ? '<button class="btn room-danger" data-act="closeRoom">إنهاء الترابيزة</button>' : ''}
    <button class="btn" data-act="exit">${S.mode === 'local' ? 'إنهاء اللعبة' : 'اخرج من الترابيزة'}</button>''')
rep('''    <button class="btn" style="width:100%;margin-top:8px" data-act="dismiss">بص على الترابيزة</button>''','''    <button class="btn" style="width:100%;margin-top:8px" data-act="dismiss">بص على الترابيزة</button>
    ${isRoomHost() ? '<button class="btn room-danger" style="width:100%;margin-top:8px" data-act="closeRoom">إنهاء الترابيزة</button>' : ''}''')
rep('''  return `<div class="ov" data-act="closeSheet"><div class="sheet player-setup"><h2 tabindex="-1">أسامي اللاعيبة</h2>''','''  return sideScreen('العب على موبايل واحد', `<section class="start player-setup">${setupControls(false)}<h3>أسامي اللاعيبة</h3>''')
rep('''    <div class="row"><button class="btn pri" data-act="startHotseat">وزّع الورق</button><button class="btn" data-act="closeSheet">رجوع</button></div>
    </div></div>`;''','''    <button class="btn pri" data-act="startHotseat">وزّع الورق</button></section>`);''')
rep('''<main class="home-rules"><button class="btn back-rules" data-act="closeSheet">رجوع للشاشة الرئيسية</button>
    ${helpHTML()}
    <button class="btn back-rules" data-act="closeSheet">رجوع للشاشة الرئيسية</button></main>''','''<main class="home-rules">${mainBack('back-rules')}${helpHTML()}</main>''')
rep("homeView() + (S.sheet === 'localSetup' ? localSetupView() : '')","S.sheet === 'localSetup' ? localSetupView() : ['onlineSetup','aiSetup'].includes(S.sheet) ? setupView() : homeView()")
rep("  document.body.classList.toggle('ingame'", "  playScreenTransition();\n  document.body.classList.toggle('ingame'")
rep("    case 'local': S.sheet = 'localSetup'; render(); break;", """    case 'onlineSetup': case 'aiSetup': openStartScreen(a); break;
    case 'local': openStartScreen('localSetup'); break;
    case 'closeRoom':
      if (isRoomHost() && !S.busy) { S.roomCloseFrom = S.sheet; S.sheet = 'closeRoom'; render(); }
      break;
    case 'cancelRoomClose':
      S.sheet = S.roomCloseFrom || null; render(); break;
    case 'confirmRoomClose': confirmRoomClose(); break;""")
rep("        S.sheet = null; render(); if (homeReturn) $", "        S.sheet = S.sheet === 'closeRoom' ? S.roomCloseFrom || null : null;\n        if (homeReturn) window.scrollTo(0,0);\n        render(); if (homeReturn) $")
rep("S.sheet === 'store' ? 'cosStore' : ''", "S.sheet === 'store' ? 'cosStore' : S.sheet === 'onlineSetup' ? 'onlineSetup' : S.sheet === 'aiSetup' ? 'aiSetup' : ''")
rep("if (e.key === 'Escape' && S.sheet) { S.sheet = null; render(); }","if (e.key === 'Escape' && S.sheet) { S.sheet = S.sheet === 'closeRoom' ? S.roomCloseFrom || null : null; render(); }")
rep("if (roomLink && Date.now() >= roomLink.tryAfter)", "if (roomLink && !document.hidden && Date.now() >= roomLink.tryAfter)")
rep("languageDoc();\naddEventListener('resize',", "languageDoc();\nif (S.codeIn?.length === 16) S.sheet = 'onlineSetup';\naddEventListener('resize',")
# Scroll after a real return to the main menu; never reset position on polling/card actions.
rep("  const previous=lastNavScreen;", "  const previous=lastNavScreen;") if False else None
# The shell owns the only persistent tab controls; update its viewport, not the entire shell.
s=s.replace('  <nav class="cos-home" aria-label="البروفايل والمتجر"><span class="cos-avatar" aria-hidden="true">${cosAvatar}</span>${navButton("settings")}${navButton("store")}${navButton("language")}</nav>\n', '')
rep("  if(language==='en'){const view=document.createElement('template');view.innerHTML=h;localize(view.content);$('#app').replaceChildren(view.content);}else $('#app').innerHTML = h;\n  playScreenTransition();", "  mountView(h);")
rep("    case 'onlineSetup': case 'aiSetup': openStartScreen(a); break;", "    case 'homeScreen': openStartScreen(null); break;\n    case 'onlineSetup': if(betaActive){toast('اقفل وضع التجربة من الإعدادات علشان تلعب أونلاين');break;} void refreshMatchLevel(); openStartScreen(a); break;\n    case 'aiSetup': openStartScreen(a); break;")
rep('</head>', '<style>'+Path(__file__).with_name('navigation.css').read_text()+'</style></head>')
# Same private-opening reducer in browser local play and the authoritative room Worker.
rep("  const G = S.G, seat = actSeat(), res = B.apply(G, seat, a);","  const G = S.G, seat = actSeat(), res = S.mode === 'local' ? moveLocalWithOpening(G,seat,a) : B.apply(G, seat, a);")
rep('JSON.stringify({game:S.G, ai:S.ai})','JSON.stringify({game:durableLocalGame(S.G), ai:S.ai})')
rep("S.ai = !!saved.ai; S.G = saved.game;", "S.ai = !!saved.ai; S.G = recoverLegacyOpening(saved.game); S.G.packetChoiceEnabled = true;")
rep("let G = B.newGame('local', 'local');","let G = B.newGame('local', 'local'); G.packetChoiceEnabled=true;")
rep("  S.busy = false; upBusy = null;","  S.busy = false; upBusy = null; localOpeningBase=null; resetLocalQuick();")
rep("    const fin = autoMoves(G, seat);\n    if (!fin) return;","    const fin = autoMoves(S.mode === 'local' ? durableLocalGame(G) : G, seat);\n    if (!fin) return;\n    if (S.mode === 'local') localOpeningBase=null;")
rep("  if (G.r.last) endLast();","  if (G.r.phase === 'packet') tryA({k:'choosePacket',packet:B.availablePackets(G.r)[0]});\n  else if (G.r.last) endLast();")
rep("p.turn !== next.r.turn || String(p.pk)", "p.turn !== next.r.turn || (p.phase !== 'packet' && next.r.phase === 'packet') || String(p.pk)")
rep("    case 'confirmOpening': case 'cancelOpening':", "    case 'choosePacket': act({k:'choosePacket',packet:+el.dataset.packet}); break;\n    case 'confirmOpening': case 'cancelOpening':")
rep("  if (myTurn) pills += `<em", "  if (myTurn && r.phase === 'packet') pills += '<span class=\"bot-note\">اختار واحد من الباكيهين</span>';\n  if (myTurn) pills += `<em")
rep('    <div class="pills">${pills}</div></div>`;', '    <div class="pills">${packetTray(r,myTurn)}${pills}</div></div>`;')
rep('  <div class="players${local', '  ${quickCommentView()}<div class="players${local')
rep('    <span class="flex"></span>', '    <span class="flex"></span>${vs >= 0 && (!local || S.ai || vs === 0) ? avatarBadge("game-avatar") : String()}${quickCommentButton()}')
rep("  mountView(h);", "  mountView(h);\n  paintQuickComments();\n  paintProgressEntry();\n  paintPacketNotice();")
rep("if (S.codeIn?.length === 16)", "if (ROOM_API && S.codeIn?.length === 16)")
rep("  const cu = window.claude && window.claude.use;", "  if (!ROOM_API) { S.ready=true; render(); return; }\n  const cu = window.claude && window.claude.use;")
for css in ('comments.css','packet-notice.css','sound-control.css'):
 rep('</head>', '<style>'+Path(__file__).with_name(css).read_text()+'</style></head>')
# Load avatar sizing after the original full-screen game styles.
rep('</style>\n<div id="toast"', Path(__file__).with_name('claude-theme.css').read_text()+Path(__file__).with_name('royal.css').read_text()+Path(__file__).with_name('premium-ui.css').read_text()+'</style>\n<div id="toast"')
rep("/* ---------- start ---------- */", Path(__file__).with_name('room-ui.js').read_text() + '\n' + Path(__file__).with_name('cosmetics-ui.js').read_text() + '\n' + Path(__file__).with_name('navigation.js').read_text() + '\n' + '\n'.join(Path(__file__).with_name(f).read_text() for f in ('opening.mjs','local-opening.js','comments-ui.js','progression-ui.js','bot-avatar.js','packet-notice.js','card-audio.js','sound-control.js','premium-ui.js','card-motion.js')) + '\n' + js_locale + "\n/* ---------- start ---------- */")
rep("  const G = S.G, res = G.r.res, over = G.status === 'over';","  const G = S.G, res = G.r.res, over = G.status === 'over';\n  if (over) betaMatchResult(G);")
rep("let G = B.newGame('local', 'local'); G.packetChoiceEnabled=true;", "let G = B.newGame('local', 'local'); G.packetChoiceEnabled=true; if(betaActive)G.betaMatchId=makeBetaMatchId();")
rep("if (S.mode === 'online') return sendRoomAction(a);\n  if","if (S.mode === 'online') return sendRoomAction(a);\n  if (S.mode === 'local' && a.k==='rematch' && betaActive && S.G) S.G.betaMatchId=makeBetaMatchId();\n  if")
rep('<div id="toast"', '<div id="packet-notice" role="status" aria-live="polite" aria-atomic="true"></div>\n<div id="toast"')
rep("${online ? `<i class=\"dot ${S.online.has(x.id) ? '' : 'off'}\"></i>` : ''}</div>", "${online ? `<i class=\"dot ${S.online.has(x.id) ? '' : 'off'}\"></i>` : ''}${pk ? packetHolderBadge() : ''}</div>")
# Premium artwork and audio are presentation only, shared by native and both web builds.
s, home_count = re.subn(r'(?s)function homeView\(\) \{.*?\n\}(?=\nfunction )', lambda _: 'function homeView(){ return premiumHomeView(); }', s, count=1)
assert home_count == 1
rep('    active.replaceChildren(...next.childNodes);return;', "    if(key==='main' && premiumRefreshHome(active,next))return;\n    active.replaceChildren(...next.childNodes);return;")
rep('  stage.append(next);', "  stage.append(next);\n  if(key==='main')premiumHomeMounted(next);")
rep("  if(S.mode!=='home'){app.replaceChildren(htmlFragment(h));return;}", "  if(S.mode!=='home'){cardAudioCancelHome();app.replaceChildren(htmlFragment(h));return;}")
rep("  if(!active)return;", "  if(key!=='main')cardAudioCancelHome();\n  if(!active)return;")
rep("  S.G = G; S.shown = -1; S.cover = !S.ai; onState();", "  S.G = G; S.shown = -1; S.cover = !S.ai; onState();\n  cardAudioDeal();")
rep("  paintPacketNotice();", "  paintPacketNotice();\n  cardAudioObserve(S.G,S.mode);\n  paintCardMotion();")
rep(' ${progressionView()}', " ${!store?soundSettingsView():''}\n ${progressionView()}")
rep('    <button class="btn" data-act="score">ورقة النتايج</button>', '    ${soundControl(true)}\n    <button class="btn" data-act="score">ورقة النتايج</button>')
rep("    case 'cosSettings': openCosmetics('settings'); break;", '''    case 'testCardSound': runSoundTest(); break;
    case 'setCardSound':
      ++soundTestRequest; updateSoundTest('');
      cardAudioSetEnabled(!cardAudioEnabled());
      render();
      $('[data-act=setCardSound]')?.focus({preventScroll:true});
      break;
    case 'replayHomeCards': premiumReplayHome(); break;
    case 'cosSettings': openCosmetics('settings'); break;''')
rep("render();\n(async () => {", "cardAudioInit();\nrender();\n(async () => {")
if standalone:
 rep('const ROOM_API = true;', 'const ROOM_API = false;')
 rep('if (!ROOM_API) { S.ready=true; render(); return; }', "if (!ROOM_API) { if(location.protocol==='https:' && 'serviceWorker' in navigator) navigator.serviceWorker.register('./biriba-offline-sw.js').catch(()=>{}); S.ready=true; render(); return; }")
 rep("const RELEASE = 'بريبا أونلاين · تجريبية';", "const RELEASE = 'بريبا أوفلاين';")
 rep("const LOCAL_SAVE = 'biriba.online-site.local.v9';","const LOCAL_SAVE = 'biriba.local.v9';")
pout=Path(sys.argv[2]);pout.parent.mkdir(parents=True,exist_ok=True);pout.write_text(s)
