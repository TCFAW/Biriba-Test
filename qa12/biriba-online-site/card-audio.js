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

  // Deterministic, phone-speaker-friendly PCM built only from filtered noise: no tones, so cards
  // sound like paper and felt rather than beeps. snap = card edge slapping down, slide = card
  // dragged across the cloth, thud = the soft low body of a card landing on felt.
  // The exact same clip feeds the retained media element and the Web Audio fallback.
  const rate=24000;
  const samples=new Map(), urls=new Map(), decoded=new Map();
  // [length s, unused, parts]; part = [kind, start s, length s, filter centre Hz (or [from,to] sweep), gain, thud gain]
  const profiles={
    home:   [.09,.17,[['snap',0,.05,2600,.9,.35]]],
    draw:   [.13,.16,[['slide',0,.10,[1400,3600],.3,0],['snap',.085,.04,3000,1,.25]]],
    discard:[.11,.19,[['snap',0,.06,2200,1,.75]]],
    meld:   [.15,.17,[['snap',0,.045,2700,.85,.4],['snap',.045,.045,2400,.8,.4],['snap',.09,.05,2550,.9,.5]]],
    packet: [.20,.17,[['slide',0,.12,[1100,3000],.6,0],['snap',.1,.05,2000,1,.8],['snap',.15,.045,2600,.7,.3]]],
    deal:   [.24,.16,[0,1,2,3,4,5,6].map(i=>['snap',i*.028,.04,2300+((i*7)%5)*180,.55+.07*i,i===6?.6:.15])],
    test:   [.22,.18,[['slide',0,.11,[1300,3400],.6,0],['snap',.1,.06,2300,1,.7]]]
  };
  function bandpass(f0,q){
    const w=2*Math.PI*f0/rate,al=Math.sin(w)/(2*q),a0=1+al;
    return [al/a0,0,-al/a0,-2*Math.cos(w)/a0,(1-al)/a0];
  }
  function sample(kind) {
    if(samples.has(kind))return samples.get(kind);
    const profile=profiles[kind];
    if(!profile){const silent=new Float32Array(Math.ceil(rate*.06));samples.set(kind,silent);return silent;}
    const [duration,,parts]=profile;
    const pcm=new Float32Array(Math.ceil(rate*duration));
    let seed=104729+kind.charCodeAt(0)*61;
    const noise=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1;};
    for(const [type,start,length,hz,gain,thud] of parts){
      const max=Math.ceil(length*rate),off=Math.round(start*rate);
      let x1=0,x2=0,y1=0,y2=0,low=0,c=type==='slide'?null:bandpass(hz,.9);
      for(let i=0;i<max&&off+i<pcm.length;i++){
        const t=i/rate,u=i/max;
        if(type==='slide'&&i%48===0)c=bandpass(hz[0]+(hz[1]-hz[0])*u,1.3);
        const x=noise();
        const y=c[0]*x+c[2]*x2-c[3]*y1-c[4]*y2;x2=x1;x1=x;y2=y1;y1=y;
        // snap: 1 ms attack, fast decay. slide: a rounded swell over its whole length.
        const env=type==='slide'?Math.sin(Math.PI*u)**1.5:(1-Math.exp(-t*900))*Math.exp(-t*85);
        low+=.035*(x-low);
        const body=thud?thud*(1-Math.exp(-t*700))*Math.exp(-t*45)*low*7:0;
        pcm[off+i]+=gain*env*y*2.4+body;
      }
    }
    for(let i=0,n=Math.min(48,pcm.length);i<n;i++)pcm[pcm.length-1-i]*=i/n;
    // Gentle saturation keeps the snaps loud on small phone speakers without clipping:
    // pick the drive that gives every clip the same punch (peak about 5x its RMS level).
    let peak=0;
    for(const value of pcm)peak=Math.max(peak,Math.abs(value));
    const crest=d=>{let m=0,q=0;for(const v of pcm){const y=Math.tanh(d*v/peak);m=Math.max(m,Math.abs(y));q+=y*y;}return m/Math.sqrt(q/pcm.length);};
    let lo=.2,hi=8;
    for(let k=0;k<22;k++){const mid=(lo+hi)/2;if(crest(mid)>5)lo=mid;else hi=mid;}
    let top=0;
    for(let i=0;i<pcm.length;i++){pcm[i]=Math.tanh(lo*pcm[i]/peak);top=Math.max(top,Math.abs(pcm[i]));}
    for(let i=0;i<pcm.length;i++)pcm[i]*=.86/top;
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
