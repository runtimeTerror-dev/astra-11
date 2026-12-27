// The two sheets the model wears: the skin of hull and wings, and the works, which are engines, hinges and cabin. Each comes as four pictures:
// colour, then how open, rough and metal it is, then its finest slopes, then how far the next hard edge is. A model may come without
// one of them or without both. What has none gets the page's own materials.
import {asPicture,has,load} from '../base/assets.js';
import {gl,nextFrame} from '../page/observatory.js';
import {sharper} from '../render/draw.js';
import {meshProgram} from '../render/programs.js';
import {flatHead,flightHead} from '../render/shared.glsl.js';
import {squeezers,squeezing,WANT} from '../render/squeeze.js';

const KINDS={skin:'base.avif',orm:'orm.avif',bump:'bump.avif',rim:'rim.webp'},of=s=>Object.values(KINDS).map(f=>`craft/${s}_${f}`),SETS=['hull','works'],PLAIN={premultiplyAlpha:'none',colorSpaceConversion:'none'};
export const sheetFiles=SETS.map(of).filter(l=>l.every(has)).flat();
export const sheetJobs=()=>Object.fromEntries(Object.entries(squeezers).map(([k,body])=>[k,meshProgram(flatHead,flightHead+body)]));
let coming=null;
// Unpacked as soon as they are there, while the shaders are still being built.
export const unpackSheets=()=>coming??=Promise.all(SETS.map(async s=>{
 if(!of(s).every(has))return null;
 const got=await Promise.all(of(s).map(f=>load(f)));
 // A browser that cannot read them is no reason to stay on the ground.
 try{const l=await Promise.all(got.map((b,i)=>asPicture(b,'image/'+of(s)[i].split('.').pop())));return Object.fromEntries(Object.keys(KINDS).map((k,i)=>[k,l[i]]))}catch(e){return null}
})).catch(e=>{coming=null;throw e});
// Puts them on the card, a layer for each sheet: skin the colour, wear how rough and how metal, bump the slopes, rim the way to the next
// edge and how open it is there. which: 1 the hull's sheet is there, 2 that of the works, 3 both. whole: they are as fine as they came.
export async function dress(P){
 const sets=await unpackSheets();coming=null;const n=sets[1]?2:sets[0]?1:0;if(!n)return null;
 let since=performance.now(),k=0;const rest=async()=>{if(++k%2&&performance.now()-since<8)return;await nextFrame();since=performance.now()},most=gl.getParameter(gl.MAX_TEXTURE_SIZE);
 // Every kind has a size of its own, and its two layers the same: a sheet that came smaller is drawn up to the greater one.
 const size=k=>Math.min(most,Math.max(...sets.map(s=>s?s[k].width:0))),W=size('skin'),O=size('orm'),D=size('bump'),R=size('rim');
 const fit=async(b,w)=>{if(b.width===w&&b.height===w)return b;const c=await createImageBitmap(b,{resizeWidth:w,resizeHeight:w,resizeQuality:'high',...PLAIN});b.close();return c};
 const q=squeezing(gl,P,rest),skin=q.stack(W,W,n,'colour'),rough=q.stack(O,O,n,'two'),bump=q.stack(D,D,n,'two'),rim=q.stack(R,R,n,'two');
 for(let i=0;i<n;i++){
  const s=sets[i];if(!s)continue;
  const c=await q.lift(await fit(s.skin,W),true);await q.lay(skin,i,c,WANT.colour);q.drop(c);
  const b=await q.lift(await fit(s.bump,D));await q.lay(bump,i,b,WANT.slopes);
  const o=await q.lift(await fit(s.orm,O));await q.lay(rough,i,o,WANT.rough,b);q.drop(b);
  const e=await q.lift(await fit(s.rim,R));await q.lay(rim,i,e,WANT.red,o);q.drop(o);q.drop(e);
 }
 q.done();gl.activeTexture(gl.TEXTURE0);if(sharper)for(const t of [skin,rough,bump,rim]){gl.bindTexture(t.dim,t.tex);gl.texParameterf(t.dim,sharper.TEXTURE_MAX_ANISOTROPY_EXT,t===rim?2:8)}
 return {skin,rough,bump,rim,which:(sets[0]?1:0)+(sets[1]?2:0),whole:skin.whole&&rough.whole&&bump.whole};
}
