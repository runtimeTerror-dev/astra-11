// Where the sea is, for every shader that has to know. It is decided here and in sea/surface.js, and nowhere else.
// F.sea has the size of the picture: distance along the ray, how far the water there is pushed from its place of rest (x, z), and its height
// with 1000 times the kind on top. While nobody moves the water (sea.moved in sea/surface.js) it lies level, the buffer is neither filled nor
// read, and every ray finds the level by itself, as exactly as it can and at no cost. One full read of F.sea is 66 MB at 2560x1600.
export const KINDS={none:0,open:1,shore:2,far:3};
// Height of the water over a place on the chart, q from the camera: for land that asks whether it is under water, for spray, for cold air.
export const seaRest=`
float seaHigh(vec2 q){return 0.;}
`;
export const seaShape=seaRest+`
uniform sampler2D seaMap;uniform float seaMoved;
// Along a ray from the eye to the water at rest, -1 where it meets none. For rays that belong to no pixel of the picture.
float seaLevel(vec3 d){return shell(d,0.);}
float seaKind(vec4 s){return floor(s.w*.001+.5);}
float seaLift(vec4 s){return s.w-1000.*seaKind(s);}
// The same to the water as it is. px: the pixel of F.sea, F.spot and F.depth the ray belongs to. Where the water in the buffer is at rest the
// ray's own answer is the better one: some rays go through the middle of the pixel and not through this frame's sample.
// One way out at the end: with an early return Direct3D's compiler crashes over it in the program jet, and takes the page along.
float seaAlong(vec3 d,ivec2 px){
 float t=shell(d,0.);
 if(seaMoved>.5){vec4 s=texelFetch(seaMap,px,0);if(s.w<500.)t=-1.;else if(s.y!=0.||s.z!=0.||seaLift(s)!=0.)t=s.x;}
 return t;
}
`;
