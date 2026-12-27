# Air round what moves by itself: flaps, petals, fans, stick, throttle. sh b.sh moves.py [file.blend]. Right side; what has the same drive turns together.
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import model as M,bpy,math,numpy as np
from mathutils import Matrix,Vector
from mathutils.bvhtree import BVHTree
f=next((x for x in M.arg if x.endswith('.blend')),M.BLEND);bpy.ops.wm.open_mainfile(filepath=f);bpy.context.view_layer.update()
P=[o for o in bpy.data.objects if o.type=='MESH' and o.get('kind') and o['kind']!='glass']
def W(o,m=None):
 me=o.data;m=np.array(o.matrix_world if m is None else m);V=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',V);V=V.reshape(-1,3).astype(float)@m[:3,:3].T+m[:3,3];F=np.empty(len(me.loops),np.int32);me.loops.foreach_get('vertex_index',F);F=F.reshape(-1,3);k=np.empty(len(me.polygons),np.int32);me.polygons.foreach_get('material_index',k);return V,F,[me.materials[i].name for i in k]
def tree(S):return BVHTree.FromPolygons(S[0].tolist(),S[1].tolist())
def cross(A_,B_):
 "crossed faces, the materials of the pair whose smaller face is smallest, and where that lies"
 h=tree(A_).overlap(tree(B_))
 if not h:return None
 size=lambda S,i:np.ptp(S[0][S[1][i]],0).max();i,j=min(h,key=lambda x:min(size(A_,x[0]),size(B_,x[1])));S,k=(A_,i) if size(A_,i)<size(B_,j) else (B_,j);return len(h),A_[2][i],B_[2][j],S[0][S[1][k]].mean(0).round(3).tolist()
def air(A_,B_):
 "least way from the corners and middles of one to the other, both ways, mm"
 out=(9e3,'','',[0,0,0])
 for a,b,sw in((A_,B_,0),(B_,A_,1)):
  t=tree(b);lo,hi=b[0].min(0)-.06,b[0].max(0)+.06;C=np.concatenate([a[0],a[0][a[1]].mean(1)]);own=np.concatenate([np.zeros(len(a[0]),int),np.arange(len(a[1]))]);first=np.zeros(len(a[0]),int);first[a[1].ravel()]=np.repeat(np.arange(len(a[1])),3);own[:len(first)]=first
  for i in np.nonzero(((C>lo)&(C<hi)).all(1))[0]:
   q=t.find_nearest(Vector(C[i]),.06)
   if q[0] is not None and q[3]*1e3<out[0]:m=(a[2][own[i]],b[2][q[2]]);out=(q[3]*1e3,m[sw],m[1-sw],C[i].round(2).tolist())
 return out
for w in('upper','lower'):
 F={n:[o for o in P if o.get('joint')=='right %s %s flap'%(w,n)][0] for n in('inner','outer')};J={n:bpy.data.objects['joint right %s %s flap'%(w,n)] for n in F};D={n:{k:float(v) for k,v in(x.split(':') for x in J[n]['drive'].split())} for n in F}
 assert D['inner']==D['outer'],'the two flaps do not turn alike';d=D['inner'];lim=sum(abs(v) for v in d.values());fly=abs(d['pitch'])+abs(d['roll']);rest=[(o.name[12:],W(o)) for o in P if o not in F.values() and o.name.startswith('right '+w)]
 print('right %s wing: %s; in flight up to %.0f degrees, with hover %.0f'%(w,J['inner']['drive'],fly,lim))
 for a in(0,-fly/2,fly/2,-fly,fly,-lim,lim):
  S={}
  for n in F:c=Matrix.Translation(J[n].matrix_world.translation);S[n]=W(F[n],c@Matrix.Rotation(math.radians(a),4,Vector(J[n]['along']))@c.inverted()@F[n].matrix_world)
  R=[]
  for x,y,B_ in[(n+' flap',k,b) for n in F for k,b in rest]+[('inner flap','outer flap',S['outer'])]:
   A_=S[x[:5]];h=cross(A_,B_)
   if h:R.append((0.,'%s/%s crosses %s/%s, %d faces at %s'%(x,h[1],y,h[2],h[0],h[3])));continue
   q=air(A_,B_)
   if q[0]<60:R.append((q[0],'%.1f mm %s/%s to %s/%s at %s'%(q[0],x,q[1],y,q[2],q[3])))
  R.sort();print('  %5.0f  '%a+' | '.join(r[1] for r in R[:3]))

def turned(o,at,ax,a):c=Matrix.Translation(Vector(at));return c@Matrix.Rotation(math.radians(a),4,Vector(ax))@c.inverted()@o.matrix_world
def drive(j):return {k:float(v) for k,v in(x.split(':') for x in bpy.data.objects['joint '+j]['drive'].split())}
def show(a,R):
 R.sort();print('  %5.0f  '%a+(' | '.join(r[1] for r in R[:3]) or 'nothing nearer than 60 mm'))
def look(R,x,A_,y,B_):
 h=cross(A_,B_)
 if h:R.append((0.,'%s/%s crosses %s/%s, %d faces at %s'%(x,h[1],y,h[2],h[0],h[3])));return
 q=air(A_,B_)
 if q[0]<60:R.append((q[0],'%.1f mm %s/%s to %s/%s at %s'%(q[0],x,q[1],y,q[2],q[3])))
for w in('upper','lower'):
 L=sorted((o for o in P if o.name.startswith('right %s petal '%w)),key=lambda o:int(o.name.split()[-1]));d=drive('right %s petals'%w);print('right %s petals, each on its own hinge: %s'%(w,d));rest=[(o.name[12:],W(o)) for o in P if o.name.startswith('right '+w) and o not in L]
 for a in(0,d['gas']/2,d['gas'],d['burn']/2,d['burn'],d['gas']+d['burn']):
  S=[]
  for o in L[:3]:
   ax=Vector(o['hinge']);out=Vector(o['out']);sg=1 if ax.cross(Vector((0,-1,0))).dot(out)>0 else -1;S.append(W(o,turned(o,o['seat'],ax,a*sg)))
  R=[];look(R,'petal 1',S[0],'petal 2',S[1]);look(R,'petal 2',S[1],'petal 3',S[2])
  for k,b in rest:look(R,'petal 2',S[1],k,b)
  show(a,R)
 o=[x for x in P if x.get('joint')=='right %s fan'%w];j=bpy.data.objects['joint right %s fan'%w];print('right %s fan'%w,[x.name for x in o]);rest=[(k.name[12:],W(k)) for k in P if k.name.startswith('right '+w) and k not in o]
 for a in(0,7,14,21,28):
  R=[]
  for x in o:
   s=W(x,turned(x,j.matrix_world.translation,j['along'],a))
   for k,b in rest:look(R,x.name[12:],s,k,b)
  show(a,R)
for n in('stick','lever'):
 j=bpy.data.objects['joint '+n];o=[x for x in P if x.get('joint')==n];d=drive(n)[n];lo,hi=np.array(j.matrix_world.translation)-.8,np.array(j.matrix_world.translation)+.8;rest=[]
 for k in P:
  if k in o:continue
  b=W(k)
  if ((b[0].max(0)>lo)&(b[0].min(0)<hi)).all():rest.append((k.name,b))
 print(n,d,[x.name for x in o])
 for a in((-d,-d/2,0,d/2,d) if n=='stick' else (0,d/3,d*2/3,d)):
  R=[]
  for x in o:
   s=W(x,turned(x,j.matrix_world.translation,j['along'],a))
   for k,b in rest:look(R,x.name,s,k,b)
  show(a,R)

# With the wings on their way: flaps against the other wing of the pair, its engine and the hull. 0 open, 1 shut
def swing(w,k):j=bpy.data.objects['joint right %s wing'%w];c=Matrix.Translation(j.matrix_world.translation);return c@Matrix.Rotation(math.radians(drive('right %s wing'%w)['wings']*k),4,Vector(j['along']))@c.inverted()
hull=[(o.name,W(o)) for o in P if not o.name.startswith(('right upper','right lower','left upper','left lower')) and max(v[0] for v in o.bound_box)>-.1]
for w,z in(('upper','lower'),('lower','upper')):
 F=[(n,[o for o in P if o.get('joint')=='right %s %s flap'%(w,n)][0],bpy.data.objects['joint right %s %s flap'%(w,n)]) for n in('inner','outer')];d=drive('right %s inner flap'%w);lim=sum(abs(v) for v in d.values());fly=abs(d['pitch'])+abs(d['roll']);other=[o for o in P if o.name.startswith('right '+z)]
 print('right %s flaps against the other wing and the hull'%w)
 for k in(1.,.75,.5,.25,0.):
  q,u=swing(w,k),swing(z,k);B_=[(o.name[6:],W(o,u@o.matrix_world)) for o in other]+hull;line=[]
  for a in(-lim,-fly,-20,-14,-8,0,8,14,20,fly,lim):
   best=(9e3,'')
   for n,o,j in F:
    A_=W(o,q@turned(o,j.matrix_world.translation,j['along'],a))
    for x,b in B_:
     if (b[0].min(0)>A_[0].max(0)+.06).any() or (b[0].max(0)<A_[0].min(0)-.06).any():continue
     h=cross(A_,b);r=(0.,'%s hits %s'%(n,x)) if h else air(A_,b);r=(r[0],r[1] if h else '%s near %s'%(n,x));best=min(best,r)
   line.append('%.0f: %s'%(a,'free' if best[0]>60 else '%.0f mm %s'%best if best[0] else best[1]))
  print('  %.2f  '%k+' | '.join(line))
