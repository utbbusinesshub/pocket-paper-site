"""Build an installable, privacy-preserving PWA from Pawper's existing static pages."""
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET
import hashlib, json, shutil, sys, re, base64

root=Path(sys.argv[1] if len(sys.argv)>1 else 'dist')
assets=Path(__file__).resolve().parent.parent/'pwa'
pwa=root/'pwa'
pwa.mkdir(parents=True,exist_ok=True)
for f in assets.glob('icon-*.png'):shutil.copy2(f,pwa/f.name)
# Stable crawlable PNG favicon, exact rasterization of the original pink paw SVG.
(root/'favicon.png').write_bytes(base64.b64decode((assets/'favicon-pink-paw.png.b64').read_text(encoding='ascii').strip(),validate=True))
shutil.copy2(assets/'install.js',pwa/'install.js')
install_version=hashlib.sha256((pwa/'install.js').read_bytes()).hexdigest()[:12]
locales={
 'en':('/','Install Pawper','Private, free PDF tools. Sign, merge, split and more.'),
 'ru':('/ru/','Установить Pawper','Бесплатные инструменты PDF с обработкой на устройстве.'),
 'ms':('/ms/','Pasang Pawper','Alat PDF percuma dengan pemprosesan pada peranti anda.')}
copy={
 'en':('Get Pawper on your phone','All your PDF tools, just one tap away.','Install','Not now','Close'),
 'ru':('Pawper на вашем телефоне','Все инструменты PDF в одно касание.','Установить','Не сейчас','Закрыть'),
 'ms':('Pawper pada telefon anda','Semua alat PDF dalam satu sentuhan.','Pasang','Bukan sekarang','Tutup')}
for lang,(start,label,description) in locales.items():
 manifest={'id':'/','name':'PawperPDF','short_name':'Pawper','lang':lang,'description':description,
           'start_url':start,'scope':'/','display':'standalone','background_color':'#FCF6EC','theme_color':'#44653E',
           'icons':[{'src':'/pwa/icon-192.png','sizes':'192x192','type':'image/png','purpose':'any'},
                    {'src':'/pwa/icon-512.png','sizes':'512x512','type':'image/png','purpose':'any'},
                    {'src':'/pwa/icon-maskable-512.png','sizes':'512x512','type':'image/png','purpose':'maskable'}]}
 mf=root/start.strip('/')/'manifest.webmanifest'
 mf.parent.mkdir(parents=True,exist_ok=True);mf.write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
routes=[urlsplit(x.text).path for x in ET.parse(root/'sitemap.xml').findall('.//{*}loc')]
assert len(routes)==27 and len(set(routes))==27
for route in routes+['/preview/','/sign-review.html','/preview/sign-review.html']:
 page=root/route.strip('/') if route.endswith('.html') else root/route.strip('/')/'index.html'
 html=page.read_text(encoding='utf-8')
 lang=re.search(r'<html[^>]+lang="(\w+)"',html).group(1)
 start,label,_=locales[lang]
 styles='<style>#pawper-install-app{display:inline-flex;gap:8px;align-items:center;min-height:44px;border:1px solid #d9dfcc;background:#f4f6e9;color:#405b3b;border-radius:999px;cursor:pointer;padding:8px 16px;font:600 14px system-ui,sans-serif}#pawper-install-app[hidden]{display:none!important}.pawper-install-slot{text-align:center;margin:0 auto 12px}@media print{.pawper-install-slot{display:none!important}}</style>'
 html=re.sub(r'<meta name="theme-color"[^>]*>','<meta name="theme-color" content="#44653E">',html,count=1)
 # Replace legacy SVG favicon declarations so crawlers see one consistent brand icon.
 html=re.sub(r'<link\b(?=[^>]*\brel=["\x27](?:shortcut )?icon["\x27])[^>]*>', '', html, flags=re.I)
 html=html.replace('</head>',f'<link rel="icon" type="image/png" sizes="192x192" href="/favicon.png"><link rel="manifest" href="{start}manifest.webmanifest"><link rel="apple-touch-icon" href="/pwa/icon-192.png">{styles}<script defer src="/pwa/install.js?v={install_version}"></script></head>',1)
 # No redesign: a modest inline install control only appears if the browser offers installation.
 tag=f'<div class="pawper-install-slot"><button type="button" id="pawper-install-app" hidden><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="6" y="3" width="12" height="18" rx="2"/><path d="M9 12l3 3 3-3M12 8v7M10 18h4" stroke-linecap="round" stroke-linejoin="round"/></svg>{label}</button></div>'
 if 'id="pawper-faq"' in html:
  html,n=re.subn(r'(<section[^>]*id="pawper-faq"[^>]*>)',lambda m:tag+m.group(1),html,count=1)
  if not n:html=html.replace('</body>',tag+'</body>',1)
 else:html=html.replace('</body>',tag+'</body>',1)
 if route in ('/','/ru/','/ms/'):
  heading,desc,yes,no,close=copy[lang]
  popup_styles="""<style>
  #pawper-install-popup[hidden]{display:none!important}
  #pawper-install-popup{position:fixed;z-index:30;bottom:max(16px,env(safe-area-inset-bottom,0px));right:16px;width:min(360px,calc(100vw - 32px));border:1px solid #ddd6ca;border-radius:20px;padding:16px;background:#fffaf0;color:#23392b;box-shadow:0 12px 32px #23392b30;font:14px/1.45 system-ui,sans-serif}
  #pawper-install-popup .pawper-popup-main{display:grid;grid-template-columns:56px 1fr 30px;gap:10px;align-items:center}
  #pawper-install-popup img{width:56px;height:56px;border-radius:12px}
  #pawper-install-popup h2{font-size:17px;letter-spacing:-.02em;margin:0 0 4px;color:#23392b}
  #pawper-install-popup p{font-size:13px;margin:0;color:#655e50}
  #pawper-popup-close{padding:0;min-height:44px;min-width:30px;align-self:start;background:transparent;border:none;box-shadow:none;font:22px system-ui;color:#6a675a}
  #pawper-install-popup .pawper-popup-actions{display:flex;gap:8px;margin-top:13px}
  #pawper-popup-install,#pawper-popup-dismiss{flex:1;min-height:44px;padding:7px 12px;border-radius:999px;font:650 14px system-ui;box-shadow:none}
  #pawper-popup-install{background:#44653e;color:#fff;border:1px solid #44653e}
  #pawper-popup-dismiss{background:#fffaf0;color:#405b3b;border:1px solid #d7d6c5}
  @media print{#pawper-install-popup{display:none!important}}
  </style>"""
  popup=f'<aside id="pawper-install-popup" role="region" aria-labelledby="pawper-popup-title" hidden><div class="pawper-popup-main"><img src="/pwa/icon-192.png" alt="" width="56" height="56"><div><h2 id="pawper-popup-title">{heading}</h2><p>{desc}</p></div><button id="pawper-popup-close" type="button" aria-label="{close}">×</button></div><div class="pawper-popup-actions"><button id="pawper-popup-dismiss" type="button">{no}</button><button id="pawper-popup-install" type="button">{yes}</button></div></aside>'
  html=html.replace('</head>',popup_styles+'</head>',1).replace('</body>',popup+'</body>',1)
 page.write_text(html,encoding='utf-8')

# Exact public URL allowlist; includes all locale pages, PDF engines, CMaps,
# standard fonts and current brand graphics. Never cache user input or arbitrary requests.
paths=set(routes+['/preview/','/sign-review.html','/preview/sign-review.html','/icon.svg','/favicon.png','/manifest.webmanifest','/ru/manifest.webmanifest','/ms/manifest.webmanifest'])
for folder in ('preview','vendor','pwa'):
 for file in (root/folder).rglob('*'):
  if file.is_file() and file.suffix.lower() not in ('.html','.txt','.md','.zip'):
   paths.add('/'+file.relative_to(root).as_posix())
# Legacy sign-review compatibility copy.
for path in ('/style.css','/pdf-core.mjs','/sign-review-app.js','/app.js','/site-locales.mjs'):
 if (root/path.strip('/')).is_file():paths.add(path)
def local(path):
 f=root/path.strip('/')
 return f/'index.html' if path.endswith('/') else f
assert all(local(path).is_file() for path in paths)
ordered=sorted(paths)
hashobj=hashlib.sha256((assets/'worker.js').read_bytes())
for path in ordered:
 hashobj.update(path.encode());hashobj.update(local(path).read_bytes())
version=hashobj.hexdigest()[:16]
worker=(assets/'worker.js').read_text().replace('__CACHE__','pawper-public-'+version).replace('__ASSETS__',json.dumps(ordered,separators=(',',':')))
(root/'sw.js').write_text(worker,encoding='utf-8')
print(f'PWA {version} built: {len(routes)} pages, {len(ordered)} public resources, {sum(local(p).stat().st_size for p in ordered)/1024/1024:.1f} MiB cached.')
