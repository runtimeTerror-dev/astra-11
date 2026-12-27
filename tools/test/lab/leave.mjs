import {fly,S,bad,hole} from './lib.mjs';
// Esc and Leave while falling with the drives off, or flying in with W held.
const how=process.argv[2]||'fall',hz=60,P=await fly({w:1280,h:720,hz});
let count=0;const old=P.soft;P.soft=m=>{if(/eyeForm|eyeAt|eyeLook|camA|eyeSize/.test(m)&&/finite/.test(m))count++;old(m)};
const rows=[];
for(const r of [.4,.5,.7,1,1.5,2.2])for(const h of [-.3,.05,.4])for(let k=0;k<8;k++){
 if(P.A.flight.state!=='fly'){P.down('Enter');P.up('Enter');let n=0;while(P.A.flight.state!=='fly'&&n++<600)await P.frame()}
 P.ev('restart(null,0,places[0])');await P.frame(2);const phi=k*Math.PI/4+.2;
 await hole(P,{r,h,phi,way:[0,how==='fall'?.3:0,how==='fall'?-.05:-.2]});
 if(how==='fall'){await P.press('KeyV',2);await P.run(1.2)}else{P.down('KeyW');P.down('ShiftLeft');await P.run(1.2)}
 const s0=S(P);if(!s0.on||s0.gone||s0.stage!=='fly'){rows.push({r,h,phi:+phi.toFixed(2),how:'gone already',at:s0.r});P.up('KeyW');P.up('ShiftLeft');if(P.A.flight.state==='fly'){P.ev('exit()');await P.run(.3)}continue}
 P.down('Escape');P.up('Escape');P.up('KeyW');P.up('ShiftLeft');await P.frame(3);const at=S(P).r;P.$('leave').click();
 let glide=P.ev('view.leaving'),least=99,crossed=0,frames=0,badFrames=0,first=0,v0=P.ev('craft.speed');
 while(P.A.flight.state==='fly'&&frames<1200){count=0;await P.frame();frames++;if(count){badFrames++;first||=frames}const q=P.ev('({eye:abyss.eye?kerr.radius(abyss.eye.p):99,outer:kerr.outer,r:abyss.r,mix:close.mix,sight:abyss.sight,taking:0})');if(q.eye<least)least=q.eye;if(q.eye<q.outer&&q.mix>0)crossed++}
 rows.push({r,h,phi:+phi.toFixed(2),at,speed:Math.round(v0/1000)+' km/s',how:glide?'glide':'cut',sec:+(frames/hz).toFixed(1),eyeLeast:+least.toFixed(3),secInside:+(crossed/hz).toFixed(2),badSec:+(badFrames/hz).toFixed(2),firstBad:+(first/hz).toFixed(2)});
 bad(P);
}
let g=rows.filter(x=>x.how==='glide'),i=g.filter(x=>x.secInside),b=g.filter(x=>x.badSec);
for(const x of i.length?i:g.slice(0,6))console.log(JSON.stringify(x));
console.log('#### '+how+': '+rows.length+' tries, '+g.length+' glides, lens inside the horizon in '+i.length+', numbers that are none in '+b.length+'; by start radius '+[.4,.5,.7,1,1.5,2.2].map(r=>r+': '+i.filter(x=>x.r===r).length+' of '+g.filter(x=>x.r===r).length).join(', '));
process.exit(0);
