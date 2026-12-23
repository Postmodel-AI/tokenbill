import {test} from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import {jsPDF} from 'jspdf';
test('export dependencies generate an inspectable archive and six-page PDF',async()=>{
 const zip=new JSZip();zip.file('caption.txt','Recorded tokens, not a payment claim.');zip.file('01-bill.png',new Uint8Array([137,80,78,71]));
 const archive=await zip.generateAsync({type:'uint8array'}),read=await JSZip.loadAsync(archive);
 assert.equal(await read.file('caption.txt').async('string'),'Recorded tokens, not a payment claim.');
 const pdf=new jsPDF({unit:'pt',format:[576,720]});for(let i=1;i<6;i++)pdf.addPage([576,720]);
 assert.equal(pdf.getNumberOfPages(),6);assert.ok(pdf.output().includes('/Count 6'));
});

import {Resvg} from '@resvg/resvg-js';
import {prepareExport} from '../src/exports.mjs';
import {makeSlides} from '../src/slides.mjs';
import {fixture,claude} from './fixtures.mjs';
import {scanAll} from '../src/scanner.mjs';
test('production export rasterises the generated receipt into a PNG and ZIP',async t=>{
 const home=await fixture(t,{'.claude/projects/a.jsonl':[claude('1','2026-03-01T12:00Z','claude-opus-4-5',{input_tokens:1000})]});
 const report=await scanAll({home,year:2026,now:'2026-12-10'});
 const slides=makeSlides(report,{}, {},[]).slice(0,1);
 // Node adapter uses a real SVG rasterizer in place of browser image decoding.
 t.after(()=>{delete globalThis.Image;delete globalThis.document;delete globalThis.JSZip;});
 globalThis.JSZip=JSZip;
 globalThis.Image=class{
  async decode(){this.image=new Resvg(await (await fetch(this.src)).text()).render();}
 };
 globalThis.document={fonts:{ready:Promise.resolve()},createElement(tag){
  assert.equal(tag,'canvas');let png;
  return {getContext:()=>({drawImage(img,x,y){
   assert.deepEqual([x,y],[0,0]);png=img.image.asPng();
  }}),toBlob:cb=>cb(new Blob([png],{type:'image/png'}))};
 }};
 const image=await prepareExport(slides,2026,'png','caption');
 const png=Buffer.from(await image.arrayBuffer());
 assert.equal(png.toString('ascii',1,4),'PNG');assert.ok(png.length>1000);
 const zip=await JSZip.loadAsync(await (await prepareExport(slides,2026,'zip','caption')).arrayBuffer());
 assert.deepEqual(await zip.file('01-'+slides[0].id+'.png').async('nodebuffer'),png);
});
