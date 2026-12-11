import {Resvg} from '@resvg/resvg-js';
import {fileURLToPath} from 'node:url';
import {publicCertificate} from './public-certificate.mjs';
export function certificatePng(entry){
 const svg=publicCertificate(entry).replace(/<text /g,'<text font-family="Host Grotesk" ');
 return new Resvg(svg,{fitTo:{mode:'width',value:1080},font:{fontFiles:['regular','medium','semibold'].map(weight=>fileURLToPath(new URL('../assets/host-grotesk-'+weight+'.ttf',import.meta.url))),loadSystemFonts:false,defaultFontFamily:'Host Grotesk'}}).render().asPng();
}
