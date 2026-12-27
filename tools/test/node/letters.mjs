// How long the programs may be. Direct3D builds one that paints several pictures twice, the second time on the thread that draws, and until
// that is over nothing of the page can move, the loading bar included. So what is long paints one picture: src/render/pair.js packs two into
// one, what is short goes into a program of its own. And its time grows with more than the square of the words, so nothing may hold everything.
// node tools/test/node/letters.mjs. Where the words of a program come from: node tools/test/unfold.mjs <name>
import {pictures,programs,unfold} from '../unfold.mjs';
const LONG=8000,MOST=25000; // letters of a program that may paint several pictures. Words that any may have, with every call written out
// What may be longer and paint several all the same: how many words at most, and why it cannot be otherwise.
const MAY={
 closeMarch:[14000,'eight pictures: the seven layers of gas that a ray hands on, and all else'],
 plume:[6500,'is laid over the picture, and what is blended needs its two'],vapPlume:[7500,'the same'],trail:[4500,'the same'],ashVeil:[4000,'the same'],
 'sky path':[7500,'five numbers of one path, .2 s and .7 s'],plateMove:[9000,'four numbers of each floe'],
 mood:[6000,'four small pictures of the weather'],seaAir:[3500,'two numbers of the air over the sea'],grainMove:[2500,'place and way of each grain'],
};
let wrong=0;const say=(yes,what)=>{if(!yes)wrong++;console.log((yes?'ok   ':'BAD  ')+what)},look=([n,,f])=>({n,letters:f.length,pictures:pictures(f),words:unfold(f).words}),told=l=>l.map(o=>o.n+' ('+o.letters+' letters, '+o.pictures+' pictures, '+o.words+' words)').join(', ');
const judge=all=>{const several=all.filter(o=>o.letters>LONG&&o.pictures>1);return {several,news:several.filter(o=>!MAY[o.n]),grown:several.filter(o=>MAY[o.n]&&o.words>MAY[o.n][0]),great:all.filter(o=>o.words>MOST)}};
const texts=programs(),all=texts.map(look),{several,news,grown,great}=judge(all);
say(all.length>200,all.length+' programs, '+all.reduce((s,o)=>s+o.words,0)+' words');
say(!news.length,'what has more than '+LONG+' letters paints one picture'+(news.length?', but not '+told(news):''));
say(!grown.length,'the few that may paint several have not grown'+(grown.length?', but for '+told(grown):''));
say(!great.length,'none has more than '+MOST+' words'+(great.length?', but for '+told(great):''));
const done=Object.keys(MAY).filter(n=>!several.some(o=>o.n===n));if(done.length)console.log('     no longer needs its leave, please take it out of the list here: '+done.join(', '));
// Would it notice? The sea with a second picture, the sky's path with its work done three times, the land with all of it done twice.
const more=(n,k)=>{const [,v,f]=texts.find(t=>t[0]===n);return [n,v,f.replace(/void\s+main\s*\(\s*\)/,'void all_()')+'\nvoid main(){'+'all_();'.repeat(k)+'}']},sea=texts.find(t=>t[0]==='water'),bad=judge([[sea[0],sea[1],sea[2].replace('void main(','layout(location=1) out vec4 more;\nvoid main(')],more('sky path',3),more('land',2)].map(look));
say(bad.news.length===1&&bad.grown.length===1&&bad.great.length===1,'and it notices '+told([...bad.news,...bad.grown,...bad.great]));
process.exit(wrong?1:0);
