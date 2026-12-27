// How a glowing cloud looks. From above it is a picture of heights: every billow of the solver leaves its dome in it and the highest wins.
// That is softened into fields that say what a march through the air wants to know, and the march then eats domes on domes out of it, so
// that heads stand before heads, hide each other, have a rim that lets light through and move with the gas. A net over the same heights
// tells the march where to begin. Places are metres east and north of the vent and above it.
import {hashes,skinOf,tone} from './volcano.glsl.js';
import {bySun,rides,sunShape} from './billows.glsl.js';

export const BODY=768,FIELD=512,HULL=144;
const place=`
uniform sampler2D soil,body,lumps;uniform highp sampler2DArray veil_; // the land, the heights of the smoke over it, what the solver says
uniform vec4 field,patch_,turns; // field.w: seconds. patch_: west and south edge of the picture of the heights, one over its width, its texels to a metre
float landAt_(vec2 q){return textureLod(soil,(q-field.xy)*field.z,0.).r;}
vec4 flowOf(vec2 q){vec2 u=(q-field.xy)*field.z;return mix(textureLod(veil_,vec3(u,turns.z+2.),0.),textureLod(veil_,vec3(u,turns.w+2.),0.),turns.x);}
`;
// What is there without any billow: wide domes that ride along, two copies, one growing while the other goes.
export const baseShape=place+`
float ride(vec2 q,vec2 go,float size,float T){
 float h=0.;for(int i=0;i<2;i++){
  float f=field.w/T+.5*float(i),k=floor(f);f-=k;float w=1.-abs(2.*f-1.);
  h=max(h,textureLod(lumps,(q-go*(f-.5)*T)/size+mod(k,64.)*vec2(.37,.71)+float(i)*.43,log2(512./(size*patch_.w))).r*(.7+.3*f)-(1.-smoothstep(0.,.55,w))*.6);}
 return h;
}
void main(){
 vec2 q=patch_.xy+uv/patch_.z;vec4 f=flowOf(q);float S=f.r;if(S<3.){frag=vec4(0.);return;}
 // What has just run over a place stands in hard lumps, what the wind has had for a while lies wide and smooth.
 float old=1.-smoothstep(.55,.95,f.a);
 frag=vec4(max(0.,S*(.36+.22*old+.62*ride(q,f.gb,2600.,11.)*(1.-.35*old))+min(S*.45,190.)*ride(q,f.gb,1000.,7.)*(1.-.45*old)),0.,0.,1.);
}`;
export const domeVertex=rides+hashes+`
uniform vec4 patch_;flat out vec4 ball,roll;flat out vec3 brow,side;out vec2 at;
void main(){
 gl_Position=vec4(2.,2.,2.,1.);ball=roll=vec4(0.);brow=side=vec3(0.);at=vec2(0.);
 vec4 b=mix(a0,a1,turns.x);if(b.w<1.||a2.w<.05)return;
 float R=b.w*1.2;at=b.xz+R*(vec2[6](vec2(0.,0.),vec2(1.,0.),vec2(0.,1.),vec2(0.,1.),vec2(1.,0.),vec2(1.,1.))[gl_VertexID]*2.-1.);gl_Position=vec4((at-patch_.xy)*patch_.z*2.-1.,0.,1.);
 // One that fades sinks into the rest.
 ball=vec4(b.xyz-vec3(0.,b.w*.9*(1.-smoothstep(.05,.7,a2.w)),0.),b.w);brow=normalize(vec3(a3.x,sqrt(max(.05,1.-dot(a3.xy,a3.xy))),a3.y));side=normalize(cross(brow,vec3(.02,.1,1.)));
 roll=vec4(mix(a2.x,a2.y,turns.x),a2.z*8.5,b.w*patch_.w,0.);
}`;
export const domeFragment=place+`
flat in vec4 ball,roll;flat in vec3 brow,side;in vec2 at;layout(location=0) out vec4 frag;
`+hashes+skinOf+`void main(){
 vec2 r=at-ball.xz;float m=dot(r,r),R=ball.w,lod=log2(512./(6.2832*max(roll.z,1.)))+.4;if(m>R*R*1.44)discard;
 vec3 v=vec3(r.x,sqrt(max(R*R-m,0.)),r.y);float q=R*(.80+.38*skinOf(normalize(v),lod));if(m>q*q)discard;
 // Where the wind has had it for a while they have run into one another.
 frag=vec4(ball.y-.5*ball.w*(1.-smoothstep(.5,.92,flowOf(ball.xz).a))+sqrt(q*q-m)-landAt_(at),0.,0.,1.);
}`;
// Three pictures: 0 how high the smoke stands, softened so that no wall is steeper than its billows, where its skin looks, how much it
// stands out over what is round it; 1 the thin smoke: how high, how much of it a metre has, heat, steam; 2 how fast it goes, how full of
// ash it still is, the height of the land.
export const fieldShape=place+`
layout(location=0) out vec4 high;layout(location=1) out vec4 thin;layout(location=2) out vec4 move;
float over(vec2 q,float l){return textureLod(body,(q-patch_.xy)*patch_.z,l).r;}
void main(){
 vec2 q=patch_.xy+gl_FragCoord.xy/(${FIELD}.*patch_.z);float r=max(34.,1.2/(${FIELD}.*patch_.z)),l=log2(max(r*.8*patch_.w,1.)),H=over(q,l)*.30;vec2 g=vec2(0.);
 vec4 f=flowOf(q);
 for(int i=0;i<8;i++){float a=float(i)*.7854;vec2 w=vec2(cos(a),sin(a));float h=over(q+w*r,l);H+=h*.0875;g+=w*h*.25/r;}
 float e=45.;g+=vec2(landAt_(q+vec2(e,0.))-landAt_(q-vec2(e,0.)),landAt_(q+vec2(0.,e))-landAt_(q-vec2(0.,e)))/(2.*e);
 float wide=over(q,log2(max(260.*patch_.w,1.)));vec3 n=normalize(vec3(-g.x,1.,-g.y));vec2 u=(q-field.xy)*field.z;
 high=vec4(H,n.x,n.z,sat(.5+(H-wide)/(.45*wide+30.)));thin=mix(textureLod(veil_,vec3(u,turns.z),0.),textureLod(veil_,vec3(u,turns.w),0.),turns.x);
 move=vec4(f.gb,f.a,landAt_(q));
}`;
// The net: high enough for all that the march can find under it.
export const hullVertex=`
uniform sampler2D high,thin_,move_;uniform vec4 patch_,net,part_; // part_.x: how much of its height counts, .y: 1 with the thin smoke
uniform mat3 stand;uniform vec3 from;
`+bySun+`
out float far_;
void main(){
 int n=int(net.w),k=gl_VertexID/6;vec2 c=vec2[6](vec2(0.,0.),vec2(1.,0.),vec2(0.,1.),vec2(0.,1.),vec2(1.,0.),vec2(1.,1.))[gl_VertexID%6],q=net.xy+(vec2(k%n,k/n)+c)*net.z,u=(q-patch_.xy)*patch_.z;
 float H=0.,T=0.,e=.62*net.z*patch_.z;for(int i=0;i<9;i++){vec2 w=u+(vec2(i%3,i/3)-1.)*e*part_.y;H=max(H,textureLod(high,w,0.).r);if(part_.y>.5)T=max(T,textureLod(thin_,w,0.).r);}
 float S=part_.y>.5?max(H>1.?H*1.05+24.:0.,T>1.?T*1.35+12.:0.):H*part_.x;vec3 p=vec3(q.x,textureLod(move_,u,0.).a+(S>8.?S:-60.),q.y);p.y-=dot(q,q)/(2.*RP);
 vec3 r=stand*(p-from);if(sunny>.5){far_=dot(p,sunAt);gl_Position=toSun(p);}else{far_=length(r);gl_Position=onScreen(r);}
}`;
export const flowMarch=head=>head+tone+sunShape+`
uniform highp sampler2D hull,dist;uniform sampler2D high,thin_,move_;uniform mat3 stand;uniform vec3 from;
uniform vec4 patch_;
uniform vec4 split;  // toward the vent from the eye, how far it is; 1 behind the column alone, 2 before it alone
uniform vec4 showAt; // how much of it is left from afar, 1 if the eye is in it, how dark a shadow it throws on the land, 1 if there are balls before it
uniform vec4 high_;  // how high its top is at most
// Domes on domes that ride with the gas and rise in it: two copies, one grows while the other goes, pushed through each other so that they
// stay sharp. who: the copy that one sees, and where in the noise, for asking the same one again.
float headsAt(vec3 p,vec3 v,float size,float T,float foot,out vec4 n,out vec3 at){
 float best=-1.;n=vec4(0.);at=vec3(0.);
 for(int i=0;i<2;i++){
  float f=field.w/T+.5*float(i),k=floor(f);f-=k;float w=1.-abs(2.*f-1.);vec3 q=(p-v*(f-.5)*T)/size+mod(k,64.)*vec3(.37,.71,.13)+float(i)*.43;
  vec4 a=textureLod(curl,q,log2(foot/size*96.));float s=a.r-.42*(1.-smoothstep(0.,.5,w));if(s>best){best=s;n=a;at=q;}
 }
 return best;
}
void main(){
 if(!lineOfSight())discard;
 vec3 d=way*stand,o=from;ivec2 k=ivec2(gl_FragCoord.xy);fade=showAt.x;float ta=showAt.y>.5?0.:texelFetch(hull,k,0).r,tb=end;if(showAt.w>.5)tb=min(tb,texelFetch(dist,k,0).r);
 // The part of the way that is asked for.
 float a_=dot(d.xz,split.xy),cut=abs(a_)>1.e-4?split.z/a_:-1.;
 if(split.w>.5){bool back=cut>0.;if(split.w<1.5){if(!back)discard;ta=max(ta,cut);}else if(back)tb=min(tb,cut);}
 if(d.y>0.)tb=min(tb,(high_.x-o.y)/d.y);if(ta>=tb)discard;
 Sum s=Sum(vec4(0.),1.,0.,0.);vec3 go=vec3(0.);
 float dice=white(gl_FragCoord.xy),t=ta+dice*4.,seen=-1.e9,sh=1.,c_=dot(d,sunAt),gap=0.,open=1.,lamps_=0.;vec3 l=vec3(0.);bool lit_=false;
 int its=0;
 for(int i=0;i<64;i++){
  if(t>=tb||s.trans<.045)break;its=i;
  vec3 p=o+d*t;p.y+=dot(p.xz,p.xz)/(2.*RP);vec2 u=(p.xz-patch_.xy)*patch_.z;
  vec4 A=textureLod(high,u,0.),C=textureLod(move_,u,0.),B=textureLod(thin_,u,0.);
  float h=max(p.y-C.a,0.),foot=t*lens.x*2.,ny=sqrt(max(.04,1.-dot(A.gb,A.gb))),top=(A.r+10.-h)*ny,veil=B.r*1.35+10.-h;if(B.g<=0.)veil=-1.e3;
  // Above all of it.
  if(top<0.&&veil<0.){gap=max(min(-top,-veil/max(ny,.4))*.75,max(7.,foot*1.3))*(.85+.3*dice);t+=gap;continue;}
  // The gas goes fastest at the ground. At its head it is thrown up, and what is high is left behind.
  float run=length(C.rg),up=h/max(A.r,30.);vec3 v=vec3(C.r,0.,C.g)*(1.05-.40*min(up,1.2))+vec3(0.,4.+.10*run,0.),q1,q2;vec4 n1,n2;
  v.y-=lean_.y*smoothstep(1500.,800.,length(p.xz));
  float fresh_=smoothstep(.45,.92,C.b),r1=headsAt(p,v,1120.,6.3,foot,n1,q1),E1=min(360.,1.12*A.r+14.),x=top-E1*(.88-r1);
  float r2=.76,E2=min(66.,.30*A.r+8.)*(.40+.60*smoothstep(.50,.80,r1))*(.45+.55*fresh_);if(x>-34.){r2=headsAt(p+n1.bab*60.,v,215.,3.4,foot,n2,q2)*.70+n2.g*.30;x-=E2*(.90-r2);}
  // Nothing stands loose over it: whatever is up there has smoke under it.
  if(x>-20.&&top<170.&&s.trans>.3){float lod=log2(foot/1120.*96.);x=min(x,min(top+60.*ny-E1*(.88-textureLod(curl,q1-vec3(0.,60./1120.,0.),lod).r)+mix(110.,24.,ny),top+140.*ny-E1*(.88-textureLod(curl,q1-vec3(0.,140./1120.,0.),lod).r)+mix(230.,45.,ny)));}
  // Where the wind has had it for a while it is torn, in wide soft places.
  x-=(1.-fresh_)*A.r*(.25+1.1*max(0.,.62-n1.b));
  // A long step has led right into it: back, and nearer in smaller ones, or neighbours would see it at another depth each.
  float least=max(8.5,foot*1.4);if(x>5.&&gap>least*1.15&&s.trans>.9){t-=gap*.62;gap*=.40;continue;}
  float soft_=11.+foot*1.1,body_=smoothstep(0.,soft_,x)*smoothstep(.02,.35,C.b)*.105,m=(r1-.76)*1.25+(r2-.76)*.6;
  // Thin smoke lies on the ground before it, and hangs over it in shreds.
  float tall=B.r*(.62+1.55*m)+6.,thin=veil>0.?B.g*smoothstep(1.,.30,h/max(tall,6.))*sat(.55+2.4*m):0.;
  if(A.r>6.)thin=max(thin,.0017*C.b*smoothstep(-90.,0.,top-E1*.16)*sat(.40+2.6*m));
  float a=body_+thin,step_=x>-4.?least*(1.+.05*float(i)):max(least,min(-x*.62,thin>0.?70.:1.e4));step_*=.8+.4*fract(dice+float(i)*.618);step_=min(step_,max(tb-t,1.));gap=step_;
  // What lies deeper hardly shows any more and has the light of what is before it.
  if(a>2.e-5){if(!lit_||s.trans>.42){lit_=body_>.01;
   vec3 N=vec3(A.g,ny,A.b);
   // Asked a little way off the skin, for the picture that the sun has of it is coarse and would lay lines over it.
   if(t-seen>80.){seen=t;sh=sunOn(o+d*t+N*min(70.,.35*A.r+8.),false,30.,130.);}
   // How much deeper in the smoke the place is that lies forty metres toward the disk: which side a head turns to the light, and what others leave of it.
   float r_=textureLod(curl,q1+sunAt*(48./1120.),log2(foot/1120.*96.)+1.2).r,deep=E1*(r_-n1.r)-48.*dot(N,sunAt),small=E2*(textureLod(curl,q2+sunAt*(13./215.),log2(foot/215.*96.)+.6).r-n2.r),face_=sat(.46-deep/125.-small/34.),light_=sh*(.05+.95*face_*face_*(1.6-.6*face_))*exp(-max(0.,x-14.)/60.);
   // Joints between heads are grey and never black; the smaller a head, the less of it.
   float pale=B.a;open=(.40+.60*A.a)*mix(.26,1.,smoothstep(.46,.86,r1))*mix(.52,1.,smoothstep(.50,.84,r2));
   l=lightOn(vec4(sqrt(light_),open,sat(N.y*.55+.45*up),1.),p,d,0.,.2,.115,0.,pale)*mix(vec3(.50,.485,.475),vec3(1.),pale);
   // The smoke round it is bright where the disk shines, and that comes back into every shadow.
   l+=lampLight()*mix(vec3(.0165,.0148,.0136),vec3(.05),pale)*open*(.55+.45*up)*(1.-.5*light_);
   if(body_<=0.)l=mix(l,lampLight()*mix(vec3(.225,.208,.198),vec3(.46,.44,.43),pale)*(.35+.65*open)*(sh*(.7+.3*c_*c_+1.6*exp(-5.*(1.-c_)))*.55+.08)+vec3(.0105,.0125,.0175)*open*(1.+1.5*pale),.7);
   // At its foot it glows, most of all in its joints.
   if(B.b>.02){float low=exp(-h/(12.+48.*B.b));if(low>.02){float g=smoothstep(.86,.52,r2*.6+r1*.4);l*=mix(1.,.55+.5*(1.-g),low);l+=vec3(1.05,.105,.012)*B.b*B.b*low*(.07+1.7*g*g);}}
   // Not all of it is equally full of ash.
   // What lies in a cleft gets light only from the smoke beside it.
   l*=mix(.66+.68*textureLod(curl,vec3(p.x,p.y-4.*field.w,p.z)/2600.,0.).b,1.,pale*.7)*mix(.46,1.06,smoothstep(.12,.72,open));}
   float al=fog(a*step_);go+=s.trans*al*vec3(C.r,v.y*.5,C.g);lamps_+=s.trans*al*open;put(s,t,al,l);
  }
  t+=step_;
 }
 if(s.c.a<=0.002)discard;
 // What lamps give it finds its joints too, and right beside a crater it is bright but never without a shape.
 go/=s.c.a;{float tm=reachOf(s.mean/s.c.a)*stretch;vec3 e=lampair(way*tm)*vec3(.050,.045,.042);s.c.rgb+=e/(1.+1.6*max(e.r,e.b))*(.20*s.c.a+1.15*lamps_);}
 leave(s,stand*go);
}`;
