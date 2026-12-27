// For a fragment shader that draws into it, after flightCommon. far: metres from the lens to the hot air, thick: how deep
// it is. Gives how much of it lies before what is seen in this pixel.
export const bendHead=`
uniform sampler2D depth;
float bendsBefore(float far,float thick){float z=texelFetch(depth,min(ivec2(gl_FragCoord.xy)*2,textureSize(depth,0)-1),0).r;return clamp((reachOf(z)-far)/max(thick,.01)+.5,0.,1.);}
`;
