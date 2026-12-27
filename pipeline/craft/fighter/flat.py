# Tools for laying surfaces out flat: which points of a picture a triangle covers, neighbours, unfolding, relaxing.
import numpy as np,math,heapq
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import splu
from scipy.sparse.csgraph import connected_components
def raster(T,W=None,H=None,most=3000000,grow=0.):
 "T: n x 3 x 2 in points, y up or down as you like. Yields (triangle, x, y, weights n x 3) for the points whose middle lies inside. grow: also what lies so far outside (in points)"
 T=np.asarray(T,float);n=len(T)
 if not n:return
 lo=np.ceil(T.min(1)-.5-grow).astype(np.int64);hi=np.floor(T.max(1)-.5+grow).astype(np.int64)
 if W is not None:lo=np.maximum(lo,0);hi=np.minimum(hi,[W-1,H-1])
 s=np.maximum(hi-lo+1,0);c=s[:,0]*s[:,1];a,b,q=T[:,0],T[:,1],T[:,2];D=(b[:,0]-a[:,0])*(q[:,1]-a[:,1])-(b[:,1]-a[:,1])*(q[:,0]-a[:,0]);use=np.nonzero((c>0)&(np.abs(D)>1e-12))[0]
 L=np.stack([np.linalg.norm(q-b,axis=1),np.linalg.norm(a-q,axis=1),np.linalg.norm(b-a,axis=1)],1)   # the side across from each corner
 k=np.cumsum(c[use]);i=0
 while i<len(use):
  base=k[i-1] if i else 0;j=max(i+1,int(np.searchsorted(k,base+most,side='right')));t=use[i:j];m=c[t];r=np.repeat(np.arange(len(t)),m);o=np.arange(m.sum())-np.repeat(np.cumsum(m)-m,m);tt=t[r];w=s[tt,0];x=lo[tt,0]+o%w;y=lo[tt,1]+o//w
  X=x+.5;Y=y+.5;A,B,C=a[tt],b[tt],q[tt];d=D[tt];w0=((B[:,0]-X)*(C[:,1]-Y)-(B[:,1]-Y)*(C[:,0]-X))/d;w1=((C[:,0]-X)*(A[:,1]-Y)-(C[:,1]-Y)*(A[:,0]-X))/d;w2=1-w0-w1
  if grow:g=grow*L[tt]/np.abs(d)[:,None];ok=(w0>=-g[:,0])&(w1>=-g[:,1])&(w2>=-g[:,2])
  else:ok=(w0>=0)&(w1>=0)&(w2>=0)
  yield tt[ok],x[ok],y[ok],np.stack([w0[ok],w1[ok],w2[ok]],1);i=j
def topo(P,eps=1e5):
 "corners that lie together become one. T: corner numbers, op: the half side across (or -1), fold: angle there in degrees, N: normals, area"
 m=len(P);_,first,inv=np.unique(np.round(P.reshape(-1,3)*eps).astype(np.int64),axis=0,return_index=True,return_inverse=True);T=inv.reshape(-1,3);n=len(first);X=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]);L=np.linalg.norm(X,axis=1);N=X/np.maximum(L,1e-14)[:,None]
 a=T.ravel();b=np.roll(T,-1,1).ravel();k=np.minimum(a,b)*n+np.maximum(a,b);o=np.argsort(k,kind='stable');s=k[o];st=np.r_[0,np.nonzero(np.diff(s))[0]+1];ct=np.diff(np.r_[st,len(s)]);two=st[ct==2];h1,h2=o[two],o[two+1];ok=(a[h1]==b[h2])&(a[h1]!=b[h1]);h1,h2=h1[ok],h2[ok]
 op=np.full(3*m,-1);op[h1]=h2;op[h2]=h1;fold=np.full(3*m,180.);f=np.degrees(np.arccos(np.clip((N[h1//3]*N[h2//3]).sum(1),-1,1)));fold[h1]=f;fold[h2]=f;return T,op,fold,N,L/2,P.reshape(-1,3)[first]
def local(P):
 "each triangle in its own plane, as complex numbers"
 a=P[:,1]-P[:,0];b=P[:,2]-P[:,0];l=np.maximum(np.linalg.norm(a,axis=1),1e-12);x=(a*b).sum(1)/l;y=np.linalg.norm(np.cross(a,b),axis=1)/l;return np.stack([np.zeros(len(P),complex),l+0j,x+1j*y],1)
def grow(tris,op,R,seed,inside):
 "unfolds a patch that can be unfolded, from one triangle on. Returns {triangle: (z0,z1,z2)}"
 z0=R[seed];pos={seed:(z0[0],z0[1],z0[2])};c0=(z0[0]+z0[1]+z0[2])/3;H=[];n=0
 def push(t):
  nonlocal n
  p=pos[t]
  for e in range(3):
   h=op[3*t+e]
   if h<0:continue
   u,f=divmod(h,3)
   if u in pos or u not in inside:continue
   B,A=p[(e+1)%3],p[e];r=R[u];q=(A-B)/(r[(f+1)%3]-r[f]);q/=abs(q);w=[0,0,0];w[f]=B;w[(f+1)%3]=A;w[(f+2)%3]=B+q*(r[(f+2)%3]-r[f]);n+=1;heapq.heappush(H,(abs((w[0]+w[1]+w[2])/3-c0),n,u,tuple(w)))
 push(seed)
 while H:
  _,_,u,w=heapq.heappop(H)
  if u in pos:continue
  pos[u]=w;push(u)
 return pos
def arap(T,R,U,it=14,w=None):
 "relaxes a layout: T corner numbers, R each triangle flat (complex m x 3), U first layout (complex). Keeps every triangle as stiff as it can"
 n=len(U);i=T;j=np.roll(T,-1,1);r=R-np.roll(R,-1,1);k=np.roll(R,-2,1);a=R-k;b=np.roll(R,-1,1)-k;cot=(a*b.conj()).real/np.maximum(np.abs((a.conj()*b).imag),1e-12);W=np.clip(cot/2,.02,8.)
 if w is not None:W=W*w[:,None]
 I,J,Q=i.ravel(),j.ravel(),W.ravel();L=coo_matrix((np.r_[Q,Q,-Q,-Q],(np.r_[I,J,I,J],np.r_[I,J,J,I])),(n,n)).tocsc();pin=1e-7*Q.sum()/max(n,1)+1e-9;L=L+coo_matrix((np.full(n,pin),(np.arange(n),np.arange(n))),(n,n)).tocsc();S=splu(L);U=U.astype(complex).copy()
 for _ in range(it):
  u=U[i]-U[j];s=(W*u*r.conj()).sum(1);s/=np.maximum(np.abs(s),1e-14);g=(W*r*s[:,None]).ravel();b=np.bincount(I,g.real,n)-np.bincount(J,g.real,n)+1j*(np.bincount(I,g.imag,n)-np.bincount(J,g.imag,n))+pin*U;U=S.solve(b.real)+1j*S.solve(b.imag)
 return U
def stretch(R,Z):
 "largest and smallest stretch of each triangle, flat R to laid out Z, and whether it is turned over"
 a=R[:,1]-R[:,0];b=R[:,2]-R[:,0];c=Z[:,1]-Z[:,0];d=Z[:,2]-Z[:,0];D=np.maximum((a.conj()*b).imag,1e-14)
 # the map takes z to p z + q conj(z)
 p=(c*b.conj()-d*a.conj())/(a*b.conj()-b*a.conj()+0j);q=(c*b-d*a)/(a.conj()*b-b.conj()*a+0j);s,t=np.abs(p),np.abs(q);return s+t,np.abs(s-t),s<t
def hull(P):
 "convex hull of complex points, list"
 P=sorted(set(P),key=lambda z:(z.real,z.imag))
 if len(P)<3:return P
 def half(Q):
  h=[]
  for p in Q:
   while len(h)>1 and ((h[-1]-h[-2]).conjugate()*(p-h[-1])).imag<=0:h.pop()
   h.append(p)
  return h[:-1]
 return half(P)+half(P[::-1])
def size(h):
 "area and way round of a hull"
 a=l=0.;n=len(h)
 for i in range(n):p,q=h[i],h[(i+1)%n];a+=(p.conjugate()*q).imag;l+=abs(q-p)
 return abs(a)/2,l
