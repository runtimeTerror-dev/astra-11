# Puts the charts onto the two sheets. sh p.sh place.py [1=scale 2=scale] [tries=5]   or each by itself, side by side: only=1 to=uv/laid1.npz, only=2 to=uv/laid2.npz, then join
# Reads uv/geo.npz, uv/charts.npz (charts.py), uv/need.npz and uv/copies.npz (need.py). Writes uv/laid.npz: for each triangle its sheet, its chart there and its corners, 0 to 1, y up.
import low,sys,json,time,math,numpy as np
from flat import raster
SIDE=4096;GAP=8;CELL=2;PAINTED=('paint','paint dark','paint light','mark','edge')
def outline(z,s,r,mirror):
 "corners in points for a chart turned by r quarters"
 q=z*s
 if mirror:q=q*[-1,1]
 for _ in range(r):q=np.stack([-q[...,1],q[...,0]],-1)
 return q-q.reshape(-1,2).min(0)
def mask(q,gap=GAP):
 "cells within half a gap of the chart. The chart itself starts half a gap from the corner"
 h=gap/2;W,H=(np.ceil((q.reshape(-1,2).max(0)+gap)/CELL)*CELL).astype(int);m=np.zeros((H,W),bool)
 for _,x,y,_w in raster(q+h,W,H,grow=h-.25):m[y,x]=True
 return m.reshape(H//CELL,CELL,W//CELL,CELL).any((1,3))
def runs(m):
 "[(row, from, to)], far rows first, so that a place that is taken shows soon"
 p=np.zeros((m.shape[0],m.shape[1]+2),np.int8);p[:,1:-1]=m;d=np.diff(p,axis=1);a,x0=np.nonzero(d>0);b,x1=np.nonzero(d<0);R=list(zip(a.tolist(),x0.tolist(),x1.tolist()));n=len(R);o=sorted(range(n),key=lambda i:int(bin(i+n)[:2:-1].ljust(16,'0')[:16],2));return [R[i] for i in o]
class Sheet:
 def __init__(s):s.n=SIDE//CELL;s.o=np.zeros((s.n,s.n),np.uint8);s.C=np.zeros((s.n,s.n+1),np.int16)
 def find(s,m,R,start=0):
  "lowest place for a mask, then the one farthest left"
  h,w=m.shape;W=s.n-w+1;Y=s.n-h+1;y=start
  if W<1:return None
  while y<Y:
   B=min(96,Y-y);ok=np.ones((B,W),bool);k=0
   for r,a,b in R:
    q=s.C[y+r:y+r+B];np.logical_and(ok,q[:,b:b+W]==q[:,a:a+W],out=ok);k+=1
    if k&3==0 and not ok.any():break
   else:
    t=ok.any(1)
    if t.any():i=int(np.argmax(t));return int(np.argmax(ok[i])),y+i
   y+=B
  return None
 def put(s,m,x,y):
  h,w=m.shape;s.o[y:y+h,x:x+w]|=m;s.C[y:y+h,1:]=np.cumsum(s.o[y:y+h],1,dtype=np.int16)
def pack(items,Z,scale,say=True):
 "items: (chart, triangles, density, mirror, gap). Places [(x, y, quarters)] in points, or None when they do not all fit"
 t0=time.time();S=Sheet();P=[None]*len(items);M=[mask(outline(Z[t],d*scale,0,mi),gap) for c,t,d,mi,gap in items];area=sum(int(m.sum()) for m in M)*CELL**2/SIDE**2
 if area>.985:
  if say:print('  scale %.3f: they alone would take %.3f'%(scale,area),flush=True)
  return None,area
 o=sorted(range(len(items)),key=lambda i:-(max(M[i].shape)*.35+math.sqrt(M[i].size))) ;low_={}
 for k,i in enumerate(o):
  m=M[i];gap=items[i][4];full=m.mean()>.80;best=None
  for r in((0,1) if full or m.size<900 else (0,1,2,3)):
   q=np.rot90(m,-r) if r else m;key=(q.shape[0]//3,q.shape[1]//3) if q.size<4000 and full else None;st=low_.get(key,0) if key else 0;f=S.find(q,runs(q),st)
   if key:low_[key]=max(0,(f[1] if f else S.n)-2)
   if f is None:continue
   v=(f[1]+q.shape[0]*(1. if q.size>900 else .2))*S.n+f[0]
   if best is None or v<best[0]:best=(v,f,r,q)
  if best is None:
   if say:print('  scale %.3f: no room for one of %d x %d after %d of %d, filled %.3f, all would take %.3f, %.0f s'%(scale,m.shape[1]*CELL,m.shape[0]*CELL,k,len(o),S.o.mean(),area,time.time()-t0),flush=True)
   return None,area
  _,(x,y),r,q=best;S.put(q,x,y);P[i]=(x*CELL+gap/2,y*CELL+gap/2,r)
 if say:print('  scale %.3f: fits, filled %.3f, %.0f s'%(scale,S.o.mean(),time.time()-t0),flush=True)
 return P,area
if __name__=='__main__' and 'join' in sys.argv:
 a,b=(np.load('uv/laid%d.npz'%i) for i in(1,2));q=b['sheet']==2;uv,on,c=a['uv'].copy(),a['sheet'].copy(),a['chart'].copy();uv[q]=b['uv'][q];on[q]=2;c[q]=b['chart'][q]+c.max()+1;np.savez_compressed('uv/laid.npz',uv=uv,sheet=on,chart=c,scale=np.r_[a['scale'],b['scale']]);print('%d charts, scales'%(c.max()+1),a['scale'],b['scale'])
elif __name__=='__main__':
 kv=dict(x.split('=') for x in sys.argv[1:] if '=' in x);G=np.load('uv/geo.npz');I=json.loads(str(G['info']));O=I['objects'];C=np.load('uv/charts.npz');chart,Z,D=C['chart'],C['uv'].astype(float),C['charts'];Y=np.load('uv/copies.npz');like,turned=Y['like'],Y['turned'];dens=D[:,1]
 # like[i]: the object whose layout object i uses; sheet[c]: 1 or 2; each[c]: painted skin of the wings, so the copy on the other side gets a place of its own
 V,Fv,K=G['V'],G['F'],G['K'];P=V[Fv].astype(float);ar=np.linalg.norm(np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]),axis=1)/2;q=chart>=0;w=lambda x:np.bincount(chart[q],(ar*x)[q],len(D));s_=np.maximum(w(1.),1e-12);sheet=np.where(w(np.load('uv/need.npz')['sheet']==1)>.4*s_,1,2);each=(sheet==1)&(w(np.isin(K,[I['looks'].index(x) for x in PAINTED]))>.25*s_)
 order=np.argsort(chart,kind='stable');order=order[chart[order]>=0];st=np.searchsorted(chart[order],np.arange(len(D)+1));tri=[order[st[c]:st[c+1]] for c in range(len(D))];copies={}
 for i,m in enumerate(like):
  if m!=i:copies.setdefault(int(m),[]).append(i)
 F=len(chart);uv=np.zeros((F,3,2),np.float32);on=np.zeros(F,np.int8);cid=np.full(F,-1);n=0;rep=[];per=np.zeros(0)
 for s in([int(kv['only'])] if 'only' in kv else (1,2)):
  items=[]
  for c in range(len(D)):
   if sheet[c]!=s:continue
   items.append((c,tri[c],dens[c],0));ob=int(D[c][0])
   if each[c]:items+=[(c,tri[c],dens[c],i) for i in copies.get(ob,[])]
  px=sum(D[c][2]*d*d for c,_,d,_ in items);k=float(kv.get(str(s),0)) or math.sqrt(.66*SIDE*SIDE/px);lo,hi,got=None,None,None
  print('sheet %d: %d charts, %.1f square metres, %.1f million points at scale 1'%(s,len(items),sum(D[c][2] for c,*_ in items),px/1e6),flush=True)
  for _ in range(int(kv.get('tries',5))):
   p,area=pack([(c,t,d,bool(m),GAP if d>=150 else 5) for c,t,d,m in items],Z,k)
   if p:lo=k;got=(k,p)
   else:hi=k
   if hi and lo and hi/lo<1.012:break
   k=(lo+hi)/2 if lo and hi else k*(1.03 if lo else min(.97,math.sqrt(.93/area)))
  while not got:k*=.96;p,area=pack([(c,t,d,bool(m),GAP if d>=150 else 5) for c,t,d,m in items],Z,k);got=(k,p) if p else None
  k,p=got;cov=0.
  for (c,t,d,m),(x,y,r) in zip(items,p):
   q=(outline(Z[t],d*k,r,bool(m))+[x,y])/SIDE;ob=int(D[c][0]);a=O[ob]['f'][0];cov+=D[c][2]*(d*k)**2;e=t-a+O[m]['f'][0] if m else t
   if m and turned[m]:q=q[:,[0,2,1]]
   uv[e]=q;on[e]=s;cid[e]=n;n+=1
   if not m and not each[c]:
    for i in copies.get(ob,[]):e2=t-a+O[i]['f'][0];uv[e2]=q[:,[0,2,1]] if turned[i] else q;on[e2]=s;cid[e2]=n-1
  print('sheet %d: scale %.3f, %.3f of it are craft'%(s,k,cov/SIDE**2),flush=True);rep.append(k)
 np.savez_compressed(kv.get('to','uv/laid.npz'),uv=uv,sheet=on,chart=cid,scale=np.array(rep));print('%d charts placed'%n)
