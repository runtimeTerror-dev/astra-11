// The picture of the hole from close up is there whenever the craft is, whatever has been before. The craft flies by the true numbers; without that picture the
// hole stands still on the screen while it goes on: an invisible wall. On 25 December it came only to those who were there within 20 s of its last use: later
// each of its surfaces was thrown away as soon as it had been made. So the craft has to arrive here as a player does, by a journey and a key, and never
// by abyssAt(), which makes everything at once. node tools/test/node/near.mjs
import {fly,until,bad} from '../lab/lib.mjs';
let wrong=0;const ok=(name,yes,seen)=>{if(!yes)wrong++;console.log((yes?'ok   ':'BAD  ')+name+(seen===undefined?'':'  '+seen))};
const P=await fly(),look=()=>P.ev('({r:+abyss.r.toFixed(3),sight:+abyss.sight.toFixed(3),mix:+close.mix.toFixed(2),w:close.w,ready:close.ready,rests:!!sky.rests})'),told=()=>JSON.stringify(look()),wait=s=>P.frame(Math.round(s*P.hz));
const away=async s=>{P.ev('restart(null,0,places[0])');await wait(s)};
// The journey as the player starts it, then the keys, down to r. Where the picture is not the one from here although the place is past any doubt, it is behind.
const dive=async(name,to,keys,{before}={})=>{
 P.ev(`travel(places.findIndex(p=>p.name==='${to}'))`);const s=await until(P,'!trip.on',60),r0=P.ev('hole.far/UNIT');before?.();for(const k of keys)P.down(k);
 let behind=0,whole=null,n=0,low=9;const end=30*P.hz;
 while(n++<end&&!P.errors.length){await P.frame();const x=look();if(!P.ev('abyss.on'))continue;low=Math.min(low,x.r);if(whole===null&&x.mix>=1)whole=n/P.hz;if(x.r<2.2&&!(x.mix>=1&&x.sight>=1))behind++;if(x.r<1.7)break}
 for(const k of keys)P.up(k);
 ok(name,whole!==null&&behind<.5*P.hz&&low<1.75,`${to}: there after ${s.toFixed(0)} s at r ${r0.toFixed(2)}, the picture whole ${whole===null?'NEVER':whole.toFixed(1)+' s after the key'}, ${(behind/P.hz).toFixed(1)} s behind the craft, down to r ${low.toFixed(2)}, ${told()}`);
};
await dive('the first dive of a flight','Black Hole',['ShiftLeft']);
await away(31);{const x=look();ok('far from the hole for half a minute: nothing of it lies on the card any more',!x.w&&!P.ev('!!(close.low||close.next)'),told())}
await dive('a dive after half a minute elsewhere','Disk Plane',['ShiftLeft','KeyW']);
await away(31);await dive('a dive with its gas not yet painted','Black Hole',['ShiftLeft'],{before:()=>P.ev('gas.ready=false')});
bad(P);if(P.errors.length)wrong++;
console.log(wrong?wrong+' BAD':'All right');process.exit(wrong?1:0);
