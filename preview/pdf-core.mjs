export async function mergePdfs(PDFDocument, files, describeError = e => e.message) {
  const result = await PDFDocument.create();
  for (const file of files) {
    try {
      const input = await PDFDocument.load(await file.arrayBuffer());
      const pages = await result.copyPages(input, input.getPageIndices());
      for (const page of pages) result.addPage(page);
    } catch (error) {
      throw Error(file.name + ': ' + describeError(error));
    }
  }
  return result;
}

export function pageSelection(value, count) {
  if (!value.trim()) return Array.from({length: count}, (_, i) => i);
  const indices = [], seen = new Set();
  for (const item of value.split(',')) {
    const m = item.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    if (!m) throw Error('Use page numbers and ranges, like 3, 1-2.');
    const from = Number(m[1]), to = Number(m[2] ?? m[1]);
    if (from < 1 || to < 1 || from > count || to > count) throw Error('Enter page numbers from 1 to '+count+'.');
    const step = from <= to ? 1 : -1;
    for (let p = from; ; p += step) {
      if (seen.has(p)) throw Error('Page '+p+' appears more than once. List each page once.');
      seen.add(p); indices.push(p-1);
      if (p === to) break;
    }
  }
  return indices;
}
export async function organizePages(PDFDocument, degrees, bytes, order, rotation) {
  const input = await PDFDocument.load(bytes);
  const indices = pageSelection(order, input.getPageCount());
  const result = await PDFDocument.create();
  for (const page of await result.copyPages(input, indices)) {
    const angle = page.getRotation().angle;
    if (rotation) page.setRotation(degrees((angle + rotation + 360) % 360));
    result.addPage(page);
  }
  return result;
}
function pageBasis(page) {
  const {x,y,width:w,height:h}=page.getCropBox();
  const r=((page.getRotation().angle%360)+360)%360;
  if (r===90) return {x:x+w,y,w:h,h:w,ux:0,uy:1,vx:-1,vy:0,r};
  if (r===180) return {x:x+w,y:y+h,w,h,ux:-1,uy:0,vx:0,vy:-1,r};
  if (r===270) return {x,y:y+h,w:h,h:w,ux:0,uy:-1,vx:1,vy:0,r};
  return {x,y,w,h,ux:1,uy:0,vx:0,vy:1,r:0};
}
export async function decoratePdf(pdf, lib, {numbering, start=1, position='center', watermark=''}) {
  if (!numbering&&!watermark) return;
  if (numbering&&(!Number.isInteger(start)||start<1||start>99999)) throw Error('Start numbering at a whole number from 1 to 99,999.');
  const font = await pdf.embedFont(lib.StandardFonts.Helvetica);
  if(watermark){try{font.encodeText(watermark)}catch{throw Error('Use text supported by the PDF font, such as DRAFT or CONFIDENTIAL. Emoji and some alphabets are not supported.');}}
  for (const [i,p] of pdf.getPages().entries()) {
    const b=pageBasis(p);
    const put=(label,u,v,opts)=>p.drawText(label,{x:b.x+u*b.ux+v*b.vx,y:b.y+u*b.uy+v*b.vy,font,rotate:lib.degrees(b.r),...opts});
    if(numbering){
      const label=String(start+i),size=Math.min(11,b.h/7,b.w/8),tw=font.widthOfTextAtSize(label,size),margin=Math.min(22,b.w/10);
      const u=position==='left'?margin:position==='right'?b.w-margin-tw:(b.w-tw)/2;
      put(label,Math.max(0,u),Math.min(17,b.h/7),{size,color:lib.rgb(.14,.18,.17)});
    }
    if(watermark){
      const size=Math.min(42,b.h/5,b.w*.76/font.widthOfTextAtSize(watermark,1));
      put(watermark,(b.w-font.widthOfTextAtSize(watermark,size))/2,b.h*.51-size/3,{size,color:lib.rgb(.21,.27,.25),opacity:.24});
    }
  }
}


/** Add customizable page numbers; all coordinates follow the visible, rotated crop box. */
export async function addPageNumbers(pdf,lib,{template='{NUM} / {COUNT}',font='Helvetica',size=10,position='bottom-center',angle=0,color='#333333',marginX=3,marginY=3,first=1,start=1}={}){
 const count=pdf.getPageCount();
 if(!Number.isInteger(first)||first<1||first>count)throw Error('Start numbering on a page between 1 and '+count+'.');
 if(!Number.isInteger(start)||start<0||start>999999)throw Error('Start at number must be between 0 and 999999.');
 if(!Number.isFinite(size)||size<4||size>72)throw Error('Font size must be between 4 and 72 pt.');
 if(!Number.isFinite(angle)||Math.abs(angle)>180)throw Error('Rotation must be between -180° and 180°.');
 if(![marginX,marginY].every(v=>Number.isFinite(v)&&v>=0&&v<=100))throw Error('Margins must be between 0 and 100 mm.');
 if(!/^(top|middle|bottom)-(left|center|right)$/.test(position))throw Error('Choose a valid page number position.');
 if(!template||template.length>80||!/{NUM}|{COUNT}/.test(template))throw Error('Use {NUM} or {COUNT} in the numbering template.');
 const fonts={'Helvetica':lib.StandardFonts.Helvetica,'Helvetica-Bold':lib.StandardFonts.HelveticaBold,'Times-Roman':lib.StandardFonts.TimesRoman,'Times-BoldItalic':lib.StandardFonts.TimesRomanBoldItalic,'Courier':lib.StandardFonts.Courier};
 if(!fonts[font])throw Error('Choose a supported font.');
 const face=await pdf.embedFont(fonts[font]);const rgb=lib.rgb;const col=color.match(/^#([0-9a-f]{6})$/i);if(!col)throw Error('Choose a valid text color.');
 const hex=col[1],ink=rgb(parseInt(hex.slice(0,2),16)/255,parseInt(hex.slice(2,4),16)/255,parseInt(hex.slice(4,6),16)/255);
 const mm=72/25.4,rot=lib.degrees;
 for(let i=first-1;i<count;i++){
  const page=pdf.getPage(i),b=pageBasis(page),label=template.replaceAll('{NUM}',String(start+i-(first-1))).replaceAll('{COUNT}',String(count));
  let image=null, w, imageHeight=0, belowBaseline=0;
  try{face.encodeText(label);w=face.widthOfTextAtSize(label,size)}
  catch{
   // The standard PDF fonts support Latin text, but not Cyrillic.
   // Render the Russian preset locally at high resolution, preserving selected styling.
   if(!template.startsWith('Страница ')||typeof document==='undefined')throw Error('The selected PDF font cannot display some characters in the numbering template. Use standard Latin characters.');
   const scale=5,canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
   const family=font.startsWith('Times')?'Times New Roman, serif':font==='Courier'?'Courier New, monospace':'Arial, sans-serif';
   const style=(font.includes('Italic')?'italic ':'')+(font.includes('Bold')?'bold ':'')+(size*scale)+'px '+family;
   ctx.font=style;
   const metrics=ctx.measureText(label),ascent=Math.ceil(metrics.actualBoundingBoxAscent||size*scale),descent=Math.ceil(metrics.actualBoundingBoxDescent||0),pad=2;
   canvas.width=Math.max(1,Math.ceil(metrics.width+Math.max(0,metrics.actualBoundingBoxLeft||0)+pad*2));canvas.height=Math.max(1,ascent+descent+pad*2);
   ctx.font=style;ctx.fillStyle=color;ctx.textBaseline='alphabetic';ctx.fillText(label,pad+Math.max(0,metrics.actualBoundingBoxLeft||0),ascent+pad);
   image=await pdf.embedPng(canvas.toDataURL('image/png'));w=canvas.width/scale;imageHeight=canvas.height/scale;belowBaseline=(descent+pad)/scale;
  }
  const mx=marginX*mm,my=marginY*mm;
  const [vertical,horizontal]=position.split('-');
  const u=horizontal==='left'?mx:horizontal==='right'?b.w-mx-w:(b.w-w)/2;
  const v=vertical==='bottom'?my:vertical==='top'?b.h-my-size:(b.h-size)/2;
  if(u<0||u+w>b.w||v<0||v+size>b.h)throw Error('Page number does not fit on page '+(i+1)+'. Reduce font size or margins.');
  if(image){
   const imageV=Math.max(0,v-belowBaseline);
   if(imageV+imageHeight>b.h)throw Error('Page number does not fit on page '+(i+1)+'. Reduce font size or margins.');
   page.drawImage(image,{x:b.x+u*b.ux+imageV*b.vx,y:b.y+u*b.uy+imageV*b.vy,width:w,height:imageHeight,rotate:rot(b.r+angle)});
  }else page.drawText(label,{x:b.x+u*b.ux+v*b.vx,y:b.y+u*b.uy+v*b.vy,font:face,size,color:ink,rotate:rot(b.r+angle)});
 }
}
