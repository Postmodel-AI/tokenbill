// Browser-only adapter. Dependencies are embedded locally by render-report.
export async function slideCanvas(slide){
 await document.fonts.ready;
 const url=URL.createObjectURL(new Blob([slide.svg],{type:'image/svg+xml'}));
 try{const img=new Image();img.src=url;await img.decode();const canvas=document.createElement('canvas');canvas.width=2160;canvas.height=2700;const context=canvas.getContext('2d');if(!context)throw new Error('Image export is unavailable');context.drawImage(img,0,0);return canvas;}
 finally{URL.revokeObjectURL(url);}
}
export function canvasBlob(canvas,type='image/png'){return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Image export failed')),type,.94));}
export async function prepareExport(slides,year,format,caption,onProgress=()=>{}){
 if(!['png','zip','pdf'].includes(format)||!slides.length)throw new Error('Choose an export format and slide');
 const archive=format==='zip'?new globalThis.JSZip():null;
 const pdf=format==='pdf'?new globalThis.jspdf.jsPDF({unit:'pt',format:[576,720],compress:true}):null;
 let single;
 for(const [i,slide] of slides.entries()){
  onProgress('Preparing '+(i+1)+' of '+slides.length+'…');
  const canvas=await slideCanvas(slide);
  if(pdf){if(i)pdf.addPage([576,720]);pdf.addImage(canvas.toDataURL('image/jpeg',.94),'JPEG',0,0,576,720,undefined,'FAST');}
  else{const blob=await canvasBlob(canvas);if(archive)archive.file(String(i+1).padStart(2,'0')+'-'+slide.id+'.png',await blob.arrayBuffer());else single=blob;}
  canvas.width=0;canvas.height=0;
  await new Promise(resolve=>setTimeout(resolve,0));
 }
 if(archive){archive.file('caption.txt',caption);archive.file('posting-guide.txt','Images are numbered in carousel order. Upload them to your chosen platform and paste or edit caption.txt. Your report was generated locally. A public rank, if present, is a timestamped community snapshot.');return new Blob([await archive.generateAsync({type:'uint8array',compression:'STORE'})],{type:'application/zip'});}
 return pdf?pdf.output('blob'):single;
}
export function downloadBlob(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),20000);}
