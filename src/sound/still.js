// What there is to hear in the still views of the page: a place where nobody flies, in the words of `heard` (hearing.js), so that the engine of the
// flight plays it and a flight can take it over without a break. One quiet bed and the music of the place, no more.
//   still(view,t,say) -> what is heard in this view now. view: its number in the page, t: the clock of the picture, say(name,data) for what happens there
// loud: dB closer than in flight. packs: the recordings it needs beside the first pack. depth: the low ground of empty space.
import {strikes} from '../sky/lightning.js';
const none=[0,0,0],lens={p:none,v:none,axes:[[1,0,0],[0,1,0],[0,0,1]]},calm={calm:1,awe:.2,danger:0},far={calm:.4,awe:.8,danger:0};
const base={still:true,ear:lens,craft:lens,speed:0,along:0,climb:0,accel:0,thrust:0,boost:0,throttle:0,lift:0,brake:0,hover:0,agl:55,alt:55,rho:1,air:1,space:0,yawRate:0,bank:0,drift:0,slip:0,energy:100,heat:0,ahead:99,hull:0,seat:0,sea:0,ice:0,lava:0,roar:0,rock:0,storm:0,hole:0,holeNear:0,power:0,dist:13.5,mood:calm,packs:[],near:[],loud:12};
const empty={...base,alt:9e5,agl:9e5,rho:0,air:0,space:1,mood:far,packs:['hole'],depth:.55,scene:'hole',loud:5};
const surf=(id,x,z,level)=>({id,cue:'surf',p:[x,-50,z],v:none,size:60,level});
const VIEWS={
 // The bay under the volcano, open water between dark rocks
 0:{...base,scene:'sea',packs:['sea'],sea:.75,wind:.2,near:[surf('left shore',-380,420,1),surf('right shore',520,300,.8)],loud:5},
 // Low over the curve of the planet, and with it before the disk
 1:{...empty,scene:'orbit',loud:7},7:{...empty,scene:'orbit',loud:7},10:{...empty,scene:'orbit',loud:7},
 // The great cyclone from above: its wind from far below, and its thunder
 8:{...base,scene:'storm',packs:['canyon','break'],alt:7600,agl:7600,air:.7,storm:.5,mood:far,loud:5},
 5:{...empty,scene:'disk',loud:2},6:{...empty,scene:'disk',loud:2},
 // Nox Valley: wind, and the cracks that run through the lake
 12:{...base,scene:'valley',ice:.7,wind:.35,loud:13},
};
export function still(view,t,say){
 const S=VIEWS[view]||empty;
 // Seen from so far away one flash is as near as the other. They are heard from the way they lie, well out of the way of the ear.
 if(S.storm)strikes(t,[.01*Math.sin(.028*t),.004*Math.sin(.017*t)],[-88120,0,-141600],([x,,z],age)=>{const l=Math.hypot(x+88120,z+141600)||1;say('thunder',{age,p:[9000*(x+88120)/l,-3500,9000*(z+141600)/l]})});
 return S;
}
