# What one sees from the seat: level, 74 degrees high, 16:10, a grid of rays. sh b.sh seat.py [file.blend] [tilt degrees up]
import sys,math,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import model as M,bpy,numpy as np
from collections import Counter
from mathutils import Vector
from mathutils.bvhtree import BVHTree
a=M.arg;f=next((x for x in a if x.endswith('.blend')),M.BLEND);tilt=next((float(x) for x in a if x.lstrip('-').replace('.','',1).isdigit()),0.);bpy.ops.wm.open_mainfile(filepath=f)
def tree(pick):
 V=[];F=[];own=[];n=0
 for o in bpy.data.objects:
  if o.type!='MESH' or not o.get('kind') or o.get('pilot') or not pick(o):continue
  m=np.array(o.matrix_world);co=np.array([v.co[:] for v in o.data.vertices])@m[:3,:3].T+m[:3,3];V.append(co);F+=[tuple(i+n for i in p.vertices) for p in o.data.polygons];own+=[(o.name,o.data.materials[p.material_index].name) for p in o.data.polygons];n+=len(co)
 return BVHTree.FromPolygons(np.concatenate(V).tolist(),F),own
G,go=tree(lambda o:o['kind']=='glass');S,so=tree(lambda o:o['kind']!='glass');E=next(o for o in bpy.data.objects if o.get('type')=='seat').matrix_world.translation;W,H=480,300;h=math.tan(37*M.rad);t=tilt*M.rad
IN={'canopy frame':'canopy frame','instrument panel':'panel and hood','cabin tub':'tub and consoles','stick':'tub and consoles','lever':'tub and consoles','pilot seat':'seat','cabin frame':'frame of the hull'}
def part(j0,j1):
 c=Counter();ex={}
 for j in range(j0,j1):
  for i in range(W):
   d=Vector(((2*(i+.5)/W-1)*h*1.6,1,(1-2*(j+.5)/H)*h)).normalized();d=Vector((d.x,d.y*math.cos(t)-d.z*math.sin(t),d.y*math.sin(t)+d.z*math.cos(t)));s=S.ray_cast(E,d,60);g=G.ray_cast(E,d,60)
   if s[0] is not None and (g[0] is None or s[3]<g[3]):k=IN.get(so[s[2]][0],so[s[2]][0])
   elif g[0] is None:k='open, no pane'
   elif s[0] is not None:k='glass, own craft behind it'
   else:k='glass, sky and land'
   c[k]+=1;ex.setdefault(k,(i,j))
 n=sum(c.values());return {k:round(100*v/n,1) for k,v in c.most_common()}
u=part(0,H*2//3);l=part(H*2//3,H);print('upper two thirds, percent',u);print('   glass in all %.1f'%sum(v for k,v in u.items() if k.startswith('glass')));print('lower third, percent',l)
near=min((S.find_nearest(E)[3],));print('nearest thing to the eye %.3f m'%near)
for nm,c0,c1 in(('middle',.45,.55),):
 r=[]
 for j in range(H):
  d=Vector((0,1,(1-2*(j+.5)/H)*h)).normalized();s=S.ray_cast(E,d,60);g=G.ray_cast(E,d,60);r.append(IN.get(so[s[2]][0],so[s[2]][0]) if s[0] is not None and (g[0] is None or s[3]<g[3]) else 'glass'+(' / '+so[s[2]][0] if s[0] is not None else ''))
 o=[];p0=0
 for j in range(1,H+1):
  if j==H or r[j]!=r[p0]:o.append('%.3f-%.3f %s'%(p0/H,j/H,r[p0]));p0=j
 print('middle column from the top:',' | '.join(o))
