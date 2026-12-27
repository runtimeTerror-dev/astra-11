// Every sound by itself, in the browser of this machine:  node tools/sound/listen.mjs [port] [--quiet]
import {spawn} from 'node:child_process';import {serve} from './studio.mjs';
const s=await serve(+(process.argv.find(a=>/^\d+$/.test(a))||0)),at=s.url+'/tools/sound/listen.html';console.log('The sounds are at '+at+'\nClose this window to end it.');
if(!process.argv.includes('--quiet'))spawn(...(process.platform==='win32'?['cmd',['/c','start','',at]]:process.platform==='darwin'?['open',[at]]:['xdg-open',[at]]),{stdio:'ignore',detached:true}).on('error',()=>{});
