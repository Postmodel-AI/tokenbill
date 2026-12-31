import {storyFor,breakEven} from './story.mjs';
export const escapeXml=v=>String(v??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]));
export const modelDisplayName=name=>String(name).replace(/^claude-(sonnet|opus|haiku)-(\d+)-(\d+)(?=-|$)/,(_,family,major,minor)=>'Claude '+family[0].toUpperCase()+family.slice(1)+' '+major+'.'+minor).replace(/^gpt-(\d+)-(\d+)(?=-|$)/,'GPT-$1.$2');
export const usd=n=>n>0&&n<.01?'<$0.01':'$'+Number(n||0).toLocaleString('en-US',{minimumFractionDigits:n>0&&n<1000&&!Number.isInteger(n)?2:0,maximumFractionDigits:n<1000?2:0});
const short=n=>n>=1e9?(n/1e9).toFixed(1)+'B':n>=1e6?(n/1e6).toFixed(1)+'M':n.toLocaleString('en-US');
export const apiAmount=data=>!data.totals.totalTokens?'No records':data.totals.unpricedTokens>=data.totals.totalTokens?'Unpriced':data.totals.apiCostUsd==null?'Not priced':usd(data.totals.apiCostUsd);
export const apiLabel=data=>data.quality.complete?'API-equivalent cost':'Partial API cost';
export function makeSlides(data,prefs,assets,choices){
 const T=(x,y,text,size=36,weight=400,anchor='start',fill='#171717')=>`<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" fill="${fill}">${escapeXml(text)}</text>`;
 const I=(file,x,y,w,h)=>assets[file]?`<image href="${assets[file]}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet"/>`:'';
 const bg=file=>`<image href="${assets[file]||''}" width="1122" height="1402" preserveAspectRatio="xMidYMid slice"/>`;
 const logo=(x,y,w=190,light=false)=>I(light?'postmodel-logo-light.png':'postmodel-logo.png',x,y,w,w*418/2400);
 const line=(y,x1=280,x2=842)=>`<path d="M${x1} ${y}H${x2}" stroke="#171717" opacity=".25"/>`;
 const wrap=body=>`<svg xmlns="http://www.w3.org/2000/svg" width="2160" height="2700" viewBox="0 0 1122 1402"><style>@font-face{font-family:Host;src:url(${assets['host-grotesk.woff2']});font-weight:100 900}text{font-family:Host,sans-serif;font-variant-numeric:tabular-nums}</style>${body}</svg>`;
 const estimate=prefs.estimate&&data.historical?.available&&data.historical.additionalUsd>0?data.historical:null;
 const story=storyFor(data,estimate);
 const t=data.totals,tier=data.tier??data.provisionalTier,cost=estimate?usd(estimate.estimatedUsd):apiAmount(data),complete=data.quality.complete;
 const label=estimate?'Estimated API cost':apiLabel(data);
 const scope=data.coverage.observed<data.coverage.elapsed
  ?'Requests in '+data.coverage.observed+' of '+data.coverage.elapsed+' months'
  :t.unpricedTokens?'Some tokens excluded':complete?'Subscription billed separately':'Only available records counted';
 const coverage=data.coverage.start?`${data.coverage.start} to ${data.coverage.end}`:'No dated usage found';
 const brandAt=(x,y,size=42,centered=false,light=false)=>{const width=size*4.2,sun=size*.85,gap=size*.28,left=centered?x-(width+sun+gap)/2:x;return I('tokenbill-mark.svg',left,y-size*.56,sun,sun/2)+T(left+sun+gap,y,'TokenBill',size,500,'start',light?'#FBF8F3':'#171717');};
 const brand=brandAt(561,140,42,true);
 const avatar=choices.find(a=>a.id===prefs.avatarId);
 const figure=(x,y,w)=>avatar?.file?I(avatar.file,x,y,w,w):I('tokenbill-mark.svg',x+w*.15,y+w*.325,w*.7,w*.35);
 let bill=bg('background-bill.webp');
 const rankedTools=[...data.sources].sort((a,b)=>(b.pricedCostUsd??b.costUsd)-(a.pricedCostUsd??a.costUsd));
 const rest=rankedTools.slice(1);
 const sourceRows=rankedTools.length===3?rankedTools:rankedTools.length<=2?data.sources:[rankedTools[0],{label:rest.length+' other tools',pricedCostUsd:rest.reduce((n,r)=>n+(r.pricedCostUsd??r.costUsd??0),0)}];
 const fit=(value,max=106)=>Math.min(max,565/(value.length*.59));
 const itemMoney=n=>(sourceRows.length===3||n<1000)&&n>=1?n.toLocaleString('en-US',{style:'currency',currency:'USD'}):usd(n);
 const receiptTotal=estimate?cost:(sourceRows.length===3||t.apiCostUsd<1000)&&cost.startsWith('$')?itemMoney(data.totals.apiCostUsd):cost;
 const footer=(estimate?.estimatedUsd??t.apiCostUsd)>=100000?'Apparently, I’m why there are usage limits.':
  (estimate?.estimatedUsd??t.apiCostUsd)>=10000?(rankedTools[0]?.provider==='claude'?'Please don’t tell Anthropic.':'My GPU has requested annual leave.'):
  t.activeDays>=100?'We’re on a first-name basis now.':'Can we split this with the bots?';
 let receipt=brandAt(58,156,46)+T(642,156,data.year,35,500,'end')+T(58,228,data.demo?'Sample bill · '+coverage:estimate?'Recorded dates · '+coverage:coverage,estimate?23:26);
 if(estimate){
  const tools=data.sources.map(r=>({label:r.label,value:(r.pricedCostUsd??r.costUsd??0),unpriced:r.totalTokens>0&&r.unpricedTokens===r.totalTokens}));
  let claude=tools.find(r=>r.label==='Claude Code');
  if(!claude){claude={label:'Claude Code',value:0};tools.push(claude);}
  claude.value+=estimate.additionalUsd;
  tools.sort((a,b)=>b.value-a.value);
  if(tools.length>3){
   const others=tools.splice(2);
   tools.push({label:'Other tools',unpriced:others.every(r=>r.unpriced),value:others.reduce((n,r)=>n+r.value,0)});
  }
  receipt+=line(265,58,642);
  tools.forEach(({label,value,unpriced},i)=>{
   const y=330+i*65,icon={'Claude Code':'brands/claude-code.png',Codex:'brands/codex.png'}[label];
   if(icon)receipt+=I(icon,58,y-36,44,44);
   const price=unpriced&&!value?'Unpriced':value>0&&value<.01?usd(value):value.toLocaleString('en-US',{style:'currency',currency:'USD'});
   receipt+=T(115,y,label,Math.min(36,255/(label.length*.55)),500)+T(642,y,price,Math.min(36,250/(price.length*.58)),500,'end');
  });
  receipt+=line(498,58,642)+T(58,575,'At API rates',54,600);
  receipt+='<g id="printed-total">'+T(58,728,cost,fit(cost,142),600,'start','#a33a0a')+'</g>';
  receipt+=T(58,795,'Estimate from logs and Claude summaries',27)+line(840,58,642);
  const payment=prefs.sharePaid;
  if(!prefs.hideMoney&&Number.isFinite(payment)&&payment>=0){
   const dollars=payment.toLocaleString('en-US',{style:'currency',currency:'USD'});
   receipt+=T(58,904,'Subscriptions paid',32,500)+T(58,1002,dollars,Math.min(78,540/(dollars.length*.58)),600,'start','#164c35');
  }else receipt+=T(58,940,'Subscriptions billed separately',34);
  receipt+=T(58,1176,footer,Math.min(32,580/(footer.length*.5)),500)+logo(58,1240,170);
 }else{
  receipt+=T(58,366,'My AI bill',84,600)+T(58,448,'at API rates',84,600);
  receipt+='<g id="printed-total">'+T(58,630,receiptTotal,fit(receiptTotal,148),600,'start','#a33a0a')+'</g>'+T(58,698,label,36,500);
  receipt+=T(58,752,scope,30);
  receipt+=line(809,58,642);
 sourceRows.forEach((source,i)=>{
   const amount=source.costUsd??source.pricedCostUsd;
   const icon=source.label==='Claude Code'?'brands/claude-code.png':source.label==='Codex'?'brands/codex.png':null;
   const y=sourceRows.length===3?854+i*51:880+i*62;
   if(icon&&assets[icon])receipt+=I(icon,58,y-35,44,44);
   receipt+=T(icon&&assets[icon]||sourceRows.length===3?116:58,y,source.label,36,500)+T(642,y,amount>0?itemMoney(amount):source.costUsd===0?'$0':'Unpriced',36,500,'end');
  });
  receipt+=line(993,58,642);
  receipt+=T(58,1056,t.activeDays+' request day'+(t.activeDays===1?'':'s'),31)+T(58,1090,short(t.totalTokens)+' tokens processed',27);
  receipt+=T(58,1196,footer,Math.min(32,570/(footer.length*.52)),500)+logo(58,1240,170);
 }
 const paid=prefs.sharePaid;
 const includePaid=!estimate&&!prefs.hideMoney&&Number.isFinite(paid)&&paid>=0&&Number.isFinite(t.apiCostUsd)&&t.totalTokens>t.unpricedTokens;
 let comparison='';
 if(includePaid){
  const money=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD'});
  const api=money(t.apiCostUsd),subscription=money(paid);
  const delta=Math.round(t.apiCostUsd*100)-Math.round(paid*100);
  const difference=money(Math.abs(delta)/100);
  const title=complete?'At API rates':'Priced portion only';
  let text=brandAt(58,156,42)+T(58,234,coverage,27)+T(58,349,'Same dates.',76,600)+T(58,432,'Two prices.',76,600);
  text+=T(58,538,title,34)+T(58,636,api,fit(api),600)+line(686,58,642);
  text+=T(58,760,'Subscription paid',34)+T(58,858,subscription,fit(subscription),600)+line(908,58,642);
  text+=T(58,988,delta===0?'Same total':delta>0?'API total above subscription':'API total below subscription',34);
  text+=T(58,1083,difference,fit(difference),600,'start','#a33a0a');
  const cross=breakEven(data,paid);
  const day=cross.day?new Date(cross.day+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'long',timeZone:'UTC'}):'';
  const note=day?(cross.partial?'Priced usage reached it by ':'Break-even on ')+day:
   paid===0?'No paid threshold.':complete?'Below subscription price.':'Partial comparison. Gaps remain.';
  text+=T(58,1160,note,Math.min(31,560/(note.length*.53)))+logo(58,1240,170);
  comparison=bg('background-bill.webp')+'<g transform="translate(210 90) rotate(-1.5) scale(.99)">'+text+'</g>';
 }
 bill+=`<g transform="translate(210 90) rotate(-1.5) scale(.99)" opacity=".93">${receipt}</g>`;
 let menu=bg('background-menu.webp')+brand+T(561,280,'The usual, please.',76,600,'middle')+T(561,345,(story.menuBy==='tool'?'Tools':'Models')+(estimate?' · share of estimated API cost':complete?' by API-equivalent cost':' · share of priced API usage'),32,400,'middle');
 story.menuRows.slice(0,2).forEach((row,i)=>{const x=i?790:340;const modelLabel=modelDisplayName(row.label);const size=Math.min(40,310/Math.max(modelLabel.length*.55,1));const icon={'Claude Code':'brands/claude-code.png',Codex:'brands/codex.png'}[row.label];if(icon)menu+=I(icon,x-38,456,76,76);menu+=T(x,600,modelLabel,size,500,'middle')+T(x,790,(row.cost/(story.menuTotal||1)*100).toFixed(story.menuOther?1:0)+'%',story.menuOther?85:112,600,'middle')+T(x,916,usd(row.cost),34,400,'middle')+(i===0?'<ellipse data-motion="ink" cx="340" cy="750" rx="155" ry="94" fill="none" stroke="#ae4520" stroke-width="5" transform="rotate(-8 340 750)"/>':'');});
 if(story.menuOther)menu+=T(561,1080,(story.menuBy==='tool'&&story.menuRows.length===3?story.menuRows[2].label:story.menuBy==='tool'?'Other tools':'Other models')+' · '+itemMoney(story.menuOther)+' · '+(story.menuOther/story.menuTotal*100).toFixed(1)+'%',28,400,'middle');
 menu+=T(561,1190,story.menuRows[0]?.label==='Claude Code'&&story.menuRows[0].cost>story.menuTotal*.75?'Claude knows my order by heart.':'I’ll have what I had yesterday.',34,500,'middle')+logo(466,1250);
 let activity='';
 if(story.activity){
  const a=story.activity;
  const tool=a.tool==='claude'?'Claude Code':a.tool==='codex'?'Codex':'AI';
  const span=new Date(Date.UTC(data.year,1,29)).getUTCMonth()===1?366:365;
  const months=a.months;
  const frequent=a.days>=span*.7;
  const headline=frequent?'It’s getting serious.':a.days>=30?'The regular.':'Time together.';
  const joke=frequent&&tool==='Claude Code'?'I think it’s time I met his parents.':
   frequent?'We’ve started sharing a calendar.':a.days>=30?'They know my order.':'Just getting to know each other.';
  activity=bg('background-peak-day.webp')+brandAt(561,225,42,true)+T(561,352,headline,72,600,'middle')+
   T(561,432,'1 Jan – 31 Dec '+data.year,36,450,'middle')+
   T(561,590,a.days+' of '+span,130,600,'middle','#ab4118')+
   T(561,659,'days with recorded '+tool+' activity',39,500,'middle');
  if(months){
   const lastMonth=Number(a.through.slice(5,7));
   for(let i=0;i<12;i++){
    const x=220+i*62,y=923,h=months[i]*6;
    const future=i>=lastMonth;
    activity+='<rect x="'+(x-18)+'" y="'+(y-Math.max(4,h))+'" width="36" height="'+Math.max(4,h)+'" rx="2" fill="'+(h?'#234838':'#b8b6af')+'"/>';
    activity+=T(x,y-h-15,future?'·':months[i]||'–',24,550,'middle')+
     T(x,y+40,'JFMAMJJASOND'[i],25,500,'middle');
   }
  }else activity+=line(835)+T(561,925,'Recorded activity · '+data.year,36,450,'middle');
  activity+=T(561,1055,joke,36,500,'middle')+
   T(561,1130,'Includes agents. Each date counts once.',27,400,'middle','#55555C')+
   (a.through&&a.through<data.year+'-12-31'?T(561,1170,'Scanned through '+a.through,23,400,'middle','#55555C'):'')+logo(466,1220);
 }
 const peak=story.peak;
 let biggest=bg('background-peak-day.webp')+brandAt(561,225,42,true)+T(561,390,'What happened on',70,600,'middle');
 if(peak){const day=new Date(peak.day+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'long',timeZone:'UTC'});biggest+=T(561,495,day+'?',84,600,'middle')+T(561,715,usd(peak.costUsd),Math.min(152,800/(usd(peak.costUsd).length*.56)),600,'middle','#ab4118')+T(561,800,complete?'API-equivalent cost that day':'One day at API rates (estimate)',35,400,'middle')+'<g data-motion="impact"><rect x="275" y="890" width="572" height="105" stroke="#13251b" stroke-width="4" fill="none"/>'+T(561,955,peak.ratio.toFixed(1)+'× the daily median',36,500,'middle')+'</g>'+T(561,1080,'I really hope that bug',34,400,'middle')+T(561,1127,'is fixed.',34,400,'middle');}
 biggest+=logo(466,1220);
 let relationship='';
 if(story.relationship){
  const [status,count,detail,joke,ratio]=story.relationship;
  relationship=bg('background-cache.webp')+brand+T(561,310,'RELATIONSHIP STATUS',32,500,'middle')+
   T(561,450,status,Math.min(72,616/(status.length*.56)),600,'middle')+
   T(561,580,count,68,600,'middle','#ab4118')+T(561,645,detail,34,450,'middle');
  for(let i=0;i<10;i++){
   const x=313+i%5*124,y=765+Math.floor(i/5)*135;
   relationship+='<circle cx="'+x+'" cy="'+y+'" r="48" stroke="#13251b" stroke-width="4" fill="none" opacity=".4"/>';
   if(i<Math.floor(10*ratio))relationship+='<g data-motion="stamp">'+I('tokenbill-mark.svg',x-36,y-18,72,36)+'</g>';
  }
  relationship+=T(561,1045,joke.length>33?joke.split(' ').slice(0,4).join(' '):joke,36,500,'middle')+
   T(561,1091,joke.length>33?joke.split(' ').slice(4).join(' '):'',36,500,'middle')+T(561,1150,'Includes agent activity',28,400,'middle','#55555C')+logo(466,1280);
 }
 let cert=bg('background-certificate.webp')+brandAt(561,224,32,true)+T(561,264,(data.provisionalTier?'Provisional title · ':'House recognition · ')+data.year,26,400,'middle','#55555C');
 const name=prefs.name||'Awarded to you';cert+=T(561,353,name,Math.min(70,760/Math.max(name.length*.57,1)),500,'middle','#B3441D');
 let nameLines=tier?tier.name.split(' '):['No tier','yet'];if(nameLines.length>2)nameLines=[nameLines.slice(0,-1).join(' '),nameLines.at(-1)];
 cert+=figure(218,390,340)+T(734,nameLines.length===1?590:545,nameLines[0],Math.min(94,340/Math.max(nameLines[0].length*.52,1)),600,'middle');
 if(nameLines[1])cert+=T(734,641,nameLines[1],Math.min(94,340/Math.max(nameLines[1].length*.52,1)),600,'middle');
 const roast=tier?.roast||(complete?'Your first token is still on the house.':'The bill needs a few more receipts.');
 const words=roast.split(' '),roastLines=[''];const lineLimit=tier?.id==='chief-token-officer'?26:34;for(const word of words){if((roastLines.at(-1)+' '+word).trim().length>lineLimit&&roastLines.length<2)roastLines.push(word);else roastLines[roastLines.length-1]=(roastLines.at(-1)+' '+word).trim();}
 cert+='<g data-motion="punchline">';
 roastLines.forEach((s,i)=>cert+=T(561,774+i*52,s,Math.min(40,760/Math.max(s.length*.48,1)),400,'middle'));
 cert+='</g>';
 const ranked=!estimate&&!!(data.rankSnapshot?.rank&&data.rankSnapshot?.participants&&data.rankSnapshot?.asOf);
 cert+=prefs.hideMoney?line(874)+T(561,983,'For services to the GPU industry.',37,500,'middle') :line(874)+T(561,ranked?930:943,cost,Math.min(76,760/(cost.length*.56)),500,'middle')+T(561,ranked?972:989,estimate?'Historical estimate at API rates':label,28,400,'middle')+T(561,ranked?1012:1042,estimate?'Title based on recorded usage':data.provisionalTier?'Partial records · not a payment':'At standard rates · not a payment',22,400,'middle','#55555C');
 if(ranked){const r=data.rankSnapshot;cert+=T(561,1048,'#'+r.rank+' of '+r.participants+' · '+(r.metric==='tokens'?'recorded tokens':'API-equivalent value'),24,500,'middle')+T(561,1080,'As of '+new Date(r.asOf).toISOString().slice(0,16).replace('T',' ')+' UTC',20,400,'middle')+logo(491,1100,140);}else cert+=logo(476,1078,170);
 let closing=bg('grass-still.jpg')+'<rect width="1122" height="1402" fill="#13251B" opacity=".75"/>'+brandAt(100,163,42,false,true)+T(100,345,'Token Tourist',99,600,'start','#FBF8F3')+T(100,462,'or Final Boss?',99,600,'start','#FBF8F3')+T(100,594,'What did you get?',52,400,'start','#FBF8F3')+T(100,660,'Try the demo. The roast is on us.',44,400,'start','#FBF8F3')+I('avatars/tier-01-token-tourist-female.webp',92,796,290,290)+figure(416,754,330)+I('avatars/tier-08-final-boss-female.webp',758,796,290,290)+[237,581,903].map((x,i)=>T(x,1130,['Token Tourist',tier?.name||'Your title','Final Boss'][i],27,500,'middle','#FBF8F3')).join('')+T(100,1208,'postmodel.ai/tokenbill',48,500,'start','#FBF8F3')+logo(100,1277,190,true);
 const shine='<defs><linearGradient id="glaze" x2="1" y2=".35"><stop stop-color="#fff" stop-opacity=".02"/><stop offset=".34" stop-color="#fff" stop-opacity=".15"/><stop offset=".37" stop-color="#fff" stop-opacity=".04"/><stop offset=".72" stop-color="#8f6c42" stop-opacity=".04"/><stop offset="1" stop-color="#fff" stop-opacity=".09"/></linearGradient></defs><rect x="177" y="130" width="768" height="1024" rx="44" fill="url(#glaze)"/>';
 cert+=shine;
 const bodies={bill,comparison,menu,activity,peak:biggest,relationship,certificate:cert,'get-yours':closing},titles={activity:'Time together',comparison:'Subscription comparison',bill:'Your bill',menu:'Your usual',peak:'Biggest day',relationship:'Relationship status',certificate:'Your certificate','get-yours':'Get yours'};
 // Only export a calendar when explicitly selected in this report.
 if(prefs.shareGit && !prefs.hideMoney && data.git?.totalCommits && data.git.dailyCommits){
  const git=data.git, counts=git.dailyCommits, active=Object.keys(counts).length;
  const total=git.totalCommits.toLocaleString('en-US');
  const span=(Date.UTC(data.year+1,0,1)-Date.UTC(data.year,0,1))/86400000;
  const elapsed=Math.min(span,1+(Date.parse(data.coverage.asOf)-Date.UTC(data.year,0,1))/86400000);
  const mean=elapsed>0?(git.totalCommits/elapsed).toLocaleString('en-US',{maximumFractionDigits:2}):null;
  const label=total+(git.totalCommits===1?' Git commit':' Git commits');
  let grid='';
  // Two half-years. Every column is a week starting on Monday.
  for(let half=0;half<2;half++){
   const start=Date.UTC(data.year,6*half,1), end=Date.UTC(data.year,6*half+6,1);
   const shift=(new Date(start).getUTCDay()+6)%7;
   for(let ms=start;ms<end;ms+=86400000){
    const d=new Date(ms), index=(ms-start)/86400000+shift;
    const x=210+26*Math.floor(index/7), y=583+272*half;
    if(d.getUTCDate()===1) grid+=T(x,y-16,d.toLocaleDateString('en-US',{month:'short',timeZone:'UTC'}),24,500);
    const n=counts[d.toISOString().slice(0,10)]||0;
    const fill=n>=100?'#ac4118':n>=40?'#123e30':n>=10?'#48735c':n?'#91b49b':'#d7d8ce';
    grid+='<rect x="'+x+'" y="'+(y+26*(index%7))+'" width="22" height="22" rx="4" fill="'+fill+'"/>';
   }
  }
  bodies.commits=bg('background-peak-day.webp')+brandAt(561,225,42,true)+
   T(561,322,'My year in Git · '+data.year,40,500,'middle')+
   T(561,426,label,label.length>18?64:78,600,'middle','#ab4118')+
   T(561,492,active+(active===1?' active day':' active days')+(mean?' · '+(mean==='0'?'<0.01':mean)+' per calendar day':''),32,500,'middle')+grid+
   T(561,1083,'Darker means more. Orange means 100+.',27,450,'middle')+
   T(561,1140,'Local history · excludes merges',27,400,'middle','#55555C')+logo(466,1220);
  titles.commits='Git commits';
  story.ids.splice(story.ids.indexOf('activity')>=0?story.ids.indexOf('activity')+1:1,0,'commits');
 }
 if(includePaid)story.ids.splice(1,0,"comparison");
 return story.ids.map(id=>({id,title:titles[id],svg:wrap(bodies[id])}));
}
