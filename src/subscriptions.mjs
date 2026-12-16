// Inputs are private amounts, never account credentials or billing identities.
export function planTotals(plans,year,cutoff){
 if(!plans?.length)return null;
 const cents=new Map();
 for(const spec of plans){
  const match=/^(\d{1,8}(?:\.\d{1,2})?)@(0[1-9]|1[0-2])-(0[1-9]|1[0-2])$/.exec(spec);
  if(!match||+match[2]>+match[3]||year+'-'+match[3]>cutoff.slice(0,7))
   throw Error('Use --plan USD@MM-MM for paid months in this report, for example 20@01-03.');
  for(let m=+match[2];m<=+match[3];m++){
   const k=year+'-'+String(m).padStart(2,'0');
   cents.set(k,(cents.get(k)||0)+Math.round(Number(match[1])*100));
  }
 }
 const total=[...cents.values()].reduce((a,b)=>a+b,0);
 if(!Number.isSafeInteger(total))throw Error('Payment total exceeds supported precision');
 return {count:plans.length,total:total/100,months:Object.fromEntries([...cents].map(([k,v])=>[k,v/100]))};
}
