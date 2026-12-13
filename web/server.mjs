import http from 'node:http';
import {createWebHandler} from './app.mjs';
const server=http.createServer(createWebHandler());
server.requestTimeout=30000;server.headersTimeout=10000;
server.listen(Number(process.env.PORT||3000),process.env.HOST||'127.0.0.1',()=>console.log('TokenBill web service on port '+server.address().port));
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close());
