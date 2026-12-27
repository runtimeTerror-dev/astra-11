# The check of the layout: do two charts lie on one another, how far apart are they, is anything outside the sheet, stretched or empty, are letters mirrored. sh p.sh layout.py
import low,numpy as np
from atlas import Atlas
from flat import raster
from scipy.ndimage import distance_transform_edt
R=4096;A=Atlas();P=A.V[A.F].astype(float);ar=np.linalg.norm(np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]),axis=1)/2;names=[o['name'] for o in A.O];seen=np.load('uv/need.npz')['seen'];bad=0
def line(ok,*x):
 global bad
 bad+=not ok;print('   ' if ok else ' X ',*x,flush=True)
for s in(1,2):
 t=np.nonzero(A.main&(A.sheet==s))[0];U=A.uv[t].astype(float);ch=A.chart[t].astype(np.int64);print('sheet',s,len(t),'triangles,',len(np.unique(ch)),'charts,',len(np.unique(A.obj[t])),'pieces')
 line(U.min()>=0 and U.max()<=1,'from %.4f to %.4f of the sheet'%(U.min(),U.max()))
 at=[];own=[]
 for a,x,y,_ in raster(U*R,R,R):at.append(y*R+x);own.append(ch[a])
 at=np.concatenate(at);own=np.concatenate(own);k=np.unique(at*200000+own);pt=k//200000;q=pt[1:]==pt[:-1];both=int(q.sum());pair=sorted({(int(a),int(b)) for a,b in zip(k[:-1][q]%200000,k[1:][q]%200000)})
 line(both==0,both,'points lie on two charts',[(names[A.owner[a]],names[A.owner[b]]) for a,b in pair[:5]])
 own_=np.full(R*R,-1,np.int32);own_[pt]=k%200000;own_=own_.reshape(R,R);line(True,'%.3f of the sheet is used'%(own_>=0).mean())
 # how near two charts come: by the number of points between them
 near={}
 for dx in range(0,6):
  for dy in range(-5,6):
   if dx==0 and dy<=0:continue
   a=own_[max(0,-dy):R-max(0,dy),:R-dx];b=own_[max(0,dy):R+min(0,dy),dx:];c=int(((a>=0)&(b>=0)&(a!=b)).sum())
   if c:d=(dx*dx+dy*dy)**.5;near[d]=near.get(d,0)+c
 d=sorted(near);line(not d or d[0]>=2.,'nearest two charts: %s'%(', '.join('%.1f points in %d places'%(x,near[x]) for x in d[:4]) if d else 'more than 5 points'))
 a2=np.abs((U[:,1,0]-U[:,0,0])*(U[:,2,1]-U[:,0,1])-(U[:,1,1]-U[:,0,1])*(U[:,2,0]-U[:,0,0]))/2*R*R;D=np.sqrt(a2/np.maximum(ar[t],1e-12));w=ar[t]/ar[t].sum();o=np.argsort(D);c=np.cumsum(w[o]);print('    points a metre: a tenth of the area below %.0f, half %.0f, a tenth above %.0f'%tuple(D[o][np.searchsorted(c,x)] for x in(.1,.5,.9)))
 # narrow ends of strips that were laid down to a line: they take the colour of the edge they hang on. Nobody sees it as long as they are small
 flat=(a2<1e-6)&(ar[t]>1e-6);q=t[flat];w=q[seen[q]];big=max((ar[i],names[A.obj[i]]) for i in w) if len(w) else (0,'');line(big[0]<5e-4,'%d triangles without room on the sheet, %d of them can be seen, %.0f cm2 in all, the largest %.1f cm2 (%s)'%(len(q),len(w),ar[w].sum()*1e4,big[0]*1e4,big[1]))
 # stretch: longest against shortest way over the same metre
 e1,e2=P[t][:,1]-P[t][:,0],P[t][:,2]-P[t][:,0];n=np.cross(e1,e2);n/=np.maximum(np.linalg.norm(n,axis=1),1e-14)[:,None];X=e1/np.maximum(np.linalg.norm(e1,axis=1),1e-14)[:,None];Y=np.cross(n,X);M=np.stack([np.stack([(e1*X).sum(1),(e2*X).sum(1)],1),np.stack([(e1*Y).sum(1),(e2*Y).sum(1)],1)],1);W=np.stack([U[:,1]-U[:,0],U[:,2]-U[:,0]],2)*R;big=(ar[t]>1e-7)&(a2>1e-6);J=W[big]@np.linalg.inv(M[big]);v=np.linalg.svd(J,compute_uv=False);k=v[:,0]/np.maximum(v[:,1],1e-9);wb=ar[t][big]/ar[t][big].sum();line((wb*(k>2)).sum()<.05,'stretched more than 1.5 times: %.3f of the area, more than twice: %.3f'%((wb*(k>1.5)).sum(),(wb*(k>2)).sum()))
# letters on charts that more than one piece uses would come out mirrored on the copy
base=(~A.fine)&(A.chart>=0);users={}
for c,o in set(zip(A.chart[base].tolist(),A.obj[base].tolist())):users.setdefault(c,set()).add(o)
pr=np.nonzero(A.print)[0];L={}
for c in np.unique(A.chart[pr]):
 if len(users.get(int(c),()))>1:
  for l in {A.looks[k] for k in np.unique(A.K[pr][A.chart[pr]==c])}:L.setdefault(l,set()).update(names[o] for o in users[int(c)])
line(set(L)<={'stencil mark','stencil dark'},'marks on charts that several pieces share, they have to read the same mirrored (chevrons and triangles do):',{k:len(v) for k,v in L.items()} or 'none');print('%d mistakes'%bad)
