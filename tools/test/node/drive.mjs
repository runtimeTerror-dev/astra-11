// The four engines without a page: start, step, burners, damage, the jump. node tools/test/node/drive.mjs
import {drive,driveFrame,resetDrive,IDLE} from '../../../src/fly/drive.js';
let bad=0;const ok=(name,yes,seen)=>{if(!yes)bad++;console.log((yes?'ok   ':'BAD  ')+name+(seen===undefined?'':'  '+seen))};
const base={on:true,thrust:.10,boost:0,power:1,health:[1,1,1,1],hover:0,back:0,volts:1,speed:180,agl:60,charge:0,warp:0,work:0,load:1,press:0};
const run=(s,I,said=[],hz=60)=>{let t=0;for(let i=0;i<Math.round(s*hz);i++){t+=1/hz;driveFrame(1/hz,typeof I==='function'?I(t):{...base,...I},e=>said.push({t:+t.toFixed(3),...e}))}return said};
const spread=()=>{const r=[...drive.rpm],m=r.reduce((a,b)=>a+b)/4;return (Math.max(...r)-Math.min(...r))/m*100};
// From cold
resetDrive(0,0);let e=run(9,{agl:2,speed:0,hover:1});
const of=k=>e.filter(x=>x.type===k);
ok('every engine is cranked once',of('crank').length===4,of('crank').map(x=>x.i+' '+x.t).join(', '));
ok('every engine lights once',of('ignite').length===4,of('ignite').map(x=>x.i+' '+x.t).join(', '));
ok('the first lights within 1.6 s',of('ignite')[0].t<1.6);ok('all at idle after 9 s',Math.min(...drive.rpm)>IDLE*.97,[...drive.rpm].map(x=>x.toFixed(3)).join(' '));
// No two shafts alike, at any thrust
for(const thrust of [.1,.2,.36,.5,.62]){resetDrive(1,1);run(8,{thrust});const s=spread();ok('spread at thrust '+thrust,s>1.2&&s<2.4,s.toFixed(2)+' %')}
// The burners: a held breath first, then four blows that do not fall together
resetDrive(1,1);run(4,{thrust:.62});e=run(2,{thrust:1,boost:1});
const arm=of('arm'),on=of('burner').filter(x=>x.on);
ok('one breath',arm.length===1,arm.map(x=>x.t).join());ok('four burners',on.length===4,on.map(x=>x.i+' '+x.t).join(', '));ok('the first .1 to .25 s after the breath',on[0].t-arm[0].t>.1&&on[0].t-arm[0].t<.25,(on[0].t-arm[0].t).toFixed(3));
ok('the last at most .3 s after it',on[3].t-arm[0].t<.31);
run(.3,{thrust:.62});e=run(1,{thrust:1,boost:1});ok('a tap brings them back without the breath',!of('arm').length&&of('burner').filter(x=>x.on).length===4,on.length&&of('burner').filter(x=>x.on)[0].t);
run(2,{thrust:.62});e=run(1,{thrust:1,boost:1});ok('after a rest the breath is there again',of('arm').length===1);
// From idle the burners wait for the shaft
resetDrive(1,1);run(3,{});e=run(3,{thrust:1,boost:1});ok('from idle they light within 1.2 s',of('burner').filter(x=>x.on).length===4&&of('burner')[3].t<1.2,of('burner').map(x=>x.t).join(' '));
// Ill and lost
resetDrive(1,1);e=run(20,{thrust:.62,health:[.4,1,1,1]});ok('an ill engine surges now and then',of('surge').length>3&&of('surge').every(x=>x.i===0),of('surge').length+' in 20 s');ok('its shaft is slower',drive.rpm[0]<drive.rpm[1]-.05,drive.rpm[0].toFixed(3)+' '+drive.rpm[1].toFixed(3));
e=run(6,{thrust:.62,health:[0,1,1,1]});ok('a lost engine goes out once',of('flameout').length===1&&!of('quiet').length,JSON.stringify(e.filter(x=>x.type!=='surge')));ok('it runs down slowly in the wind',drive.rpm[0]<.3,drive.rpm[0].toFixed(3));
e=run(8,{thrust:.62});ok('a whole one relights',of('relight').length===1&&of('ignite').length===1,JSON.stringify(e.filter(x=>x.type!=='surge')));
// The jump pulls the shafts into step
resetDrive(1,1);run(3,{thrust:.62});const before=spread();run(4,t=>({...base,thrust:.62,charge:Math.min(1,t/3)}));ok('charging brings them into step',spread()<.25&&before>1.2,before.toFixed(2)+' to '+spread().toFixed(2)+' %');ok('the wings fold for it',drive.wing<.05,drive.wing.toFixed(2));
// The burners throw it into the jump and are out while it lasts
{const S=x=>x<0?0:x>1?1:x;resetDrive(1,1);run(3,{thrust:.62});e=run(9,t=>({...base,thrust:.35,work:t<4?.95:.35,charge:S(t/3.5)*S((5-t)/.7),warp:S((t-3.6)/.9)*S((8-t)/.8)}));
 const on=of('burner').filter(x=>x.on),off=of('burner').filter(x=>!x.on);ok('four blows at the leap and none later',on.length===4&&on[0].t>3.6&&on[3].t<4.3,on.map(x=>x.t).join(' '));ok('out again within .6 s of full speed',off.length===4&&off[3].t<5.1,off.map(x=>x.t).join(' '));ok('nothing left of them in the sail',Math.max(...drive.burn)<.02)}
// Thrust against the way
resetDrive(1,1);run(3,{thrust:.62});e=run(2,{thrust:.1,back:1});ok('reverse is said once',of('reverse').length===1&&of('reverse')[0].on);ok('the gas goes forward',Math.min(...drive.back)>.55&&Math.max(...drive.push)<.2,'back '+[...drive.back].map(x=>x.toFixed(2)).join(' ')+', push '+[...drive.push].map(x=>x.toFixed(2)).join(' '));
e=run(1.2,{thrust:.1});ok('and stops',of('reverse').length===1&&!of('reverse')[0].on&&Math.max(...drive.back)<.05,Math.max(...drive.back).toFixed(3));
// Out
resetDrive(1,0);e=run(12,{on:false,thrust:0,speed:0,agl:1.3});ok('they go out one after the other',of('quiet').length===4&&of('quiet')[3].t-of('quiet')[0].t>.5,of('quiet').map(x=>x.t).join(' '));ok('and stop turning',Math.max(...drive.rpm)<.03,[...drive.rpm].map(x=>x.toFixed(3)).join(' '));
// The same at another frame rate
const at=hz=>{resetDrive(1,1);run(2,{thrust:.62},[],hz);run(1.5,{thrust:1,boost:1},[],hz);return [...drive.rpm,...drive.burn.map(x=>x*0+1)].slice(0,4)};
const a=at(30),b=at(144);ok('30 and 144 pictures a second agree',Math.max(...a.map((x,i)=>Math.abs(x-b[i])))<.012,Math.max(...a.map((x,i)=>Math.abs(x-b[i]))).toFixed(4));
console.log(bad?bad+' BAD':'All right');process.exit(bad?1:0);
