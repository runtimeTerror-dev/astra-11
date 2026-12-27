// Shaders of the country, see world/country.js.
import {HOME,RP,VENTS} from '../base/planet.js';

export const TURN=4096;
const countryKit=`
uniform sampler2D rng,plates,was,rule;
uniform vec4 grid;   // cells to a turn, metres to a cell, level of the map
uniform vec4 corner; // of this texture on the grid, index mask or 0
const int N8[8]=int[8](1,6,5,4,-1,-6,-5,-4);
const ivec2 D8[8]=ivec2[8](ivec2(1,0),ivec2(1,1),ivec2(0,1),ivec2(-1,1),ivec2(-1,0),ivec2(-1,-1),ivec2(0,-1),ivec2(1,-1));
float rnd(ivec2 c){return texelFetch(rng,c&255,0).r;}
float sat(float x){return clamp(x,0.,1.);}
float g(float x){return exp(-x*x);}
float side(int i){return (i&1)==1?1.41421356:1.;}
// Noise that repeats once around the map: k cells to a turn.
float tile(vec2 p,int k,int seed){
 p*=float(k);vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);ivec2 a=((ivec2(i)%k)+k)%k,b=(a+1)%k,s=ivec2(seed*37,seed*91);
 return mix(mix(rnd(a+s),rnd(ivec2(b.x,a.y)+s),f.x),mix(rnd(ivec2(a.x,b.y)+s),rnd(b+s),f.x),f.y)-.5;
}
float cloud(vec2 p,int k,int seed,int n){float h=0.,a=.5;for(int i=0;i<n;i++){h+=a*tile(p,k,seed+i);k*=2;a*=.5;p+=vec2(.1357,.1703);}return h;}
// Water on square cells likes eight directions. So the cells themselves lie
// on a crumpled sheet, and nothing on the planet runs straight with them.
vec2 crumple(vec2 p){return vec2(tile(p,34,201),tile(p,34,202))*.0072+vec2(tile(p,83,203),tile(p,83,204))*.0026;}
// How high the sea has cut its cliffs. Streams see it as the level of the sea,
// so the valleys come out where the shore is low, and an island leans from its
// high side to its low one.
float cliffs(vec2 p){
 vec2 P=(fract(p-vec2(${HOME[0]},${HOME[1]})+.5)-.5)*${RP}.;
 return mix(8.,225.,smoothstep(-.06,.22,cloud(p,41,220,3)+.7*cloud(p,190,230,2)))*smoothstep(9500.,16000.,length(P-vec2(0.,2000.)));
}
vec2 flatten(vec2 p){vec2 g=p;for(int i=0;i<7;i++)g=p-crumple(g);return g;}
`;
// What kind of country lies where. rule: how steeply a stream of one square
// kilometre falls, in thousandths; how much water makes a stream; the slope at
// which ground fails; and the surface that nothing rises above.
export const ruleShape=countryKit+`
uniform vec4 vents[${VENTS}],craters[${VENTS}];uniform float many;
uniform float which; // 0: the rule. 1: the kind: ranges, tableland, plain, lava field. One after the other, or it would be built twice
// Seen from the frozen lake the far land must stay below the hole.
float ceiling(vec2 P){
 vec2 v=P-vec2(0.,-5600.);float d=length(v),u=v.x/max(1.,v.y);
 float t=.014+.07*smoothstep(.13,.34,u)+.06*smoothstep(-.15,-.34,u)+.16*smoothstep(.40,.62,abs(u));
 return mix(d*t+d*d/800000.+22.,6000.,sat(max(smoothstep(.85,1.1,abs(u)),step(v.y,0.))));
}
void main(){
 vec2 p=uv,P=(fract(uv-vec2(${HOME[0]},${HOME[1]})+.5)-.5)*vec2(${RP}.,-${RP}.);float R=length(P);
 vec4 s=textureLod(plates,uv,2.),wide=textureLod(plates,uv,5.),far=textureLod(plates,uv,7.);
 float M=wide.r-.494,heat=wide.g*wide.g;
 vec2 w=vec2(cloud(p,9,3,4),cloud(p+.37,9,17,4))*.045;
 float a=cloud(p+w,9,40,4),b=cloud(p+w+.21,11,60,4),c=cloud(p+w*1.7+.43,17,80,3);
 float alp=smoothstep(-.02,.09,a+.40*(M-.13)+.22*(wide.b-.62)-.12*(wide.a-.55));
 float table=smoothstep(.0,.07,b)*(1.-alp);
 float plain=smoothstep(-.02,.07,.7*c-.5*a+.25*(wide.a-.62)-.3*(M-.12))*(1.-alp)*(1.-table);
 // Most small islands are the tops of drowned mountains.
 float isle=smoothstep(.0,-.04,M)*smoothstep(-.16,.02,b+.5*c);alp=max(alp,isle);table*=1.-isle;plain*=1.-isle;
 // Home has its own plan: ranges to either side, open country ahead.
 float near=smoothstep(26000.,17000.,R);
 #define IN(x,z,a,b) smoothstep(1.25,.75,length((P-vec2(x,z)+w*60000.)/vec2(a,b)))
 float massif=max(max(max(IN(11800.,8000.,5000.,6200.),IN(-11000.,12500.,6000.,5000.)),max(IN(9500.,-8000.,4600.,3400.),IN(-12500.,-9500.,3000.,2600.))),max(IN(-6300.,2600.,1500.,4600.),.8*IN(-3300.,4200.,1200.,4200.)));
 float shelf=smoothstep(1.2,.85,length((P-vec2(3300.,400.)+vec2(cloud(p,150,140,3),cloud(p,150,150,3))*5200.)/vec2(2700.,4400.)));
 float dust=IN(8300.,-600.,2900.,2600.)*(1.-shelf);
 alp=mix(alp,massif*(1.-shelf)*(1.-dust),near);
 table=mix(table,shelf*(1.-alp),near);plain=mix(plain,max(dust,plain*.6*(1.-shelf)*(1.-alp)),near);
 float hill=(1.-alp)*(1.-table)*(1.-plain);
 vec4 r=hill*vec4(135.,.15,.52,0.)+alp*vec4(760.,.3,1.15,0.)+table*vec4(85.,11.,1.25,0.)+plain*vec4(9.,1.6,.07,0.);
 // Tablelands step down in long scarps.
 float n=cloud(p+w*.6+.77,24,100,5)*5.+3.2*far.r,f=fract(n),level=(floor(n)+smoothstep(.0,.22,f)+.12*f)*170.+90.;
 level=mix(level,180.+70.*cloud(p,90,120,3),near*shelf);
 r.w=level+4500.*smoothstep(.55,.0,table/(1.e-3+table+hill+alp+plain));
 // The far north stays low near the axis of the view.
 float roof=ceiling(P);
 float calm=smoothstep(1100.,150.,roof);
 r.x*=mix(1.,clamp(roof/1900.,.05,1.),smoothstep(5500.,3000.,roof));r.z=mix(r.z,.13,calm);r.w=min(r.w,roof);
 // Volcanoes build their own slopes faster than streams can cut them.
 // Lava has spread for miles around the faults it still runs in. Beyond, ash.
 vec4 hot=textureLod(plates,uv,4.);
 float lava=smoothstep(.07,.17,.6*hot.g*hot.g+.6*heat+.22*cloud(p+w,33,170,3));
 vec4 kind=vec4(alp*(1.-.7*calm),table,mix(plain,1.,.75*calm),lava);
 for(int i=0;i<int(many);i++){
  vec4 v=vents[i],k=craters[i];vec2 d=(fract((P-v.xy)/${RP}.+.5)-.5)*${RP}.;float l=length(d+1800.*vec2(tile(p,160,130),tile(p,160,131)))/v.z;
  if(l>1.15)continue;
  float on=smoothstep(1.12,.9,l),lean=v.w/v.z*k.w*pow(sat(1.-l/1.15),k.w-1.)*smoothstep(.75,1.05,l*v.z/k.x)+.015;
  r=mix(r,vec4(900.,9.,lean,9000.),on);kind=mix(kind,vec4(.25,0.,0.,lava),on);
 }
 frag=which>.5?kind:r;
}`;
// One step toward land in balance with its water. A cell stands above the
// lowest ground beside it by the slope its own water leaves it, so every stream
// finds the sea. The more water, the gentler the slope, the more water comes:
// valleys branch by themselves. The state is height, land drained, what is left
// of the valley floor's half width, and slope, or -1 for a bed already settled.
const SKY='1.e5';
export const wearShape=countryKit+`
uniform vec4 pace; // floor width, unevenness, how fast slopes follow, 1 to begin
// How high a front of slope s stands behind two neighbours, whatever way it runs.
float front(float a,float b,float s){float d=abs(a-b);return d>=s?min(a,b)+s:.5*(a+b+sqrt(2.*s*s-d*d));}
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy),C=c+ivec2(corner.xy);int k=int(corner.z);float cell=grid.y;
 vec2 at=(vec2(C)+.5)/grid.x;at+=crumple(at);vec4 map=textureLod(plates,at,grid.z),r=textureLod(rule,at,0.);
 // Coarse land reaches a little too far, so that streams always end in the sea.
 float m=map.r-.494+(grid.z>.5?cell*2.5e-5:0.);
 if(m<=0.){frag=vec4(cliffs(at),0.,0.,0.);return;}
 if(pace.w>.5){frag=vec4(${SKY},cell*cell,0.,r.z);return;}
 vec4 T[8],s0;float H[25];ivec2 top=textureSize(was,0)-1;
 #define AT(q) texelFetch(was,k>0?(q)&k:clamp(q,ivec2(0),top),0)
 for(int i=0;i<8;i++)T[i]=AT(c+D8[i]);
 s0=AT(c);
 float F=0.;for(int i=0;i<8;i++)F=max(F,T[i].b-side(i)*cell);
 if(s0.a<0.){s0.b=max(s0.b,F);frag=s0;return;}
 for(int y=0;y<5;y++)for(int x=0;x<5;x++)H[y*5+x]=AT(c+ivec2(x-2,y-2)).r;
 float h=H[12],A=cell*cell,low=1.e9;
 for(int i=0;i<8;i++){
  int o=12+N8[i];float d=side(i),e=(H[o]-h)/d;low=min(low,H[o]);
  // What share of that neighbour's water comes this way. Settled streams
  // keep theirs.
  if(e>0.&&T[i].a>=0.){float all=0.;for(int j=0;j<8;j++){float u=max(0.,(H[o]-H[o+N8[j]])/side(j))/cell;u*=u;u*=u;all+=u*u;}e/=cell;e*=e;e*=e;A+=T[i].g*e*e/max(all,1.e-30);}
 }
 // Lava rivers have flowed for ever. Their beds are nearly level. There are
 // none on a volcano's crown, which has a crater instead.
 float cone=smoothstep(6500.,8500.,r.w),heat=map.g*map.g,a=(heat>.19&&cone<.5?max(A,4.e9):A)*1.e-6;
 // A cone is all of a piece.
 float fail=r.z*(1.+(1.-cone)*(.55*tile(at,360,7)+.4*tile(at,810,9)));
 fail=mix(fail,.02,smoothstep(r.w-40.,r.w+20.,low));
 // Every cell is a little harder or softer than the next, or valleys would
 // follow the lines of the grid.
 float s=min(fail,r.x*.001/sqrt(a)*(1.+r.y/a))*exp((rnd(C*3+ivec2(int(grid.x)))-.5)*pace.y*(1.-.8*cone)*(grid.z>1.5?2.5:1.));
 // Ice leaves broad floors along the larger streams of the ranges.
 s=mix(s,min(s,.02),smoothstep(20.,220.,F));
 s=mix(s0.a,s,pace.z);float w=s*cell;
 float n=min(front(min(T[0].r,T[4].r),min(T[2].r,T[6].r),w),front(min(T[1].r,T[5].r),min(T[3].r,T[7].r),w*1.41421356));
 frag=vec4(min(n,${SKY}),A,F,s);
}`;
// Halve the cells. Streams that drain a few cells keep their beds, wound
// through one new cell in four, and everything between them is found anew.
export const finerShape=countryKit+`
uniform vec4 pace;
vec2 bend(ivec2 c){return .84*(vec2(rnd(c*7+ivec2(int(grid.x),13)),rnd(c*5+ivec2(29,int(grid.x))))-.5);}
void main(){
 int k=int(grid.x)/2-1;vec2 t=(gl_FragCoord.xy+corner.xy)*.5-.5;ivec2 o=ivec2(floor(t+.5));vec2 at=t-vec2(o);vec4 H[25];
 float cell=grid.y,wide=2.*cell;vec2 g=(gl_FragCoord.xy+corner.xy)/grid.x;vec4 r=textureLod(rule,g+crumple(g),0.);
 for(int y=0;y<5;y++)for(int x=0;x<5;x++)H[y*5+x]=texelFetch(was,(o+ivec2(x-2,y-2))&k,0);
 vec4 v=vec4(${SKY},cell*cell,0.,H[12].a>0.?H[12].a:r.z);
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  int j=12+5*y+x;float best=0.;int to=-1;
  // Small streams lose themselves on the floor of a large one.
  if(H[j].g<3.5*wide*wide||H[j].r<=0.||H[j].b>150.&&pace.x*sqrt(H[j].g*1.e-6)<.6*H[j].b)continue;
  for(int n=0;n<8;n++){float s=(H[j].r-H[j+N8[n]].r)/side(n);if(s>best){best=s;to=n;}}
  if(to<0)continue;
  ivec2 q=o+ivec2(x,y);
  vec2 p0=vec2(x,y)+bend(q&k),p1=vec2(x,y)+vec2(D8[to])+bend((q+D8[to])&k),d=p1-p0;
  float l=clamp(dot(at-p0,d)/dot(d,d),0.,1.);
  if(length(at-p0-d*l)<.3){float h=mix(H[j].r,H[j+N8[to]].r,l);if(h<v.r)v=vec4(h,H[j].g,smoothstep(200.,380.,r.x)*smoothstep(8000.,6500.,r.w)*min(1500.,pace.x*sqrt(H[j].g*1.e-6)),-1.);}
 }
 frag=v;
}`;
// The finished heights, smoothed out flat again and sharpened by about what
// the spline that reads them will blur. Below the sea the map gives the bed.
export const settleShape=countryKit+`
vec4 heavy(float f){float f2=f*f,f3=f2*f;return vec4(-f+2.*f2-f3,1.-2.*f2+f3,f+f2-f3,-f2+f3);}
void main(){
 vec2 g=flatten(gl_FragCoord.xy/grid.x),t=mod(g*grid.x-corner.xy+.5*grid.x,grid.x)-.5*grid.x-.5,i=floor(t),f=t-i;ivec2 c=ivec2(i),o=ivec2(floor(t+.5));
 vec4 wx=heavy(f.x),wy=heavy(f.y);float h=0.,wide=0.,all=0.,b=0.,m=0.;
 for(int y=0;y<4;y++)for(int x=0;x<4;x++){vec4 s=texelFetch(was,c+ivec2(x,y)-1,0);h+=wx[x]*wy[y]*s.r;b+=max(0.,wx[x]*wy[y])*s.b;}
 // Rivers have spread their gravel evenly over the wide floors.
 if(b>30.)for(int y=-3;y<=3;y++)for(int x=-3;x<=3;x++){
  vec4 s=texelFetch(was,o+ivec2(x,y),0);vec2 v=vec2(x,y)+vec2(o)-t;float w=max(0.,1.-dot(v,v)/12.)*smoothstep(40.,160.,s.b);wide+=w*s.r;all+=w;
 }
 if(all>.01)h=mix(h,wide/all,smoothstep(40.,160.,b));
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)m+=textureLod(plates,(gl_FragCoord.xy+vec2(x,y)*1.5)/grid.x,1.).r/9.;
 m-=.494;float dry=texelFetch(plates,ivec2(gl_FragCoord.xy),0).r-.494;
 frag=vec4(dry>0.?max(1.,h):min(1700.*m,-.5),0.,0.,1.);
}`;
// What the generator needs to know besides: valley floor, tableland, how rough,
// and where lava has spread.
export const kindShape=countryKit+`
void main(){
 vec2 p=gl_FragCoord.xy/2048.;ivec2 c=ivec2(floor(mod(flatten(p)*grid.x-corner.xy+.5*grid.x,grid.x)-.5*grid.x));float wide=0.;for(int i=0;i<4;i++)wide+=.25*texelFetch(was,c+ivec2(i&1,i>>1),0).b;
 vec4 k=textureLod(rule,p,0.);
 frag=vec4(smoothstep(0.,260.,wide),k.y,sat(k.x+.45*(1.-k.z)),k.w);
}`;
export const halfShape=`uniform sampler2D was;void main(){ivec2 c=ivec2(gl_FragCoord.xy)*2;frag=.25*(texelFetch(was,c,0)+texelFetch(was,c+ivec2(1,0),0)+texelFetch(was,c+ivec2(0,1),0)+texelFetch(was,c+1,0));}`;
// Lowest, highest and mean height of squares of eight cells, for the processor.
export const lowShape=`uniform sampler2D was;void main(){ivec2 o=ivec2(gl_FragCoord.xy)*8;float lo=1.e9,hi=-1.e9,sum=0.;
for(int y=0;y<8;y++)for(int x=0;x<8;x++){float h=texelFetch(was,o+ivec2(x,y),0).r;lo=min(lo,h);hi=max(hi,h);sum+=h/64.;}frag=vec4(lo,hi,sum,1.);}`;
