// The browser speaks late about the locked mouse: it grants the lock, and lets it go, some moments after it was asked.
// Whoever leaves and comes back in between must fly, with the mouse, and whoever left must have the pointer back.
import {boot,bad,LONG,real} from '../lab/lib.mjs';
const P=await boot({muteErrors:true});P.ev('mirrorVapour=drawVapour=drawEmbers=()=>{}');await P.frame(5);
let wrong=0;const is=(what,ok)=>{if(!ok)wrong++;console.log((ok?'  ok    ':'  WRONG ')+what+(ok?'':': '+now()))};
const now=()=>P.A.flight.state+(P.ev('paused')?', paused':'')+(P.doc.lock?', mouse locked':', mouse free');
const press=k=>{P.down(k);P.up(k)};
// Milliseconds until the browser reports that the lock is gone. 0: at the next opportunity.
let late=0;const say=()=>{P.doc.lock=null;P.fire(P.document,'pointerlockchange',{})};
P.document.exitPointerLock=()=>{if(P.doc.lock)late?P.ev('setTimeout')(()=>P.doc.lock&&say(),late):P.micro.push(()=>P.doc.lock&&say())};
// The files come at the pace of the machine, and here a frame takes no time: on a busy machine 3000 of them are over before the craft is read.
const flying=async(max=3000)=>{const t=real();for(let i=0;(i<max||real()-t<LONG)&&P.A.flight.state==='load'&&!P.errors.length;i++)await P.frame();return P.A.flight.state==='fly'};
// After the first time it loads within three frames. F.wrote=false makes it take its time again.
const away=async()=>{if(P.A.flight.state!=='off')P.ev('exit')();late=0;P.lockDelay=0;await P.frame(60);P.ev('F.wrote=false')};

for(const [gap,name] of [[0,'at once'],[80,'after 80 ms'],[400,'after 400 ms']]){
 late=gap;press('Enter');await P.frame(2);press('Escape');press('Enter');await P.frame(2);
 is('Esc while it loads and Enter in the same moment, reported '+name+': it still loads',P.A.flight.state==='load'||P.A.flight.state==='fly');
 is('  and it flies, with the mouse',await flying()&&(await P.frame(40),P.A.flight.state==='fly'&&!!P.doc.lock&&!P.ev('paused')));
 await away();
}
P.lockDelay=200;press('Enter');await P.frame(2);press('Escape');await P.frame(60);
is('left before the lock was granted: the pointer is free',P.A.flight.state==='off'&&!P.doc.lock);await away();

press('Enter');await P.frame(3);if(P.A.flight.state!=='load'||!P.doc.lock)is('it loads with the mouse',false);say();await P.frame(3);
is('the browser takes the lock while it loads (Esc, or another window): it is a cancel',P.A.flight.state==='off');await away();

press('Enter');is('flies',await flying());await P.frame(5);say();await P.frame(3);
is('the browser takes the lock in flight: paused',P.A.flight.state==='fly'&&P.ev('paused')&&!P.doc.lock);
press('Escape');await P.frame(5);is('and on: the mouse is back',!P.ev('paused')&&!!P.doc.lock);
late=120;press('Escape');press('Escape');await P.frame(40);
is('paused and on in the same moment: it stays in flight, with the mouse',!P.ev('paused')&&!!P.doc.lock);
late=0;press('Escape');await P.frame(5);is('paused by the key: the pointer is free',P.ev('paused')&&!P.doc.lock);
P.lockDelay=150;press('Escape');await P.frame(1);press('Escape');await P.frame(40);
is('on and paused again before the lock was granted: the pointer is free',P.ev('paused')&&!P.doc.lock);
await away();is('left: the pointer is free',!P.doc.lock);
bad(P,'mouse');if(P.errors.length)wrong++;
console.log(wrong?wrong+' wrong':'all right');process.exit(wrong?1:0);
