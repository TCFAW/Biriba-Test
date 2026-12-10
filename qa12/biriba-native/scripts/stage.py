from pathlib import Path
import sys

root = Path(__file__).resolve().parent.parent
source = Path(sys.argv[1]) if len(sys.argv)>1 else root/'vendor/index.html'
s = source.read_text(encoding='utf-8')
def replace_once(a,b):
    global s
    assert s.count(a)==1, a
    s=s.replace(a,b)
replace_once('</head>', '<link rel="stylesheet" href="native.css">\n<script src="capacitor-runtime.js"></script><script src="native-bridge.js"></script>\n</head>')
replace_once('const result = await fetch(path, {','const result = await BiribaNative.request(path, {')
replace_once("const url = new URL('/',location.origin);\n  url.searchParams.set('room',roomLink.code);","const url = BiribaNative.invite(roomLink.code);")
replace_once("if (navigator.share) await navigator.share({title:tr('بريبا أونلاين'),text:tr('تعالى على ترابيزة بريبا'),url:url.href});\n    else if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(url.href); toast('لينك الترابيزة اتنسخ',true); }\n    else window.prompt(tr('انسخ لينك الترابيزة'),url.href);","await BiribaNative.share({title:tr('بريبا أونلاين'),text:tr('تعالى على ترابيزة بريبا'),url:url.href});")
replace_once("case 'copy': navigator.clipboard?.writeText(S.code).then","case 'copy': BiribaNative.copy(S.code).then")
replace_once("if (S.mode === 'local') { S.sel.clear(); S.mark = null; S.G = res.G; onState(); return true; }","if (S.mode === 'local') { BiribaNative.tap(); S.sel.clear(); S.mark = null; S.G = res.G; onState(); return true; }")
replace_once("S.sel.clear(); S.mark = null; acceptRoom(link,j);","if (!quiet) BiribaNative.tap(); S.sel.clear(); S.mark = null; acceptRoom(link,j);")
(root/'www').mkdir(exist_ok=True)
(root/'www/index.html').write_text(s, encoding='utf-8')
for name in ('native-bridge.js','native.css'):
    (root/'www'/name).write_bytes((root/'scripts'/name).read_bytes())
(root/'www/capacitor-runtime.js').write_bytes((root/'node_modules/@capacitor/core/dist/capacitor.js').read_bytes())
