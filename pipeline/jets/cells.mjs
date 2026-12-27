// Runs cells.html on the graphics card. RATIOS=1.3,2.4 node tools/test/turn.mjs short 40 node tools/test/small.mjs pipeline/jets/cells.html pipeline/jets/cells.mjs .test/cells
import fs from 'node:fs';import path from 'node:path';
export default async f=>{
 for(const PR of (process.env.RATIOS||'1.3').split(',').map(Number)){
  const r=JSON.parse(await f.ev('solve('+JSON.stringify({PR,...JSON.parse(process.env.HOW||'{}')})+').then(r=>JSON.stringify(r))'));
  fs.writeFileSync(path.join(f.out,'c'+PR+'.json'),JSON.stringify(r));const {mean,...say}=r;console.log(JSON.stringify(say));
 }
};
