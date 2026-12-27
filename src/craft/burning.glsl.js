// What fire, smoke and dust of a crash are at each place, for the one march of all smoke (sky/volumes.js, whose head says what is
// asked for here). Two places: the ball of fire with the dust at its foot, and the streams of what burns on. Text only.
export const PUFFS=8,STREAMS=8;
export const fireText=`
uniform vec4 wreckPuff[${PUFFS}]; // east and north from the eye, height above the sea in y; radius, 0 none
uniform vec4 wreckLook[${PUFFS}]; // how hot, how dense, how torn, -
uniform vec4 wreckGo[${PUFFS}];   // metres a second
uniform vec4 wreckHeart,wreckTurn; // the middle of them all and how wide that is; what its lumps are shifted by, how far out it goes in its own width, how much of the disk is seen from there
uniform vec4 wreckBase[${STREAMS}]; // where something burns, how wide
uniform vec4 wreckLean[${STREAMS}]; // from there to where its smoke is gone, how dense that is
uniform vec4 wreckTail[${STREAMS}]; // how far its lumps have run, how much wider it gets with every metre, how long its flame is, how strong
uniform vec4 wreckMid,wreckRun;    // the middle of the dust, how far out its front is; where to it is drawn long and by how much, how high it stands
uniform vec4 wreckWay,wreckTime;   // where the ground looks, how dense; its tone, a number, how far its plane is along that way, how old the dust is 0..1
void wreck(vec3 q,float t,inout float thick,inout vec3 glow,inout float ash){
 float near=1.e9,lump=1.e9,clear=9.,day_=mix(.12,1.,wreckTurn.w); // metres to the next smoke, the size of the lumps of what is here
 ash=0.;
 if(which==0){
  // One body out of many balls, each with a tail as long as the way of its last tenth of a second: where they meet there is no
  // seam, and what they are like goes over from one to the next.
  float sum=0.,heat=0.,much=0.,torn=0.,w=wreckHeart.w;vec3 on=vec3(0.);
  if(w>0.){
   // All of it is stirred: no ball stays round. The widest lumps shift the place that is asked for.
   vec3 c=(q-wreckHeart.xyz)/w;float far=length(c)-wreckTurn.z;c=c*(1.-.15*min(length(c),2.4))-vec3(wreckTurn.xy,2.3);vec4 l=far<0.?lumps(c,3.1,t/w):vec4(.63,.5,.5,.5);vec3 Q=q+w*smoothstep(0.,-.6,far)*(l.gba-.5)*vec3(1.15,.9,1.15);
   for(int i=0;i<${PUFFS};i++){vec4 a=wreckPuff[i];if(a.w<=0.)continue;vec4 s=wreckLook[i];vec3 g=wreckGo[i].xyz,d=Q-a.xyz;float v=length(g),u=clamp(dot(d,g)/max(v*v,1.),-.11,0.),e=exp(min((a.w*(1.+4.5*u*min(1.,.11*v/a.w))-length(d-g*u))/(.17*w),24.));sum+=e;heat+=e*s.x;much+=e*s.y;torn+=e*s.z;on+=e*wreckGo[i].xyz;}
   float D=.17*w*log(max(sum,1.e-9));clear=-D/w;
   if(D<-.80*w)near=min(near,-D-.70*w);
   else{
    sum=1./sum;heat*=sum;much*=sum;torn*=sum;on*=sum;
    // Its lumps grow with it. Great ones carry small ones, and those smaller ones still, and what runs outward draws them long.
    vec4 m=lumps(c+.16*(l.gba-.5),1.15,t/w),o=rough?vec4(.63):lumps(c+.07*(m.gba-.5),.40,t/w),f=rough?vec4(.63):lumps(c+.05*(o.gba-.5),.15,t/w);
    float up=.78*(l.r-.63)+.76*(m.r-.63)+.52*(o.r-.63)+.25*(f.r-.63),x=D/w+up,k=smoothstep(0.,mix(.06,.42,torn),x);
    if(k<=0.)near=min(near,max(-x*w*.5,.035*w));else{
     lump=.24*w;k*=much*mix(smoothstep(-1.,.45*w,dot(q,wreckWay.xyz)-wreckTime.z),1.,smoothstep(.2,.6,wreckWay.y));thick+=k;ash+=k*mix(1.255,1.13,sat(.5+1.1*up));go+=k*on;open=sat(.35+1.6*up)*day_;
     // Down a steep wall it hangs before the rock and thins toward it, or every rib of that would cut a line into it.
     // Soot is a good lid: a hill is dark, a crease still shows the fire, and dark clouds of it lie over all in time.
     float hill=.34*l.r+.34*m.r+.22*o.r+.10*f.r,lid=smoothstep(.40,.60,l.b*.5+m.a*.5),h=heat*(.38+.92*(1.-smoothstep(.52,.90,hill)))*(1.-lid*mix(.20,.82,sat(1.3-heat)))+.10*heat*sat(x*3.)*(1.-.8*lid);
     h=min(h,1.7);float y=smoothstep(.25,1.5,h);glow+=k*5.*pow(h,4.2)*vec3(1.,.12+.23*y,.010+.09*y*y);
    }
   }
  }
  w=wreckRun.w;
  if(w>0.){
   // What was struck off the ground runs out along it in rays: a wall of dust that rolls over at its front and lies lower behind it.
   vec3 n=wreckWay.xyz,d=q-wreckMid.xyz;float h=dot(d,n);vec3 p=d-n*h;float r=length(p);vec3 o=p/max(r,.01);
   float R=wreckMid.w*(1.+dot(o,wreckRun.xyz)),far=max(r-1.35*R-.3*w,max(h-1.9*w,-h-1.6*w));
   if(far>0.)near=min(near,far+.25*w);
   else{
    float old=wreckTime.w;vec4 f=lumps(o*.5+wreckTime.y,1.,t/R),g=lumps(o*1.35+wreckTime.y+.2*(f.gba-.5),1.,t/R);
    float flat_=smoothstep(.2,.6,n.y),ray=mix(.35,smoothstep(.30,.72,.55*g.a+.45*f.g),flat_);R*=.46+.40*f.b+.36*g.a+.34*ray;float a=r/R,H=w*(.34+.66*min(a*a,1.2))*(.40+.80*g.b+.45*ray),D=1.-length(vec2(max(0.,(r-R)/(1.5*w)+1.),max(h,0.)/H));
    vec3 c=p*(4.2/R)+n*(h/w)+wreckTime.y;vec4 l=lumps(c,3.3,t/w),m=lumps(c+.18*(l.gba-.5),1.25,t/w),e=rough?vec4(.62):lumps(c+.08*(m.gba-.5),.46,t/w);
    float up=1.10*(l.r-.60)+.62*(m.r-.62)+.32*(e.r-.62)+.40*old*(m.b-.5),x=D+up-.12*old,k=smoothstep(0.,mix(mix(1.2,.55,flat_),1.2,old),x);
    if(k<=0.)near=min(near,max(-x*w*.5,.05*w));
    k*=smoothstep(-.1,.7,clear);float sooty=1.-smoothstep(.2,1.9,clear); // hot gas pushes it aside and blackens it
    if(k>0.){lump=min(lump,.30*w);k*=wreckWay.w*mix(.40,1.15,smoothstep(.25,.95,a))*mix(.25+1.2*ray,1.,.6*old)*mix(1.,.3+1.1*l.a,old);thick+=k;ash+=k*mix(wreckTime.x+.25*l.b+.16*(1.-day_),1.2,sooty*sooty);open=sat(.42+1.3*up)*day_;}
   }
  }
  if(thick>0.){ash/=thick;go/=thick;}
 }else{
  float sum=0.;open=0.;
  for(int i=0;i<${STREAMS};i++){
   vec4 a=wreckBase[i],b=wreckLean[i],c=wreckTail[i];if(a.w<=0.)continue;
   // Over what lies there it rises, and the wind takes it the more the longer it has been under way; behind what flies it stays back.
   float L=length(b.xyz);vec3 e=b.xyz/L,d=q-a.xyz;float s=sat(dot(d,e)/L);d.xz-=b.xz*(pow(s,1.45)-s)*sat(e.y*1.6);
   float h=dot(d,e);d-=e*h;float R=a.w+c.y*max(h,0.),r=length(d),far=max(max(r-1.35*R,h-L*1.02),-h-1.1*a.w);
   if(far>0.){near=min(near,far+.12*R);continue;}
   s=sat(h/L);vec2 v=d.xz-e.xz*d.y/max(1.+e.y,.06);
   // Every height has the same lumps in its own size, and they run along it.
   vec3 p=vec3(v.x/R,log(R/a.w)/c.y-c.x,v.y/R);p.xz+=mix(.06,.24,s)*vec2(sin(p.y*1.7453),cos(p.y*1.7453+1.));
   vec4 l=lumps(p,1.8,t/R),m=lumps(p+.10*(l.gba-.5),.6,t/R),o=rough?vec4(.6):lumps(p+.05*(m.gba-.5),.225,t/R);
   float up=1.65*(l.r-.60)+1.05*(m.r-.61)+.42*(o.r-.6),x=.60+up-length(p.xz),f_=a.w*c.z,k=smoothstep(0.,mix(.08,.40,s),x)*b.w*(1.-smoothstep(.45,1.,s+.22*(l.b-.5)))/(1.+.05*R*R)*smoothstep(-.4,.5+1.6*(c.z-1.),h/a.w);
   sum+=k;if(k>0.){lump=min(lump,max(.20*R,.2/k));open+=k*sat(.30+1.15*up);ash+=k*mix(1.255,1.12,sat(.5+.8*up));go+=k*e*7.;}else near=min(near,max(-x*R*.5,.06*R));
   // Its flames: between the lumps, longer now here and now there.
   if(c.w>.02&&h<5.*f_){
    v/=a.w;vec3 w=vec3(v.x,h/(2.1*f_)-2.5*c.x,v.y);vec4 f=lumps(w,1.5,t/a.w),g=lumps(w+.10*(f.gba-.5),.5,t/a.w);
    float u=max(h,0.)/(f_*(1.5+4.2*sat(1.6*f.a-.35))*min(1.,L/(6.6*f_))*mix(.45,1.,c.w)),y=.98-.60*u+2.2*(f.r-.6)+.95*(g.r-.6)-length(vec3(v+(f.gb-.5)*1.1*u,min(1.15*h/a.w,0.)))*.92,z=smoothstep(0.,.30,y)*(1.-smoothstep(.75,1.15,u))*(1.1/a.w)*sat(4.*c.w);
    if(z>0.){float w=sat(.40+.70*y-.30*u);sum+=z;ash+=1.2*z;open+=z;lump=min(lump,.22*a.w);glow+=z*4.7*pow(w,2.5)*vec3(1.,.13+.27*w,.012+.09*w*w);}
   }
  }
  if(sum>0.){thick+=sum;ash/=sum;go/=sum;open*=day_/sum;}
 }
 // Where there is smoke: how fine it is, but no farther than to what is denser. Where there is none: how far it is to the next.
 room=thick>0.?min(lump,max(near,.4*lump)):near;
}`;
