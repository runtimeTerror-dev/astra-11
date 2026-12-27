// Lamps: every light in the world that is not the disk. A burner, a blast, a fountain of lava, a flash in the ash.
// Whoever makes light says so once a frame in its tick, and rock, water, hull, smoke and spray answer to the same few.
import {smooth} from '../base/maths.js';

export const LAMPS=12,lamps={asked:[],n:0,missed:0,at:new Float32Array(4*LAMPS),to:new Float32Array(4*LAMPS),tint:new Float32Array(4*LAMPS)};
// p on the chart; rgb the strength: one unit gives a white surface at one metre a radiance of 1/pi times pi, that is 1;
// r how big the glowing thing is; reach where its light has gone; to its other end, if it is long; haze: how much of its glow in the haze round it is drawn.
export function lamp(p,rgb,r=.3,reach=250,to=null,haze=1){if(rgb[0]+rgb[1]+rgb[2]>1e-4)lamps.asked.push({p,rgb,r,reach,to,haze})}
// The ones that matter most to the picture: bright, near the lens, and before it rather than behind.
export function lampsFrame(eye,ahead){
 const L=lamps,list=L.asked;
 for(const q of list){
  const d=[0,1,2].map(i=>(q.to?(q.p[i]+q.to[i])/2:q.p[i])-eye[i]),far=Math.hypot(...d),off=Math.max(0,-(d[0]*ahead[0]+d[1]*ahead[1]+d[2]*ahead[2])-q.reach);
  q.worth=(.3*q.rgb[0]+.6*q.rgb[1]+.1*q.rgb[2])*q.reach*q.reach/(q.reach*q.reach+far*far+8*off*off)/(1+far*.004);
 }
 list.sort((a,b)=>b.worth-a.worth);L.n=Math.min(LAMPS,list.length);L.missed=Math.max(0,list.length-LAMPS);
 const next=list[LAMPS]?.worth||0;
 for(let i=0;i<LAMPS;i++){
  const q=list[i];if(!q){L.at.fill(0,4*i,4*i+4);L.tint.fill(0,4*i,4*i+4);continue}
  // The last of them come and go softly, so that nobody sees the choice.
  const k=next?smooth(0,.35,1-next/Math.max(q.worth,1e-9)):1;
  L.at.set([q.p[0]-eye[0],q.p[1]-eye[1],q.p[2]-eye[2],q.reach],4*i);L.to.set(q.to?[q.to[0]-q.p[0],q.to[1]-q.p[1],q.to[2]-q.p[2],q.r]:[0,0,0,q.r],4*i);L.tint.set([q.rgb[0]*k,q.rgb[1]*k,q.rgb[2]*k,q.haze],4*i);
 }
 L.asked=[];
}
export const lampVars=()=>({lampAt:lamps.at,lampTo:lamps.to,lampTint:lamps.tint,lampsOn:[lamps.n]});
// Needs nothing but itself. p: place from the eye, as the craft and the near land have it.
export const lampShape=`
uniform vec4 lampAt[${LAMPS}],lampTo[${LAMPS}],lampTint[${LAMPS}];uniform float lampsOn; // from the eye, reach; to its other end, radius; strength, glow in the haze
vec3 lampPoint(int i,vec3 p){vec3 a=lampAt[i].xyz-p,b=lampTo[i].xyz;float k=dot(b,b);return a+b*(k>0.?clamp(-dot(a,b)/k,0.,1.):0.);}
float lampFall(int i,float k){float x=k/(lampAt[i].w*lampAt[i].w);x=max(0.,1.-x*x);return x*x/(k+lampTo[i].w*lampTo[i].w);}
// What falls on a surface at p with its face toward n. soft: 0 a hard surface, 1 one that lets light through.
vec3 lamplight(vec3 p,vec3 n,float soft){
 vec3 sum=vec3(0.);
 for(int i=0;i<${LAMPS};i++){
  if(float(i)>=lampsOn)break;
  vec3 d=lampPoint(i,p);float k=dot(d,d);if(k>lampAt[i].w*lampAt[i].w)continue;
  sum+=lampTint[i].rgb*lampFall(i,k)*max(0.,mix(dot(n,d)/sqrt(k+1.e-4),1.,soft*.5));
 }
 return sum;
}
// And its glint, for an eye in the way v from the surface. a: roughness squared, f0: what it mirrors straight on.
vec3 lampgloss(vec3 p,vec3 n,vec3 v,float a,vec3 f0){
 vec3 sum=vec3(0.),r=reflect(-v,n);float nv=max(dot(n,v),.02);
 for(int i=0;i<${LAMPS};i++){
  if(float(i)>=lampsOn)break;
  // The point of the lamp that lies nearest to the mirrored line of sight.
  vec3 A=lampAt[i].xyz-p,b=lampTo[i].xyz;float bb=dot(b,b);
  if(bb>0.){float rb=dot(r,b);A+=b*clamp((dot(r,A)*rb-dot(A,b))/max(bb-rb*rb,1.e-4),0.,1.);}
  vec3 c=dot(A,r)*r-A;float R=lampTo[i].w;A+=c*clamp(R/max(length(c),1.e-4),0.,1.);
  float k=max(dot(A,A),1.e-4),l=sqrt(k),nl=dot(n,A)/l;if(nl<=0.||k>lampAt[i].w*lampAt[i].w)continue;
  vec3 h=normalize(A/l+v);float nh=max(dot(n,h),0.),w=clamp(a+R/(2.*l),0.,1.),q=nh*nh*(a*a-1.)+1.,D=a*a/(3.1416*q*q)*(a*a)/(w*w);
  sum+=lampTint[i].rgb*lampFall(i,k)*nl*D*(f0+(1.-f0)*pow(1.-max(dot(h,v),0.),5.))*3.1416/(4.*mix(nl*nv,1.,.25+a*.5));
 }
 return sum;
}
// Light on smoke, spray and haze at p, from all sides.
vec3 lampair(vec3 p){vec3 sum=vec3(0.);for(int i=0;i<${LAMPS};i++){if(float(i)>=lampsOn)break;vec3 d=lampPoint(i,p);float k=dot(d,d);if(k<lampAt[i].w*lampAt[i].w)sum+=lampTint[i].rgb*lampFall(i,k)*.35;}return sum;}
`;
