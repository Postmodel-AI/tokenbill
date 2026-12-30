import {makeSlides} from '../src/slides.mjs';
import {getTier} from '../src/tiers.mjs';
import {choicesFor,assetFiles} from '../src/preferences.mjs';

// Fixed fictional fixture. No user input, filesystem scan or board query.
export function sampleDeck(prefix=''){
 const tier=getTier(7200);
 const choices=choicesFor(tier.tier).filter(a=>a.file);
 const daily=Array.from({length:30},(_,i)=>({
  day:'2026-11-'+String(i+1).padStart(2,'0'),costUsd:i===15?1110:210
 }));
 const data={demo:true,year:2026,tier,quality:{complete:true},daily,
  coverage:{start:daily[0].day,end:daily.at(-1).day},
  sources:[{label:'Claude Code',costUsd:4560},{label:'Codex',costUsd:2640}],
  totals:{apiCostUsd:7200,activeDays:30,totalTokens:1200000000,inputTokens:160000000,
   outputTokens:200000000,cacheReadTokens:840000000,cacheWriteTokens:0,cacheWriteLongTokens:0,unpricedTokens:0},
  annualActivity:{tool:'all',days:30,months:[0,0,0,0,0,0,0,0,0,0,30,0],through:'2026-12-31'},
  activity:[{tool:'claude',days:29,period:{start:daily[0].day,end:daily.at(-1).day,count:29,span:30}}]};
 const assets=Object.fromEntries(assetFiles(choices).map(file=>[file,prefix+'/assets/'+file]));
 const render=avatar=>makeSlides(data,{name:'Alex',avatarId:avatar.id,sharePaid:240},assets,choices)
  .filter(s=>s.id!=='get-yours').map(s=>({...s,svg:s.svg.replace(/(\$[0-9,]+)\.00(?=<)/g,'$1').replace(/<style>.*?<\/style>/s,'')}));
 const slides=render(choices[0]);
 return {slides,characters:choices.map((a,i)=>({image:assets[a.file],svg:(i?render(a):slides).find(s=>s.id==='certificate').svg}))};
}
