import {createWebHandler} from '../web/app.mjs';
export function createVercelHandler(app=createWebHandler()){
 return async(req,res)=>{let url;try{url=new URL(req.url,'http://localhost');}catch{res.writeHead(400);res.end('Invalid request');return;}
  const routes=url.searchParams.getAll('__tokenbill_route'),route=routes[0];
  if(routes.length!==1||typeof route!=='string'||!/^\/[a-zA-Z0-9._/-]*$/.test(route)||route.startsWith('//')||route.split('/').includes('..')){res.writeHead(400,{'Content-Type':'text/plain'});res.end('Invalid route');return;}
  url.searchParams.delete('__tokenbill_route');const query=url.searchParams.toString();req.url=route+(query?'?'+query:'');return app(req,res);
 };
}
export default createVercelHandler();
