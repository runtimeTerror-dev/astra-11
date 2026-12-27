# How many points a metre each triangle is worth, from who sees it (see.py) and whether anybody ever can (own.py). sh p.sh need.py
# Writes uv/copies.npz (which piece shares the layout of which) and uv/need.npz (need: points a metre, 0 for what nobody ever sees and for copies; seen; sheet 1 or 2)
import low,numpy as np,json
from flat import topo
from scipy.sparse import coo_matrix
G=np.load('uv/geo.npz');I=json.loads(str(G['info']));V,F,K,L=G['V'],G['F'],G['K'],G['L'];O=I['objects'];looks=I['looks'];P=V[F].astype(float);X=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]);ar=np.linalg.norm(X,axis=1)/2;ny=X/np.maximum(2*ar,1e-12)[:,None]
free=np.load('uv/own.npz')['free']>0;S=np.load('uv/see.npz');E={k:S[k].astype(float) for k in S};B_=np.load('uv/ahead.npz');E.update({'eye':np.maximum(B_['ahead'],B_['seat']/5.).astype(float),'turn':B_['side'].astype(float)});m=len(F);EYE=np.array([0,2.40,.68])
like=np.arange(len(O));turned=np.zeros(len(O),bool);each=np.zeros(len(O),bool)
key={}
for i,o in enumerate(O):
 p=o['p']
 if p.get('fine'):continue
 a,b=o['f'];s=p.get('system') or O[[x['name'] for x in O].index(p['of'])]['p'].get('system');o['s']=s;l=L[F[a:b]];eng=str(s).startswith('engine');q=l if eng else l*[-1,1,1] if o['name'].startswith('left') else l
 key.setdefault((eng,b-a,tuple(np.round(np.sort(l.reshape(-1,3)[:,1])[::max(1,3*(b-a)//5)],3))),[]).append((i,q))
for k,g in key.items():
 done=[]
 for i,q in sorted(g,key=lambda x:(O[x[0]]['s']!='engine0',O[x[0]]['name'])):
  n=O[i]['name']
  for j,r in done:
   if not k[0] and not(n.startswith('right') and O[j]['name'].startswith('left')):continue
   if np.abs(q-r).max()<1e-4:like[i]=j;turned[i]=False;break
   if np.abs(q[:,[0,2,1]]-r).max()<1e-4:like[i]=j;turned[i]=True;break
  else:done.append((i,q))
c=[(O[i]['name'],O[j]['name']) for i,j in enumerate(like) if i!=j];print(len(c),'pieces share a layout, turned',int(turned.sum()),c[:3],c[-3:]);bad=[o['name'] for i,o in enumerate(O) if str(o.get('s')) in('engine1','engine2','engine3') and like[i]==i];print('engine pieces without a master:',bad[:5],len(bad));w=[o['name'] for i,o in enumerate(O) if o.get('s') in('steer','lift','cool') and o['name'].startswith('right') and like[i]==i];print('right wing pieces on their own:',len(w),w[:8])
# what copies see counts for the master
for i,j in enumerate(like):
 if i!=j:
  a,b=O[i]['f'];c,d=O[j]['f']
  for k in E:E[k][c:d]=np.maximum(E[k][c:d],E[k][a:b]) if O[i]['s'].startswith('engine') else (E[k][c:d]+E[k][a:b])/2
need=np.zeros(m);seen=np.zeros(m,bool);sheet=np.zeros(m,np.int8);g=lambda x:np.clip(.24+.76*np.sqrt(np.maximum(x,0)),.24,1.);tot=np.zeros((3,4))
for i,o in enumerate(O):
 p=o['p']
 if p.get('fine') or like[i]!=i:continue
 a,b=o['f'];s=str(o['s']);T,op,fold,N,A,_=topo(P[a:b]);h=np.nonzero(op>np.arange(3*(b-a)))[0];q=h[fold[h]<24];x,y=q//3,op[q]//3;n=b-a;M=coo_matrix((np.r_[A[y],A[x],A],(np.r_[x,y,np.arange(n)],np.r_[y,x,np.arange(n)])),(n,n)).tocsr();W=np.asarray(M.sum(1)).ravel();e={}
 for k in E:
  v=E[k][a:b]/np.maximum(A,1e-9);raw=v
  for _ in range(4):v=M@v/W
  e[k]=np.maximum(v,raw) if k in('eye','turn') else v
 vis=sum(e[k] for k in S);c=e['chase'];eng=s.startswith('engine');dist=np.linalg.norm(P[a:b].mean(1)-EYE,axis=1);cab=np.array([I['mats'][looks[k]]['cls'] in(10,11) for k in K[a:b]])
 if eng:d=np.max([590*g(c/9e4),420*g(e['high']/2.2e5),370*g(e['level']/2.2e5),310*g(e['low']/2.2e5)],0)
 else:d=np.max([470*g(c/9e4),380*g(e['high']/2.2e5),300*g(e['level']/2.2e5),210*g(e['low']/2.2e5)],0)*(.7 if p.get('kind') in('frame','keel') and s!='canopy' else 1.)
 tub=o['name'] in('cabin tub','pilot seat','cabin frame');near=np.clip(1062/np.maximum(dist,.3)*(.36 if tub else .62),180,560 if tub else 1250)*g(e['seat']/3e5)
 if s=='canopy' or cab.any():d=np.where(cab,np.maximum(np.minimum(d,360),near),np.maximum(d,np.where(e['seat']>2e3,np.minimum(near,700),0)))
 # straight ahead from the seat nearly point for point, where one has to turn the head half of it
 one=1062/np.maximum(dist,.3);f=lambda x,k:np.where(x>.004*one**2,k*one*np.clip((x/one**2)**.25,.45,1.),0);d=np.maximum(d,np.minimum(np.maximum(f(e['eye'],.75 if tub else 1.),f(e['turn'],.42)),1600))
 sees=vis>1.5e3;d=np.where(sees,d,100.);d=np.where(vis<8e3,np.minimum(d,130),d);ok=(free[a:b]|(vis>0))&np.array([I['mats'][looks[k]]['sheet']>0 for k in K[a:b]]);need[a:b]=np.where(ok,d,0);seen[a:b]=sees&ok
 # the hull's sheet: skin that is seen from outside. Everything of the engines, the cabin and the inside lies on the other
 sheet[a:b]=np.where(sees&(vis>8e3)&~cab&(not eng)&((c+e['high']+e['level']+e['low'])>8e3),1,2);each[i]=True
G_=lambda q:(ar[q].sum(),(ar[q]*need[q]**2).sum()/1e6)
S_=np.empty(m,object)
for o in O:a,b=o['f'];S_[a:b]=o.get('s','fine')
wing=np.array([False]*m)
for i,j in enumerate(like):
 if i!=j and not O[i]['s'].startswith('engine'):a,b=O[j]['f'];wing[a:b]=True
for s in(1,2):
 for t in sorted(set(S_)):
  q=(sheet==s)&(S_==t)&(need>0)
  if q.any():u,v=G_(q);w=G_(q&wing);print('sheet %d %-8s %7.1f m2 %6.2f million points, mean %4.0f a metre%s'%(s,t,u,v,(v*1e6/u)**.5,', twice for left and right: %.2f'%w[1] if s==1 and w[1]>0 else ''))
np.savez_compressed('uv/copies.npz',like=like,turned=turned);np.savez_compressed('uv/need.npz',need=need.astype(np.float32),seen=seen,sheet=sheet)
