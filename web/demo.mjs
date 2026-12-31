const captions={
 bill:['Meet Alex.','This fictional November bill shows what Alex’s coding sessions would cost at API rates.'],
 comparison:['Good call on the subscription.','Alex paid $240. At API rates the same usage would cost 30 times as much.'],
 menu:['Claude picked up most of the tab.','Claude Code made up 63% of the bill. Codex took care of the rest.'],
 activity:['The whole year.','Alex’s sample covers November only. Each day counts once, even with multiple tools.'],
 peak:['What a Monday.','The 16th cost more at API rates than the previous five days combined.'],
 relationship:['Time to meet the parents.','Alex and Claude Code spent 29 of 30 days together. Time to look at shared storage.'],
 certificate:['Token Goblin','Even your follow-up questions have follow-ups. Choose a portrait for Alex.']
};
export function setupDemo(mount){
 const el=id=>document.getElementById(id);
 const dialog=el('sample-dialog'),art=el('sample-art'),next=el('sample-next');
 let deck,index=0,character=0,start,pending,focusAfter;
 const direct=()=>location.pathname.replace(/\/$/,'')===mount+'/demo';
 const mobile=matchMedia('(max-width:820px)');
 const phone=()=>mobile.matches;
 mobile.addEventListener('change',()=>{if(dialog.open&&deck)display()});
 const home=mount||'/';
 const finish=()=>{
  focusAfter=phone()?'copy-url':'copy-install';
  dialog.close();
 };
 const stepTo=i=>{
  if(i<0||i>=deck.slides.length)return;
  index=i;display();
 };
 const segments=el('sample-progress');
 function display(){
  const {id,svg}=deck.slides[index],certificate=id==='certificate';
  const markup=certificate?deck.characters[character].svg:svg;
  // Only the fixed, same-origin fictional deck is accepted. No visitor text.
  const xml=new DOMParser().parseFromString(markup,'image/svg+xml');
  if(xml.documentElement.localName!=='svg'||xml.querySelector('script,foreignObject'))throw Error('Invalid sample');
  art.dataset.slide=id;
  art.replaceChildren(document.importNode(xml.documentElement,true));
  art.setAttribute('role','img');
  art.setAttribute('aria-label',Array.from(art.querySelectorAll('text'),node=>node.textContent).join(' '));
  el('sample-count').textContent='Sample bill  ·  '+String(index+1).padStart(2,'0')+' / '+String(deck.slides.length).padStart(2,'0');
  el('sample-title').textContent=captions[id][0];
  el('sample-caption').textContent=captions[id][1];
  el('characters').hidden=!certificate;
  el('sample-star').hidden=!certificate;
  el('sample-back').disabled=index===0;
  next.textContent=certificate?(phone()?'Save the desktop link':'Get my TokenBill'):deck.slides[index+1].id==='certificate'?'Reveal Alex’s title':'Next slide';
  el('sample-jump').hidden=certificate||index===deck.slides.length-2;
  el('sample-get').hidden=certificate;
  el('sample-get').textContent=phone()?'Save desktop link':'Get my TokenBill';
  for(const [i,b] of [...segments.children].entries()){
   b.setAttribute('aria-current',i===index?'step':'false');
   b.classList.toggle('filled',i<=index);
  }
  for(const [i,b] of [...el('characters').children].entries())b.setAttribute('aria-pressed',String(i===character));
 }
 function move(step){
  if(!deck||index+step<0||index+step>=deck.slides.length)return;
  index+=step;display();
 }
 async function open(certificate){
  if(dialog.open)return;
  if(!direct())history.pushState({sample:true},'',mount+'/demo'+(certificate?'#certificate':''));
  dialog.showModal();
  dialog.scrollTop=0;
  el('sample-loading').textContent='Printing Alex’s sample bill…';
  try{
   if(!deck){
    pending?.abort();pending=new AbortController();
    const controller=pending;
    const timeout=setTimeout(()=>controller.abort(new Error('Sample timed out')),12000);
    const res=await fetch(mount+'/demo.json',{signal:pending.signal}).finally(()=>clearTimeout(timeout));
    if(!res.ok)throw Error('Unavailable');
    const data=await res.json();
    if(!dialog.open)return;
    deck=data;
    segments.replaceChildren(...deck.slides.map(({id},i)=>{
     const b=document.createElement('button');
     b.setAttribute('aria-label','Slide '+(i+1)+'. '+captions[id][0]);
     b.onclick=()=>stepTo(i);
     return b;
    }));
    el('characters').replaceChildren(...deck.characters.map((item,i)=>{
     const b=document.createElement('button'),img=new Image(48,48);
     img.src=item.image;img.alt='';b.append(img);
     b.setAttribute('aria-label','Character '+(i+1));
     b.onclick=()=>{character=i;display()};return b;
    }));
   }
   index=certificate?deck.slides.length-1:0;
   display();el('sample-loading').hidden=true;el('sample-content').hidden=false;
  }catch(error){
   if(error.name==='AbortError')return;
   el('sample-loading').textContent='Couldn’t load the sample. Close it and try again.';
  }
 }
 el('sample-open').onclick=()=>open(false);
 el('demo').onclick=()=>open(true);
 el('sample-close').onclick=()=>dialog.close();
 el('sample-back').onclick=()=>move(-1);
 el('sample-jump').onclick=()=>{index=deck.slides.length-1;display();next.focus()};
 el('sample-get').onclick=finish;
 next.onclick=()=>index<deck.slides.length-1?move(1):finish();
 dialog.onclose=()=>{
  pending?.abort();
  if(focusAfter){
   history.replaceState(null,'',home+'#start');
   el('start').scrollIntoView();
   el(focusAfter).focus({preventScroll:true});focusAfter=null;
  }else if(direct()){
   if(history.state?.sample)history.back();
   else history.replaceState(null,'',home);
  }
 };
 const sync=()=>{
  if(direct())open(location.hash==='#certificate');
  else if(dialog.open)dialog.close();
 };
 window.addEventListener('popstate',sync);
 sync();
 dialog.onkeydown=e=>{
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();move(e.key==='ArrowRight'?1:-1)}
 };
 art.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return;
  start={id:e.pointerId,x:e.clientX,y:e.clientY};
  art.setPointerCapture(e.pointerId);
 });
 art.addEventListener('pointercancel',()=>{start=null});
 art.addEventListener('pointerup',e=>{
  if(!start||start.id!==e.pointerId)return;
  const dx=e.clientX-start.x,dy=e.clientY-start.y;
  start=null;
  if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy))move(dx<0?1:-1);
 });
}
