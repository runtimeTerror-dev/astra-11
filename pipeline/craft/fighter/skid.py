# Air round the skids on their way, wings open and shut. sh b.sh skid.py [file.blend] [steps=21]
# The fork that carries a strut (10 cm round the hinge) and the ball in its seat (8 cm round the ankle) are left out: they touch on purpose.
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import model as M,bpy,numpy as np
from mathutils.bvhtree import BVHTree
a=M.arg;kv=M.kv;f=next((x for x in a if x.endswith('.blend')),M.BLEND);bpy.ops.wm.open_mainfile(filepath=f);N=int(kv.get('steps',21))
def raw(o):
 me=o.data;co=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',co);T=np.empty(len(me.polygons)*3,np.int32);me.polygons.foreach_get('vertices',T);return co.reshape(-1,3).astype(float),T.reshape(-1,3)
P=[o for o in bpy.data.objects if o.type=='MESH' and o.get('kind') and o['kind']!='glass'];R={o.name:raw(o) for o in P}
def world(L):
 V=[];F=[];W=[];n=0
 for o in L:
  co,T=R[o.name];m=np.array(o.matrix_world);V.append(co@m[:3,:3].T+m[:3,3]);F.append(T+n);W+=[o.name]*len(T);n+=len(co)
 return np.concatenate(V),np.concatenate(F),W
def points(V,F):q=V[F];return np.concatenate([V,q.mean(1),(q[:,0]+q[:,1])/2,(q[:,1]+q[:,2])/2,(q[:,2]+q[:,0])/2])
def near(A_,B_,skip,r,best):
 "least distance of points of A to faces of B, and the other way round"
 for X,Y in((A_,B_),(B_,A_)):
  Q=points(X[0],X[1]);lo,hi=Y[0].min(0)-.06,Y[0].max(0)+.06;Q=Q[((Q>lo)&(Q<hi)).all(1)];Q=Q[np.linalg.norm(Q-skip,axis=1)>r]
  if not len(Q):continue
  T=BVHTree.FromPolygons(Y[0].tolist(),Y[1].tolist())
  for q in Q:
   h=T.find_nearest(q.tolist(),.05)
   if h[0] is None or np.linalg.norm(np.array(h[0])-skip)<r:continue
   n=Y[2][h[2]] if Y is B_ else best['who'];d=h[3]
   if d<best['d'].get(n,(9,))[0]:best['d'][n]=(d,best['h'],tuple(round(float(t),3) for t in q))
for k in(0,1):
 for n in('nose','right main'):
  me=[o for o in P if o.name in(n+' skid leg',n+' skid foot')];j=bpy.data.objects['joint %s skid leg'%n];jf=bpy.data.objects['joint %s skid foot'%n];best=dict(d={},h=0,who='')
  M.pose(k,hover=0);bpy.context.view_layer.update();base=[o for o in P if 'skid' not in o.name];lo=np.array(j.matrix_world.translation)-1.3;hi=lo+2.6;keep=[]
  for o in base:
   v=world([o])[0]
   if (v.max(0)>lo).all() and (v.min(0)<hi).all():keep.append((o,world([o])))
  own={'d':{},'h':0,'who':'foot'}
  for i in range(N):
   h=i/(N-1);M.pose(k,hover=h);bpy.context.view_layer.update();S=world(me);piv=np.array(j.matrix_world.translation);bb=S[0].min(0)-.06,S[0].max(0)+.06;best['h']=h
   for o,W in keep:
    if (W[0].max(0)<bb[0]).any() or (W[0].min(0)>bb[1]).any():continue
    best['who']=o.name;near(S,W,piv,.10,best)
   a_,b_=[world([o]) for o in sorted(me,key=lambda o:o.name)];own['h']=h;own['who']=n+' skid leg';near(a_,b_,np.array(jf.matrix_world.translation),.08,own)
  V=world([o for o in me if 'foot' in o.name])[0];z=V[:,2];low=V[z<z.min()+.004]
  print('%s, wings %s: strut turns %.1f degrees, foot %.1f; stands at z %.4f, grips level within %.1f mm over %.2f m'%(n,('open','shut')[k],float(j['drive'].split(':')[1]),float(jf['drive'].split(':')[1]),z.min(),1000*(low[:,2].max()-low[:,2].min()),float(low[:,1].max()-low[:,1].min())))
  for w,(d,h,q) in sorted(best['d'].items(),key=lambda t:t[1][0])[:9]:print('   %5.1f mm at %.2f  %-34s %s'%(1000*d,h,w,q))
  for w,(d,h,q) in own['d'].items():print('   %5.1f mm at %.2f  strut to foot %s'%(1000*d,h,q))
