// What everything that is drawn on the ground asks about it: height, slope and soil out of the land's windows, how much light the country and
// the arches around let in, and how far the ground is molten. Land and lava both work with this, so where one ends the other begins.
export const lieShape=`
uniform sampler2DArray height,slope,soil;
uniform vec4 tiles[11],landAt;
// The windows have one level each, and the reads name it. Left to the card they give the same values and cost the land .5 to .8 ms at 2560x1600, twice
// that when some small change elsewhere in its program falls badly.
// Height from the finest window that reaches a point, or a coarser one.
float land(vec2 q,float coarse){
 float r=max(abs(q.x),abs(q.y)),l=clamp(ceil(max(coarse,log2(max(r,1.)/landAt.w))),floor(landAt.x),landAt.y);
 int k=int(l)%11;vec4 t=tiles[k];
 return textureLod(height,vec3(t.xy+q*t.z,float(k)),0.).r;
}
// The finest level that reaches a place. Past its edge a window shows what lies on its other side, a kilometre away. luck, 0 to 1: with it more and more pixels
// ask the next one toward the edge, so that no edge is seen.
float reachOf(vec2 q,float luck){return log2(max(max(abs(q.x),abs(q.y)),1.)/landAt.w)+1.+.6*luck;}
vec4 lieIn(vec2 q,float l,out vec4 m){
 int k=int(clamp(max(l,reachOf(q,0.)),floor(landAt.x),landAt.y))%11;vec4 t=tiles[k];vec3 st=vec3(t.xy+q*t.z,float(k));
 m=textureLod(soil,st,0.);return textureLod(slope,st,0.);
}
// Slope and soil, blended where one window hands over to the next. held is the
// spacing of the samples they came from.
vec2 lieOf(vec2 q,float fp,out vec4 m,out float held){
 float r=max(abs(q.x),abs(q.y)),x=max(max(landAt.x,log2(max(r,1.)/landAt.w)+1.),log2(fp*3.)),l=floor(x),k=smoothstep(.8,1.,x-l);
 vec2 e=lieIn(q,l,m).rg;
 if(k>0.){vec4 n;vec2 o=lieIn(q,l+1.,n).rg;e=mix(e,o,k);m=mix(m,n,k);}
 held=.25*exp2(clamp(l,floor(landAt.x),landAt.y)+k);return e;
}
vec2 lieOf(vec2 q,float fp,out vec4 m){float held;return lieOf(q,fp,m,held);}
// Trace the horizon toward the hot limb and toward the second arc, near steps
// first. Longer steps read coarser land, which softens far shadows. The second
// arc is asked at every other step, so a round takes two: with an if for that
// inside, the land would be a sixth slower.
vec3 trace(vec2 q,float h,float dist,vec3 sun,vec3 second,float n){
 vec3 o=vec3(1.,0.,1.); // shade, cavity, bounce
 float first=clamp(dist*.00195,.16,60.),k=log2(max(2.,9000./first))/13.;
 for(int i=0;i<14;i+=2){
  vec2 run=first*exp2((vec2(i,i+1)+n-.5)*k),l=log2(run*.16),drop=run*1.25e-6;
  vec2 a=(vec2(land(q+sun.xz*run.x,l.x),land(q+sun.xz*run.y,l.y))-h)/run-drop,s=smoothstep(-.086,.19,sun.y-a);
  float b=(land(q+second.xz*run.x,l.x)-h)/run.x-drop.x;
  o.x=min(o.x,min(s.x,s.y));o.z=min(o.z,smoothstep(-.115,.18,second.y-b));o.y+=.036*(sat(a.x)+sat(a.y))+.047*sat(b);
 }
 o.y=min(o.y,.92);return o;
}
`;
export const archShade=`
// The arches stand in the light as well. The disk is wide, so their shade is soft,
// and hardly any light gets in where a foot meets the ground.
uniform vec4 ribs[18],ball[2];
void spanned(vec2 q,float h,vec3 sun,vec3 N,inout vec3 o){
 vec3 p=vec3(q.x,h,q.y);float block=0.,close=0.;
 for(int k=0;k<2;k++){
  vec3 m=ball[k].xyz-p;if(length(m-sun*max(0.,dot(m,sun)))>ball[k].w)continue;
  for(int i=0;i<8;i++){
   vec4 a=ribs[9*k+i],b=ribs[9*k+i+1];vec3 d=b.xyz-a.xyz,w=p-a.xyz;
   float dd=dot(d,d),ds=dot(d,sun),wd=dot(w,d),ws=dot(w,sun),s=max(0.,sat((wd-ws*ds)/max(dd-ds*ds,1.))*ds-ws),u=sat((wd+s*ds)/dd),r=mix(a.w,b.w,u),g=.15*r+.14*s;
   block=max(block,sat((r+g-length(w+s*sun-u*d))/(2.*g))*min(1.,r/g)*smoothstep(0.,.8*r,s));
   u=sat(wd/dd);vec3 to=u*d-w;float l=length(to),n=min(1.,mix(a.w,b.w,u)/l);
   close=max(close,n*n*n*sat(.5+.6*dot(N,to)/l));
  }
 }
 o.x*=1.-block;o.y+=(.92-o.y)*.8*close;
}
`;
// After crustShape. Lava fills its bed up to a ragged line: 0 is rock, 1 melt alone. m, e and held as lieOf gives them, x and y two sides of the
// patch of ground under the pixel. A pool does not climb a bank, but a stream (flows.js, a grain of ice in its soil) lies on as steep a slope as it came down.
export const meltShape=`
float molten(vec2 q,vec4 m,vec2 e,float held,vec2 x,vec2 y){
 if(m.r<=.4)return 0.;
 e*=1.-smoothstep(.004,.012,m.a)*smoothstep(.05,.03,m.a);
 return smoothstep(-.014,.014,m.r-mix(.80,.60,smoothstep(8.,64.,held))-.4*smoothstep(.35,.9,length(e))+.16*smoothstep(.7,.25,length(e))*(textureGrad(tile,vec3(upon(laid[1],q),0.),mat2(laid[1].z,laid[1].w,-laid[1].w,laid[1].z)*x,mat2(laid[1].z,laid[1].w,-laid[1].w,laid[1].z)*y).b-.5));
}
`;
