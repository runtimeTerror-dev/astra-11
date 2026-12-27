// The water under the craft, without a page: does the table answer as deep water does, is the track whole at every pace,
// and does nothing happen from 26 metres up? node tools/test/node/wash.mjs
import {ANSWER,answerOf,bessel,bodyPress,FIELDS,G,jetPress,LIFE,makeTrack,thrown} from '../../../src/sea/push.js';
let bad=0;const ok=(name,yes,seen)=>{if(!yes)bad++;console.log((yes?'ok   ':'BAD  ')+name+(seen===undefined?'':'  '+seen))};
ok('the Bessel function',Math.abs(bessel(2.404825557695773))<2e-7&&Math.abs(bessel(1)-.7651976866)<1e-7&&Math.abs(bessel(20)-.1670246643)<1e-6);
const t0=performance.now(),d=answerOf(),ms=performance.now()-t0,{n,far,long,bend}=ANSWER;
ok('the table is made quickly',ms<900,ms.toFixed(0)+' ms');
const at=(y,t,k)=>{const u=Math.min(n-1.001,y/far*(n-1)),v=Math.min(n-1.001,(t/long)**(1/bend)*(n-1)),i=Math.floor(u),j=Math.floor(v),f=u-i,g=v-j,q=(a,b)=>d[4*(b*n+a)+k];return (q(i,j)*(1-f)+q(i+1,j)*f)*(1-g)+(q(i,j+1)*(1-f)+q(i+1,j+1)*f)*g};
{let e=0;for(let y=0;y<6;y+=.1)e=Math.max(e,Math.abs(at(y,0,2)-Math.exp(-y*y/2)),Math.abs(at(y,0,3)-Math.exp(-y*y/2)),Math.abs(at(y,0,0)),Math.abs(at(y,0,1)));ok('a hump is what it was before it is let go',e<.004,'off by '+e.toExponential(1))}
// A steady jet is a long row of blows. What is left in the end is the hollow that its pressure holds open.
{const step=.12,out=[];for(const r of [0,.7,1.5,3]){let s=0;for(let t=step/2;t<46;t+=step)s+=at(r,t,1)*step;out.push(s+Math.exp(-r*r/2))}ok('a steady push holds a hollow of its own weight',out.every(x=>Math.abs(x)<.06),out.map(x=>x.toFixed(3)).join(' '))}
{let low=0,when=0;for(let t=0;t<20;t+=.05){const v=at(0,t,0);if(v<low){low=v;when=t}}ok('the trough of a fast craft',low<-.5&&low>-1.2,'deepest '+low.toFixed(2)+' after '+when.toFixed(2)+' of its own seconds')}
// Long waves run ahead: the outermost crest moves outward and gets longer.
{const crest=t=>{for(let y=30;y>1;y-=.05){const v=Math.abs(at(y,t,0));if(v>.12)return y}return 0};const a=crest(8),b=crest(16),c=crest(24);ok('the waves run out to the sides',b>a+2&&c>b+2,[a,b,c].map(x=>x.toFixed(1)).join(', '))}
// Pressure
{const h=[1,2,5,10,20,26].map(h=>bodyPress(h,100));ok('less the higher it flies, and nothing from 26 metres up',h.every((x,i)=>!i||x<h[i-1])&&h[5]===0,h.map(x=>x.toFixed(2)).join(' ')+' kPa');const s=[0,30,100,200,340].map(v=>bodyPress(3,v));ok('more the faster it goes',s.every((x,i)=>!i||x>=s[i-1]),s.map(x=>x.toFixed(2)).join(' ')+' kPa')}
{const a=jetPress(3,0,80,{}),b=jetPress(3,0,325,{}),c=jetPress(3,.5,325,{}),e=jetPress(22,0,325,{}),f=jetPress(10,0,325,{});ok('a jet tears the water with its burner, more when it points down, and hardly from high up',b.q>26&&a.q<b.q/3&&c.q>1.5*b.q&&f.q>5&&e.q<1,[a,b,c,f,e].map(x=>x.q.toFixed(1)+' kPa '+x.r.toFixed(1)+' m wide '+x.far.toFixed(0)+' m behind').join(', '))}
// Track
const v=new Float64Array(14).fill(1),out=new Float32Array(FIELDS*700);
for(const [speed,hz] of [[340,60],[340,165],[340,40],[100,60],[20,60]]){
 const k=makeTrack();let t=0,x=0;for(let i=0;i<40*hz;i++){t+=1/hz;x+=speed/hz;k.move(0,x,0,1,t,v)}
 const m=k.write(out,0,x,t);let gap=0,back=0,age=0,near=0;for(let i=1;i<m;i++){const dz=out[FIELDS*(i-1)+1]-out[FIELDS*i+1];gap=Math.max(gap,dz);if(dz<-1e-3)back++;if(i<40)near=Math.max(near,dz)}age=out[FIELDS*(m-1)+4];
 ok(speed+' m/s at '+hz+' a second',back===0&&near<=Math.max(4.6,speed*(.05+1/hz))&&gap<=4.05*near&&-out[FIELDS*(m-1)+1]>=Math.min(2100,speed*LIFE*.9)&&m<=641,m+' points, '+(-out[FIELDS*(m-1)+1]).toFixed(0)+' m, '+age.toFixed(1)+' s, steps of '+near.toFixed(1)+' m close by and '+gap.toFixed(1)+' at most');
}
{const k=makeTrack();let t=0;for(let i=0;i<6000;i++){t+=1/60;k.move(5,5,0,1,t,v)}ok('standing still it is short',k.write(out,0,0,t)<100,k.seen)}
{const k=makeTrack();k.move(0,0,0,1,1,v);k.move(0,3,0,1,1.1,v);k.move(5000,0,0,1,1.2,v);ok('a jump breaks it',k.write(out,0,0,1.2)<=2)}
{const [x,y]=thrown(14,10,.8,1.2),z=thrown(14,10,1e-6,1.2);ok('spray falls as stones do where there is no air',Math.abs(z[1]-(10*1.2-.5*G*1.44))<.01&&x<14*1.2,x.toFixed(1)+' m aside, '+y.toFixed(1)+' m up')}
{const k=makeTrack();let t=0,x=0;for(let i=0;i<4000;i++){t+=1/60;x+=5;k.move(0,x,0,1,t,v)}let m=9;for(let j=0;j<20;j++){const a=performance.now();for(let i=0;i<40;i++)k.write(out,0,x,t);m=Math.min(m,(performance.now()-a)/40)}ok('writing it takes little time',m<.25,m.toFixed(3)+' ms')}
console.log(bad?bad+' BAD':'All right');process.exit(bad?1:0);
