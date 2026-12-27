# From solids to pieces. A Piece collects solids with a look each. forge() bevels and joins them, place() puts copies into the scene.
from solid import *
import solid
from looks import dice
import os
HERE=os.path.dirname(os.path.abspath(__file__)).replace('\\','/')+'/'

# ---- surfaces of the craft
class Loft:
 """Skin over sections of 3d points. rows: (v,[(x,y,z),...]). u counts the corners, flat between them, smooth along v; d lifts off along the normals.
 closed: the section is a loop. Otherwise a negative u is the mirrored left side."""
 flat=False;breaks=True
 def __init__(s,rows,closed=False,sign=1,smooth=True):
  rows=sorted(rows,key=lambda r:r[0]);s.y=np.array([r[0] for r in rows],float);s.P=np.array([r[1] for r in rows],float);s.k=s.P.shape[1];s.closed=closed;s.sign=sign;s.lo,s.hi=s.y[0],s.y[-1]
  s.M=pchip(s.y,s.P) if smooth and len(rows)>2 else None
 def sec(s,v):
  v=np.asarray(v,float);i=np.clip(np.searchsorted(s.y,v,side='right')-1,0,len(s.y)-2);h=s.y[i+1]-s.y[i];t=((v-s.y[i])/h)[...,None,None];h=h[...,None,None]
  if s.M is None:return s.P[i]*(1-t)+s.P[i+1]*t
  o=t;t=np.clip(t,0,1);p=(2*t**3-3*t**2+1)*s.P[i]+(t**3-2*t**2+t)*h*s.M[i]+(-2*t**3+3*t**2)*s.P[i+1]+(t**3-t**2)*h*s.M[i+1]
  return p+np.where(o<0,o*h*s.M[i],np.where(o>1,(o-1)*h*s.M[i+1],0))
 def corners(s,v,d):
  P=s.sec(v)
  if np.isscalar(d) and d==0:return P
  D=(s.sec(np.asarray(v,float)+.004)-s.sec(np.asarray(v,float)-.004))/.008;Q=np.concatenate([P,P[...,:1,:]],-2) if s.closed else P;W=np.concatenate([D,D[...,:1,:]],-2) if s.closed else D
  E=np.diff(Q,axis=-2);T=(W[...,1:,:]+W[...,:-1,:])/2;N=np.cross(E,T);L=np.linalg.norm(N,axis=-1,keepdims=True);N=s.sign*N/np.maximum(L,1e-9)
  # a side without width takes the normal of its neighbour
  bad=(np.linalg.norm(E,axis=-1,keepdims=True)<1e-5);N=np.where(bad,np.roll(N,1,-2),N)
  if s.closed:Na=np.roll(N,1,-2);Nb=N
  else:Na=np.concatenate([N[...,:1,:],N],-2);Nb=np.concatenate([N,N[...,-1:,:]],-2)
  k=1/np.maximum(.35,1+(Na*Nb).sum(-1,keepdims=True));d=np.asarray(d,float);d=d if d.ndim==0 else d.reshape(d.shape+(1,)*(P.ndim-d.ndim));return P+d*(Na+Nb)*k
 def __call__(s,u,v,d=0.):
  u=np.asarray(u,float);v=np.asarray(v,float);u,v=np.broadcast_arrays(u,v);C=s.corners(v,d)
  if s.closed:t=np.mod(u,s.k);sg=1.;C=np.concatenate([C,C[...,:1,:]],-2);n=s.k
  else:sg=np.where(u<0,-1.,1.);t=np.abs(u);n=s.k-1
  i=np.clip(np.floor(t+1e-9).astype(int),0,n-1);f=(t-i)[...,None];a=np.take_along_axis(C,i[...,None,None],-2)[...,0,:];b=np.take_along_axis(C,(i+1)[...,None,None],-2)[...,0,:];q=a*(1-f)+b*f
  if not s.closed:q=q*np.stack([sg,np.ones_like(t),np.ones_like(t)],-1)
  return q
def hull_rows(D):return [(y,[(x,y,z) for x,z in P]) for y,P in D.items()]
def width(S,k,v):
 "how wide side k is at v"
 a=S(np.array([k+1e-6]),np.array([v]))[0];b=S(np.array([k+1-1e-6]),np.array([v]))[0];return float(np.linalg.norm(a-b))
def at(S,k,m,v):
 "u at m metres from corner k, negative m: back from corner k+1. Negative k: the left side, same metres"
 if k<0:return -at(S,-k-1,m,v)
 w=width(S,k,v);return k+(m/w if m>=0 else 1+m/w)
def metric(S,u,v,e=.02):
 "metres per unit of u and of v at a point"
 u0=u-e if (abs(u)%1)>.5 else u+e;p,q,r=S(np.array([u,u0,u]),np.array([v,v,v+e]));return max(1e-6,float(np.linalg.norm(q-p))/e),max(1e-6,float(np.linalg.norm(r-p))/e)
def shy(S,P,g):
 "polygon on a surface drawn in by g metres (one number, or one for each side i -> i+1)"
 P=[tuple(map(float,p)) for p in P];n=len(P);g=np.broadcast_to(np.asarray(g,float),(n,));s=1 if area(P)>0 else -1;out=[];m=np.mean(P,0)
 for i in range(n):
  b=P[i];k=metric(S,b[0]+(m[0]-b[0])*1e-3,b[1]+(m[1]-b[1])*1e-3);K=np.array(k);a,b,c=np.array(P[i-1])*K,np.array(b)*K,np.array(P[(i+1)%n])*K
  e=unit(b-a);f=unit(c-b);na=s*A(-e[1],e[0]);nb=s*A(-f[1],f[0]);cr=e[0]*f[1]-e[1]*f[0]
  if abs(cr)<1e-4:out.append((b+na*g[i])/K);continue
  p=a+na*g[i-1];q=b+nb*g[i];t=((q-p)[0]*f[1]-(q-p)[1]*f[0])/cr;out.append((p+e*t)/K)
 return [tuple(p) for p in out]
def leaf(S,P,top=0.,deep=.022,gap=.016,du=None,dv=.3,holes=(),us=(),vs=(),back=False):
 "a plate as the contract wants it: outer face, rim turned in, open at the back. gap: distance between neighbours, half of it is taken off here. deep may be a number or, per side, a list"
 Q=shy(S,P,np.asarray(gap)/2) if np.any(gap) else P;V2,F=sheet(S,Q,du,dv,holes,us,vs);n=len(V2)
 hi=S(V2[:,0],V2[:,1],top) if not callable(top) else np.array([S(np.array([p[0]]),np.array([p[1]]),top(*p))[0] for p in V2])
 lo=S(V2[:,0],V2[:,1],top-deep) if not callable(top) else np.array([S(np.array([p[0]]),np.array([p[1]]),top(*p)-deep)[0] for p in V2])
 # which way is out: a face of the grid against the lift of the surface
 f=F[len(F)//2];c=hi[list(f)];nn=np.zeros(3)
 for i in range(len(f)):nn+=np.cross(c[i]-c[0],c[(i+1)%len(f)]-c[0])
 if np.dot(nn,hi[list(f)].mean(0)-lo[list(f)].mean(0))<0:F=[tuple(reversed(f)) for f in F]
 E={(a,b) for f in F for a,b in zip(f,f[1:]+f[:1])};rim=[(a,b) for a,b in E if (b,a) not in E];used=sorted({a for e in rim for a in e});m={a:n+i for i,a in enumerate(used)}
 G=list(F)+[(b,a,m[a],m[b]) for a,b in rim]
 if back:G=list(F)+[tuple(i+n for i in reversed(f)) for f in F]+[(b,a,a+n,b+n) for a,b in rim];return np.concatenate([hi,lo]),G
 return np.concatenate([hi,lo[used]]),G
def wall(S,u0,u1,v0,v1,d=0.,du=.5,dv=.25,flip=False,vs=()):
 "one sheet of a surface, looking out (flip: in)"
 V2,F=sheet(S,rect(u0,v0,u1,v1),du,dv,vs=vs);d=d(V2[:,1]) if callable(d) else d;X=S(V2[:,0],V2[:,1],d);Y=S(V2[:,0],V2[:,1],d+.01);f=F[len(F)//2];c=X[list(f)];nn=np.zeros(3)
 for i in range(len(f)):nn+=np.cross(c[i]-c[0],c[(i+1)%len(f)]-c[0])
 if (np.dot(nn,Y[list(f)].mean(0)-c.mean(0))<0)!=flip:F=[tuple(reversed(f)) for f in F]
 return X,F
def strip(S,L,w,d0,d1,dv=.25):
 "bar of rectangular section along a line [(u,v),...] on a surface, w wide"
 out=[]
 for (u0,v0),(u1,v1) in zip(L,L[1:]):
  n=max(1,math.ceil(abs(v1-v0)/dv));T=np.linspace(0,1,n+1);U=u0+(u1-u0)*T;V=v0+(v1-v0)*T
  if getattr(S,'breaks',False):
   e=[k for k in range(math.ceil(min(u0,u1)+1e-6),math.floor(max(u0,u1)-1e-6)+1)]
   if e and u1!=u0:T=np.array(sorted(set(T.tolist()+[(k-u0)/(u1-u0) for k in e])));U=u0+(u1-u0)*T;V=v0+(v1-v0)*T
  a=S(U,V,d0);b=S(U,V,d1);t=np.gradient(a,axis=0);nn=b-a;nn/=np.linalg.norm(nn,axis=1)[:,None];x=np.cross(t,nn);x/=np.linalg.norm(x,axis=1)[:,None]
  out.append(rings([[p-q*w/2,p+q*w/2,r+q*w/2,r-q*w/2] for p,r,q in zip(a,b,x)]))
 return join(*out)
def follow(S,L,r,d,n=6,step=.12,turn=.05,m=3):
 "pipe along a line [(u,v),...] at height d over a surface"
 P=[]
 for (u0,v0),(u1,v1) in zip(L,L[1:]):
  a,b=S(np.array([u0,u1]),np.array([v0,v1]),d);k=max(1,math.ceil(np.linalg.norm(b-a)/step));T=np.linspace(0,1,k+1)
  if getattr(S,'breaks',False) and u1!=u0:T=np.array(sorted(set(T.tolist()+[(q-u0)/(u1-u0) for q in range(math.ceil(min(u0,u1)+1e-6),math.floor(max(u0,u1)-1e-6)+1)])))
  q=S(u0+(u1-u0)*T,v0+(v1-v0)*T,d);P+=list(q if not P else q[1:])
 o=[P[0]]
 for p in P[1:]:
  if np.linalg.norm(p-o[-1])>1e-4:o.append(p)
 return tube(o,r,n,turn,m)

# ---- pieces
LIB=[]
class Piece:
 "one thing a hand could take off. p(look,bevel,solid,...) adds closed solids, p.skin plates that are open at the back, p.fine what is only baked"
 def __init__(s,name,kind='',system='',parent='',joint='',**p):
  s.name=name;s.p=dict(kind=kind,system=system,parent=parent);s.joint=joint
  if joint:s.p['joint']=joint
  s.p.update(p);s.g={};LIB.append(s)
 def _(s,key,look,S):
  S=[q for q in S if q is not None and len(q[0])]
  if S:s.g.setdefault(key,[]).append((join(*S),look))
  return s
 def __call__(s,look,b,*S,seg=1,smooth=34):return s._((b,seg,True,False,smooth),look,S)
 def skin(s,look,b,*S,seg=1,smooth=34):return s._((b,seg,False,False,smooth),look,S)
 def fine(s,look,b,*S,seg=1,smooth=34):return s._((b,seg,True,True,smooth),look,S)
 def print(s,look,*S):return s._((0,1,False,True,34),look,S)
 def tags(s,**p):s.p.update(p);return s

CROSSED=[]
def right(bm,me):
 "closed islands whose volume is inside out are turned: the operator guesses wrong on thin bent bodies"
 bm.to_mesh(me);nv,nl,nf=len(me.vertices),len(me.loops),len(me.polygons)
 if not nf:return
 V=np.empty(nv*3);me.vertices.foreach_get('co',V);V=V.reshape(-1,3);LV=np.empty(nl,int);me.loops.foreach_get('vertex_index',LV);st=np.empty(nf,int);me.polygons.foreach_get('loop_start',st);tot=np.empty(nf,int);me.polygons.foreach_get('loop_total',tot)
 fi=np.repeat(np.arange(nf),tot);nx=np.arange(nl)+1;nx[st+tot-1]=st;a,b=LV,LV[nx];L=np.arange(nv)
 while 1:
  m=np.minimum(L[a],L[b]);M=L.copy();np.minimum.at(M,a,m);np.minimum.at(M,b,m);M=np.minimum(M,M[M]);M=np.minimum(M,M[M])
  if (M==L).all():break
  L=M
 o=V[L[a]];C=(np.add.reduceat(V[a],st)/tot[:,None])[fi]-o;v=np.einsum('ij,ij->i',C,np.cross(V[a]-o,V[b]-o));vol=np.bincount(L[a],v,nv);bad=vol[L[LV[st]]]<0
 if bad.any():bm.faces.ensure_lookup_table();bmesh.ops.reverse_faces(bm,faces=[bm.faces[i] for i in np.nonzero(bad)[0]])
def halves(V,F,C,K,most=1.15):
 "sides longer than most get a point in the middle. Whether to do it hangs on the side alone, so neighbours agree"
 for _ in range(4):
  E=np.sort(np.stack([F,np.roll(F,-1,1)],2).reshape(-1,2),1);L=np.linalg.norm(V[E[:,0]]-V[E[:,1]],axis=1)>most
  if not L.any():break
  U,at=np.unique(E[L],axis=0,return_inverse=True);m=np.full(len(E),-1);m[L]=len(V)+at.ravel();m=m.reshape(-1,3);V=np.concatenate([V,(V[U[:,0]]+V[U[:,1]])/2]);cut=(m>=0).any(1);f_=[];c_=[];k_=[]
  for t in np.nonzero(cut)[0]:
   f,c,q=F[t],C[t],m[t];h=[c[i]+c[(i+1)%3] for i in range(3)];h=[x/max(np.linalg.norm(x),1e-9) for x in h];n=(q>=0).sum()
   i=int(np.argmax(q>=0)) if n==1 else int(np.argmin(q>=0)) if n==2 else 0;a,b,d=[(int(f[(i+j)%3]),c[(i+j)%3]) for j in range(3)];ab,bd,da=[(int(q[(i+j)%3]),h[(i+j)%3]) for j in range(3)]
   for x in {1:((a,ab,d),(ab,b,d)),2:((bd,d,da),(a,b,bd),(a,bd,da)),3:((a,ab,da),(ab,b,bd),(da,bd,d),(ab,bd,da))}[int(n)]:f_.append([y[0] for y in x]);c_.append([y[1] for y in x]);k_.append(K[t])
  F=np.concatenate([F[~cut],np.array(f_,F.dtype)]);C=np.concatenate([C[~cut],np.array(c_,C.dtype)]);K=np.concatenate([K[~cut],np.array(k_,K.dtype)])
 return V.astype(np.float32),F,C,K
def forge(pieces):
 "bevels everything at once and leaves triangles with normals: piece.data and piece.extra (what is only baked)"
 jobs=[];col=bpy.data.collections.new('forge');bpy.context.scene.collection.children.link(col)
 for p in pieces:
  p.data=p.extra=None;p.parts=[]
  for key,L in p.g.items():
   b,seg,closed,fine,smooth=key;V=[];F=[];I=[];n=0;looks=[]
   for (v,f),look in L:
    if look not in looks:looks.append(look)
    V.append(np.asarray(v,float));F+=[tuple(i+n for i in q) for q in f];I+=[looks.index(look)]*len(f);n+=len(v)
   me=bpy.data.meshes.new('t');me.from_pydata(np.concatenate(V).tolist(),[],F);me.polygons.foreach_set('material_index',I)
   for k in looks:me.materials.append(None)
   bm=bmesh.new();bm.from_mesh(me)
   if closed:bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);right(bm,me)
   bmesh.ops.dissolve_degenerate(bm,dist=1e-6,edges=bm.edges[:]);bm.to_mesh(me);bm.free();me.shade_smooth();me.set_sharp_from_angle(angle=smooth*rad)
   o=bpy.data.objects.new('t',me);col.objects.link(o)
   if b:m=o.modifiers.new('b','BEVEL');m.width=b;m.segments=seg;m.limit_method='ANGLE';m.angle_limit=min(smooth,30)*rad;m.harden_normals=True;m.use_clamp_overlap=True;m.miter_outer='MITER_ARC' if seg>1 else 'MITER_SHARP'
   jobs.append((p,o,looks,fine))
 dg=bpy.context.evaluated_depsgraph_get()
 for p,o,looks,fine in jobs:
  m=o.evaluated_get(dg).data;m.calc_loop_triangles();nv=len(m.vertices);nl=len(m.loops);nt=len(m.loop_triangles);V=np.empty(nv*3,np.float32);m.vertices.foreach_get('co',V);LV=np.empty(nl,np.int32);m.loops.foreach_get('vertex_index',LV)
  N=np.empty(nl*3,np.float32);m.corner_normals.foreach_get('vector',N);T=np.empty(nt*3,np.int32);m.loop_triangles.foreach_get('loops',T);PI=np.empty(nt,np.int32);m.loop_triangles.foreach_get('polygon_index',PI);MI=np.empty(len(m.polygons),np.int32);m.polygons.foreach_get('material_index',MI)
  V=V.reshape(-1,3);N=N.reshape(-1,3);F=LV[T].reshape(-1,3);C=N[T].reshape(-1,3,3);K=MI[PI]
  # triangles without area
  X=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]);a=np.linalg.norm(X,axis=1);ok=a>2e-8
  # a face with many corners that crosses itself after the bevel: some of its triangles look the other way
  s=np.zeros((len(m.polygons),3));np.add.at(s,PI,X);w=np.bincount(PI,a*(np.einsum('ij,ij->i',X,s[PI])<0),len(m.polygons))/2;g=np.nonzero(w>2e-6)[0]
  for i in g[np.argsort(-w[g])][:3]:CROSSED.append((round(float(w[i])*1e6),p.name,looks[MI[i]],V[[LV[k] for k in m.polygons[int(i)].loop_indices]].mean(0).round(3).tolist(),len(m.polygons[int(i)].vertices),b if False else ''))
  V,F,C,K=(V,F[ok],C[ok],K[ok]) if fine else halves(V,F[ok],C[ok],K[ok]);p.parts.append((V,F,C,K,looks,fine))
 for p in pieces:
  for fine,where in((False,'data'),(True,'extra')):
   Q=[q for q in p.parts if q[5]==fine]
   if not Q:continue
   looks=[];V=[];F=[];C=[];K=[];n=0
   for v,f,c,k,l,_ in Q:
    for x in l:
     if x not in looks:looks.append(x)
    m=np.array([looks.index(x) for x in l]);V.append(v);F.append(f+n);C.append(c);K.append(m[k]);n+=len(v)
   V=np.concatenate(V);F=np.concatenate(F);use=np.zeros(len(V),bool);use[F.ravel()]=True;new=np.cumsum(use)-1;setattr(p,where,(V[use],new[F],np.concatenate(C),np.concatenate(K),looks))
  p.parts=None
 for o in list(col.objects):m=o.data;bpy.data.objects.remove(o);bpy.data.meshes.remove(m)
 bpy.data.collections.remove(col)

def mesh(name,D,M,loc=None,pivot=(0,0,0)):
 "triangles into a mesh, moved by M; the attribute loc keeps the place in the assembly for the materials"
 V,F,C,K,looks=D;M=np.asarray(M,float);X=V@M[:3,:3].T+M[:3,3]-np.asarray(pivot,float);N=C@np.linalg.inv(M[:3,:3])
 if np.linalg.det(M[:3,:3])<0:F=F[:,[0,2,1]];N=N[:,[0,2,1]]
 me=bpy.data.meshes.new(name);n=len(F);me.vertices.add(len(X));me.vertices.foreach_set('co',X.astype(np.float32).ravel());me.loops.add(3*n);me.loops.foreach_set('vertex_index',F.astype(np.int32).ravel());me.polygons.add(n);me.polygons.foreach_set('loop_start',np.arange(0,3*n,3,dtype=np.int32));me.polygons.foreach_set('material_index',K.astype(np.int32))
 for l in looks:me.materials.append(bpy.data.materials.get(l) or bpy.data.materials.new(l))
 me.update(calc_edges=True);a=me.attributes.new('loc','FLOAT_VECTOR','POINT');a.data.foreach_set('vector',(V if loc is None else V@np.asarray(loc,float)[:3,:3].T+np.asarray(loc,float)[:3,3]).astype(np.float32).ravel())
 me.shade_smooth();N=N/np.maximum(1e-9,np.linalg.norm(N,axis=2,keepdims=True));me.normals_split_custom_set(N.reshape(-1,3).tolist());return me
def coll(name,parent=None):
 c=bpy.data.collections.get(name)
 if not c:c=bpy.data.collections.new(name);(parent or bpy.context.scene.collection).children.link(c)
 return c
def place(p,M=np.eye(4),name=None,into='craft',carrier=None,loc=None,pivot=None,tint=None,**props):
 "a piece into the scene. carrier: the Empty it moves with. tint: the name its tone is thrown for, when several share one picture"
 name=name or p.name;q=dict(p.p);q.update(props);pivot=np.zeros(3) if pivot is None else np.asarray(pivot,float);out=[]
 for D,fine in((p.data,False),(p.extra,True)):
  if D is None:continue
  nm=name+(' fine' if fine else '');o=bpy.data.objects.new(nm,mesh(nm,D,M,loc,pivot));a=o.data.attributes.new('rnd','FLOAT','POINT');a.data.foreach_set('value',np.full(len(o.data.vertices),dice((tint or name)+(' fine' if fine else '')),np.float32));coll(into+(' fine' if fine else '')).objects.link(o);o.location=pivot
  if fine:o['fine']=1;o['on']=name
  else:
   for k,v in q.items():o[k]=v
  if carrier:o.parent=carrier;o.matrix_parent_inverse=Matrix.Translation(-Vector(carrier.matrix_world.translation) if carrier.parent is None else -carrier.matrix_world.translation)
  out.append(o)
 return out[0] if out else None
def empty(name,at,into='sockets',carrier=None,**p):
 o=bpy.data.objects.new(name,None);o.empty_display_size=.12;coll(into).objects.link(o);o.location=at;o.matrix_world=Matrix.Translation(at)
 for k,v in p.items():o[k]=list(map(float,v)) if isinstance(v,(tuple,list,np.ndarray)) else v
 if carrier:o.parent=carrier;o.matrix_parent_inverse=Matrix.Translation(-carrier.matrix_world.translation)
 return o
def words(text,S,u,v,h,turn=0,d=.0012,align='CENTER',mu=1.,mv=1.):
 "stencil: letters h metres high on a surface at (u,v), turned by degrees. mu, mv: metres per unit of u and v (negative: mirrored)"
 c=bpy.data.curves.new('t','FONT');c.body=text;c.size=h*1.38;c.align_x=align;c.align_y='CENTER';c.space_character=1.12;o=bpy.data.objects.new('t',c);bpy.context.scene.collection.objects.link(o);dg=bpy.context.evaluated_depsgraph_get();me=o.evaluated_get(dg).to_mesh()
 V=np.array([p.co[:2] for p in me.vertices]) if len(me.vertices) else np.zeros((0,2));F=[tuple(p.vertices) for p in me.polygons];o.to_mesh_clear();bpy.data.objects.remove(o);bpy.data.curves.remove(c)
 if not len(V):return None
 a=turn*rad;U=u+(V[:,0]*math.cos(a)-V[:,1]*math.sin(a))/mu;W=v+(V[:,0]*math.sin(a)+V[:,1]*math.cos(a))/mv;return S(U,W,d),(F if mu*mv>0 else [tuple(reversed(f)) for f in F])
def onto(S,u,v,P,F,up=(0,1,0),turn=0,d=.0014,hand=1):
 "flat drawing in metres laid on a surface at (u,v), upright towards up, legible from outside. hand -1: for a part that is placed mirrored"
 e=2e-3;g=lambda a,b,h=0.:S(np.array([float(a)]),np.array([float(b)]),h)[0];o=g(u,v);Eu=(g(u+e,v)-g(u-e,v))/(2*e);Ev=(g(u,v+e)-g(u,v-e))/(2*e);N=unit(g(u,v,.01)-o);U=np.asarray(up,float);U=unit(U-N*(U@N));R=np.cross(U,N)*hand
 a=turn*rad;x=P[:,0]*math.cos(a)-P[:,1]*math.sin(a);y=P[:,0]*math.sin(a)+P[:,1]*math.cos(a);W=x[:,None]*R+y[:,None]*U;q=W@np.linalg.pinv(np.stack([Eu,Ev]))
 return S(u+q[:,0],v+q[:,1],d),(F if hand>0 else [tuple(reversed(f)) for f in F])
FONT={}
def label(text,S,u,v,h,align='CENTER',tall=1.,**k):
 "tall: letters drawn long, like signs on a road, where they are seen at a flat angle"
 if (text,align) not in FONT:
  c=bpy.data.curves.new('t','FONT');c.body=text;c.size=1.38;c.align_x=align;c.align_y='CENTER';c.space_character=1.10;c.resolution_u=3;o=bpy.data.objects.new('t',c);bpy.context.scene.collection.objects.link(o);me=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
  FONT[text,align]=(np.array([p.co[:2] for p in me.vertices]),[tuple(p.vertices) for p in me.polygons]);o.to_mesh_clear();bpy.data.objects.remove(o);bpy.data.curves.remove(c)
 P,F=FONT[text,align];return onto(S,u,v,P*np.array([h,h*tall]),F,**k)
def emblem(S,u,v,h,**k):
 "own sign: the craft from behind, four curved blades round a lozenge"
 V=[];F=[]
 for sx in(-1,1):
  for t0,bend in((44,-17),(-20,-24)):
   T=np.linspace(0,1,9);n=len(V)
   for t in T:
    a=(t0+bend*t*t)*rad;r=.24+.76*t;w=.105*(1-t)**.75+.004;c=np.array([r*math.cos(a),r*math.sin(a)]);p=np.array([-math.sin(a),math.cos(a)])*w;V+=[(c+p)*[sx,1],(c-p)*[sx,1]]
   F+=[(n+2*i,n+2*i+1,n+2*i+3,n+2*i+2)[::sx] for i in range(8)]
 n=len(V);V+=[(0,.17),(-.10,0),(0,-.17),(.10,0)];F.append((n,n+1,n+2,n+3));return onto(S,u,v,np.array(V,float)*h/1.3,F,**k)
def warn(S,u,v,h,**k):
 "triangle with a stroke and a dot, the same mirrored"
 T=[(0.,.58),(-.60,-.42),(.60,-.42)];I=[(0.,.30),(-.36,-.29),(.36,-.29)];V=T+I+[(-.045,.14),(-.035,-.10),(.035,-.10),(.045,.14),(-.04,-.15),(-.04,-.23),(.04,-.23),(.04,-.15)];F=[(0,1,4,3),(1,2,5,4),(2,0,3,5),(6,7,8,9),(10,11,12,13)]
 return onto(S,u,v,np.array(V)*h,F,**k)
def chevrons(S,u,v,h,n=3,**k):
 "arrows one behind the other, the same mirrored"
 V=[];F=[]
 for i in range(n):y=(i-(n-1)/2)*h*.62;m=len(V);V+=[(-h*.6,y-h*.30),(0,y+h*.10),(h*.6,y-h*.30),(h*.6,y-h*.02),(0,y+h*.38),(-h*.6,y-h*.02)];F+=[(m,m+1,m+4,m+5),(m+1,m+2,m+3,m+4)]
 return onto(S,u,v,np.array(V),F,**k)
def turnY(deg,c=(0,0)):
 "matrix: turned about a line along y through (x,z)=c, up is plus on the right side"
 a=deg*rad;M=np.eye(4);M[0,0]=math.cos(a);M[0,2]=-math.sin(a);M[2,0]=math.sin(a);M[2,2]=math.cos(a);M[0,3]=c[0];M[2,3]=c[1];return M
def shiftM(x,y,z):M=np.eye(4);M[:3,3]=(x,y,z);return M
def scaleM(x,y,z):return np.diag([x,y,z,1.])
def spent(D):return 0 if D is None else len(D[1])
