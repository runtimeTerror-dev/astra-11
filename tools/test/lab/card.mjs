// What a flight leaves on the card makes the next start quick. Three minutes later the great things have gone, and the next start makes them again.
import {bad,fly,until} from './lib.mjs';
console.warn=()=>{};
const P=await fly({w:960,h:540,lean:false,quiet:true,traceTex:true}),mb=()=>P.mb(),ok=(what,x)=>console.log((x?'yes  ':'NO   ')+what);
const again=async()=>{P.down('Enter');P.up('Enter');await until(P,"state==='fly'&&!$('ready').offsetParent",60);for(let i=0;i<60;i++)await P.frame()};
for(let i=0;i<60;i++)await P.frame();
const full=mb();P.ev('exit()');await P.run(3);const left=mb();await P.run(60);
ok('a minute after leaving all of it is still there',Math.abs(mb()-left)<1);
await again();ok('a start within the three minutes makes nothing twice',Math.abs(mb()-full)<40);
P.ev('exit()');await P.run(190);const rest=mb();ok('after three minutes more than 700 MB have gone',left-rest>700);
await again();ok('the next flight has what the first one had, and no more',Math.abs(mb()-full)<40);
P.ev('exit()');await P.run(3);ok('and it leaves as much',Math.abs(mb()-left)<40);await P.run(190);ok('which goes as well',Math.abs(mb()-rest)<5);
if(process.env.TELL)console.log({full,left,rest,now:mb()});bad(P);process.exit(0);
