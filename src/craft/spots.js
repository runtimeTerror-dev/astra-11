// Places on the craft where something leaves it or begins: at and way in its axes (right, up, nose), as its hinges and its wounds have
// them now. They are sockets of the model's file. null: the piece that carried it is gone.
import {cross3,dot3,unit} from '../base/maths.js';
import {craftHurt} from './broken.js';
import {model} from './model.js';
import {shape} from './state.js';
const here=(type,i)=>{const s=model.sockets[type]?.[i];return s?craftHurt.here(s):null},many=type=>model.sockets[type]?.length||0;
// It must be able to turn about each of its axes both ways. Where the model has no jet for one of them, a pair is thought of there: at nose and
// tail for pitch and yaw, at the wing tips for roll. Found once for each model.
let known=null,more=[];
function missing(){
 if(known===model.sockets)return more;known=model.sockets;more=[];const own=known.thruster||[],arm=s=>unit(cross3(s.at,s.way.map(x=>-x))),z1=shape.hi[2]-1.2,z0=shape.lo[2]+1.1;
 const lacks=w=>!own.some(s=>dot3(arm(s),w)>.45),put=(...a)=>a.forEach(([at,way])=>more.push({at,way}));
 if(lacks([-1,0,0]))put([[0,-.30,z1],[0,-1,0]],[[0,.45,z0],[0,1,0]]);if(lacks([1,0,0]))put([[0,.24,z1],[0,1,0]],[[0,-.40,z0],[0,-1,0]]);
 if(lacks([0,1,0]))put([[-.2,.05,z1],[-1,0,0]],[[.4,.1,z0],[1,0,0]]);if(lacks([0,-1,0]))put([[.2,.05,z1],[1,0,0]],[[-.4,.1,z0],[-1,0,0]]);
 for(const r of [1,-1])if(lacks([0,0,r]))(known.tip||[]).forEach((t,i)=>{const up=Math.sign(t.at[1])||1;if(t.at[0]*up*r<0)more.push({tip:i,at:t.at,way:[0,up,0]})});
 return more;
}
export const spotsOf=type=>type==='thruster'?many(type)+missing().length:many(type);
export function spot(type,i){
 const n=type==='thruster'?i-many(type):-1;if(n<0)return here(type,i);
 const m=missing()[n];if(!m||m.tip===undefined)return m||null;
 const t=here('tip',m.tip);return t&&{at:[t.at[0]*.99,t.at[1],t.at[2]+.55],way:[Math.sign(t.at[0])*.12,m.way[1],0]};
}
