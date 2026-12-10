import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const bridge = readFileSync(new URL('./native-bridge.js',import.meta.url),'utf8');
function run(plugins = {}, native = true) {
 const fetch=(path,opts)=>({path,opts});
 return vm.runInNewContext(bridge+'\nBiribaNative',{URL, fetch, navigator:{}, Capacitor:{isNativePlatform:()=>native,Plugins:plugins}});
}
test('HTTPS transport is scoped, carries authorization, and declines redirects',async()=>{
 let seen;
 const http={request:async opts=>(seen=opts,{status:200,data:{ok:true}})};
 const b=run({CapacitorHttp:http});
 const r=await b.request('/api/action',{method:'POST',headers:{Authorization:'Bearer dummy'},body:'{"x":1}'});
 assert.equal(seen.url,'https://biriba-online-beta.typical-weaver.workers.dev/api/action');
 assert.equal(seen.headers.Authorization,'Bearer dummy');
 assert.equal(seen.data.x,1); assert.equal(seen.disableRedirects,true);
 assert.equal(r.ok,true); assert.equal((await r.json()).ok,true);
 for(const path of ['https://example.net/api/action','/not-allowed','//example.net/api/action']) await assert.rejects(b.request(path,{}));
});
test('server rejection and cancellation remain errors',async()=>{
 const b=run({CapacitorHttp:{request:async()=>({status:409,data:'{"error":"stale"}'})}});
 const r=await b.request('/api/state?code=ABCD',{method:'GET'});assert.equal(r.ok,false);assert.equal((await r.json()).error,'stale');
 await assert.rejects(b.request('/api/state',{method:'GET',signal:{aborted:true}}));
 await assert.rejects(run().request('/api/state',{}));
});
test('sharing uses web fallback URL, native share sheet, clipboard and haptics',async()=>{
 const calls=[];
 const b=run({Share:{share:async p=>calls.push(p.url)},Clipboard:{write:async p=>calls.push(p.string)},Haptics:{impact:async p=>calls.push(p.style)}});
 const url=b.invite('ABCD').href;
 assert.equal(url,'https://biriba-online-beta.typical-weaver.workers.dev/?room=ABCD');
 await b.share({url,title:'بريبا',text:'invite'});await b.copy('ABCD');b.tap();
 assert.deepEqual(calls,[url,'ABCD','LIGHT']);
});
test('ordinary browser uses same-origin fetch',async()=>{
 const r=await run({},false).request('/api/state?code=ABCD',{method:'GET'});
 assert.equal(r.path,'/api/state?code=ABCD');
});
