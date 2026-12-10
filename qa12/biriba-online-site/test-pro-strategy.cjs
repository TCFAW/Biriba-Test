const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync(process.argv[2] || 'browser/index.html', 'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const {B,AI} = vm.runInNewContext(scripts.find(s => s.includes('const B ='))+'\n'+scripts.find(s => s.includes('const AI ='))+'\n({B,AI})');
function game() {
 const g=B.newGame('TEST','host');
 g.seats=Array.from({length:4},(_,i)=>({id:'bot'+i,name:'Bot '+i,bot:'pro'}));
 const x=B.apply(g,0,{k:'start',rnd:AI.rng(992)}).G;
 const r=x.r; r.turn=0;r.trump=3;r.need=[0,0];r.melds=[[],[]];r.stock=Array.from({length:32},(_,i)=>i+36);r.pile=[20,34];r.hands[0]=[0,2,104,18,32,49];r.phase='play';return x;
}
let actions=[];const g=game();AI.turn(g,0,'pro',AI.rng(13),a=>actions.push(a));
assert(actions.some(a=>a.k==='discard'));
assert(!actions.some(a=>a.k==='meld'&&[0,2,104].every(c=>a.cards.includes(c))),JSON.stringify(actions));
const forced=game();forced.r.stock.length=4;actions=[];AI.turn(forced,0,'pro',AI.rng(13),a=>actions.push(a));
assert(actions.some(a=>a.k==='meld'&&[0,2,104].every(c=>a.cards.includes(c))),JSON.stringify(actions));
const draw=game();draw.r.hands[0]=[0,4,17,31,48,104];draw.r.phase='draw';actions=[];AI.turn(draw,0,'pro',AI.rng(13),a=>actions.push(a));
assert.equal(actions[0]?.k,'draw');assert.equal(actions[0]?.src,'stock',JSON.stringify(actions));
const fresh=game();fresh.r.phase='draw';
let snap=B.apply(fresh,0,{k:'draw',src:'pile'}).G;
assert.deepEqual(Array.from(snap.r.seen[0]),[20,34]);
snap=B.apply(snap,0,{k:'undo'}).G;
assert.deepEqual(Array.from(snap.r.seen[0]),[20,34]);
snap=B.apply(snap,0,{k:'discard',card:34}).G;
assert.deepEqual(Array.from(snap.r.seen[0]),[20]);
console.log('PASS: Pro holds Ace–Joker–3 early, can use it when required, ignores a dead short pile, and tracks only public pickups.');
