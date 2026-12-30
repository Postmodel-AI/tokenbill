import fs from 'node:fs';
import path from 'node:path';
import {randomBytes,createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../assets');
export const AVATARS=JSON.parse(fs.readFileSync(path.join(root,'avatars.json'),'utf8'));
export function choicesFor(tier){return [...AVATARS.filter(a=>a.tier===tier || (tier > 0 && a.tier===null)),{id:'neutral',family:'neutral',file:null,tier}];}
export function cleanPreferences(p,choices){if(!p||typeof p!=='object'||Array.isArray(p))throw new Error('Invalid preferences');const name=typeof p.name==='string'?p.name.trim():'';if(name.length>40||/[\u0000-\u001f\u007f]/.test(name))throw new Error('Display name must be at most 40 characters');const chosen=choices.find(a=>a.id===p.avatarId);if(!chosen)throw new Error('Choose an available character');return {name,avatarId:chosen.id,family:chosen.family,...(p.hideMoney===true?{hideMoney:true}:{})};}
export function loadPreferences(home,tier){const folder=path.join(home,'.config','tokenbill'),file=path.join(folder,'preferences.json');let saved={};try{saved=JSON.parse(fs.readFileSync(file,'utf8'));}catch{}const choices=choicesFor(tier);const seed=typeof saved.seed==='string'&&/^[a-f0-9]{32}$/.test(saved.seed)?saved.seed:randomBytes(16).toString('hex');
// Keep an explicit neutral selection, but never assign it as a new portrait.
const portraits=choices.filter(a=>a.file);
const index=createHash('sha256').update(seed).digest().readUInt32BE(0)%Math.max(1,portraits.length);
const candidate=choices.find(a=>a.id===saved.avatarId)||choices.find(a=>a.family===saved.family)||choices.find(a=>a.family===String(saved.family||'').split('-').at(-1))||portraits[index]||choices.at(-1);const selected=cleanPreferences({name:typeof saved.name==='string'?saved.name:'',avatarId:candidate.id,hideMoney:saved.hideMoney},choices);return {...selected,seed,file};}
export function savePreferences(file,seed,preferences){fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700});const temp=file+'.'+randomBytes(6).toString('hex');fs.writeFileSync(temp,JSON.stringify({...preferences,seed}),{mode:0o600});fs.renameSync(temp,file);}
export function assetFiles(choices){return ['tokenbill-mark.svg','brands/claude-code.png','brands/codex.png','brands/linkedin.png','brands/x.png','brands/instagram.svg','host-grotesk.woff2','background-bill.webp','background-menu.webp','background-peak-day.webp','background-cache.webp','background-certificate.webp','grass-still.jpg','postmodel-logo.png','postmodel-logo-light.png',...choices.map(a=>a.file).filter(Boolean),'avatars/tier-01-token-tourist-female.webp','avatars/tier-08-final-boss-female.webp'];}
export function embeddedAssets(choices){const assets={};for(const file of new Set(assetFiles(choices))){const p=path.join(root,file);if(!fs.existsSync(p))continue;const mime=file.endsWith('.svg')?'image/svg+xml':file.endsWith('.woff2')?'font/woff2':file.endsWith('.jpg')?'image/jpeg':file.endsWith('.webp')?'image/webp':'image/png';assets[file]='data:'+mime+';base64,'+fs.readFileSync(p).toString('base64');}return assets;}
