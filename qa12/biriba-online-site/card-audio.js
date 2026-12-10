/* Biriba's original paper-on-felt cues. No media download or game rule dependency. */
const cardAudio = (() => {
  const KEY = 'biriba.card-sound.v1';
  let enabled = true, initialized = false, audio = null, media = null;
  let mediaGranted = false, gestureSeen = false, priming = false, playTicket = 0;
  const voices = new Set();
  let prior = null;
  const pending = new Map();
  // Card identity and hidden hands are deliberately not read.
  function snapshot(game, mode) {
    if (!game || !['local','online'].includes(mode)) return null;
    const r = game.r;
    return {table: JSON.stringify([mode, game.code]), round: r?.n, status: game.status, turn: r?.tn, phase: r?.phase,
      stock: r?.stock?.length || 0, pile: r?.pile?.length || 0,
      melds: (r?.melds || []).reduce((total,t)=>total+t.reduce((sum,m)=>sum+(m.c?.length||0),0),0),
      packet: (r?.pk || []).filter(Boolean).length, draft: !!r?.opening};
  }
  function transitions(before, next) {
    if (!before || !next || before.table !== next.table) return [];
    if (before.round !== next.round)
      return next.status === 'playing' && ['roundEnd','over','lobby'].includes(before.status) ? ['deal'] : [];
    if (next.round == null || before.status !== 'playing') return [];
    const cues = [];
    // A fast draw-and-discard may arrive as a single public update, even with unchanged pile size.
    const completedTurn = next.status === 'playing' && next.turn > before.turn && next.pile > 0 && before.phase !== 'packet';
    if (next.stock < before.stock || next.pile < before.pile ||
        (completedTurn && before.phase === 'draw' && next.stock === before.stock && before.pile === 1 && next.pile === 1)) cues.push('draw');
    if (!next.draft && next.melds > before.melds) cues.push('meld');
    if (next.pile > before.pile || completedTurn) cues.push('discard');
    if (next.packet > before.packet) cues.push('packet');
    return cues;
  }
  function forget(kind) {
    for (const [id,group] of pending) if (!kind || kind === group) {
      clearTimeout(id); pending.delete(id);
    }
  }

  // Deterministic, phone-speaker-friendly PCM. Paper scrape and felt taps overlap in the midrange.
  // The exact same clip feeds the retained media element and the Web Audio fallback.
  const rate=24000;
  const samples=new Map(), urls=new Map(), decoded=new Map();
  const profiles={
    home:  [.068,.151,[[0,.030,1550,.160], [.022,.034,930,.36]]],
    draw:  [.083,.162,[[0,.044,2240,.18], [.037,.034,1080,.33]]],
    discard:[.066,.191,[[0,.033,1370,.63], [.012,.043,795,.38]]],
    meld:  [.094,.172,[[0,.030,1600,.36], [.027,.029,1120,.32], [.056,.031,1960,.25]]],
    packet:[.117,.177,[[0,.041,900,.30], [.034,.033,1040,.46], [.074,.034,1530,.38]]],
    deal:  [.157,.156,[[0,.035,1660,.19], [.051,.035,1870,.25], [.109,.041,2120,.31]]],
    test:  [.153,.181,[[0,.040,1570,.41], [.044,.040,960,.54], [.102,.043,1710,.39]]]
  };
  function sample(kind) {
    if(samples.has(kind))return samples.get(kind);
    const profile=profiles[kind];
    if(!profile){const silent=new Float32Array(Math.ceil(rate*.06));samples.set(kind,silent);return silent;}
    const [duration,target,parts]=profile;
    const pcm=new Float32Array(Math.ceil(rate*duration));
    let seed=104729+kind.charCodeAt(0)*61;
    for(const [start,length,hz,tap] of parts){
      let fast=0,slow=0;
      const max=Math.ceil(length*rate),off=Math.round(start*rate);
      for(let i=0;i<max&&off+i<pcm.length;i++){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        const white=seed/2147483648-1;
        fast+=.54*(white-fast);slow+=.15*(white-slow);
        const t=i/rate, envelope=(1-Math.exp(-t*1200))*Math.exp(-t*68)*Math.min(1,(max-i)/100);
        const phase=2*Math.PI*hz*t*(1-5*t);
        const strike=(Math.sin(phase)+.31*Math.sin(phase*1.54))*.68;
        pcm[off+i]+=envelope*((fast-slow)*2.25+strike*tap);
      }
    }
    let peak=0,power=0;
    for(const value of pcm){peak=Math.max(peak,Math.abs(value));power+=value*value;}
    const gain=Math.min(.91/peak,target/Math.sqrt(power/pcm.length));
    for(let i=0;i<pcm.length;i++)pcm[i]*=gain;
    samples.set(kind,pcm);return pcm;
  }
  function wav(kind){
    if(urls.has(kind))return urls.get(kind);
    const pcm=sample(kind), bytes=new Uint8Array(44+pcm.length*2), dv=new DataView(bytes.buffer);
    const label=(off,s)=>{for(let i=0;i<s.length;i++)bytes[off+i]=s.charCodeAt(i);};
    label(0,'RIFF');dv.setUint32(4,bytes.length-8,true);label(8,'WAVE');label(12,'fmt ');
    dv.setUint32(16,16,true);dv.setUint16(20,1,true);dv.setUint16(22,1,true);dv.setUint32(24,rate,true);
    dv.setUint32(28,rate*2,true);dv.setUint16(32,2,true);dv.setUint16(34,16,true);
    label(36,'data');dv.setUint32(40,pcm.length*2,true);
    for(let i=0;i<pcm.length;i++)dv.setInt16(44+i*2,Math.round(pcm[i]*32767),true);
    let encoded='';for(const value of bytes)encoded+=String.fromCharCode(value);
    const source='data:audio/wav;base64,'+window.btoa(encoded);urls.set(kind,source);return source;
  }
  function audible(){return enabled&&!document.hidden;}
  function unlockWeb(){
    const Context=window.AudioContext||window.webkitAudioContext;
    if(!Context||!audible())return Promise.resolve(false);
    try{
      if(!audio||audio.state==='closed'){
        audio=new Context();decoded.clear();
      }
      if(audio.state==='running')return Promise.resolve(true);
      return Promise.resolve(audio.resume()).then(()=>audio?.state==='running',()=>false);
    }catch{return Promise.resolve(false);}
  }
  function playWeb(kind){
    if(!audible()||audio?.state!=='running')return false;
    try{
      if(!decoded.has(kind)){
        const pcm=sample(kind),b=audio.createBuffer(1,pcm.length,rate);
        b.getChannelData(0).set(pcm);decoded.set(kind,b);
      }
      const voice=audio.createBufferSource();voice.buffer=decoded.get(kind);voice.connect(audio.destination);
      voices.add(voice);voice.onended=()=>voices.delete(voice);voice.start();
      return true;
    }catch{return false;}
  }
  function stopPlayback(){
    ++playTicket;
    try{media?.pause();}catch{}
    for(const voice of voices){try{voice.stop();}catch{}}
    voices.clear();
  }
  function useMedia(kind, ticket, timeout){
    if(!window.Audio||!audible())return Promise.resolve(false);
    try{
      if(!media){
        media=new window.Audio();media.preload='auto';
        media.setAttribute('playsinline','');media.setAttribute('aria-hidden','true');
        document.body?.appendChild(media);
      }
      const url=wav(kind);
      if(media.src!==url)media.src=url;
      else media.currentTime=0;
      return new Promise(resolve=>{
        let done=false,timer;
        const finish=ok=>{
          if(done)return;done=true;
          clearTimeout(timer);
          media.removeEventListener('playing',started);
          media.removeEventListener('error',failed);
          if(ticket!==playTicket){resolve(false);return;}
          if(ok&&audible()){mediaGranted=true;resolve(true);}
          else{
            mediaGranted=false;
            try{media.pause();}catch{}
            resolve(false);
          }
        };
        const started=()=>{if(!media.paused&&media.readyState>=2)finish(true);},failed=()=>finish(false);
        media.addEventListener('playing',started);
        media.addEventListener('error',failed);
        timer=setTimeout(failed,timeout);
        try{const p=media.play();if(p&&typeof p.then==='function')p.then(()=>finish(true),failed);}
        catch{failed();}
      });
    }catch{return Promise.resolve(false);}
  }
  function gesture(e){
    // A touch pointerdown need not grant media activation on Safari; wait for touchend.
    if(!e.isTrusted||!audible()||(e.type==='pointerdown'&&e.pointerType&&e.pointerType!=='mouse')||
       e.target?.closest?.('[data-act="testCardSound"]'))return;
    gestureSeen=true;
    void unlockWeb();
    if(!mediaGranted&&!priming){
      priming=true;
      void useMedia('silent',++playTicket,400).finally(()=>{priming=false;});
    }
  }
  function init(){
    if(initialized)return;initialized=true;
    try{enabled=window.localStorage.getItem(KEY)!=='off';}catch{}
    for(const type of ['pointerdown','touchend','keydown','click'])document.addEventListener(type,gesture,{capture:true,passive:true});
    document.addEventListener('visibilitychange',()=>{if(document.hidden){forget();stopPlayback();}});
  }
  function play(kind){
    if(!audible()||!gestureSeen)return;
    const ticket=++playTicket;
    if(!window.Audio){playWeb(kind);return;}
    void useMedia(kind,ticket,200).then(ok=>{if(!ok&&ticket===playTicket)playWeb(kind);});
  }
  function test(){
    if(!audible())return Promise.resolve(false);
    gestureSeen=true;
    const web=unlockWeb(), ticket=++playTicket;
    // Start the real audible file synchronously inside the explicit Settings click.
    return useMedia('test',ticket,650).then(async ok=>{
      if(ok)return true;
      await Promise.race([web,new Promise(resolve=>setTimeout(()=>resolve(false),250))]);
      return ticket===playTicket&&playWeb('test');
    });
  }
  function queue(kind,index=0,delay=0,group='game'){
    if(!audible()||!gestureSeen)return;
    if(!delay){play(kind);return;}
    const id=setTimeout(()=>{pending.delete(id);play(kind);},delay);pending.set(id,group);
  }
  function observe(game,mode) {
    if(mode!=='home') forget('home');
    const next=snapshot(game,mode);
    if (prior?.table !== next?.table || prior?.round !== next?.round) forget('game');
    // An uncommitted opening is own-side UI only, never a public move cue.
    if (next?.draft && prior?.table === next.table && prior.round === next.round) next.melds=prior.melds;
    transitions(prior,next).forEach((kind,i)=>queue(kind,0,i*132));
    prior=next;
  }

  function setEnabled(on){
    enabled=!!on;
    try{window.localStorage.setItem(KEY,enabled?'on':'off');}catch{}
    if(!enabled){forget();stopPlayback();}
    return enabled;
  }
  return {init,observe,setEnabled,enabled:()=>enabled,home:(i,ms)=>queue('home',i,ms,'home'),cancelHome:()=>forget('home'),deal:()=>queue('deal'),test,sample,wav,snapshot,transitions};
})();
function cardAudioInit(){cardAudio.init();}
function cardAudioObserve(game,mode){cardAudio.observe(game,mode);}
function cardAudioEnabled(){return cardAudio.enabled();}
function cardAudioSetEnabled(on){return cardAudio.setEnabled(on);}
function cardAudioHome(index=0,delayMs=0){cardAudio.home(index,delayMs);}
function cardAudioCancelHome(){cardAudio.cancelHome();}
function cardAudioDeal(){cardAudio.deal();}
function cardAudioTest(){return cardAudio.test();}
