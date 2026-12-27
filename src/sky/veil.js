// What smoke and haze need to know of the sky and the clouds around them.
import {cloudPacked,coverShape} from './clouds.glsl.js';
import {cloudDeck,cloudMaps,cloudVars} from './clouds.js';
import {skyShade,skyShape} from './trace.glsl.js';
import {mapShape} from '../world/planet.glsl.js';

// The sky's shader text, whether it is kept as text or made on demand. Only the
// colour of the light is wanted, so the short form will do where there is one.
export const skyPart=()=>typeof skyShade==='function'?skyShade():typeof skyShape==='function'?skyShape():skyShape;
// Clouds are in the picture already. What stands behind one is dimmed by it, and
// brings the light of the cloud along for what it covers, so that the sum is right.
// For the mirrored plumes these have to be the mirrored clouds, drawn just before.
export const cloudVeil=()=>`
struct Cloud{vec4 c;float at;}; // light and cover, distance along the ray
`+(typeof cloudDeck==='object'?cloudPacked+`
uniform sampler2D cloudWhere;uniform float deck;
Cloud cloudOver(ivec2 px){
 if(deck<.5)return Cloud(vec4(0.),1.e9);
 ivec2 n=textureSize(cloudWhere,0),i=min(px*n/textureSize(depth,0),n-1);
 vec4 c;vec2 way;cloudOpen(texelFetch(cloudWhere,i,0),c,way);return Cloud(c,exp2(way.y)-1.);
}
`:'Cloud cloudOver(ivec2 px){return Cloud(vec4(0.),1.e9);}')+`
float beyond(Cloud k,float t){return k.c.a>0.?smoothstep(k.at*.9,k.at*1.1+20.,t):0.;}
`;
export const cloudBefore=()=>typeof cloudDeck==='object'&&cloudDeck.where?[{cloudWhere:cloudDeck.where},{deck:[1]}]:[{},{}];
// What the clouds leave of the light on the land they leave of it on smoke and mist.
export const overcastShape=()=>typeof coverShape==='string'&&typeof cloudMaps==='function'?mapShape+coverShape+`
float overcast(vec2 q){return cloudShade(tileAt(home.xz+q),restAt(sunDir,upAt(q)),600.,1.,0.);}
`:`
float overcast(vec2 q){return 1.;}
`;
export const overcastMaps=()=>typeof cloudMaps==='function'&&cloudDeck.maps?cloudMaps():{},overcastVars=()=>typeof cloudVars==='function'&&cloudDeck.gale?cloudVars():{};
