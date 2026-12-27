// Low and at full burner for a minute each, without drawing it: over the ice, along the valley, up the gorge, along the river of lava, straight
// and in turns. How often does the craft meet the ground, and how much air is left under what hangs lowest? Undrawn, a minute takes a few seconds.
//   node tools/test/turn.mjs 150 node tools/test/fly.mjs tools/test/scenes/low.mjs      SHOW=ice,river picks some of it, SAVE=file keeps the ground for tools/test/node/skim.mjs
import fs from 'node:fs';import zlib from 'node:zlib';
// How the hand steers. to: a heading, side: which key is down.
const HANDS={
 straight:'0',
 turns:'Math.floor(t/1.5)%2?1:-1',
 circle:'1',
 // Back to the middle of the lake as soon as its shore is near
 ice:'(()=>{const x=-c.p[0],z=-2600-c.p[2];return Math.hypot(x,z)>2600?turn(Math.atan2(x,z)):0})()',
 // To where the land is lowest half a second and one second ahead
 low:'(()=>{let best=1e9,a=0;for(let k=-4;k<=4;k++){const y=c.yaw+k*.13;let h=.8*Math.abs(k);for(const d of [.5,1,1.6])h+=T.surfaceAt(c.p[0]+Math.sin(y)*c.speed*d,c.p[2]+Math.cos(y)*c.speed*d);if(h<best){best=h;a=y}}return turn(a)})()',
 gorge:'(()=>{const l=T.world.canyon;while(gate<l.length-1&&(l[gate].z-c.p[2])*Math.cos(c.yaw)+(l[gate].x-c.p[0])*Math.sin(c.yaw)<c.speed*.6)gate++;return turn(Math.atan2(l[gate].x-c.p[0],l[gate].z-c.p[2]))})()',
};
const FLIGHTS={ice:['valley','ice'],valley:['valley','straight'],valleyTurns:['valley','turns'],lakeTurns:['valley','circle'],gorge:['valley','gorge'],river:['river','low'],riverTurns:['river','turns'],lava:['lake','straight'],coast:['coast','low'],canyon:['canyon','low']};
export default async f=>{
 if(process.env.SAVE){
  // Pieces of real ground, 384 m square, a metre between two heights, in steps of two centimetres.
  const out={cell:1,n:384,step:.02,at:{ice:[-192,-2792],floor:[-192,-5000],river:[-9800,3000]},h:{}};
  const parts=[];for(const k in out.at){const [x,z]=out.at[k],b=await f.run(`const h=T.mapOf(${x},${z},1,384).h,n=384*384,a=new Int16Array(n);let lo=1e9;for(let i=0;i<n;i++)lo=Math.min(lo,h[i]);for(let i=0;i<n;i++)a[i]=Math.min(32767,Math.round((h[i]-lo)/.02));let s='';const u=new Uint8Array(a.buffer);for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s)`);
   const a=new Int16Array(new Uint8Array(Buffer.from(b,'base64')).buffer),d=new Int16Array(a.length);for(let j=0;j<384;j++)for(let i=0;i<384;i++){const q=j*384+i,p=i&&j?a[q-1]+a[q-384]-a[q-385]:i?a[q-1]:j?a[q-384]:0;d[q]=a[q]-p}
   const u=new Uint8Array(d.buffer),s=new Uint8Array(u.length);for(let i=0;i<d.length;i++){const z=d[i]<<1^d[i]>>31;s[i]=z&255;s[d.length+i]=z>>8&255}parts.push(Buffer.from(s));out.h[k]=[parts.length-1,a.reduce((x,y)=>Math.max(x,y),0)*.02]}
  const head=Buffer.from(JSON.stringify(out)),len=Buffer.alloc(4);len.writeUInt32LE(head.length);const z=zlib.brotliCompressSync(Buffer.concat([len,head,...parts]),{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:11,[zlib.constants.BROTLI_PARAM_LGWIN]:22}});fs.writeFileSync(process.env.SAVE,z);console.log('ground kept',z.length,JSON.stringify(out.at),JSON.stringify(out.h));
 }
 for(const k of (process.env.SHOW??Object.keys(FLIGHTS).join()).split(',').filter(k=>FLIGHTS[k])){
  const [place,hand]=FLIGHTS[k];await f.at(place,{speed:120,wait:.4});
  await f.run(`T.prefs.endless=true;const c=T.craft,I=T.input.keys,S=window.__low={log:[],n:0,touch:0,hits:0,down:0,air:[],high:[],side:[],way:0,v:0};let gate=0,t=0,p=[...c.p],was=0;
   const turn=a=>{let d=a-c.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));return Math.abs(d)<.05?0:Math.sign(d)},old=[[0,0,5.2],[-4,-.4,-1.8],[4,-.4,-1.8],[0,1,-1.5],[0,-.5,0],[0,0,-3.4]];
   // Every step counts, not every picture. Of each contact: when, how fast, bank and pitch, how high over the ground under its middle, which place touched first, how steep it is there.
   window.__told=c=>{const [X,Y,Z]=T.nose(c.yaw,c.pitch,c.roll);let deep=-9,who=null,n=1;for(const h of T.shape?.touch||old){const q=[0,1,2].map(i=>c.p[i]+X[i]*h[0]+Y[i]*h[1]+Z[i]*h[2]),d=T.surfaceAt(q[0],q[2])-q[1];if(d>deep){deep=d;who=h;n=T.normalAt?.(q[0],q[2])[1]??1}}
    return [t.toFixed(2)+' s',Math.round(c.speed)+' m/s','bank '+(c.bank*57.3).toFixed(0),'pitch '+(c.pitch*57.3).toFixed(0),'climbs '+c.v[1].toFixed(0),'height '+(c.p[1]-T.surfaceAt(c.p[0],c.p[2])).toFixed(1),'at '+(who||[]).join(' '),'steep '+(Math.acos(Math.min(1,n))*57.3).toFixed(0)].join(', ')};
   delete c.touch;let v=0;Object.defineProperty(c,'touch',{configurable:true,enumerable:true,get:()=>v,set(x){v=x;S.n++;if(x&&!was){S.touch++;if(S.log.length<14)S.log.push(window.__told(c))}was=x}});
   window.__probe??=(T.add({name:'lowprobe',order:900,tick(dt){window.__each?.(dt)},event(e){if(e.type==='hit')window.__low.hits++;if(e.type==='crash')window.__low.down++}}),1);
   window.__each=dt=>{t+=dt;I.clear();I.add('KeyW');I.add('ShiftLeft');const s=${HANDS[hand]};if(s>0)I.add('KeyD');if(s<0)I.add('KeyA');if(c.down>0)return;if(T.hurt.parts.some(q=>!q.on||q.heat>400))T.resetHurt();
    const [X,Y,Z]=T.nose(c.yaw,c.pitch,c.roll),mid=T.surfaceAt(c.p[0],c.p[2]);let least=99,far=0;for(const h of T.shape?.touch||old){if(h[1]>=.2)continue;const q=[0,1,2].map(i=>c.p[i]+X[i]*h[0]+Y[i]*h[1]+Z[i]*h[2]),g=T.surfaceAt(q[0],q[2]);if(q[1]-g<least)least=q[1]-g;if(Math.abs(h[0])>3)far=Math.max(far,g-mid)}
    S.air.push(least);S.high.push(c.p[1]-mid);S.side.push(far);S.v+=c.speed*dt;S.way=t}`);
  await f.skip(60,{settle:.1,ground:3});
  const r=await f.run(`window.__each=null;const S=window.__low,at=(l,q)=>+[...l].sort((a,b)=>a-b)[Math.min(l.length-1,Math.floor(l.length*q))].toFixed(2);const c=T.craft,v=c.touch;delete c.touch;c.touch=v;return {log:S.log,met:S.touch,hits:S.hits,down:S.down,seconds:+S.way.toFixed(0),km:+(S.v/1000).toFixed(1),air:[0,.001,.01,.1,.5].map(q=>at(S.air,q)),high:[.01,.5,.99].map(q=>at(S.high,q)),beside:[.5,.9,.99,.999].map(q=>at(S.side,q))}`);
  console.log(k.padEnd(12),r.met?'MET THE GROUND '+r.met+' times,'.padEnd(8)+' '+r.hits+' hard, '+r.down+' crashes':'never met it','| '+r.km+' km in '+r.seconds+' s | least air under it, then of 1000, 100, 10, 2:',r.air.join(' '),'| height 1, 50, 99 %:',r.high.join(' '),'| ground under a tip higher than under the middle, 50, 90, 99, 99.9 %:',r.beside.join(' '));if(process.env.TELL!=='0')for(const l of r.log)console.log('   '+l);
 }
 await f.wrong();
};
