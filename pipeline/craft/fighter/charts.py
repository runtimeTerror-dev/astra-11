# Lays every piece out flat, in as few and as compact parts as it can. sh p.sh charts.py [jobs]
# Reads uv/geo.npz (dump.py) and uv/need.npz (need.py: points a metre for each triangle, 0: never seen). Writes uv/charts.npz: for each triangle its chart, for each corner its place in metres.
import low,sys,json,time,math,numpy as np
from flat import *
from scipy.sparse.csgraph import dijkstra
from multiprocessing import Pool
DBG='debug' in sys.argv;SMOOTH=24.;WIDE=2600        # degrees between triangles of one surface; points, the longest a chart may be
def near(z):return z
def flatten(tris,P,T,op,fold,N,ar,R,seen,Z,out):
 "one smooth patch: adds units (lists of triangles) to out and their places to Z"
 n=(N[tris]*ar[tris,None]).sum(0);l=np.linalg.norm(n);n=n/max(l,1e-14)
 def onto(ts,n):
  u=np.cross((0,0,1.) if abs(n[2])<.9 else (1.,0,0),n);u/=np.linalg.norm(u);v=np.cross(n,u);q=P[ts]-P[ts[0],0];return q@u+1j*(q@v)
 if len(tris)==1:Z[tris]=R[tris];out.append(tris);return
 if l>0 and (N[tris]@n).min()>.99995:Z[tris]=onto(tris,n);out.append(tris);return
 ins=set(tris.tolist());h=(3*tris[:,None]+np.arange(3)).ravel();o=op[h];paired=np.array([x>=0 and x//3 in ins for x in o.tolist()]);t=T[tris];r=R[tris]
 # how much it is curved both ways: what is missing to the full circle round its inner points
 a=np.roll(r,-1,1)-r;b=np.roll(r,-2,1)-r;ang=np.abs(np.angle(b/np.where(np.abs(a)<1e-12,1e-12,a)));vs,inv=np.unique(t,return_inverse=True);inv=inv.reshape(-1,3);S=np.bincount(inv.ravel(),ang.ravel(),len(vs));edge=np.zeros(len(vs),bool);ab=np.stack([inv,np.roll(inv,-1,1)],2).reshape(-1,2);edge[ab[~paired].ravel()]=True;K=np.abs(2*math.pi-S[~edge]).sum()
 if K<.30:
  left=ins
  while left:
   L=np.fromiter(left,int);s=int(L[np.argmax(ar[L]*(1+4*seen[L]))]);g=grow(None,op,R,s,left)
   # what does not fit together: the sheet closes up on itself with an error, or runs over itself
   q=np.fromiter(g.keys(),int);Z[q]=np.array(list(g.values()));out.append(q);left=left-set(g)
  return
 left=np.ones(len(tris),bool);at={x:i for i,x in enumerate(tris.tolist())}
 while left.any():
  L=np.nonzero(left)[0];s=L[np.argmax(ar[tris[L]]*(1+4*seen[tris[L]]))];m=N[tris[s]]*ar[tris[s]];got={int(tris[s])};ring=[int(tris[s])];left[s]=False
  for _ in range(2):                 # once to find the middle, once more about it
   while ring:
    nxt=[];c=m/np.linalg.norm(m)
    for x in ring:
     for e in range(3):
      y=op[3*x+e]//3 if op[3*x+e]>=0 else -1
      if y>=0 and y in at and left[at[y]] and N[y]@c>.62:left[at[y]]=False;got.add(y);nxt.append(y);m=m+N[y]*ar[y]
    ring=nxt
   ring=list(got)
  q=np.fromiter(got,int);c=m/np.linalg.norm(m);bad=N[q]@c<.35;left[[at[x] for x in q[bad].tolist()]]=True;q=q[~bad]
  if not len(q):q=np.array([tris[s]]);left[s]=False;c=N[tris[s]]
  # keep only what hangs together
  I=set(q.tolist());h=[(x,op[3*x+e]//3) for x in I for e in range(3) if op[3*x+e]>=0 and op[3*x+e]//3 in I];k={x:i for i,x in enumerate(q.tolist())}
  if h:
   E=np.array([(k[x],k[y]) for x,y in h]);c_,lab=connected_components(coo_matrix((np.ones(len(E)),(E[:,0],E[:,1])),(len(q),len(q))),False)
   if c_>1:b=np.argmax(np.bincount(lab,ar[q]));left[[at[x] for x in q[lab!=b].tolist()]]=True;q=q[lab==b]
  Z[q]=onto(q,c);v,i=np.unique(T[q],return_inverse=True);i=i.reshape(-1,3);U=np.zeros(len(v),complex);U[i]=Z[q];Z[q]=arap(i,R[q],U,20)[i];out.append(q)
FAN=np.exp(-1j*np.arange(48)*math.pi/24)
def bend(L,Tl,Z,zb,s,w):
 "lays a strip along the side it shares with a chart, point for point. zb: its corners, already turned to lie near"
 nxt={};a={};b={}
 for x,y in L:
  t,e=divmod(x,3);u,f=divmod(y,3);p,q=Tl[t][e],Tl[t][(e+1)%3];nxt[p]=q;a.setdefault(p,Z[t,e]);a.setdefault(q,Z[t,(e+1)%3]);b.setdefault(p,Z[u,(f+1)%3]);b.setdefault(q,Z[u,f])
 if len(nxt)!=len(L):return None
 st=[p for p in nxt if p not in set(nxt.values())]
 if len(st)>1:return None
 p=st[0] if st else next(iter(nxt));c=[p]
 while p in nxt and len(c)<=len(L):p=nxt[p];c.append(p)
 if len(c)!=len(L)+1:return None
 a=np.array([a[p] for p in c]);b=np.array([b[p] for p in c]);ea,eb=np.diff(a),np.diff(b)
 if (np.abs(ea)<1e-9).any() or (np.abs(eb)<1e-9).any() or (np.abs(np.abs(ea)/np.abs(eb)-1)>.35).any():return None
 return _bend(a,s*b+w,ea,s*eb,zb)
def _bend(a,b,ea,eb,zb):
 sh=zb.shape;z=zb.ravel();ua,ub=ea/np.abs(ea),eb/np.abs(eb)
 def nor(u):v=np.empty(len(u)+1,complex);v[1:-1]=u[1:]+u[:-1];v[0]=u[0];v[-1]=u[-1];return v/np.maximum(np.abs(v),1e-9)
 na=nor(ua);t=((z[:,None]-b[:-1])*eb.conj()).real/np.abs(eb)**2;k=np.clip(t,0,1);D=np.abs(z[:,None]-(b[:-1]+k*eb));j=D.argmin(1);i=np.arange(len(z));tt=t[i,j];tt=np.where((j==0)&(tt<0),tt,np.where((j==len(eb)-1)&(tt>1),tt,np.clip(tt,0,1)));h=np.where((tt==0)|(tt==1),D[i,j]*np.sign(((z-b[j])*ub[j].conj()).imag),((z-b[j])*ub[j].conj()).imag);f=np.clip(tt,0,1);n=na[j]*(1-f)+na[j+1]*f;n/=np.maximum(np.abs(n),1e-9);return (a[j]+tt*ea[j]+1j*n*h).reshape(sh)
def straight(z,t):
 """A thin strip that runs in a bow or a ring, laid out straight. z: corners m x 3, t: their numbers. None when it is not such a thing"""
 a=t.ravel();b=np.roll(t,-1,1).ravel();n=int(t.max())+1;k=np.minimum(a,b)*n+np.maximum(a,b);u,inv,c=np.unique(k,return_inverse=True,return_counts=True);rim=c[inv]==1;nxt={}
 for p,q in zip(a[rim].tolist(),b[rim].tolist()):
  if p in nxt:return None
  nxt[p]=q
 at=np.zeros(n,complex);at[a]=z.ravel();loops=[];left=dict(nxt)
 while left:
  p=next(iter(left));L=[p];q=left.pop(p)
  while q!=p:
   L.append(q)
   if q not in left:return None
   q=left.pop(q)
  loops.append(L)
 if len(loops)==1:
  L=loops[0];P=at[L];W=coo_matrix((np.abs(at[a]-at[b])+1e-9,(a,b)),(n,n)).tocsr();p0=L[0]
  for _ in range(2):d=dijkstra(W,False,p0);p1=p0;p0=max(L,key=lambda i:d[i])
  i,j=L.index(p0),L.index(p1);way=[L[(i+k)%len(L)] for k in range((j-i)%len(L)+1)];other=[L[(j+k)%len(L)] for k in range((i-j)%len(L)+1)];ln=lambda w:np.abs(np.diff(at[w])).sum()
  if ln(other)>ln(way):way=other
  closed=False
 elif len(loops)==2:way=max(loops,key=lambda L:np.abs(at[L]-at[np.roll(L,-1)]).sum());way=way+[way[0]];closed=True
 else:return None
 B=at[way];e=np.diff(B);l=np.abs(e)
 if (l<1e-9).any() or len(B)<3:return None
 cum=np.r_[0,np.cumsum(l)];q=z.ravel();j=np.empty(len(q),int);f=np.empty(len(q));D=np.empty(len(q))
 for s in range(0,len(q),2000):x=q[s:s+2000,None];k=((x-B[:-1])*e.conj()).real/l**2;k_=np.clip(k,0,1);d=np.abs(x-(B[:-1]+k_*e));m=d.argmin(1);i=np.arange(len(m));j[s:s+2000]=m;f[s:s+2000]=k[i,m];D[s:s+2000]=d[i,m]
 ends=(~((j==0)&(f<0)))&(~((j==len(l)-1)&(f>1)));f=np.where(ends|closed,np.clip(f,0,1),f);x=((q-B[j])*(e[j]/l[j]).conj()).imag;h=np.where((f==0)|(f==1),D*np.sign(x+1e-15),x);S=(cum[j]+f*l[j]).reshape(-1,3)
 if closed:T=cum[-1];S=S-T*np.round((S-S[:,:1])/T)
 return S+1j*h.reshape(-1,3)
class Chart:
 __slots__=('u','A','h','d','W','P')
def cost(A,h,d):
 a,l=size(h);return (.45*A+.55*a)*d*d+4*l*d+60
def piece(job):
 i0,P,need,seen=job;m=len(P);P=P.astype(float);T,op,fold,N,ar,X=topo(P);R=local(P);show=need>0;Z=np.zeros((m,3),complex);t0=time.time()
 h=np.nonzero((op>np.arange(3*m)))[0];o=op[h];both=show[h//3]&show[o//3];sm=both&(fold[h]<SMOOTH);cc=lambda k:connected_components(coo_matrix((np.ones(k.sum()),(h[k]//3,o[k]//3)),(m,m)),False)[1]
 # what is well seen and what hardly lies apart where that saves room: the hidden half of an overlapping plate
 l0=cc(sm);o_=np.lexsort((need,l0));w=np.cumsum(ar[o_]);first=np.r_[0,np.nonzero(np.diff(l0[o_]))[0]+1];last=np.r_[first[1:],m]-1;base=np.r_[0.,w][first];at=np.searchsorted(w,base+.85*(w[last]-base));c=(need>=.60*need[o_][np.minimum(at,m-1)][l0])&show
 for _ in range(2):q=sm&(c[h//3]!=c[o//3]);c[h[q]//3]=True;c[o[q]//3]=True
 for _ in range(2):
  l=cc(sm&(c[h//3]==c[o//3]));px=np.bincount(l,ar*np.where(show,450.**2,0),l.max()+1);small=(px[l]<3000)&show;q=sm&(c[h//3]!=c[o//3]);touch=np.zeros(m,bool);touch[h[q]//3]=True;touch[o[q]//3]=True;tl=np.zeros(l.max()+1,bool);tl[l[touch]]=True;c=np.where(small&tl[l],~c,c)
 lab=cc(sm&(c[h//3]==c[o//3]));units=[];order=np.argsort(lab,kind='stable');s=np.r_[0,np.nonzero(np.diff(lab[order]))[0]+1,m]
 for a,b in zip(s[:-1],s[1:]):
  t=np.sort(order[a:b])
  if show[t[0]]:flatten(t,P,T,op,fold,N,ar,R,seen,Z,units)
 unit=np.full(m,-1);C=[];own=[]
 for i,t in enumerate(units):
  unit[t]=i;k=Chart();k.u=[i];k.A=float(ar[t].sum());o_=np.argsort(need[t]);w=np.cumsum(ar[t][o_]);k.d=float(need[t][o_[min(len(t)-1,np.searchsorted(w,.85*w[-1]))]]);z=Z[t].ravel()
  if len(z)>60:                      # corners that can be on the hull: farthest in 32 ways
   D=np.exp(1j*np.arange(48)*math.pi/24);z=z[np.unique(np.argmax((z[:,None]*D.conj()).real,0))]
  k.h=hull(z.tolist());C.append(k);own.append(k.d)
 # runs of sides between units, the longest first
 h=np.nonzero((op>np.arange(3*m)))[0];o=op[h];q=(unit[h//3]>=0)&(unit[o//3]>=0)&(unit[h//3]!=unit[o//3]);h,o=h[q],o[q];sw=unit[h//3]>unit[o//3];h,o=np.where(sw,o,h),np.where(sw,h,o);runs=[]
 if len(h):
  key=unit[h//3]*len(units)+unit[o//3];s=np.argsort(key,kind='stable');h,o,key=h[s],o[s],key[s];st=np.r_[0,np.nonzero(np.diff(key))[0]+1,len(h)];Tl=T.tolist()
  for a,b in zip(st[:-1],st[1:]):
   parts=[]
   for x,y in zip(h[a:b].tolist(),o[a:b].tolist()):
    t,e=divmod(x,3);v={Tl[t][e],Tl[t][(e+1)%3]};hit=[p for p in parts if p[0]&v];new=(set(v),[(x,y)])
    for p in hit:parts.remove(p);new=(new[0]|p[0],new[1]+p[1])
    parts.append(new)
   for v,L in parts:l=sum(abs(R[x//3][(x%3+1)%3]-R[x//3][x%3]) for x,_ in L);runs.append((l*max(C[unit[L[0][0]//3]].d,C[unit[L[0][1]//3]].d),L))
 runs.sort(key=lambda r:-r[0]);top=list(range(len(units)));glued=[]
 def find(i):
  while top[i]!=i:top[i]=top[top[i]];i=top[i]
  return i
 cell={}
 def mask(c,k):
  "cells the chart covers, at its own density"
  if c in cell:return cell[c]
  t=np.concatenate([units[i] for i in k.u]);g=k.d if k.A*k.d**2<4e5 else math.sqrt(4e5/k.A);z=Z[t]*g;S=set()
  for _,x,y,_w in raster(np.stack([z.real,z.imag],2)):S.update((x*1000003+y).tolist())
  cell[c]=(g,S);return cell[c]
 for l,L in runs:
  a,b=find(unit[L[0][0]//3]),find(unit[L[0][1]//3])
  if a==b:continue
  A,B=C[a],C[b];na=sum(len(units[i]) for i in A.u);nb=sum(len(units[i]) for i in B.u)
  if na<nb:a,b,A,B=b,a,B,A;L=[(y,x) for x,y in L]
  pa=[];pb=[]
  for x,y in L[:400]:
   t,e=divmod(x,3);u,f=divmod(y,3);pa+=[Z[t,e],Z[t,(e+1)%3]];pb+=[Z[u,(f+1)%3],Z[u,f]]
  pa,pb=np.array(pa),np.array(pb);ca,cb=pa.mean(),pb.mean();s=((pa-ca)*(pb-cb).conj()).sum()
  if abs(s)<1e-14:continue
  s/=abs(s);off=np.abs(s*(pb-cb)+ca-pa).max();long=np.abs(pa-pa[0]).max();xa,xb=A.A*A.d**2,B.A*B.d**2;d=A.d if xa>3*xb else B.d if xb>3*xa else max(A.d,B.d)
  w=ca-s*cb;tb=np.concatenate([units[i] for i in B.u]);zb=s*Z[tb]+w;hb=[s*z+w for z in B.h]
  if off*d>.35:
   # a narrow strip along a curved side is bent to follow it
   wide=B.A/max(sum(abs(pa[2*i+1]-pa[2*i]) for i in range(len(pa)//2)),1e-9)
   if DBG:print('run %.0f points, off %.1f points, wide %.3f, areas %.4f %.4f'%(l,off*d,wide,A.A,B.A))
   if wide>.075 or len(L)>400:
    if off*d>.8 and off>.10*long:continue
   else:
    q=bend(L,Tl,Z,zb,s,w)
    if DBG and q is None:print('   no single line, %d sides'%len(L))
    if q is None:
     if off*d>.8 and off>.10*long:continue
    else:
     s1,s2,turned=stretch(R[tb],q);u=ar[tb];bad=(s1>1.35)|(s2<.68)|turned
     if DBG:print('   bent, badly stretched %.3f of it, %.2f %.2f'%((u*bad).sum()/u.sum(),s1.max(),s2.min()))
     if (u*bad).sum()>.12*u.sum() and wide*d>3.5:
      if off*d>.8 and off>.10*long:continue
     else:zb=q;x=q.ravel();hb=hull(x[np.unique(np.argmax((x[:,None]*FAN).real,0))].tolist() if len(x)>60 else x.tolist())
  H=hull(A.h+hb)
  if cost(A.A+B.A,H,d)>1.03*(cost(A.A,A.h,A.d)+cost(B.A,B.h,B.d)):
   if DBG and l>100:print('   run %.0f: dearer, %.0f against %.0f + %.0f'%(l,cost(A.A+B.A,H,d),cost(A.A,A.h,A.d),cost(B.A,B.h,B.d)))
   continue
  z=np.array(H);z=z[:,None]-z
  if np.abs(z).max()*d>WIDE:continue
  g,S=mask(a,A);over=n=0;add=[]
  q=zb*g
  for _,x,y,_w in raster(np.stack([q.real,q.imag],2)):k=(x*1000003+y).tolist();add+=k
  n=len(add);over=sum(1 for k in add if k in S) if n<4000 else len(S.intersection(add))
  if over>2+.012*n+.04*l:
   if DBG and l>100:print('   run %.0f: runs over %d of %d'%(l,over,n))
   continue
  Z[tb]=zb;S.update(add);cell.pop(b,None);A.u+=B.u;A.A+=B.A;A.h=H;top[b]=a
  if d!=A.d:A.d=d;cell.pop(a,None)
 ud=np.zeros(m,np.float32)
 for t,k in zip(units,own):ud[t]=k
 chart=np.full(m,-1);res=[];n=0;worst=0.;rep=bow=0
 for c in sorted({find(i) for i in range(len(units))}):
  k=C[c];t=np.concatenate([units[i] for i in k.u]);I=np.zeros(m,bool);I[t]=True;d=k.d
  # corners that meet are one, where they lie close enough
  hs=(3*t[:,None]+np.arange(3)).ravel();os=op[hs];q=(os>hs);hs,os=hs[q],os[q];q=I[os//3];hs,os=hs[q],os[q];z=Z.ravel();e=lambda h:h-h%3+(h%3+1)%3;len_=np.abs(z[hs]-z[e(hs)]);tol=np.maximum(1.5/d,.30*len_);ok=(np.abs(z[hs]-z[e(os)])<tol)&(np.abs(z[e(hs)]-z[os])<tol);hs,os=hs[ok],os[ok]
  ci=np.full(3*m,-1);cor=(3*t[:,None]+np.arange(3)).ravel();ci[cor]=np.arange(len(cor));nc,l=connected_components(coo_matrix((np.ones(2*len(hs)),(np.r_[ci[hs],ci[e(hs)]],np.r_[ci[e(os)],ci[os]])),(len(cor),len(cor))),False);U=(np.bincount(l,z[cor].real,nc)+1j*np.bincount(l,z[cor].imag,nc))/np.bincount(l,minlength=nc);miss=np.abs(U[l]-z[cor]).max()*d;Tl=l.reshape(-1,3)
  if miss>.05:
   U=arap(Tl,R[t],U,16)
   s1,s2,turned=stretch(R[t],U[Tl]);bad=turned&(ar[t]*d*d>.5)
   if bad.any():rep+=1;U=None                   # rather a small step at a side than a face turned over
  if U is not None:Z[t]=U[Tl]
  s1,s2,turned=stretch(R[t],Z[t]);w=ar[t]*d*d;av=float(np.average(np.maximum(s1,1/np.maximum(s2,.05)),weights=w));worst=max(worst,av)
  if DBG and av>1.25:print('stretched %.2f: %d triangles, %.5f m2, density %.0f, units %d, middle %s'%(av,len(t),ar[t].sum(),d,len(k.u),P[t].mean((0,1)).round(3)))
  # a thin strip that runs in a bow takes a large box and hardly fills it: it is laid out straight
  z=Z[t];per=np.abs(z-np.roll(z,-1,1)).sum()
  hu=hull(z.ravel()[np.unique(np.argmax((z.ravel()[:,None]*FAN).real,0))].tolist());ha,hl=size(hu)
  if ar[t].sum()<.5*ha and ha*d*d>1500:
   w=straight(z,Tl)
   if w is not None:
    s1,s2,turned=stretch(R[t],w);u=ar[t];bad=(s1>1.4)|(s2<.65)|turned
    if (u*bad).sum()<.06*u.sum():Z[t]=w;bow+=1
  # lay it square: the smallest box round it
  z=Z[t];D=hull(z.ravel()[np.unique(np.argmax((z.ravel()[:,None]*np.exp(-1j*np.arange(180)*math.pi/90)).real,0))].tolist());best=None
  for i in range(len(D)):
   v=D[(i+1)%len(D)]-D[i]
   if abs(v)<1e-9:continue
   r=v.conjugate()/abs(v);x=[p*r for p in D];w_=max(p.real for p in x)-min(p.real for p in x);h_=max(p.imag for p in x)-min(p.imag for p in x)
   if best is None or w_*h_<best[0]:best=(w_*h_,r)
  z=z*best[1] if best else z;z=z-(z.real.min()+1j*z.imag.min())
  if z.real.max()<z.imag.max():z=z*1j;z=z-(z.real.min()+1j*z.imag.min())
  Z[t]=z;chart[t]=n;n+=1;w=ar[t];res.append((d,float(w.sum()),float(z.real.max()),float(z.imag.max()),float((w*(seen[t]>0)).sum()/w.sum())))
 return i0,chart,np.stack([Z.real,Z.imag],2).astype(np.float32),res,ud,(m,len(units),n,worst,rep,bow,time.time()-t0)
if __name__=='__main__':
 G=np.load('uv/geo.npz');I=json.loads(str(G['info']));V,F=G['V'],G['F'];Q=np.load('uv/need.npz');need,seen=Q['need'],Q['seen'];t0=time.time();only=sys.argv[2].split(',') if len(sys.argv)>2 else None;J=[]
 for i,o in enumerate(I['objects']):
  a,b=o['f'];n=need[a:b]
  if (n>0).any() and (only is None or any(x in o['name'] for x in only)):J.append((i,V[F[a:b]],n,seen[a:b]))
 J.sort(key=lambda j:-len(j[1]));chart=np.full(len(F),-1);uv=np.zeros((len(F),3,2),np.float32);D=[];st=[];UD=np.zeros(len(F),np.float32)
 with Pool(int(sys.argv[1]) if len(sys.argv)>1 else 5) as p:
  for i,c,z,res,u,s in p.imap(piece,J,1):                # in order, so that the numbers of the charts are the same every time
   a,b=I['objects'][i]['f'];chart[a:b]=np.where(c>=0,c+len(D),-1);uv[a:b]=z;UD[a:b]=u;D+=[(i,)+r for r in res];st.append((I['objects'][i]['name'],)+s)
 np.savez_compressed('uv/charts.npz',unit=UD,chart=chart,uv=uv,charts=np.array(D));D=np.array(D);print('%d pieces, %d charts, %d of them straightened, %.0f s'%(len(J),len(D),sum(s[-2] for s in st),time.time()-t0))
 for s in sorted(st,key=lambda s:-s[-1])[:12]:print('%-34s %6d triangles %5d units %4d charts, mean stretch at worst %.2f, %d not relaxed, %d straightened, %.1f s'%s)
 for s in sorted(st,key=lambda s:-s[4])[:6]:print('  stretched:',s[0],round(s[4],3))
