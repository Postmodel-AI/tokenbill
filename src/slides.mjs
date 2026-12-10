export const escapeXml=v=>String(v??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]));
export const usd=n=>'$'+Number(n||0).toLocaleString('en-US',{maximumFractionDigits:n>0&&n<1?4:0});
const short=n=>n>=1e9?(n/1e9).toFixed(1)+'B':n>=1e6?(n/1e6).toFixed(1)+'M':n.toLocaleString('en-US');
export function makeSlides(data,prefs,assets,choices){
 const T=(x,y,text,size=36,weight=400,anchor='start',fill='#171717')=>`<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" fill="${fill}">${escapeXml(text)}</text>`;
 const I=(file,x,y,w,h)=>assets[file]?`<image href="${assets[file]}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet"/>`:'';
 const bg=file=>`<image href="${assets[file]||''}" width="1122" height="1402" preserveAspectRatio="xMidYMid slice"/>`;
 const logo=(x,y,w=190,light=false)=>I(light?'postmodel-logo-light.png':'postmodel-logo.png',x,y,w,w*418/2400);
 const line=(y,x1=280,x2=842)=>`<path d="M${x1} ${y}H${x2}" stroke="#171717" opacity=".25"/>`;
 const wrap=body=>`<svg xmlns="http://www.w3.org/2000/svg" width="2160" height="2700" viewBox="0 0 1122 1402"><style>@font-face{font-family:Host;src:url(${assets['host-grotesk.woff2']})}text{font-family:Host,sans-serif;font-variant-numeric:tabular-nums}</style>${body}</svg>`;
 const t=data.totals,tier=data.tier,cost=usd(t.apiCostUsd),complete=data.quality.complete;
 const label=complete?'Estimated API cost':'Priced portion only';
 const coverage=data.coverage.start?`${data.coverage.start} to ${data.coverage.end}`:'No dated usage found';
 const brand=T(561,140,'TokenBill',42,500,'middle');
 const avatar=choices.find(a=>a.id===prefs.avatarId);
 const figure=(x,y,w)=>avatar?.file?I(avatar.file,x,y,w,w):`<circle cx="${x+w/2}" cy="${y+w/2}" r="${w*.35}" fill="#13251B"/>`+T(x+w/2,y+w*.65,'>',w*.48,500,'middle','#FBF8F3');
 let bill=bg('background-bill.webp');
 let receipt=T(58,160,'TokenBill',44,500)+T(642,160,data.year,36,400,'end')+T(58,245,'Your AI orders, at API prices.',30)+T(58,380,'All you can',94,600)+T(58,485,'prompt.',94,600);
 data.sources.slice(0,4).forEach((s,i)=>receipt+=T(58,605+i*65,s.label,38,500)+T(642,605+i*65,usd(s.costUsd),38,500,'end'));
 receipt+=T(58,925,cost,86,600)+T(58,985,label,35)+T(58,1035,short(t.totalTokens)+' tokens',34)+T(58,1080,t.activeDays+' active days',32)+T(58,1180,coverage,25)+logo(58,1220,170);
 bill+=`<g transform="translate(210 90) rotate(-1.5) scale(.99)">${receipt}</g>`;
 const sources=[...data.sources].sort((a,b)=>b.costUsd-a.costUsd),fav=sources[0];
 let menu=bg('background-menu.webp')+brand+T(561,280,'Your usual.',82,600,'middle')+T(561,345,'Tools by estimated API cost',32,400,'middle');
 const total=data.sources.reduce((n,s)=>n+s.costUsd,0)||1;
 if(!sources.length)menu+=T(561,730,'No priced tools yet.',40,500,'middle');
 sources.slice(0,2).forEach((s,i)=>{const x=i?790:340;menu+=T(x,600,s.label,40,500,'middle')+T(x,790,Math.round(s.costUsd/total*100)+'%',112,600,'middle')+T(x,865,'of your API estimate',27,400,'middle')+`<rect x="${x-125}" y="925" width="${250*s.costUsd/total}" height="18" rx="9" fill="#13251B"/>`;});if(sources.length===1)menu+=T(790,660,'One tool.',46,500,'middle')+T(790,725,'All the orders.',38,400,'middle');
 menu+=T(561,1190,fav?'We learned your order.':'Your order is still open.',34,500,'middle')+logo(466,1250);
 const peak=data.highlights.peak;
 let biggest=bg('background-peak-day.webp')+T(561,225,'TokenBill',42,500,'middle')+T(561,330,'Your biggest day.',76,600,'middle');
 if(peak){const day=new Date(peak.day+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'long',timeZone:'UTC'});biggest+=T(561,550,day,76,600,'middle')+T(561,730,usd(peak.costUsd),110,600,'middle')+T(561,800,'Estimated API cost that day',35,400,'middle');if(data.highlights.peakToMedian)biggest+=T(561,1020,data.highlights.peakToMedian.toFixed(1)+'× your usual active day',42,500,'middle');}
 else biggest+=T(561,680,complete?'No daily usage yet.':'Daily peak unavailable.',48,500,'middle')+T(561,760,'Complete dated usage is needed.',30,400,'middle');
 biggest+=logo(466,1220);
 const input=t.inputTokens+t.cacheReadTokens+t.cacheWriteTokens+t.cacheWriteLongTokens;
 const percent=input?Math.round(t.cacheReadTokens/input*100):null;
 let cache=bg('background-cache.webp')+brand+T(561,330,'The kitchen',80,600,'middle')+T(561,420,'remembered.',80,600,'middle')+T(561,650,percent==null?'—':percent+'%',140,600,'middle')+T(561,720,'of recorded input tokens from cache',32,400,'middle');
 if(percent!=null)for(let i=0;i<100;i++)cache+=`<rect x="${300+(i%10)*53}" y="${790+Math.floor(i/10)*29}" width="43" height="20" rx="3" fill="${i<percent?'#13251B':'#DBDED7'}"/>`;
 cache+=T(561,1170,'Same context. Served again.',36,500,'middle')+logo(466,1280);
 let cert=bg('background-certificate.webp')+T(561,224,'TokenBill',32,500,'middle')+T(561,264,'House recognition · '+data.year,26,400,'middle','#55555C');
 const name=prefs.name||'Your year';cert+=T(561,353,name,Math.min(64,760/Math.max(name.length*.57,1)),500,'middle','#B3441D');
 let nameLines=tier?tier.name.split(' '):['No tier','yet'];if(nameLines.length>2)nameLines=[nameLines.slice(0,-1).join(' '),nameLines.at(-1)];
 cert+=figure(228,400,320)+T(734,nameLines.length===1?590:545,nameLines[0],Math.min(88,340/Math.max(nameLines[0].length*.52,1)),600,'middle');
 if(nameLines[1])cert+=T(734,641,nameLines[1],Math.min(88,340/Math.max(nameLines[1].length*.52,1)),600,'middle');
 const roast=tier?.roast||(complete?'Your first token is still on the house.':'The bill needs a few more receipts.');
 const words=roast.split(' '),roastLines=[''];for(const word of words){if((roastLines.at(-1)+' '+word).trim().length>34&&roastLines.length<2)roastLines.push(word);else roastLines[roastLines.length-1]=(roastLines.at(-1)+' '+word).trim();}
 roastLines.forEach((s,i)=>cert+=T(561,776+i*50,s,Math.min(36,760/Math.max(s.length*.48,1)),400,'middle'));
 cert+=line(874)+T(561,943,cost,64,500,'middle')+T(561,989,label,34,400,'middle')+T(561,1042,tier?'Tier '+tier.tier+' of 8':'Recorded usage only',27,400,'middle','#55555C')+logo(476,1078,170);
 let closing=bg('grass-still.jpg')+'<rect width="1122" height="1402" fill="#13251B" opacity=".75"/>'+T(100,163,'TokenBill',42,500,'start','#FBF8F3')+T(100,362,'What’s your',108,600,'start','#FBF8F3')+T(100,484,'TokenBill?',108,600,'start','#FBF8F3')+T(100,594,'Find your tier.',44,400,'start','#FBF8F3')+T(100,656,'Get your certificate.',44,400,'start','#FBF8F3')+I('avatars/tier-01-token-tourist-female.webp',92,796,290,290)+figure(416,754,330)+I('avatars/tier-08-final-boss-female.webp',758,796,290,290)+T(100,1208,'github.com/snoopydoppy/tokenbill',35,500,'start','#FBF8F3')+logo(100,1277,190,true);
 return [bill,menu,biggest,cache,cert,closing].map((body,i)=>({id:['bill','menu','peak','cache','certificate','get-yours'][i],title:['Your bill','Your usual','Biggest day','Cache reuse','Your certificate','Get yours'][i],svg:wrap(body)}));
}
