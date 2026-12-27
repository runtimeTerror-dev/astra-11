// What stands round the craft at the hole stands where it is. Whoever flies round the hole outside its reach once saw all stars slide by, though the nose kept its direction.
// Whoever left the flight was led in a straight line to the still view, past the hole or through it, and the hole swung out of the picture. The far distance to the hole
// counted to its middle and the near one to its horizon. node tools/test/node/homing.mjs
import {fly,bad} from '../lab/lib.mjs';
let wrong=0;const ok=(name,yes,seen)=>{if(!yes)wrong++;console.log((yes?'ok   ':'BAD  ')+name+(seen===undefined?'':'  '+seen))};
const P=await fly({w:1600,h:1000}),f=(x,n=1)=>(+x).toFixed(n);
P.ev(`globalThis.LOOK_=(()=>{const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],by=(m,v)=>[0,1,2].map(r=>m[r]*v[0]+m[3+r]*v[1]+m[6+r]*v[2]),rad=Math.PI/180,unit=v=>{const l=Math.sqrt(dot(v,v));return v.map(x=>x/l)},lim=(x,m)=>Math.max(-m,Math.min(m,x)),w=x=>x-2*Math.PI*Math.round(x/2/Math.PI);
 // A direction in the axes of home: to the world where the craft is, to the plane of the sky, to the map of the stars.
 const map=d=>{const w=fromHome(d,view.p[0],view.p[2]),q=[dot(w,skyR),dot(w,skyU),dot(w,skyF)],turn=mul3(turnX(-.20943951),mul3(turnY(((sky.pose.yaw||0)-sky.turned)*rad),turnX(sky.pose.pitch*rad)));const c=Math.cos(sky.pose.roll*rad),t=Math.sin(sky.pose.roll*rad);return unit(by(turn,by([c,-t,0,t,c,0,0,0,1],q)))};
 const D=[[1,0,0],[0,1,0],[0,0,1],[.6,.6,.53]];let first=null;
 return {stars(anew){const m=D.map(map),o=diskSpot(craft.p),phi=Math.atan2(o[1],o[0])/rad;if(anew||!first)first={m,phi};return {r:hole.far/UNIT,round:Math.abs(phi-first.phi),off:Math.max(...m.map((v,i)=>Math.acos(Math.min(1,dot(v,first.m[i])))/rad)),slip:sky.slip||0}},
  // The nose where it is asked to: so far beside the hole, over it.
  aim(side,up){const to=bearing(holeF),c=craft,d=1.6/60;c.aimYaw+=lim(w(to[0]+side-c.aimYaw),d);c.aimPitch+=lim(to[1]+up-c.aimPitch,d)},
  hole(){const a=view.axes,z=dot(a[2],holeF);return {off:Math.acos(Math.max(-1,Math.min(1,z)))/rad,size:hole.size,want:(view.frame?.radius??0)*2*Math.tan((view.frame?.lens[0]??0)*rad/2),r:len3(diskSpot(view.p))}}}})()`);
const place=name=>P.ev(`restart(null,0,places.find(p=>p.name==='${name}'))`),wait=s=>P.frame(Math.round(s*P.hz)),R=()=>P.ev('hole.far/UNIT');
// Round the hole outside its reach, the nose beside it, boost held.
place('Einstein Ring');await P.frame(10);P.down('KeyW');for(let i=0;i<2.5*P.hz;i++){P.ev('LOOK_.aim(1.6,0)');await P.frame()}P.up('KeyW');P.ev('LOOK_.stars(true)');P.down('ShiftLeft');
let far=0;for(let i=0;i<5*P.hz;i++){P.ev('LOOK_.aim(1.6,0)');await P.frame();far=Math.max(far,P.ev('LOOK_.stars()').off)}P.up('ShiftLeft');
{const x=P.ev('LOOK_.stars()');ok('round the hole outside its reach the stars stand still',x.r>4.4&&x.round>25&&far<.2,`${f(x.round,0)} degrees round it at r ${f(x.r)}, the stars go ${f(far,2)} degrees at most, the turn that is kept is ${f(x.slip,0)}`);
 // The journey to a still view wears that turn off, and never in a hurry.
 P.ev(`travel(places.findIndex(p=>p.name==='Crescent'))`);let was=x.slip,most=0,n=0;while(P.ev('trip.on')&&n++<70*P.hz){await P.frame();const s=P.ev('sky.slip||0');most=Math.max(most,Math.abs(s-was)*P.hz);was=s}
 await wait(1);ok('the journey to a still view wears it off bit by bit',Math.abs(P.ev('sky.slip||0'))<1e-6&&Math.abs(x.slip)>40&&most<45,`from ${f(x.slip,0)} degrees to ${f(P.ev('sky.slip||0'),2)}, by ${f(most,0)} a second at most`)}
// Out of the flight, from several places near the hole.
const back=async()=>{P.down('Enter');P.up('Enter');let n=0;while(P.A.flight.state!=='fly'&&n++<2000)await P.frame()};
for(const [from,stop,up,more] of [['Black Hole',2,0,0],['Disk Plane',1.7,0,0],['Black Hole',2.6,-.7,1.5],['Polar View',2.4,0,0]]){
 place(from);await P.frame(10);P.down('ShiftLeft');let t=0;while(R()>stop&&t<20){if(up)P.ev(`LOOK_.aim(0,${up})`);P.ev('hurt.shield=1');await P.frame();t+=1/P.hz}for(let i=0;i<more*P.hz;i++){P.ev(`LOOK_.aim(0,${up});hurt.shield=1`);await P.frame()}P.up('ShiftLeft');
 const r0=R();P.down('Escape');P.up('Escape');await P.frame(3);P.$('leave').click();let s=0,x=null,off=0,end=0,near=9;const start=P.ev('LOOK_.hole()').off;while(P.A.flight.state==='fly'&&s<9){await P.frame();if(P.A.flight.state!=='fly')break;s+=1/P.hz;x=P.ev('LOOK_.hole()');off=Math.max(off,x.off);near=Math.min(near,x.r);end=Math.abs(x.size/x.want-1)}
 ok(`out of the flight, from ${from}${up?' and beside the hole':''} at r ${f(r0)}: the still page begins where the flight ends`,s>3&&end<.002&&off<Math.max(18,start+8)&&near>.85*Math.min(r0,2.8),`${f(s)} s, the hole ${f(100*end,2)} % larger or smaller in the last picture, at most ${f(off,0)} degrees off the middle (at first ${f(start,0)}), never nearer than r ${f(near,2)}`);
 await P.frame(20);await back();
}
// One measure for the way to the hole, near and far.
{place('Black Hole');await wait(.5);const says=()=>P.texts.filter(t=>t.a>.2).map(t=>t.t.replace(/[\u200b-\u200d\u2060-\u2064\ufeff]/g,'')),num=s=>+s.replace(/[^\d.]/g,'');P.texts.length=0;await P.frame();const a=says().find(t=>/^HOLE [\d,.]+ KM/.test(t)),d0=P.ev('horizonFar()/1000');
 P.down('ShiftLeft');let b=null,d1=0,n=0;while(n++<6*P.hz&&!b){P.texts.length=0;await P.frame();const l=says(),i=l.findIndex(t=>/^KM TO THE HORIZON/.test(t));if(i>0&&P.ev('gauges.k')>.97){b=l[i-1];d1=P.ev('Math.max(0,abyss.r-kerr.outer)*UNIT/1000')}}P.up('ShiftLeft');
 ok('far and near the way to the hole is counted to its horizon',a&&b&&Math.abs(num(a)-d0)<2&&Math.abs(num(b)-d1)<12,`${a}, and it is ${f(d0,0)}; then ${b} KM TO THE HORIZON, and it is ${f(d1,0)}`)}
bad(P);if(P.errors.length)wrong++;
console.log(wrong?wrong+' BAD':'All right');process.exit(wrong?1:0);
