const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm');
const source = fs.readFileSync(__dirname+'/packet-notice.js','utf8');
const g=(pk=[false,false],pkHolder=[-1,-1],n=1,code='abc')=>({code,r:{n,pk,pkHolder}});
const buildContext = () => {
  class El {constructor(){ this.children=[]; } append(...x){this.children.push(...x);} replaceChildren(...x){this.children=x;}}
  const target=new El();
  return vm.createContext({window:{clearTimeout(){}},setTimeout(){},document:{createElement:()=>new El(),createTextNode:x=>x},$:()=>target,target,Date:{now:()=>100},nameOf:n=>['صاحب الباكيه','خصم','زميل','خصم تاني'][n],tName:n=>['بحري','سموحة'][n],tr:x=>x,g,S:{mode:'online',G:g()},language:'ar'});
};
for (const mode of ['online','local']) {
 const ctx=buildContext(), run=s=>vm.runInContext(s,ctx);
 run(source);
 const players=run(`S.mode='${mode}'; paintPacketNotice(); target.children.length`);
 assert.equal(players,0);
 assert.equal(run("S.G=g([false,false]); S.G.r.phase='packet'; paintPacketNotice(); target.children.length"),0);
 assert.equal(run("S.G=g([true,false],[0,-1]); paintPacketNotice(); target.children[0].children[1].children[0].textContent"),'الباكيه اتاخد');
 assert.equal(run("target.children[0].children[1].children[1].children[0].textContent"),'صاحب الباكيه');
 assert.equal(run("target.children[0].children[1].children[1].children[2].textContent"),'بحري');
 assert.equal(run("let before=target.children[0]; paintPacketNotice(); before === target.children[0]"),true);
 assert.equal(run("S.G=g([true,true],[0,1]); paintPacketNotice(); target.children.length"),2);
 assert.equal(run("S.G=g([true,false],[0,-1]); paintPacketNotice(); target.children.length"),1);
 assert.equal(run("S.G=g([true,false],[0,-1],2); paintPacketNotice(); target.children.length"),0);
 assert.equal(run("S.G=g([true,false],[0,-1],2,'other'); paintPacketNotice(); target.children.length"),0);
}
for(const file of ['browser/index.html','../biriba-mobile-site/dist/index.html']) {
 const html=fs.readFileSync(__dirname+'/'+file,'utf8');
 assert(html.includes(source.trim()));
 assert(html.includes('id="packet-notice" role="status"'));
 assert(html.includes('"الباكيه اتاخد": "Packet picked up"'));
}
console.log('PASS: online and local packet receipts, pre-choice silence, team and player labels, stable polling, second packet, undo, and no stale replay.');
