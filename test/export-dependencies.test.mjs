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
