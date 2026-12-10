import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import net from 'node:net';
import {fileURLToPath} from 'node:url';
test('malformed public request returns 400 and server stays alive',async t=>{const child=spawn(process.execPath,[fileURLToPath(new URL('../web/server.mjs',import.meta.url))],{env:{...process.env,PORT:'0'},stdio:['ignore','pipe','pipe']});t.after(()=>child.kill('SIGTERM'));let text='';const port=await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(new Error('Web server did not start')),5000);child.stdout.on('data',d=>{text+=d;const m=text.match(/port (\d+)/);if(m){clearTimeout(timeout);resolve(Number(m[1]));}});child.once('exit',code=>{if(code)reject(new Error('Web server exited'));});});const response=await new Promise((resolve,reject)=>{let data='';const socket=net.connect(port,'127.0.0.1',()=>socket.write('GET http://[ HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n'));socket.on('data',d=>data+=d);socket.on('end',()=>resolve(data));socket.on('error',reject);});assert.match(response,/400/);assert.equal((await fetch('http://127.0.0.1:'+port+'/')).status,200);});
