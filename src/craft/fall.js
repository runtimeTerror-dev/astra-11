// What has come off over the planet falls, and falls as what it is: a plate flutters, an engine drops like a stone, a wing
// sails for a while. It strikes the ground with a corner first, tumbles, slides far on ice, splashes, sinks in lava, and in the
// end lies there. Near the hole craft/hurt.js moves the wrecks, with the gas and the tide.
//
// A wreck of hurt.bodies gets here: at, its middle in chart metres; go, m/s along the axes of the chart; turn, a quaternion that
// takes the craft's axes to the chart's; spin, rad/s along the axes of the chart. All the rest it has already: box (its size
// along the craft's axes), mass, area, n (the way its plates look), heat, parts. round: the number of the axis about which it
// rolls, for what is a drum and no box. swim: how many times its own weight it is lifted by when all of it is under water.
// Pure numbers, so that it runs in Node as well: node tools/test/node/falling.mjs
const G=11,AIR=1.2,clamp=(x,a,b)=>x<a?a:x>b?b:x;
export const turned=(q,v,o=[0,0,0])=>{const x=q[0],y=q[1],z=q[2],w=q[3],X=v[0],Y=v[1],Z=v[2],a=2*(y*Z-z*Y),b=2*(z*X-x*Z),c=2*(x*Y-y*X);o[0]=X+w*a+y*c-z*b;o[1]=Y+w*b+z*a-x*c;o[2]=Z+w*c+x*b-y*a;return o};
export function quat(axes){ // from three axes, the pictures of right, up and nose
 const [[a,d,g],[b,e,h],[c,f,i]]=axes,t=a+e+i;let q;
 if(t>0){const s=2*Math.sqrt(t+1);q=[(h-f)/s,(c-g)/s,(d-b)/s,s/4]}
 else if(a>e&&a>i){const s=2*Math.sqrt(1+a-e-i);q=[s/4,(b+d)/s,(c+g)/s,(h-f)/s]}
 else if(e>i){const s=2*Math.sqrt(1+e-a-i);q=[(b+d)/s,s/4,(f+h)/s,(c-g)/s]}
 else{const s=2*Math.sqrt(1+i-a-e);q=[(c+g)/s,(f+h)/s,s/4,(d-b)/s]}
 return q;
}
// One number after the other for the roughness of the rock, a row of its own so that nobody else's changes.
let seed=5;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
// Forty of these a frame, several steps each: all of it works in the same few places of memory.
const E=[0,1,2].map(()=>[0,0,0]),I=[0,0,0],H=[0,0,0],n=[0,0,0],r=[0,0,0],f=[0,0,0],P=[0,0,0],T=[0,0,0],t=[0,0,0],u=[0,0,0],m_=[0,0,0],touch=[0,0,0],still=[0,0,0];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>Math.sqrt(a[0]*a[0]+a[1]*a[1]+a[2]*a[2]);
const cross=(a,b,o)=>{const x=a[1]*b[2]-a[2]*b[1],y=a[2]*b[0]-a[0]*b[2],z=a[0]*b[1]-a[1]*b[0];o[0]=x;o[1]=y;o[2]=z;return o};
const axesOf=q=>{const [x,y,z,w]=q;E[0][0]=1-2*(y*y+z*z);E[0][1]=2*(x*y+w*z);E[0][2]=2*(x*z-w*y);E[1][0]=2*(x*y-w*z);E[1][1]=1-2*(x*x+z*z);E[1][2]=2*(y*z+w*x);E[2][0]=2*(x*z+w*y);E[2][1]=2*(y*z-w*x);E[2][2]=1-2*(x*x+y*y)};
// A turning force per kilogram to a change of spin.
const turnBy=(a,o)=>{const c0=dot(E[0],a)/I[0],c1=dot(E[1],a)/I[1],c2=dot(E[2],a)/I[2];for(let i=0;i<3;i++)o[i]=E[0][i]*c0+E[1][i]*c1+E[2][i]*c2;return o};
// How much easier the point at r gives way along d than the middle would.
const give=d=>{cross(r,d,T);turnBy(T,T);cross(T,r,T);return 1+dot(T,d)};
function spun(q,w,h){
 const l=len(w);if(l<1e-7)return;const s=Math.sin(l*h/2)/l,c=Math.cos(l*h/2),e=w[0]*s,g=w[1]*s,k=w[2]*s,x=q[0],y=q[1],z=q[2],a=q[3];
 q[0]=c*x+a*e+g*z-k*y;q[1]=c*y+a*g+k*x-e*z;q[2]=c*z+a*k+e*y-g*x;q[3]=c*a-e*x-g*y-k*z;const L=Math.hypot(q[0],q[1],q[2],q[3]);for(let i=0;i<4;i++)q[i]/=L;
}
// Energy of its way and its turning, per kilogram.
const power=(v,w)=>{let s=dot(v,v);for(let k=0;k<3;k++){const c=dot(E[k],w);s+=I[k]*c*c}return s/2};
// The outermost point of it against the way n: it goes to r, from the middle. How far that is. Lying on a face it is the middle
// of that face, on a drum the line below its axis.
function lowest(b){
 let deep=0;const a=b.round;r[0]=r[1]=r[2]=0;
 for(let k=0;k<3;k++){if(a!==undefined&&k!==a)continue;const c=dot(E[k],n),l=Math.tanh(5*c)*H[k];deep+=Math.abs(c)*H[k];for(let i=0;i<3;i++)r[i]-=E[k][i]*l}
 if(a!==undefined){const c=dot(E[a],n),R=(H[(a+1)%3]+H[(a+2)%3])/2,l=Math.sqrt(Math.max(0,1-c*c)),s=R*Math.min(1,l*4)/Math.max(l,1e-3);deep+=R*l;for(let i=0;i<3;i++)r[i]-=(n[i]-E[a][i]*c)*s}
 return deep;
}
// world: {ground(x,z) the rock, the ice or the top of the lava, kind(x,z,y) 'rock' 'ice' 'sea' 'lava', level(x,z) the top of the
// water, wind(p) m/s, shed(b,hard,n) breaks something off b, say(event)}
// Moves one wreck by dt seconds. False: it is gone.
export function fall(b,dt,world){
 if(b.lies){b.still+=dt;return true}
 const p=b.at,v=b.go,w=b.spin,q=b.turn,m=b.mass;for(let i=0;i<3;i++)H[i]=Math.max(.03,b.box[i]/2);
 // A box of that size. Its weight sits further in than in a solid one, so it turns a little easier.
 for(let i=0;i<3;i++){const a=H[(i+1)%3],c=H[(i+2)%3];I[i]=Math.max(1e-4,.30*(a*a+c*c))}// per kilogram
 // Close to the ground no step is longer than half a metre: at the speed of a crash it would find itself inside the rock.
 const way=len(v)*dt,over0=p[1]-b.size-Math.max(world.ground(p[0],p[2]),world.ground(p[0]+v[0]*dt,p[2]+v[2]*dt)),near=!b.wet&&over0<way*1.2+.5;
 const steps=Math.max(1,Math.ceil(dt/.0125),near?Math.min(32,Math.ceil(way/.5)):1),h=dt/steps;
 const rho=AIR*Math.exp(-Math.max(0,p[1])/6500),air=world.wind?world.wind(p):still;
 for(let s=0;s<steps;s++){
  axesOf(q);
  // Air. What stands across the stream is pressed along its own face, and a little is dragged along. The press takes hold ahead of
  // the middle, more so the flatter it lies in the stream: that is what makes a plate rock, turn over and sail.
  if(!b.wet){
   u[0]=v[0]-air[0];u[1]=v[1]-air[1];u[2]=v[2]-air[2];const U=len(u);
   if(U>.05&&rho>.001){
    turned(q,b.n,n);const c=dot(u,n)/U,flat=clamp(b.area/Math.max(.02,2*(H[0]*H[1]+H[1]*H[2]+H[0]*H[2])*1.1),.15,1),F=.5*rho*U*U*b.area/m,press=-F*1.15*flat*c,drag=F*(.10+.55*(1-flat));
    // No force of the air may do more in one step than stop it.
    const most=.5*U/h,k=Math.min(1,most/(Math.abs(press)+drag+1e-9));for(let i=0;i<3;i++)v[i]+=(n[i]*press-u[i]/U*drag)*k*h;
    let l=0;for(let i=0;i<3;i++){t[i]=u[i]-n[i]*c*U;l+=t[i]*t[i]}l=Math.sqrt(l)||1;const ahead=.24*(1-.75*Math.abs(c))*Math.min(b.size,1.6);
    for(let i=0;i<3;i++){t[i]*=ahead/l;m_[i]=n[i]*press*k}cross(t,m_,T);turnBy(T,T);const calm=Math.exp(-h*Math.min(20,.5*rho*U*b.area/m*b.size*1.4+.04));
    for(let i=0;i<3;i++)w[i]=(w[i]+T[i]*h)*calm;
   }
   v[1]-=G*h;
  }else if(b.wet==='sea'){
   // In water it is held up by what it presses aside, and fills. It rides on the waves as long as it swims. What comes in with its end
   // first dives like a dart, what comes in broadside stands at once.
   const U=len(v)||1;let front=0,face=1e-6;for(let i=0;i<3;i++){const a=H[(i+1)%3]*H[(i+2)%3];front+=a*Math.abs(dot(E[i],v))/U;face=Math.max(face,a)}
   b.wetFor+=h;const top=world.level?world.level(p[0],p[2]):0,e=Math.max(.12,Math.min(b.size,.35*b.size+.25)),under=clamp((top-p[1])/(2*e)+.5,0,1),lift=G*Math.max(.12,(b.swim??.5)-.045*b.wetFor)*under,fast=170*b.area*Math.min(1,front/face)/m*U,k=1-Math.exp(-h*under*(1.1+fast)),turns=1-Math.exp(-h*(.4+2.4*under+.5*Math.min(8,fast)));
   v[1]+=(lift-G)*h;for(let i=0;i<3;i++){v[i]-=v[i]*k;w[i]*=1-turns}
   // It lies flat on it in the end.
   turned(q,b.n,n);const c=n[1]<0?-1:1,l=1.6*h*under;w[0]+=n[2]*-c*l;w[2]+=n[0]*c*l;
  }else{
   const k=1-Math.exp(-h*9);b.wetFor+=h;v[0]-=v[0]*k;v[1]+=(-.10-v[1])*k;v[2]-=v[2]*k;for(let i=0;i<3;i++)w[i]*=1-k;b.heat=Math.max(b.heat,Math.min(1450,b.heat+420*h));
  }
  for(let i=0;i<3;i++)p[i]+=v[i]*h;spun(q,w,h);
  if(b.wet)continue;
  const g=world.ground(p[0],p[2]),reach=b.size,sea=world.level?world.level(p[0],p[2]):0;
  if(p[1]-reach>Math.max(g,sea)+.02)continue;
  const kind=world.kind?world.kind(p[0],p[2],g):g<sea?'sea':'rock',level=kind==='sea'?sea:g;
  if(kind==='sea'||kind==='lava'){
   if(p[1]-.3*reach>level)continue;
   const V=len(v);
   // A flat stone skips. So does a piece of skin that comes in low, once or twice.
   if(kind==='sea'&&V>45&&-v[1]<.62*V&&(b.skips||0)<3&&b.light>.03*(1+(b.skips||0))&&v[1]<0){
    b.skips=(b.skips||0)+1;world.say?.({type:'splash',p:[p[0],level,p[2]],size:clamp(.30*Math.cbrt(m)*Math.sqrt(-v[1]/30),.12,3.5),mass:m,heat:b.heat,v:[v[0],v[1],v[2]],skips:true});
    p[1]=level+.3*reach;v[1]*=-(.16+.20*rnd());const l=.62+.14*rnd();v[0]*=l;v[2]*=l;for(let i=0;i<3;i++)w[i]+=(rnd()-.5)*Math.min(14,V/12)/Math.max(.6,reach);continue;
   }
   b.wet=kind;b.wetFor=0;world.say?.({type:kind==='sea'?'splash':'throw',p:[p[0],level,p[2]],size:clamp(.45*Math.cbrt(m)*Math.sqrt(Math.min(V,160)/60),.15,6),mass:m,heat:b.heat,v:[v[0],v[1],v[2]]});
   if(kind==='sea')b.heat=Math.min(b.heat,420);else for(let i=0;i<3;i++){v[i]*=.22;w[i]*=.4}continue;
  }
  // The ground's slope, and the corner that touches it.
  const e=.6+.25*reach,gx=(world.ground(p[0]+e,p[2])-world.ground(p[0]-e,p[2]))/(2*e),gz=(world.ground(p[0],p[2]+e)-world.ground(p[0],p[2]-e))/(2*e),gl=Math.sqrt(gx*gx+1+gz*gz);
  n[0]=-gx/gl;n[1]=1/gl;n[2]=-gz/gl;axesOf(q);
  const deep=lowest(b),over=(p[1]-g)*n[1]-deep;if(over>0)continue;
  // Lying there it rises gently. What came in deep is put back at once.
  const up=over<-.15?-over-.1:Math.min(-over*.8,2.5*h);for(let i=0;i<3;i++)p[i]+=n[i]*up;
  cross(w,r,touch);for(let i=0;i<3;i++)touch[i]+=v[i];const ice=kind==='ice',into=dot(touch,n);
  if(into<0){
   // Rock is not smooth. The harder it strikes, the more the piece feels the one face that it meets, and where that looks it goes.
   const hard0=-into,rough=(ice?.10:.42)*Math.min(1,Math.max(0,hard0-3)/45);
   if(rough>0){for(let i=0;i<3;i++)t[i]=n[i]+rough*(rnd()+rnd()-1)*1.4;const l=len(t),c=dot(t,touch)/l;if(c<0)for(let i=0;i<3;i++)n[i]=t[i]/l}
   const hard=-dot(touch,n),had=power(v,w),kn=give(n);
   // At the speed of a crash metal gives way instead of springing back, and what grinds over rock at that speed runs on its own melt.
   let slide=0;for(let i=0;i<3;i++){t[i]=touch[i]+n[i]*hard;slide+=t[i]*t[i]}slide=Math.sqrt(slide);
   const bounce=hard<1.2?0:clamp(.34-.05*Math.log10(m+1),.10,.32)*(ice?.8:1)*(rough?.6+.8*rnd():1)/(1+hard/85),j=(1+bounce)*hard/kn,rub=ice?.10+.15*Math.min(1,slide/90):(.85+.35*Math.min(1,slide/120))/(1+hard/420);
   f[0]=f[1]=f[2]=0;
   if(slide>1e-3){for(let i=0;i<3;i++)t[i]/=-slide;const a=Math.min(slide/give(t),rub*j);for(let i=0;i<3;i++)f[i]=t[i]*a}
   for(let i=0;i<3;i++)P[i]=n[i]*j+f[i];cross(r,P,T);turnBy(T,T);for(let i=0;i<3;i++){v[i]+=P[i];w[i]+=T[i]}
   // What bursts against rock throws itself aside along it, one piece further than the other.
   if(rough>0&&hard>25){const a=hard*(.03+.19*rnd()*rnd())*(ice?.4:1);let c=0;for(let i=0;i<3;i++){t[i]=rnd()-.5;c+=t[i]*n[i]}for(let i=0;i<3;i++)t[i]-=c*n[i];const l=len(t)||1;for(let i=0;i<3;i++)v[i]+=t[i]/l*a+n[i]*a*.22}
   // Both pushes were worked out by themselves. Together they may never leave more than there was.
   const has=power(v,w);if(has>had){const l=Math.sqrt(had/has);for(let i=0;i<3;i++){v[i]*=l;w[i]*=l}}
   // Nothing of its size turns faster than its skin holds.
   const spin=len(w),fast=45/Math.max(.4,reach);if(spin>fast)for(let i=0;i<3;i++)w[i]*=fast/spin;
   // What is said about it: only a real blow, and not twenty of them a second.
   if(hard>1.5&&(b.said=(b.said??9))>.09){
    b.said=0;b.blows=(b.blows||0)+1;const c=[n[0],n[1],n[2]];
    world.say?.({type:'debris',p:[p[0]+r[0],p[1]+r[1],p[2]+r[2]],n:c,v:[v[0],v[1],v[2]],slip:slide,force:clamp(hard*Math.sqrt(m)/420,.01,1),mass:m,heat:b.heat,on:kind,of:b});
    if(hard>9&&b.parts.length>1&&world.shed){world.shed(b,hard,c);for(let i=0;i<3;i++)H[i]=Math.max(.03,b.box[i]/2);for(let i=0;i<3;i++){const a=H[(i+1)%3],d=H[(i+2)%3];I[i]=Math.max(1e-4,.30*(a*a+d*d))}}
   }
   // Lying there it does not rock for ever, but a drum rolls on.
   const roll=Math.exp(-h*(b.round!==undefined&&slide<.25*len(v)+.3?.55:hard<.6?16:hard<1.5?5:.4));for(let i=0;i<3;i++)w[i]*=roll;
   b.rub=slide;b.on=kind;b.down=.05;
  }
  b.said=(b.said??9)+h;if(b.down>0)b.down-=h;
  if(len(v)<.45&&len(w)<.7){b.calm=(b.calm||0)+h;if(b.calm>.45){b.lies=true;b.still=0;v[0]=v[1]=v[2]=w[0]=w[1]=w[2]=0;break}}else b.calm=0;
 }
 // What sinks is gone six metres down. What swims comes up again.
 return !(b.wet&&(p[1]<(world.level?world.level(p[0],p[2]):0)-(b.wet==='sea'&&(b.swim??.5)-.045*b.wetFor>1?40:6)||b.wetFor>14)||p[1]<-200);
}
