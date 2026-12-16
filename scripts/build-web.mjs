import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url))),out=path.join(root,'public');
fs.rmSync(out,{recursive:true,force:true});
fs.mkdirSync(out,{recursive:true});
// A fixed allowlist prevents backend files or environment files becoming static output.
for(const name of ['index.html','manage.html','verify.html','site.css','public.mjs','demo.mjs','manage.mjs','verify.mjs'])fs.copyFileSync(path.join(root,'web',name),path.join(out,name));
console.log('Public files prepared. API and receipt routes use the Node function.');
