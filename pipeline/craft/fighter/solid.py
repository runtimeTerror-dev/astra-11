# Solids and surfaces. A solid is (V,F): points and faces. A surface is a function S(u,v,d) -> points, d metres off the skin.
# Taken over from the concept fighter_b and cut down; kit.py builds on it.
import bpy,bmesh,math,numpy as np
from mathutils import Vector,Matrix
rad=math.pi/180
A=lambda *p:np.array(p,float)
unit=lambda v:np.asarray(v,float)/max(1e-12,np.linalg.norm(v))

# ---- solids
def join(*S):
 V=[];F=[];n=0
 for s in S:
  if s is None:continue
  v,f=s[0],s[1];V.append(np.asarray(v,float));F+=[tuple(i+n for i in q) for q in f];n+=len(v)
 return (np.concatenate(V) if V else np.zeros((0,3)),F)
def flip_x(s,k=-1):
 V=np.array(s[0],float);V[:,0]*=k;return (V,[tuple(reversed(f)) for f in s[1]] if k<0 else s[1])
def moved(s,M):
 V=np.asarray(s[0],float);M=np.asarray(M,float);return (V@M[:3,:3].T+M[:3,3],s[1])
def shift(s,d):return (np.asarray(s[0],float)+np.asarray(d,float),s[1])
def spin(s,c,deg,axis='y'):
 "turn a solid about an axis through c=(x,z)"
 V=np.array(s[0],float);a=deg*rad;x=V[:,0]-c[0];z=V[:,2]-c[1];V[:,0]=c[0]+x*math.cos(a)-z*math.sin(a);V[:,2]=c[1]+x*math.sin(a)+z*math.cos(a);return (V,s[1])
def frame(n,up=None):
 "two axes across n"
 n=unit(n);up=A(0,0,1) if up is None else np.asarray(up,float)
 if abs(np.dot(up,n))>.98:up=A(0,1,0) if abs(n[1])<.9 else A(1,0,0)
 u=unit(np.cross(up,n));return u,np.cross(n,u),n
def rings(R,closed=True,caps=True):
 "skin over a row of rings with the same number of points"
 R=[np.asarray(r,float) for r in R];n=len(R[0]);V=np.concatenate(R);F=[]
 for k in range(len(R)-1):
  a=k*n;b=a+n
  for i in range(n if closed else n-1):
   j=(i+1)%n;F.append((a+i,a+j,b+j,b+i))
 if caps:F.append(tuple(range(n))[::-1]);F.append(tuple(range(len(V)-n,len(V))))
 return V,F
def bent(P,off):
 "wall from a polygon that is not flat: both sides fan out from its middle, so they never cross"
 P=np.asarray(P,float);n=len(P);c=P.mean(0,keepdims=True);o=np.asarray(off,float);m=n+1;F=[]
 for i in range(n):j=(i+1)%n;F+=[(i,j,n),(m+j,m+i,m+n),(j,i,m+i,m+j)]
 return np.concatenate([P,c,P+o,c+o]),F
def box(c,size,axes=None):
 c=np.asarray(c,float);h=np.asarray(size,float)/2;X=np.eye(3) if axes is None else np.array([unit(a) for a in axes])
 P=[c+(x*h[0])*X[0]+(y*h[1])*X[1]+(z*h[2])*X[2] for z in(-1,1) for x,y in((-1,-1),(1,-1),(1,1),(-1,1))]
 return np.array(P),[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
def prism(poly,y0,y1,plane='xz'):
 "polygon across an axis, drawn out along it"
 f={'xz':lambda p,h:(p[0],h,p[1]),'yz':lambda p,h:(h,p[0],p[1]),'xy':lambda p,h:(p[0],p[1],h)}[plane]
 return rings([[f(p,y0) for p in poly],[f(p,y1) for p in poly]])
def turned(p,axis,prof,n=24,up=None,a0=0,a1=360,closed=False):
 "profile of (radius, height) turned about an axis from p. closed: the profile is a loop, so the body is a ring"
 u,v,w=frame(axis,up);p=np.asarray(p,float);full=abs(a1-a0)>=359.99
 T=np.linspace(a0*rad,a1*rad,n,endpoint=False) if full else np.linspace(a0*rad,a1*rad,n+1)
 R=[[p+w*h+r*(math.cos(t)*u+math.sin(t)*v) for t in T] for r,h in prof]
 if closed:R.append(R[0])
 if full:
  if closed:
   V,F=rings(R[:-1],True,False);m=len(R)-1
   F+=[((m-1)*n+i,(m-1)*n+(i+1)%n,(i+1)%n,i) for i in range(n)];return V,F
  return rings(R,True,True)
 V,F=rings(R if not closed else R[:-1],False,False);m=len(prof);k=n+1
 if closed:F+=[((m-1)*k+i,(m-1)*k+i+1,i+1,i) for i in range(n)]
 F.append(tuple(j*k for j in range(m)));F.append(tuple(j*k+n for j in range(m))[::-1])
 return V,F
def lathe(prof,c=(0,0),n=64,a0=0,a1=360,closed=True):
 "about a line along y through (x,z)=c, profile (radius,y), angle 0 to the right, 90 up"
 full=abs(a1-a0)>=359.99;T=np.linspace(a0*rad,a1*rad,n,endpoint=False) if full else np.linspace(a0*rad,a1*rad,n+1)
 k=len(T);m=len(prof);V=np.array([[c[0]+r*math.cos(t),y,c[1]+r*math.sin(t)] for r,y in prof for t in T]);F=[]
 for j in range(m if closed else m-1):
  q=(j+1)%m
  for i in range(k if full else k-1):
   o=(i+1)%k;F.append((j*k+i,j*k+o,q*k+o,q*k+i))
 if not full:F.append(tuple(j*k for j in range(m)));F.append(tuple(j*k+k-1 for j in range(m))[::-1])
 elif not closed:F.append(tuple(range(k)));F.append(tuple(range((m-1)*k,m*k))[::-1])
 return V,F
def rod(a,b,r,n=20,ch=None,r1=None):
 a=np.asarray(a,float);b=np.asarray(b,float);L=np.linalg.norm(b-a);r1=r if r1 is None else r1;ch=min(.25*r,.25*L) if ch is None else ch
 return turned(a,b-a,[(r-ch,0),(r,ch),(r1,L-ch),(r1-ch,L)] if ch else [(r,0),(r1,L)],n)
def bend(P,r,m=5):
 "round the corners of a line"
 P=[np.asarray(p,float) for p in P];out=[P[0]]
 for a,b,c in zip(P,P[1:],P[2:]):
  u=unit(a-b);v=unit(c-b);co=float(np.clip(np.dot(u,v),-1,1));an=math.acos(co)
  if an>3.10:out.append(b);continue
  t=min(r/math.tan(an/2),.48*np.linalg.norm(a-b),.48*np.linalg.norm(c-b))
  for k in range(m+1):
   s=k/m;p=b+u*t*(1-s)**2+v*t*s**2;out.append(p)
 out.append(P[-1]);return np.array(out)
def tube(P,r,n=10,turn=None,m=5):
 "pipe along a line; turn: radius of its bends"
 P=bend(P,turn if turn else 3*r,m);T=np.gradient(P,axis=0);T/=np.linalg.norm(T,axis=1)[:,None]
 u,v,_=frame(T[0]);R=[]
 for p,t in zip(P,T):
  u=unit(u-t*np.dot(u,t));v=np.cross(t,u);R.append([p+r*(math.cos(q)*u+math.sin(q)*v) for q in np.linspace(0,2*np.pi,n,endpoint=False)])
 return rings(R)
def bolt(p,n,r=.016,h=None,sides=6,a=0.):
 h=.55*r if h is None else h;u=None
 s=turned(np.asarray(p,float)-unit(n)*.004,n,[(1.45*r,0),(1.45*r,.18*r+.004),(r,.18*r+.004),(r,h+.004),(.72*r,h+.25*r+.004)],sides);return s
def bolts(S,pts,r=.016,d=0.,sides=6):
 "heads on a surface at points (u,v)"
 out=[]
 for u,v in pts:
  p,n=on(S,u,v,d);out.append(bolt(p,n,r,sides=sides))
 return join(*out)
def on(S,u,v,d=0.):
 "point and normal"
 p=S(np.array([u]),np.array([v]),d)[0];q=S(np.array([u]),np.array([v]),d+.01)[0];return p,unit(q-p)
def line(a,b,n):return [(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t) for t in np.linspace(0,1,n)]

# ---- surfaces
class Flat:
 "plane: o + u*U + v*V, d along U x V"
 def __init__(s,o,U,V):s.o=np.asarray(o,float);s.U=unit(U);s.V=np.asarray(V,float);s.N=unit(np.cross(s.U,s.V));s.V=np.cross(s.N,s.U)
 flat=True
 def __call__(s,u,v,d=0.):u=np.asarray(u,float)[...,None];v=np.asarray(v,float)[...,None];return s.o+u*s.U+v*s.V+np.asarray(d)*s.N
class Quad:
 "bilinear patch over four corners: u across (a to b), v along (a to c), both 0..1"
 def __init__(s,a,b,c,d):s.a,s.b,s.c,s.d=[np.asarray(p,float) for p in(a,b,c,d)];s.N=unit(np.cross(s.b-s.a+s.d-s.c,s.c-s.a+s.d-s.b))
 flat=False
 def __call__(s,u,v,d=0.):
  u=np.asarray(u,float)[...,None];v=np.asarray(v,float)[...,None];return (s.a*(1-u)+s.b*u)*(1-v)+(s.c*(1-u)+s.d*u)*v+np.asarray(d)*s.N
class Round:
 "about a line along y: u degrees, v = y, radius a number or a function of y"
 flat=False
 def __init__(s,c,R):s.c=c;s.R=R if callable(R) else (lambda y,R=R:R+0*y)
 def __call__(s,u,v,d=0.):
  u=np.asarray(u,float)*rad;v=np.asarray(v,float);r=s.R(v)+d;return np.stack([s.c[0]+r*np.cos(u),v+0*u,s.c[1]+r*np.sin(u)],-1)
class Facets:
 "like Round, but a flat-sided tube: n sides, R to the middle of a side, first side facing deg0. u runs in sides"
 flat=False
 def __init__(s,c,R,n=8,deg0=0,round_=0.):s.c=c;s.R=R if callable(R) else (lambda y,R=R:R+0*y);s.n=n;s.a=deg0;s.breaks=True;s.k=round_
 def __call__(s,u,v,d=0.):
  u=np.asarray(u,float);v=np.asarray(v,float);r=(s.R(v)+d)/math.cos(math.pi/s.n);k=np.floor(u+1e-9);f=u-k;st=2*math.pi/s.n;a=s.a*rad-st/2+k*st
  x=np.cos(a)*(1-f)+np.cos(a+st)*f;z=np.sin(a)*(1-f)+np.sin(a+st)*f
  return np.stack([s.c[0]+r*x,v+0*u,s.c[1]+r*z],-1)
def pchip(x,Y):
 "slopes that keep a curve from overshooting"
 h=np.diff(x);D=np.diff(Y,axis=0)/h.reshape(-1,*([1]*(Y.ndim-1)));M=np.zeros_like(Y);M[0]=D[0];M[-1]=D[-1]
 for i in range(1,len(x)-1):
  a,b=D[i-1],D[i];w1=2*h[i]+h[i-1];w2=h[i]+2*h[i-1]
  with np.errstate(divide='ignore',invalid='ignore'):m=(w1+w2)/(w1/a+w2/b)
  M[i]=np.where(a*b>0,m,0)
 return M
class Curve:
 "smooth line through points (y, value)"
 def __init__(s,pts):p=np.array(sorted(pts),float);s.x=p[:,0];s.Y=p[:,1:];s.M=pchip(s.x,s.Y)
 def raw(s,y):
  y=np.asarray(y,float);i=np.clip(np.searchsorted(s.x,y,side='right')-1,0,len(s.x)-2);h=s.x[i+1]-s.x[i];t=np.clip((y-s.x[i])/h,0,1)
  t=t[...,None];h=h[...,None];return (2*t**3-3*t**2+1)*s.Y[i]+(t**3-2*t**2+t)*h*s.M[i]+(-2*t**3+3*t**2)*s.Y[i+1]+(t**3-t**2)*h*s.M[i+1]
 def __call__(s,y):return s.raw(y)[...,0]
class Hull:
 "body of sections: rows (y,[(x,z),...]) from the middle outward. u counts the corners, a negative u is the left side. sign -1 for an underside"
 flat=False;breaks=True
 def __init__(s,rows,smooth=True,sign=1):
  s.sign=sign;rows=sorted(rows,key=lambda r:r[0]);s.y=np.array([r[0] for r in rows],float);s.P=np.array([r[1] for r in rows],float);s.k=s.P.shape[1]
  s.M=pchip(s.y,s.P) if smooth and len(rows)>2 else None
 def sec(s,y):
  y=np.asarray(y,float);i=np.clip(np.searchsorted(s.y,y,side='right')-1,0,len(s.y)-2);h=s.y[i+1]-s.y[i];t=np.clip((y-s.y[i])/h,0,1)[...,None,None];h=h[...,None,None]
  if s.M is None:return s.P[i]*(1-t)+s.P[i+1]*t
  return (2*t**3-3*t**2+1)*s.P[i]+(t**3-2*t**2+t)*h*s.M[i]+(-2*t**3+3*t**2)*s.P[i+1]+(t**3-t**2)*h*s.M[i+1]
 def __call__(s,u,v,d=0.):
  u=np.asarray(u,float);v=np.asarray(v,float);u,v=np.broadcast_arrays(u,v);sg=np.where(u<0,-1.,1.);t=np.abs(u);P=s.sec(v)
  E=np.diff(P,axis=-2);L=np.linalg.norm(E,axis=-1,keepdims=True);E=E/np.maximum(L,1e-9);N=s.sign*np.stack([-E[...,1],E[...,0]],-1)
  Na=np.concatenate([N[...,:1,:],N],-2);Nb=np.concatenate([N,N[...,-1:,:]],-2);k=1/np.maximum(.35,1+(Na*Nb).sum(-1,keepdims=True));P=P+np.asarray(d)*(Na+Nb)*k
  i=np.clip(np.floor(t+1e-9).astype(int),0,s.k-2);f=(t-i)[...,None];a=np.take_along_axis(P,i[...,None,None],-2)[...,0,:];b=np.take_along_axis(P,(i+1)[...,None,None],-2)[...,0,:];q=a*(1-f)+b*f
  return np.stack([sg*q[...,0],v,q[...,1]],-1)
 def width(s,k,y):P=s.sec(np.array([y]))[0];return float(np.linalg.norm(P[k+1]-P[k]))
 def at(s,k,m,y):"u at m metres from corner k (negative m: back from corner k+1)";w=s.width(k,y);return k+(m/w if m>=0 else 1+m/w)

# ---- polygons in the plane of a surface
def rect(u0,v0,u1,v1,*c):
 "c: cut corners (lengths) at (u0,v0),(u1,v0),(u1,v1),(u0,v1); a number or a pair (along u, along v)"
 c=list(c)+[0]*(4-len(c)) if len(c)!=1 else list(c)*4;c=[(k,k) if np.isscalar(k) else k for k in c];P=[]
 su=1 if u1>u0 else -1;sv=1 if v1>v0 else -1
 a=c[0];P+=[(u0,v0+sv*a[1]),(u0+su*a[0],v0)] if a[0] else [(u0,v0)]
 a=c[1];P+=[(u1-su*a[0],v0),(u1,v0+sv*a[1])] if a[0] else [(u1,v0)]
 a=c[2];P+=[(u1,v1-sv*a[1]),(u1-su*a[0],v1)] if a[0] else [(u1,v1)]
 a=c[3];P+=[(u0+su*a[0],v1),(u0,v1-sv*a[1])] if a[0] else [(u0,v1)]
 return P
def ngon(c,r,n=12,a=0,sq=1):return [(c[0]+r*math.cos(a*rad+2*math.pi*i/n),c[1]+sq*r*math.sin(a*rad+2*math.pi*i/n)) for i in range(n)]
def area(P):P=np.asarray(P);x,y=P[:,0],P[:,1];return .5*float(np.sum(x*np.roll(y,-1)-np.roll(x,-1)*y))
def inset(P,d,scale=(1,1)):
 "polygon moved inward by d metres; scale turns the units of u,v into metres"
 P=np.asarray(P,float)*np.asarray(scale);s=1 if area(P)>0 else -1;n=len(P);out=[];D=np.broadcast_to(np.asarray(d,float),(n,))
 for i in range(n):
  a,b,c=P[i-1],P[i],P[(i+1)%n];e=unit(b-a);f=unit(c-b);na=s*A(-e[1],e[0]);nb=s*A(-f[1],f[0]);cr=e[0]*f[1]-e[1]*f[0];da,db=D[i-1],D[i]
  if abs(cr)<1e-6:out.append(b+na*da);continue
  p=a+na*da;q=b+nb*db;t=((q-p)[0]*f[1]-(q-p)[1]*f[0])/cr;out.append(p+e*t)
 return [tuple(p) for p in np.array(out)/np.asarray(scale)]
def inside(p,P):
 x,y=p;c=False;n=len(P)
 for i in range(n):
  (x0,y0),(x1,y1)=P[i],P[(i+1)%n]
  if (y0>y)!=(y1>y) and x<(x1-x0)*(y-y0)/(y1-y0)+x0:c=not c
 return c
def convex(P):
 P=np.asarray(P);n=len(P);s=0
 for i in range(n):
  a,b,c=P[i-1],P[i],P[(i+1)%n];k=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0])
  if abs(k)<1e-9:continue
  if s and (k>0)!=(s>0):return False
  s=k
 return True
def sheet(S,P,du=None,dv=None,holes=(),us=(),vs=()):
 "faces of a polygon in (u,v), cut into pieces small enough to follow the surface. Returns 2d points, faces"
 P=[tuple(map(float,p)) for p in P]
 if getattr(S,'flat',False) and not holes and not du and not dv:return np.array(P),[tuple(range(len(P)))] if area(P)>0 else [tuple(range(len(P)))[::-1]]
 Q=np.array(P);(u0,v0),(u1,v1)=Q.min(0),Q.max(0)
 U=[u0,u1]+[u for u in us if u0+1e-6<u<u1-1e-6]
 if getattr(S,'breaks',False):U+=[k for k in range(math.ceil(u0+1e-6),math.floor(u1-1e-6)+1)]
 V=[v0,v1]+[v for v in vs if v0+1e-6<v<v1-1e-6]
 def fill(L,d):
  L=sorted(set(L));o=[]
  for a,b in zip(L,L[1:]):o+=list(np.linspace(a,b,max(1,math.ceil((b-a)/d-1e-6)) if d else 1,endpoint=False) if not d else np.linspace(a,b,max(1,math.ceil((b-a)/d-1e-6))+1)[:-1])
  return o+[L[-1]]
 U=fill(U,du);V=fill(V,dv);bm=bmesh.new();G=[[bm.verts.new((u,v,0)) for u in U] for v in V]
 for j in range(len(V)-1):
  for i in range(len(U)-1):bm.faces.new((G[j][i],G[j][i+1],G[j+1][i+1],G[j+1][i]))
 def cut(L,clear):
  s=1 if area(L)>0 else -1
  for i in range(len(L)):
   a,b=np.array(L[i]),np.array(L[(i+1)%len(L)]);e=b-a
   if np.linalg.norm(e)<1e-9:continue
   no=(s*e[1],-s*e[0],0)
   if clear:geom=bm.verts[:]+bm.edges[:]+bm.faces[:]
   else:
    lo,hi=np.minimum(a,b)-1e-5,np.maximum(a,b)+1e-5
    fs=[f for f in bm.faces if not(max(v.co.x for v in f.verts)<lo[0] or min(v.co.x for v in f.verts)>hi[0] or max(v.co.y for v in f.verts)<lo[1] or min(v.co.y for v in f.verts)>hi[1])]
    es={e_ for f in fs for e_ in f.edges};vs_={v for f in fs for v in f.verts};geom=list(vs_)+list(es)+fs
   bmesh.ops.bisect_plane(bm,geom=geom,dist=1e-6,plane_co=(a[0],a[1],0),plane_no=no,clear_outer=clear)
 c=convex(P);cut(P,c)
 for h in holes:cut(h,False)
 if not c or holes:
  dead=[f for f in bm.faces if not inside(f.calc_center_median().xy,P) or any(inside(f.calc_center_median().xy,h) for h in holes)]
  bmesh.ops.delete(bm,geom=dead,context='FACES')
 bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=1e-6)
 if getattr(S,'flat',False):bmesh.ops.dissolve_limit(bm,angle_limit=.01,use_dissolve_boundaries=False,verts=bm.verts[:],edges=bm.edges[:])
 bm.verts.index_update();V2=np.array([v.co.xy for v in bm.verts]);F=[tuple(v.index for v in (f.verts if f.normal.z>=0 else reversed(f.verts))) for f in bm.faces];bm.free();return V2,F
def plate(S,P,d0,d1,du=None,dv=None,holes=(),us=(),vs=(),taper=0,scale=(1,1)):
 "closed plate on a surface between two heights. taper: how much smaller its top is"
 if dv is None and getattr(S,'M',None) is not None:dv=.24
 V2,F=sheet(S,P,du,dv,holes,us,vs);n=len(V2)
 if callable(d0):lo=np.array([S(np.array([p[0]]),np.array([p[1]]),d0(*p))[0] for p in V2])
 else:lo=S(V2[:,0],V2[:,1],d0)
 T=V2
 if taper:
  m=V2.mean(0);Q=np.array(inset(P,taper,scale));T=V2.copy();PP=np.array(P)
  for i,p in enumerate(V2):
   # points on the rim move with it, the others stay
   for a in range(len(PP)):
    b=(a+1)%len(PP);e=PP[b]-PP[a];l=np.dot(e,e);t=np.dot(p-PP[a],e)/l
    if -1e-6<=t<=1+1e-6 and np.linalg.norm(PP[a]+e*t-p)<1e-5:T[i]=Q[a]+(Q[b]-Q[a])*t;break
 if callable(d1):hi=np.array([S(np.array([p[0]]),np.array([p[1]]),d1(*p))[0] for p in T])
 else:hi=S(T[:,0],T[:,1],d1)
 E={}
 for f in F:
  for a,b in zip(f,f[1:]+f[:1]):E[(a,b)]=1
 G=[tuple(i+n for i in f) for f in F]+[tuple(reversed(f)) for f in F]+[(a,b,b+n,a+n) for a,b in E if (b,a) not in E]
 return np.concatenate([lo,hi]),G
def fins(S,u0,u1,v0,v1,n,d0,d1,t=.006,across=True):
 "thin plates standing on a surface. across: each runs along u, they are set out along v"
 out=[]
 for k in range(n):
  s=(k+.5)/n
  if across:v=v0+(v1-v0)*s;P=[(u0,v-t/2),(u1,v-t/2),(u1,v+t/2),(u0,v+t/2)]
  else:u=u0+(u1-u0)*s;P=[(u-t/2,v0),(u+t/2,v0),(u+t/2,v1),(u-t/2,v1)]
  out.append(plate(S,P,d0,d1))
 return join(*out)

# ---- armour on bodies with flat sides
def planes(s):
 V=np.asarray(s[0],float);c=V.mean(0);out=[]
 for f in s[1]:
  P=V[list(f)];n=np.zeros(3)
  for i in range(len(P)):n+=np.cross(P[i]-P[0],P[(i+1)%len(P)]-P[0])
  n=unit(n);m=P.mean(0);out.append((P,n if np.dot(n,m-c)>=0 else -n,m))
 return out
def shrink(s,d):
 "convex body with every side moved in by d"
 V=np.asarray(s[0],float);Q=planes(s);T=V.copy()
 for i in range(len(V)):
  N=np.array([q[1] for f,q in zip(s[1],Q) if i in f]);T[i]=V[i]-np.linalg.pinv(N,rcond=.05)@(np.ones(len(N))*d)
 return T,s[1]
def stack(L):
 "body from plan outlines at heights: [(z,[(x,y),...]),...]"
 return rings([[(x,y,z) for x,y in P] for z,P in L])

# ---- hardware used again and again
def louvre(S,P,n,d0,d1,lean=.6,axis='v',t=.004):
 "slats in an opening P=(u0,v0,u1,v1), leaning"
 u0,v0,u1,v1=P;out=[]
 for k in range(n):
  if axis=='v':
   a=v0+(v1-v0)*(k+.15)/n;b=a+(v1-v0)/n*lean;q=[S(np.array([u]),np.array([v]),d)[0] for u,v,d in((u0,a,d0),(u1,a,d0),(u1,b,d1),(u0,b,d1))]
  else:
   a=u0+(u1-u0)*(k+.15)/n;b=a+(u1-u0)/n*lean;q=[S(np.array([u]),np.array([v]),d)[0] for u,v,d in((a,v0,d0),(a,v1,d0),(b,v1,d1),(b,v0,d1))]
  q=np.array(q);nn=unit(np.cross(q[1]-q[0],q[3]-q[0]))*t/2;out.append(rings([q-nn,q+nn]))
 return join(*out)
def clevis(p,axis,out,r=.05,w=.09,gap=.045,L=.10):
 "fork with a pin. axis of the pin, direction the fork points away from its foot"
 p=np.asarray(p,float);x=unit(axis);o=unit(out);z=np.cross(x,o);S=[]
 for s in(-1,1):
  c=p+x*s*(gap/2+(w-gap)/4);h=(w-gap)/4
  ring=[p*0+r*(math.cos(t)*o+math.sin(t)*z) for t in np.linspace(-math.pi/2,math.pi/2,9)]
  prof=[-o*L-z*r*1.25]+ring+[-o*L+z*r*1.25];S.append(rings([[c+q-x*h for q in prof],[c+q+x*h for q in prof]]))
 S.append(rod(p-x*(w/2+.014),p+x*(w/2+.014),r*.42,14));return join(*S)
def eye(p,axis,out,r=.045,w=.04,L=.09):
 p=np.asarray(p,float);x=unit(axis);o=unit(out);z=np.cross(x,o);ring=[r*(math.cos(t)*o+math.sin(t)*z) for t in np.linspace(-.6*math.pi,.6*math.pi,13)]
 prof=[-o*L-z*r*.6]+ring+[-o*L+z*r*.6];return rings([[p+q-x*w/2 for q in prof],[p+q+x*w/2 for q in prof]])
