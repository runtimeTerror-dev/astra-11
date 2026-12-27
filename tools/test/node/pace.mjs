// The governor against a made-up card: does it settle where it should, does it stay there, is it quick when it has to be?
// node tools/test/node/pace.mjs [-v]
import {announce,judge,ladder,measure,moved,newRule,refreshesFor,stateOf,trial,weigh} from '../../../src/render/rule.js';
import {GAS} from '../../../src/hole/steps.js';
let bad=0;const ok=(name,yes,seen)=>{if(!yes)bad++;console.log((yes?'ok   ':'BAD  ')+name+(seen===undefined?'':'  '+seen))},loud=process.argv.includes('-v');
const REF=6.0606,ROOM=2*REF;let seed=7;const luck=()=>{seed=seed*16807%2147483647;return seed/2147483647-.5};
// Costs at 2560x1600, a: what does not shrink but for the sky, b: what goes with the pixels, s: the sky, c: the clouds near by, h: the clouds from high
// up, v: smoke, g: the gas from close up. tall: a stretch where the size of the picture changes nothing.
const P={valley:{a:7.3,b:5.6,c:.3,s:1.3},coast:{a:7.4,b:6.2,c:.6,s:1.3},sea:{a:7.6,b:7.4,c:.4,s:1.3},lava:{a:7.3,b:8.4,c:.6,s:1.3},volcano:{a:7,b:8,c:.6,s:1.3},wall:{a:6.4,b:6.3,c:3.2,s:1.3},cloud:{a:6.8,b:6.3,c:3.2,s:1.3},high:{a:7,b:5,h:2.7,s:1.3},orbit:{a:6.6,b:3.4,s:1.35},near:{a:6.6,b:4.4,s:.7,g:5.4,near:true},tall:{a:13,b:.6,s:1}};
const cost=(q,s)=>q.a+(q.b+(q.c||0)*s.cloud+(q.h||0)*s.high+(q.v||0)*s.smoke)*s.scale**2+q.s*s.sky+(q.g||0)*s.gas**2;
// Flies for so many seconds. where(t): the place at that time. The card works on one picture after the other and may be one behind; a picture is shown with
// the next refresh, as many after the last as the step says at the earliest. Every third is timed, and the time is smoothed as in readClock. slack: ms the
// stopwatch shows too much, for it runs on while the card waits. page: ms the page itself needs for a picture. hitch: once in so many seconds it is late by
// five refreshes, or by o.long of them. fixed: the size was chosen. free: the detail may change; a level less costs what LESS says. jumps: a new place is
// a new place, as pace.js tells it: the page stands still for half a second, for one more all pictures are twice as dear, and the clock begins anew.
// lazy: how much more the stopwatch shows while the card has a quarter of its time left, for then it works slower.
const LESS=[1,.82,.68],Q8=[{a:4.2,b:2.7,s:0,g:6.6,near:true},{a:6.6,b:4,s:0,g:7.2,near:true},{a:8.8,b:7,c:.6,s:1.4}];
function flight(where,seconds,o={}){
 const r=o.rule||newRule(),log=[],steps=new Map,base=o.base||2,all=[];const watch={cost:0,first:[],odd:false,low:false};let t=0,now=100,ms=0,next=.5,late=0,n=0,sum=0,done=0,shown=0,behind=0,times=[],tail=0,tailLate=0,odd=o.hitch||1e9,turn=0,there=where(0),came=-9,hush=0,first=[],tell=false,read=0;
 while(t<seconds){
  const q=where(t);if(o.jumps&&q!==there){came=t;t+=.5;tell=true}there=q;const s=o.fixed?{...stateOf(r),scale:1}:stateOf(r),real=cost(q,s)*(o.free?LESS[r.less]:1)*(1+.03*luck())*(t-came<1.5?2:1);if(o.say)o.say(r,now+t,t);
  if(n++%(o.jumps&&r.step>2?2:3)===0){const seen=(real+(o.slack||0))*(1+(o.lazy||0)*Math.min(1,Math.max(0,1-real/(r.step||base)/REF)*4));if(o.jumps){const w=watch;w.cost=ms;w.first=first;weigh(w,seen,(t-read)/.036);read=t;ms=w.cost}else ms=ms?mix(ms,seen,seen>ms?.22:.10):seen}
  sum+=s.scale**2;const n_=r.step||base,want=n_%1?Math.floor(n_)+(turn^=1):n_;
  done=Math.max(done,1000*t)+real;let step=Math.max(want,Math.ceil((done-REF-1000*t)/REF-.001),Math.ceil((o.page||0)/REF));if(t>odd){odd+=o.hitch;step+=o.long||5}all.push([t,step,r.step]);
  shown++;if(step>want){behind++;late++;times.push(t)}if(t>seconds-20){tail++;if(step>want)tailLate++;steps.set(step,(steps.get(step)||0)+1)}
  t+=step*REF/1000;
  const ask=dt=>judge(r,{cost:Math.max(ms,.9*(o.page||0)),refresh:REF,base,least:o.least||1,late:dt?behind/shown:0,many:dt?behind:0,fixed:o.fixed,free:o.free,sky:1.4,deck:q.c?1:q.h?2:0,smoke:!!q.v,near:!!q.near},now+t,dt),note=did=>{if(did)log.push({t:+t.toFixed(1),did,step:r.step,less:r.less,...stateOf(r)})};
  if(!hush&&trial(r,step>want,ms,n_*REF,now+t))note(ask(0));
  if(t>=next&&tell){next=t+.5;tell=false;moved(r);hush=t+1.1}
  if(hush&&t>=next){next=t+.5;if(t>=hush){hush=ms=0;first.length=shown=behind=0}}
  if(t>=next&&(!o.jumps||first.length>7)){next=t+.5;note(ask(.5));shown=behind=0}
 }
 return {r,log,times,late:late/n,tail:tailLate/tail,pixels:sum/n,end:cost(where(seconds),stateOf(r)),state:stateOf(r),step:r.step,steps,all};
}
const mix=(a,b,t)=>a+(b-a)*t,words=l=>l.map(x=>x.t+'s '+x.did+' '+(x.did==='less'||x.did==='more'?x.less:x.step+': '+[x.sky,x.cloud,x.scale,x.high,x.smoke,x.gas].join('/'))).join(', ')||'nothing changes';
// A shorter step that does not hold is taken back at once, all else keeps its distance.
const apart=l=>Math.min(9,...l.slice(1).map((x,i)=>l[i].did==='shorter'&&(x.did==='longer'||x.did==='back')?9:x.t-l[i].t));
// How high the ladder could be stood on here in steps of two refreshes, if one knew everything. Below .68 only where that saves them.
const best=q=>ladder(!!q.near).find(s=>cost(q,s)<=ROOM),even=f=>f.tail<.02;
for(const [k,q] of Object.entries(P)){
 const f=flight(()=>q,60),b=best(q),two=flight(()=>q,60,{rule:f.r});
 ok(k.padEnd(8)+' step '+f.step+' at '+f.state.scale+(f.state.gas<1?' gas '+f.state.gas:''),even(f)&&(b?f.step===2&&f.state.scale>=b.scale-.081:f.step===3&&f.state.scale>=.96),'two refreshes could be held at '+(b?.scale||'no size')+', '+f.end.toFixed(2)+' ms, '+(100*f.tail).toFixed(1)+' % late');
 ok('         and stays there',two.log.length<=4&&two.late<.04,two.log.length+' changes in a minute, '+(100*two.late).toFixed(1)+' % late');
 if(loud)console.log('        ',words(f.log),'|',words(two.log));
 ok('         they keep their distance',apart(f.log)>=.99,apart(f.log).toFixed(1));
}
// The size that the player has chosen, full, and the detail as well: always an even step of whole refreshes
for(const [k,q] of [...Object.entries(P),['dear',{a:11,b:9,s:1.3}],['dearest',{a:14,b:16,s:1.3}]]){
 const f=flight(()=>q,60,{fixed:true}),two=flight(()=>q,120,{fixed:true,rule:f.r}),s=ladder(!!q.near,true),n=[2,3,4,5,6].find(n=>cost(q,s.at(-1))<=.97*n*REF);
 ok('size chosen: '+k.padEnd(8)+' step '+f.step,f.step===n&&even(f),'steps in its last 20 s '+[...f.steps].map(([a,b])=>b+' of '+a).join(', ')+', '+f.end.toFixed(1)+' ms');
 ok('         and stays even',two.late<.03,(100*two.late).toFixed(1)+' % late in two minutes, '+two.log.length+' changes');if(loud)console.log('        ',words(f.log),'|',words(two.log));
}
{const f=flight(t=>t<20?P.valley:t<40?P.near:P.orbit,80,{fixed:true});ok('size chosen: from the valley to the hole to orbit ends with step 2',f.step===2&&even(f),words(f.log))}
// A stopwatch that shows two and a half milliseconds too much, a page that is late by itself once in four seconds, and one that needs too long for every picture
for(const k of ['valley','orbit','cloud']){const q=P[k],b=best(q),f=flight(()=>q,90,{slack:2.5});ok(k+' with a stopwatch that shows too much: step '+f.step+' at '+f.state.scale,f.step===2&&f.state.scale>=b.scale-.121&&even(f),'could be '+b.scale+', '+(100*f.tail).toFixed(1)+' % late');if(loud)console.log('        ',words(f.log))}
{const f=flight(()=>P.valley,90,{hitch:4}),g=flight(()=>P.valley,90);ok('a page that is late by itself now and then makes nothing smaller',f.step===2&&f.state.scale>=g.state.scale-.041&&f.log.length<=g.log.length+2,'at '+f.state.scale+', '+f.log.length+' changes');if(loud)console.log('        ',words(f.log))}
{const f=flight(()=>({a:6,b:2,s:.5}),60,{page:14});ok('a page that is too slow for two refreshes gets three, and the whole picture',f.step===3&&f.state.scale===1&&f.late<.12,words(f.log)+', '+(100*f.late).toFixed(1)+' % late in the whole minute')}
// From one place to the next in a jump, size and detail chosen, as it was flown on 2026-12-25 at 2561x1601: sea 18.8 ms, 17 with one march of the clouds for
// nine pixels, volcano 16.9, before the hole 17.6 and 17.6, in its gas 17.3. Ten seconds each. What fits into three refreshes gets them within three
// seconds, whatever was before.
{const Q={sea:{a:7.6,b:6.8,c:3,s:1.4},volcano:{a:7.5,b:7.4,c:.6,s:1.4},r6:{a:5.2,b:3.7,s:1.4,g:7.3,near:true},'r2.7':{a:4.9,b:3.5,s:1.4,g:7.8,near:true},gas:{a:4.8,b:3.5,s:1.4,g:7.6,near:true},valley:{a:7.7,b:5.9,c:.4,s:1.4}},names=['sea','volcano','r6','r2.7','gas','sea','valley','gas'];
 for(const o of [{},{lazy:.08},{hitch:3.7,long:28}]){const f=flight(t=>Q[names[Math.min(7,Math.floor(t/10))]],80,{fixed:true,jumps:true,...o}),word=o.lazy?', a stopwatch that shows more when the card is idle':o.hitch?', and a hitch of 170 ms every four seconds':'';
  const at=names.map((k,i)=>{const l=f.all.filter(x=>x[0]>10*i+4.5&&x[0]<10*i+9.9),m=new Map;for(const x of l)m.set(x[2],(m.get(x[2])||0)+1);return [k,[...m].sort((a,b)=>b[1]-a[1])[0][0],l.filter(x=>x[1]>x[2]).length/l.length,m.size]});
  ok('jumps from place to place'+word,at.every(([k,n,late,sizes])=>n===3&&late<.03&&sizes===1),at.map(([k,n,late])=>k+' '+n+(late?' ('+(100*late).toFixed(0)+' %)':'')).join(', '));if(loud)console.log('        ',words(f.log))}
 // The same with the size left to the rule: it is not small for long because of a jump
 const f=flight(t=>Q[names[Math.min(7,Math.floor(t/10))]],80,{jumps:true}),sizes=names.map((k,i)=>{const l=f.log.filter(x=>x.t<10*i+9.5).at(-1);return [k,l?.step??2,l?.scale??1,ladder(!!Q[k].near).find(s=>cost(Q[k],s)<=ROOM)?.scale]});
 ok('the same with the size left to the rule',sizes.every(([k,n,s,b])=>n===2?s>=b-.121:s>=.92),sizes.map(([k,n,s,b])=>k+' '+n+' at '+s+' of '+(b||'none')).join(', '));if(loud)console.log('        ',words(f.log))}
// Before the hole a picture costs 13.5 ms for four seconds and 17.8 for the next four, and the hole's own picture comes and goes: three refreshes all the time
{const f=flight(t=>t%8<4?Q8[0]:Q8[1],120,{fixed:true}),g=flight(t=>t%8<4?Q8[0]:Q8[2],120,{fixed:true}),l=f.log.filter(x=>x.step===2&&x.did==='shorter').length;ok('a cost that comes and goes: three refreshes',f.step===3&&l<4&&f.late<.05&&g.step===3&&g.late<.05,l+' tries for two, '+(100*f.late).toFixed(1)+' and '+(100*g.late).toFixed(1)+' % late');if(loud)console.log('        ',words(f.log),'|',words(g.log))}
// The size chosen, and a picture of 13 to 16 ms in which there is far less to save than the rule believes: a try for two refreshes that cannot hold is over
// after a few late pictures, and is not repeated for long
{let worst=0,most=0,late=0,seen='';for(const whole of [12.6,13,13.5,14,14.5,15,16])for(const near of [true,false])for(const lazy of [0,.04]){
  const q=near?{a:whole-2.2,b:1.2,s:0,g:1,near:true}:{a:whole-2.6,b:1.2,c:.2,s:1.2},f=flight(()=>q,240,{fixed:true,lazy}),l=f.log.filter(x=>x.did==='shorter'&&x.step===2);
  for(const x of l)worst=Math.max(worst,f.times.filter(t=>t>=x.t-.1&&t<x.t+10).length);if(l.length>most){most=l.length;seen=whole+(near?' near':'')}late=Math.max(late,f.times.filter(t=>t>5).length/f.all.length);if(loud&&l.length)console.log('        ',whole,near,lazy,words(f.log))}
 ok('a try that cannot hold is given up at once',worst<=10&&most<=3&&late<.025,most+' tries at the most in four minutes ('+seen+'), '+worst+' late pictures in one, '+(100*late).toFixed(2)+' % late in all')}
// A single hitch, short or long, lengthens nothing and makes nothing smaller
for(const long of [5,28,150]){const f=flight(()=>({a:7.5,b:7.4,c:.6,s:1.4}),60,{fixed:true,hitch:6.3,long}),l=f.log.filter(x=>x.t>5);ok('hitches of '+Math.round(long*REF)+' ms change nothing',!l.length&&f.step===3,words(l))}
// Eight seconds on the way where nothing helps, then the valley again
{const f=flight(t=>t>30&&t<38?P.tall:P.valley,90);ok('eight seconds where nothing helps leave nothing behind',f.step===2&&f.state.scale>=.76&&even(f)&&f.log.length<10,words(f.log));
 const g=flight(()=>P.tall,300);ok('         five minutes of that: it hardly ever tries',g.log.length<=16&&g.step===3&&g.state.scale===1&&g.late<.05,g.log.length+' changes, '+(100*g.late).toFixed(1)+' % late');if(loud)console.log('        ',words(g.log))}
// A flight that begins with four seconds in which everything is done for the first time
for(const fixed of [false,true]){const f=flight(t=>t<4?{a:28,b:12,s:1.3}:P.valley,40,{fixed}),g=flight(()=>P.valley,40,{fixed}),back=f.log.find(x=>x.step===g.step&&x.t>4)?.t,near=f.log.filter(x=>x.t<7.2).at(-1).step;ok('a start that hitches'+(fixed?', size chosen':'')+': soon in step again',f.step===g.step&&near<=3&&back<14,words(f.log))}
// Three milliseconds more for an eruption, most of them smoke
for(const k of ['valley','lava','coast','wall']){const q={...P[k],a:P[k].a+.6,b:P[k].b+.4,v:3},f=flight(()=>q,60),b=best(q);ok('smoke over '+k+' step '+f.step+' at '+f.state.scale+', steps '+f.state.smoke,even(f)&&(b&&f.step===2||f.step===3&&f.state.scale>=.8),'could be '+(b?b.scale+' and '+b.smoke:'no size')+', '+f.end.toFixed(2)+' ms, '+(100*f.tail).toFixed(1)+' % late');if(loud)console.log('        ',words(f.log))}
// From place to place, twelve seconds each, with the size left to the rule and with the size chosen
for(const fixed of [false,true]){const names=Object.keys(P),f=flight(t=>P[names[Math.floor(t/12)%names.length]],264,{fixed});ok('a flight over everything'+(fixed?', size chosen':'')+': even',f.late<.06,(100*f.late).toFixed(1)+' % late, '+f.log.length+' changes in 264 s, mean pixels '+(100*f.pixels).toFixed(0)+' %');if(loud)console.log('        ',words(f.log))}
// A cost that sits exactly on the edge must not make it hunt
for(const fixed of [false,true]){let most=0,ill=0;for(let c=10.8;c<20;c+=.2){const q={a:.6*c-.6,b:.4*c-.7,s:1.3},f=flight(()=>q,120,{fixed,rule:flight(()=>q,40,{fixed}).r});most=Math.max(most,f.log.length);ill=Math.max(ill,f.late)}ok('no hunting on the edge'+(fixed?', size chosen':''),most<=6&&ill<.08,'at most '+most+' changes in two minutes, '+(100*ill).toFixed(1)+' % late')}
// Places by chance, near the hole and away from it, flown through and jumped to, with hitches: the rule never stands outside of its ladder, and hardly ever
// on a longer step than the place needs
{const rnd=(a,b)=>a+(b-a)*(luck()+.5),need=(q,fixed)=>{const l=ladder(!!q.near,fixed),mid=fixed?l.length-1:l.findLastIndex(s=>s.scale>=.68);for(let n=2;n<7;n++)if(cost(q,n===2?l.at(-1):l[mid])<=.96*n*REF)return n;return 6};
 for(const fixed of [true,false])for(const jumps of [true,false]){let over=0,all=0,fell='';
  for(let k=0;k<30&&!fell;k++){const l=[...Array(10)].map(()=>{const near=luck()>0,whole=rnd(9,26),s=rnd(.8,1.6),b=near?rnd(.12,.5):rnd(.3,.66),g=near?rnd(.35,.6):0,c=near?0:rnd(0,2),rest=whole-s-c;return {a:rest*(1-b-g),b:rest*b,c,s,g:rest*g,near}}),each=rnd(8,16);
   try{const f=flight(t=>l[Math.min(9,Math.floor(t/each))],10*each,{fixed,jumps,hitch:rnd(2,9),long:rnd(4,60)});for(const [t,,n] of f.all){const i=Math.min(9,Math.floor(t/each));if(t-i*each<7)continue;all++;if(n>need(l[i],fixed))over++}}catch(e){fell=String(e)}}
  ok('thirty flights by chance'+(fixed?', size chosen':'')+(jumps?', jumping':''),!fell&&over<.07*all,fell||'longer than needed for '+(100*over/all).toFixed(1)+' % of the pictures from 7 s on')}}
// Away from the hole, and to it, in the middle of a try for fewer refreshes that fails: its rung was one of another ladder
{let fell='',n=0;const near=(a,b,g)=>({a,b,s:1.4,g,near:true}),away=(a,b)=>({a,b,c:.6,s:1.4}),l=[[near(3.22,9.48,7.44),near(1.49,4.41,3.46),away(8.02,10.24)],[near(6.83,4.02,9.55),near(2.83,1.66,3.95),away(8.04,14.89)],[near(9.72,2.18,8.7),near(4.63,1.04,4.15),away(9.39,7.31)]];
 for(const [q,z,o] of [...l,...l.map(x=>x.toReversed())])for(let at=5;at<30;at+=.13)try{flight(t=>t<4?q:t<at?z:o,at+12,{fixed:true});n++}catch(e){fell=at.toFixed(1)+' s: '+e}
 ok('the hole comes or goes in the middle of a try',!fell,fell||n+' flights')}
// Much room: every refresh, and back when it does not hold
{const f=flight(t=>t<20||t>40?{a:2,b:1.5,s:.5}:P.orbit,60);ok('a cheap place gets every refresh, a dear one two again',f.step===1&&f.log.some(x=>x.step===2),words(f.log))}
{const f=flight(()=>({a:2,b:1.5,s:.5}),30,{base:5,least:5});ok('who asks for thirty a second gets no more',f.step===5&&!f.log.length)}
{const f=flight(()=>({a:9,b:4,s:1.3}),40,{base:2.5,least:2.5});ok('two and three in turn hold what does not fit into two',f.step===2.5&&f.state.scale>=.96&&even(f),words(f.log))}
// The clock: what a flight begins with, one odd picture, two of them
{const w={cost:0,first:[],odd:false};for(const ms of [90,38,11,10,10.4,10.2,10,10.3])weigh(w,ms);ok('the first pictures of a flight do not count',w.cost<10.5,w.cost.toFixed(1)+' ms');
 weigh(w,180);const one=w.cost;for(let i=0;i<5;i++)weigh(w,10);weigh(w,30);weigh(w,30);weigh(w,30);const three=w.cost;for(let i=0;i<12;i++)weigh(w,30);ok('one odd picture changes nothing, three dear ones little, and what lasts is there at once',one<10.5&&three>12&&three<14&&w.cost>26,[one,three,w.cost].map(x=>x.toFixed(1)).join(', ')+' ms')}
// Announced, a blast finds the picture small already. Not announced, it is late for a while
{const base=P.valley,bang={...base,a:base.a+.3,b:base.b+1,v:1},where=t=>t>30&&t<42?bang:base,warned=flight(where,60,{say:(r,now,t)=>{if(t>29.4&&t<42)announce(r,'blast',2.3,now)}}),blind=flight(where,60),from=f=>f.times.filter(t=>t>30&&t<34).length;
 ok('an announced blast: fewer late pictures',from(warned)<.6*from(blind),from(warned)+' late in its first four seconds, without a word '+from(blind));ok('         and back to where it was',warned.step===2&&warned.state.scale>=flight(()=>base,60).state.scale-.041,'at '+warned.state.scale);if(loud)console.log('        ',words(warned.log),'\n         blind',words(blind.log));
 ok('         nothing of it is left',!warned.r.loads.size)}
// Nothing of the gas before the scale has reached .76, nothing of the scale before sky and clouds
{const l=ladder(true),f=k=>l.findIndex(s=>s[k]<1);ok('the hole and the sky do not give way first',l[f('gas')].scale<=.76&&l[f('scale')].cloud<1&&l[f('scale')].sky===.8,l.length+' rungs, rays '+[...new Set(l.map(s=>s.gas))].join(' '));ok('         the gas has the steps of hole/steps.js',[...new Set(l.map(s=>s.gas))].join()===GAS.steps.join());ok('         no sizes on the ladder of a size that was chosen',ladder(true,true).every(s=>s.scale===1))}
// The display: what the browser does while the card is at its limit is not another display, another display is
{const w={refresh:16.7,gaps:[],cost:0},go=(l,n)=>{for(let i=0;i<n;i++)measure(w,l[i%l.length]+.05*luck())};go([REF],100);const a=w.refresh;w.cost=15.5;go([2*REF,3*REF,2*REF],900);const b=w.refresh;go([3*REF],300);const c=w.refresh;w.cost=9;go([16.67],100);const d=w.refresh;go([REF],100);const e=w.refresh;w.cost=2;go([2*REF],100);
 ok('the refresh of the display is not taken for longer while the card is busy',[a,b,c,e].every(x=>Math.abs(x-REF)<.05)&&Math.abs(d-16.67)<.05&&Math.abs(w.refresh-2*REF)<.05,[a,b,c,d,e,w.refresh].map(x=>x.toFixed(2)).join(' '))}
// Sixty is sixty: never fewer than asked for, and two and three refreshes in turn where that fits
for(const [hz,want] of [[165,2.5],[144,2],[120,2],[100,1.5],[90,1.5],[60,1],[75,1],[240,4],[59.94,1],[164.8,2.5]]){const n=refreshesFor(60,1000/hz);ok('60 a second on '+hz+' Hz',n===want,(hz/n).toFixed(1)+' FPS')}
for(const [hz,want] of [[165,2],[144,2],[120,2],[60,1],[75,1],[240,4],[59.94,1]]){const n=refreshesFor(58,1000/hz,false);ok('even pictures on '+hz+' Hz',n===want,(hz/n).toFixed(1)+' FPS')}
// The detail, where nobody has chosen it: it goes when even a step of three refreshes does not hold with the least of the sizes, and comes back
const told=l=>words(l.filter(x=>x.did==='less'||x.did==='more')),busy={a:16,b:26,s:1}; // 43 ms, and 29 at .68
{const f=flight(t=>t<40?busy:P.valley,240,{free:true});ok('detail: a card that is far too slow for 40 s takes it down, and all is back',f.log.some(x=>x.less===2)&&f.r.less===0&&f.step===2,told(f.log));if(loud)console.log('        ',words(f.log))}
{const f=flight(t=>t>10&&t<19?busy:P.valley,60,{free:true});ok('        another program for nine seconds takes none',!told(f.log).includes('less')&&f.step===2,words(f.log))}
{const q={a:14,b:22,s:1},f=flight(()=>q,1200,{free:true});ok('        a card that cannot do it stays with less and does not go to and fro',f.r.less>0&&f.log.filter(x=>x.did==='less'||x.did==='more').length<=5&&f.late<.05,told(f.log)+', '+(100*f.late).toFixed(1)+' % late, step '+f.step)}
{let most=0,worst='';for(let b=6;b<50;b+=2){const f=flight(()=>({a:8,b,s:1}),900,{free:true}),l=f.log.filter(x=>x.did==='less'||x.did==='more');if(l.length>most){most=l.length;worst='b '+b+': '+told(f.log)}}ok('        whatever a place costs: at most five changes in a quarter of an hour',most<=5,most+', '+worst)}
{const f=flight(t=>t<60?busy:{a:6,b:3,s:1},240,{free:true,fixed:true});ok('        with a size that was chosen it comes back as well',f.r.less===0&&f.step===2,words(f.log))}
console.log(bad?bad+' BAD':'All right');process.exit(bad?1:0);
