# Every triangle whose back somebody outside can see while the craft is whole, wings open or shut: b.sh allbacks.py [rays]. The page does not draw backs, so each would be a small hole.
# Writes uv/backs.json: piece, numbers of its triangles. lay.py gives those a second face that looks the other way
import sys,json,time,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import low
import bpy,random,math,numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import model
a=sys.argv[sys.argv.index('--')+1:];N=int(a[0]) if a else 1000000;t0=time.time();bpy.ops.wm.open_mainfile(filepath=model.BLEND);B={}
def ball(i,n):z=1-2*(i+.5)/n;r=math.sqrt(1-z*z);g=i*2.39996;return r*math.cos(g),r*math.sin(g),z
for shut,n in((0,N),(1,N//3)):
 model.pose(shut);bpy.context.view_layer.update();V=[];F=[];own=[];k=0
 for o in bpy.data.objects:
  if o.type!='MESH' or not o.get('kind'):continue
  me=o.data;M=np.array(o.matrix_world);co=np.empty(len(me.vertices)*3);me.vertices.foreach_get('co',co);V.append(co.reshape(-1,3)@M[:3,:3].T+M[:3,3]);f=np.empty(3*len(me.polygons),np.int32);me.loops.foreach_get('vertex_index',f);F.append(f.reshape(-1,3)+k);k+=len(me.vertices);cls=[m.get('class') for m in me.materials];own+=[(o.name,p.index,cls[p.material_index]) for p in me.polygons]
 V=np.concatenate(V);F=np.concatenate(F);T=BVHTree.FromPolygons(V.tolist(),F.tolist());nor=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]);lo,hi=V.min(0),V.max(0);R=float(np.linalg.norm(hi-lo))+1;rng=np.random.RandomState(5);at=rng.uniform(lo,hi,(n,3));hit=bad=0;nt=nor.tolist()
 for i in range(n):
  x,y,z=ball(i,n);p=at[i];d=Vector((-x,-y,-z));h=T.ray_cast(Vector((p[0]+x*R,p[1]+y*R,p[2]+z*R)),d,60)
  while h[2] is not None and own[h[2]][2]==4:h=T.ray_cast(h[0]+d*1e-5,d,60)
  if h[2] is None:continue
  hit+=1;q=nt[h[2]]
  if q[0]*d[0]+q[1]*d[1]+q[2]*d[2]>0 and own[h[2]][2]!=23:bad+=1;B.setdefault(own[h[2]][0],{}).setdefault(own[h[2]][1],0);B[own[h[2]][0]][own[h[2]][1]]+=1
 print('wings %s: %d of %d rays meet a back, %.0f s'%('shut' if shut else 'open',bad,hit,time.time()-t0),flush=True)
json.dump({k:sorted(v) for k,v in B.items()},open(model.HERE+'uv/backs.json','w'));print(sum(len(v) for v in B.values()),'triangles on',len(B),'pieces, most often:',sorted(((sum(v.values()),k,len(v)) for k,v in B.items()),reverse=True)[:12])
