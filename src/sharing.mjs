import {apiAmount,apiLabel} from './slides.mjs';
export function reportCaption(data){
 const priced=apiAmount(data);
 const intro=(priced.startsWith('$')||priced.startsWith('<$'))
  ? 'At standard API rates, my '+data.year+' '+(data.coverage?.review?'recorded ':'')+'usage would cost '+priced+(data.quality.complete?'.':' for the priced portion alone.')+' My subscription is separate.'
  : 'My '+data.year+' AI usage has no available API price.';
 const title=data.tier?'\n'+(data.provisionalTier?'Provisional title · ':'')+data.tier.name+'. '+data.tier.roast:'';
 return intro+title+'\nWhat would yours cost?\nFind yours: https://postmodel.ai/tokenbill';
}
export function platformUrl(platform,caption){
 if(platform==='x')return 'https://x.com/intent/post?'+new URLSearchParams({text:Array.from(caption.split('Find yours:')[0].replaceAll('https://postmodel.ai/tokenbill','').trim()).slice(0,240).join(''),url:'https://postmodel.ai/tokenbill'});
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
