from pathlib import Path
from PIL import Image, ImageDraw
from math import sin,cos,pi
root=Path(__file__).resolve().parents[1]
dark='#122D24'
def artwork(full=True):
    im=Image.new('RGBA',(1024,1024),dark if full else (0,0,0,0))
    if full:
        d=ImageDraw.Draw(im)
        for r in range(727,0,-1):
            a=min(1,r/725)
            d.ellipse((512-r,472-r,512+r,472+r),fill=(int(30-12*a),int(76-31*a),int(58-22*a)))
        d.rounded_rectangle((60,60,964,964),radius=211,outline='#C8A96C',width=6)
    def card(angle,x,y,back):
        c=Image.new('RGBA',(430,580)); a=ImageDraw.Draw(c)
        a.rounded_rectangle((9,10,417,568),radius=43,fill=('#8A2E3D' if back else '#F7E9CB'),outline=('#DCB878' if back else '#D4B16D'),width=12)
        a.rounded_rectangle((30,31,396,547),radius=28,outline=('#E6B677' if back else '#CEAE74'),width=3)
        if not back:
            ink='#153D2D'
            a.polygon([(215,130),(100,256),(111,327),(161,351),(215,323),(270,351),(319,327),(330,256)],fill=ink)
            a.ellipse((98,198,226,337),fill=ink)
            a.ellipse((204,198,332,337),fill=ink)
            a.polygon([(215,274),(179,404),(251,404)],fill=ink)
            for xx,yy in [(65,79),(366,489)]:
                a.polygon([(xx,yy-19),(xx+13,yy),(xx,yy+19),(xx-13,yy)],fill='#A14548')
        else:
            for k in range(77,357,36):
                a.line([(55,k),(366,k+88)],fill='#A85B5D',width=3)
        c=c.rotate(angle,Image.Resampling.BICUBIC,expand=True)
        im.alpha_composite(c,(int(x-c.width/2),int(y-c.height/2)))
    card(17,412,496,True); card(-12,582,515,False)
    return im
full=artwork().convert('RGB')
full.save(root/'release/Biriba-App-Icon.png',optimize=True)
full.save(root/'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png',optimize=True)
for f in (root/'ios/App/App/Assets.xcassets/Splash.imageset').glob('*.png'):
    img=Image.new('RGB',(2732,2732),dark); img.paste(full.resize((370,370),Image.Resampling.LANCZOS),(1181,1181)); img.save(f,optimize=True)
rs=root/'android/app/src/main/res'
fg=Image.new('RGBA',(1024,1024)); fg.alpha_composite(artwork(False).resize((760,760),Image.Resampling.LANCZOS),(132,132))
for dp,scale in [('mdpi',1),('hdpi',1.5),('xhdpi',2),('xxhdpi',3),('xxxhdpi',4)]:
    d=rs/f'mipmap-{dp}'
    for name in ('ic_launcher','ic_launcher_round'):
        full.resize((int(48*scale),)*2,Image.Resampling.LANCZOS).save(d/f'{name}.png')
    fg.resize((int(108*scale),)*2,Image.Resampling.LANCZOS).save(d/'ic_launcher_foreground.png')
for f in rs.glob('drawable*/splash.png'):
    with Image.open(f) as old: w,h=old.size
    img=Image.new('RGB',(w,h),dark); k=min(w,h)//3
    img.paste(full.resize((k,k),Image.Resampling.LANCZOS),((w-k)//2,(h-k)//2))
    img.save(f,optimize=True)
