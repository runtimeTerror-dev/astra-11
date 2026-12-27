// What the tests on the whole page share: into flight, near the hole, what stands on the screen.
import {boot,clashes,outside,overlap} from './page.mjs';
export {boot,clashes,outside,overlap};
// Milliseconds of this machine. performance.now() is the page's clock here, which goes on by a sixtieth of a second with every frame, and a frame takes no time:
// a minute of it is over long before the craft has been read on a full machine.
export const real=()=>Number(process.hrtime.bigint())/1e6,LONG=15e4;
// lean: without the work for smoke that no test looks at.
export async function fly(o={}){
 const P=await boot({muteErrors:true,...o});P.T.ink.canvas.setAttribute('id','ink'); // the sheet the instruments are written on
 if(o.lean!==false)P.ev('mirrorVapour=drawVapour=drawEmbers=()=>{}');
 for(let i=0;i<5;i++)await P.frame();
 if(o.before)await o.before(P);
 P.down('Enter');P.up('Enter');let n=0;const t0=real(); // a great model takes seconds to unpack, and here a frame takes none
 while(P.A.flight.state!=='fly'&&(n<3000||real()-t0<LONG)&&!P.errors.length){await P.frame();n++}
 if(P.A.flight.state!=='fly')throw Error('no flight: '+(P.errors[0]?.err.stack||P.logs.slice(-3)));
 return P;
}
export const S=P=>P.ev('({state,paused,stage:tale.stage,T:+tale.t.toFixed(2),away:tale.away,on:abyss.on,gone:abyss.gone,r:+abyss.r.toFixed(3),slow:+abyss.slow.toFixed(3),frame:!!view.frame,hold:+view.hold.toFixed(2),holdTo:view.holdTo,lock:locked(),cursor:canvas.style.cursor,keys:[...input.keys].join(),left:input.left,right:input.right,dead:!!hurt.dead,lost:hurt.lost,course,trip:trip.on,bare:!!F.bare,y:Math.round(craft.p[1]),light:s.light,glow:s.glow,sensor:s.sensor,noway:noWay()})');
export async function until(P,cond,max=60){let n=0;const N=max*P.hz;while(n<N&&!P.ev(cond)){await P.frame();n++;if(P.errors.length>(P.known||0))break}return n/P.hz}
// Through which functions an error came: without lines and folders, which change with every edit. TRACE=1 prints them in full.
export const trail=(e,n=6)=>process.env.TRACE?String(e?.stack||e):String(e?.message||e)+' < '+(String(e?.stack||'').split('\n').filter(l=>/^ +at /.test(l)).map(l=>/^ +at (?:async )?(?:new )?([\w$.<>]+)(?: \[as \w+\])? \(/.exec(l)?.[1]).filter(x=>x&&!/^(Object|Module|process|node)\b/.test(x)).slice(0,n).join(' < ')||'?');
export const bad=(P,what='')=>{for(const e of P.errors.slice(P.known||0))console.log('  !! EXCEPTION',what,e.where,trail(e.err));P.known=P.errors.length};
export const softs=P=>[...P.softs].map(([k,v])=>v.n+'x '+v.first).join('\n   ');
export const say=P=>P.texts.filter(t=>t.a>.1).map(t=>t.t+' ['+Math.round(t.x0)+'..'+Math.round(t.x1)+' x '+Math.round(t.y0)+'..'+Math.round(t.y1)+'] a'+t.a.toFixed(2)).join('\n   ');
// Near the hole at once, as the page's own helper puts it there, and the mean gas instead of an empty read-back.
export async function hole(P,o={}){P.ev('gasHere=null');P.ev('abyssAt('+JSON.stringify(o)+')');await P.frame(2)}
