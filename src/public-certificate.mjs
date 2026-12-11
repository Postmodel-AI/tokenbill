import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {AVATARS} from './preferences.mjs';
import {getTier} from './tiers.mjs';
import {makeSlides} from './slides.mjs';
export function publicCertificate(entry){
 const tier=entry.api_cost_usd==null?null:getTier(Number(entry.api_cost_usd));
 const avatar=AVATARS.find(a=>a.id===entry.avatar_id&&a.tier===tier?.tier)||{id:'neutral',file:null};
 const files=['tokenbill-mark.svg','host-grotesk.woff2','background-certificate.webp','postmodel-logo.png',avatar.file].filter(Boolean),assets={};
 for(const file of files){const original=file.endsWith('.webp')?file.replace(/\.webp$/,'.png'):file;const pngPath=fileURLToPath(new URL('../assets/'+original,import.meta.url));const actual=fs.existsSync(pngPath)?original:file;const raw=fs.readFileSync(fileURLToPath(new URL('../assets/'+actual,import.meta.url)));assets[file]='data:'+(actual.endsWith('.svg')?'image/svg+xml':actual.endsWith('.woff2')?'font/woff2':actual.endsWith('.webp')?'image/webp':'image/png')+';base64,'+raw.toString('base64');}
 const data={year:entry.year,rankSnapshot:entry.rank?{rank:Number(entry.rank),participants:Number(entry.participants),asOf:entry.as_of,metric:entry.metric}:null,quality:{complete:entry.api_cost_usd!=null},tier,coverage:{start:entry.coverage_start,end:entry.coverage_end},sources:[],highlights:{peak:null},totals:{apiCostUsd:entry.api_cost_usd==null?null:Number(entry.api_cost_usd),totalTokens:Number(entry.total_tokens),activeDays:0,inputTokens:0,cacheReadTokens:0,cacheWriteTokens:0,cacheWriteLongTokens:0}};
 return makeSlides(data,{name:entry.handle,avatarId:avatar.id},assets,[avatar]).find(s=>s.id==='certificate').svg.replace(/<style>[\s\S]*?<\/style>/,'');
}
