// Loads the page twice in the fake browser, as the bundle and with all modules joined in one closure, where anything that
// is needed before it is there throws. Flies a little, to the hole and home, leaves, and says what went wrong. And once
// in a browser without WebGL 2, where the page says so and stops.
import fs from 'node:fs';import path from 'node:path';import {boot} from './page.mjs';import {fly,hole,LONG,real,S,until,trail} from './lib.mjs';import {flat,small} from '../flat.mjs';import {ROOT} from '../shared.mjs';
const root=process.env.PROJECT||ROOT;
{const f=path.join(ROOT,'.test/flat.html');fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,flat(root,{give:small}));
 const P=await boot({flat:f,muteErrors:true});for(let i=0;i<30;i++)await P.frame();
 // A picture costs nothing here, the files take what the disk takes.
 P.down('Enter');P.up('Enter');const t0=real();while(P.flight.state!=='fly'&&real()-t0<LONG&&!P.errors.length)await P.frame();await P.run(1);
 console.log('joined: '+P.flight.state+', '+P.errors.length+' errors');for(const e of P.errors.slice(0,5))console.log('  '+trail(e.err));}
{const P=await boot({noWebgl:true,muteErrors:true});await P.frame(9);console.log('without WebGL 2: '+P.document.body.textContent.slice(0,120)+', '+P.rafs+' frames asked for, '+P.errors.length+' errors')}
const P=await fly({w:1280,h:720});await P.run(2);
P.down('KeyW');await P.run(4);P.up('KeyW');const v=Math.round(P.T.craft.speed);
P.ev('travel(6)');await until(P,'!trip.on',60);await P.run(1);const at=S(P);await hole(P,{r:1.4,h:.1,phi:1.2});await P.run(3);const near=S(P);
P.ev('restart(null,0,places[0])');await P.run(1);P.down('Escape');P.up('Escape');await P.run(.5);P.$('leave').click();await until(P,"state==='off'",20);await P.run(2);
console.log('bundle: speed after four seconds '+v+' m/s, at the hole r '+at.r+', in the gas r '+near.r+' '+near.stage+', then '+P.A.flight.state+', '+P.errors.length+' errors');
for(const e of P.errors.slice(0,5))console.log('  '+trail(e.err));process.exit(P.errors.length?1:0);
