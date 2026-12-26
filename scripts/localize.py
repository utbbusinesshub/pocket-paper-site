"""Generate crawlable locale pages, stable route-specific navigation and the sitemap.
Run after assembling the English static site. Keeps the shared PDF processing engine.
No machine translation, remote service, or client-side translation dependency."""
from pathlib import Path
from html.parser import HTMLParser
from html import escape,unescape
from urllib.parse import urljoin,urlsplit,urlunsplit
import json,re,sys,hashlib
from xml.etree import ElementTree as ET

ROOT=Path(sys.argv[1] if len(sys.argv)>1 else 'dist')
HERE=Path(__file__).parent
ORIGIN='https://www.pawperpdf.com'
# Content fingerprint: every shared app, PDF engine, stylesheet, or translation change
# receives new resource URLs on all language routes.
fingerprint=hashlib.sha256()
for path in ('preview/app.js','preview/pdf-core.mjs','preview/style.css','preview/home-hero.css','preview/site-locales.css'):
 fingerprint.update((ROOT/path).read_bytes())
for path in ('locales-static.json','locales-extra.json'):
 fingerprint.update((HERE/path).read_bytes())
VERSION=fingerprint.hexdigest()[:16]
LANGS=('en','ms','ru')
NAMES={'en':'English','ms':'Bahasa Melayu','ru':'Русский'}
TWO=json.loads((HERE/'locales-static.json').read_text())
TWO.update(json.loads((HERE/'locales-extra.json').read_text()))
ROUTES={
 'home':{'en':'/','ms':'/ms/','ru':'/ru/'},
 'sign':{'en':'/sign-pdf/','ms':'/ms/tandatangan-pdf/','ru':'/ru/podpisat-pdf/'},
 'compress':{'en':'/compress-pdf/','ms':'/ms/mampatkan-pdf/','ru':'/ru/szhat-pdf/'},
 'merge':{'en':'/merge-pdf/','ms':'/ms/gabung-pdf/','ru':'/ru/obedinit-pdf/'},
 'split':{'en':'/split-pdf/','ms':'/ms/pisah-pdf/','ru':'/ru/razdelit-pdf/'},
 'word':{'en':'/word-to-pdf/','ms':'/ms/word-ke-pdf/','ru':'/ru/word-v-pdf/'},
 'photos':{'en':'/photos-to-pdf/','ms':'/ms/foto-ke-pdf/','ru':'/ru/foto-v-pdf/'},
 'organize':{'en':'/organize-pdf/','ms':'/ms/susun-pdf/','ru':'/ru/uporyadochit-pdf/'},
 'number':{'en':'/add-page-numbers/','ms':'/ms/nombor-halaman-pdf/','ru':'/ru/nomera-stranits-pdf/'},
}
MODES={
 'sign':('Sign a PDF','Open a PDF, draw a signature, and place it on the pages you want to sign.','Open a PDF','One unlocked PDF file','Choose a PDF','application/pdf,.pdf','Save signed PDF'),
 'number':('Add Page Numbers','Choose how your PDF pages are numbered, then download the updated document.','Open a PDF','One unlocked PDF file','Choose a PDF','application/pdf,.pdf','Add Page Numbers'),
 'word':('Word to PDF','Open a DOCX file, review the document, and save it as PDF using your browser.','Open Word document','DOCX file','Choose DOCX','application/vnd.openxmlformats-officedocument.wordprocessingml.document,.docx','Save as PDF'),
 'compress':('Compress PDF','Reduce PDF file size on your device.','Open a PDF','One unlocked PDF file','Choose a PDF','application/pdf,.pdf','Compress PDF'),
 'split':('Split PDF','Extract selected pages into a new PDF without changing the original.','Open a PDF','One unlocked PDF file','Choose a PDF','application/pdf,.pdf','Extract pages'),
 'organize':('Organize PDF','Extract, remove, reorder, or rotate pages in an existing PDF.','Open a PDF','One unlocked PDF file','Choose a PDF','application/pdf,.pdf','Save PDF'),
 'photos':('Photos to PDF','Add your photos, put them in order, and save them as a single PDF.','Add photos','JPG, PNG, or WebP','Choose photos','image/jpeg,image/png,image/webp','Create PDF'),
 'merge':('Merge PDFs','Combine PDFs in the order shown. Pages in each file keep their original order.','Add PDF files','Unlocked PDF files','Choose PDFs','application/pdf,.pdf','Merge PDFs')
}
ALLOWED={'Pawper','PawperPDF','English','Bahasa','Bahasa Melayu','Русский','EN ▾','MS ▾','RU ▾','→','1 / 8','＋','‹','›','{NUM} / {COUNT}','Helvetica','Helvetica Bold','Times Roman','Times Bold Italic','Courier','180°','pocket-paper','×','🐾','←','·'}
BY_PATH={path:key for key,rs in ROUTES.items() for path in rs.values()}
BY_PATH['/preview/']='home'
missing=set()
def tr(value, lang, strict=False):
 if lang=='en' or not value.strip():return value
 stripped=value.strip()
 if stripped in TWO:
  a,b=TWO[stripped]
  return value[:len(value)-len(value.lstrip())]+(a if lang=='ru' else b)+value[len(value.rstrip()):]
 if strict and stripped not in ALLOWED and re.search(r'[a-zA-Z]',stripped):missing.add(stripped)
 return value

def output_path(route):
 return ROOT / route.strip('/') / 'index.html' if route!='/' else ROOT/'index.html'

def locale_links(kind,lang,home=False):
 links=[]
 for l in LANGS:
  path=ROUTES[kind][l]
  # HTML links work without JavaScript. Home links can carry the selected tool at runtime.
  attrs=f' href="{path}" lang="{l}" hreflang="{l}"'
  if home: attrs+=f' data-home-language="{path}"'
  if lang==l: attrs+=' aria-current="page"'
  links.append(f'<a{attrs}>{NAMES[l]}</a>')
 return ''.join(links)

def language_menu(kind, lang):
 if kind=='home':
  return f'<details class="pawper-home-languages"><summary aria-label="{escape(tr("Language",lang),quote=True)}">{lang.upper()} ▾</summary><div class="pawper-home-language-menu">{locale_links(kind,lang,True)}</div></details>'
 return f'<nav class="sign-language-nav pawper-locale-nav" aria-label="{escape(tr("Language",lang),quote=True)}">{locale_links(kind,lang)}</nav>'

def with_static_mode(html, kind):
 mode='sign' if kind=='home' else kind
 h,d,l,i,p,a,g=MODES[mode]
 for id,val in [('tool-title',h),('tool-description',d),('drop-label',l),('drop-info',i),('pick-label',p),('generate',g)]:
  pattern=r'(<[^>]+\bid="'+id+r'"[^>]*>)[^<]*(</[^>]+>)'
  html,n=re.subn(pattern,lambda m:m.group(1)+escape(val)+m.group(2),html,count=1)
  assert n==1,id
 def pick(m):
  tag=re.sub(r'\s+accept="[^"]*"','',m.group(0));tag=re.sub(r'\s+multiple\b','',tag)
  return tag[:-1]+f' accept="{a}"'+(' multiple' if mode in ('photos','merge') else '')+'>'
 html=re.sub(r'<input\b[^>]*\bid="pick"[^>]*>',pick,html,count=1)
 def flag(id,visible,html):
  pattern=r'<(?:label|button)\b[^>]*\bid="'+id+r'"[^>]*>'
  return re.sub(pattern,lambda m:re.sub(r'\s+hidden\b','',m.group(0)) if visible else re.sub(r'\s+hidden\b','',m.group(0))[:-1]+' hidden>',html,count=1)
 return flag('demo',mode in ('sign','split','organize'),flag('camera-label',mode=='photos',html))

def header(html,kind,lang):
 # Remove any pre-existing alternate tags; generate a reciprocal group for every route.
 html=re.sub(r'<link\b[^>]*\bhreflang="[^"]+"[^>]*>\s*','',html)
 html=re.sub(r'<link\b[^>]*\brel="canonical"[^>]*>\s*','',html)
 tags=f'<link rel="canonical" href="{ORIGIN}{ROUTES[kind][lang]}">\n'
 for l in (*LANGS,'x-default'):
  target=ROUTES[kind]['en' if l=='x-default' else l]
  tags+=f'<link rel="alternate" hreflang="{l}" href="{ORIGIN}{target}">\n'
 tags+=f'<link rel="stylesheet" href="/preview/site-locales.css?v={VERSION}">\n'
 html=html.replace('</head>',tags+'</head>',1)
 html=re.sub(r'<html\b[^>]*>',f'<html lang="{lang}">',html,count=1)
 html=re.sub(r'(<meta property="og:url" content=")[^"]+(")',lambda m:m.group(1)+ORIGIN+ROUTES[kind][lang]+m.group(2),html)
 if kind=='home':
  html=re.sub(r'(<body\b[^>]*)(>)',r'\1 data-page-kind="home"\2',html,count=1)
  html=re.sub(r'<details class="pawper-home-languages">.*?</details>',language_menu(kind,lang),html,count=1,flags=re.S)
 else:
  html=re.sub(r'<nav class="sign-language-nav"[^>]*>.*?</nav>\s*','',html,count=1,flags=re.S)
  html=html.replace('<header class="sign-landing-heading">','<header class="sign-landing-heading">'+language_menu(kind,lang),1)
 return html

def rewrite_url(value,source,lang):
 if not value or value.startswith(('#','data:','blob:','javascript:','https://','http://','//','mailto:')):return value
 p=urlsplit(urljoin(ORIGIN+source,value))
 path=p.path
 if path in BY_PATH: path=ROUTES[BY_PATH[path]][lang]
 query=p.query
 if path in ('/preview/app.js','/app.js','/preview/pdf-core.mjs','/preview/style.css','/style.css','/preview/home-hero.css','/preview/site-locales.css'):query='v='+VERSION
 return urlunsplit(('','',path,query,p.fragment))

class Localize(HTMLParser):
 def __init__(self,source,lang,kind):
  super().__init__(convert_charrefs=True)
  self.source=source;self.lang=lang;self.kind=kind;self.out=[];self.raw=None
 def handle_decl(self,d):self.out.append('<!'+d+'>')
 def handle_comment(self,d):self.out.append('<!--'+d+'-->')
 def handle_starttag(self,tag,attrs):
  if tag in ('script','style'):self.raw=tag
  attr=dict(attrs);new=[]
  for key,val in attrs:
   if val is None:new.append(key);continue
   if key in ('href','src') and not (tag=='link' and attr.get('rel') in ('canonical','alternate')) and not ('hreflang' in attr or 'data-home-language' in attr):
    val=rewrite_url(val,self.source,self.lang)
   elif key in ('aria-label','placeholder','title','alt'):val=tr(val,self.lang,True)
   elif tag=='meta' and key=='content' and (attr.get('name')=='description' or attr.get('property') in ('og:title','og:description')):val=tr(val,self.lang,True)
   new.append(f'{key}="{escape(val,quote=True)}"')
  self.out.append('<'+tag+(' '+' '.join(new) if new else '')+'>')
 def handle_startendtag(self,tag,attrs):
  self.handle_starttag(tag,attrs)
  self.out[-1]=self.out[-1][:-1]+"/>"
 def handle_endtag(self,tag):
  self.out.append('</'+tag+'>')
  if tag==self.raw:self.raw=None
 def handle_data(self,d):
  if self.raw=='script' and self.lang!='en':
   # Localize the existing About/Help dialog strings without changing its behavior.
   for key in ('About Pawper','Pawper Help','Pawper is a free, browser-based PDF toolkit. You can combine, split, compress, sign and organize PDFs, convert Word files, number pages, and turn photos into PDFs. Your files are processed on your device, not uploaded to a Pawper server.','Choose a PDF tool, add your files, adjust the available options, then select Create PDF or the tool’s action button. Download the result before leaving the page. For Photos to PDF, tap Choose photos or Take a photo. Some conversion and compression options may affect text or formatting.'):
    d=d.replace(json.dumps(key,ensure_ascii=False),json.dumps(tr(key,self.lang,True),ensure_ascii=False))
   self.out.append(d)
  elif self.raw:self.out.append(d)
  else:self.out.append(escape(tr(d,self.lang,True),quote=False))
 def result(self):return ''.join(self.out)


# Independent, localized navigation control. It never reads or modifies uploaded files.
def back_to_top(html,lang):
 label={'en':'Back to top','ru':'Наверх','ms':'Kembali ke atas'}[lang]
 button=f'''<button id="pawper-back-to-top" type="button" aria-label="{label}" title="{label}" hidden><svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" width="44" height="44" viewBox="0 0 44 44">
<path d="M19.3 2.8 Q22 .1 24.7 2.8 L41.2 19.3 Q43.2 21.3 42 23.8 Q41.2 25.5 38.5 25.5 H34 V39 Q34 43 30 43 H14 Q10 43 10 39 V25.5 H5.5 Q2.8 25.5 2 23.8 Q.8 21.3 2.8 19.3 Z" fill="#44653E"/>
<g fill="#F5DDC8" transform="translate(11 19) scale(.6875)">
<ellipse cx="8" cy="10" rx="4" ry="5" transform="rotate(-23 8 10)"/>
<ellipse cx="16" cy="6" rx="4" ry="5"/>
<ellipse cx="24" cy="10" rx="4" ry="5" transform="rotate(23 24 10)"/>
<path d="M5 22c1-5 7-10 11-10s10 5 11 10c1 6-5 7-11 5-6 2-12 1-11-5Z"/>
</g></svg></button>'''
 script='''<script>
 (() => {
   const button = document.getElementById('pawper-back-to-top');
   if (!button) return;
   let pending = false;
   const update = () => {
     pending = false;
     const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
     button.hidden = window.scrollY < Math.min(240, maxScroll / 2) || maxScroll < 40;
   };
   const queue = () => {
     if (!pending) { pending = true; requestAnimationFrame(update); }
   };
   window.addEventListener('scroll', queue, {passive:true});
   window.addEventListener('resize', queue, {passive:true});
   window.addEventListener('pageshow', queue);
   if ('ResizeObserver' in window) new ResizeObserver(queue).observe(document.body);
   button.addEventListener('click', () => {
     const heading = document.querySelector('h1');
     if (heading) {
       if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex','-1');
       heading.focus({preventScroll:true});
     }
     window.scrollTo({top:0, behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
   });
   update();
 })();
 </script>'''
 return html.replace('</body>',button+script+'</body>',1)

templates={key:output_path(rs['en']).read_text() for key,rs in ROUTES.items()}
for kind,rs in ROUTES.items():
 for lang,route in rs.items():
  html=with_static_mode(templates[kind],kind).replace("Work with PDFs,<span>","Work with PDFs, <span>")
  html=header(html,kind,lang)
  # Nav's already-localized label and language code are intentionally allowed.
  parser=Localize(rs['en'],lang,kind)
  parser.feed(html)
  out=output_path(route);out.parent.mkdir(parents=True,exist_ok=True);out.write_text(back_to_top(parser.result(),lang),encoding='utf-8')
# Legacy preview remains functional and canonicalizes to the main English homepage.
(ROOT/'preview/index.html').write_text(output_path('/').read_text(),encoding='utf-8')
# The two legacy sign-review aliases also receive the same independent control.
for path in ('sign-review.html','preview/sign-review.html'):
 review=ROOT/path
 if review.exists():
  page=review.read_text()
  page=page.replace('</head>',f'<link rel="stylesheet" href="/preview/site-locales.css?v={VERSION}"></head>',1)
  review.write_text(back_to_top(page,'en'),encoding='utf-8')
if missing:raise SystemExit('Missing locale strings:\n'+'\n'.join(sorted(missing)))
# Shared dynamic messages: static translation dictionary + parameterized runtime labels.
js='export const siteStrings = '+json.dumps({'ru':{k:v[0] for k,v in TWO.items()},'ms':{k:v[1] for k,v in TWO.items()}},ensure_ascii=False,separators=(',',':'))+';\n'
(ROOT/'preview/site-locales.mjs').write_text(js,encoding='utf-8')
(ROOT/'site-locales.mjs').write_text(js,encoding='utf-8')
# Version ES module imports too: replacing only app.js leaves stale imported engines.
for app in (ROOT/'preview/app.js', ROOT/'app.js'):
 if app.exists():
  source=app.read_text(encoding='utf-8')
  source=re.sub(r"(\./(?:pdf-core|site-locales)\.mjs)(?:\?[^'\"]*)?(?=['\"])",lambda m:m.group(1)+'?v='+VERSION,source)
  app.write_text(source,encoding='utf-8')
ET.register_namespace('','http://www.sitemaps.org/schemas/sitemap/0.9')
ns='{http://www.sitemaps.org/schemas/sitemap/0.9}'
root=ET.Element(ns+'urlset')
for key,rs in ROUTES.items():
 for lang,path in rs.items():ET.SubElement(ET.SubElement(root,ns+'url'),ns+'loc').text=ORIGIN+path
ET.ElementTree(root).write(ROOT/'sitemap.xml',encoding='utf-8',xml_declaration=True)
print(f'Generated {len(ROUTES)*len(LANGS)} canonically linked static locale pages.')
