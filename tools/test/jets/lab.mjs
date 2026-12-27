// Pictures of the streams over plates. TRY: a file that exports a list of {name, look:'chase', E:{push,burn...}, how:{t,air...}, swap:[[old,new]...]};
// without it LOOK='chase,side', DO='{"burn":1}' and HOW='{"t":3}' choose.
//   W=1280 H=800 node tools/test/turn.mjs short 40 node tools/test/small.mjs tools/test/jets/lab.html tools/test/jets/lab.mjs .test/lab
import path from 'node:path';import {pathToFileURL} from 'node:url';
export default async f=>{
 const E=JSON.parse(process.env.DO||'{"push":1,"burn":1}'),how=JSON.parse(process.env.HOW||'{}');let was='[]';
 const list=process.env.TRY?(await import(pathToFileURL(path.resolve(process.env.TRY)))).default:(process.env.LOOK||'chase,mouths,side,quarter').split(',').map(look=>({name:(process.env.TAG||'')+look,look,E,how}));
 for(const q of list){
  const s=JSON.stringify(q.swap||[]);if(s!==was){await f.ev(`remake(${s})`);was=s}
  if(q.blow){console.log(q.name,await f.ev(`pressed(${JSON.stringify(q.look)},${JSON.stringify(q.blow)})`));continue}
  console.log(q.name,await f.ev(`show(${JSON.stringify(q.look)},${JSON.stringify(q.E||E)},${JSON.stringify(q.how||how)})`));if(process.env.GAUGE)console.log(await f.ev('gauge()'));await f.shot(q.name,95);
 }
};
