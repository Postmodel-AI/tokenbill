const $=id=>document.getElementById(id);
let shareTarget='bill',publishingConfigured=false;
function updatePublishAvailability(){
 const privateAmount=prefs.hideMoney||roastMode();
 $('publish-privacy').hidden=!privateAmount;
 $('publish-action').disabled=privateAmount||!$('handle').checkValidity()||publishing||!publishingConfigured||!($('entry-metric').value==='tokens'?(DATA.tokenLeaderboardEligible??DATA.leaderboardEligible):DATA.leaderboardEligible);}
let prefs=JSON.parse($('preferences').textContent),slides=[],selected=0,saving=Promise.resolve(),publishing=false,exporting=false,platform=null,prepared=null,panelGeneration=0,revision=0,rankSnapshot=null,captchaToken=null,challengeWindow=null,challengeState=null,challengeOrigin=null;
function status(text){$('status').textContent=text;}
async function local(path,body){if(!RUNTIME.local)throw new Error('Rerun TokenBill in your terminal to manage public entries. Private exports work here.');const response=await fetch(path,{method:body===undefined?'GET':'POST',headers:{'X-TokenBill-Token':RUNTIME.token,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)})});const value=await response.json();if(!response.ok)throw new Error(value.error||'Action failed');return value;}
const roastMode=()=>$('roast-only').checked;
$('roast-only').checked=false;
function showSlide(index){
 if(roastMode())index=slides.findIndex(s=>s.id==='certificate');
selected=(index+slides.length)%slides.length;
 const certificate=slides[selected].id==='certificate';
 $('stage').classList.toggle('plaque-reveal',certificate);
 $('report-star').hidden=!certificate||roastMode();
 document.querySelector('.identity').classList.toggle('waiting',!!DATA.tier&&!certificate);
 $('reveal').hidden=!DATA.tier||certificate;
 $('stage').innerHTML=slides[selected].svg;{shareTarget=['bill','certificate'].includes(slides[selected].id)?slides[selected].id:'carousel';}updateShare();$('stage-label').textContent=String(selected+1).padStart(2,'0')+' / '+String(slides.length).padStart(2,'0')+' · '+slides[selected].title;$('slide-position').textContent=(selected+1)+' / '+slides.length+' · '+slides[selected].title;for(const [i,b] of [...$('filmstrip').children].entries())b.setAttribute('aria-pressed',String(i===selected));}
const historyData=DATA.historical;
const historyChoice=$('estimate');
const exactUsd=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:n>0&&n<.01?4:2});
historyChoice.checked=false;
const useEstimate=()=>historyChoice.checked&&!roastMode()&&historyData?.available&&historyData.additionalUsd>0;
if(historyData?.available&&historyData.additionalUsd>0&&DATA.totals.totalTokens>DATA.totals.unpricedTokens){
 $('history-panel').hidden=false;
 $('estimate-label').textContent='Include older Claude activity · '+usd(historyData.estimatedUsd)+' estimated';
 const share=historyData.additionalUsd/historyData.estimatedUsd;
 $('estimate-detail').textContent=exactUsd(DATA.totals.apiCostUsd)+' recorded + '+exactUsd(historyData.additionalUsd)+' from Claude summaries. Rankings and break-even use recorded requests only.';
 const addAmount=(label,amount,target='estimate-lines')=>{
  const row=document.createElement('div'),name=document.createElement('span'),value=document.createElement('strong');
  name.textContent=label;value.textContent=amount;row.append(name,value);$(target).append(row);
 };
 addAmount('Estimated share of total',share.toLocaleString('en-US',{style:'percent',maximumFractionDigits:1}));
 for(const m of [...(historyData.models||[])].sort((a,b)=>b.additionalUsd-a.additionalUsd)){
  if(m.additionalUsd>0)addAmount(m.model,exactUsd(m.additionalUsd),'estimated-models');
 }
 $('model-estimates').hidden=!$('estimated-models').childElementCount;
 const hour=historyData.ifHourWritesUsd;
 $('cache-scenario').textContent=Number.isFinite(hour)&&Math.abs(hour-historyData.estimatedUsd)>=.01?
  'We assumed five-minute cache writes for missing requests. At one-hour rates the total would be '+exactUsd(hour)+'. The summaries don’t specify the duration.':
  'The estimate uses the same rate table as your recorded requests.';
 $('show-math').onclick=()=>$('estimate-math').showModal();
 $('inspect-rates').onclick=()=>{$('estimate-math').close();const panel=$('method-details');panel.open=true;panel.querySelector('summary').focus();panel.scrollIntoView()};
 historyChoice.onchange=()=>{
  revision++;panelGeneration++;prepared=null;
  $('save-post').hidden=$('continue-post').hidden=true;
  $('include-paid').checked=false;refreshComparison();render();showSlide(0);
  if(platform)$('post-caption').value=captionForSelection();
 };
}
function render(){
 if(DATA.totals.totalTokens){
  const recorded=DATA.totals.apiCostUsd>=1000?exactUsd(DATA.totals.apiCostUsd):apiAmount(DATA);
  $('cost-total').textContent=useEstimate()?usd(historyData.estimatedUsd):recorded;
  $('cost-summary-label').textContent=useEstimate()?'Estimated API cost':DATA.quality.complete?'At API rates':apiLabel(DATA);
 }
 const previousId=slides[selected]?.id;slides=makeSlides({...DATA,rankSnapshot:roastMode()?null:rankSnapshot},
 roastMode()?{...prefs,name:'Anonymous',hideMoney:true}:{...prefs,estimate:useEstimate(),sharePaid:$('include-paid').checked?$('paid').valueAsNumber:null},ASSETS,CHOICES);$('filmstrip').replaceChildren();$('slides').replaceChildren();for(const [i,s] of slides.entries()){const button=document.createElement('button');button.setAttribute('aria-label',s.title);const thumb=document.createElement('div');thumb.innerHTML=s.svg;const text=document.createElement('span');text.textContent=(i+1)+' · '+s.title;button.append(thumb,text);button.onclick=()=>showSlide(i);$('filmstrip').append(button);const figure=document.createElement('figure');figure.innerHTML=s.svg;figure.dataset.slide=s.id;$('slides').append(figure);}$('filmstrip').style.gridTemplateColumns='repeat('+slides.length+',minmax(0,1fr))';selected=Math.max(0,slides.findIndex(s=>s.id===previousId));showSlide(selected);$('personal-preview').innerHTML=slides.find(s=>s.id==='certificate').svg;for(const [i,b] of [...$('avatars').children].entries()){b.setAttribute('aria-pressed',String(b.dataset.id===prefs.avatarId));b.hidden=!expandedCharacters&&i>=2&&b.dataset.id!=='neutral'&&b.dataset.id!==prefs.avatarId;}$('preferences').textContent=JSON.stringify(prefs).replace(/</g,'\\u003c');$('greeting').textContent=prefs.name?prefs.name+', the bill is in.':'The bill is in.';}
function persist(){revision++;prepared=null;$('continue-post').hidden=true;$('save-post').hidden=true;rankSnapshot=null;render();if(!RUNTIME.local){$('save-status').textContent='Save an offline copy to keep edits.';return Promise.resolve();}const next={...prefs};$('save-status').textContent='Saving…';saving=saving.catch(()=>{}).then(()=>local('/api/preferences',{name:next.name,avatarId:next.avatarId,hideMoney:!!next.hideMoney})).then(()=>$('save-status').textContent='Saved on this device.').catch(e=>{$('save-status').textContent='Not saved. '+e.message;throw e;});return saving;}
for(const [i,choice] of CHOICES.entries()){const b=document.createElement('button');b.dataset.id=choice.id;if(i>=2&&choice.id!=='neutral')b.hidden=true;b.setAttribute('aria-label',choice.id==='neutral'?'Neutral prompt key':'Character '+(i+1));if(choice.file){const img=document.createElement('img');img.src=ASSETS[choice.file];img.alt='';b.append(img);}else b.textContent='>_';b.onclick=()=>{prefs.avatarId=choice.id;selected=slides.findIndex(s=>s.id==='certificate');persist().catch(()=>{});};$('avatars').append(b);}
$('cost-total').title=DATA.valuation;$('active-days').textContent=DATA.totals.activeDays.toLocaleString('en-US');$('more-characters').hidden=CHOICES.length<=3;let expandedCharacters=false;$('more-characters').onclick=()=>{expandedCharacters=!expandedCharacters;for(const [i,b] of [...$('avatars').children].entries())if(i>=2&&b.dataset.id!=='neutral')b.hidden=!expandedCharacters&&b.dataset.id!==prefs.avatarId;$('more-characters').textContent=expandedCharacters?'Fewer characters':'More characters';};
$('name').value=prefs.name;$('name').oninput=()=>{prefs.name=$('name').value;persist().catch(()=>{});};
$('customise').onclick=()=>{shareTarget='certificate';showSlide(slides.findIndex(s=>s.id==='certificate'));$('personalize').showModal();};$('personal-done').onclick=async()=>{try{await saving;$('personalize').close();}catch(e){$('save-status').textContent=e.message;}};$('shuffle').onclick=()=>{const choices=CHOICES.filter(a=>a.id!==prefs.avatarId);if(choices.length){prefs.avatarId=choices[Math.floor(Math.random()*choices.length)].id;selected=slides.findIndex(s=>s.id==='certificate');persist().catch(()=>{});}};
$('reset').onclick=()=>{prefs={name:'',avatarId:CHOICES.at(-1).id};$('name').value='';persist().catch(()=>{});};
$('previous').onclick=()=>showSlide(selected-1);$('next').onclick=()=>showSlide(selected+1);$('stage').onkeydown=e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();showSlide(selected+(e.key==='ArrowRight'?1:-1));}};
function updateShare(){
 const carousel=shareTarget==='carousel'&&!roastMode();
 $('formats').classList.toggle('all-slides',carousel);
 $('roast-option').hidden=!DATA.tier||(!roastMode()&&shareTarget!=='certificate');
 $('share-help').hidden=!roastMode()&&shareTarget!=='bestof'&&!carousel;

 if(roastMode()){
  shareTarget='certificate';
  $('download').textContent='Save roast · PNG';
  $('share-help').textContent='Only your character, year, title and joke. Your title still hints at your usage tier.';
  return;
 }
for(const b of document.querySelectorAll('[data-share]'))b.setAttribute('aria-pressed',String(b.dataset.share===shareTarget));$('download').textContent=shareTarget==='bestof'?'Save both · PDF':shareTarget==='carousel'?'Save carousel · PDF':'Save '+shareTarget+' · PNG';$('share-help').textContent=shareTarget==='bestof'?'Two pages. Your bill and your title.':shareTarget==='carousel'?slides.length+' slides, including your bill and certificate.':'One image. '+(shareTarget==='bill'?(useEstimate()?'Estimated API cost by tool.':'Your recorded usage, itemised.'):'Your name, character and earned title.');}
for(const b of document.querySelectorAll('[data-share]'))b.onclick=()=>{shareTarget=b.dataset.share;if(shareTarget==='bestof')updateShare();else if(shareTarget!=='carousel')showSlide(slides.findIndex(s=>s.id===shareTarget));else updateShare();};
async function exportFile(format,target){
 if(roastMode()&&(format!=='png'||target!=='certificate'))return;
if(exporting)return;exporting=true;const version=revision,snapshot=exportSelection(slides,target),caption=captionForSelection();try{await saving;const blob=await prepareExport(snapshot,DATA.year,format,caption,status);if(version!==revision)throw new Error('Your character changed. Export again to use the latest version.');downloadBlob(blob,'tokenbill-'+DATA.year+'-'+(roastMode()?'anonymous-roast':target)+'.'+format);status(format.toUpperCase()+' download prepared.');}catch(e){status(e.message);}finally{exporting=false;}}
$('download').onclick=()=>exportFile(['bestof','carousel'].includes(shareTarget)?'pdf':'png',shareTarget);$('bestof').onclick=()=>exportFile('pdf','bestof');$('pdf').onclick=()=>exportFile('pdf','carousel');$('zip').onclick=()=>exportFile('zip','carousel');
async function copyText(text,target=status){try{if(!navigator.clipboard)throw new Error();await navigator.clipboard.writeText(text);target('Caption copied.');}catch{if(!$('social').open){panelGeneration++;platform=null;prepared=null;$('social-title').textContent='Copy your caption.';$('social-help').textContent='Select the text below and copy it for your post.';$('prepare-post').hidden=true;$('save-post').hidden=true;$('continue-post').hidden=true;$('social-status').textContent='';$('social').showModal();}$('post-caption').value=text;$('post-caption').focus();$('post-caption').select();target('Select and copy the caption below.');}}
$('caption').onclick=()=>copyText(captionForSelection());
for(const b of document.querySelectorAll('[data-platform]'))b.onclick=()=>{panelGeneration++;platform=b.dataset.platform;prepared=null;$('prepare-post').hidden=false;const format=shareFormat(shareTarget,platform);$('social-title').textContent='Share your '+(shareTarget==='bestof'?'bill and certificate':shareTarget)+' on '+(platform==='x'?'X':platform==='linkedin'?'LinkedIn':'Instagram');$('post-caption').value=captionForSelection();$('social-help').textContent=format==='zip'?'Download and extract the ZIP, then upload the numbered images in order. Copy the caption below. You review the post before publishing.':format==='pdf'?'Download the carousel PDF and attach it as a document to your LinkedIn post. Copy the caption below.':'Download your '+shareTarget+' image, then attach it to your post with the caption below. You review the post before publishing.';$('prepare-post').textContent='Prepare '+(format==='zip'?'carousel images · ZIP':format==='pdf'?'carousel · PDF':shareTarget+' · PNG');$('continue-post').hidden=true;$('save-post').hidden=true;$('social-status').textContent='';$('prepare-post').disabled=false;$('social').showModal();$('prepare-post').click();};
$('copy-post').onclick=()=>copyText($('post-caption').value,t=>$('social-status').textContent=t);
// Social preparation belongs to this dialog only. Closing it must not block a direct download.
$('prepare-post').onclick=async()=>{
 if($('prepare-post').disabled)return;
 $('prepare-post').disabled=true;
 const version=revision,generation=panelGeneration,intendedPlatform=platform,intendedTarget=shareTarget,snapshot=exportSelection(slides,shareTarget);try{await saving;const format=shareFormat(intendedTarget,intendedPlatform),blob=await prepareExport(snapshot,DATA.year,format,$('post-caption').value,t=>$('social-status').textContent=t);if(generation!==panelGeneration)return;if(version!==revision)throw new Error('Your report changed. Prepare it again.');$('prepare-post').hidden=true;prepared={blob,name:'tokenbill-'+DATA.year+'-'+(roastMode()?'anonymous-roast':intendedTarget)+'.'+format};$('save-post').hidden=false;$('continue-post').hidden=false;$('continue-post').textContent='Continue to '+(platform==='x'?'X':platform==='linkedin'?'LinkedIn':'Instagram');$('social-status').textContent='Ready. Download the file and copy your caption before continuing.';}catch(e){if(generation===panelGeneration)$('social-status').textContent=e.message;}finally{if(generation===panelGeneration)$('prepare-post').disabled=false;}};
$('save-post').onclick=()=>{if(prepared)downloadBlob(prepared.blob,prepared.name);};
$('continue-post').onclick=async()=>{if(!prepared)return;const file=new File([prepared.blob],prepared.name,{type:prepared.blob.type});if(platform==='instagram'&&prepared.blob.type.startsWith('image/')&&navigator.canShare?.({files:[file]})){try{await navigator.share({files:[file],text:$('post-caption').value});$('social-status').textContent='Returned from device sharing. Check your chosen app to confirm posting.';}catch(e){$('social-status').textContent=e.name==='AbortError'?'Sharing cancelled. Your prepared file is still available.':'Device sharing unavailable. Download your file and upload it in Instagram.';}return;}const target=window.open(platformUrl(platform,$('post-caption').value),'_blank','noopener,noreferrer');$('social-status').textContent='Continue in your platform and attach the downloaded file. If no tab opened, allow popups or open the platform yourself.';};
$('html').onclick=async()=>{try{await saving;if(RUNTIME.local){const result=await local('/api/export',{});downloadBlob(new Blob([result.html],{type:'text/html'}),'tokenbill-'+DATA.year+'.html');}else{const clone=document.documentElement.cloneNode(true),nonce=document.querySelector('script[nonce]').nonce;for(const id of ['stage','filmstrip','slides','avatars','warnings','owned-entries','personal-preview'])clone.querySelector('#'+id).replaceChildren();for(const d of clone.querySelectorAll('dialog'))d.removeAttribute('open');for(const id of ['status','save-status','publish-status','email-status','social-status'])clone.querySelector('#'+id).textContent='';clone.querySelector('#email').value='';clone.querySelector('#email-code').value='';let text='<!doctype html>'+clone.outerHTML;text=text.replace(/<script([^>]*?) nonce=""/g,'<script$1 nonce="'+nonce+'"');downloadBlob(new Blob([text],{type:'text/html'}),'tokenbill-'+DATA.year+'.html');}status('Offline report download prepared.');}catch(e){status(e.message);}};
$('print').onclick=()=>window.print();
$('tier-name').textContent=DATA.tier?.name||(DATA.totals.totalTokens?'Recorded usage':'No usage found');$('roast').textContent=DATA.tier?.roast||(DATA.totals.totalTokens?'Your tokens are counted. A complete priced record is needed for a title.':'No supported usage found on this computer. Check your retained Claude Code or Codex logs, then run TokenBill again.');
$('scope').textContent=DATA.coverage.start?DATA.totals.totalTokens.toLocaleString('en-US')+' recorded tokens · '+DATA.coverage.start+' to '+DATA.coverage.end:'No dated usage found. Check the supported logs on this computer.';
$('method').textContent=DATA.valuation+'. Pricing version: '+DATA.pricingVersion+'. Sources: '+(DATA.sources.map(s=>s.label).join(', ')||'none found')+'.';
if(historyData){
 const note=document.createElement('p');
 note.textContent='Other computers or accounts? Use --include-home for another computer’s backup, --claude-dir or --codex-dir for other profiles, and --cursor-csv for Cursor. Only available records can be counted.';
 if(historyData.available)note.textContent+=' Claude summary periods: '+historyData.windows.map(w=>w.start+' to '+w.end).join(', ')+'. The estimate assumes maximum overlap and five-minute cache writes.';
 if(historyData.skipped)note.textContent+=' Skipped '+historyData.skipped+' summaries with missing, invalid or out-of-period data.';
 if(historyData.unpricedTokens)note.textContent+=' Extra tokens without prices: '+historyData.unpricedTokens.toLocaleString('en-US')+'.';
 $('issues').append(note);
}
for(const warning of DATA.warnings){const p=document.createElement('p');p.textContent=warning;$('warnings').append(p);}
async function openPublish(){if(!RUNTIME.local){status('Rerun TokenBill in the terminal for optional public participation. Private downloads work here.');return;}$('handle').value='';$('publish').showModal();publishingConfigured=false;updatePublishAvailability();$('publish-fields').textContent=DATA.totals.totalTokens.toLocaleString('en-US')+' recorded tokens · '+apiAmount(DATA)+' '+apiLabel(DATA).toLowerCase()+' · '+(DATA.coverage.start||'no coverage')+' to '+(DATA.coverage.end||'no coverage');try{const state=await local('/api/auth/status');publishingConfigured=state.configured;updatePublishAvailability();$('owned-entries').replaceChildren();for(const e of state.entries||[]){const o=document.createElement('option');o.value=e.id;o.textContent=e.year+' · '+e.scope;$('owned-entries').append(o);}$('owned-label').hidden=!state.entries?.length;$('delete-public').hidden=!state.entries?.length;$('recovery').hidden=!state.authenticated;if(state.destination){$('recover-link').href=state.destination+'/manage';$('recover-link').target='_blank';$('recover-link').rel='noopener noreferrer';$('recover-link').hidden=false;}$('publish-status').textContent=!state.configured?'Public service is not configured. Private exports work normally.':'Destination: '+state.destination+'. Nothing is published until you choose and confirm.';}catch(e){$('publish-status').textContent=e.message;}}
$('handle').oninput=updatePublishAvailability;
$('entry-metric').onchange=updatePublishAvailability;$('share').onclick=openPublish;$('manage').onclick=openPublish;
$('github-login').onclick=async()=>{try{const auth=await local('/api/login',{});location.assign(auth.url);}catch(e){$('publish-status').textContent=e.message;}};
$('publish-action').onclick=async()=>{if(publishing||prefs.hideMoney||roastMode()||!$('handle').reportValidity())return;publishing=true;$('publish-action').disabled=true;try{await saving;const visibility={publicReceipt:$('public-receipt').checked,leaderboard:$('leaderboard').checked};if(!visibility.publicReceipt&&!visibility.leaderboard)throw new Error('Choose a public link or ranking entry first.');const response=await local('/api/publish',{visibility,hideMoney:!!prefs.hideMoney,handle:$('handle').value,scope:$('entry-scope').value,metric:$('entry-metric').value,guest:true,captchaToken});rankSnapshot=response.rank?{rank:response.rank,participants:response.participants,asOf:response.asOf,metric:response.metric||$('entry-metric').value}:null;render();shareTarget='certificate';showSlide(slides.findIndex(s=>s.id==='certificate'));$('publish-status').textContent=response.rank?'Published. #'+response.rank+' of '+response.participants+' participants.':'Public certificate created.';if(response.linkUnavailable)$('publish-status').textContent+=' Link unavailable. Manage or remove the entry below.';if(response.url){const a=document.createElement('a');a.href=response.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=' Open public certificate ↗';$('publish-status').append(a);}$('recovery').hidden=false;const own=document.createElement('option');own.value=response.id;own.textContent=DATA.year+' · '+$('entry-scope').value;$('owned-entries').append(own);$('owned-entries').value=response.id;$('owned-label').hidden=false;$('delete-public').hidden=false;}catch(e){$('publish-status').textContent=e.message+' Your private report is unchanged.';if(e.message.includes('verification challenge'))$('verify-human').hidden=false;}finally{captchaToken=null;publishing=false;updatePublishAvailability();}};
$('delete-public').onclick=async()=>{try{const chosen=$('owned-entries').value;await local('/api/delete',{id:chosen});for(const o of [...$('owned-entries').options])if(o.value===chosen)o.remove();rankSnapshot=null;render();$('publish-status').textContent='Public entry removed.';$('delete-public').hidden=!$('owned-entries').options.length;$('owned-label').hidden=!$('owned-entries').options.length;}catch(e){$('publish-status').textContent=e.message;}};
$('email-send').onclick=async()=>{try{await local('/api/email/request',{email:$('email').value});$('email-status').textContent='Check your inbox for the verification code. Your entry remains available.';}catch(e){$('email-status').textContent=e.message;}};
$('email-verify').onclick=async()=>{try{await local('/api/email/verify',{email:$('email').value,code:$('email-code').value});$('email-code').value='';$('email-status').textContent='Email verified. You can recover access on another device.';}catch(e){$('email-status').textContent=e.message;}};
render();if(RUNTIME.local&&new URLSearchParams(location.search).get('publish')==='1')openPublish();

$('verify-human').onclick=async()=>{try{const config=await local('/api/challenge',{});challengeState=crypto.randomUUID();const u=new URL(config.url);challengeOrigin=u.origin;u.searchParams.set('origin',location.origin);u.searchParams.set('state',challengeState);challengeWindow=window.open(u.href,'tokenbill-verification','width=500,height=650');if(!challengeWindow)$('publish-status').textContent='Allow this verification popup and click again.';}catch(e){$('publish-status').textContent=e.message;}};
window.addEventListener('message',e=>{if(e.source!==challengeWindow||e.origin!==challengeOrigin||e.data?.state!==challengeState||typeof e.data?.captchaToken!=='string'||e.data.captchaToken.length>5000)return;captchaToken=e.data.captchaToken;challengeWindow=null;challengeState=null;$('verify-human').hidden=true;$('publish-status').textContent='Browser verification complete. Review your choices and publish.';});

// A queued close event can belong to a previous opening of this dialog.
$('social').addEventListener('close',()=>{if($('social').open)return;panelGeneration++;prepared=null;});

const provisional=!!DATA.provisionalTier,hasTitle=!!DATA.tier;
const community=document.querySelector('.community');
community.hidden=!RUNTIME.configured;
$('share').hidden=!DATA.tokenLeaderboardEligible;
if(!DATA.leaderboardEligible&&DATA.tokenLeaderboardEligible)$('entry-metric').value='tokens';
$('shuffle').hidden=CHOICES.length<2;
$('customise').hidden=!hasTitle;
$('reveal').hidden=!hasTitle;
const views=[...document.querySelectorAll('[data-view]')];
function selectView(id){
 for(const b of views){
  const active=b.dataset.view===id;
  b.setAttribute('aria-pressed',String(active));
  $(b.dataset.view).hidden=!active;
 }
}
for(const b of views){
 b.setAttribute('aria-controls',b.dataset.view);
 b.onclick=()=>selectView(b.dataset.view);
 if(b.dataset.view==='activity-info')b.hidden=!DATA.activity?.length&&!DATA.git;
 if(['formats','break-panel'].includes(b.dataset.view))b.hidden=!DATA.totals.totalTokens;
}
selectView(DATA.totals.totalTokens>DATA.totals.unpricedTokens?'formats':'source-coverage');
$('add-history').onclick=()=>$('import-guide').showModal();
$('reveal').onclick=()=>{
 if(!hasTitle)return;
 showSlide(slides.findIndex(s=>s.id==='certificate'));
 $('customise').focus({preventScroll:true});
 if(matchMedia('(max-width:900px)').matches)$('stage').scrollIntoView({block:'start'});
};
$('hide-money').onchange=()=>{prefs.hideMoney=$('hide-money').checked;persist().catch(()=>{})};
$('hide-money').checked=!!prefs.hideMoney;
$('roast-option').hidden=!hasTitle||shareTarget!=='certificate';
$('roast-only').onchange=()=>{
 revision++;
 panelGeneration++;
 prepared=null;
 const active=roastMode();
 if(active){$('include-paid').checked=false;historyChoice.checked=false;refreshComparison();}
 document.body.classList.toggle('anonymous',active);
 for(const selector of ['.intro','#break-panel','#activity-info','#source-coverage','footer','#warnings','.share-choices','#more-formats','#filmstrip','#slide-nav','#customise','#reveal','#report-nav','#print','#html']){
  const control=document.querySelector(selector);
  if(active){control.dataset.restoreHidden=String(control.hidden);control.hidden=true;}
  else control.hidden=control.dataset.restoreHidden==='true';
 }
 $('movie').hidden=active||!globalThis.MediaRecorder?.isTypeSupported(movieType)||!HTMLCanvasElement.prototype.captureStream||!hasTitle;
 community.hidden=active||!RUNTIME.configured;
 $('name').value=prefs.name;
 render();
 status(active?'The exported roast hides your name and amount. Keep the HTML private.':'');
};
renderCoverage(DATA);
for(const source of DATA.sources){
 const row=document.createElement('p');
 const amount=source.pricedCostUsd??source.costUsd;
 row.textContent=source.label+' · '+(amount==null||source.unpricedTokens>=source.totalTokens?'Unpriced':usd(amount)+' at API rates')+
  (source.unpricedTokens?' · '+source.unpricedTokens.toLocaleString('en-US')+' unpriced tokens':'');
 if(source.firstDay)row.append(' · '+source.firstDay+' to '+source.lastDay+' · '+source.activeDays+' active days');
 const file=source.provider==='claude'?'brands/claude-code.png':source.provider==='codex'?'brands/codex.png':null;
 if(file&&ASSETS[file]){
  const icon=new Image(24,24);icon.alt='';icon.src=ASSETS[file];row.prepend(icon);
 }
 $('cost-lines').append(row);
}
if(provisional)document.querySelector('.eyebrow').textContent='Provisional title · priced usage';
if(DATA.git?.summary){
 const title=document.createElement('strong');
 title.textContent=DATA.git.totalDays+(DATA.git.totalDays===1?' day':' days')+' of activity';
 const detail=document.createElement('p');
 detail.textContent=DATA.git.summary;
 $('activity-lines').append(title,detail);
}
for(const a of DATA.activity||[]){
 const row=document.createElement('p');
 row.textContent=(a.tool==='claude'?'Claude Code':'Codex')+' · '+a.days+(a.days===1?' activity day · ':' activity days · ')+a.weekends+(a.weekends===1?' weekend day · ':' weekend days · ')+a.longest+'-day streak';
 if(a.inputDays)row.textContent+=' · '+a.inputDays+(a.inputDays===1?' day with inputs · ':' days with inputs · ')+a.lateDays+' with inputs before 5 am';
 if(a.estimatedMinutes>=60)row.textContent+=' · about '+Math.round(a.estimatedMinutes/60)+(a.estimatedMinutes<90?' hour':' hours')+' between nearby inputs';
 $('activity-lines').append(row);

}
if(!DATA.totals.totalTokens){
 $('greeting').textContent=DATA.git?.addedDates?.length?'Activity found without token counts':'No dated usage found';
 $('rate-note').hidden=true;
 $('cost-total').textContent='—';
 $('cost-summary-label').textContent='No priced requests';
 $('stage-label').textContent='Check your sources';
 $('warnings').append('Browser-only chats are not included. Run --verify to check folders. Try --include-home for another computer, --claude-dir or --codex-dir for a profile, or --cursor-csv for Cursor. ');
 if(historyData?.additionalUsd>0)$('warnings').append('Summary-only estimate: '+exactUsd(historyData.estimatedUsd)+'. No dated requests to verify it. ');
}
const t=DATA.totals;
if(DATA.warnings.length||DATA.coverage.review){
 $('issues').append(...$('warnings').querySelectorAll('p'));
 const quality=DATA.usageQuality||{};
 const {observed,elapsed}=DATA.coverage;
 const link=document.createElement('button');link.className='text-action';
 link.textContent='View sources';
 link.onclick=()=>{selectView('source-coverage');document.querySelector('[data-view=source-coverage]').focus();$('report-nav').scrollIntoView({block:'start'});};
 if(t.totalTokens){
  const thin=observed<elapsed;

  const notes=[];
  if(thin)notes.push('Requests in '+observed+' of '+elapsed+' months.');
  else if(t.unpricedTokens)notes.push('Some tokens have no price.');
  else if(quality.claudeSummaryGapDays)notes.push('Older Claude activity found.');
  else notes.push('Check coverage before sharing.');
  const detail=document.createElement('p');
  if(t.unpricedTokens)detail.textContent=t.unpricedTokens.toLocaleString('en-US')+' tokens excluded from the price. ';
  if(quality.claudeSummaryGapDays)detail.textContent+='Claude reports '+quality.claudeSummaryGapDays+' more activity '+(quality.claudeSummaryGapDays===1?'day.':'days.');
  if(detail.textContent)$('coverage-list').after(detail);
  $('warnings').append(notes.join(' ')+' ',link);
 }
 const details=document.createElement('button');details.className='text-action';
 details.textContent='Calculation details';details.onclick=()=>{$('method-details').open=true;$('method-details').scrollIntoView()};
 $('coverage-note').after(details);
}
const missing=(DATA.topModels||[]).filter(m=>m.unpricedTokens>0).sort((a,b)=>b.unpricedTokens-a.unpricedTokens);
if(missing.length){
 const details=document.createElement('details'),summary=document.createElement('summary');
 summary.textContent='Excluded from the price · '+missing.length+' model labels';
 details.append(summary);
 for(const m of missing){
  const line=document.createElement('p');
  line.textContent=m.model+' · '+m.unpricedTokens.toLocaleString('en-US')+' unpriced tokens';
  details.append(line);
 }
 $('cost-lines').append(details);
}
if(AUDIT.length){
 $('price-audit').hidden=false;
 for(const values of AUDIT.sort((a,b)=>b[5]-a[5])){
  const row=$('audit-lines').insertRow();
  values.forEach((v,i)=>{row.insertCell().textContent=i===5?v.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:6}):i===3?v.toLocaleString('en-US'):String(v)});
 }
}
$('audit-source').textContent='Source scope · '+(DATA.usageQuality?.scope||'retained records')+'. Dates use UTC. Rates · '+DATA.pricingVersion+'.';
const billMonth=$('bill-month'),paidInput=$('paid'),consent=$('include-paid');
let monthlyMode=false,paymentShared=false;
let reportPayment=t.subPaidUsd??'';
const monthEdits=new Map();
const monthPayment=()=>monthEdits.get(billMonth.value)??DATA.planSummary?.months?.[billMonth.value]??t.subMonthly??'';
if(DATA.planSummary)$('plan-note').textContent=DATA.planSummary.count+' payment periods entered. Monthly amounts include all overlapping plans. Review any direct API use before comparing.';
billMonth.min=DATA.year+'-01';
billMonth.max=DATA.coverage.asOf?.startsWith(DATA.year+'-')?DATA.coverage.asOf.slice(0,7):DATA.year+'-12';
billMonth.value=DATA.coverage.end?.slice(0,7)||billMonth.max;
function refreshComparison(){
 const amount=paidInput.valueAsNumber,month=monthlyMode?billMonth.value:'';
 const invalidMonth=monthlyMode&&(!month||!billMonth.validity.valid);
 const r=breakEven(DATA,invalidMonth||!paidInput.validity.valid?NaN:amount,month);
 const valid=['free','below','reached'].includes(r.state);
 $('permission-copy').textContent=useEstimate()?'Show my payment on the estimated receipt and video':'Include payment, difference and break-even in carousel and video';
 consent.disabled=roastMode()||monthlyMode||!valid||!Number.isFinite(t.apiCostUsd)||t.totalTokens<=t.unpricedTokens;
 if(consent.disabled)consent.checked=false;
 $('paid-permission').hidden=monthlyMode;
 const fmt=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD'});
 const date=r.day?new Date(r.day+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}):'';
 const text={free:'Free plan. There is no paid threshold.',empty:'No recorded usage for these dates.',unpriced:'No priced records for these dates.',invalid:invalidMonth?'Choose a month in this report year.':'Enter a nonnegative amount in dollars and cents.',
 reached:r.partial?'Priced usage reached your payment by '+date+'.':'Break-even on '+date+'.',
 below:r.partial?'Priced records alone did not reach your payment.':'API cost stayed below your payment.'};
 const delta=r.total-amount;
 const gap=delta===0?' Exactly equal.':' '+(Math.abs(delta)<.01?'Less than 1¢':fmt(Math.abs(delta)))+(delta>0?' above':' below')+' the entered payment.';
 $('subscriptions').textContent=(paidInput.value===''&&!invalidMonth&&!paidInput.validity.badInput?'':text[r.state])+
  (r.total!=null?' '+fmt(r.total)+' at API rates.'+gap+(r.partial?' Partial coverage.'+(r.day?' The exact date is uncertain.':''):''):'');
 if(consent.checked||paymentShared||slides.some(s=>s.id==='comparison')){
  paymentShared=consent.checked;
  revision++;prepared=null;panelGeneration++;
  $('continue-post').hidden=$('save-post').hidden=true;
  render();
 }
}
function changePeriod(monthly){
 monthlyMode=monthly;
 $('plans').hidden=monthly;
 paidInput.readOnly=!monthly&&$('plan-list').childElementCount>0;
 $('whole').setAttribute('aria-pressed',String(!monthly));
 $('monthly').setAttribute('aria-pressed',String(monthly));
 $('month-row').hidden=!monthly;
 $('paid-label').textContent=monthly?'Paid that month ($)':'Total paid for this report ($)';
 paidInput.value=monthly?monthPayment():reportPayment;
 consent.checked=false;
 refreshComparison();
}
$('whole').onclick=()=>changePeriod(false);
$('monthly').onclick=()=>changePeriod(true);
const planList=$('plan-list');
let directTotal=reportPayment;
function updatePlans(){
 const rows=[...planList.children];
 let cents=0;
 for(const row of rows){
  const fields=[...row.querySelectorAll('input[type=number]')];
  if(!fields.every(f=>f.validity.valid)){cents=NaN;break;}
  const [price,months,accounts]=fields.map(f=>f.valueAsNumber);
  cents+=Math.round(price*100)*months*accounts;
 }
 paidInput.readOnly=rows.length>0;
 reportPayment=rows.length?(Number.isSafeInteger(cents)?(cents/100).toFixed(2):''):directTotal;
 paidInput.value=reportPayment;
 consent.checked=false;
 refreshComparison();
}
$('add-plan').onclick=()=>{
 if(!planList.childElementCount)directTotal=paidInput.value;
 const row=$('plan-template').content.firstElementChild.cloneNode(true);
 row.querySelector('button').onclick=()=>{row.remove();updatePlans()};
 row.oninput=updatePlans;
 planList.append(row);
 updatePlans();
 row.querySelector('input').focus();
};
consent.onchange=refreshComparison;
paidInput.oninput=()=>{if(monthlyMode)monthEdits.set(billMonth.value,paidInput.value);else reportPayment=paidInput.value;consent.checked=false;refreshComparison()};
billMonth.oninput=()=>{paidInput.value=monthPayment();consent.checked=false;refreshComparison()};
changePeriod(false);
const movieType='video/mp4;codecs=avc1.420028';
$('movie').hidden=!globalThis.MediaRecorder?.isTypeSupported(movieType)||!HTMLCanvasElement.prototype.captureStream||!hasTitle;
$('movie').onclick=async()=>{
 if(exporting||roastMode())return;
 exporting=true;const button=$('movie'),version=revision;
 let stream,rec;
 try{
  button.disabled=true;button.textContent='Preparing video…';
  const reel=slides.slice();
  const frames=await Promise.all(reel.map(slideCanvas));
  // Hide only the parts that will be drawn separately. PDF and PNG stay static.
  const plates=await Promise.all(reel.map(async(slide,i)=>{
   const svg=slide.svg.replaceAll('data-motion=', 'opacity="0" data-motion=')
    .replace('<g id="printed-total">','<g opacity="0">');
   if(svg===slide.svg)return frames[i];
   const image=await slideCanvas({svg});
   const plate=document.createElement('canvas');
   plate.width=1080;plate.height=1350;
   plate.getContext('2d').drawImage(image,0,0,1080,1350);
   image.width=0;
   return plate;
  }));
  const stamps=reel.map(s=>s.svg.split('data-motion="stamp"').length-1);
  const mark=new Image();mark.src=ASSETS['tokenbill-mark.svg'];await mark.decode();
  const backs=frames.map(f=>{
    const b=document.createElement('canvas');b.width=270;b.height=480;
    const ctx=b.getContext('2d');ctx.filter='blur(12px)';ctx.drawImage(f,-90,-30,450,550);
    ctx.fillStyle='rgba(10,22,17,.62)';ctx.fillRect(0,0,270,480);return b;
  });
  const duration=reel.map(s=>({bill:3500,comparison:3600,menu:3200,activity:3600,peak:3100,relationship:3500,certificate:4100,'get-yours':2300})[s.id]);
  const total=duration.reduce((a,b)=>a+b,0);
  const c=document.createElement('canvas');c.width=1080;c.height=1920;
  const g=c.getContext('2d'),chunks=[];
  stream=c.captureStream(30);rec=new MediaRecorder(stream,{mimeType:movieType,videoBitsPerSecond:8000000});
  rec.ondataavailable=e=>chunks.push(e.data);
  const done=new Promise(resolve=>{rec.onstop=resolve;rec.onerror=()=>resolve()});
  rec.start();const start=performance.now();
  const clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>x*x*(3-2*x);
  function paint(i,p){
    const id=reel[i].id;
    g.drawImage(backs[i],0,0,1080,1920);
    g.save();g.translate(540,950);
    const zoom=.94+.055*ease(p);
    g.scale(zoom,zoom);g.rotate((i%2?1:-1)*.025*(1-p));
    if(id==='bill'){
     const feed=ease(clamp(p/.30));
     const metal=g.createLinearGradient(0,-744,0,-650);
     metal.addColorStop(0,'#f3efe3');metal.addColorStop(.6,'#aea99c');metal.addColorStop(1,'#655f53');
     g.fillStyle=metal;g.beginPath();g.roundRect(-460,-750,920,112,30);g.fill();
     g.fillStyle='#101812';g.fillRect(-417,-688,834,30);
     g.fillStyle='#ff965c';g.beginPath();g.arc(386,-718,8,0,Math.PI*2);g.fill();
     g.beginPath();g.rect(-540,-674,1080,1350);g.clip();
     g.translate(0,-1350*(1-feed));
     // Follow the physical receipt edge in the 1080 x 1350 crop.
     g.beginPath();g.moveTo(-351,-605);g.lineTo(-331,-616);g.lineTo(272,-645);
     g.lineTo(342,631);g.lineTo(-293,650);g.closePath();g.clip();
    }
    g.shadowColor='#080c09aa';g.shadowBlur=44;g.shadowOffsetY=25;
    g.drawImage(plates[i],-540,-675,1080,1350);
    g.shadowColor='transparent';
    // Match SVG artwork coordinates in the 4:5 export.
    g.save();g.translate(-540,-675);g.scale(1080/1122,1350/1402);
    function reveal(x,y,w,h,scale=1){
     g.save();g.translate(x+w/2,y+h/2);g.scale(scale,scale);
     g.drawImage(frames[i],x*2160/1122,y*2700/1402,w*2160/1122,h*2700/1402,-w/2,-h/2,w,h);
     g.restore();
    }
    if(id==='bill'){
     const ink=ease(clamp((p-.30)/.09));
     if(ink>0)reveal(250,545,640*ink,292);
    }else if(id==='menu'){
     const arc=ease(clamp((p-.12)/.32))*Math.PI*2;
     g.translate(340,750);g.rotate(-8*Math.PI/180);
     g.lineCap='round';g.lineWidth=5;g.strokeStyle='#ae4520';
     g.beginPath();g.ellipse(0,0,155,94,0,-1.3,arc-1.3);g.stroke();
    }else if(id==='peak'){
     const hit=clamp((p-.18)/.12);
     if(hit>0){
      g.globalAlpha*=Math.min(1,hit*3);
      reveal(264,878,594,128,1+.32*(1-hit)**3-.06*Math.sin(Math.PI*hit));
     }
    }else if(id==='relationship'){
     for(let k=0;k<stamps[i];k++){
      const hit=clamp((p-.05-k*.05)/.12);
      if(!hit)break;
      g.save();g.translate(313+k%5*124,765+Math.floor(k/5)*135);
      const size=1+.8*(1-hit)**3-.14*Math.sin(Math.PI*hit);
      g.scale(size,size);g.globalAlpha*=Math.min(1,hit*2);
      g.drawImage(mark,-36,-18,72,36);g.restore();
     }
    }else if(id==='certificate'){
     const width=810*ease(clamp((p-.18)/.22));
     if(width>0)reveal(156,730,width,112);
    }
    g.restore();
    if(id==='certificate'){
      const x=-900+2200*p;
      const shine=g.createLinearGradient(x-200,0,x+200,-120);
      for(const [offset,color] of [[0,'#ffffff00'],[.5,'#ffffff38'],[1,'#ffffff00']])shine.addColorStop(offset,color);
      g.fillStyle=shine;g.fillRect(-370,-550,740,1010);
    }
    g.restore();
    g.fillStyle='#fffaf1';g.font='500 47px Host';g.textAlign='center';
    const title={bill:'What if I paid API rates?',comparison:'My subscription vs. API pricing',menu:'Where it went',activity:'Time together',peak:'One very expensive day',relationship:'Relationship status',certificate:'My official roast','get-yours':'Your turn.'};
    g.fillText(title[id],540,185,940);
    for(let k=0;k<frames.length;k++){g.fillStyle='#ffffff55';const w=830/frames.length,x=125+k*w;g.fillRect(x,1734,w-10,6);g.fillStyle='#fffaf1';g.fillRect(x,1734,(w-10)*(k<i?1:k===i?p:0),6)}
  }
  while(performance.now()-start<total){
   if(document.hidden||revision!==version||rec.state==='inactive')throw Error('Keep this tab visible and unchanged during recording.');
   const elapsed=performance.now()-start;
   let t=elapsed,i=0;while(i<duration.length-1&&t>=duration[i])t-=duration[i++];
   const p=clamp(t/duration[i]),a=ease(clamp((t-duration[i]+470)/470));
   if(a>0&&i<frames.length-1){
    g.save();
    if(reel[i+1].id==='certificate'){
     // The final punched sun rises from its own position on the refill card.
     paint(i,p);
     const last=stamps[i]-1;
     const x=last<0?540:540+(313+last%5*124-561)*.95;
     const y=last<0?960:950+(783+Math.floor(last/5)*135-701)*.95;
     const horizon=y+(1930-y)*a;
     const radius=34+2090*a;
     g.drawImage(mark,x-radius,horizon-radius,2*radius,radius);
     if(a>.16){
      g.globalAlpha=ease((a-.16)/.84);
      g.beginPath();g.arc(x,horizon,radius,Math.PI,2*Math.PI);g.closePath();g.clip();
      paint(i+1,0);
     }
    }else{
     paint(i+1,0);const dir=i%2?1:-1;g.translate(dir*1340*a,-210*a);g.rotate(dir*.16*a);paint(i,p);
     const x=dir<0?1080:0;const grad=g.createLinearGradient(x,0,x+dir*165,0);grad.addColorStop(0,'#fff9ecbb');grad.addColorStop(.28,'#100d0b44');grad.addColorStop(1,'#00000000');g.fillStyle=grad;g.fillRect(0,0,1080,1920);
    }g.restore();
   }else paint(i,p);
   button.textContent='Recording '+Math.floor(100*elapsed/total)+'%';
   await new Promise(r=>setTimeout(r,30));
  }
  rec.stop();await done;const blob=new Blob(chunks,{type:'video/mp4'});
  if(!blob.size||revision!==version)throw Error('Video unavailable');
  downloadBlob(blob,'tokenbill-'+DATA.year+'.mp4');
 }catch(e){status(e.message+' You can still download the PDF.')}
 finally{if(rec?.state==='recording')rec.stop();stream?.getTracks().forEach(t=>t.stop());button.disabled=false;button.textContent='Save video · MP4 ↓';exporting=false}
};

function captionForSelection(){
 if(DATA.tier&&(roastMode()||(prefs.hideMoney&&shareTarget==='certificate'))){
  return (DATA.provisionalTier?'Provisional title · ':'')+DATA.tier.name+' · '+DATA.tier.roast+'\nWhat did you get?\nhttps://postmodel.ai/tokenbill';
 }
 if(useEstimate())return 'At API rates, my '+DATA.year+' AI usage would have cost about '+usd(historyData.estimatedUsd)+'.\n\nThat’s an estimate from my usage logs and Claude summaries. My subscriptions were billed separately.\n\nWhat would yours cost? https://postmodel.ai/tokenbill';
 return reportCaption(DATA);
}
