// The lightning in the great cyclone, for the ear. The clouds draw it (stormLight in clouds.glsl.js, and the same in the still views): four lights,
// each with a beat of its own and a new place at every beat. When and where one flashes is worked out here once more, so that the thunder belongs to it.
//   strikes(t,gale,near,say)  t: the clock the clouds are drawn with, gale: the drift of the deck, near: the storm comes back every 800 km, this place wants the nearest.
//                             say([x,y,z],age) for every flash since the last call, in metres of the flight. age: how many seconds ago it was
const WIDE=800000,PAST=48,was=[]; // twice RP of base/planet.js, which needs the page
export function strikes(t,[gx,gy],[x,,z],say){
 const late=[];
 for(let i=0;i<4;i++){
  const pace=.82*(.51+.073*i),now=Math.floor(pace*t+2.71*i-.37),step=now-was[i];was[i]=now;if(step===0)continue;
  // Whoever comes into the storm, or after a jump of the clock, still hears the thunder of what has flashed before.
  for(let k=step===1?0:Math.floor(PAST*pace);k>=0;k--){
   const n=now-k,a=n*2.42+i*1.703,r=.024+.009*Math.sin(6.28*a),X=(.49-gx+r*Math.cos(a)-.60015)*WIDE,Z=-(.372-gy+r*Math.sin(a)-.195)*WIDE;
   late.push([[X+WIDE*Math.round((x-X)/WIDE),2600,Z+WIDE*Math.round((z-Z)/WIDE)],t-(n+.37-2.71*i)/pace]);
  }
 }
 if(late.length>1)late.sort((a,b)=>b[1]-a[1]);for(const [p,age] of late)say(p,age);
}
