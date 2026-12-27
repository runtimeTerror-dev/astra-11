// The page in a browser: does it start, fly, reach the hole and come back without an error? Through the turn-taker:
//   node tools/test/turn.mjs node tools/test/start.mjs [picture.jpg]
import {open,takeoff} from './browser.mjs';
const c=await open(),bad=[],T0=Date.now(),say=(...a)=>console.log(((Date.now()-T0)/1000).toFixed(1)+' s',...a);
const look=async what=>{const e=await c.ev('A.gl.getError()'),l=c.logs.filter(l=>/^(EXC|error|log:)/.test(l)&&!/AudioContext|pointer lock|favicon/i.test(l));if(e)bad.push(what+': gl error '+e);if(l.length)bad.push(what+': '+l.join(' | ').slice(0,600));c.logs.length=0;say(what+(e||l.length?' NOT all right':' all right'))};
try{
 await look('still page');
 if(!await takeoff(c))bad.push('no flight');await c.sleep(1500);await look('flight');if(process.argv[2])await c.shot(process.argv[2]);
 await c.ev('void A.flight.T.abyssAt({r:1.3,h:.2,phi:1.2,yaw:1.2})');await c.sleep(2500);await look('near the hole');
 await c.ev('void A.flight.T.restart(null,0,A.flight.T.places[2])');await c.sleep(1500);await look('orbit');
 await c.ev('void A.flight.exit()');await c.sleep(1200);await look('back in the still page');
}catch(e){bad.push(String(e).slice(0,900))}
await c.close();for(const b of bad)console.log(b);console.log(bad.length?bad.length+' to look at':'All right');process.exit(bad.length?1:0);
