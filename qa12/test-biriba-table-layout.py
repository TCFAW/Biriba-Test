from pathlib import Path
from playwright.sync_api import sync_playwright

fixture = """() => {
 const {S, render} = window.__bir;
 S.cover=false; S.shown=0; S.G.r.turn=0; S.G.r.tAt=Date.now();
 S.G.r.phase='packet'; S.G.r.packetChoice='play';
 S.G.r.hands[0]=[];
 S.G.r.melds[0]=[
  {id:10,t:'r',s:0,lo:1,w:-1,c:Array.from({length:13},(_,i)=>i)},
  {id:11,t:'r',s:1,lo:3,w:-1,c:[15,16,17,18,19,20,21]},
  {id:12,t:'s',r:3,w:-1,c:[2,15,28,41]},
  {id:13,t:'r',s:2,lo:6,w:-1,c:[31,32,33]},
  {id:14,t:'r',s:3,lo:6,w:-1,c:[44,45,46]}
 ];
 S.G.r.melds[1]=[
  {id:21,t:'r',s:0,lo:3,w:-1,c:[54,55,56,57]},
  {id:22,t:'r',s:1,lo:3,w:-1,c:[67,68,69]}
 ];
 render();
 return [...S.G.r.packets[1]];
}"""
inspect = """() => {
 const rect=e=>e.getBoundingClientRect();
 const zones=[...document.querySelectorAll('.zone .melds')].map(box=>{
 const melds=[...box.querySelectorAll('.ml')]; const rows=[...box.querySelectorAll('.meld-card-row')];
 return {rect:rect(box).toJSON(), height:box.scrollHeight,
 melds:melds.map(e=>rect(e).toJSON()),
 rows:rows.map(e=>({cards:e.children.length,width:rect(e.querySelector('.cd')).width,
 font:parseFloat(getComputedStyle(e.querySelector('.cd b')).fontSize),
 step:parseFloat(e.style.getPropertyValue('--meld-step')),
 visibleBounds:[rect(e.firstChild).left,rect(e.lastChild).right]}))};
 });
 const slots=[...document.querySelectorAll('.packet-slot')].map(e=>({r:rect(e).toJSON(), text:e.innerText,
 number:[...e.querySelectorAll(':scope > span:not(.packet-back)')].some(x=>getComputedStyle(x).display!=='none')}));
 return {zones, slots, horizontal:document.documentElement.scrollWidth};
}"""

with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path='/tmp/biriba-chrome/chrome',headless=True,args=['--no-sandbox'])
 for target in ('environment','standalone'):
  for w,h in ((320,568),(390,844),(430,932),(844,390)):
   page=browser.new_page(viewport={'width':w,'height':h},is_mobile=True,has_touch=True)
   errors=[]
   page.on('pageerror',lambda e: errors.append(str(e)))
   page.goto(f'file:///tmp/biriba-layout-{target}.html?debug=1')
   page.locator('[data-act="local"]').first.click()
   page.locator('[data-act="startHotseat"]').click()
   expected=page.evaluate(fixture)
   layout=page.evaluate(inspect)
   assert layout['horizontal']<=w,(target,w,layout['horizontal'])
   assert len(layout['slots'])==2,(target,w,layout['slots'])
   for x in layout['slots']:
    assert not x['number'] and all(n not in x['text'] for n in ('١','٢','1','2')),(target,w,x)
    assert x['r']['width']>=39 and x['r']['height']>=48,(target,w,x)
    assert x['r']['left']>=-1 and x['r']['right']<=w+1 and x['r']['bottom']<h,(target,w,x)
   if h>w:
    for zone in layout['zones']:
     ms=zone['melds']
     assert all(a['bottom'] < b['top'] and abs(a['left']-b['left'])<2 for a,b in zip(ms,ms[1:])),(target,w,ms)
     assert all(r['width']>=42 and r['font']>=14 and r['step']>=23 and r['visibleBounds'][0]>=zone['rect']['left']-1 and r['visibleBounds'][1]<=zone['rect']['right']+1 for r in zone['rows']),(target,w,zone)
    long=page.locator('.ml[data-id="10"] .cd')
    assert long.count()==13
    scroll=page.evaluate("""() => {const box=document.querySelector('.zone.t0 .melds');box.scrollTop=180;const before=box.scrollTop;window.__bir.render();return [before,document.querySelector('.zone.t0 .melds').scrollTop]}""")
    assert scroll[0]>0 and scroll[0]==scroll[1],scroll
   else:
    assert page.locator('.meld-card-row').count()==0
   page.locator('.packet-slot[data-packet="1"]').tap()
   page.wait_for_function("window.__bir.S.G.r.phase === 'play'")
   actual=page.evaluate("window.__bir.S.G.r.hands[0]")
   assert actual==expected,(target,w,actual,expected)
   assert not errors,errors
   if target=='environment' and w==390:
    page.reload();page.locator('[data-act="resumeLocal"]').click();page.evaluate(fixture)
    page.screenshot(path='/tmp/biriba-layout-390.png')
   print('PASS',target,f'{w}×{h}',[(round(s['r']['width']),round(s['r']['height'])) for s in layout['slots']])
   page.close()
 browser.close()
