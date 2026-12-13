const mount=new URL('.',import.meta.url).pathname.replace(/\/$/,'');
const status=document.getElementById('status'),params=new URLSearchParams(location.search),origin=params.get('origin'),state=params.get('state');
try{
 const target=new URL(origin);if(target.protocol!=='http:'||!['127.0.0.1','localhost','[::1]'].includes(target.hostname)||target.origin!==origin||!state||state.length>100||!window.opener)throw new Error('Reopen verification from your local TokenBill report.');
 const r=await fetch(mount+'/api/config');if(!r.ok)throw new Error('Verification service is unavailable');const config=await r.json();if(!config.captchaSiteKey)throw new Error('Browser verification is not configured');
 const script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.onload=()=>{window.turnstile.render('#challenge',{sitekey:config.captchaSiteKey,callback:captchaToken=>{window.opener.postMessage({state,captchaToken},origin);status.textContent='Verified. Return to your TokenBill report and publish your selected options.';},'error-callback':()=>status.textContent='Verification failed. Reopen this check from your report.'});};script.onerror=()=>status.textContent='Could not load browser verification. Your private exports still work.';document.head.append(script);
}catch(e){status.textContent=e.message;}
