# Faces that look the wrong way, seen from far outside, from the seat, and with every plate torn off: blender -b fighter.blend -P backs.py -- [rays]
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import low
import bpy,random,math,numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from collections import Counter
N=int(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv and len(sys.argv)>sys.argv.index('--')+1 else 60000
def tree(skip):
 V=[];F=[];own=[];n=0
 for o in bpy.data.objects:
  if o.type!='MESH' or not o.get('kind') or skip(o):continue
  me=o.data;M=np.array(o.matrix_world);co=np.empty(len(me.vertices)*3);me.vertices.foreach_get('co',co);co=co.reshape(-1,3)@M[:3,:3].T+M[:3,3];V.append(co);F+=[tuple(i+n for i in p.vertices) for p in me.polygons];own+=[(o.name,me.materials[p.material_index].name,me.materials[p.material_index].get('class')) for p in me.polygons];n+=len(co)
 V=np.concatenate(V);return BVHTree.FromPolygons(V.tolist(),F),V,F,own
def see(T,s,d):
 "first face that is not glass, and whether it shows its back; d: the way one looks"
 A,V,F,own=T;h=A.ray_cast(s,d,60)
 while h[2] is not None and own[h[2]][2]==4:h=A.ray_cast(h[0]+d*1e-5,d,60)
 if h[2] is None:return None
 f=F[h[2]];n=np.cross(V[f[1]]-V[f[0]],V[f[2]]-V[f[0]]);return own[h[2]],float(np.dot(n,d))>0 and own[h[2]][2]!=23,h,d
def ball(i,n):z=1-2*(i+.5)/n;r=math.sqrt(1-z*z);a=i*2.39996;return Vector((r*math.cos(a),r*math.sin(a),z))
def say(what,L):
 n=sum(1 for x in L if x);b=[x for x in L if x and x[1]];c=Counter(x[0][:2] for x in b);print('%s: %d of %d rays meet a back, %.2f percent'%(what,len(b),n,100*len(b)/max(n,1)))
 for k,v in c.most_common(7):print('  %4d %s %s'%(v,k,[(tuple(round(x,2) for x in h[0]),'eye',tuple(round(-x,1) for x in d)) for o,_,h,d in b if o[:2]==k][:3]))
if __name__=='__main__':
 for what,skip in(('outside',lambda o:False),('outside, plates and cowls off',lambda o:o['kind'] in('plate','cowl'))):
  T=tree(skip);lo,hi=T[1].min(0),T[1].max(0);random.seed(2);R=float(np.linalg.norm(hi-lo))+1;L=[]
  for i in range(N):d=ball(i,N);L.append(see(T,Vector([random.uniform(l,h) for l,h in zip(lo,hi)])+d*R,-d))
  say(what,L)
 e=next(o for o in bpy.data.objects if o.type=='EMPTY' and o.name=='seat').matrix_world.translation;T=tree(lambda o:o.get('pilot'));say('from the seat',[see(T,e,ball(i,N//3)) for i in range(N//3)])
