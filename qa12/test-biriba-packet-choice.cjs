const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');
const html = fs.readFileSync(process.argv[2] || 'biriba-mobile-site/dist/index.html','utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
const {B, AI} = vm.runInNewContext(scripts.find(s=>s.includes('const B ='))+'\n'+scripts.find(s=>s.includes('const AI ='))+'\n({B,AI})');
const read = a=>JSON.parse(JSON.stringify(a));
const act = (g,seat,a) => {const out=B.apply(g,seat,a);assert.ok(!out.err,out.err);return out.G};
function fixture(enabled=true, seat=0) {
 let g=B.newGame('test','p0');
 g.seats=[0,1,2,3].map(i=>({id:'p'+i,name:'Player '+i}));
 if(enabled) g.packetChoiceEnabled=true;
 g=act(g,0,{k:'start',rnd:AI.rng(10)});
 g.r.turn=seat;g.r.phase='play';g.r.need=[0,0];
 return g;
}
const card=(s,r)=>13*s+r-1;
const run=[card(0,3),card(0,4),card(0,5)];
{
 let g=fixture(), r=g.r; r.hands[0]=run.slice();
 const p=read(r.packets[1]), left=read(r.packets[0]), tn=r.tn;
 g=act(g,0,{k:'meld',cards:run});assert.equal(g.r.phase,'packet');
 assert.equal(g.r.packetChoice,'play');assert.equal(g.r.turn,0);assert.equal(g.r.tn,tn);assert.equal(g.r.pk[0],false);
 assert.deepEqual(read(g.r.packets),[left,p]);
 assert.ok(B.apply(g,1,{k:'choosePacket',packet:1}).err);
 assert.ok(B.apply(g,0,{k:'choosePacket',packet:'1'}).err);
 assert.ok(B.apply(g,0,{k:'choosePacket',packet:2}).err);
 assert.ok(B.apply(g,0,{k:'draw',src:'stock'}).err);
 assert.ok(B.apply(g,0,{k:'discard',card:run[0]}).err);
 g=act(g,0,{k:'choosePacket',packet:1});
 assert.deepEqual(read(g.r.hands[0]),p);
 assert.deepEqual(read(g.r.packets),[left,[]]);
 assert.equal(g.r.pkHolder[0],0);assert.equal(g.r.pkPlayed[0],false);assert.equal(g.r.phase,'play');assert.equal(g.r.tn,tn);
 assert.ok(B.apply(g,0,{k:'choosePacket',packet:0}).err);assert.ok(B.apply(g,0,{k:'undo'}).err);
 g=act(g,0,{k:'discard',card:p[0]}); assert.equal(g.r.pkPlayed[0],true);assert.equal(g.r.turn,1);
 g.r.phase='play';g.r.hands[1]=run.slice();
 g=act(g,1,{k:'meld',cards:run});assert.equal(g.r.phase,'play');assert.equal(g.r.turn,1);
 assert.deepEqual(read(g.r.hands[1]),left);assert.deepEqual(read(g.r.packets),[[],[]]);
 assert.equal(g.r.pkHolder[1],1);assert.equal(g.r.pkPlayed[1],false);
}
{
 let g=fixture();g.r.hands[0]=[34];
 const p=read(g.r.packets[1]), tn=g.r.tn;
 g=act(g,0,{k:'discard',card:34});assert.equal(g.r.phase,'packet');assert.equal(g.r.packetChoice,'discard');
 assert.equal(g.r.tn,tn);
 g=act(g,0,{k:'choosePacket',packet:1});
 assert.deepEqual(read(g.r.hands[0]),p);
 assert.equal(g.r.pkPlayed[0],false);assert.equal(g.r.turn,1);assert.equal(g.r.tn,tn+1);
 // After the predecessor's last draw and discard, a received-but-unused packet
 // still does not unlock an extra turn.
 g.r.turn=3;g.r.phase='draw';g.r.stock=[43];g.r.hands[3]=[9,11];
 g=act(g,3,{k:'draw',src:'stock'});g=act(g,3,{k:'discard',card:9});assert.equal(g.status,'roundEnd');
 assert.equal(g.r.pkPlayed[0],false);assert.equal(g.r.last,false);
}
{
 let g=fixture(false,1);g.r.hands[1]=[34];const p=read(g.r.packets[1]);
 g=act(g,1,{k:'discard',card:34});assert.equal(g.r.phase,'draw');assert.equal(g.r.turn,2);
 assert.deepEqual(read(g.r.hands[1]),p);
}
{
 let g=fixture();g.r.hands[0]=run.slice();g.r.need[0]=90;
 assert.ok(B.apply(g,0,{k:'meld',cards:run}).err);
 assert.equal(g.r.phase,'play');assert.equal(g.r.packets[0].length,11);
}
{
 let g=fixture();g.r.hands[0]=[34];g=act(g,0,{k:'discard',card:34});
 const seen=[], states=AI.turn(g,0,'hard',()=>0.75,a=>seen.push(a));
 assert.equal(states.at(-1).r.turn,1);assert.deepEqual(read(seen),[{k:'choosePacket',packet:1}]);
}
{
 let g=fixture();g.r.hands[0]=[34];
 const seen=[], states=AI.turn(g,0,'hard',()=>0.25,a=>seen.push(a));
 assert.equal(states.at(-1).r.turn,1);assert.deepEqual(read(seen),[{k:'discard',card:34},{k:'choosePacket',packet:0}]);
}
console.log('PASS: authorized choice; two physical packets; second automatic; meld/discard continuity; last stock; legacy; threshold; bot choice.');
