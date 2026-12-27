// The weather over the sea. Text only. It is worked out on the chart, in five windows round the eye, each four times as wide as the one
// before, so the mesh, the light, the sounding of the sea and whoever else asks are given one answer for one place.
//   layer 2l    how much there is of each of the four squares of waves, over what they are at nine metres a second
//   layer 2l+1  slopes too fine for the squares, how readily foam stays, ice, mean depth in metres
import {SEAMAPS,WINDOWS} from './weather.js';
import {WINDS,WINDSTEP,WINDTO,looseAt} from './spectrum.js';

const f=(x,n=4)=>x.toFixed(n),R0=.42*WINDOWS[0];
export const listed=(t,k)=>`const int ${t.map(([n],i)=>n+'='+i).join()};\n`;
// What the water, its weather and a sounding of it all need.
export const seaCommon=()=>`
uniform sampler2D gas,flow;uniform sampler2DArray height,soil,slope;
uniform vec4 tiles[11],landAt,laidM[${SEAMAPS.length}];uniform vec2 laidP[${SEAMAPS.length}];
const vec4 MEAN=vec4(.574,.569,.518,.493); // of the noise in gas
float sq(float x){return x*x;}
`+listed(SEAMAPS)+`
const vec2 LEE=vec2(${f(Math.sin(WINDTO))},${f(Math.cos(WINDTO))});
vec2 Q,GX,GY; // place on the chart and the pixel's reach across and along the view
vec4 laid(sampler2D t,int i,vec2 off){vec4 m=laidM[i];mat2 M=mat2(m.xy,m.zw);return textureGrad(t,laidP[i]+M*Q+off,M*GX,M*GY);}
// The sea floor from the land's own windows, always between two levels so that
// nothing jumps. x: the finer level wanted, one sample being 2^x quarter metres.
float levelOf(vec2 q,float x){return clamp(max(x,log2(max(1.,max(abs(q.x),abs(q.y)))/landAt.w)+1.),landAt.x,landAt.y);}
vec3 under(vec2 q,float l){vec4 t=tiles[int(l)%11];return vec3(t.xy+q*t.z,float(int(l)%11));}
float groundIn(vec2 q,float x){x=levelOf(q,x);float l=floor(x);return mix(textureLod(height,under(q,l),0.).r,textureLod(height,under(q,min(l+1.,landAt.y)),0.).r,x-l);}
vec2 leanIn(vec2 q,float x){x=levelOf(q,x);float l=floor(x);return mix(textureLod(slope,under(q,l),0.).rg,textureLod(slope,under(q,min(l+1.,landAt.y)),0.).rg,x-l);}
vec4 soilIn(vec2 q,float x){x=levelOf(q,x);float l=floor(x);return mix(textureLod(soil,under(q,l),0.),textureLod(soil,under(q,min(l+1.,landAt.y)),0.),x-l);}
// Where the sea is cold enough to freeze. The land's map of it is coarse, so
// currents draw its edge out into tongues. Near the lake of the still view they
// take nothing away.
float coldAt(vec2 q,float x){
 vec2 drawn=3200.*(laid(gas,HAUL,vec2(0.)).rb-vec2(.574,.518))+1300.*(laid(gas,PULL,vec2(0.)).rb-vec2(.574,.518));
 return max(soilIn(q,x).a*smoothstep(9000.,6500.,length(q+home.xz+vec2(0.,2600.))),soilIn(q+drawn,x).a);
}
`;
// One window. middle: where it lies from the eye, and its width. force of the squares by the wind comes from a table worked out with
// the waves. storms: the eyes of the cyclones from the eye of the camera, how wide they are, and how hard they blow at their worst.
export const weatherText=()=>seaCommon()+`
layout(location=1) out vec4 mood;
uniform vec4 middle,table[${WINDS}],storms[2],windLow;uniform vec2 worst; // the two greater squares in the wall of a cyclone
uniform vec3 gustB,gustA;uniform highp sampler3D gusts;
vec4 raised(float U){float x=clamp(U/${f(WINDSTEP,1)},0.,${f(WINDS-1.001,3)}),i=floor(x);return mix(table[int(i)],table[int(i)+1],x-i);}
void main(){
 vec2 q=middle.xy+(uv-.5)*middle.z;float cell=middle.z*lens.y,fine=log2(cell*4.);Q=q;GX=vec2(cell,0.);GY=vec2(0.,cell);
 vec4 broad=laid(gas,BROAD,vec2(0.)),paws=laid(gas,PAWS,.6*(broad.gb-.5));
 // The narrow maps are carried far along by the wide ones, or from a few kilometres up each would be seen to repeat.
 vec4 flaw=laid(gas,FLAW,.34*(paws.rg-.5)),rows=laid(gas,ROWS,vec2(0.,.12*(paws.r-.5)+.03*(flaw.g-.5)));
 vec4 turn=laid(flow,TURN,.03*(broad.rg-.5)+.006*(paws.rg-.5)),eddy=laid(flow,EDDY,.09*(broad.gb-.5)+.05*(turn.rg-.5));
 float cold=coldAt(q,max(4.5,fine)),iced=sat(cold+4.*cold*(1.-cold)*(.55*(paws.r-.59)+.5*(flaw.r-.59)));
 // Metres a second ten metres up. Here a calm, there half a gale: regions a day's sail across, and a few that nobody would cross.
 float far=broad.r+.5*(turn.r-.59),U=2.2+6.9*smoothstep(.10,.40,far)+7.*smoothstep(.5,1.1,far);
 // In the eye of one the wind drops, but the waves stand as high as round it.
 float high=U,fierce=0.;for(int i=0;i<2;i++){float r=length(q-storms[i].xy)/storms[i].z,x=r*2.38,o=max(x,1.),blow=storms[i].w*pow(x*exp(1.-x),.75),up=storms[i].w*pow(o*exp(1.-o),.75);U*=mix(.35,1.,smoothstep(.04,.30,r));U=sqrt(U*U+blow*blow);high=sqrt(high*high+up*up);fierce=max(fierce,smoothstep(12.,25.,up));}
 // Behind whatever stands in the wind it is still, and a bay with land on most sides is quiet whatever the wind.
 float calm=0.,shut=0.;
 for(int i=0;i<3;i++){float r=60.*exp2(2.1*float(i)),y=groundIn(q-LEE*r,log2(r)-1.)/r;calm=max(calm,smoothstep(.015,.16,y)*(1.-.2*float(i)));}
 for(int i=0;i<4;i++){float o=1.5707963*float(i)+.5;shut+=.25*smoothstep(-20.,60.,groundIn(q+1300.*vec2(cos(o),sin(o)),9.));}
 calm=max(calm,.62*smoothstep(.27,.72,shut));float still=smoothstep(0.,.5,calm);U*=mix(1.,.12,still);
 // Gusts: near the eye those that shake the craft, farther off the same in kind.
 float l=length(q),near=smoothstep(520.,260.,l),mid=smoothstep(3600.,1800.,l);vec2 w=windLow.xy,v=vec2(0.);
 if(mid>0.){vec3 p=vec3(q.x,10.,q.y);v=2.5*windLow.z*(textureLod(gusts,p/4096.+gustB,0.).xz*mix(1.35,windLow.w,near)+(near>0.?textureLod(gusts,p/512.+gustA,0.).xz*(1.-windLow.w)*near:vec2(0.)));}
 float g=mix(1.+.95*(.55*paws.g+.45*flaw.g-.51)/.3,length(w+v)/max(1.,length(w)),mid);g=clamp(g,.3,1.9);
 // Smooth lanes lie along the currents while the wind is light.
 float slick=smoothstep(.10,.55,turn.b+.55*eddy.b)*smoothstep(13.,6.,U);
 // The floor at the scale of a breaker. A cliff counts no more than a beach.
 float r=max(24.,cell),x=max(4.,fine);vec4 e=min(vec4(groundIn(q+vec2(r,0.),x),groundIn(q-vec2(r,0.),x),groundIn(q+vec2(0.,r),x),groundIn(q-vec2(0.,r),x)),2.);
 float lie=-.25*(e.x+e.y+e.z+e.w);
 vec4 k=raised(U);k.xy=raised(min(high,high*mix(1.,.12,still))).xy;k.xy=max(k.xy,worst*fierce*(1.-still));k.xy*=mix(vec2(1.),vec2(0.,.25),smoothstep(0.,.45,calm));
 // Long waves feel the floor, but a swell runs on into water hardly deeper than it is high.
 k.xyz*=smoothstep(vec3(.5,.2,.05),vec3(6.,3.5,1.2),vec3(lie));
 float quick=pow(g,1.15);k.w*=quick*mix(1.,.25,slick);k.z*=mix(1.,quick,.35)*mix(1.,.55,slick);k.y*=mix(1.,.8,slick);
 k*=1.-smoothstep(vec4(.15,.1,.04,.03),vec4(.95,.8,.5,.4),vec4(iced));
 frag=k;
 mood=vec4((${f(looseAt(0),5)}+${f((looseAt(20)-looseAt(0))/20,6)}*U)*pow(g,1.6)*mix(1.,.3,slick)*(1.-iced),(.10*(rows.g-.5)+.05*(flaw.b-.5))*smoothstep(5.,12.,U)-.25*slick-.5*still,iced,lie);
}`;
// ---- For whoever asks. q: metres on the chart from the eye.
export const seaWeather=`
uniform sampler2DArray weathers;uniform vec4 windows[${WINDOWS.length}]; // middle of each window from the eye, one over its width
void seaWindow(vec2 q,out float l,out float t){float m=max(1.,max(abs(q.x),abs(q.y))/${f(R0,1)});l=min(ceil(.5*log2(m)),${WINDOWS.length-1}.);t=l>${f(WINDOWS.length-1.5,1)}?0.:smoothstep(.8,1.,m*exp2(-2.*l));if(m<=1.)t=smoothstep(.8,1.,max(abs(q.x),abs(q.y))/${f(R0,1)});}
vec4 seaAsk(vec2 q,float l,float part){vec4 w=windows[int(l)];return textureLod(weathers,vec3((q-w.xy)*w.z+.5,2.*l+part),0.);}
vec4 seaForce(vec2 q){float l,t;seaWindow(q,l,t);vec4 k=seaAsk(q,l,0.);return t>0.?mix(k,seaAsk(q,l+1.,0.),t):k;}
vec4 seaMood(vec2 q){float l,t;seaWindow(q,l,t);vec4 k=seaAsk(q,l,1.);return t>0.?mix(k,seaAsk(q,l+1.,1.),t):k;}
`;
