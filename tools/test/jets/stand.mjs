// Four plain shells round the mouths, so that the streams can be judged as they come out of something while the craft that
// brings its own nozzles is still being built. Only for tests: await stand(f) once after the start.
export const stand=f=>f.run(`
 if(T.systems.some(s=>s.name==='stand'))return;
 const vertex=T.flightHead+T.craftCommon+\`
uniform vec3 craftAt;uniform mat3 craftAxes;uniform vec4 mouth_[4];out vec3 p;out vec3 c;flat out float R;
void main(){
 vec2 P[11];vec4 m=mouth_[gl_InstanceID];R=m.w;
 P[0]=vec2(-3.4,.0);P[1]=vec2(-3.4,.43);P[2]=vec2(-3.35,.50);P[3]=vec2(-2.7,.60);P[4]=vec2(-1.5,.60);P[5]=vec2(-.80,.545);P[6]=vec2(-.74,.53);P[7]=vec2(0.,R+.022);P[8]=vec2(.012,R+.012);P[9]=vec2(.004,R);P[10]=vec2(-.05,R+.002);
 int v=gl_VertexID,k=v%6,j=v/6,side=j%36,ring=j/36;float a=6.2831853*float(side+((k==1||k==2||k==4)?1:0))/36.;vec2 q=P[ring+((k==2||k==4||k==5)?1:0)];
 c=vec3(cos(a)*q.y,sin(a)*q.y,q.x);p=craftAt+craftAxes*(m.xyz+vec3(c.xy,-c.z));if(mirror>.5)p.y=-p.y-2.*eye.y;gl_Position=onScreen(p);
}\`,fragment=T.flightHead+T.craftCommon+T.lampShape+\`
in vec3 p;in vec3 c;flat in float R;uniform vec4 craftAir;out vec4 frag;
void main(){
 vec3 n=normalize(cross(dFdx(p),dFdy(p)));if(dot(n,p)>0.)n=-n;float a=atan(c.y,c.x)/6.2831853,petal=abs(fract(a*14.)-.5)*2.,s=c.z;
 vec3 tint=mix(vec3(.052,.050,.050),vec3(.10,.082,.066),smoothstep(-.8,-.5,s));tint*=s>-.74?.35+.65*smoothstep(1.,.93,petal):.8+.2*smoothstep(.0,.02,abs(fract(s*1.25)-.5));if(s<-3.36&&length(c.xy)<.42)tint*=.1;
 vec3 v=normalize(-p),h=normalize(v+sunDir);float sun=max(0.,dot(n,sunDir));
 vec3 col=tint*(lampLight()*sun*craftAir.x+(heavens(vec3(0.,1.,0.),7.)*2.2+vec3(.02,.03,.045))*(.55+.45*n.y)*craftAir.y+lamplight(p,n,0.))+lampLight()*craftAir.x*sun*.10*pow(max(0.,dot(n,h)),24.);
 vec4 air_=airTo(p,p.y+eye.y);frag=vec4(col*air_.a+air_.rgb,1.);
}\`;
 T.order({stand:T.meshProgram(vertex,fragment)});await T.built(['stand']);
 T.add({name:'stand',order:-99,glow(c,e){
  if(T.craft.down)return;const m=T.mouths,d=new Float32Array(16);for(let i=0;i<4;i++)d.set([...m.at[i],T.drive.wide*(.66+.34*T.drive.open[i])],4*i);
  gl.disable(gl.BLEND);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);T.give(T.F.P.stand,e.maps,e.shared);gl.uniform4fv(T.at(T.F.P.stand,'mouth_'),d);
  gl.bindVertexArray(null);gl.drawArraysInstanced(gl.TRIANGLES,0,36*6*10,4);gl.enable(gl.BLEND);gl.depthMask(false);
 }})`);
