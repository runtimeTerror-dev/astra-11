// The shared march of smoke (src/sky/volumes.js) with four densities that pass through each other: the column of an eruption, the ash
// that falls out of it, a current along the ground and steam at its foot. They are made up for this test and nothing else.
//   node tools/test/turn.mjs 150 node tools/test/fly.mjs tools/test/scenes/volumes.mjs [out]           pictures; ONLY=far,near for some of them
//   W=2560 H=1600 COST=1 node tools/test/turn.mjs alone 90 node tools/test/fly.mjs tools/test/scenes/volumes.mjs    milliseconds with and without
//   PASS=1: past the column at 200 m/s, as a strip.   TAKE=1: the draw itself, for tools/test/replay.mjs
import {take} from '../replay.mjs';
const lab={
 column:{order:10,places:1,density:`
uniform vec4 columnAt,columnTo; // its foot, seconds since it began; height of the top, lean to the east and north, radius of the umbrella
void column(vec3 q,float t,inout float thick,inout vec3 glow,inout float ash){
 vec3 p=q-columnAt.xyz;float H=columnTo.x,z=max(p.y,0.),s=z/H,R=90.+.125*z;vec2 d=p.xz-columnTo.yz*s*s;float r=length(d);
 float trunk=(R-r)/R-2.5*smoothstep(.82,1.,s),y=(p.y-H*.84)/(H*.16),wide=columnTo.w,cap=(1.-length(vec2(r/wide,y*(y>0.?1.:1.5))))*H*.16/R,e=log(exp(3.*trunk)+exp(3.*cap))/3.;
 if(e<-1.05){room=(-e-.85)*R;return;}
 vec3 k=vec3(d.x/R,log(R/90.)/.125-columnAt.w*.13,d.y/R),u=vec3(k.x+.23*k.y,k.y,k.z+.11*k.y);float lod=log2(max(fine(t),.02*R)/R*.4*96.);
 vec4 a=textureLod(curl,u*.4+vec3(.31,.17,.53),lod);e+=(a.r-.75)*3.;room=max(.05,-e*.6)*R;if(e<-.35)return;
 vec4 b=textureLod(curl,u*1.0667+.08*a.bab,lod+1.415),c=vec4(.75);if(!rough)c=textureLod(curl,u*3.2+.11*b.bab,lod+3.);e+=(b.r-.75)*.95+(c.r-.75)*.42;
 thick=smoothstep(0.,.13,e)*17./R*(.6+.8*a.b);ash=.95-.35*smoothstep(.75,1.,s);go=vec3(columnTo.y*.004,.13*R,columnTo.z*.004);room=.11*R;
 open=sat(.52+2.1*(a.r-.75)+1.*(b.r-.75)+.9*(c.r-.75));
 glow=vec3(1.,.15,.018)*thick*3.4*exp(-z/210.)*pow(1.-open,2.);
}`},
 fall:{order:11,places:1,density:`
uniform vec4 fallAt,fallBy; // where it comes down, height of the cloud; radius, wind to the east and north, seconds
void fall(vec3 q,float t,inout float thick,inout vec3 glow,inout float ash){
 vec3 p=q-fallAt.xyz;float h=p.y/fallAt.w;if(h>1.||h<-.05){room=max((h-1.)*fallAt.w,0.)+300.;return;}
 p.xz-=fallBy.yz*(h-.3)*-90.;float r=length(p.xz)/fallBy.x;if(r>1.){room=(r-1.)*fallBy.x*.96+300.;return;}
 float a=lumps(vec3(p.x,p.y*.12+fallBy.w*6.,p.z),2600.,t).b,b=lumps(vec3(p.x,p.y*.16+fallBy.w*9.,p.z),900.,t).a;
 thick=.0016*(1.-r*r)*smoothstep(.30,.75,a*.65+b*.35)*smoothstep(1.,.8,h)*smoothstep(-.05,.01,h);ash=.9;go=vec3(fallBy.y,-9.,fallBy.z);room=thick>0.?clamp(.4/thick,260.,900.):60.;open=.7;
}`},
 current:{order:12,places:1,density:`
uniform vec4 currentAt; // the middle it comes from, and how far its front has got
uniform sampler2DArray height;uniform vec4 tiles[11],landAt;
float currentGround(vec2 q){int k=int(clamp(ceil(max(3.,log2(max(max(abs(q.x),abs(q.y)),1.)/landAt.w))),floor(landAt.x),landAt.y))%11;vec4 t=tiles[k];return textureLod(height,vec3(t.xy+q*t.z,float(k)),0.).r;}
void current(vec3 q,float t,inout float thick,inout vec3 glow,inout float ash){
 vec2 d=q.xz-currentAt.xz;float r=length(d),T=currentAt.w;if(r>T*1.3){room=r-T*1.3+20.;return;}
 // Tongues of it run ahead of the rest.
 vec2 n=d/max(r,1.);float lobe=.78+.62*(textureLod(curl,vec3(n*.31+.5,.21),2.).b-.35),x=r/(T*lobe);
 float y=q.y-currentGround(q.xz),high=175.*pow(max(0.,1.-x*x*x),.4)*smoothstep(.02,.35,x)+1.;
 if(x>1.08){room=max((x-1.05)*T*lobe,15.);return;}if(y>high*1.9){room=(y-high*1.75)*.8;return;}
 float R=150.;vec3 k=vec3(q.x-currentAt.x-n.x*T*.55,q.y-n.x*3.,q.z-currentAt.z-n.y*T*.55)/R;float lod=log2(max(fine(t),2.)/R*.45*96.);
 vec4 a=textureLod(curl,k*.45,lod);float e=1.-y/high+(a.r-.75)*3.1-.25*smoothstep(.75,1.,x);room=max(.05,-e*.5)*R;if(e<-.3)return;
 vec4 b=textureLod(curl,k*1.2+.08*a.bab,lod+1.4),c=vec4(.75);if(!rough)c=textureLod(curl,k*3.6+.11*b.bab,lod+3.);e+=(b.r-.75)*1.1+(c.r-.75)*.5;
 thick=smoothstep(0.,.16,e)*.055;ash=.72;go=vec3(n.x,0.,n.y)*38.*x;room=.13*R;open=sat(.52+2.1*(a.r-.75)+1.*(b.r-.75)+.9*(c.r-.75));
}`},
 steam:{order:13,places:3,density:`
uniform vec4 steamAt[3];uniform float steamAge;
void steam(vec3 q,float t,inout float thick,inout vec3 glow,inout float ash){
 vec4 m=steamAt[which];vec3 p=q-m.xyz;float s=sat(p.y/m.w),R=m.w*(.10+.26*s);p.x-=m.w*.7*s*s;float r=length(p.xz);if(p.y<-4.||r>R*2.){room=max(r-R*1.8,4.);return;}
 vec3 k=vec3(p.x/R,log(R/m.w)/.26-steamAge*.35,p.z/R);float lod=log2(max(fine(t),.02*R)/R*.4*96.);vec4 a=textureLod(curl,k*.4+float(which)*.37,lod),b=textureLod(curl,k*1.0667+.08*a.bab,lod+1.4);
 float e=1.-r/R+(a.r-.75)*3.2+(b.r-.75)*1.2-s*s*.9;room=max(.05,-e*.6)*R;if(e<=0.)return;
 thick=smoothstep(0.,.6,e)*5./R*(1.-s);go=vec3(3.,9.,0.);open=sat(.52+2.1*(a.r-.75)+1.*(b.r-.75));room=.14*R;
}`}};
export const options={hook:`window.lab={foot:null,age:60,alone:true,on:['column','fall','current','steam'],lamps:[]};
 const D=${JSON.stringify(lab)},L=window.lab,at=(c,x,y,z,w)=>[x-c.eye[0],y,z-c.eye[2],w],on=k=>L.foot&&L.on.includes(k),top=()=>Math.min(9800,(4/3*1500*L.age)**.75),wide=()=>1500+34*Math.max(0,L.age-40);
 add({name:'column',...D.column,bounds(c){if(!on('column'))return null;const [x,y,z]=L.foot,h=top(),w=wide()*1.3+300,l=h*.12;return {lo:[x-w+l,y-60,z-w],hi:[x+w+l,y+h*1.2,z+w]}},vars:c=>({columnAt:at(c,...L.foot||[0,0,0],L.age),columnTo:[top(),top()*.12,0,wide()]})});
 add({name:'fall',...D.fall,bounds(c){if(!on('fall'))return null;const [x,y,z]=L.foot,h=top()*.8;return {lo:[x-2000,y-100,z-3600],hi:[x+6900,y+h,z+3600]}},vars:c=>({fallAt:at(c,(L.foot||[0])[0]+2700,(L.foot||[0,0])[1],(L.foot||[0,0,0])[2],top()*.8),fallBy:[3500,16,0,L.age]})});
 add({name:'current',...D.current,bounds(c){if(!on('current'))return null;const [x,y,z]=L.foot,r=L.front||3200;return {lo:[x-r*1.2,Math.max(-5,y-1500),z-r*1.2],hi:[x+r*1.2,y+260,z+r*1.2]}},maps:()=>({height:land.height}),vars(c){const o=landVars(c.eye);return {tiles:o.tiles,landAt:o.landAt,currentAt:at(c,...L.foot||[0,0,0],L.front||3200)}}});
 add({name:'steam',...D.steam,bounds(c){if(!on('steam'))return null;return (L.steam||[]).map(([x,y,z,w])=>({lo:[x-w*.75,y-4,z-w*.75],hi:[x+w*1.5,y+w,z+w*.75]}))},vars:c=>({steamAt:new Float32Array([0,1,2].flatMap(i=>at(c,...(L.steam||[])[i]||[0,0,0,1]))),steamAge:[L.age]})});
 add({name:'lablamps',order:-80,tick(dt){if(L.foot)L.age+=dt;for(const l of L.lamps)lamp(...l);if(L.alone)for(const v of vapour.vents)v.rise=v.drift=.001}});`};
export default async f=>{
 const only=process.env.ONLY?.split(','),cost=!!process.env.COST;
 // The foot stands on the summit of volcano 0, the steam comes out of its flank.
 const high=async(x,z)=>+(await f.ev(`A.T.mapOf(${x}-60,${z}-60,60,3).h[4]`)).toFixed(1);
 const X=-26500,Z=-1200,Y=await high(X,Z),s=[];for(const [x,z,w] of [[X+1500,Z-3300,300],[X+2100,Z-3900,240],[X-1700,Z-3700,380]])s.push([x,await high(x,z),z,w]);console.log('  foot',X,Y,Z,'steam',JSON.stringify(s));
 const lit=`lab.foot=${JSON.stringify([X,Y,Z])};lab.steam=${JSON.stringify(s)};lab.lamps=[];lab.on=['column','fall','current','steam'];lab.age=70;lab.front=3200;`;
 const bolt=`lab.lamps=[[[${X-300},${Y+2600},${Z-200}],[4e6,4.6e6,7e6],60,4200,[${X+500},${Y+3900},${Z+100}]],[[${X},${Y+60},${Z}],[9e5,2.4e5,4e4],90,3000]];`;
 if(!process.env.LET)await f.run("T.prefs.scale='1';T.gov.scale=1;T.F.res=1");
 const views={
  far:[[-26500,900,-14500,0,8],lit],near:[[-26500,'+260',-5600,0,14],lit],front:[[-25600,'+45',-5150,-8,3],lit],under:[[-24200,2600,-6400,-20,18],lit],
  above:[[-32500,11800,-9500,38,-32],lit],inside:[[-26200,3100,-2000,0,0],lit],edge:[[-26500,3300,-2900,0,6],lit],
  bolt:[[-26500,'+260',-5600,0,14],lit+bolt],only:[[-26500,'+260',-5600,52,4],lit+`lab.on=['steam'];`],young:[[-26500,'+260',-7600,0,8],lit+'lab.age=16;lab.front=900;'],
  water:[[0,40,-5600,0,3],lit+`lab.foot=[1500,40,5200];lab.steam=[[600,30,-1500,260],[-500,30,-900,200],[1200,30,-300,300]];lab.front=2200;`],
 };
 if(process.env.PASS){await f.ev(lit);await f.at([X+650,Y+1500,Z-1700,0,0],{wait:1.5,speed:200});await f.wait(1.2);await f.strip('pass',8,.8);if(await f.wrong())console.log('  on the pass');return}
 for(const [k,[at,set]] of Object.entries(views)){
  if(only&&!only.includes(k))continue;
  await f.ev(set);await f.at(at,{wait:cost?.6:2});if(process.env.TAKE){await take(f,'volMarch',k,{flip:1});if(k==='water')await take(f,'volMarch','mirror',{flip:-1});continue}
  if(cost){
   const own=q=>(q.each.find(([n])=>n==='volMarch')||[0,0])[1],a=await f.cost(20);await f.shot(k);await f.run('T.volumes.steps=.7');await f.sleep(120);const less=await f.cost(12);await f.run('T.volumes.steps=1');
   await f.ev('lab.foot=null');await f.sleep(150);const b=await f.cost(12);console.log('  '+k.padEnd(8)+' the march '+own(a).toFixed(2)+' ms, with .7 of the steps '+own(less).toFixed(2)+', whole frame '+(a.ms-b.ms).toFixed(2)+' more')
  }else{await f.sleep(900);await f.shot(k);if(await f.wrong())console.log('  at',k)}
 }
};
