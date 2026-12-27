// How far gas or a star has moved by itself in one frame, over the way the camera makes, as a share of the picture. Two numbers in one half float,
// for the alpha of the open sky (F.fine): 239 steps each, finest around 0, so a tenth of a pixel is still told apart where it goes slowly.
// 0 is none of those: there is no open sky. In a jump it goes farther than that: then only the way it goes is kept, for the smear.
export const strayShape=`
const float STRAY=.03;
// n: 0 to 1, by chance or .5, for what falls between two steps. fixed_: it does not move with the sky at all.
float strayPack(vec2 m,float n,bool fixed_){
 vec2 k=sign(m)*sqrt(min(abs(m)/STRAY,vec2(1.)))*119.;ivec2 i=clamp(ivec2(floor(k+119.+n)),ivec2(0),ivec2(238));
 uint u=fixed_?57122u:max(abs(m.x),abs(m.y))>1.5*STRAY?57124u+uint(clamp((atan(m.y,m.x)/6.2831853+.5)*1024.,0.,1023.)):uint(i.x+239*i.y)+1u;
 return unpackHalf2x16(((u/30720u)<<15)|(u%30720u+1024u)).x;
}
// What was not there one frame ago.
float strayLost(){return unpackHalf2x16((1u<<15)|(57123u%30720u+1024u)).x;}
// False when nothing here moves with the sky. A way of more than one picture: whoever looks for the place a frame ago finds none.
bool strayOpen(float a,out vec2 m){
 uint h=packHalf2x16(vec2(a,0.))&65535u,u=(h>>15)*30720u+(h&32767u)-1025u;vec2 k=(vec2(float(u%239u),float(u/239u))-119.)/119.;
 m=sign(k)*k*k*STRAY;if(a==0.||u==57121u){m=vec2(0.);return false;}
 if(u==57122u)m=vec2(20.);else if(u>57122u){float w=(float(u-57123u)+.5)/1024.*6.2831853;m=-6.*vec2(cos(w),sin(w));}
 return true;
}
`;
