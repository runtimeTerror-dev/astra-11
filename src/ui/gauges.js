// Instruments near the hole, the words, and the end of a flight into it.
//
// Below left is the craft, below right the place, above left the clocks. Each shows itself only
// while it has something to say. They run on the craft's electrics and fail with them. The story
// goes by the state of the craft, once for each craft. It ends where the calculation ends. What
// is left then is the light the craft sent out before it was through, as it arrives far away.
import {inv3,mix,smooth} from '../base/maths.js';
import {SLANT} from '../base/planet.js';
import {clamp,PI,views} from '../page/observatory.js';
import {craftKit} from '../craft/craft.js';
import {hurt,shape} from '../craft/state.js';
import {skyFrame} from '../fly/camera.js';
import {course,courses} from '../fly/course.js';
import {places} from '../fly/places.js';
import {clockNow} from '../fly/sim.js';
import {craft,view} from '../fly/state.js';
import {trip} from '../fly/trip.js';
import {diskEdge,diskTop,FOUR,gasMean,TWICE} from '../hole/abyss.js';
import {kerr} from '../hole/kerr.js';
import {abyss} from '../hole/state.js';
import {iris} from '../render/resolve.js';
import {F} from '../render/targets.js';
import {hole} from '../sky/turn.js';
import {state,title,titleAt,titleSmall} from './flight.js';
import {hud,hudH,hudW,ink,mono,onGlass,onScreen,text,tone,word} from './hud.js';
import {letters,sign} from './prompts.js';
import {core,FAR,km,much,one,part,pc,scale,soon,timeOf,watch} from './instruments.js';
import {about,cap,key} from './story.js';
import {gauges as G,T} from './tale.js';

// ---- Drawing ----
// What failing electrics do to a display: it stutters, its figures are wrong for a moment, and one after
// the other stays dark. The number is what current each still works with.
const STAY={far:.80,sent:.74,tide:.66,coat:.60,plasma:.55,hull:.50,body:.48,frame:.46,elec:.42,shield:.38,hold:.34,wind:.30,plan:.26,ladder:.22,slow:.18,speed:.14,place:.09,own:-1},IDS=Object.keys(STAY);
const noise=(n,rate)=>{const x=Math.sin(Math.floor(clockNow*rate)*12.9898+n*78.233)*43758.5453;return x-Math.floor(x)};
function lit_(id){
 const e=hurt.electric,d=STAY[id],n=IDS.indexOf(id)+1;
 if(e<d||T.stage==='hulk'&&d>0){const s=clockNow-(G.dark[id]??=clockNow);return s<1.1&&noise(n,17)>.45+.4*s?.75:0}
 delete G.dark[id];return noise(n,15)<G.sick*(.18+.55*smooth(.35,0,e-d))?.22:1;
}
const wrong=(id,t)=>{const n=IDS.indexOf(id)+31;if(id==='own'||noise(n,8)>=.42*Math.max(G.sick,id==='place'?.8*G.blur:0)**1.5)return t+'';let i=0;return String(t).replace(/\d/g,c=>++i>1&&noise(n+i,8)<.6?Math.floor(10*noise(n+i*3.7,8)):c)};
// Where the picture behind them is bright the instruments get a soft shade, as a lens has toward its corners.
let cloud_=null;
function cloud(){
 if(cloud_)return cloud_;const n=96,c=cloud_=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d'),d=g.createImageData(n,n);
 for(let i=0;i<n*n;i++){const u=Math.abs((i%n+.5)/n*2-1),v=Math.abs(((i/n|0)+.5)/n*2-1);d.data[4*i+3]=255*(1-smooth(.12,1,(u**2.6+v**2.6)**(1/2.6)))}
 g.putImageData(d,0,0);return c;
}
function behind(x0,y0,x1,y1){
 const m=iris.map,X=x=>clamp(Math.floor(x/hudW*8),0,7),Y=y=>clamp(Math.floor((1-y/hudH)*6),0,5);if(!m)return .2;
 let a=0,n=0;for(let j=Y(y1);j<=Y(y0);j++)for(let i=X(x0);i<=X(x1);i++){a+=m[4*(8*j+i)];n++}return a/n;
}
const patch=(a,...box)=>onGlass.push(g=>{g.globalCompositeOperation='destination-over';g.globalAlpha=a;g.drawImage(cloud(),...box)});
function shade(g,o,id,a,x0,y0,x1,y1,most=.66){
 if(a<.01){delete G.shade[id];return}
 const to=smooth(.03,.30,behind(x0,y0,x1,y1)),v=G.shade[id]=mix(G.shade[id]??to,to,.05),x=(x0+x1)/2,y=(y0+y1)/2,p=(x1-x0)*.78,q=(y1-y0)*.82;
 if(v>.01){o.alpha(most*v*a);patch(g.globalAlpha,x-p,y-q,2*p,2*q)}return v*a;
}
// A mark at the edge of the picture finds its place beside the instruments.
G.beside=(x,y)=>{
 if(G.now<.3||T.stage!=='fly')return [x,y];const w=hudW,h=hudH;
 if(x>w-230&&y>h*.2&&y<h-90)x=w-230;if(x<410&&y>h-350)y=h-350;if(x<310&&y<140)y=140;return [x,y];
};
const LINE='rgba(255,238,219,.42)',FAINT='rgba(255,238,219,.17)';
const stroke=(g,colour,wide,...p)=>{g.strokeStyle=colour;g.lineWidth=wide;g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.stroke();g.lineWidth=1};
const arrow=(g,colour,wide,x,y,dx,dy,l,head=4.5)=>{const X=x-dx*l,Y=y-dy*l;stroke(g,colour,wide,X,Y,x,y);stroke(g,colour,wide,x-dx*head-dy*head*.62,y-dy*head+dx*head*.62,x,y,x-dx*head+dy*head*.62,y-dy*head-dx*head*.62)};
// The craft from above, nose up. It says itself which of its pieces lies uppermost and which lowest at every point (craftKit.chart).
const plan={n:0,of:null,set:-1,at:-9,from:null,top:null,low:null,part:null,body:null,rim:null,hot:null,art:null},PLAN=122;
const sheet=n=>{const c=document.createElement('canvas');c.width=c.height=n;return c};
// Once for the size it has on the screen: which pieces fill each point of the picture, and how much of it.
function planFor(small){
 const c=craftKit.chart,n=Math.round(Math.round(PLAN*small)*hud.width/hudW);if(!c||plan.of===c&&plan.n===n)return;
 const N=c.n,k=N/n,R=Math.max(1,k),from=new Uint32Array(n*n+1),top=[],low=[],part=[],A=[],B=[],W=[];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=(x+.5)*k-.5,v=(n-y-.5)*k-.5;let all=0;A.length=B.length=W.length=0;
  for(let j=Math.ceil(v-R);j<v+R;j++)for(let i=Math.ceil(u-R);i<u+R;i++){
   const w=(1-Math.abs(i-u)/R)*(1-Math.abs(j-v)/R);all+=w;if(i<0||j<0||i>=N||j>=N)continue;
   const o=2*(j*N+i),a=c.who[o],b=c.who[o+1];if(!a)continue;let m=0;while(m<A.length&&(A[m]!==a||B[m]!==b))m++;A[m]=a;B[m]=b;W[m]=(W[m]||0)+w;
  }
  for(let m=0;m<A.length;m++)if(W[m]>.01*all){top.push(A[m]-1);low.push(B[m]-1);part.push(W[m]/all)}
  from[y*n+x+1]=top.length;
 }
 Object.assign(plan,{n,of:c,set:-1,at:-9,from,top:Uint16Array.from(top),low:Uint16Array.from(low),part:Float32Array.from(part)});for(const s of ['body','rim','hot','art'])plan[s]=sheet(n);
}
const HOT=[[500,[70,16,8]],[800,[168,38,16]],[1100,[240,92,36]],[1500,[255,166,84]],[2100,[255,224,170]],[3000,[255,252,244]]];
const glowOf=K=>{let i=1;while(i<HOT.length-1&&HOT[i][0]<K)i++;const [a,A]=HOT[i-1],[b,B]=HOT[i],t=clamp((K-a)/(b-a),0,1);return A.map((v,j)=>Math.round(mix(v,B[j],t)))};
// The body and its edge as they are without the pieces that are gone. What lay under one of those shows fainter.
function cutPlan(on){
 const {n,from,top,low,part}=plan,c=new Float32Array(n*n),r=n*.0096,ring=[0,1,2,3,4,5,6,7].map(i=>[r*Math.cos(i*PI/4),r*Math.sin(i*PI/4)]),sheets=['body','rim'].map(s=>{const g=plan[s].getContext('2d');return [g,g.createImageData(n,n)]});
 for(let i=0;i<n*n;i++)for(let e=from[i];e<from[i+1];e++)c[i]+=part[e]*(on(top[e])?1:on(low[e])?.45:0);
 const at=(x,y)=>x<0||y<0||x>=n||y>=n?0:c[y*n+x],soft=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;return (at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v};
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const o=c[y*n+x];if(!o)continue;let least=o;for(const [u,v] of ring)least=Math.min(least,soft(x+u,y+v));
  sheets[0][1].data.set([255,244,228,255*o],4*(y*n+x));sheets[1][1].data.set([255,238,219,255*(o-least)],4*(y*n+x));
 }
 for(const [g,d] of sheets)g.putImageData(d,0,0);
}
function paintPlan(){
 const {n,from,top,low,part}=plan,P=hurt.parts,g=plan.art.getContext('2d'),e=plan.hot.getContext('2d'),on=i=>P[i]?.on!==false;let set=1;P.forEach((q,i)=>{if(!q.on)set=(set*31+i+7)%1000003});
 if(set!==plan.set){plan.set=set;cutPlan(on)}
 // Heat glows in its own colours. What has come loose blinks.
 let any=false;const tint=P.map((q,i)=>{const l=q.loose>.45&&Math.sin(clockNow*17+i)>0;if(!q.on||!l&&q.heat<=430)return null;any=true;return [...(l?[255,195,138]:glowOf(q.heat)),l?.8:.8*smooth(430,1000,q.heat)]});
 e.clearRect(0,0,n,n);
 if(any){
  const D=e.createImageData(n,n),d=D.data;
  for(let i=0;i<n*n;i++){let R=0,G=0,B=0,A=0;for(let k=from[i];k<from[i+1];k++){const t=tint[on(top[k])?top[k]:low[k]];if(t){const w=part[k]*t[3];R+=w*t[0];G+=w*t[1];B+=w*t[2];A+=w}}if(A){d[4*i]=R/A;d[4*i+1]=G/A;d[4*i+2]=B/A;d[4*i+3]=255*A}}
  e.putImageData(D,0,0);
 }
 g.clearRect(0,0,n,n);g.globalAlpha=.22;g.drawImage(plan.body,0,0);g.globalAlpha=1;g.drawImage(plan.hot,0,0);g.drawImage(plan.rim,0,0);
}
function drawPlan(g,o,x,y,size,a){
 const dot=hud.width/hudW;x=Math.round(x*dot)/dot;y=Math.round(y*dot)/dot;const A=abyss,W=A.wind,N=G.need,m=x+size/2,n=y+size/2,[X0,Z0,half]=shape.plan,q=size/2/half;
 if(!plan.n)return;if(clockNow-plan.at>.12||clockNow<plan.at){plan.at=clockNow;paintPlan()}
 o.alpha(a);g.drawImage(plan.art,x,y,size,size);
 // Engines: how much each still gives, and how hard it works.
 // Where an upper and a lower mouth lie over each other, the upper mark moves inward and the lower one outward.
 const M=craftKit.sockets('engine');M.forEach(({at:e},i)=>{const o=M[i^2].at,near=Math.hypot(e[0]-o[0],e[2]-o[2])*q,X=m+(e[0]-X0)*q+(i&1?1:-1)*(i<2?-1:1)*Math.max(0,9-near)/2,Y=n-(e[2]-.5-Z0)*q,v=hurt.engines[i],c=v>.5?tone.gold:tone.hot;
  if(v<=.02){stroke(g,tone.hot,1.4,X-3,Y-3,X+3,Y+3);stroke(g,tone.hot,1.4,X+3,Y-3,X-3,Y+3);return}
  g.strokeStyle=c;g.lineWidth=1.3;g.beginPath();g.arc(X,Y,3.5,0,7);g.stroke();g.lineWidth=1;if(!A.free){g.fillStyle=c;g.beginPath();g.arc(X,Y,2.5*Math.sqrt(v*clamp(A.used,.12,1)),0,7);g.fill()}});
 // The gas comes from where the arrow comes from. The shield stands against it.
 const w=N.wind||0,v=Math.hypot(W.v[0],W.v[2]),flat=v/Math.max(1e-6,W.speed),R=size*.5;
 if(w>.01&&W.speed>.02){
  const d=v>1e-6?[W.v[0]/v,-W.v[2]/v]:[0,1],hot=A.load.burn>.35||W.speed>.7&&A.gas.rho>.1,c=hot?tone.hot:tone.pale;
  if(flat>.25){o.alpha(a*w*(A.gas.within?1:.6)*smooth(.25,.5,flat));arrow(g,c,1.6,m-d[0]*(R-1),n-d[1]*(R-1),d[0],d[1],8+12*W.speed)}
  // Along the line of sight: a point comes up from below, a cross goes down.
  if(flat<.75){const X=x+size-5,Y=y+9;o.alpha(a*w*smooth(.75,.6,flat));g.strokeStyle=g.fillStyle=c;g.beginPath();g.arc(X,Y,6,0,7);g.stroke();if(W.v[1]>0){g.beginPath();g.arc(X,Y,1.7,0,7);g.fill()}else{const e=4.2;stroke(g,c,1.2,X-e,Y-e,X+e,Y+e);stroke(g,c,1.2,X+e,Y-e,X-e,Y+e)}}
  const sh=hurt.shield,load=clamp(.35+.5*scale(A.load.ram+A.load.burn,.02,4),0,1)*smooth(.002,.02,A.gas.rho);
  if(sh>0&&load>.01){const c=Math.atan2(-d[1],-d[0]),b=flat>.3?.6+.35*load:PI;g.strokeStyle=tone.cyan;g.lineWidth=1+1.6*load;o.alpha(a*load*(.35+.65*sh));g.setLineDash(sh<.98?[1+11*sh,1+7*(1-sh)]:[]);g.beginPath();g.arc(m,n,R-6,c-b,c+b);g.stroke();g.setLineDash([]);g.lineWidth=1}
 }
 // The tide pulls the ends apart along this line.
 const t=smooth(.05,.6,A.pull)*(A.stretch?1:0);
 if(t>0){let [u,,z]=A.stretch;const f=Math.hypot(u,z),c=A.pull>2.5?tone.hot:tone.gold;if(f>.2){u/=f;z/=f;o.alpha(a*t);for(const s of [-1,1])arrow(g,c,1.4,m+s*u*(R-2),n-s*z*(R-2),s*u,-s*z,6+10*scale(A.pull,.1,40),4)}}
}
function drawCraft(g,o,k){
 const {edge,low,small,alpha}=o,A=abyss,N=G.need,W=A.wind,dead=T.stage==='hulk',in_=smooth(.5,1,N.in||0),out=1-smooth(0,.45,N.in||0),a=k*lit_('speed');
 // Speed against space as it goes round here. Inside there is nobody to measure it against, and what counts is the pull.
 alpha(dead?k:a);word(dead?'NO ANSWER':A.gone?'INSIDE':A.free?'ENGINES OFF':G.fall>.04?'FALLING':G.fall<-.04?'RISING':'HOLDING',edge+2,low-20-50*small,A.free||dead||A.gone?tone.hot:tone.gold,A.free||dead);
 if(a>.01){
  if(out>.01){alpha(a*out);text(wrong('speed',part(G.beta)),edge,low-20,46*small,tone.pale,'left',-1,300);text('OF LIGHT',edge+2,low-2,10.5,tone.soft,'left',1.6,500);
   const w=k*lit_('wind')*(N.wind||0)*out;if(w>.01){alpha(w);text('GAS '+wrong('wind',part(W.speed))+' '+about().toUpperCase(),edge+86,low-2,10.5,A.load.burn>.35||W.speed>.7&&A.gas.rho>.1?tone.hot:tone.pale,'left',1.6,500)}}
  if(in_>.01){alpha(a*in_);text(wrong('speed',A.pull<99.5?one(A.pull):much(Math.min(99999,Math.round(A.pull)))),edge,low-20,46*small,A.pull>8?tone.hot:tone.pale,'left',-1,300);text('G FROM END TO END',edge+2,low-2,10.5,tone.soft,'left',1.6,500)}
 }
 const size=Math.round(PLAN*small),x=edge-4,y=low-20-50*small-34-size,p=k*(N.plan||0);if(dead||p<.01)return;
 const b=p*lit_('plan');if(b>.01)drawPlan(g,o,x,y,size,b);
 // The rest as rows beside it.
 const X=x+size+24,step=17*small,rows=[
  ['plasma','PLASMA',scale(A.load.ram*.4+A.load.burn,.004,9),A.gas.rho<.05?'THIN':A.gas.rho>.42?'DENSE':'MEDIUM',A.load.burn>.35],
  ['shield','SHIELD',hurt.shield,pc(hurt.shield),hurt.shield<.3],
  ['coat','COATING',hurt.skin,pc(hurt.skin),hurt.skin<.35],
  ['hull','HEAT',scale(G.hot,290,3200),much(Math.round(G.hot/10)*10)+' K',G.hot>1050],
  ['body','HULL',G.hull,pc(Math.min(G.hull,hurt.lost?.99:1)),G.hull<.6],
  ['frame','FRAME',hurt.frame,pc(hurt.frame),hurt.frame<.5],
  ['elec','ELECTRICS',hurt.electric,pc(hurt.electric),hurt.electric<.5],
  ['tide','TIDE',scale(A.pull,.04,60),(A.pull<1?A.pull.toFixed(2):one(A.pull))+' G',A.pull>2.5]];
 rows.forEach(([id,name,v,t,bad],i)=>{
  const a=k*(N[id]||0)*lit_(id)*(id==='tide'?out:1);if(a<.01)return;const Y=y+15*small+i*step,bx=X+76*small,bw=50*small;alpha(a);
  text(name,X,Y,10,bad?tone.hot:tone.soft,'left',1.4,600);
  g.fillStyle=FAINT;g.fillRect(bx,Y-5,bw,2);g.fillStyle=bad?tone.hot:id==='shield'?tone.cyan:tone.gold;g.fillRect(bx,Y-5,bw*clamp(v,0,1),2);
  if(t)text(wrong(id,t),bx+bw+52*small,Y,11,bad?tone.hot:tone.pale,'right',0,400,mono);
 });
 const age=clockNow-G.lossAt;if(G.loss&&age<4.5){alpha(k*(1-smooth(3.4,4.5,age)));text(G.loss+(hurt.lost>1?', '+hurt.lost+' parts in all':''),edge+2,y-24,12,tone.pale,'left',.2)}
}
function drawPlace(g,o,k){
 const {h,edge,low,small,R,alpha}=o,A=abyss,N=G.need,r=A.r,o_=kerr.outer,in_=smooth(.5,1,N.in||0),out=1-smooth(0,.45,N.in||0),height=km(r*A.h),a=k*lit_('place'),l=k*lit_('ladder');
 if(a>.01){
  if(out>.01){
   alpha(a*out);const d=km(Math.max(0,r-o_));text(wrong('place',d<99.5?d.toFixed(1):much(Math.round(d))),R,low-20,46*small,tone.pale,'right',-1,300);
   text('KM TO THE HORIZON  ·  '+wrong('place',(Math.max(0,r-o_)/kerr.m).toFixed(2))+' GM/c²',R,low-2,10.5,tone.soft,'right',1.6,500);
   // From outside one counts to where the gas begins that one sees there. Within it there is only its middle to count from, and where there is none its plane.
   const in_it=A.gas.within,top=in_it?0:km(diskTop(r));text((in_it?'IN THE DISK, ':'')+much(Math.max(0,Math.round(Math.abs(height)-top)))+' KM '+(height<0?'UNDER':'OVER')+(in_it?' ITS MIDDLE':top?' THE DISK':' THE DISK\'S PLANE'),R,low-20-50*small,10.5,in_it?tone.gold:tone.soft,'right',1.6,600);
  }
  // Inside, the horizon is no place any more to be away from. What is left is time.
  if(in_>.01){alpha(a*in_);const t=Math.max(0,G.left);text(wrong('place',t<9.95?t.toFixed(3):t.toFixed(1)),R,low-20,46*small,tone.pale,'right',-1,300);text('SECONDS LEFT ON YOUR CLOCK',R,low-2,10.5,tone.soft,'right',1.6,500)}
 }
 if(l<.01||T.stage==='hulk'||!G.lo)return; // a craft that was just put far away has no ladder yet, and the old one is still fading
 // The way in. Up is out, and equal steps are equal ratios. Beside the line lies the gas.
 const y0=low-118,y1=Math.max(edge+90,h*.24),{lo,hi}=G,ln=Math.log(hi/lo),at=r=>mix(y0,y1,Math.log(r/lo)/ln),x=R-1,yh=clamp(at(o_),y1,y0),marks=[],F_=A.fate,secs=G.hits-clockNow; // of the player, slow motion and all, as every number of seconds that is said here
 if(out>.01){alpha(l*out);const S=g.createLinearGradient(0,y0,0,y1);for(let i=0;i<=24;i++){const q=gasMean(lo*(hi/lo)**(i/24),0);S.addColorStop(i/24,'rgba(255,'+Math.round(mix(120,214,q.heat))+','+Math.round(mix(48,150,q.heat))+','+(.82*Math.min(1,q.rho)).toFixed(3)+')')}g.fillStyle=S;g.fillRect(x-7,y1,5,y0-y1)}
 alpha(l);stroke(g,'rgba(255,238,219,.30)',1,x,yh,x,y1);g.setLineDash([1.5,4]);stroke(g,'rgba(255,238,219,.5)',1,x,yh,x,y0);g.setLineDash([]);
 const mark=(m,name,colour,o={})=>{const y=at(m),a=o.a??1;if(!(y>y1-1&&y<y0+1))return;marks.push({y,at:y,name,colour,weight:o.weight||500,a});alpha(l*a);stroke(g,o.line||LINE,o.wide||1,x-(o.from||7),y,x+(o.to||0),y)},seen=m=>r<=m?tone.gold:tone.soft;
 if(!A.gone){
  const rim=diskEdge().reduce((a,b)=>.5*(a+b));mark(rim,'Inner edge of the disk',seen(rim));mark(kerr.isco,'Last stable orbit',seen(kerr.isco));
  const still=kerr.m+Math.sqrt(kerr.m**2-(kerr.a*A.h)**2),ring=Math.min(kerr.light,kerr.light2);if(still>o_*1.04)mark(still,'Still limit',seen(still));mark(ring,'Orbit of light',seen(ring));
  if(F_.round&&F_.least<r*.97&&F_.least>o_*1.05)mark(F_.least,'A free fall turns here',tone.cyan,{from:4,to:6,line:tone.cyan,a:.9});
 }
 mark(o_,'Horizon'+(!A.gone&&secs>0&&secs<99&&G.fall>.02?'  '+one(secs)+' s':''),A.gone?tone.soft:tone.pale,{from:12,to:4,wide:1.6,line:tone.pale,weight:600});
 if(A.gone)mark(kerr.end,cap(core()),tone.hot,{from:12,to:4,wide:1.6,line:tone.hot,weight:600});
 // The line that comes up as the engines die, and that the fall must not come by.
 if(!A.gone&&G.way>o_*1.045){const s=soon(),near=!G.past&&F_.in&&G.fall>.02&&s<6;mark(Math.min(G.way,hi*.999),G.past?'Last way out, passed':G.stage>1?'Last way out, Double Boost':'Last way out',tone.hot,{from:15,to:9,wide:1.8,line:tone.hot,weight:600,a:(F_.in||G.way<r?1:.35)*(near?.68+.32*Math.sin(clockNow*13):1)})}
 // Labels make room for each other.
 marks.sort((a,b)=>a.y-b.y);const gap=14*Math.max(.9,small);for(let n=0;n<8;n++)for(let i=1;i<marks.length;i++){const p=marks[i-1],q=marks[i],d=gap-(q.y-p.y);if(d>0){p.y-=d/2;q.y+=d/2}}
 for(let i=marks.length-1,y=y0+4;i>=0;i--){marks[i].y=Math.min(marks[i].y,y);y=marks[i].y-gap}
 G.marks=marks;
 for(const m of marks){alpha(l*m.a);text(m.name,x-19,m.y+3.5,10.5,m.colour,'right',.4,m.weight);if(Math.abs(m.y-m.at)>2)stroke(g,'rgba(255,238,219,.25)',1,x-9,m.at,x-16,m.y)}
 // The craft, and where a fall without engines would take it.
 const y=clamp(at(r),y1-6,y0+4),c=F_.in?tone.pale:tone.cyan;alpha(l*.85);
 if(F_.in||F_.round&&F_.least<r*.97){const e=clamp(at(F_.in?A.gone?kerr.end:o_:F_.least),y1,y0);if(e-y>14){g.setLineDash([2,3]);stroke(g,c,1,x+5,y+8,x+5,e-3);g.setLineDash([]);if(F_.in)stroke(g,c,1.2,x+2,e-6,x+5,e-1,x+8,e-6)}}
 else if(F_.out){const e=Math.max(y1,y-36);g.setLineDash([2,3]);stroke(g,c,1,x+5,y-8,x+5,e+3);g.setLineDash([]);stroke(g,c,1.2,x+2,e+6,x+5,e+1,x+8,e+6)}
 alpha(l);g.fillStyle=G.past||A.gone?tone.hot:tone.pale;g.beginPath();g.moveTo(x+2,y);g.lineTo(x+11,y-5);g.lineTo(x+11,y+5);g.fill();
}
function drawClocks(g,o,k){
 if(trip.on)return; // its own words stand there
 const {edge,alpha}=o,A=abyss,N=G.need;let y=edge+14+(courses[course]?72:0);
 const row=(id,name,t,c=tone.pale)=>{const n=N[id==='own'?'clock':id]||0,a=k*n*lit_(id);if(a>.01){alpha(a);text(name,edge,y,10.5,tone.soft,'left',1.6,600);text(wrong(id,t),edge+118,y,12.5,c,'left',0,400,mono)}y+=18*smooth(0,.06,n)}; // a line has its full height before it can be read
 row('own','YOUR CLOCK',timeOf(A.own));
 row('far','CLOCK FAR OUT',timeOf(A.far)+'  ×'+A.pace.toFixed(2));
 // How the craft's own calls arrive out there: stretched, and at last not at all.
 row('sent','YOUR SIGNAL',A.gone?'none gets out':'×'+(G.shift>.0995?G.shift.toFixed(2):G.shift.toFixed(3)),A.gone||G.shift<.2?tone.hot:tone.pale);
 const f=1/Math.max(.004,A.slow);row('slow','SLOW MOTION',(f<9.5?f.toFixed(1):Math.round(f))+'×',tone.gold);
}
// How hard the engines work, and what it would take to stand still. All of the force is the middle of the bar.
function drawHold(g,o,k){
 const {w,cx,foot:low,alpha}=o,A=abyss,a=k*(G.need.hold||0)*lit_('hold')*G.boost;if(a<.01)return;
 const bw=Math.min(230,w*.26),x=cx-bw/2,y=low-7,used=A.free?0:A.used*(craft.fired?mix(TWICE,FOUR,craft.over):1),h=A.hold,bad=h>TWICE;
 alpha(a);g.fillStyle=FAINT;g.fillRect(x,y,bw,3);g.fillStyle=bad?tone.hot:tone.pale;g.fillRect(x,y,bw*clamp(used/FOUR,0,1),3);
 g.fillStyle='rgba(255,238,219,.45)';for(const m of [1,TWICE])g.fillRect(x+bw*m/FOUR-.5,y-3,1,9); // what they give by themselves, and with boost
 const X=x+bw*clamp(h/FOUR,0,1);g.fillStyle=bad?tone.hot:tone.gold;g.beginPath();g.moveTo(X,y+4);g.lineTo(X-4.5,y+11);g.lineTo(X+4.5,y+11);g.fill();
 const none=h>9.9;if(!none||bw>215)text(none?'ENGINES':A.free?'ENGINES OFF':'ENGINES'+(A.power<.985?' '+pc(A.power):''),x,y-9,10.5,A.free||A.power<.5?tone.hot:tone.soft,'left',1.8,600);
 text(none?'NO ENGINE COULD HOVER':(bw>215?'HOVERING TAKES ':'TO HOVER ')+wrong('hold',pc(h)),x+bw,y-9,10.5,bad?tone.hot:tone.pale,'right',1.2,500);
}
const kept_=new Map();
function wrap(t,wide,size,weight=400){
 const id=t+'|'+Math.round(wide)+'|'+size+weight;let out=kept_.get(id);if(out)return out;if(kept_.size>60)kept_.clear();
 ink.font=weight+' '+size+'px "Segoe UI",sans-serif';if('letterSpacing' in ink)ink.letterSpacing='.2px';out=[];let l='';
 for(const w of t.split(' ')){const n=l?l+' '+w:w;if(l&&ink.measureText(n).width>wide){out.push(l);l=w}else l=n}out.push(l);kept_.set(id,out);return out;
}
// Where the picture has a point of the plane across the hole, as the sky is drawn now.
const onSky=(X,Y)=>{const c=Math.cos(SLANT),k=Math.sin(SLANT),u=hole.size*(c*X-k*Y),v=hole.size*(k*X+c*Y),m=inv3(skyFrame()),p=onScreen([0,1,2].map(i=>m[i]*u+m[i+3]*v+m[i+6]),true);return [p.x,p.y]};
G.onSky=onSky;
// What of the craft is seen now, t seconds after the picture came up. It begins while the light is still whole, but not too long before it goes.
function lastSeen(t){
 const D=T.track,S=T.sum;if(!D||D.length<4)return null;
 if(T.start===null){const a=D.findIndex(q=>q.shift<.62),b=D.findIndex(q=>q.shift<.1);if(b<0&&T.work)return null;const e=b<0?D.length-1:b;T.start=Math.max(D[0].time,a<0?-1e9:D[a].time,D[e].time-15/S.unit)}
 const U=T.start+t/S.unit,at=U=>{
  let i=0;while(i<D.length-2&&D[i+1].time<U)i++;const a=D[i],b=D[i+1],f=clamp((U-a.time)/Math.max(1e-6,b.time-a.time),0,1),m=n=>mix(a[n],b[n],f),e=n=>a[n]*(b[n]/a[n])**f;
  // Beyond what was followed it only fades, at the rate that belongs to the horizon.
  const {outer:o,inner:j,a:s}=kerr,k=Math.exp(-(o-j)/2/(o*o+s*s)*Math.max(0,U-b.time));return {X:m('X'),Y:m('Y'),shift:e('shift')*k,light:e('light')*k**4,own:m('own')};
 },q=at(U);
 q.U=U;q.faint=Math.max(0,-2.5*Math.log10(q.light/at(T.start).light));return q;
}
function drawFar(g,o){
 const {w,h,edge,low,R,small,alpha}=o,S=T.sum,q=lastSeen(T.from),u=S.unit;
 // The words stand where the picture is dark: beside the ring, under the disk. A narrow window has no such place.
 const [ox,oy]=onSky(0,0),[rx,ry]=onSky(1,0),r=Math.hypot(rx-ox,ry-oy),narrow=R-(ox+1.66*r)<230,x=narrow?edge:Math.max(ox+1.66*r,R-430),wide=narrow?Math.min(430,R-edge):R-x,size=clamp(h*.0132,12.5,17),lead=size*1.5,rows=[];
 if(q){
  // A point of light, on the scale of magnitudes in which eyes and films see.
  const [x,y]=onSky(q.X,q.Y),v=clamp(1-q.faint/17,0,1)**1.3,e=smooth(.8,2.4,T.t),c=glowOf(6200*q.shift),top=Math.max(...c),hot=c.map(x=>Math.round(255*x/top)),halo=(5+15*v)*Math.max(.8,small);
  alpha(e*v);const faint=g.globalAlpha;
  onGlass.push(g=>{g.globalCompositeOperation='lighter';g.globalAlpha=faint;const z=g.createRadialGradient(x,y,0,x,y,halo);z.addColorStop(0,'rgba('+hot+',.95)');z.addColorStop(.16,'rgba('+hot+',.5)');z.addColorStop(.45,'rgba('+hot+',.10)');z.addColorStop(1,'rgba('+hot+',0)');g.fillStyle=z;g.beginPath();g.arc(x,y,halo,0,7);g.fill();
  g.fillStyle='rgb('+hot.map(c=>Math.round(mix(c,255,.75*v)))+')';g.beginPath();g.arc(x,y,1.1+1.1*v,0,7);g.fill()});
  const s=smooth(2.6,4.2,T.t)*(F.bare?0:1);
  if(s>0){const a=mix(.35,1,smooth(0,.12,v)),X=narrow?Math.min(w-130,Math.max(x,edge+wide+140)):x;shade(g,o,'light',s*a,X-120,y-72,X+120,y-14,.6);alpha(.55*s*a);g.strokeStyle=tone.pale;g.beginPath();g.arc(x,y,15,0,7);g.stroke();X===x?stroke(g,tone.pale,1,x,y-15,x,y-32):stroke(g,tone.pale,1,x+11,y-11,X-130,y-43);alpha(s*a);text(v>0?'Last light of your craft':'Too red and too faint to see',X,y-55,12.5,tone.pale,'center',.2);text('frequency ×'+(q.shift>.0995?q.shift.toFixed(2):q.shift>.00995?q.shift.toFixed(3):q.shift.toPrecision(1))+(v>0&&q.faint>=.05?',  '+q.faint.toFixed(1)+' magnitudes fainter':''),X,y-39,11,tone.soft,'center',0,400,mono)}
 }
 if(F.bare)return;
 const say=(t,at,z=size,c=tone.soft,space=.6,weight=400)=>{for(const l of wrap(t,wide,z,weight))rows.push({t:l,at,size:z,c,weight,dy:z*1.42});rows.at(-1).dy+=lead*space},pair=(name,v,at)=>rows.push({t:name,v,at,size:Math.max(10,size*.76),c:tone.soft,weight:600,dy:lead*1.06});
 const M=x=>(x/kerr.m).toFixed(2)+' GM/c²',D=1/(.2951*views[places[FAR].view][4]),here=q?(q.U+D+2*kerr.m*Math.log(D/2/kerr.m-1))*u:0,hid=Math.max(0,S.own-S.through),end=S.deep<=kerr.end*1.05;
 say('Seen from far away',3.2,size*1.6,tone.pale,.3,300);
 say(S.was==='hulk'?'The gas had broken your craft before it fell in.':!end&&S.cause==='tide'?'The tides tore your craft apart inside.':end?'Your craft came as far as the '+core()+'.':'Your craft falls on inside.',4.2,size,tone.pale,.5);
 say('Out here nobody sees it cross the horizon. It slows down just above it, its light reddens and fades, and the last '+(hid<9.95?hid.toFixed(2):one(hid))+' s of your clock never arrive.',5.4,size,tone.soft,.7);
 pair('YOUR CLOCK AT THE END',timeOf(S.own,2),7);if(q)pair('YOUR CLOCK SEEN FROM HERE',timeOf(Math.max(0,Math.min(S.through,q.own*u)),2),7.4);if(q)pair('CLOCK OUT HERE',timeOf(Math.max(0,here),2),7.8);
 pair('DEEPEST',M(S.deep),8.2);pair('TIDE AT THE END',one(S.most)+' g',8.6);if(S.all)pair('PARTS LOST ON THE WAY',S.lost?S.lost+' of '+S.all:'none',9);if(S.engines)pair('ENGINES LOST',S.engines+' of '+hurt.engines.length,9.4);rows.at(-1).dy+=lead*.6;
 say('The inside was calculated with the same geometry as the flight. '+(end&&kerr.inner>.02?'Behind the inner horizon known physics ends':'Known physics ends at the '+core())+(end?', and the last light was extrapolation.':'.'),10.2);
 let y=low-54-rows.reduce((a,b)=>a+b.dy,0);if(narrow)y=Math.max(y,edge);
 shade(g,o,'words',smooth(3.2,4.4,T.t),x-40,y-20,x+wide+30,low+10);
 for(const q of rows){y+=q.size*1.1;const a=smooth(q.at,q.at+1.1,T.t);if(a>0){alpha(a);text(q.t,x,y,q.size,q.c,'left',q.v?1.4:.2,q.weight);if(q.v)text(q.v,x+Math.min(wide,340),y,size*.92,tone.pale,'right',0,400,mono)}y+=q.dy-q.size*1.1}
 place_(x,h-low);
}
// The button goes where the words end.
const place_=(x,b)=>{if(!key)return;const l=x===null?'50%':Math.round(x)+'px',m=Math.round(b)+'px';if(key.style.left!==l||key.style.bottom!==m)Object.assign(key.style,{left:l,bottom:m,transform:x===null?'translateX(-50%)':''});key.style.display=F.bare?'none':'';const k=key.lastChild;if(k.tagName==='KBD'){k.remove();key.append(sign('key:Enter act'))}};
function drawHulk(g,o){
 const {h,cx,low,alpha}=o,A=abyss,F_=A.fate,e=smooth(4.6,5.8,T.t),after=F_.after*A.unit,say=A.gone||!A.on?'':F_.in?'It falls in. '+(after<600?one(after)+' s to the horizon, on its own clock':''):F_.round?'It stays in orbit and comes within '+much(Math.round(km(F_.least-kerr.outer)))+' km of the horizon':'It drifts away from the hole';
 if(say){alpha(e);text(say,cx,low-66,14,tone.pale,'center',.3)}
 place_(null,h-low);
}
export function drawGauges(g,o){
 if(T.stage==='far'){drawFar(g,o);return}
 const {w:W,h,cx,alpha,small,edge,low,R}=o;planFor(small);if(state!=='fly'&&plan.n){cloud();paintPlan()} // behind the loading screen
 const k=G.now*(T.stage==='last'?1-smooth(.2,1.4,T.t):1),w=G.say;
 if(k>.01&&abyss.S){drawCraft(g,o,k);drawPlace(g,o,k);drawClocks(g,o,k);if(T.stage==='fly')drawHold(g,o,k)}
 if(T.stage==='hulk')drawHulk(g,o);
 if(w&&T.stage==='fly'&&!craft.down){const top=w.level>2;alpha(top?.72+.28*Math.sign(Math.sin(clockNow*13)):.95);text(w.text,cx,h*.27,top?20*Math.max(.9,small):16,top?tone.hot:tone.pale,'center',.4,600);if(w.more){alpha(.95);text(w.more,cx,h*.27+22,13.5,tone.pale,'center',.3)}}
 // Under everything drawn so far.
 const N=G.need,t=clockNow-titleAt,z=Math.max(.9,small),tw=Math.min(270,40+z*Math.max(8.5*title.length,3.5*titleSmall.length)),ww=w?Math.min(290,36+z*Math.max((w.level>2?5.6:4.5)*letters(w.text),w.more?3.5*w.more.length:0)):0;
 // What has gone dark needs none.
 const off=id=>smooth(.2,1.2,clockNow-(G.dark[id]??clockNow)),y=low-20-50*small;shade(g,o,'left',T.stage==='hulk'?k*off('speed'):0,edge-30,y-24,edge+125,y+15);
 shade(g,o,'craft',k*(1-off('speed')),edge-90,low-(N.plan>.3?262:112),edge+(N.plasma||N.shield||N.tide?330:240),low+40);shade(g,o,'place',k*(1-off('place')),R-250,low-112,R+90,low+40);
 // The ladder is long: a slab behind it would show. So the edge of the picture only darkens a little, and each name has its own.
 const v=shade(g,o,'ladder',T.stage==='hulk'?0:k*(1-off('ladder')),W-330,Math.max(edge+90,h*.24)-90,W+330,low-50,.44)||0;
 if(v>.02)for(const m of G.marks||[]){alpha(.5*v*m.a*lit_('ladder'));const a=2.75*m.name.length;patch(g.globalAlpha,R-20-2*a-26,m.y-17,2*a+52,34)}
 shade(g,o,'clock',trip.on?0:k*(N.clock||0),edge-70,edge-30,edge+250,edge+80);shade(g,o,'boost',k*G.boost*mix(1,.5,view.seat),cx-150,o.foot-36,cx+150,o.foot+26);
 shade(g,o,'title',(T.stage==='last'?0:G.k)*(t<5.2?smooth(0,.6,t)*(1-smooth(4,5.2,t)):0),cx-tw,h*.19-44,cx+tw,h*.19+42,.42);shade(g,o,'word',w&&T.stage==='fly'?1:0,cx-ww,h*.27-32,cx+ww,h*.27+(w?.more?38:20),.5);
 g.globalAlpha=1;
}
// Every display at once, for a picture that nobody sees.
G.rehearse=()=>{watch(1/60);G.k=G.now=1;G.old=0;for(const k in STAY)G.need[k]=1;for(const k of ['clock','slow','hold'])G.need[k]=1;G.need.in=G.need.in>.5?.1:.9;G.way=.6;G.loss='Plate gone';G.lossAt=clockNow;G.say={text:'Shield down',more:'Shield down',level:3};
 for(const k of ['craft','place','ladder','clock','boost','title','word'])G.shade[k]=1;
 // Every way of laying one thing over another that is used somewhere, down to the last picture.
 for(const c of [hud,ink.canvas,plan.art,plan.hot])if(c){const g=c.getContext('2d'),z=g.createRadialGradient(9,9,0,9,9,9);z.addColorStop(0,'#fff');z.addColorStop(1,'#0000');g.save();
  for(const m of ['lighter','destination-over','destination-in','destination-out','source-over']){g.globalCompositeOperation=m;g.globalAlpha=.7;for(const s of [z,'#a53']){g.fillStyle=s;g.fillRect(2,2,14,14);g.beginPath();g.ellipse(9,9,8,5,0,0,7);g.fill()}g.drawImage(cloud(),0,0,18,18);if(plan.body)g.drawImage(plan.body,0,0,18,18)}g.restore()}
 plan.at=-9;
};
// The last page as it will be t seconds after it came up. By itself, because on an empty layer the browser draws with other programs.
G.rehearseLast=(t,draw)=>{
 const was={...T},hold=view.hold,rest=G.rest;
 Object.assign(T,{stage:'far',t,away:true,from:t,start:0,work:null,sum:{was:'fly',own:9,through:8,deep:kerr.end,most:9,lost:3,all:9,engines:1,unit:1,cause:''},track:[0,1,2,3,4].map(i=>({X:.2,Y:0,shift:.8-.1*i,light:1/(1+i),own:i,time:4*i}))});view.hold=1;G.rest=smooth(2,4,t);
 draw();for(const k in T)if(!(k in was))delete T[k];Object.assign(T,was);view.hold=hold;G.rest=rest;for(const k of ['light','words'])delete G.shade[k];
};
