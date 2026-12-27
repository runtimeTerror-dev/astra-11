// What the craft makes fly over the water: when, where and how hard. No card and no page, whoever calls says how water and mist are
// thrown (sea/drops.js, render/grains.js in the flight), so a small page can try it out.
import {G} from './push.js';
const UP=[0,1,0];
// throwWater(p,{...}) and burst(kind,n,{...},dt), see there.
export function makeFling({throwWater,burst,luck=Math.random}){
 const side=[0,0,0],at=[0,0,0],was=[0,0,0],to=[0,0,0],out=[0,1],since=[9,9],each=[.3,.3];let owed=0,turnAt=0;
 // w: what the wash knows (sea/push.js), o: where the craft is and which way it goes, level0: how high the water stands there, much: how much of it all.
 return (w,o,level0,much,dt)=>{
  const way=[o.dx,o.dz],still=w.crown*much,U=o.speed,step=U*dt,k=w.spray*w.fast*much;since[0]+=dt;since[1]+=dt;
  // At speed two curtains, some of the way at a time, now more and now less. They leave fast, but the air soon holds such fine water, so none stands
  // higher than a man on another's shoulders. They stand highest a hundred metres behind the craft, thin out from then on and sink, so the trail
  // has no end that one sees: what is left of it far back is foam.
  if(k>.02)for(let n=0;n<2;n++){
   const s=n?1:-1,d=w.wide*.6;side[0]=way[1]*s;side[2]=-way[0]*s;out[0]=side[0];out[1]=side[2];
   if(since[n]>=each[n]){
    const long=U*Math.min(.46,since[n]),far=long/2+3,r=luck(),big=.55+.75*r*r+.3*luck();since[n]=0;each[n]=.22+.20*luck();
    at[0]=o.x+side[0]*d-way[0]*(long/2-far);at[1]=level0+.1;at[2]=o.z+side[2]*d-way[1]*(long/2-far);
    throwWater(at,{way:out,wide:long*.86,up:Math.min((6+3*luck())*(1+1.1*w.over),w.throwUp*big*.55),go:w.throwUp*(.7+.7*luck()),feed:.10,lasts:3.2+.8*w.over,fade:1.1,much:.40*Math.min(1.4,k),size:.016,run:-s/U,loose:.7,n:3400,mist:.90});
   }
   at[0]=o.x+side[0]*d;at[1]=level0+.15;at[2]=o.z+side[2]*d;was[0]=at[0]-way[0]*step;was[1]=at[1];was[2]=at[2]-way[1]*step;for(let i=0;i<3;i++)to[i]=side[i]*.75+UP[i];
   burst('mist',k*42*dt,{p:at,was,v:[way[0]*U*.3,0,way[1]*U*.3],way:to,spread:.5,fast:[1.5,Math.min(6,w.throwUp*.4)],r:1.1,shape:'ball',size:[.9,2.1],life:[1.4,3.8],tint:[.74,.81,.88],cover:.10,vary:.2},dt);
  }
  // Double Boost: where the four streams come down, behind the lens, the water goes up. The tail stands as high as a house, for seconds, and the fire lights it from the front.
  if(w.over>.05&&k>.02){
   const g=w.over*Math.min(1,k),back=34+9*luck();at[0]=o.x-way[0]*back;at[1]=level0;at[2]=o.z-way[1]*back;was[0]=at[0]-way[0]*step;was[1]=at[1];was[2]=at[2]-way[1]*step;to[0]=-way[0]*.32;to[1]=1;to[2]=-way[1]*.32;
   const t={p:at,was,v:[way[0]*U*.10,0,way[1]*U*.10],way:to,r:1.6,shape:'ball',tint:[.76,.83,.90],vary:.2};
   burst('spray',g*620*dt+luck(),{...t,spread:.10,fast:[9,34],jitter:1.6,size:[.7,2.1],life:[1.6,3.4],cover:.30},dt);
   burst('mist',g*260*dt+luck(),{...t,spread:.30,fast:[4,24],size:[1.6,4.2],life:[2.4,5],cover:.13},dt);
   burst('drop',g*3600*dt+luck(),{...t,spread:.16,fast:[12,40],jitter:2.5,size:[.008,.03],life:[1.2,3.4],cover:.9},dt);
  }
  if(still<.02)return;
  // Standing still it blows the skin off the water, the more the harder it thrusts and the lower it stands: a thin mist that leaves the brim to all sides and
  // stays close to the water. At rest there are only a few wisps, and nothing ever stands upright. The low fronts in it are marched through on the card, so there are few of them, and none
  // is kept longer than one sees it.
  const R=w.wide,n=still*Math.min(1.3,.5+w.press),v=1.9+1.1*Math.sqrt(w.press);if(n>.15)owed+=dt*4.5*Math.min(1,1.5*n);
  while(owed>1){
   owed--;turnAt=(turnAt+1.4+2.6*luck())%6.2832;const r=R*(1.4+.6*luck());out[0]=Math.sin(turnAt);out[1]=Math.cos(turnAt);at[0]=o.x+out[0]*r;at[1]=level0-.1;at[2]=o.z+out[1]*r;
   throwWater(at,{way:out,wide:R*(.9+.7*luck()),up:v*(.7+.5*luck()),go:v*(4.2+2.4*luck()),feed:.5+.4*luck(),lasts:1.6,much:Math.min(.42,n*(.10+.34*luck()*luck())),size:.009,run:.05*(luck()*2-1),loose:.9,n:1500,mist:.72});
  }
  at[0]=o.x;at[1]=level0+.1;at[2]=o.z;
  burst('mist',n*46*dt,{p:at,v:[way[0]*U*.2,0,way[1]*U*.2],way:UP,spread:.95,fast:[2.5,9],r:R*1.6,shape:'ring',axis:UP,size:[.5,1.3],life:[.9,2.6],tint:[.80,.86,.92],cover:.07,vary:.25},dt);
  // The streams of the engines throw it backward where they land.
  for(let i=0;i<4;i++){
   const h=w.hit[i],j=o.jet[i];if(h.q<2||luck()>dt*still*Math.min(.7,h.q/18))continue;const d=j.back+h.far,v=1.8+.7*Math.sqrt(h.q);
   at[0]=o.x-way[0]*d+way[1]*j.side;at[1]=level0-.1;at[2]=o.z-way[1]*d-way[0]*j.side;out[0]=-way[0];out[1]=-way[1];
   throwWater(at,{way:out,wide:1.1+.5*h.r+luck(),up:v*(.55+.35*luck()),go:v*(2.8+1.2*luck()),feed:.5+.4*luck(),lasts:1.5,much:.34*still,size:.011,loose:.7,n:1500,mist:.72});
  }
 };
}
// A blow on the water: size in metres, 1 is a man, 5 a craft. A crown to all sides, more of it the way the thing flew, and when the hole
// falls shut a thin column out of its middle.
export function splashOf({throwWater,burst,luck=Math.random},p,size,v,level0){
 const k=Math.min(3,size),U=Math.hypot(v[0],v[2]),n=size>2.5?3:1,at=[0,level0,0],out=[0,1];let a=U>2?Math.atan2(v[0],v[2]):6.2832*luck();
 for(let i=0;i<n;i++,a+=2.1){const c=n>1?.4*size:0;out[0]=Math.sin(a);out[1]=Math.cos(a);at[0]=p[0]+out[0]*c;at[2]=p[2]+out[1]*c;
  throwWater(at,{way:out,wide:n>1?.65*size:.45*size+.4,up:(4.5+3.4*k)*(i?.6+.35*luck():1),go:(i?.12:.2)*Math.min(40,U)+1+.8*k,feed:.18+.14*k,much:1.1,size:.016+.006*k,loose:.5+.4*luck()})}
 out[0]=U>2?v[0]/U:0;out[1]=U>2?v[2]/U:1;at[0]=p[0];at[2]=p[2];
 throwWater(at,{way:out,wide:.10*size+.5,up:5.5+3.6*k,go:Math.min(6,.08*U),feed:.15+.12*k,much:.8,size:.014+.005*k,loose:.3,late:.10+.12*k,n:3500});
 burst('mist',8+16*k,{p:at,v:[v[0]*.25,0,v[2]*.25],way:UP,r:.3*size,shape:'disk',axis:UP,spread:.8,fast:[2,5+4*k],size:[.4*k,.9*k],life:[2,5],tint:[.74,.81,.88],cover:.12,vary:.2});
 return .42*Math.sqrt(G*(.45*size+.2))*Math.min(1.3,.5*size); // what the rings get of it, in kPa s
}
