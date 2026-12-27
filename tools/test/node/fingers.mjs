// Fingers at random on Shift, the mouse button, LB and keys of their own for Double Boost, as a page gets to know them: keys as events that carry their own
// moment but come late when a picture takes long, buttons only when somebody looks. With worn contacts, repeats of the keyboard, lost releases, a pause, a
// window that comes in front, a controller that goes away, a charge that ends, the brake and the accelerator. What the fingers really did is known here, and
// from that alone it is judged, never from what fly/hands.js thinks.
//   node tools/test/node/fingers.mjs [how many] [first] [-show]
import {world} from '../lab/rig.mjs';
const args=process.argv.slice(2).filter(a=>a[0]!=='-'),N=+(args[0]||8000),S0=+(args[1]||1),show=process.argv.includes('-show'),H=world({}),{input,hand,prefs}=H,W=prefs.pad.tap;prefs.keys={over:['KeyT']};
const random=s=>{let a=s*2654435761>>>0;return ()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}};
const bad=new Map(),say=(what,s,t)=>{const l=bad.get(what)||[];l.push(s+' at '+t.toFixed(3));bad.set(what,l)},met={};const did=k=>met[k]=(met[k]||0)+1;
let clock=1;
function one(s){
 const R=random(s),pick=a=>a[Math.floor(R()*a.length)],t0=clock,kind=R(); // each hand anew, on a clock that goes on
 // ---- What the fingers do: [from, to] of every press, by finger. One hand taps in its own way.
 const worn=R()<.3,style=pick(['twice','twice','long','bursts','wild','own']),fingers=style==='own'?['KeyT']:R()<.1?['ShiftLeft','Mouse0']:[pick(['ShiftLeft','Mouse0','pad','pad'])],presses=[];
 for(const f of fingers){let t=t0+.1+R()*.3;const n=1+Math.floor(R()*6);
  for(let i=0;i<n;i++){
   const quick=()=>.04+.12*R(),len=style==='long'?.4+2*R():style==='bursts'?.15+.5*R():style==='twice'?i%2?R()<.5?quick():.4+1.5*R():quick():pick([quick(),.02+.6*R(),2*R()]),rest=style==='twice'?i%2?.5+R():.04+.1*R():style==='long'?.05+.8*R():.04+.7*R()*R();
   presses.push({f,from:t,to:t+len,gaps:[]});t+=len+rest}}
 // A worn contact lets go for 2 to 25 ms in the middle of a press, now and then.
 if(worn)for(const p of presses)for(let t=p.from+.03;t<p.to-.06;){t+=.03+R()*R()*.9;const g=.002+.023*R();if(t+g<p.to-.03)p.gaps.push([t,t+g]);t+=g}
 const last=Math.max(...presses.map(p=>p.to))+1.2,edges=[];for(const p of presses){edges.push([p.from,p.f,1,p]);for(const [a,b] of p.gaps){edges.push([a,p.f,0]);edges.push([b,p.f,1])}edges.push([p.to,p.f,0])}edges.sort((a,b)=>a[0]-b[0]);
 // ---- What else happens
 const gas=R()<.5?[t0,R()<.4?t0+R()*(last-t0):1e9]:null,stop=R()<.15?t0+R()*(last-t0):1e9,empty=R()<.15?t0+R()*(last-t0):1e9,cut=R()<.2?t0+R()*(last-t0):1e9,stalls=R()<.4?.02:0;
 // ---- The page: a loop that sometimes stands still. Between two pictures events are handed out as they come, and buttons are looked at every four ms.
 H.letGo();input.keys.clear();input.left=false;hand.down.clear();hand.go=hand.stop=0;
 const real={ShiftLeft:0,Mouse0:0,pad:0,KeyT:0};let e=0,next=t0,looked=t0,padSaw=0,dead=false,wasTwo=false,began=-9,longest=0,quiet=0,out=0,gave=false,was=t0;const jumps=[]; // quiet, out: since when the page can know that no key is held, and that the accelerator is out. gave: it saw both at once
 const at=(t,f,on)=>{if(f==='Mouse0')input.left=!!on;else if(f==='pad')on?hand.down.add('boost'):hand.down.delete('boost');else on?input.keys.add(f):input.keys.delete(f)};
 for(let t=t0;t<last;){
  const slow=R()<stalls?.05+.45*R():0,dt=slow||pick([1/165,1/82,1/60,1/40]),to=t+dt;longest=Math.max(longest,dt);
  // Everything up to now, in turn. During a stall the keys wait in a line, the button is not looked at.
  for(let u=slow?to:Math.min(to,t+.004);;u=Math.min(to,u+.004)){
   let now=0;
   while(e<edges.length&&edges[e][0]<=u){const [w,f,on]=edges[e++];real[f]=on;if(dead){continue}if(f==='pad')continue;at(w,f,on);H.handsAt(w,0);if(on&&R()<.3)H.handsAt(w+.0001,0)}
   const doubt=Math.max(0,u-looked-.012);if(slow&&real.pad!==padSaw&&!dead)jumps.push(t,u);if(!dead&&real.pad!==padSaw){padSaw=real.pad;at(u,'pad',padSaw);H.handsAt(u,doubt)}looked=u;
   if(u>=to)break;
  }
  t=to;
  // A pause, another window, the controller gone: everything is let go of, and what is still held means nothing until it is pressed anew.
  if(!dead&&t>=cut){dead=true;H.letGo();input.keys.clear();input.left=false;hand.down.clear();hand.go=0;did('cut')}
  hand.go=gas&&t<gas[1]&&!dead?1:0;hand.stop=t>=stop&&t<stop+.2&&!dead?1:0;H.handsAt(t);let b=H.controls().boost;
  if(b===2&&t>=empty&&t<empty+.5){H.overDone();b=H.controls().boost;did('empty')}
  if(H.thrust.runs&&hand.stop){H.overDone();b=H.controls().boost;did('brake')}
  // ---- Judged by what the fingers did
  if(dead){if(b)say('something goes on after a pause',s,t);continue}
  const past=presses.filter(p=>p.from<=t),now=past.filter(p=>p.to>t),blind=slow+.005,mine=past.filter(p=>p.f!=='KeyT'),own=past.filter(p=>p.f==='KeyT');
  if(now.length&&!b&&!now.every(p=>p.gaps.some(([a,z])=>a<=t&&z>=t-blind-.03)||t-p.from<blind))say('a key is held and nothing comes',s,t);
  if(now.length||!past.length||past.some(p=>p.to>t))quiet=0;else if(!quiet||slow&&fingers.includes('pad'))quiet=t;if(hand.go){out=0;if(b===2)gave=true}else out||=t;if(b!==2)gave=false;const nobody=quiet&&was-quiet>(fingers.includes('pad')?.042:.034);was=t; // the picture before could have ended it already
  if(b===2&&!wasTwo){
   // A tap and a second press of the same finger within the window of letting go, by the hand's own clock, or a press of the key of its own. A button is only known as
  // well as somebody looked: a contact that let go just when nobody looked for a while is a press more.
   const err=.005+(fingers.includes('pad')?.0045+longest:0),ok=own.length||mine.some(p=>mine.some(q=>q!==p&&q.f===p.f&&q.from>=p.to&&p.to-p.from<=.22+err&&q.from-p.to<=W+err))||jumps.length&&mine.some(p=>p.gaps.length);if(!ok)say('Double Boost without two presses',s,t);else did('double');
  }
  if(nobody&&b===1)say('boost goes on without a hand',s,t);
  if(nobody&&b===2){ // it runs: then the press that began last asked for it and was a tap, and nothing has ended it since
   const r=past.reduce((x,y)=>y.from>x.from?y:x);if(r.to-r.from>.3+.03+longest&&!(jumps.length&&r.gaps.length))say('it goes on after a long press',s,t);else did('runs');
   if(gave&&out&&t-out>.21&&gas[1]>r.to+.1)say('it goes on without the accelerator',s,t)}
  wasTwo=b===2;
 }
 // ---- True double presses must not be lost: first one short, second within the window, seen by the page with nothing between them
 clock=last+1;
}
// The other way round: a true one always comes, whatever the pictures do. Keys only: a button nobody looks at cannot be known.
function truly(s){
 const R=random(s),t0=clock,a=.03+.18*R(),r=.04+(W-.045)*R(),slow=R()<.5?.05+.45*R():0,frames=R()<.5?1/165:1/60,from=t0+R()*.3;H.letGo();input.keys.clear();hand.down.clear();const f=R()<.5?'ShiftLeft':'Mouse0',set=on=>{if(f==='Mouse0')input.left=on;else on?input.keys.add(f):input.keys.delete(f)};
 const edges=[[from,true],[from+a,false],[from+a+r,true]],begin=from+(R()-.5)*.3;let e=0,t=t0;while(t<from+1){const dt=slow&&t<=begin&&t+frames>begin?slow:frames;t+=dt;while(e<3&&edges[e][0]<=t){set(edges[e][1]);H.handsAt(edges[e++][0])}H.handsAt(t);const b=H.controls().boost;if(e===3){if(b!==2)say('a true double press was lost',s,t);did('true');break}}clock=t+2;
}
// And by controller, looked at only when a picture is drawn, down to 15 of them a second: seen down, up and down again it always comes, however slowly it was tapped.
function seen(s){
 const R=random(s+.5),t0=clock,a=.05+.13*R(),r=.05+.21*R(),fps=[15,20,25,30,40,60,165][s%7],from=t0+.2+R()*.1,edges=[[from,true],[from+a,false],[from+a+r,true]];let e=0,t=t0,was=t0,on=false,saw=0,lit=false;H.letGo();input.keys.clear();hand.down.clear();
 while(t<from+1){t+=1/fps;while(e<3&&edges[e][0]<=t)on=edges[e++][1];if(on!==hand.down.has('boost')){saw++;on?hand.down.add('boost'):hand.down.delete('boost');H.handsAt(t,Math.max(0,t-was-.012))}was=t;H.handsAt(t);if(H.controls().boost===2)lit=true}
 if(saw===3&&!lit)say('a double press on the controller was lost at '+fps+' pictures a second',s,t);else if(saw===3)did('seen');clock=t+2;
}
// Who only pumps the boost, a press of .1 to .3 s and a pause of .3 to 1 s, never has it by accident.
function pumps(s){
 const R=random(s+.25),fps=[30,60,82,165][s%4],edges=[];let t=clock,x=t+.1,e=0,was=t,on=false,k=s%2?'pad':'ShiftLeft';H.letGo();input.keys.clear();hand.down.clear();for(let i=0;i<8;i++){edges.push([x,true]);x+=.1+.2*R();edges.push([x,false]);x+=.3+.7*R()}
 while(t<x){t+=1/fps;while(e<edges.length&&edges[e][0]<=t){on=edges[e][1];if(k!=='pad'){on?input.keys.add(k):input.keys.delete(k);H.handsAt(edges[e][0])}e++}if(k==='pad'&&on!==hand.down.has('boost')){on?hand.down.add('boost'):hand.down.delete('boost');H.handsAt(t,Math.max(0,t-was-.012))}was=t;H.handsAt(t);if(H.controls().boost===2){say('Double Boost for somebody who only pumps, '+k+' at '+fps,s,t);break}}did('pumped');clock=t+2;
}
const T=Date.now();for(let s=S0;s<S0+N;s++){one(s);if(s%4===0)truly(s);if(s%4===1)seen(s);if(s%8===3)pumps(s)}
console.log(N+' hands, '+Object.entries(met).map(([k,n])=>k+' '+n).join(', ')+', '+((Date.now()-T)/1000).toFixed(1)+' s');
for(const [k,l] of bad)console.log('BAD '+k+': '+l.length+' times, '+l.slice(0,show?20:4).join('; '));
console.log(bad.size?bad.size+' rules broken':'all right');process.exit(bad.size?1:0);
