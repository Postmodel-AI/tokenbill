const captions={
 bill:['Meet Alex.','A fictional month of Claude Code and Codex, priced by the token. Alex paid $240 for subscriptions.'],
 comparison:['Same month. Two prices.','The difference is $6,960. A comparison like this assumes the same usage under either plan.'],
 menu:['The usual, please.','Claude Code accounts for $4,560 of the sample bill. Codex accounts for the other $2,640.'],
 activity:['One day off.','Claude Code was active on 29 days in November. Background agents count too.'],
 peak:['What happened on the 16th?','Alex ran up $1,110 at API rates in one day. The other days came to $210 each.'],
 relationship:['Practically married.','Alex and Claude Code spent 29 of 30 days together. Time to look at shared storage.'],
 certificate:['Token Goblin','Even your follow-up questions have follow-ups. Pick a character for Alex.']
};
export function setupDemo(mount){
 const el=id=>document.getElementById(id);
 const dialog=el('sample-dialog'),art=el('sample-art'),next=el('sample-next');
 let deck,index=0,character=0,start;
 function display(){
  const {id,svg}=deck.slides[index],certificate=id==='certificate';
  const markup=certificate?deck.characters[character].svg:svg;
  // Only the fixed, same-origin fictional deck is accepted. No visitor text.
  const xml=new DOMParser().parseFromString(markup,'image/svg+xml');
  if(xml.documentElement.localName!=='svg'||xml.querySelector('script,foreignObject'))throw Error('Invalid sample');
  art.replaceChildren(document.importNode(xml.documentElement,true));
  el('sample-count').textContent='Sample · '+(index+1)+' / '+deck.slides.length;
  el('sample-title').textContent=captions[id][0];
  el('sample-caption').textContent=captions[id][1];
  el('characters').hidden=!certificate;
  el('sample-back').disabled=index===0;
  next.textContent=certificate?(matchMedia('(max-width:820px)').matches?'Save the desktop link':'Get my TokenBill'):deck.slides[index+1].id==='certificate'?'Reveal Alex’s title':'Next slide';
  el('sample-jump').hidden=certificate||index===deck.slides.length-2;
  el('sample-progress').value=index+1;
  for(const [i,b] of [...el('characters').children].entries())b.setAttribute('aria-pressed',String(i===character));
 }
 function move(step){
  if(!deck||index+step<0||index+step>=deck.slides.length)return;
  index+=step;display();
 }
 async function open(certificate){
  if(dialog.open)return;
  dialog.showModal();
  try{
   if(!deck){
    const res=await fetch(mount+'/demo.json',{signal:AbortSignal.timeout(10000)});
    if(!res.ok)throw Error('Unavailable');
    const data=await res.json();
    if(!dialog.open)return;
    deck=data;
    el('sample-progress').max=deck.slides.length;
    el('characters').replaceChildren(...deck.characters.map((item,i)=>{
     const b=document.createElement('button'),img=new Image(48,48);
     img.src=item.image;img.alt='';b.append(img);
     b.setAttribute('aria-label','Character '+(i+1));
     b.onclick=()=>{character=i;display()};return b;
    }));
   }
   index=certificate?deck.slides.length-1:0;
   display();el('sample-loading').hidden=true;el('sample-content').hidden=false;
  }catch{
   el('sample-loading').textContent='Couldn’t load the sample. Close it and try again.';
  }
 }
 el('sample-open').onclick=()=>open(false);
 el('demo').onclick=()=>open(true);
 el('sample-close').onclick=()=>dialog.close();
 el('sample-back').onclick=()=>move(-1);
 el('sample-jump').onclick=()=>{index=deck.slides.length-1;display();next.focus()};
 next.onclick=()=>{
  if(index<deck.slides.length-1)return move(1);
  dialog.close();location.hash='start';el('start').scrollIntoView();el(matchMedia('(max-width:820px)').matches?'copy-url':'copy-install').focus({preventScroll:true});
 };
 dialog.onkeydown=e=>{
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();move(e.key==='ArrowRight'?1:-1)}
 };
 art.ontouchstart=e=>{start=e.touches[0].clientX};
 art.ontouchend=e=>{const dx=e.changedTouches[0].clientX-start;if(Math.abs(dx)>50)move(dx<0?1:-1)};
}
