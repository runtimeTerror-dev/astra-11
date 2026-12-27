// In flight nobody may ask the card and wait for what it says: the script stands still until the card's thread is through with everything before the question, and
// while that thread builds a program that was .1 to .9 s on the player's machine. What the flight wants to know comes by post (world/ground.js): one letter in a
// picture, fetched when the thread is free. This flies everywhere, tells who asks in another way, and then flies on a card that is never through.
import {bad,fly,hole,until} from '../lab/lib.mjs';
console.warn=()=>{};
const P=await fly({w:960,h:540,quiet:true}),gl=P.ev('gl'),who=new Map;let wrong=0,letters=0,cut=0;const ok=(what,x,more='')=>{if(!x)wrong=1;console.log((x?'yes  ':'NO   ')+what+(more?' ('+more+')':''))};
const from=()=>Error().stack.split('\n').slice(3).map(l=>/^ +at (?:async )?([\w$.<>]+)/.exec(l)?.[1]).filter(Boolean).slice(0,4).join(' < ');
// What the browser knows itself, without going to the card. Where a uniform lies it asks once for each program: firsts.mjs counts that. And whoever is put
// elsewhere has everything made at once and waits for it.
const KNOWN=['GPU_DISJOINT_EXT','FRAMEBUFFER_BINDING','MAX_DRAW_BUFFERS'].map(k=>gl[k]),put=async f=>{cut=1;await f();await P.frame(3);cut=0};
for(const k of ['getBufferSubData','readPixels','getParameter','getError','finish','clientWaitSync','checkFramebufferStatus','getProgramParameter','getShaderParameter','getProgramInfoLog','getShaderInfoLog','getActiveUniform']){
 const own=k==='finish'?()=>{}:gl[k];if(!own)continue;
 gl[k]=(...a)=>{
  if(P.A.flight.state==='fly'){const w=from();if(k==='getBufferSubData'&&/takePost/.test(w))letters++;else if(!(k==='readPixels'&&(cut||typeof a[6]==='number')||k==='getParameter'&&KNOWN.includes(a[0])))who.set(k+' in '+w,(who.get(k+' in '+w)||0)+1)}
  return own(...a)};
}
const twice=async s=>{P.ev('craft.energy=100');P.down('ShiftLeft');await P.run(.07);P.up('ShiftLeft');await P.run(.09);P.down('ShiftLeft');await P.run(s);P.up('ShiftLeft')};
P.down('KeyW');await P.run(4);await twice(1.6);
for(const p of ['Open Sea','Low Orbit']){await put(()=>P.ev('restart(null,0,[...places,...sights].find(p=>p.name==='+JSON.stringify(p)+'))'));await P.run(1);await twice(1)}
await put(()=>hole(P,{r:4.2,h:.12,sight:.05}));await P.run(1);await put(()=>hole(P,{r:2.7,h:.02,phi:1.2}));await P.run(1.5);await twice(1);
P.up('KeyW');P.ev('pause(true)');await P.run(.5);P.ev('pause(false)');await P.run(.5);
ok('nobody asks the card and waits, '+letters+' letters came by post',!who.size&&letters>100,[...who].map(([k,n])=>n+'x '+k).join('; '));
// A card that has never done with the last picture when the next one begins, and later one that is three pictures behind.
const born=new Map,fence=gl.fenceSync;let late=1;gl.fenceSync=(...a)=>{const s=fence(...a);born.set(s,P.ev('F.frame'));return s};gl.getSyncParameter=s=>P.ev('F.frame')-(born.get(s)??-99)>late?gl.SIGNALED:gl.UNSIGNALED;
await put(()=>P.ev('restart(null,0,places[0])'));P.down('KeyW');
for(late of [1,3]){let most=0,old=0;for(let i=0;i<400;i++){await P.frame();most=Math.max(most,P.ev('post.jobs.length'));old=Math.max(old,...P.ev('post.jobs.map(j=>post.sent-j.born)'),0)}ok('on a card '+late+' pictures behind no answer is left lying',most<=12&&old<=9,most+' under way at most, the oldest '+old+' pictures')}
P.up('KeyW');bad(P);process.exit(wrong||P.errors.length?1:0);
