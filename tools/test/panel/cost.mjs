// What the flight's display costs the processor, a picture: drawing it (script) and what the browser's own process for the card does with it.
//   timeout 290 node tools/test/turn.mjs 60 node tools/test/fly.mjs tools/test/panel/cost.mjs     and the same from the copy that is to be compared with
export default async f=>{
 await f.run("T.gov.fixed=true;T.gov.scale=.4;T.prefs.scale='.4'");await f.hud(true);
 const part=async(name,make)=>{await make();await f.sleep(700);const t=await f.ev(`(async()=>{const T=A.flight.T,real=window.__real||(()=>performance.now()),H=T.of['ui/hud.js'],own=T.drawHud;d=[];
   // Several times in each picture, and the middle one of them all: others use the machine too.
   T.drawHud=(...a)=>{for(let i=0;i<8;i++){const t=real();own(...a);d.push(real()-t)}};await new Promise(r=>setTimeout(r,3000));T.drawHud=own;d.sort((a,b)=>a-b);const at=k=>d[Math.floor(k*(d.length-1))]||0;return {ms:at(.5),low:at(.1),high:at(.9),n:d.length}})()`);
  console.log('  '+name.padEnd(22)+t.ms.toFixed(3)+' ms, a tenth below '+t.low.toFixed(3)+', a tenth above '+t.high.toFixed(3)+' ('+t.n+' drawings)')};
 const say=x=>f.run(x);
 await part('cruise',async()=>{await f.at('valley',{speed:220,wait:1})});
 await part('boost',async()=>{await say("T.hand.down?.add?.('go')");await f.c.key('KeyW',true);await f.c.key('ShiftLeft',true)});
 await f.c.key('ShiftLeft',false);await f.sleep(120);
 await part('double boost',async()=>{await f.c.key('ShiftLeft',true)});
 await f.c.key('ShiftLeft',false);await f.c.key('KeyW',false);
 await part('near the hole',async()=>{await say('T.abyssAt({r:2.4,h:.09,phi:1.2,way:[0,.35,-.15],yaw:.4,pitch:-.05})');await f.sleep(1500)});
};
