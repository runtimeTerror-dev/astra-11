// How long the picture stands when the menu and each of its pages is opened for the first time, and for the second: script, layout, and the longest way from
// one picture to the next in the .7 s behind it.
//   PROFILE=<a new folder> node tools/test/turn.mjs 120 node tools/test/fly.mjs tools/test/panel/first.mjs
export default async f=>{
 await f.hud(true);await f.at('valley',{speed:200,wait:2});
 const l=await f.ev(`(async()=>{const T=A.flight.T,real=window.__real||(()=>performance.now()),out=[],rest=ms=>new Promise(r=>setTimeout(r,ms));let last=real(),worst=0,on=true;
  const watch=()=>{const t=real();worst=Math.max(worst,t-last);last=t;if(on)requestAnimationFrame(watch)};requestAnimationFrame(watch);
  const step=async(n,go)=>{worst=0;const t=real();go();const js=real()-t;void document.getElementById('hold').offsetHeight;const lay=real()-t-js;await rest(700);out.push([n,js,lay,worst])};
  await rest(500);await step('nothing',()=>{});for(const time of ['first','again']){await step(time+' opens',()=>T.pause(true));for(const p of ['set','pad','keys','go'])await step(time+' '+p,()=>T.turnTo(p));await step(time+' closes',()=>T.pause(false))}on=false;return out})()`);
 for(const [n,js,lay,worst] of l)console.log('  '+n.padEnd(14)+'script '+js.toFixed(1).padStart(6)+' ms, layout '+lay.toFixed(1).padStart(6)+' ms, longest picture '+worst.toFixed(0).padStart(5)+' ms');
};
