# Which triangles can ever be seen, with their piece alone in the air: sh b.sh own.py. Writes uv/own.npz (numbering of dump.py). What stays 0 is buried in its own piece and needs no picture
import sys,json,time,math,numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import os
SP=os.path.dirname(os.path.abspath(__file__)).replace('\\','/')+'/';Z=np.load(SP+'uv/geo.npz');I=json.loads(str(Z['info']));V,F=Z['V'].astype(float),Z['F'];t0=time.time()
P=V[F];X=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]);N=X/np.maximum(np.linalg.norm(X,axis=1),1e-12)[:,None];out=np.zeros(len(F),np.uint8);W=np.array([(1/3,1/3,1/3),(.8,.1,.1),(.1,.8,.1),(.1,.1,.8)])
k=64;i=np.arange(k)+.5;z=1-2*i/k;f=i*2.39996323;r=np.sqrt(1-z*z);B=np.stack([r*np.cos(f),r*np.sin(f),z],1)
for o in I['objects']:
 p=o['p'];a,b=o['f']
 if p.get('fine') or p.get('system') in('engine1','engine2','engine3'):continue
 q=P[a:b];n=N[a:b];tree=BVHTree.FromPolygons([tuple(x) for x in q.reshape(-1,3)],[(3*i,3*i+1,3*i+2) for i in range(b-a)]);C=n@B.T;order=np.argsort(-C,1);cast=tree.ray_cast
 for i in range(b-a):
  hit=0
  for w in W:
   s=Vector(w@q[i]+n[i]*2e-4)
   for j in order[i]:
    if C[i,j]<.06:break
    if cast(s,Vector(B[j]))[0] is None:hit=1;break
   if hit:break
  out[a+i]=hit
np.savez_compressed(SP+'uv/own.npz',free=out);print('%.0f s'%(time.time()-t0),'free',int(out.sum()))
