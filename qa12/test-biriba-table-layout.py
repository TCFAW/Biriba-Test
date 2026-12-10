"""Portable browser regression on generated QA builds, with no real room or server."""
import argparse
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('html', nargs='+', type=Path, help='built browser, offline or staged native index.html')
parser.add_argument('--browser', choices=('chromium','webkit'), default='chromium')
args = parser.parse_args()

setup = """() => {
  const {S,render} = window.__bir;
  S.cover=false;
  const r=S.G.r;
  r.turn=0; r.phase='play'; r.tAt=Date.now();
  r.hands[0]=Array.from({length:10},(_,i)=>40+i);
  const group=(id,c)=>({id,t:'r',s:0,lo:1,w:-1,c});
  r.melds[0]=Array.from({length:9},(_,i)=>group(10+i, i===0 ? Array.from({length:13},(_,j)=>j) : [13+i,26+i,52+i]));
  r.melds[1]=[group(21,[16,17,18]),group(22,[64,65,66])];
  render();
}"""
inspect = """() => {
 const box=document.querySelector('.zone.t0 .melds'), xy=e=>[e.getBoundingClientRect().left,e.getBoundingClientRect().top];
 const groups=[...box.querySelectorAll('.ml')].map(xy);
 const cards=[...box.querySelectorAll('[data-id="10"] .cd')].map(xy);
 const sv=box.scrollWidth-box.clientWidth;
 return {groups,cards,sv,bodyWidth:document.documentElement.scrollWidth,hand:document.querySelectorAll('.hand2 .hrow').length,slots:[...document.querySelectorAll('.packet-slot')].map(e=>e.innerText)};
}"""

with sync_playwright() as pw:
    opts = {'headless': True}
    if args.browser == 'chromium' and os.environ.get('CHROMIUM_PATH'):
        opts.update(executable_path=os.environ['CHROMIUM_PATH'],args=['--no-sandbox'])
    browser=getattr(pw,args.browser).launch(**opts)
    for target in args.html:
        for width,height in ((320,568),(390,844)):
            page=browser.new_page(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,reduced_motion='reduce')
            errors=[]
            page.on('pageerror',lambda e: errors.append(str(e)))
            page.goto(target.resolve().as_uri()+'?debug=1')
            page.locator('[data-act="local"]').first.click()
            page.locator('[data-act="startHotseat"]').click()
            page.evaluate(setup)
            for lang in ('ar','en'):
                page.evaluate('(lang)=>{document.documentElement.dir=lang==="ar"?"rtl":"ltr";window.__bir.render()}',lang)
                out=page.evaluate(inspect)
                groups, cards=out['groups'],out['cards']
                assert len(groups)==9 and all(abs(a[1]-b[1])<2 and abs(a[0]-b[0])>4 for a,b in zip(groups,groups[1:])),(target,width,lang,groups)
                assert len(cards)==13 and all(abs(a[0]-b[0])<2 and b[1]>a[1]+4 for a,b in zip(cards,cards[1:])),(target,width,lang,cards)
                assert out['sv']>0 and out['bodyWidth']<=width+1,(target,width,lang,out)
                assert out['hand']==1,(target,width,lang,out)
                assert len(out['slots'])==2 and all(not any(n in s for n in ('١','٢','1','2')) for s in out['slots']),(target,width,lang,out)
                scroll=page.evaluate("""()=>{const pane=()=>document.querySelector('.zone.t0 .melds'), el=pane();el.scrollLeft=100; if(!el.scrollLeft)el.scrollLeft=-100;const x=el.scrollLeft;window.__bir.render();return [x,pane().scrollLeft]}""")
                assert abs(scroll[0])>0 and abs(scroll[0]-scroll[1])<=1,(target,width,lang,scroll)
            page.evaluate('()=>{const {S,render}=window.__bir;S.G.r.hands[0].push(71);render()}')
            assert page.evaluate(inspect)['hand']==2,(target,width)
            assert not errors,errors
            print('PASS',target,f'{width}×{height}','Arabic / English: 9 groups, 13 stacked cards, scroll, 10→11 hand, two unlabeled packets')
            page.close()
    browser.close()
