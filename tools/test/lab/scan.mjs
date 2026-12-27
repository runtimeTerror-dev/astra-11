import {fly,bad,hole,clashes,outside,overlap} from './lib.mjs';
// Every frame of whole stories: words over words, words off the screen, words over the button.
const [w,h,dpr,mode]=[+process.argv[2],+process.argv[3],+process.argv[4]||1,process.argv[5]||'plain'];
const P=await fly({w,h,dpr,hz:20});
const seen=new Map(),norm=t=>t.replace(/[\d.,:×]+/g,'#');let phase='';
const note=(k,x)=>{const v=seen.get(k);if(v){v.n++;v.last=P.time}else seen.set(k,{n:1,x,phase,t:P.time})};
const look=()=>{
 for(const [a,b] of clashes(P,.2)){const o=[Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0),Math.min(a.y1,b.y1)-Math.max(a.y0,b.y0)];if(o[0]<2||o[1]<2)continue;note('OVER  "'+norm(a.t)+'" | "'+norm(b.t)+'"',norm(a.t)+' ['+[a.x0,a.x1,a.y0,a.y1].map(Math.round)+'] a'+a.a.toFixed(2)+'  |  '+norm(b.t)+' ['+[b.x0,b.x1,b.y0,b.y1].map(Math.round)+'] a'+b.a.toFixed(2)+'  by '+o.map(x=>x.toFixed(0)))}
 for(const a of outside(P,.2))note('OUT   "'+norm(a.t)+'"',norm(a.t)+' ['+[a.x0,a.x1,a.y0,a.y1].map(Math.round)+']');
 const k=P.$('flight').children.find(e=>e.tagName==='BUTTON');
 if(k&&k.style.display!=='none'){const W=230,b=k.style.left==='50%'?{x0:w/2-W/2,x1:w/2+W/2}:{x0:parseFloat(k.style.left),x1:parseFloat(k.style.left)+W},bot=h-parseFloat(k.style.bottom);Object.assign(b,{y0:bot-38,y1:bot});for(const a of P.texts)if(a.a>.2&&overlap(a,b))note('BUTTON over "'+norm(a.t)+'"',norm(a.t)+' ['+[a.x0,a.x1,a.y0,a.y1].map(Math.round)+'] button ['+[b.x0,b.x1,b.y0,b.y1].map(Math.round)+']');if(b.x1>w||b.y1>h||b.x0<0)note('BUTTON off the screen',JSON.stringify(b))}
};
const go=async(cond,max)=>{let n=0;while(n<max*P.hz&&!P.ev(cond)){await P.frame();look();n++;if(P.errors.length){bad(P,phase);break}}};
const fresh=async()=>{P.ev('restart(null,0,places[0])');await P.frame(5)};
if(mode==='course'){phase='start of a course';P.ev('setCourse(1)');await go('false',7)}
else{phase='Nox';await go('false',6)}
for(const [r,hh,way,free,what] of [[2.2,.08,[0,.2,-.1],false,'over the disk'],[1.2,.02,[0,.5,-.5],false,'in the gas'],[.7,.05,[0,0,-.6],true,'falling, engines off'],[1.6,-.3,[0,-.3,-.9],true,'falling from below, against the gas']]){
 await fresh();phase=what;await hole(P,{r,h:hh,phi:1.2,way});if(mode==='course')P.ev('chooseCourse(1);raceTime=61.234;gateAt=3');if(free)P.ev('engineSwitch()');
 if(!free){P.down('KeyW');await go('false',5);P.up('KeyW');P.down('KeyX');await go('false',4);P.up('KeyX');P.down('ShiftLeft');await go('false',14);P.up('ShiftLeft');if(mode==='trip'){P.ev('travel(5)');phase=what+', on a trip';await go('false',5)}}
 else{await go('abyss.gone||tale.stage!=="fly"',40);phase=what+', inside or broken';await go('tale.stage==="last"',30);phase=what+', the end';await go('tale.stage==="far"',9);phase=what+', far view';await go('false',22)}
}
await fresh();phase='hulk that falls';await hole(P,{r:1.4,h:.05,phi:1.2,way:[0,.2,-.4]});P.ev('lost.push({type:"end",by:"gas"});hurt.dead=true');await go('tale.stage!=="hulk"',25);phase='far after a hulk';await go('tale.stage==="far"',12);await go('false',20);
await fresh();phase='hulk in orbit';await hole(P,{r:3.4,h:.05,phi:1.2,way:[0,.55,0]});P.ev('lost.push({type:"end",by:"gas"});hurt.dead=true');await go('false',9);
await fresh();phase='hulk that drifts away';await hole(P,{r:3.4,h:.05,phi:1.2,way:[0,.0,.9]});P.ev('lost.push({type:"end",by:"gas"});hurt.dead=true');await go('false',9);
console.log('#### '+w+' x '+h+' '+mode+', '+seen.size+' kinds');
for(const [k,v] of [...seen].sort((a,b)=>b[1].n-a[1].n).slice(0,40))console.log((v.n/P.hz).toFixed(1)+' s  '+k+'\n        '+v.phase+': '+v.x);
bad(P);process.exit(0);
