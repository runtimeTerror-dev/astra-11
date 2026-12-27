import {fly,until,bad,hole} from './lib.mjs';
// The last sentence of the far view at one spin.
const chi=process.argv[2],off=process.argv[3]==='0';
const P=await fly({w:1920,h:1080,hz:20,before:async P=>{const c=P.$('chi');c.value=chi;P.fire(c,'input',{});if(off){P.down('KeyK');P.up('KeyK')}await P.frame(3)}});
await hole(P,{r:.8,h:.05,phi:1.1,way:[0,0,-1]});P.ev('engineSwitch()');await until(P,'abyss.gone',30);await P.run(1);P.down('KeyR');await P.frame(2);P.up('KeyR');await until(P,'tale.stage==="far"',60);await P.run(14);
const t=P.texts.map(x=>x.t),i=t.findIndex(x=>/^The inside/.test(x));console.log('spin '+chi+(off?' Schwarzschild':'')+' -> '+(i<0?'?? '+t.join(' | ').slice(0,500):t.slice(i,i+6).join(' ')));bad(P);process.exit(0);
