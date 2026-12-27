// The model of the craft without a page: its file against what the page needs from it, and every kind of hinge on a small model
// made up here. node tools/test/node/craft.mjs [folder with fighter.pack and fighter.json]
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
import {model,now,point,pose,poseAt,read,toward,place,table} from '../../../src/craft/model.js';
import {mouths,shape} from '../../../src/craft/state.js';
import {workshop} from '../../../src/craft/unpack.js';
let bad=0;const ok=(name,yes,seen)=>{if(!yes)bad++;console.log((yes?'ok   ':'BAD  ')+name+(seen===undefined?'':'  '+seen))};
const near=(a,b,e=1e-5)=>a.every((x,i)=>Math.abs(x-b[i])<e),f=v=>v.map(x=>x.toFixed(3)).join(' '),D=Math.PI/180,sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const zero=()=>{now.v.fill(0);now.pitch=now.roll=now.lever=now.seat=0};

// ---- A model made up of one hinge of each kind ----
// Angles are those of the file: from Blender to the game the axes are mirrored, so export.py has turned their sign.
{
 const size=[.1,.1,.1],P=(name,kind,system,parent,joint,at,more={})=>({name,kind,system,parent,joint,at,size,out:[0,1,0],area:1,mass:1,hold:1,seat:at,...more});
 const from=[.5,.2,0],to=[2,.6,0],petal=k=>{const a=k*Math.PI/2,c=Math.cos(a),s=Math.sin(a);return P('petal '+k,'nozzle','engine3',0,4,[.2*c,.2*s,-4.2],{out:[c,s,0],hinge:[-s,c,0],seat:[.2*c,.2*s,-4]})};
 const J={version:3,pieces:[P('keel','keel','hull',-1,0,[0,0,0]),P('wing','vane','lift',0,1,[2,.5,0]),P('flap','flap','steer',1,2,[2,.5,-1]),P('fan','engine','engine3',0,3,[0,0,-3]),
   petal(0),petal(1),petal(2),petal(3),P('stick','cabin','cabin',0,5,[0,.3,1]),P('lever','cabin','cabin',0,6,[-.4,.3,1]),P('pilot','cabin','cabin',0,0,[0,.5,0],{pilot:1}),
   P('tube','pipe','steer',0,0,[.8,.3,0],{ram:[from,to]}),P('rod','pipe','steer',1,1,[1.7,.5,0],{ram:[from,to]})],
  joints:[{name:'wing',at:[.5,.5,0],axis:[0,0,1],parent:0,drive:{shut:-.4}},{name:'flap',at:[2,.5,-.9],axis:[1,0,0],parent:1,drive:{pitch:.3,roll:.2}},{name:'fan',at:[0,0,-3],axis:[0,0,2],parent:0,drive:{spin:-1}},
   {name:'petals',at:[0,0,-4],axis:[0,0,1],parent:0,drive:{gas:6*D,burn:-9*D}},{name:'stick',at:[0,.1,1],axis:[1,0,0],parent:0,drive:{stick:-14}},{name:'lever',at:[-.4,.1,1],axis:[1,0,0],parent:0,drive:{lever:38}}],
  sockets:{engine:[0,1,2,3].map(i=>({at:[i&1?1:-1,i<2?1:-1,-4],way:[0,0,-1],joint:i===3?1:0,piece:3,radius:.3})),seat:[{at:[0,.8,0],way:[0,0,1],joint:0,piece:0}],tip:[{at:[4,.5,0],way:[0,0,-1],joint:1,piece:1}],touch:[{at:[4,.5,0],joint:1,piece:1}]}};
 read(J);const col=n=>model.pieces.find(p=>p.name===n).col,turn=(v,a)=>[v[0]*Math.cos(a)-v[1]*Math.sin(a),v[0]*Math.sin(a)+v[1]*Math.cos(a),v[2]];
 zero();pose();ok('at rest every piece stands as in the file',model.pieces.every(p=>near(point(p.col,p.at),p.at)));
 for(const shut of [.3,1]){
  zero();now.v[0]=shut;pose();place();const a=-.4*shut,T=[.5+turn([1.5,.1,0],a)[0],.5+turn([1.5,.1,0],a)[1],0];
  ok('wing at '+shut+' turns about its hinge',near(point(1,to),T),f(point(1,to)));
  const A=point(col('tube'),from),B=point(col('rod'),to),t=point(col('tube'),to),r=point(col('rod'),from),d=sub(B,A),off=x=>{const v=sub(x,A),k=dot(v,d)/dot(d,d);return Math.hypot(...sub(v,d.map(y=>y*k)))};
  ok(' the tube of the ram stays on the hull, the rod on the wing',near(A,from)&&near(B,T));ok(' both point at each other',off(t)<1e-6&&off(r)<1e-6,off(t).toExponential(1));
  ok(' the flap goes along',near(point(col('flap'),[2,.5,-.9]),point(1,[2,.5,-.9])));ok(' so do mouth and touch',near(mouths.at[3],point(1,[1,-1,-4]))&&near(shape.touch[0],point(1,[4,.5,0])));
 }
 zero();now.v[1]=1;pose();ok('a control that the file gives .3 for turns by .3',Math.abs(Math.acos(toward(col('flap'),[0,0,-1])[2]*-1)-.3)<1e-6);
 for(const [k,name,way] of [[9,'full thrust closes the petals',-1],[13,'the burner opens them',1]]){zero();now.v[k]=1;pose();const s=model.pieces.filter(p=>p.hinge).map(p=>dot(sub(point(p.col,[p.out[0]*.2,p.out[1]*.2,-4.4]),[p.out[0]*.2,p.out[1]*.2,-4.4]),p.out)*way);ok(name+', all of them alike',s.every(x=>x>.02&&Math.abs(x-s[0])<1e-6),f(s))}
 zero();now.v[17]=1.2;pose();ok('the fan turns with its own shaft',near(toward(col('fan'),[1,0,0]),turn([1,0,0],-1.2)));now.v[17]=0;now.v[16]=1;pose();ok(' and not with that of another',near(toward(col('fan'),[1,0,0]),[1,0,0]));
 zero();now.pitch=1;pose();let s=sub(point(col('stick'),[0,.5,1]),[0,.5,1]);ok('nose up: the stick comes to the pilot',s[2]<-.05&&Math.abs(s[0])<1e-6,f(s));zero();now.roll=1;pose();s=sub(point(col('stick'),[0,.5,1]),[0,.5,1]);ok('to the right: it goes to the right',s[0]>.05&&Math.abs(s[2])<1e-6,f(s));
 zero();now.lever=1;pose();s=sub(point(col('lever'),[-.4,.5,1]),[-.4,.5,1]);ok('the lever goes forward with thrust',s[2]>.05,f(s));
 zero();const seen=()=>pose()[4*(256+col('pilot'))+3];ok('the pilot is there from outside',seen()===1);now.seat=1;ok(' and out of the picture from the seat',seen()===0&&model.pose[4*256+3]===1);zero();
 for(const [name,cut] of [['no four engines',j=>j.sockets.engine.pop()],['no seat',j=>delete j.sockets.seat],['hinges in a circle',j=>{j.joints[0].parent=2}]]){const j=structuredClone(J);cut(j);let said='';try{read(j)}catch(e){said=e.message}ok('says so when there are '+name,!!said,said)}
}

// ---- The model that flies ----
const from=process.argv[2]||path.join(path.dirname(fileURLToPath(import.meta.url)),'../../../assets/craft'),J=JSON.parse(fs.readFileSync(path.join(from,'fighter.json'))),pack=fs.readFileSync(path.join(from,'fighter.pack'));
zero();read(J);const n=J.pieces.length,E=J.sockets.engine;
ok('columns for all that moves',model.columns<=256,model.columns+' of 256');
ok('engines: upper left, upper right, lower left, lower right',E[0].at[0]<0&&E[1].at[0]>0&&E[2].at[0]<0&&E[3].at[0]>0&&Math.min(E[0].at[1],E[1].at[1])>Math.max(E[2].at[1],E[3].at[1]),E.map(e=>f(e.at)).join(' | '));
ok('each engine has its four pieces',E.every((e,i)=>[e.piece,e.ring].every(k=>k>=0&&J.pieces[k].system==='engine'+i)),E.map(e=>[e.piece,e.ring,e.lip].join()).join(' | '));
ok('one keel, and everything hangs on it',J.pieces.filter(p=>p.kind==='keel').length===1&&J.pieces.every((p,i)=>{let k=0;while(p.parent>=0&&k++<99)p=J.pieces[p.parent];return p.kind==='keel'}));
ok('places for the lamps, the skids, the hood and the touch',['beacon','headlight','lift','tip','hood','skid','touch','intake'].every(k=>J.sockets[k]?.length),['beacon','headlight','lift','tip','hood','skid','touch','intake','flood','thruster','hardpoint'].map(k=>k+' '+(J.sockets[k]?.length||0)).join(', '));
const made=await new Promise((yes,no)=>{const port={postMessage:m=>m.made?yes(m.made):no(Error(m.wrong))};workshop(port);port.onmessage({data:{pack:pack.buffer.slice(pack.byteOffset,pack.byteOffset+pack.length),J,cols:model.cols}})});
const S=made.parts,all=S.n.reduce((a,b)=>a+b,0),seen=[...S.q].reduce((a,q,k)=>a+(q<3?S.n[k]/3:0),0);
ok('no triangle is lost on the way',all+S.glass[1]===made.index.length&&made.index.length===3*made.triangles,made.triangles+' triangles, '+Math.round(seen)+' of them seen on the whole craft, '+made.n+' corners');
ok('every index points at a corner',made.index.every(i=>i<made.n));
ok('sections hold together',S.sect.every(s=>s.main>=0&&s.r>0&&s.r<9)&&S.sect.at(-1).to===S.q.length,S.sect.length+' sections, '+S.q.length+' runs');
ok('no piece is without a triangle',S.ball.every(b=>b[3]>0&&b[3]<9),n+' pieces');
ok('fire in all four engines',made.deep.every(x=>x>.2),f(made.deep)+' m in');
ok('at least the middle display is there',made.screens.some(Boolean),made.screens.map(s=>s?f(s.at):'none').join(' | '));
{const a=poseAt(0),b=poseAt(1),tip=J.sockets.tip.map(t=>[point(t.joint,t.at,a),point(t.joint,t.at,b)]),apart=k=>{const l=tip.filter(t=>t[0][0]<0).map(t=>t[k][1]);return Math.abs(l[0]-l[1])};ok('the wings fold: upper and lower tips come together',apart(1)<.6*apart(0),tip.map(([p,q])=>f(p)+' to '+f(q)).join(' | '))}
ok('it stands on its lowest place',shape.stand>.2&&shape.stand<4,shape.stand.toFixed(2)+' m, belly '+shape.belly.toFixed(2));
if(table().length!==2048)ok('the table of joints is 256 wide',false);
console.log(bad?bad+' bad':'all right');process.exit(bad?1:0);
