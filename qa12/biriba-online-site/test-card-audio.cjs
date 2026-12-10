const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const js=fs.readFileSync(__dirname+'/card-audio.js','utf8');
const clips=['silent','home','draw','discard','meld','packet','deal','test'];
function harness(opts={}){
 const media=[],voice=[],events=new Map(), delays=new Map(), storage=new Map();
 let serial=0, gesture=false, elements=0, pauses=0;
 class Audio{
   constructor(){elements++;this.paused=true;this.readyState=4;this.listeners=new Map();}
   setAttribute(){}
   pause(){pauses++;this.paused=true;}
   addEventListener(type,f){this.listeners.set(type,f);}
   removeEventListener(type,f){if(this.listeners.get(type)===f)this.listeners.delete(type);}
   play(){
     media.push({src:this.src,gesture});
     if(opts.mediaDenied||(!gesture&&!this.granted))return Promise.reject(new Error('blocked'));
     this.granted=true;this.paused=false;
     return Promise.resolve();
   }
 }
 class AudioContext{
   constructor(){this.state=opts.webDenied?'suspended':'running';this.destination={};}
   resume(){return opts.webDenied?Promise.reject(new Error('blocked')):Promise.resolve();}
   createBuffer(channels,len){const a=new Float32Array(len);return {getChannelData:()=>a};}
   createBufferSource(){const node={connect(){},start(){voice.push(node.buffer.getChannelData(0));},stop(){},onended:null};return node;}
 }
 const document={hidden:false,addEventListener:(k,v)=>events.set(k,v)};
 const window={...(opts.noMedia?{}:{Audio}),...(opts.noWeb?{}:{AudioContext}),btoa,
  localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}};
 const c=vm.createContext({window,document,setTimeout(fn,d){let id=++serial;delays.set(id,{fn,d});return id;},clearTimeout(id){delays.delete(id);}});
 const run=s=>vm.runInContext(s,c);
 run(js);
 const urls=Object.fromEntries(clips.map(k=>[run('cardAudio.wav('+JSON.stringify(k)+')'),k]));
 const trigger=(type,ext={})=>{gesture=true;try{events.get(type)({type,isTrusted:true,...ext});}finally{gesture=false;}};
 const touchTest=()=>{gesture=true;try{return run('cardAudioTest()');}finally{gesture=false;}};
 const starts=()=>media.splice(0).map(x=>({...x,kind:urls[x.src]}));
 const flush=()=>{for(const [id,{fn}] of [...delays.entries()].sort((a,b)=>a[1].d-b[1].d)){if(delays.delete(id))fn();}};
 return {run,starts,voice,document,trigger,flush,storage,touchTest,get elements(){return elements;},get pauses(){return pauses;}};
}
const idle=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
async function main(){
 const h=harness();
 // Check volume before any hardware assumptions; verify the bytes actually sent to HTMLAudio.
 for(const k of clips){
   const pcm=h.run('cardAudio.sample('+JSON.stringify(k)+')');
   const raw=Buffer.from(h.run('cardAudio.wav('+JSON.stringify(k)+')').split(',')[1],'base64');
   assert.equal(raw.subarray(0,4).toString(),'RIFF');assert.equal(raw.subarray(8,12).toString(),'WAVE');
   assert.equal(raw.readUInt32LE(24),24000);assert.equal(raw.readUInt16LE(22),1);assert.equal(raw.readUInt16LE(34),16);
   assert.equal(raw.readUInt32LE(40),pcm.length*2);
   let max=0,sq=0;for(let i=0;i<pcm.length;i++){const v=raw.readInt16LE(44+i*2)/32767;max=Math.max(max,Math.abs(v));sq+=v*v;}
   const rms=Math.sqrt(sq/pcm.length);
   if(k==='silent'){assert.equal(max,0);continue;}
   assert(max>.65&&max<.92,k+' peak '+max);assert(rms>.14&&rms<.21,k+' RMS '+rms);
 }
 const kind=()=>h.starts().map(o=>o.kind);
 h.run('cardAudioInit();cardAudioHome()');assert.deepEqual(kind(),[]);
 h.trigger('pointerdown',{pointerType:'touch'});assert.deepEqual(kind(),[]);assert.equal(h.elements,0);
 h.trigger('click',{isTrusted:false});assert.deepEqual(kind(),[]);
 h.trigger('touchend');await idle();assert.deepEqual(h.starts().map(x=>[x.kind,x.gesture]),[['silent',true]]);
 h.run('cardAudioHome(0);cardAudioHome(1,66);cardAudioHome(2,130)');
 await idle();assert.deepEqual(kind(),['home']);
 h.flush();await idle();assert.deepEqual(kind(),['home','home']);assert.equal(h.elements,1);
 h.run('cardAudioHome(2,100);cardAudioCancelHome()');h.flush();assert.deepEqual(kind(),[]);
 h.run('cardAudioHome(2,100);cardAudioObserve(null,"local")');h.flush();assert.deepEqual(kind(),[]);
 h.run('cardAudioDeal()');await idle();assert.deepEqual(kind(),['deal']);
 h.run("const s=(x={})=>{const {n=1,code='a',st='playing',stock=40,pile=2,mel=0,phase='draw',tn=1,opening=false,pk=[false,false]}=x;return {code,status:st,r:{n,stock:Array(stock),pile:Array(pile),melds:[[...(mel?[{c:Array(mel)}]:[])],[]],phase,tn,opening:opening?{}:null,pk}}};const obs=x=>cardAudioObserve(s(x),'online');");
 const step=async (arg,expected)=>{h.run('obs('+arg+')');await idle();assert.deepEqual(kind(),expected);};
 await step('{}',[]); // Join never replays old actions.
 await step("{stock:39,phase:'play'}",['draw']);
 await step("{stock:39,phase:'play'}",[]);
 await step("{stock:39,phase:'play',mel:3,opening:true}",[]);
 await step("{stock:39,phase:'play'}",[]);
 await step("{stock:39,phase:'play',mel:3,opening:true}",[]);
 await step("{stock:39,phase:'play',mel:3}",['meld']);
 await step("{stock:39,phase:'play',mel:3}",[]);
 await step("{stock:39,phase:'packet',mel:3,pile:3}",['discard']);
 await step("{stock:39,phase:'draw',mel:3,pile:3,tn:2,pk:[true,false]}",['packet']);
 await step("{stock:39,phase:'draw',mel:3,pile:3,tn:2,pk:[true,false],st:'roundEnd'}",[]);
 await step("{n:2}",['deal']);
 await step("{code:'b',pile:1}",[]);
 await step("{code:'b',pile:1,tn:2}",['draw']);h.flush();await idle();assert.deepEqual(kind(),['discard']);
 h.run('cardAudioHome(1,100)');h.document.hidden=true;h.trigger('visibilitychange');h.flush();await idle();assert.deepEqual(kind(),[]);assert(h.pauses);
 h.document.hidden=false;h.run('cardAudioSetEnabled(false);cardAudioHome()');assert.equal(h.storage.get('biriba.card-sound.v1'),'off');assert.equal(await h.touchTest(),false);assert.deepEqual(kind(),[]);
 h.run('cardAudioSetEnabled(true)');assert.equal(h.storage.get('biriba.card-sound.v1'),'on');assert.equal(await h.touchTest(),true);
 assert.deepEqual(h.starts().map(x=>[x.kind,x.gesture]),[['test',true]]);assert.equal(h.elements,1);
 const direct=harness({noWeb:true});direct.run('cardAudioInit()');
 direct.trigger('click',{target:{closest:s=>s.includes('testCardSound')?{}:null}});
 assert.equal(direct.elements,0);assert.equal(await direct.touchTest(),true);
 assert.deepEqual(direct.starts().map(x=>[x.kind,x.gesture]),[['test',true]]);
 const web=harness({mediaDenied:true});web.run('cardAudioInit()');
 assert.equal(await web.touchTest(),true);assert.equal(web.voice.length,1);
 assert(web.voice[0].some(x=>Math.abs(x)>.8));
 const blocked=harness({mediaDenied:true,webDenied:true});blocked.run('cardAudioInit()');
 assert.equal(await blocked.touchTest(),false);
 console.log('PASS: playable WAV PCM/range, synchronous trusted sample, retained media replay and WebAudio fallback, truthful block, mute, private draft and packet/poll dedupe');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
