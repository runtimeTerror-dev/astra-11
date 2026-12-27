// Takes every piece of the craft off alone, with all that hangs on it, and looks from outside straight into the gap: is there
// something behind it, or does one see through the craft? Counts sky that has the craft all round it, since a wing tip or a fin has
// the sky behind it by nature. Says which gaps are open and photographs the worst, brighter than they are.
//   W=640 H=400 node tools/test/turn.mjs 150 node tools/test/fly.mjs tools/test/scenes/craftholes.mjs [out]
// ONLY=name  only pieces with this in their name. MOST=8 pictures.
export default async f=>{
 await f.at([-60,220,-5060,20,0],{wait:1.5});await f.run('T.craft.wing=1');await f.wait(1);
 const one=async(i,side=0)=>JSON.parse(await f.ev(`(async()=>{
  const T=A.flight.T,gl=A.gl,L=T.craftKit.pieces,i=${i},side=${side},p=L[i],n=()=>new Promise(r=>requestAnimationFrame(r)),kids=k=>[k,...L.flatMap((q,j)=>q.parent===k&&j!==k?kids(j):[])];
  // From where it faces, or away from the middle of the craft when it is closed all round. The second time from behind, above and beside.
  const size=Math.hypot(...p.size),m=T.shape.mid,flat=p.out&&Math.hypot(...p.out)>.5,o=flat?[...p.out]:[p.at[0]-m[0],p.at[1]-m[1],.15*(p.at[2]-m[2])];if(side){o[0]+=.55*(p.at[0]<0?-1:1);o[1]+=.45;o[2]-=.75}if(Math.hypot(...o)<.2)o[1]=1;if(Math.abs(o[1])>.95*Math.hypot(...o))o[2]-=.12;{const l=Math.hypot(...o);for(let k=0;k<3;k++)o[k]/=l}
  const d=1.6+2.2*size,e=p.at.map((x,k)=>x+o[k]*d);
  window.__cam=[e[0],e[1],-e[2],p.at[0],p.at[1],-p.at[2],40];T.resetHurt();const P=T.hurt.parts;
  const read=async()=>{for(let k=0;k<3;k++)await n();const t=T.F.lit,b=new Float32Array(4*t.w*t.h);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,t.f);gl.readPixels(0,0,t.w,t.h,gl.RGBA,gl.FLOAT,b);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);return b};
  const a=await read(),all=kids(i);for(const k of all)P[k].on=false;const b=await read();let gone=0,diff=0,at=null;
  // Open from outside: whatever was sky before, and what one gets to from there without crossing the craft.
  const w=T.F.lit.w,h=T.F.lit.h,open=new Uint8Array(w*h),way=[];for(let k=0;k<w*h;k++)if(a[4*k+3]<.5){open[k]=1;way.push(k)}
  while(way.length){const k=way.pop(),x=k%w;for(const m of [x?k-1:-1,x<w-1?k+1:-1,k-w,k+w])if(m>=0&&m<w*h&&!open[m]&&b[4*m+3]<.5){open[m]=1;way.push(m)}}
  for(let k=0;k<w*h;k++){if(a[4*k+3]<.5)continue;const j=4*k,s=a[j]+a[j+1]+a[j+2],t=b[j]+b[j+1]+b[j+2];if(b[j+3]<.5){if(!open[k]){gone++;at=[k%w/w,1-Math.floor(k/w)/h]}diff++}else if(Math.abs(s-t)>.01+.08*Math.max(s,t))diff++}
  return JSON.stringify({i,side,name:p.name,kind:p.kind,system:p.system,gone,diff,at,with:all.length-1})})()`));
 const L=JSON.parse(await f.ev("JSON.stringify(A.flight.T.craftKit.pieces.map((p,i)=>[i,p.name,p.kind]))")).filter(([,n,k])=>k!=='keel'&&(!process.env.ONLY||n.includes(process.env.ONLY))),out=[],t0=Date.now();
 for(const side of [0,1])for(const [i] of L){if(Date.now()-t0>+(process.env.SECONDS||95)*1000){if(!out.late)console.log('  stopped after '+out.length+' of '+2*L.length+' looks');out.late=true;break}out.push(await one(i,side))}
 const share=r=>r.gone/Math.max(60,r.diff),bad=out.filter(r=>r.gone>9).sort((a,b)=>b.gone-a.gone),none=L.filter(([i])=>out.filter(r=>r.i===i).every(r=>r.diff<30));
 console.log('  '+L.length+' pieces taken off alone, '+out.length+' looks at the place, '+bad.length+' see through the craft there');for(const r of bad)console.log('  '+String(r.gone).padStart(5)+' points, '+(100*share(r)).toFixed(0).padStart(3)+' % of what changes, near '+r.at.map(x=>x.toFixed(2))+'  '+r.name+' ('+r.kind+', '+r.system+')');
 if(none.length)console.log('  not seen from outside at all: '+none.map(r=>r[1]).join(', '));
 await f.ev("for(const c of document.querySelectorAll('canvas'))c.style.filter='brightness(2.6)'");
 for(const r of bad.slice(0,+(process.env.MOST||8))){await one(r.i,r.side);await f.wait(.5);await f.shot('gap_'+r.name.replace(/\W+/g,'_'),r.name+' '+(100*share(r)).toFixed(0)+' %')}
 await f.ev("for(const c of document.querySelectorAll('canvas'))c.style.filter=''");await f.run('T.resetHurt();window.__cam=null');
};
