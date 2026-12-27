# Puts the sheets together from what bake.py wrote into uv/bk. sh p.sh sheets.py open 1|2    then    sheets.py make 1|2 [0..3]    then    sheets.py join 1|2
#  open: how open a place is, as it lies in the whole craft where one sees it, without the skin over it where one does not. Writes own_*.npy (for bake.py look) and air_*.npy
#  make: a quarter at twice its size, bolts and prints over the skin, normals turned into slopes, then halved
#  join: baked/<sheet>_base.png, _orm.png, _bump.png
import low,sys,time,os,numpy as np
from flat import raster,topo
from atlas import Atlas
from PIL import Image
from scipy.ndimage import distance_transform_edt,gaussian_filter
R=int(os.environ.get('SIZE','4096'));OUT=os.environ.get('OUT','baked');BK=os.environ.get('BK','uv/bk/');NAME={1:'hull',2:'works'};T0=time.time();say=lambda *x:print('%5.1f s'%(time.time()-T0),*x,flush=True)
def cells(A,t,n,k=1.,off=(0,0)):
 "for each point the triangle of t it lies in, and where in it. Points just outside are taken from the nearest triangle"
 tid=np.full((n,n),-1,np.int32);w=np.zeros((n,n,3),np.float32);T=A.uv[t].astype(float)*n*k-np.array(off,float)*n
 for g in(1.,0.):
  for a,x,y,b in raster(T,n,n,grow=g):tid[y,x]=a;w[y,x]=b
 return tid,w
def calm(a,on,r=.9):
 "takes the grain of the few rays out, only among neighbours that were baked"
 w=np.maximum(gaussian_filter(on.astype(np.float32),r),1e-6)
 return np.stack([gaussian_filter(np.where(on,a[...,i],0.),r)/w for i in range(a.shape[2])],2)
def pad(on):return distance_transform_edt(~on,return_distances=False,return_indices=True)
def opened(s):
 A=Atlas();N=np.load('uv/need.npz');seen=N['seen'].copy()
 # what is seen of a copy with a place of its own is what is seen of its master
 for i,j in enumerate(A.like):
  if i!=j:a,b=A.O[i]['f'];c,d=A.O[j]['f'];seen[a:b]=seen[c:d]
 t=np.nonzero(A.main&(A.sheet==s))[0];P=A.V[A.F[t]].astype(float);ar=np.linalg.norm(np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]),axis=1);T,*_=topo(P+A.obj[t][:,None,None]*np.array([0,0,40.]));n=T.max()+1;q=np.repeat(ar,3)
 v=np.bincount(T.ravel(),q*np.repeat(seen[t],3),n)/np.maximum(np.bincount(T.ravel(),q,n),1e-12);vt=v[T];tid,w=cells(A,t,R);on=tid>=0;k=np.zeros((R,R),np.float32);k[on]=(w[on]*vt[tid[on]]).sum(1);k=np.clip(k/.5,0,1);say('visible',k[on].mean())
 a=np.load(BK+'open_whole_%d_main.npy'%s).astype(np.float32);b=np.load(BK+'open_bare_%d_main.npy'%s).astype(np.float32);c=b*(1-k[...,None])+a*k[...,None];ok=a[...,2]>.5;c=calm(c,ok);i=pad(ok);c=c[i[0],i[1]];np.save(BK+'own_%d_main.npy'%s,c[...,1].astype(np.float16));np.save(BK+'air_%d_main.npy'%s,c[...,0].astype(np.float16));say('skin, covered %.3f, open %.3f'%(ok.mean(),c[...,0][ok].mean()))
 # bolts and prints go with the chart they lie on
 nc=len(A.owner);ch=A.chart[t];cs=np.bincount(ch,ar*seen[t],nc)/np.maximum(np.bincount(ch,ar,nc),1e-12);f=np.nonzero(A.extra&(A.sheet==s))[0];fid,_=cells(A,f,R);vis=np.zeros((R,R),bool);m=fid>=0;vis[m]=cs[A.chart[f]][fid[m]]>.25;out=c;out[...,2]=0.
 for nm in('bolts',):
  a=np.load(BK+'open_whole_%d_%s.npy'%(s,nm)).astype(np.float32);b=np.load(BK+'open_bare_%d_%s.npy'%(s,nm)).astype(np.float32);q=a[...,2]>.5;out[q]=np.where(vis[...,None],a,b)[q]
 q=out[...,2]>.5;np.save(BK+'own_%d_extra.npy'%s,out[...,1].astype(np.float16));np.save(BK+'air_%d_extra.npy'%s,out[...,0].astype(np.float16));say('bolts cover %.4f'%q.mean())
def unit(v):return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-12)
def make(s,q):
 "a quarter: 2048 points of the finished sheet from 4096"
 A=Atlas();t=np.nonzero(A.main&(A.sheet==s))[0];tid,w=cells(A,t,R,2.,(q%2,q//2));L=lambda nm,k:np.load(BK+'look_%d_%d_%s_%s.npy'%(s,q,nm,k)).astype(np.float32)
 base=L('main','base');rest=L('main','rest');on=rest[...,2]>.2;nor=L('main','normal');eb=L('extra','base');er=L('extra','rest');ex=er[...,2]>.2;en=L('extra','normal');lost=int((on&(tid<0)).sum());on&=tid>=0;ex&=on;
 # a bolt on the seam of a ring has corners at both ends of the strip and would draw a line across the sheet
 f=np.nonzero(A.extra&(A.sheet==s))[0];side=lambda X:np.linalg.norm(X-np.roll(X,-1,1),axis=2).max(1);far=f[side(A.uv[f].astype(float))*4096>1700*side(A.V[A.F[f]].astype(float))];ex&=cells(A,far,R,2.,(q%2,q//2))[0]<0;say('quarter',q,'covered %.3f, bolts and prints %.4f, points without a triangle %d'%(on.mean(),ex.mean(),lost))
 flat=ex&(er[...,2]>.75);solid=ex&~flat;base[ex]=eb[ex];rough,metal=rest[...,0],rest[...,1];rough[ex]=er[ex][:,0];metal[ex]=er[ex][:,1];nor[solid]=en[solid];del eb
 # how open: from the whole sheet, half as fine
 h=R//2;y0,x0=(q//2)*h,(q%2)*h;up=lambda f:np.load(BK+f)[y0:y0+h,x0:x0+h].astype(np.float32).repeat(2,0).repeat(2,1);air=up('air_%d_main.npy'%s);air[solid]=up('air_%d_extra.npy'%s)[solid]
 # glow of the radiators: how open their slits are is what makes them shine, so there the picture says how deep a place lies within ten centimetres
 k=np.array([l.startswith('ember') for l in A.looks])[A.K[t]];e=on&k[np.maximum(tid,0)];g=np.clip((.62-up('own_%d_main.npy'%s)[e])/.57,0,1)*(np.clip((rest[e][:,2]-.25)/.75,0,1) if rest[e][:,2].max(initial=0)>.55 else 1/1.5)
 g*=np.array([1.7 if l.startswith('ember hot') else 1.5 for l in A.looks])[A.K[t]][tid[e]];air[e]=.62-.57*np.minimum(g,1)   # unevenly, as bake.py wrote it into the third channel. 1.5 keeps the mean of what shines as it was without (1.43 to 1.63, measured on sheet 2)
 # the page's own frame: along u and v of the sheet, square to the smooth normal
 P=A.V[A.F[t]].astype(np.float64);UV=A.uv[t].astype(np.float64);e1,e2=P[:,1]-P[:,0],P[:,2]-P[:,0];fn=np.cross(e1,e2);ar2=(fn*fn).sum(1);d1,d2=UV[:,1]-UV[:,0],UV[:,2]-UV[:,0];ok=ar2>1e-22
 a,b,c=(e1*e1).sum(1),(e1*e2).sum(1),(e2*e2).sum(1);D=np.maximum(a*c-b*b,1e-24)[:,None];r1=(c[:,None]*e1-b[:,None]*e2)/D;r2=(a[:,None]*e2-b[:,None]*e1)/D;gu=r1*d1[:,:1]+r2*d2[:,:1];gv=r1*d1[:,1:]+r2*d2[:,1:];fn=fn/np.sqrt(np.maximum(ar2,1e-24))[:,None];C=A.C[t].astype(np.float64)
 S=np.zeros((R,R,2),np.float32);J=np.nonzero(on.ravel())[0];bent=0
 for i in range(0,len(J),2000000):
  j=J[i:i+2000000];g=tid.ravel()[j];ww=w.reshape(-1,3)[j].astype(np.float64);Ng=unit((ww[...,None]*C[g]).sum(1));n=fn[g];sd=np.sign((n*Ng).sum(1,keepdims=True)+1e-12);nn=n*sd;den=np.maximum((nn*Ng).sum(1,keepdims=True),.05);X=gu[g]-nn*((gu[g]*Ng).sum(1,keepdims=True)/den);X=unit(X);Y=np.cross(Ng,X);Y=Y*np.where((Y*gv[g]).sum(1,keepdims=True)<0,-1,1)
  N=unit(nor.reshape(-1,3)[j]*2.-1.);z=(N*Ng).sum(1);low_=z<.15;N[low_]=unit(N[low_]+Ng[low_]*(.18-z[low_])[:,None]);bent+=int(low_.sum());S.reshape(-1,2)[j]=np.stack([(N*X).sum(1),(N*Y).sum(1)],1)
 say('slopes, mean %s, %d points looked away'%(np.abs(S[on]).mean(0).round(4).tolist(),bent))
 half=lambda x:x.reshape(h,2,h,2,-1).sum((1,3));o=on.astype(np.float32)[...,None];W=half(o);out=np.concatenate([half(base*o),half(np.stack([air,rough,metal],-1)*o),half(S*o)],2)/np.maximum(W,1e-9);np.save(BK+'part_%d_%d.npy'%(s,q),np.concatenate([out,W/4],2).astype(np.float32));say('quarter done')
def join(s):
 h=R//2;a=np.zeros((R,R,9),np.float32)
 for q in range(4):a[(q//2)*h:(q//2+1)*h,(q%2)*h:(q%2+1)*h]=np.load(BK+'part_%d_%d.npy'%(s,q))
 on=a[...,8]>0;i=pad(on);a=a[i[0],i[1]];os.makedirs(OUT,exist_ok=True);b=np.clip(a[...,:3],0,1);srgb=np.where(b<=.0031308,b*12.92,1.055*np.power(np.maximum(b,1e-9),1/2.4)-.055);orm=np.stack([np.clip(a[...,3],0,1),np.clip(a[...,4],.15,.95),np.clip(a[...,5],0,1)],2);xy=a[...,6:8];z=np.sqrt(np.maximum(0,1-(xy*xy).sum(2)));bump=np.stack([xy[...,0]*.5+.5,xy[...,1]*.5+.5,z*.5+.5],2)
 for k,x in(('base',srgb),('orm',orm),('bump',bump)):f='%s/%s_%s.png'%(OUT,NAME[s],k);Image.fromarray((np.clip(x[::-1],0,1)*255+.5).astype(np.uint8)).save(f+'.part','PNG',compress_level=4);os.replace(f+'.part',f)
 m=lambda x:x[on].mean(0).round(3).tolist();say('sheet',NAME[s],'filled %.3f'%on.mean(),'base',m(b),'open, rough, metal',m(orm),'lost to the reach of the picture %.5f'%((np.abs(xy)>.98).any(2)&on).mean())
if __name__=='__main__':
 k,s=sys.argv[1],int(sys.argv[2])
 if k=='open':opened(s)
 elif k=='make':
  new=lambda q:max(os.path.getmtime(BK+'look_%d_%d_%s_%s.npy'%(s,q,a,b)) for a in('main','extra') for b in('base','rest','normal'))
  for q in([int(sys.argv[3])] if len(sys.argv)>3 else [q for q in range(4) if not os.path.exists(BK+'part_%d_%d.npy'%(s,q)) or os.path.getmtime(BK+'part_%d_%d.npy'%(s,q))<new(q)]):make(s,q)
 else:join(s)
