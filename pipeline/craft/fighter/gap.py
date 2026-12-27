# Air between what moves and what stands, from open to shut. sh b.sh gap.py [file.blend] [steps=21]
# Both ways: every corner, side middle and face middle of one against the faces of the other. Hinge barrels, pins and ram ends (touch=1) are left out.
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import model as M,bpy,numpy as np
from mathutils.bvhtree import BVHTree
a=M.arg;kv=M.kv;f=next((x for x in a if x.endswith('.blend')),M.BLEND);bpy.ops.wm.open_mainfile(filepath=f);N=int(kv.get('steps',21))
def raw(o):
 me=o.data;co=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',co);T=np.empty(len(me.polygons)*3,np.int32);me.polygons.foreach_get('vertices',T);return co.reshape(-1,3).astype(float),T.reshape(-1,3)
G={}
for o in bpy.data.objects:
 if o.type!='MESH' or not o.get('kind') or (o.get('touch') and 'ram' not in o.name.split()) or o['kind']=='glass':continue
 s=o.get('system','');n=o.name;j=o.get('joint','')
 if 'left ' in n and ('wing' in n or 'left upper' in n or 'left lower' in n):continue          # the other side is the same
 g='upper ram' if 'ram' in n and 'right upper' in n else 'lower ram' if 'ram' in n and 'right lower' in n else ('upper engine' if s=='engine1' else 'upper wing') if n.startswith('right upper') else ('lower engine' if s=='engine3' else 'lower wing') if n.startswith('right lower') else 'skids' if 'skid' in n else 'hull'
 G.setdefault(g,[]).append((o,*raw(o)))
print({k:len(v) for k,v in G.items()})
def world(g):
 V=[];F=[];W=[];n=0
 for o,co,T in G[g]:
  m=np.array(o.matrix_world);V.append(co@m[:3,:3].T+m[:3,3]);F.append(T+n);W+=[o.name]*len(T);n+=len(co)
 V=np.concatenate(V);F=np.concatenate(F);return V,F,W
def points(V,F):q=V[F];return np.concatenate([V,q.mean(1),(q[:,0]+q[:,1])/2,(q[:,1]+q[:,2])/2,(q[:,2]+q[:,0])/2])
PAIRS=[('upper engine','lower engine'),('upper wing','lower engine'),('upper engine','lower wing'),('upper wing','lower wing'),('upper engine','hull'),('lower engine','hull'),('upper wing','hull'),('lower wing','hull'),('upper ram','lower wing'),('upper ram','lower engine'),('lower ram','upper wing'),('lower ram','upper engine'),('upper ram','lower ram'),('upper ram','hull'),('lower ram','hull')]
least={p:(9,0,'','') for p in PAIRS};rows=[]
for i in range(N):
 k=i/(N-1);M.pose(k);bpy.context.view_layer.update();D={g:world(g) for g in G};B={g:BVHTree.FromPolygons(D[g][0].tolist(),D[g][1].tolist()) for g in D};P={g:points(D[g][0],D[g][1]) for g in D};row=[]
 for a_,b_ in PAIRS:
  best=(9,'','')
  for x,y in((a_,b_),(b_,a_)):
   lo,hi=D[y][0].min(0)-.35,D[y][0].max(0)+.35;Q=P[x];w=((Q>lo)&(Q<hi)).all(1);Q=Q[w]
   if len(Q)>30000:Q=Q[np.random.RandomState(i).permutation(len(Q))[:30000]]
   for q in Q:
    h=B[y].find_nearest(q.tolist(),best[0])
    if h[0] is not None and h[3]<best[0]:best=(h[3],D[y][2][h[2]],tuple(round(float(t),2) for t in h[0]))
  row.append(best[0])
  if best[0]<least[(a_,b_)][0]:least[(a_,b_)]=(best[0],k,best[1],best[2])
 rows.append(row)
print('air in mm, open (0) to shut (1), %d steps'%N)
for j,p in enumerate(PAIRS):print('%-28s least %5.0f at %.2f  %-34s %s   open %.0f shut %.0f'%(' - '.join(p),1000*least[p][0],least[p][1],least[p][2],least[p][3],1000*rows[0][j],1000*rows[-1][j]))
