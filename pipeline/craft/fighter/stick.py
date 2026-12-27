# Where bolts, stencils and prints lie on the sheets: each is set down on the skin it sits on. sh p.sh stick.py
# Reads uv/geo.npz and uv/laid.npz. Writes uv/stuck.npz: for each fine triangle its sheet, its chart, its corners (0 to 1) and whether it looks outward; for each bolt its middle and radius.
import low,sys,json,time,numpy as np
from flat import topo
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
G=np.load('uv/geo.npz');I=json.loads(str(G['info']));V,F,K=G['V'].astype(float),G['F'],G['K'];O=I['objects'];looks=I['looks'];L=np.load('uv/laid.npz');uv,sheet,chart=L['uv'].astype(float),L['sheet'],L['chart'];at={o['name']:i for i,o in enumerate(O)};t0=time.time()
UV=np.zeros((len(F),3,2),np.float32);H=np.zeros(len(F),np.float32);S=np.zeros(len(F),np.int8);C=np.full(len(F),-1);W=np.zeros(len(F),bool);bolts=[];lost=0;gap=[]
def nearest(q,A,e1,e2,n):
 "for points q: the closest of the triangles, as distance (points x triangles)"
 d=q[:,None]-A[None];a=(e1*e1).sum(1);b=(e1*e2).sum(1);c=(e2*e2).sum(1);p=np.einsum('ijk,jk->ij',d,e1);r=np.einsum('ijk,jk->ij',d,e2);D=np.maximum(a*c-b*b,1e-18);u=(c*p-b*r)/D;v=(a*r-b*p)/D;h=np.einsum('ijk,jk->ij',d,n)
 # how far outside of the triangle, in its own plane
 cu=np.clip(u,0,1);cv=np.clip(v,0,1);s=cu+cv;k=np.where(s>1,1/np.maximum(s,1e-9),1.);cu,cv=cu*k,cv*k;o=(u-cu)[...,None]*e1+(v-cv)[...,None]*e2;return np.sqrt((o*o).sum(2)+h*h),u,v,h
for f in O:
 if not f['p'].get('fine'):continue
 b=O[at[f['p']['on']]];a0,a1=b['f'];ok=np.nonzero(sheet[a0:a1]>0)[0]+a0;P=V[F[ok]];A=P[:,0];e1,e2=P[:,1]-A,P[:,2]-A;n=np.cross(e1,e2);n/=np.maximum(np.linalg.norm(n,axis=1),1e-14)[:,None];U=uv[ok]
 s,e=f['f'];Q=V[F[s:e]];T,op,fold,N,ar,X=topo(Q);m=e-s;h=np.nonzero(op>=0)[0];nc,lab=connected_components(coo_matrix((np.ones(len(h)),(h//3,op[h]//3)),(m,m)),False);order=np.argsort(lab,kind='stable');st=np.searchsorted(lab[order],np.arange(nc+1))
 for c in range(nc):
  t=order[st[c]:st[c+1]];vs,inv=np.unique(T[t],return_inverse=True);inv=inv.reshape(-1,3);q=X[vs];mid=(q.max(0)+q.min(0))/2;r=np.linalg.norm(q.max(0)-q.min(0))/2
  near=np.nonzero(((P.min(1)<=mid+r+.03)&(P.max(1)>=mid-r-.03)).all(1))[0]
  if not len(near):lost+=1;continue
  nn=(N[t]*ar[t,None]).sum(0)
  if len(near)*len(q)>400000:near=near[np.argsort(np.linalg.norm(P[near].mean(1)-mid,axis=1))[:3000]]
  d,u,v,hh=nearest(np.vstack([mid[None],q]),A[near],e1[near],e2[near],n[near])
  # it stands on what looks up at it: not on the far side of a thin plate, nor on a side wall
  d=np.where(hh<-.012,9.,d);j=np.argmin(d,1)
  if d[np.arange(len(j)),j].min()>.05:lost+=1;continue
  ch,cn=np.unique(chart[ok[near[j]]],return_counts=True);cb=ch[np.argmax(cn)];sel=chart[ok[near]]==cb;d2=np.where(sel,d,9.);j=np.argmin(d2,1);i=np.arange(len(j));g=near[j];w1,w2=u[i,j],v[i,j];z=U[g,0]+(U[g,1]-U[g,0])*w1[:,None]+(U[g,2]-U[g,0])*w2[:,None]
  g0=g[1:][inv];H[t+s]=hh[1:][i[:-1],j[1:]][inv].max(1);up=(N[t]*n[g0[:,0]]).sum(1)>.12;f3=t+s;UV[f3]=z[1:][inv];S[f3]=sheet[ok[g[0]]];C[f3]=cb;W[f3]=up;gap.append(float(d2[0,j[0]]))
  if looks[K[f3[0]]]=='worn' and r<.03:bolts.append((sheet[ok[g[0]]],cb,z[0,0],z[0,1],r,*mid))
print('%.0f s, %d bolts, %d solids found no skin, distance of the middles: half within %.4f m, all within %.4f'%(time.time()-t0,len(bolts),lost,np.median(gap),max(gap)));q=np.array([o['p'].get('fine',0)==1 for o in O]);np.savez_compressed('uv/stuck.npz',uv=UV,sheet=S,chart=C,up=W,high=H,bolts=np.array(bolts))
