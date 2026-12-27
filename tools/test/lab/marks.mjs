import {fly,bad,hole,overlap} from './lib.mjs';
// How often do the marks of Nox, the hole and a ring lie on each other, for a craft near the hole that looks in every direction?
const [w,h,course]=[+process.argv[2],+process.argv[3],+process.argv[4]];
const P=await fly({w,h,dpr:1,hz:20});P.ev('restart(null,0,places[0])');await P.frame(2);
const names=/^(Nox|Black hole|Ring \d+)$/;let n=0,hit=0,three=0;const ex=[];
for(const r of [2.2,1.2])for(let k=0;k<8;k++){
 await hole(P,{r,h:.25,phi:k*.785,way:[0,.3,-.05]});if(course>=0)P.ev('chooseCourse('+course+');gateAt=3;raceTime=10');P.ev('titleAt=-99');
 for(let yaw=0;yaw<24;yaw++)for(const pitch of [-.9,-.3,.3,.9]){
  P.time+=2000;P.ev(`(()=>{const c=craft;c.yaw=c.aimYaw=${yaw*.2618};c.pitch=c.aimPitch=${pitch};c.bank=c.twirl=c.yawRate=0;view.yaw=c.yaw;view.pitch=c.pitch;view.roll=0;camera(1e-3,pose(1),false,false);drawHud()})()`);
  const T=P.texts.filter(t=>t.a>.2),m=T.filter(t=>names.test(t.t)),d=T.filter(t=>/ km$/.test(t.t)&&t.y0>60);n++;
  let any=null;for(let i=0;i<m.length;i++)for(let j=i+1;j<m.length;j++){if(overlap(m[i],m[j],1))any=[m[i],m[j]]}for(const a of m)for(const b of d)if(overlap(a,b,1)){any??=[a,b]}
  if(any){hit++;if(ex.length<4)ex.push('r '+r+' phi '+(k*.785).toFixed(2)+' yaw '+(yaw*15)+' pitch '+pitch+': '+any.map(t=>'"'+t.t+'" ['+[t.x0,t.x1,t.y0,t.y1].map(Math.round)+']').join(' over '))}
 }
 await P.frame();
}
bad(P);console.log('#### '+w+'x'+h+(course>=0?' course '+course:' no course')+': '+hit+' of '+n+' directions with marks on each other\n   '+ex.join('\n   '));process.exit(0);
