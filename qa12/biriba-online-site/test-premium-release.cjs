const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const context=vm.createContext({ROOM_API:true,RELEASE:'preview',localSave:()=>false,card:id=>'<div class="cd" data-id="'+id+'"></div>'});
vm.runInContext(fs.readFileSync(__dirname+'/premium-ui.js','utf8'),context);
const run=s=>vm.runInContext(s,context);
const home=run('premiumHomeView()');
assert.equal((home.match(/data-prem-card="/g)||[]).length,7);
for(const act of ['onlineSetup','aiSetup','local','help','replayHomeCards']) assert(home.includes('data-act="'+act+'"'));
context.ROOM_API=false;
assert(!run('premiumHomeView()').includes('data-act="onlineSetup"'));
context.localSave=()=>true;
assert(run('premiumHomeView()').includes('data-act="resumeLocal"'));
for (const path of ['browser/index.html','../biriba-mobile-site/dist/index.html']) {
 const html=fs.readFileSync(__dirname+'/'+path,'utf8');
 for(const hook of ['cardAudioInit();','cardAudioObserve(S.G,S.mode);','premiumHomeMounted(next);','premiumRefreshHome(active,next)','cardAudioDeal();','soundControl(true)','role="switch"','packetHolderBadge()']) assert(html.includes(hook),path+': '+hook);
 for(const script of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(script[1]);
}
console.log('PASS: seven home cards, main entry points, saved game, online/offline, sound settings and previous packet indicator.');
