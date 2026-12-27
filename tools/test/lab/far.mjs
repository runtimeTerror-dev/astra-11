import {fly,S,until,bad,hole,overlap} from './lib.mjs';
// The far view after falls from all sides: the mark at the last light against the words, the button and the edges.
const [w,h,dpr,chi]=[+process.argv[2],+process.argv[3],+process.argv[4]||1,process.argv[5]];
const P=await fly({w,h,dpr,hz:20,before:P=>{if(chi!==undefined){const c=P.$('chi');c.value=chi;P.fire(c,'input',{})}}});
let n=0;const out=[];
for(const hh of [.05,-.35,.4])for(let phi=0;phi<6.2;phi+=.52){
 P.ev('restart(null,0,places[0])');await P.frame(3);await hole(P,{r:P.ev('kerr.outer')*1.5,h:hh,phi,way:[0,.1,-1.3]});P.ev('engineSwitch()');
 const t=await until(P,'abyss.gone',25);if(!S(P).gone){out.push('phi '+phi.toFixed(2)+' h '+hh+' never got in '+S(P).r);continue}
 await P.press('KeyR',2);await until(P,'tale.stage==="far"',9);await P.run(9);
 const T=P.texts.filter(t=>t.a>.15),lab=T.filter(t=>/^Last light of|^Too red|^frequency/.test(t.t)),k=P.$('flight').children.find(e=>e.tagName==='BUTTON'),hit=[];
 for(const l of lab){for(const o of T)if(!lab.includes(o)&&overlap(l,o,1))hit.push('"'+l.t+'" ['+[l.x0,l.x1,l.y0,l.y1].map(Math.round)+'] over "'+o.t+'" ['+[o.x0,o.x1,o.y0,o.y1].map(Math.round)+']');if(l.x0<0||l.x1>w||l.y0<0)hit.push('"'+l.t+'" off the screen ['+[l.x0,l.x1,l.y0,l.y1].map(Math.round)+']')}
 for(const o of T)if(o.y1>h||o.x1>w)hit.push('off the screen: '+o.t+' ['+[o.x0,o.x1,o.y0,o.y1].map(Math.round)+']');
 if(k){const x=parseFloat(k.style.left),y=h-parseFloat(k.style.bottom),b={x0:x,x1:x+232,y0:y-38,y1:y};for(const o of T)if(overlap(o,b))hit.push('button over "'+o.t+'"');if(b.x1>w)hit.push('button off the screen')}
 n++;if(hit.length)out.push('phi '+phi.toFixed(2)+' h '+hh+': '+hit.slice(0,3).join('; ')+(hit.length>3?' and '+(hit.length-3)+' more':''));
 if(n===1)console.log('words from x',Math.round(Math.min(...T.filter(t=>/^Seen from/.test(t.t)).map(t=>t.x0))),'button left',k?.style.left,'label',JSON.stringify(lab.map(l=>[l.t,Math.round(l.x0),Math.round(l.x1),Math.round(l.y0)])));
 bad(P);
}
console.log('#### '+w+' x '+h+' chi '+(chi??.9)+': '+out.length+' of '+n+' with a clash\n  '+out.join('\n  '));
process.exit(0);
