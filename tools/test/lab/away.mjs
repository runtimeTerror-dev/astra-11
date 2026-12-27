import {fly,hole,trail} from './lib.mjs';
// Put far away while the instruments of the hole are still up, and an error in one picture: neither may be the end of the flight.
const P=await fly({w:1280,h:720,hz:60,quiet:true}),errors=()=>P.errors.splice(0).map(e=>trail(e.err)).join('; ')||'none';
await P.frame(60);
for(const to of ['abyssAt({r:9,h:.16,phi:1.2})','abyssAt({r:14,h:.05,phi:4})','restart(null,0,places[0])','restart(null,0,places[2])']){
 await hole(P,{r:3.2,h:.03,phi:1.2,yaw:.5,pitch:-.12});P.down('KeyW');await P.frame(60);P.up('KeyW');P.ev(to);await P.frame(120);
 console.log('from the hole to '+to+': errors '+errors());
}
{const at=P.ev('clockNow'),draw=P.ev('drawHud');P.broken=draw;let n=0;P.ev('globalThis')['lab$once']=()=>{if(n++<3)throw Error('on purpose')};
 P.ev('drawHud=()=>lab$once()');await P.frame(60);console.log('three pictures with an error: '+n+' of 60 pictures drawn, clock on by '+(P.ev('clockNow')-at).toFixed(1)+' s, errors '+errors())}
process.exit(0);
