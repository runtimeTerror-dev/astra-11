// Is every stage of a system asked, in the right order, with the card in the state it promises? A probe that takes part in all of them flies along.
// node tools/test/stages.mjs
import {open,takeoff,done,launch} from './browser.mjs';
const c=await open({w:1280,h:720,early:`addEventListener('DOMContentLoaded',()=>{})`});let bad=0;
const say=(ok,what)=>{if(!ok)bad++;console.log(ok?'  ok ':'  BAD',what)};
try{
 await c.ev(`(()=>{const T=A.flight.T,gl=A.gl,seen=window.seen={},log=window.log=[],note=(k,x)=>{seen[k]=(seen[k]||0)+1;if(log.length<400)log.push(k+(x||''));if(k==='detail')window.told=x},fb=()=>{const f=gl.getParameter(gl.FRAMEBUFFER_BINDING),F=T.F,names=Object.entries({spotZ:F.spotZ,under:F.under,litZ:F.litZ,underZ:F.underZ,bend:F.bend}).find(([k,t])=>t&&t.f===f);return f===T.vapour.both?'both':names?names[0]:f?'other':'screen'};
  const where=window.where={},put=(k,e)=>{(where[k]??=new Set).add(fb()+((k==='volume'?e.flip<0:e?.flip)?' flip':''))};
  T.add({name:'probe',order:3,far:(c,flip)=>400,assets:['test/hello.txt'],jobs:()=>({probe:T.flatJob('void main(){frag=vec4(.01);}')}),
   ready(P,got){note('ready');window.got=new TextDecoder().decode(got.get('test/hello.txt'));window.prog=!!P.probe},
   size(w,h,iw,ih){note('size');window.sized=[w,h,iw,ih]},free(){note('free')},detail(n,k){note('detail',n+k)},reset(w){note('reset')},tick(dt,q,c){note('tick')},
   force(c,dt,out){note('force');if(window.kick){out.a[0]+=12;out.turn[2]+=20}},load(out,dt){note('load');if(window.hits){out.hits.push(...window.hits);window.hits=null}},event(e){note('event');(window.evs??=new Set).add(e.type)},hear(h){note('hear');h.probe=1},
   before(c,e){note('before')},lit(c,e){note('lit');put('lit',e)},volume(c,e){note('volume');put('volume',e)},glow(c,e){note('glow');put('glow',e)},bend(c,e){note('bend');put('bend',e)},after(c,e){note('after');put('after',e)},
   settings:[{label:'Probe switch',get:()=>1,set:v=>{window.sw=v}},{label:'Probe list',of:[[0,'None'],[1,'Some']],get:()=>1,set:v=>{window.li=v}}]});T.part('probe','Probe');
  // Two densities in one march: a ball of black smoke before the lens, and one that glows inside it. fog: where they are, or nowhere.
  const at=(c,p)=>[p[0]-c.eye[0],p[1],p[2]-c.eye[2],40],ball=()=>window.fog?{p:window.fog,r:42}:null;
  T.add({name:'probefog',order:1,density:'uniform vec4 probefogAt;uniform sampler2DArray probefogMap;void probefog(vec3 q,float t,inout float thick,inout vec3 glow,inout float ash){float r=length(q-probefogAt.xyz);room=max(r-40.,4.);thick=r<40.?.2+texelFetch(probefogMap,ivec3(0),0).r:0.;ash=1.;go=vec3(0.,9.,0.);}',bounds:ball,vars:c=>({probefogAt:at(c,window.fog||[0,0,0])}),maps:()=>({probefogMap:undefined})});
  T.add({name:'probeglow',order:2,density:'uniform vec4 probeglowAt;void probeglow(vec3 q,float t,inout float thick,inout vec3 glow,inout float ash){float r=length(q-probeglowAt.xyz);if(r<40.){thick=.05;glow=vec3(0.,3.,0.)*thick;}}',bounds:ball,vars:c=>({probeglowAt:at(c,window.fog||[0,0,0])})});
  // One that a program of its own would draw, high up between the disk and all that is in view.
  T.add({name:'probecloud',order:3,unseen:true,density:'uniform vec4 probecloudAt;void probecloud(vec3 q,float t,inout float thick,inout vec3 glow,inout float ash){float r=length(q-probecloudAt.xyz);room=max(r-900.,20.);if(r<900.){thick=.02;room=200.;}}',bounds:()=>window.over?{p:window.over,r:900}:null,vars:c=>({probecloudAt:at(c,window.over||[0,0,0])})})})()`);
 if(!await takeoff(c))throw Error('no flight');
 // The pictures drawn while the page loads do not count: there a stage may find something made for the first time still bound.
 await c.ev("for(const k in where)where[k].clear()");
 await c.sleep(2500);
 say(await c.ev('window.got')==='hello asset','an asset is there before ready');say(await c.ev('window.prog'),'its program is built');
 const seen=JSON.parse(await c.ev('JSON.stringify(seen)'));for(const k of ['ready','size','reset','tick','force','load','event','hear','before','lit','volume','glow','bend','after'])say(seen[k]>0,k+' '+(seen[k]||0));
 say(await c.ev("String(sized)===String(['w','h','iw','ih'].map(k=>A.flight.T.F[k]))"),'size tells how large the picture is');say(Math.abs(seen.tick-seen.after)<2,'as many ticks as pictures');
 const where=JSON.parse(await c.ev('JSON.stringify(Object.fromEntries(Object.entries(where).map(([k,s])=>[k,[...s]])))'));console.log('  drawn into',JSON.stringify(where));
 say(where.lit.join()==='under','lit goes over the land');say(where.volume.includes('both')&&where.volume.every(x=>/^both( flip)?$/.test(x)),'volume goes into the images of the smoke');say(where.glow.includes('litZ'),'glow goes into the lit picture');say(where.bend.join()==='bend','bend goes into the hot air');say(where.after.length===1&&where.after[0]!=='screen','after goes over the finished picture');
 const order=await c.ev(`(()=>{const l=[...log].filter(k=>/^(tick|before|lit|volume|glow|bend|after)$/.test(k)),i=l.indexOf('after'),j=l.indexOf('after',i+1);return l.slice(i+1,j+1).filter((k,n,a)=>k!==a[n-1]).join(' ')})()`);console.log('  one picture:',order);
 say(/^tick before lit (volume )?(glow volume |volume )?.*glow bend after$/.test(order),'in this order');
 // The march of densities: nothing while they are nowhere, then a ball that hides what is behind it, glows and moves on the screen.
 // The nearest land in view: there the shadow has to lie, whatever the place shows in the middle.
 const land=`(g,v)=>{let at=[v.w>>1,4],near=1e18;for(let j=1;j<18;j++)for(let i=1;i<32;i++){const x=Math.round(v.w*i/32),y=Math.round(v.h*j/18),s=g(T.F.spotZ,2*x,2*y),r=s[0]*s[0]+s[2]*s[2];if(s[3]>0&&r<near){near=r;at=[x,y]}}return at}`;
 // The watch over the pace sets the count of marches to zero whenever it has looked at it, so it is counted beside it.
 await c.ev("(()=>{const V=A.flight.T.volumes;let v=V.shown;window.marched=0;Object.defineProperty(V,'shown',{get:()=>v,set:x=>{if(x>v)marched+=x-v;v=x}})})()");
 const fog=()=>c.ev(`(async()=>{const T=A.flight.T,gl=A.gl,v=T.vapour,a=marched,land=${land};await new Promise(r=>setTimeout(r,500));const g=(t,x,y)=>{const o=new Float32Array(4);gl.bindFramebuffer(gl.FRAMEBUFFER,t.f);gl.readPixels(x,y,1,1,gl.RGBA,gl.FLOAT,o);return [...o]};
  return JSON.stringify({drawn:marched-a,mid:g(v.soft,v.w>>1,v.h>>1),low:g(v.soft,...land(g,v)),where:g(v.where,v.w>>1,v.h>>1),rim:g(v.soft,4,v.h-4)})})()`).then(JSON.parse);
 const none=await fog();await c.ev(`(()=>{const T=A.flight.T,k=T.view,F=k.axes[2];window.fog=[0,1,2].map(i=>k.p[i]+F[i]*160)})()`);const some=await fog();await c.ev('window.fog=null');
 const cells=await c.ev('(()=>{const V=A.flight.T.volumes;return !!V.now&&V.now.mask===3})()');
 await c.ev(`(()=>{const T=A.flight.T,k=T.view,S=T.air.sunDir;window.over=[0,1,2].map(i=>k.p[i]+S[i]*2600)})()`);const dim=await fog();await c.ev('window.over=null');
 say(cells,'the cells of light hold both');say(dim.drawn===0&&dim.low[3]>none.low[3]+.3&&dim.low[1]<.3,'what another program draws is not marched ('+dim.drawn+') and its shadow lies on the ground, '+[none,dim].map(o=>o.low.map(x=>x.toFixed(2))).join(' then '));
 say(none.drawn===0,'no march without smoke');say(some.drawn>0,'a march with it');say(some.mid[3]>.97&&some.mid[1]>.2,'the ball hides the land and glows, '+some.mid.map(x=>x.toFixed(2)));say(Math.abs(some.where[2])>1e-5,'it moves on the screen, '+some.where.map(x=>x.toFixed(4)));say(some.rim[3]===none.rim[3]||some.rim[3]<.5,'and stays within its bounds');
 // Squares, render/tiles.js: one moment drawn on all of the picture, on the squares, and on all of it again, compared before the past is mixed in.
 const square=JSON.parse(await c.ev(`(async()=>{const T=A.flight.T,gl=A.gl,F=T.F,L=T.of['ui/flight.js'].flight,tick=L.tick,q=T.of['fly/sim.js'].pose(1);L.tick=()=>{};
  const take=off=>{T.tiles.off=off;for(let i=0;i<12;i++){F.frame=4800+i;T.render(q,0)}const o=new Uint16Array(4*F.iw*F.ih);gl.bindFramebuffer(gl.FRAMEBUFFER,F.lit.f);gl.readPixels(0,0,F.iw,F.ih,gl.RGBA,gl.HALF_FLOAT,o);return [o,T.tiles.on]};
  for(let i=0;i<40;i++)T.render(q,0);const [a,x]=take(true),[b,y]=take(false),[d,z]=take(true);T.tiles.off=false;L.tick=tick;
  // Halves lie in order, 40 steps are some three hundredths. What is darker than a hundredth nobody sees.
  const far=(p,q)=>{let n=0;for(let i=0;i<p.length;i+=4)for(let k=0;k<3;k++)if(Math.max(p[i+k],q[i+k])>8480&&Math.abs(p[i+k]-q[i+k])>40){n++;break}return n};
  return JSON.stringify({on:[x,y,z],off:far(a,b),noise:far(a,d),of:F.iw*F.ih})})()`));
 say(square.on.join()==='false,true,false'&&square.off<=square.noise+square.of*1e-4,'on squares it is the same picture: '+square.off+' of '+square.of+' pixels differ, '+square.noise+' by themselves');
 const p0=await c.ev('A.flight.T.craft.p[0]');await c.ev('window.kick=1');await c.sleep(500);const p1=await c.ev('A.flight.T.craft.p[0]'),rock=await c.ev('A.flight.T.craft.rock[2]');await c.ev('window.kick=0');
 say(Math.abs(p1-p0)>.2,'a force moves it, '+(p1-p0).toFixed(2)+' m');say(Math.abs(rock)>.1,'a turn rocks it, '+rock.toFixed(2)+' rad');await c.sleep(1500);say(Math.abs(await c.ev('A.flight.T.craft.rock[2]'))<.03,'and it swings back');
 await c.ev('window.hits=[{at:[2.4,.1,-1],v:[0,-4,-120],mass:12,heat:1400,size:.4}]');await c.sleep(400);
 console.log('  struck:',await c.ev(`(()=>{const h=A.flight.T.hurt;return JSON.stringify({loose:h.parts.filter(p=>p.loose>.01).length,most:+Math.max(...h.parts.map(p=>p.loose)).toFixed(3),shield:+h.shield.toFixed(2),lost:h.lost,whole:+h.whole.toFixed(2)})})()`));
 await c.ev('window.hits=Array.from({length:14},(_,i)=>({at:[2.2+.1*i,.1,-1.2],v:[0,-10,-260],mass:60,heat:1500,size:.6}))');await c.sleep(1800);
 console.log('  struck hard:',await c.ev(`(()=>{const h=A.flight.T.hurt;return JSON.stringify({loose:h.parts.filter(p=>p.loose>.01).length,shield:+h.shield.toFixed(2),lost:h.lost,whole:+h.whole.toFixed(2),bodies:h.bodies.length,power:+A.flight.T.abyss.power.toFixed(2),frame:+h.frame.toFixed(2)})})()`));
 say(await c.ev('A.flight.T.hurt.lost')>0,'what is struck hard comes off');
 await c.shot('.test/stages_hurt.jpg',93);
 await c.ev('A.flight.T.pause(true)');await c.sleep(400);await c.shot('.test/stages_menu.jpg',93);
 say(await c.ev("document.querySelectorAll('#own select').length")===1&&await c.ev("[...document.querySelectorAll('#own label')].some(l=>l.textContent.includes('Probe switch'))"),'the menu shows its rows');
 await c.ev("(()=>{const e=document.getElementById('f_detail');e.value='1';e.onchange()})()");say(await c.ev('window.told')==='probe0','detail tells the parts');say(await c.ev("A.flight.T.level('probe')")===0,'and level follows');await c.ev("(()=>{const e=document.getElementById('f_detail');e.value='0';e.onchange()})()");
 await c.ev('A.flight.T.pause(false)');await c.sleep(300);
 const sizes=await c.ev('seen.size');await c.ev('A.flight.exit()');await c.sleep(1500);say(await c.ev('seen.free')===1,'free when the flight ends');
 await takeoff(c);await c.sleep(1200);say(await c.ev('seen.size')>sizes,'size again at the next start');say(await c.ev('seen.ready')===1,'ready only once');
 say(await c.ev('A.gl.getError()')===0,'no error on the card');
}catch(e){bad++;console.log(String(e.stack||e).slice(0,3000))}
console.log(bad?bad+' BAD':'All right');process.exitCode=bad?1:0;
console.log(c.logs.slice(0,14).join('\n').slice(0,3000));await c.close();process.exit(bad?1:0);
