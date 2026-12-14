import {createWebHandler} from '../web/app.mjs';
// The mounted site supplies a dedicated, runtime-only TokenBill connection.
function deploymentApp(){
 const config=process.env.TOKENBILL_BOARD_CONFIG;
 if(!config)return createWebHandler();
 const {url,publicKey,gateway,rateKey,publicBase}=JSON.parse(config);
 return createWebHandler(undefined,{env:{
  SUPABASE_URL:url,SUPABASE_ANON_KEY:publicKey,
  TOKENBILL_GATEWAY_KEY:gateway,TOKENBILL_RATE_LIMIT_KEY:rateKey,
  TOKENBILL_BASE_URL:publicBase
 },trustProxy:true});
}
export function createVercelHandler(app=deploymentApp()){
 return async(req,res)=>{let url;try{url=new URL(req.url,'http://localhost');}catch{res.writeHead(400);res.end('Invalid request');return;}
  const routes=url.searchParams.getAll('__tokenbill_route'),route=routes[0];
  if(routes.length!==1||typeof route!=='string'||!/^\/[a-zA-Z0-9._/-]*$/.test(route)||route.startsWith('//')||route.split('/').includes('..')){res.writeHead(400,{'Content-Type':'text/plain'});res.end('Invalid route');return;}
  url.searchParams.delete('__tokenbill_route');const query=url.searchParams.toString();req.url=route+(query?'?'+query:'');return app(req,res);
 };
}
export default createVercelHandler();
