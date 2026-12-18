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
