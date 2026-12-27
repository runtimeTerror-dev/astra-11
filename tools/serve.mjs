// Sends one file of a folder: right type, parts of it when asked for, nothing from outside the folder.
import fs from 'node:fs';import path from 'node:path';
const TYPES={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',json:'application/json',map:'application/json',txt:'text/plain; charset=utf-8',svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',avif:'image/avif',ktx2:'image/ktx2',hdr:'image/vnd.radiance',ogg:'audio/ogg',opus:'audio/ogg',mp3:'audio/mpeg',m4a:'audio/mp4',wav:'audio/wav',flac:'audio/flac',webm:'video/webm',mp4:'video/mp4',glb:'model/gltf-binary',gltf:'model/gltf+json',wasm:'application/wasm',woff2:'font/woff2'};
export function serveFile(root,url,q,r,more={}){
 const f=path.resolve(root,'.'+url);let st;try{st=fs.statSync(f)}catch{}
 if(!st?.isFile()||path.relative(path.resolve(root),f).startsWith('..')){r.writeHead(404,{'content-type':'text/plain'});r.end('There is no '+url);return}
 const h={'content-type':TYPES[path.extname(f).slice(1).toLowerCase()]||'application/octet-stream','accept-ranges':'bytes','cache-control':'no-store',...more},m=/^bytes=(\d*)-(\d*)$/.exec(q.headers.range||'');
 if(m&&(m[1]||m[2])){const a=m[1]?+m[1]:Math.max(0,st.size-m[2]),b=m[1]&&m[2]?Math.min(+m[2],st.size-1):st.size-1;
  if(a>b){r.writeHead(416,{'content-range':'bytes */'+st.size});r.end();return}
  r.writeHead(206,{...h,'content-range':'bytes '+a+'-'+b+'/'+st.size,'content-length':b-a+1});if(q.method==='HEAD')r.end();else fs.createReadStream(f,{start:a,end:b}).pipe(r);return}
 r.writeHead(200,{...h,'content-length':st.size});if(q.method==='HEAD')r.end();else fs.createReadStream(f).pipe(r)}
