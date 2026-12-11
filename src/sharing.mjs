export function reportCaption(data){
 const total=data.totals.totalTokens.toLocaleString('en-US');
 return 'My '+data.year+' TokenBill: '+total+' recorded tokens.'+(data.tier?' '+data.tier.name+'. '+data.tier.roast:'')+'\nRecorded local usage'+(data.coverage.start?' from '+data.coverage.start+' to '+data.coverage.end:'')+'.\nFind yours: https://github.com/snoopydoppy/tokenbill';
}
export function platformUrl(platform,caption){
 if(platform==='x')return 'https://x.com/intent/post?'+new URLSearchParams({text:Array.from(caption.split('Find yours:')[0].trim()).slice(0,240).join(''),url:'https://github.com/snoopydoppy/tokenbill'});
 if(platform==='linkedin')return 'https://www.linkedin.com/feed/';
 if(platform==='instagram')return 'https://www.instagram.com/';
 throw new Error('Unsupported platform');
}

export function exportSelection(slides,target){
 if(target==='carousel')return slides.slice();
 const slide=slides.find(s=>s.id===target);
 if(!slide)throw new Error('Choose a bill, certificate or carousel.');
 return [slide];
}
export function shareFormat(target,platform){return target==='carousel'?(platform==='linkedin'?'pdf':'zip'):'png';}
