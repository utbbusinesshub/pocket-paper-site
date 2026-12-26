import {mergePdfs, organizePages, decoratePdf, pageSelection, addPageNumbers} from './pdf-core.mjs';
import {siteStrings} from './site-locales.mjs?v=20261225-locales-full1';
import * as pdfjs from '../vendor/pdf.mjs';
pdfjs.GlobalWorkerOptions.workerSrc=new URL('../vendor/pdf.worker.mjs',import.meta.url).href;
const $=id=>document.getElementById(id);
const {PDFDocument,rgb,StandardFonts,degrees}=globalThis.PDFLib;
// Only the dedicated localized signing pages opt into these strings.
const signLocale = ['ms','ru'].includes(document.documentElement.lang) ? document.documentElement.lang : 'en';
const signStrings = {
  "ms": {
    "Sign a PDF": "Tandatangan PDF",
    "Open a PDF, draw a signature, and place it on the pages you want to sign.": "Buka PDF, lukis tandatangan, dan letakkannya pada halaman yang ingin anda tandatangani.",
    "Open a PDF": "Buka PDF",
    "One unlocked PDF file": "Satu fail PDF tanpa sekatan kata laluan",
    "Choose a PDF": "Pilih PDF",
    "Save signed PDF": "Simpan PDF yang ditandatangani",
    "No supported files selected. Use the listed formats, up to 35 MB per file.": "Tiada fail yang disokong dipilih. Gunakan format yang disenaraikan, sehingga 35 MB setiap fail.",
    "This PDF is password-protected. Open an unlocked copy and try again.": "PDF ini dilindungi kata laluan. Buka salinan yang tidak dikunci dan cuba lagi.",
    "This PDF could not be opened. Try a fresh copy of the file.": "PDF ini tidak dapat dibuka. Cuba salinan fail yang lain.",
    "Something went wrong. Please try again.": "Ralat berlaku. Sila cuba lagi.",
    "Opening PDF…": "Membuka PDF…",
    "This PDF has no pages.": "PDF ini tidak mempunyai halaman.",
    "Choose a PNG, JPG or WebP signature image under 15 MB.": "Pilih imej tandatangan PNG, JPG atau WebP di bawah 15 MB.",
    "Could not read signature photo.": "Gambar tandatangan tidak dapat dibaca.",
    "No clear signature detected. Try stronger lighting or darker ink.": "Tandatangan yang jelas tidak dikesan. Cuba pencahayaan lebih terang atau dakwat lebih gelap.",
    "Could not isolate signature strokes.": "Garisan tandatangan tidak dapat diasingkan.",
    "Background removed. Tap the PDF page to preview your signature.": "Latar belakang dibuang. Ketik halaman PDF untuk melihat pratonton tandatangan.",
    "Original image selected. Tap the PDF page to preview.": "Imej asal dipilih. Ketik halaman PDF untuk pratonton.",
    "Create or select a signature above, then tap the page to place it.": "Cipta atau pilih tandatangan di atas, kemudian ketik halaman untuk meletakkannya.",
    "Sharing isn’t available here. Download the PDF instead.": "Perkongsian tidak tersedia di sini. Muat turun PDF sebagai gantinya.",
    "Place your signature on at least one page before saving.": "Letakkan tandatangan pada sekurang-kurangnya satu halaman sebelum menyimpan.",
    "Working on your device…": "Memproses pada peranti anda…"
  },
  "ru": {
    "Sign a PDF": "Подписать PDF",
    "Open a PDF, draw a signature, and place it on the pages you want to sign.": "Откройте PDF, нарисуйте подпись и разместите её на нужных страницах.",
    "Open a PDF": "Открыть PDF",
    "One unlocked PDF file": "Один PDF-файл без защиты паролем",
    "Choose a PDF": "Выбрать PDF",
    "Save signed PDF": "Сохранить подписанный PDF",
    "No supported files selected. Use the listed formats, up to 35 MB per file.": "Не выбраны поддерживаемые файлы. Используйте указанные форматы, до 35 МБ на файл.",
    "This PDF is password-protected. Open an unlocked copy and try again.": "PDF защищён паролем. Откройте незаблокированную копию и попробуйте снова.",
    "This PDF could not be opened. Try a fresh copy of the file.": "Не удалось открыть PDF. Попробуйте другую копию файла.",
    "Something went wrong. Please try again.": "Произошла ошибка. Попробуйте снова.",
    "Opening PDF…": "Открытие PDF…",
    "This PDF has no pages.": "В PDF нет страниц.",
    "Choose a PNG, JPG or WebP signature image under 15 MB.": "Выберите изображение подписи PNG, JPG или WebP размером менее 15 МБ.",
    "Could not read signature photo.": "Не удалось прочитать фото подписи.",
    "No clear signature detected. Try stronger lighting or darker ink.": "Чёткая подпись не найдена. Попробуйте более яркое освещение или более тёмные чернила.",
    "Could not isolate signature strokes.": "Не удалось выделить линии подписи.",
    "Background removed. Tap the PDF page to preview your signature.": "Фон удалён. Нажмите на страницу PDF, чтобы увидеть подпись.",
    "Original image selected. Tap the PDF page to preview.": "Выбрано исходное изображение. Нажмите на страницу PDF для предпросмотра.",
    "Create or select a signature above, then tap the page to place it.": "Создайте или выберите подпись выше, затем нажмите на страницу для её размещения.",
    "Sharing isn’t available here. Download the PDF instead.": "Здесь нельзя поделиться файлом. Скачайте PDF.",
    "Place your signature on at least one page before saving.": "Разместите подпись хотя бы на одной странице перед сохранением.",
    "Working on your device…": "Обработка на вашем устройстве…"
  }
};
const t = s => siteStrings[signLocale]?.[s] ?? signStrings[signLocale]?.[s] ?? s;
const fmt = (s, args) => Object.entries(args).reduce((out,[k,v])=>out.replaceAll('{'+k+'}',()=>String(v)),t(s));
const pageLabel = (current,total) => signLocale==='ms' ? 'Halaman '+current+' daripada '+total : signLocale==='ru' ? 'Страница '+current+' из '+total : 'Page '+current+' of '+total;
function pageUnit(n) {
  if(signLocale==='ms')return 'halaman';
  if(signLocale==='ru')return ({one:'страница',few:'страницы',many:'страниц',other:'страницы'})[new Intl.PluralRules('ru').select(n)];
  return n===1?'page':'pages';
}
const modes={
 number:['Add Page Numbers','Choose how your PDF pages are numbered, then download the updated document.','Open a PDF','One unlocked PDF file','Choose a PDF','application/pdf,.pdf','Add Page Numbers'],
 word:['Word to PDF','Open a DOCX file, review the document, and save it as PDF using your browser.','Open Word document','DOCX file','Choose DOCX','application/vnd.openxmlformats-officedocument.wordprocessingml.document,.docx','Save as PDF'],
 compress:['Compress PDF','Reduce PDF file size on your device.','Open a PDF','One unlocked PDF file','Choose a PDF','application/pdf,.pdf','Compress PDF'],
 split:['Split PDF','Extract selected pages into a new PDF without changing the original.','Open a PDF','One unlocked PDF file','Choose a PDF','application/pdf,.pdf','Extract pages'],
 organize:['Organize PDF','Extract, remove, reorder, or rotate pages in an existing PDF.','Open a PDF','One unlocked PDF file','Choose a PDF','application/pdf,.pdf','Save PDF'],
 photos:['Photos to PDF','Add your photos, put them in order, and save them as a single PDF.','Add photos','JPG, PNG, or WebP','Choose photos','image/jpeg,image/png,image/webp','Create PDF'],
 merge:['Merge PDFs','Combine PDFs in the order shown. Pages in each file keep their original order.','Add PDF files','Unlocked PDF files','Choose PDFs','application/pdf,.pdf','Merge PDFs'],
 sign:['Sign a PDF','Open a PDF, draw a signature, and place it on the pages you want to sign.','Open a PDF','One unlocked PDF file','Choose a PDF','application/pdf,.pdf','Save signed PDF']
};
const LIMIT=35*1024*1024, MAX_TOTAL=80*1024*1024, MAX_FILES=25;
let mode='photos',files=[],source=null,organizeCount=0,doc=null,pageNum=1,viewport=null,busy=false,result=null,stamps=new Map(),strokes=[],drawing=null,drag=null,signatureCache=null;
const canvas=$('pad'),preview=$('preview'),stamp=$('stamp'),stampBox=$('stamp-box');
let sigMethod='draw',sigImage=null,sigImageOriginal=null;
const inkColor=()=> $('sig-color').value;
const rel=name=>new URL('../vendor/'+name,import.meta.url).href;
function pdfPreview(bytes){return pdfjs.getDocument({data:bytes,isEvalSupported:false,enableXfa:false,useSystemFonts:true,cMapUrl:rel('cmaps/'),cMapPacked:true,standardFontDataUrl:rel('standard_fonts/')}).promise}
const valid=(f,kind)=>kind==='word'?/\.docx$/i.test(f.name):kind==='photos'?(/\.(png|webp|jpe?g)$/i.test(f.name)||/^image\/(png|jpeg|webp)$/.test(f.type)):(f.type==='application/pdf'||/\.pdf$/i.test(f.name));
function status(s='',error=false){$('status').textContent=t(s);$('status').classList.toggle('error',error)}
function friendly(e){
 const message=e?.message||'';
 if(/password|encrypt/i.test(message))return t('This PDF is password-protected. Open an unlocked copy and try again.');
 if(/invalid pdf|no pdf header|invalid object|formaterror/i.test(message))return t('This PDF could not be opened. Try a fresh copy of the file.');
 if(signLocale==='en')return message||'Something went wrong. Please try again.';
 if(siteStrings[signLocale]?.[message]||signStrings[signLocale]?.[message])return t(message);
 const patterns=[
 [/^Enter page numbers from 1 to (\d+)\.$/,'Enter page numbers from 1 to {n}.'],
 [/^Page (\d+) appears more than once\. List each page once\.$/,'Page {n} appears more than once. List each page once.'],
 [/^Start numbering on a page between 1 and (\d+)\.$/,'Start numbering on a page between 1 and {n}.'],
 [/^Page number does not fit on page (\d+)\. Reduce font size or margins\.$/,'Page number does not fit on page {n}. Reduce font size or margins.'],
 [/^Could not compress page (\d+)\.$/,'Could not compress page {n}.']
 ];
 for(const [pattern,key] of patterns){const match=message.match(pattern);if(match)return fmt(key,{n:match[1]});}
 const photo=message.match(/^Could not read (.+)\. Try re-saving it as JPG or PNG\.$/);if(photo)return fmt('Could not read {name}. Try re-saving it as JPG or PNG.',{name:photo[1]});
 return t('Something went wrong. Please try again.');
}
function resetResult(){if(result){URL.revokeObjectURL(result.url);result=null}$('result').hidden=true;$('download').removeAttribute('href');status()}
function button(label,title,click,disabled=false){const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=label;b.title=title;b.setAttribute('aria-label',title);b.onclick=click;b.disabled=disabled;return b}
// All file previews remain in memory; no upload or storage.
let thumbnailQueue=Promise.resolve(), syncOrganizePreview=null, signatureLoadId=0;
const singlePreview=document.createElement('div');
singlePreview.className='source-preview';singlePreview.hidden=true;
$('drop').after(singlePreview);
const sigPreview=document.createElement('img');
sigPreview.className='signature-source-preview';sigPreview.alt=t('Signature preview');sigPreview.hidden=true;
$('sig-image-controls').append(sigPreview);
function refreshSignaturePreview(){
 const visible=['upload','camera'].includes(sigMethod)&&Boolean(sigImage);
 sigPreview.hidden=!visible;
 if(visible)sigPreview.src=sigImage.url;else sigPreview.removeAttribute('src');
}
async function firstPdfThumbnail(file){
 let pdf;
 try{
  pdf=await pdfPreview(new Uint8Array(await file.arrayBuffer()));
  if(!pdf.numPages)throw Error('This PDF has no pages.');
  const p=await pdf.getPage(1),base=p.getViewport({scale:1}),v=p.getViewport({scale:Math.min(1,180/Math.max(base.width,base.height))});
  const c=document.createElement('canvas');c.width=Math.max(1,Math.ceil(v.width));c.height=Math.max(1,Math.ceil(v.height));
  const ctx=c.getContext('2d',{alpha:false});ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
  await p.render({canvasContext:ctx,viewport:v}).promise;
  return {url:c.toDataURL('image/png'),pages:pdf.numPages};
 }finally{if(pdf)await pdf.destroy()}
}
function queueMergeThumbnail(item){
 thumbnailQueue=thumbnailQueue.then(async()=>{
  if(mode!=='merge'||!files.includes(item))return;
  try{const thumb=await firstPdfThumbnail(item.file);if(mode!=='merge'||!files.includes(item))return;item.url=thumb.url;item.pages=thumb.pages}
  catch{item.previewFailed=true}
  if(mode==='merge'&&files.includes(item))drawList();
 }).catch(()=>{});
}
function showSourceThumbnail(file){
 singlePreview.replaceChildren();singlePreview.hidden=false;
 const name=document.createElement('span');name.className='file-name';name.textContent=file.name;singlePreview.append(name);
 const hint=document.createElement('span');hint.className='hint';hint.textContent=t('Page previews loading…');singlePreview.append(hint);
 void firstPdfThumbnail(file).then(thumb=>{
  if(source!==file||!['compress','number'].includes(mode))return;
  const img=new Image();img.src=thumb.url;img.alt=fmt('Page {n}',{n:1});name.textContent=file.name+' · '+thumb.pages+' '+pageUnit(thumb.pages);
  singlePreview.prepend(img);hint.remove();
 }).catch(()=>{if(source===file&&['compress','number'].includes(mode))hint.textContent=fmt('Page previews unavailable: {error}',{error:t('This PDF could not be opened. Try a fresh copy of the file.')});});
}
function drawList(){
 $('queue').hidden=!['photos','merge'].includes(mode)||!files.length;
 const ready=mode==='word'?false:mode==='sign'?Boolean(doc):['organize','split','compress','number'].includes(mode)?Boolean(source):Boolean(files.length);
 $('compress-panel').hidden=mode!=='compress'||!ready;
 $('number-panel').hidden=mode!=='number'||!ready;
 $('export').hidden=!ready;$('organize-panel').hidden=(mode!=='organize'&&mode!=='split')||!ready;
 $('page-rotation').closest('label').hidden=mode==='split';
 $('pdf-options').hidden=mode==='sign'||mode==='number'||!ready;
 $('queue-title').textContent=t(mode==='photos'?'Page order':'File order');
 $('files').replaceChildren(...files.map((o,i)=>{
  const li=document.createElement('li');li.className='file';
  const info=document.createElement('div');info.className='file-meta';
  if(o.url){const img=new Image();img.src=o.url;img.alt='';img.style.transform='rotate('+o.rotation+'deg)';info.append(img)}
  else if(mode==='merge'){const ph=document.createElement('span');ph.className='file-preview-placeholder';ph.textContent=o.previewFailed?'PDF':'…';info.append(ph)}
  const name=document.createElement('span');name.className='file-name';name.textContent=(i+1)+'. '+o.file.name+(o.pages?' · '+o.pages+' '+pageUnit(o.pages):'');info.append(name);li.append(info);
  const ctrls=document.createElement('div');ctrls.className='file-actions';
  const move=to=>{if(busy)return;[files[i],files[to]]=[files[to],files[i]];resetResult();drawList()};
  ctrls.append(button('↑',fmt('Move {name} up',{name:o.file.name}),()=>move(i-1),i===0),button('↓',fmt('Move {name} down',{name:o.file.name}),()=>move(i+1),i===files.length-1));
  if(mode==='photos')ctrls.append(button('↻',fmt('Rotate {name}',{name:o.file.name}),()=>{if(busy)return;o.rotation=(o.rotation+90)%360;resetResult();drawList()}));
  ctrls.append(button('×',fmt('Remove {name}',{name:o.file.name}),()=>{if(busy)return;if(o.url?.startsWith('blob:'))URL.revokeObjectURL(o.url);files.splice(i,1);resetResult();drawList()}));li.append(ctrls);return li;
 }));
}
function setMode(to){
 if(busy||to===mode)return;
 resetResult();for(const o of files)if(o.url?.startsWith('blob:'))URL.revokeObjectURL(o.url);files=[];source=null;organizeCount=0;syncOrganizePreview=null;singlePreview.hidden=true;singlePreview.replaceChildren();signatureLoadId++;sigImage=null;sigImageOriginal=null;refreshSignaturePreview();
 if(doc){void doc.destroy();doc=null}viewport=null;stamps.clear();strokes=[];drawing=null;signatureCache=null;
 $('word-panel').hidden=true;$('word-preview').replaceChildren();
 mode=to;const [h,d,l,i,p,a,g]=modes[mode];$('tool-title').textContent=t(h);$('tool-description').textContent=t(d);$('drop-label').textContent=t(l);$('drop-info').textContent=t(i);$('pick-label').textContent=t(p);$('pick').accept=a;$('pick').multiple=mode==='photos'||mode==='merge';$('camera-label').hidden=mode!=='photos';$('demo').hidden=mode!=='sign'&&mode!=='organize'&&mode!=='split';$('pdf-options').open=false;$('page-numbers').checked=false;$('number-settings').hidden=true;$('page-start').value='1';$('page-position').value='center';$('watermark-text').value='';$('generate').textContent=t(g);$('filename').value='';$('sign-panel').hidden=true;
 document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
 updateHomeLanguageLinks();drawList()
}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{
  const selected=b.dataset.mode;
  setMode(selected);
  // Bring the selected tool's upload/work area into view, including Sign PDF.
  // The signature editor itself becomes available after a PDF is uploaded.
  requestAnimationFrame(()=>requestAnimationFrame(()=>{
    const target=$('tool-title');
    if(target)target.scrollIntoView({behavior:'smooth',block:'start'});
  }));
});
function updateHomeLanguageLinks(){
 for(const link of document.querySelectorAll('[data-home-language]')){
  const path=link.dataset.homeLanguage;
  link.href=mode==='sign'?path:path+'?tool='+encodeURIComponent(mode)+'#pdf-tools';
 }
}
// Location changes deliberately do not persist private document bytes.
// Warn before switching languages if work would be discarded.
for(const link of document.querySelectorAll('.pawper-home-language-menu a,.pawper-locale-nav a')){
 link.addEventListener('click',e=>{
  if(link.getAttribute('aria-current')==='page'){e.preventDefault();return;}
  if(busy){e.preventDefault();status('Please wait until processing is finished.');return;}
  if((source||files.length||result)&&!window.confirm(t('Changing language reloads the page. Download your result first; the selected files will be cleared. Continue?')))e.preventDefault();
 });
}
function named(s){return (s||'pocket-paper').trim().replace(/\.pdf$/i,'').replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-').trim().slice(0,100)||'pocket-paper'}
function block(v){busy=v;for(const id of ['pick','camera','demo','generate','prev','next'])$(id).disabled=v;document.querySelectorAll('[data-mode]').forEach(b=>b.disabled=v);if(!v&&doc){$('prev').disabled=pageNum===1;$('next').disabled=pageNum===doc.numPages}}
async function renderOrganizeThumbnails(file){
 const target=$('organize-thumbnails');target.replaceChildren();
 const label=document.createElement('p');label.className='hint';label.textContent=t('Page previews loading…');target.append(label);
 let pdf;
 try{
  pdf=await pdfPreview(new Uint8Array(await file.arrayBuffer()));
  if(source!==file||(mode!=='organize'&&mode!=='split'))return;
  target.replaceChildren();
  const totalPages=pdf.numPages;let order=Array.from({length:totalPages},(_,i)=>i+1);
  const update=()=>{$('page-order').value=order.join(', ');resetResult();draw()};
  const draw=()=>{
   target.replaceChildren();
   order.forEach((n,i)=>{
    const card=document.createElement('div');card.className='organize-card';
    const thumb=document.createElement('canvas');thumb.className='organize-thumb';
    thumb.dataset.page=String(n);thumb.style.transform='rotate('+(mode==='organize'?Number($('page-rotation').value):0)+'deg)';card.append(thumb);
    const title=document.createElement('strong');title.textContent=fmt('Page {n}',{n});card.append(title);
    const controls=document.createElement('div');controls.className='organize-actions';
    controls.append(button('←',fmt('Move page {n} earlier',{n}),()=>{if(i){[order[i-1],order[i]]=[order[i],order[i-1]];update()}},i===0));
    controls.append(button('→',fmt('Move page {n} later',{n}),()=>{if(i<order.length-1){[order[i+1],order[i]]=[order[i],order[i+1]];update()}},i===order.length-1));
    controls.append(button('×',fmt('Remove page {n}',{n}),()=>{if(order.length>1){order.splice(i,1);update()}},order.length===1));
    card.append(controls);target.append(card);
   });
   for(const thumb of target.querySelectorAll('canvas')){const n=Number(thumb.dataset.page);const src=images.get(n);if(src){thumb.width=src.width;thumb.height=src.height;thumb.getContext('2d').drawImage(src,0,0)}}
  };
  const images=new Map();syncOrganizePreview=()=>{if(source!==file||!['organize','split'].includes(mode))return;try{order=pageSelection($('page-order').value.replace(/[–—]/g,'-'),totalPages).map(n=>n+1);draw()}catch{/* Keep the last valid preview while the user is typing. */}};syncOrganizePreview();
  for(let n=1;n<=pdf.numPages;n++){
   if(source!==file||(mode!=='organize'&&mode!=='split'))break;
   const page=await pdf.getPage(n),base=page.getViewport({scale:1}),v=page.getViewport({scale:Math.min(0.5,150/base.width)});
   const thumb=document.createElement('canvas');thumb.width=Math.ceil(v.width);thumb.height=Math.ceil(v.height);
   await page.render({canvasContext:thumb.getContext('2d'),viewport:v}).promise;
   images.set(n,thumb);const existing=target.querySelector('canvas[data-page="'+n+'"]');
   if(existing){existing.width=thumb.width;existing.height=thumb.height;existing.getContext('2d').drawImage(thumb,0,0)}
  }
 }catch(e){target.textContent=fmt('Page previews unavailable: {error}',{error:friendly(e)})}finally{if(pdf)await pdf.destroy()}
}

async function add(all){
 if(busy||!all.length)return;
 resetResult();
 const incoming=all.filter(f=>valid(f,mode)&&f.size>0&&f.size<=LIMIT);
 if(!incoming.length){status('No supported files selected. Use the listed formats, up to 35 MB per file.',true);return}
 if(mode==='word'){
  block(true);status('Reading Word document…');
  try{
   if(!globalThis.mammoth)throw Error('Word converter could not load. Check your internet connection and reload.');
   const f=incoming[0], converted=await mammoth.convertToHtml({arrayBuffer:await f.arrayBuffer()});
   $('word-preview').innerHTML=converted.value;
   $('word-panel').hidden=false;source=f;status('Review the document, then tap Print / Save as PDF.');
  }catch(e){status(friendly(e),true)}finally{block(false)}
 }else if(['organize','split','compress','number'].includes(mode)){
  block(true);status('Opening PDF…');
  try{
   const candidate=incoming[0], input=await PDFDocument.load(await candidate.arrayBuffer()), count=input.getPageCount();
   if(!count)throw Error('This PDF has no pages.');
   source=candidate;organizeCount=count;
   $('organize-info').textContent=candidate.name+' · '+count+' '+pageUnit(count);
   $('filename').value=named(candidate.name)+(mode==='compress'?'-compressed':mode==='split'?'-extracted':mode==='number'?'-numbered':'-organized');$('page-order').value='';$('page-rotation').value='0';if(mode!=='compress'&&mode!=='number')void renderOrganizeThumbnails(candidate);else{showSourceThumbnail(candidate);if(mode==='number')updateNumberPreview()}drawList();status();
  }catch(e){status(friendly(e),true)}finally{block(false)}
 }else if(mode==='sign'){
  block(true);status('Opening PDF…');
  let newDoc;
  try{
   const f=incoming[0];
   newDoc=await pdfPreview(new Uint8Array(await f.arrayBuffer()));
   if(!newDoc.numPages)throw Error('This PDF has no pages.');
   if(doc)await doc.destroy();
   doc=newDoc;source=f;pageNum=1;stamps.clear();$('sign-panel').hidden=false;$('filename').value=named(f.name)+'-signed';drawList();resizePad();await renderPage();status();
  }catch(e){if(newDoc&&newDoc===doc){await doc.destroy();doc=null;source=null;$('sign-panel').hidden=true;drawList()}status(friendly(e),true)}
  finally{block(false)}
 }else{
  let total=files.reduce((n,o)=>n+o.file.size,0),added=0;
  for(const f of incoming){
   if(files.length>=MAX_FILES||total+f.size>MAX_TOTAL)continue;
   const item={file:f,rotation:0,url:mode==='photos'?URL.createObjectURL(f):null};files.push(item);if(mode==='merge')queueMergeThumbnail(item);total+=f.size;added++;
  }
  drawList();if(added!==all.length)status('Some files were skipped. Use supported formats, up to 25 files and 80 MB total.',true)
 }
}
$('word-print').onclick=()=>{
 const body=$('word-preview').innerHTML;
 if(!body)return;
 const frame=document.createElement('iframe');frame.style.cssText='position:fixed;width:0;height:0;border:0;';document.body.append(frame);
 const d=frame.contentDocument;
 d.open();d.write('<!doctype html><html><head><title>Word to PDF</title><style>@page{size:A4;margin:18mm}body{font:12pt/1.45 Arial,sans-serif;color:#111}img{max-width:100%;height:auto}table{border-collapse:collapse;max-width:100%}td,th{border:1px solid #aaa;padding:5px}p{overflow-wrap:break-word}h1,h2,h3{break-after:avoid}</style></head><body>'+body+'</body></html>');d.close();
 frame.contentWindow.focus();frame.contentWindow.print();setTimeout(()=>frame.remove(),60000);
};
for(const el of [$('pick'),$('camera')])el.onchange=()=>{const a=[...el.files];el.value='';void add(a)};
$('drop').ondragover=e=>{e.preventDefault();$('drop').classList.add('drag')};
$('drop').ondragleave=()=>$('drop').classList.remove('drag');
$('drop').ondrop=e=>{e.preventDefault();$('drop').classList.remove('drag');void add([...e.dataTransfer.files])};
$('demo').onclick=async()=>{
 const d=await PDFDocument.create(),font=await d.embedFont(StandardFonts.Helvetica),bold=await d.embedFont(StandardFonts.HelveticaBold);
 for(let i=1;i<=2;i++){const p=d.addPage([595.28,841.89]);p.drawText('Pocket Paper sample',{x:45,y:755,size:25,font:bold,color:rgb(.05,.28,.18)});p.drawText('Practice document - page '+i+' of 2',{x:45,y:720,size:14,font});p.drawText('This is a fictional document for trying the signing tool.',{x:45,y:670,size:14,font});p.drawText('Signature',{x:45,y:550,size:14,font});p.drawLine({start:{x:45,y:505},end:{x:310,y:505},thickness:1,color:rgb(.4,.55,.48)})}
 await add([new File([await d.save()],'sample-document.pdf',{type:'application/pdf'})]);
};
async function renderPage(){
 const p=await doc.getPage(pageNum),natural=p.getViewport({scale:1});
 viewport=p.getViewport({scale:Math.min(1.45,1000/Math.max(natural.width,natural.height))});
 preview.width=Math.round(viewport.width);preview.height=Math.round(viewport.height);
 $('preview-page').style.width='min(100%, '+Math.round(viewport.width)+'px)';
 await p.render({canvasContext:preview.getContext('2d',{alpha:false}),viewport}).promise;
 $('page-no').textContent=pageLabel(pageNum,doc.numPages);showStamp()
}
async function flip(delta){
 if(busy||!doc||pageNum+delta<1||pageNum+delta>doc.numPages)return;
 const last=pageNum;block(true);pageNum+=delta;
 try{await renderPage()}catch(e){pageNum=last;status(friendly(e),true)}finally{block(false)}
}
$('prev').onclick=()=>void flip(-1);$('next').onclick=()=>void flip(1);
function paddraw(ctx,w,h,strokeList,thick){
 ctx.strokeStyle=inkColor();ctx.fillStyle=inkColor();ctx.lineJoin=ctx.lineCap='round';ctx.lineWidth=thick;
 for(const s of strokeList){if(!s.length)continue;if(s.length===1){ctx.beginPath();ctx.arc(s[0].x*w,s[0].y*h,thick/2,0,Math.PI*2);ctx.fill();continue}
 ctx.beginPath();ctx.moveTo(s[0].x*w,s[0].y*h);for(const p of s.slice(1))ctx.lineTo(p.x*w,p.y*h);ctx.stroke()}
}
function paintPad(){let c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);paddraw(c,canvas.width,canvas.height,strokes,Number($('sig-thickness').value)*Math.min(devicePixelRatio||1,2));$('pad-help').hidden=Boolean(strokes.length)}
function resizePad(){if($('sign-panel').hidden)return;const d=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(canvas.clientWidth*d);canvas.height=Math.round(canvas.clientHeight*d);paintPad()}
new ResizeObserver(resizePad).observe(canvas);
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
function point(e,el){const r=el.getBoundingClientRect();return {x:clamp((e.clientX-r.left)/r.width,0,1),y:clamp((e.clientY-r.top)/r.height,0,1)}}
canvas.onpointerdown=e=>{if(busy||drawing!==null||e.button>0)return;e.preventDefault();drawing=e.pointerId;canvas.setPointerCapture(drawing);strokes.push([point(e,canvas)]);signatureCache=null;resetResult();paintPad()};
canvas.onpointermove=e=>{if(drawing!==e.pointerId)return;for(const a of (e.getCoalescedEvents?.().length?e.getCoalescedEvents():[e]))strokes.at(-1).push(point(a,canvas));paintPad()};
function endInk(e){if(drawing!==e.pointerId)return;drawing=null;signatureCache=null;showStamp()}
canvas.onpointerup=endInk;canvas.onpointercancel=endInk;canvas.onlostpointercapture=endInk;
$('clear-sig').onclick=()=>{if(busy)return;signatureLoadId++;strokes=[];stamps.clear();signatureCache=null;sigImage=null;sigImageOriginal=null;$('sig-text').value='';resetResult();paintPad();showStamp()};
$('sig-thickness').oninput=()=>{signatureCache=null;resetResult();paintPad();showStamp()};
function setSigMethod(next){signatureLoadId++;sigMethod=next;stamps.clear();signatureCache=null;sigImage=null;sigImageOriginal=null;document.querySelectorAll('[data-sig-method]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.sigMethod===next)));$('sig-pad-wrap').hidden=next!=='draw';$('sig-draw-controls').hidden=next!=='draw';$('sig-image-controls').hidden=!['upload','camera'].includes(next);$('sig-type-controls').hidden=next!=='type';$('sig-colors').hidden=!['draw','type'].includes(next);$('sig-file').setAttribute('capture',next==='camera'?'environment':'');if(next!=='camera')$('sig-file').removeAttribute('capture');resetResult();showStamp()}
document.querySelectorAll('[data-sig-method]').forEach(b=>b.onclick=()=>setSigMethod(b.dataset.sigMethod));
function signatureFromCanvas(c){return {url:c.toDataURL('image/png'),aspect:c.width/c.height}}
function typedSignature(){const text=$('sig-text').value.trim();if(!text){sigImage=null;showStamp();return}const c=document.createElement('canvas'),ctx=c.getContext('2d');const font=$('sig-font').value;c.width=1200;c.height=180;ctx.font='italic 82px '+font;const width=Math.min(1200,Math.ceil(ctx.measureText(text).width)+40);c.width=Math.max(50,width);ctx.font='italic 82px '+font;ctx.fillStyle=inkColor();ctx.textBaseline='middle';ctx.fillText(text,12,90);sigImage=signatureFromCanvas(c);resetResult();showStamp()}
$('sig-color').onchange=()=>{signatureCache=null;paintPad();if(sigMethod==='type')typedSignature();else{resetResult();showStamp()}};
$('sig-colors').hidden=false;
$('sig-text').oninput=typedSignature;$('sig-font').onchange=typedSignature;
async function loadSignatureImage(file){const token=++signatureLoadId;if(!file||!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>15*1024*1024){status('Choose a PNG, JPG or WebP signature image under 15 MB.',true);return}try{const url=URL.createObjectURL(file),img=new Image();try{img.src=url;await img.decode();if(token!==signatureLoadId||mode!=='sign'||!['upload','camera'].includes(sigMethod))return;const scale=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.naturalWidth*scale));c.height=Math.max(1,Math.round(img.naturalHeight*scale));const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,c.width,c.height);sigImageOriginal=c;applySignatureBackground()}finally{URL.revokeObjectURL(url)}}catch(e){if(token===signatureLoadId)status('Could not read signature photo.',true)}}
function applySignatureBackground(){
 if(!sigImageOriginal)return;
 sigImage=null;showStamp();
 const src=sigImageOriginal,c=document.createElement('canvas');
 c.width=src.width;c.height=src.height;
 const ctx=c.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(src,0,0);
 if($('sig-remove-bg').checked){
  const im=ctx.getImageData(0,0,c.width,c.height),d=im.data,w=c.width,h=c.height;
  // Use a blurred local paper estimate to tolerate beige paper and uneven lighting.
  const blurred=document.createElement('canvas');blurred.width=Math.max(1,Math.round(w/12));blurred.height=Math.max(1,Math.round(h/12));
  const bc=blurred.getContext('2d');bc.drawImage(src,0,0,blurred.width,blurred.height);
  const smooth=document.createElement('canvas');smooth.width=w;smooth.height=h;
  const sc=smooth.getContext('2d');sc.imageSmoothingEnabled=true;sc.drawImage(blurred,0,0,w,h);
  const bg=sc.getImageData(0,0,w,h).data;
  const strength=new Uint8Array(w*h);
  const lum=(r,g,b)=>.2126*r+.7152*g+.0722*b;
  let count=0;
  for(let p=0;p<w*h;p++){
   const i=p*4,contrast=lum(bg[i],bg[i+1],bg[i+2])-lum(d[i],d[i+1],d[i+2]);
   const color=Math.max(Math.abs(bg[i]-d[i]),Math.abs(bg[i+1]-d[i+1]),Math.abs(bg[i+2]-d[i+2]));
   const ink=Math.max(contrast,color*.4);
   strength[p]=Math.round(clamp((ink-3)/18,0,1)*255);
   if(strength[p]>35)count++;
  }
  if(count<8){status('No clear signature detected. Try stronger lighting or darker ink.',true);return}
  // Find rows containing sustained handwriting rather than including printed footers.
  const rowInk=new Uint32Array(h),colInk=new Uint32Array(w);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const v=strength[y*w+x];if(v>45){rowInk[y]++;colInk[x]++}
  }
  const active=[];let first=-1;
  for(let y=0;y<=h;y++){
   const on=y<h&&rowInk[y]>=Math.max(2,Math.round(w*.006));
   if(on&&first<0)first=y;
   if(!on&&first>=0){active.push({top:first,bottom:y-1,score:0});first=-1}
  }
  for(const band of active)for(let y=band.top;y<=band.bottom;y++)band.score+=rowInk[y];
  // Favor the broadest handwriting band, but retain the full image if uncertain.
  const best=active.sort((a,b)=>b.score-a.score)[0];
  let top=0,bottom=h-1;
  if(best&&best.score>count*.18){top=Math.max(0,best.top-Math.round(h*.025));bottom=Math.min(h-1,best.bottom+Math.round(h*.025))}
  let minX=w,maxX=-1,minY=h,maxY=-1;
  for(let y=top;y<=bottom;y++)for(let x=0;x<w;x++){
   const p=y*w+x,i=p*4,a=strength[p];
   d[i+3]=a<24?0:a;
   if(a>45){minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y)}
  }
  for(let y=0;y<top;y++)for(let x=0;x<w;x++)d[(y*w+x)*4+3]=0;
  for(let y=bottom+1;y<h;y++)for(let x=0;x<w;x++)d[(y*w+x)*4+3]=0;
  if(maxX<minX){status('Could not isolate signature strokes.',true);return}
  ctx.putImageData(im,0,0);
  const pad=Math.max(4,Math.round(Math.min(w,h)*.025));
  const x=Math.max(0,minX-pad),y=Math.max(0,minY-pad);
  const cw=Math.min(w-x,maxX+pad+1-x),ch=Math.min(h-y,maxY+pad+1-y);
  const cropped=document.createElement('canvas');cropped.width=cw;cropped.height=ch;
  cropped.getContext('2d').drawImage(c,x,y,cw,ch,0,0,cw,ch);
  sigImage=signatureFromCanvas(cropped);
 }else sigImage=signatureFromCanvas(c);
 resetResult();showStamp();
 status($('sig-remove-bg').checked?'Background removed. Tap the PDF page to preview your signature.':'Original image selected. Tap the PDF page to preview.');
}
$('sig-file').onchange=e=>{const f=e.target.files[0];e.target.value='';void loadSignatureImage(f)};$('sig-remove-bg').onchange=applySignatureBackground;
function signature(){
 if(sigMethod!=='draw')return sigImage;
 if(!strokes.length)return null;if(signatureCache)return signatureCache;
 const w=850,h=850,margin=10;let x0=w,y0=h,x1=0,y1=0;
 for(const s of strokes)for(const p of s){x0=Math.min(x0,p.x*w);x1=Math.max(x1,p.x*w);y0=Math.min(y0,p.y*h);y1=Math.max(y1,p.y*h)}
 x0=Math.floor(x0-margin);y0=Math.floor(y0-margin);x1=Math.ceil(x1+margin);y1=Math.ceil(y1+margin);
 const c=document.createElement('canvas');c.width=x1-x0;c.height=y1-y0;const ctx=c.getContext('2d');ctx.translate(-x0,-y0);paddraw(ctx,w,h,strokes,Number($('sig-thickness').value)*2);signatureCache={url:c.toDataURL('image/png'),aspect:c.width/c.height};return signatureCache;
}
function box(s,view,art){
 const aspect=($('sig-aspect')?.value==='landscape')?Math.max(2.5,art.aspect):art.aspect;
 const shape=view.width/view.height/aspect,w=Math.min(s.w,0.8/shape),h=w*shape*Number($('sig-height')?.value||100)/100;
 return {x:clamp(s.x-w/2,0,1-w),y:clamp(s.y-h/2,0,1-h),w,h};
}
function showStamp(){
 refreshSignaturePreview();
 const s=stamps.get(pageNum),art=signature();$('remove-stamp').disabled=!s;
 if(!s||!art||!viewport){stampBox.hidden=true;return}
 const b=box(s,viewport,art);
 stamp.src=art.url;stampBox.style.left=b.x*100+'%';stampBox.style.top=b.y*100+'%';stampBox.style.width=b.w*100+'%';stampBox.style.height=b.h*100+'%';stampBox.hidden=false;$('size').value=Math.round(s.w*100);
}
function place(p){if(busy||!viewport)return;if(!signature()){status('Create or select a signature above, then tap the page to place it.',true);return}stamps.set(pageNum,{...p,w:Number($('size').value)/100});resetResult();showStamp()}
$('preview-page').onclick=e=>{if(!stampBox.contains(e.target))place(point(e,$('preview-page')))};
$('preview-page').onkeydown=e=>{const s=stamps.get(pageNum),dir={'ArrowLeft':[-.02,0],'ArrowRight':[.02,0],'ArrowUp':[0,-.02],'ArrowDown':[0,.02]}[e.key];if(e.key==='Enter'){e.preventDefault();place({x:.5,y:.5})}else if(s&&dir){e.preventDefault();place({x:clamp(s.x+dir[0],0,1),y:clamp(s.y+dir[1],0,1)})}};
stampBox.onpointerdown=e=>{if(busy||e.button>0)return;e.preventDefault();stampBox.setPointerCapture(e.pointerId);const s=stamps.get(pageNum),p=point(e,$('preview-page'));if(!s)return;drag={id:e.pointerId,x:s.x-p.x,y:s.y-p.y,resize:e.target.classList.contains('resize-handle'),start:p,w:s.w}};
stampBox.onpointermove=e=>{if(drag?.id!==e.pointerId)return;const p=point(e,$('preview-page'));if(drag.resize){const s=stamps.get(pageNum);s.w=clamp(drag.w+(p.x-drag.start.x)*2,.05,.9);$('size').value=Math.round(s.w*100);resetResult();showStamp()}else place({x:clamp(p.x+drag.x,0,1),y:clamp(p.y+drag.y,0,1)})};
stampBox.onpointerup=stampBox.onpointercancel=stampBox.onlostpointercapture=()=>{drag=null};
for(const id of ['sig-aspect','sig-height'])$(id).oninput=()=>{resetResult();showStamp()};
$('size').oninput=()=>{if(busy)return;const s=stamps.get(pageNum);if(s){s.w=Number($('size').value)/100;resetResult();showStamp()}};
$('remove-stamp').onclick=()=>{if(busy)return;stamps.delete(pageNum);resetResult();showStamp()};
// Human-readable presets, with stable examples regardless of the uploaded document.
function configureNumberPresets(){
 const original=$('num-template');
 const select=document.createElement('select');select.id=original.id;
 const lang={
  en:{title:'Numbering format',word:'Page',join:'of',hint:'Pages before the starting page stay unnumbered. Formats with a total use the actual PDF page count.'},
  ru:{title:'Формат нумерации',word:'Страница',join:'из',hint:'До выбранной начальной страницы номера не добавляются. В форматах с общим числом используется количество страниц PDF.'},
  ms:{title:'Format penomboran',word:'Halaman',join:'daripada',hint:'Halaman sebelum halaman permulaan tidak dinomborkan. Format yang menunjukkan jumlah menggunakan bilangan halaman sebenar PDF.'}
 }[signLocale]||{title:'Numbering format',word:'Page',join:'of',hint:'Pages before the starting page stay unnumbered. Formats with a total use the actual PDF page count.'};
 for(const value of ['{NUM}','{NUM} / {COUNT}',lang.word+' {NUM}',lang.word+' {NUM} '+lang.join+' {COUNT}','— {NUM} —']){
  const option=document.createElement('option');option.value=value;option.textContent=value.replaceAll('{NUM}','1').replaceAll('{COUNT}','10');select.append(option);
 }
 select.value='{NUM}';
 const label=original.closest('label');label.replaceChildren(document.createTextNode(lang.title),select);
 const hint=document.querySelector('.num-example .hint');if(hint)hint.textContent=lang.hint;
}
configureNumberPresets();
function updateNumberPreview(){const target=$('num-example-pages');if(!target)return;const count=organizeCount||5,first=Number($('num-first').value)||1,start=Number($('num-start').value)||0,t=$('num-template').value;target.replaceChildren();for(let i=1;i<=Math.min(5,count);i++){const el=document.createElement('div');el.className='num-example-page';const top=document.createElement('span');top.textContent=fmt('Page {n}',{n:i});const n=document.createElement('strong');n.textContent=i<first?'—':t.replaceAll('{NUM}',String(start+i-first)).replaceAll('{COUNT}',String(count));n.style.color=$('num-color').value;el.append(top,n);target.append(el)}}
for(const id of ['num-template','num-font','num-size','num-position','num-angle','num-color','num-margin-x','num-margin-y','num-first','num-start'])$(id).addEventListener('input',()=>{resetResult();updateNumberPreview()});
$('page-numbers').onchange=()=>{$('number-settings').hidden=!$('page-numbers').checked;resetResult()};
for(const id of ['page-start','page-position','watermark-text','page-rotation','page-order'])$(id).oninput=()=>{resetResult();if(id==='page-order'||id==='page-rotation')syncOrganizePreview?.();if(id==='page-order'&&organizeCount){try{const n=pageSelection($('page-order').value.replace(/[–—]/g,'-'),organizeCount).length;status(signLocale==='en'?n+' '+(n===1?'page':'pages')+' selected.':fmt('Selected pages: {n}',{n}))}catch{}}};
$('filename').oninput=()=>{if(result){result.name=named($('filename').value||result.base)+'.pdf';$('download').download=result.name;result.file=new File([result.blob],result.name,{type:'application/pdf'});showResult()}};
async function compressPdf(file,level){
 const bytes=await file.arrayBuffer();
 if(level==='lossless')return PDFDocument.load(bytes,{updateMetadata:false});
 const sourcePdf=await pdfPreview(new Uint8Array(bytes));
 const out=await PDFDocument.create();
 const scale=level==='strong'?1.15:1.65,quality=level==='strong'?.52:.76;
 try{
  if(sourcePdf.numPages>120)throw Error('Image compression supports up to 120 pages. Try Preserve text and quality for larger documents.');
  for(let i=1;i<=sourcePdf.numPages;i++){
   status(fmt('Compressing page {n} of {total}…',{n:i,total:sourcePdf.numPages}));
   const page=await sourcePdf.getPage(i),natural=page.getViewport({scale:1});
   const factor=Math.min(scale,2400/Math.max(natural.width,natural.height));
   const v=page.getViewport({scale:factor});
   const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.ceil(v.width));canvas.height=Math.max(1,Math.ceil(v.height));
   const ctx=canvas.getContext('2d',{alpha:false});ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
   await page.render({canvasContext:ctx,viewport:v}).promise;
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
   canvas.width=canvas.height=0;
   if(!blob)throw Error('Could not compress page '+i+'.');
   const jpg=await out.embedJpg(await blob.arrayBuffer());
   const p=out.addPage([natural.width,natural.height]);p.drawImage(jpg,{x:0,y:0,width:natural.width,height:natural.height});
  }
  return out;
 }finally{await sourcePdf.destroy()}
}
async function imageFile(f,rotation){
 const url=URL.createObjectURL(f);
 try{
  const im=new Image();im.src=url;
  if(im.decode)await im.decode();else await new Promise((ok,no)=>{im.onload=ok;im.onerror=no});
  const scale=Math.min(1,2100/Math.max(im.naturalWidth,im.naturalHeight)),w=Math.round(im.naturalWidth*scale),h=Math.round(im.naturalHeight*scale);
  if(!w||!h)throw Error('Invalid photo size.');
  const c=document.createElement('canvas');c.width=rotation%180?h:w;c.height=rotation%180?w:h;
  const ctx=c.getContext('2d',{alpha:false});ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.translate(c.width/2,c.height/2);ctx.rotate(rotation*Math.PI/180);ctx.drawImage(im,-w/2,-h/2,w,h);
  const blob=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.89));if(!blob)throw Error('Could not convert photo.');
  return blob.arrayBuffer();
 }catch{throw Error('Could not read '+f.name+'. Try re-saving it as JPG or PNG.')}finally{URL.revokeObjectURL(url)}
}
function showResult(){
 $('result-info').textContent=result.name+' · '+result.pages+' '+pageUnit(result.pages)+' · '+Math.max(1,Math.round(result.blob.size/1024))+' KB';
 $('download').href=result.url;$('download').download=result.name;
 $('share').hidden=!navigator.canShare?.({files:[result.file]});$('result').hidden=false;
}
$('share').onclick=async()=>{try{await navigator.share({files:[result.file]})}catch(e){if(e.name!=='AbortError')status('Sharing isn’t available here. Download the PDF instead.',true)}};
$('generate').onclick=async()=>{
 if(busy)return;resetResult();
 if(mode==='split'&&source&&!$('page-order').value.trim()){status('Enter the pages you want to extract, such as 2-4 or 1, 3.',true);return}
 if(mode==='merge'&&files.length<2){status('Add at least two PDFs to merge.',true);return}
 if(mode==='sign'&&!stamps.size){status('Place your signature on at least one page before saving.',true);return}
 block(true);status('Working on your device…');
 try{
  let output,base='pocket-paper';
  if(mode==='number'){
   output=await PDFDocument.load(await source.arrayBuffer());base=named(source.name)+'-numbered';
   await addPageNumbers(output,globalThis.PDFLib,{template:$('num-template').value,font:$('num-font').value,size:Number($('num-size').value),position:$('num-position').value,angle:Number($('num-angle').value),color:$('num-color').value,marginX:Number($('num-margin-x').value),marginY:Number($('num-margin-y').value),first:Number($('num-first').value),start:Number($('num-start').value)});
  }else if(mode==='compress'){
   output=await compressPdf(source,$('compress-level').value);
   base=named(source.name)+'-compressed';
  }else if(mode==='photos'){
   output=await PDFDocument.create();
   for(const o of files){const image=await output.embedJpg(await imageFile(o.file,o.rotation));
    const [w,h]=image.width>image.height?[841.89,595.28]:[595.28,841.89];
    const p=output.addPage([w,h]);const scale=Math.min((w-40)/image.width,(h-40)/image.height),iw=image.width*scale,ih=image.height*scale;
    p.drawImage(image,{x:(w-iw)/2,y:(h-ih)/2,width:iw,height:ih});
   }
  }else if(mode==='merge'){
   output=await mergePdfs(PDFDocument,files.map(o=>o.file),friendly);base='merged';
  }else if((mode==='organize'||mode==='split')){
   output=await organizePages(PDFDocument,degrees,await source.arrayBuffer(),$('page-order').value.replace(/[–—]/g,'-'),mode==='split'?0:Number($('page-rotation').value));
   base=named(source.name)+(mode==='split'?'-extracted':'-organized');
  }else{
   output=await PDFDocument.load(await source.arrayBuffer());base=named(source.name)+'-signed';
   const a=signature(),ink=await output.embedPng(a.url);
   for(const [i,s] of stamps){
    const view=(await doc.getPage(i)).getViewport({scale:1}),b=box(s,view,a);
    const [x,y]=view.convertToPdfPoint(b.x*view.width,(b.y+b.h)*view.height);
    const [rx,ry]=view.convertToPdfPoint((b.x+b.w)*view.width,(b.y+b.h)*view.height);
    const [tx,ty]=view.convertToPdfPoint(b.x*view.width,b.y*view.height);
    output.getPage(i-1).drawImage(ink,{x,y,width:Math.hypot(rx-x,ry-y),height:Math.hypot(tx-x,ty-y),rotate:degrees(view.rotation)});
   }
  }
  if(mode!=='sign'&&mode!=='compress'&&mode!=='number')await decoratePdf(output,globalThis.PDFLib,{numbering:$('page-numbers').checked,start:$('page-start').valueAsNumber,position:$('page-position').value,watermark:$('watermark-text').value.trim()});
  const blob=new Blob([await output.save()],{type:'application/pdf'}),name=named($('filename').value||base)+'.pdf';
  result={blob,name,base,pages:output.getPageCount(),url:URL.createObjectURL(blob),file:new File([blob],name,{type:'application/pdf'})};
  showResult();if(mode==='compress'){$('result-info').textContent+= ' · '+fmt('Original {size} MB',{size:(source.size/1024/1024).toFixed(2)})+' · '+(blob.size<source.size?fmt('Saved {n}%',{n:Math.round((1-blob.size/source.size)*100)}):t('No size reduction'));}status('');$('result').scrollIntoView({block:'nearest'});
 }catch(e){status(friendly(e),true)}finally{block(false)}
};

// Dedicated Sign PDF page reuses the same signing engine as the eight-tool homepage.
const requestedMode=document.body.dataset.pageKind==='home'?new URLSearchParams(location.search).get('tool'):null;
const initialMode=requestedMode&&Object.hasOwn(modes,requestedMode)?requestedMode:document.body.dataset.initialMode;
if(Object.hasOwn(modes,initialMode)){if(initialMode==='photos')setMode('sign');setMode(initialMode);}
updateHomeLanguageLinks();
