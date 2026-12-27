// At full burner as low as it goes, over ground as the page makes it, straight, in long turns and in a circle: how often does the craft meet
// it? Never on the floor of the valley. The other two are hills and the walls of a river bed, where a step of a metre is known only .07 s
// before it is under a tip: there it may not become more often than it was.
// skim.br holds pieces of real ground, 384 m square with a height for every metre (tools/test/scenes/low.mjs with SAVE=file writes it), laid
// out here as an endless floor, every second one turned over. The outline is that of the model the page flies.
//   node tools/test/node/skim.mjs [ice ...] [-show]
import fs from 'node:fs';import path from 'node:path';import zlib from 'node:zlib';import {fileURLToPath} from 'node:url';
import {begin,fly,world} from '../lab/rig.mjs';import {ROOT} from '../shared.mjs';
const FILE=process.env.GROUND||path.join(path.dirname(fileURLToPath(import.meta.url)),'skim.br'),args=process.argv.slice(2),show=args.includes('-show'),asked=args.filter(a=>a[0]!=='-');
const touch=JSON.parse(fs.readFileSync(path.join(ROOT,'assets/craft/fighter.json'))).sockets.touch.map(t=>t.at);
// Heights as differences between neighbours, low bytes first, all packed.
function open(b){
 b=zlib.brotliDecompressSync(b);const k=b.readUInt32LE(0),head=JSON.parse(b.toString('utf8',4,4+k)),n=head.n,out={};
 for(const [name,[part]] of Object.entries(head.h)){
  const at=4+k+part*2*n*n,h=new Float32Array(n*n),a=new Int32Array(n*n);
  for(let i=0;i<n*n;i++){const u=b[at+i]|b[at+n*n+i]<<8,d=u>>1^-(u&1),x=i%n,y=i/n|0;a[i]=d+(x&&y?a[i-1]+a[i-n]-a[i-n-1]:x?a[i-1]:y?a[i-n]:0);h[i]=a[i]*head.step}
  out[name]={n,cell:head.cell,h};
 }
 return out;
}
const fold=(i,n)=>{const k=2*n-2;i=((i%k)+k)%k;return i<n?i:k-i};
// Known as the page knows it: every metre close by, every second one to 100 m, every eighth beyond.
const floor=(g,craft)=>(x,z)=>{
 const far=Math.max(Math.abs(x-craft.p[0]),Math.abs(z-craft.p[2])),s=far<26?1:far<100?2:8,u=x/g.cell/s,v=z/g.cell/s,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,H=(p,q)=>g.h[fold(q*s,g.n)*g.n+fold(p*s,g.n)];
 return 5+(H(i,j)*(1-a)+H(i+1,j)*a)*(1-b)+(H(i,j+1)*(1-a)+H(i+1,j+1)*a)*b};
const HANDS={straight:()=>0,'long turns':t=>Math.floor(t/4)%2?1:-1,circle:()=>1};
const MOST={floor:0,ice:4,river:1},grounds=open(fs.readFileSync(FILE));let bad=0;
for(const [name,g] of Object.entries(grounds)){if(asked.length&&!asked.includes(name))continue;let all=0;for(const [hand,side] of Object.entries(HANDS)){const way=.35;
 const T=world({});begin(T,0);const c=T.craft,I=T.input.keys;T.shape.touch=touch;T.ground=floor(g,c);T.prefs.endless=true;c.yaw=c.aimYaw=way;c.p=[190,T.surfaceAt(190,190)+6,190];c.last.p=[...c.p];
 const under=low=>{const [X,Y,Z]=T.nose(c.yaw,c.pitch,c.roll);let least=99,who=null;for(const h of touch){if(low&&h[1]>.2)continue;const q=[0,1,2].map(i=>c.p[i]+X[i]*h[0]+Y[i]*h[1]+Z[i]*h[2]),d=q[1]-T.surfaceAt(q[0],q[2]);if(d<least){least=d;who=h}}return [least,who]};
 let met=0,was=0,least=99,first='',high=0,n=0;
 Object.defineProperty(c,'touch',{get:()=>was,set(v){if(v&&!was){met++;first||=T.clockNow.toFixed(1)+' s with '+under()[1].join(' ')+', '+(c.p[1]-T.surfaceAt(c.p[0],c.p[2])).toFixed(1)+' m up, bank '+(57.3*c.roll).toFixed(0)+', climbing '+c.v[1].toFixed(0)+' m/s'}was=v}});
 fly(T,40,60,t=>{I.clear();I.add('KeyW');I.add('ShiftLeft');const s=t>3?side(t):0;if(s)I.add(s>0?'KeyD':'KeyA');if(t>1)least=Math.min(least,under(true)[0]);high+=c.p[1]-T.surfaceAt(c.p[0],c.p[2]);n++});
 all+=met;if(show)console.log((name+', '+hand).padEnd(22),met?'met the ground '+met+' times, first after '+first:'right','| least air',least.toFixed(2),'m, height',(high/n).toFixed(1),'m on the average,',Math.round(c.speed),'m/s');
}if(all>MOST[name]){bad++;console.log(name+': met the ground '+all+' times in three flights of 40 s, before it was '+MOST[name]+'. More with -show')}}
console.log(bad?'not right':'all right');process.exit(bad?1:0);
