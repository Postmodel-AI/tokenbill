import {apiAmount,apiLabel} from './slides.mjs';
export function reportCaption(data){
 return (data.tier?(data.provisionalTier?'My provisional title is ':'TokenBill gave me ')+data.tier.name+'.\n“'+data.tier.roast+'”\n':'My '+data.year+' TokenBill.\n')+apiAmount(data)+' '+apiLabel(data)+' at standard rates. This is what the API would have cost, not my subscription payment'+'.'+'\nRetained local usage'+(data.coverage.start?' from '+data.coverage.start+' to '+data.coverage.end:'')+'.\nWhat did you get?\nFind yours: https://github.com/snoopydoppy/tokenbill';
}
export function platformUrl(platform,caption){
 if(platform==='x')return 'https://x.com/intent/post?'+new URLSearchParams({text:Array.from(caption.split('Find yours:')[0].trim()).slice(0,240).join(''),url:'https://github.com/snoopydoppy/tokenbill'});
 if(platform==='linkedin')return 'https://www.linkedin.com/feed/';
 if(platform==='instagram')return 'https://www.instagram.com/';
 throw new Error('Unsupported platform');
}

export function exportSelection(slides,target){
 if(target==='carousel')return slides.slice();
 if(target==='bestof'){const chosen=['bill','certificate'].map(id=>slides.find(s=>s.id===id));if(chosen.some(s=>!s))throw new Error('Bill and certificate are required.');return chosen;}
 const slide=slides.find(s=>s.id===target);
 if(!slide)throw new Error('Choose a bill, certificate or carousel.');
 return [slide];
}
export function shareFormat(target,platform){return ['carousel','bestof'].includes(target)?(platform==='linkedin'?'pdf':'zip'):'png';}
