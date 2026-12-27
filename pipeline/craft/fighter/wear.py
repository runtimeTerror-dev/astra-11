# What use has left on the paint: soot and oil that start at a slit, a seam or a bolt and run back with the air, and a few scratches. sh p.sh wear.py [1|2]
# Reads uv/geo.npz, uv/laid.npz, uv/stuck.npz. Writes uv/wear1.png and uv/wear2.png, 4096 points: red soot, green oil, blue scratches. looks.paint() reads them through the UV map sheet.
import low,sys,json,time,math,numpy as np
from flat import raster
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import map_coordinates,gaussian_filter,distance_transform_edt,zoom
R=2048;PAINT=('paint','paint dark','paint light','mark','prime');LONG=.58      # points of the working picture; metres, the longest streak
# what leaves its mark on the paint behind it, and how much: soot, oil
SOOT={'ember':1.,'ember hot':1.,'tail':1.,'lift':.9,'hot':.9,'petal':.9,'petal in':.8,'throat':.9,'duct':.75,'rib':.55,'dark':.62,'gun':.60,'steel':.50,'edge':.50,'paint':.60,'paint dark':.60,'paint light':.60,'mark':.60}
OIL={'steel':.65,'gun':.5,'brass':.7,'chrome':.8,'nickel':.6,'dark':.35,'rubber':.5,'paint dark':.20,'paint':.12}
def vnoise(p,seed):
 i=np.floor(p).astype(np.int64);f=(p-i).astype(np.float32);f=f*f*(3-2*f);out=0.
 for dx in(0,1):
  for dy in(0,1):
   for dz in(0,1):
    h=((i[:,0]+dx)*73856093)^((i[:,1]+dy)*19349663)^((i[:,2]+dz)*83492791)^(seed*2654435761);h=(h^(h>>13))&0xffffffff;h=(h*1274126177)&0xffffffff;h=(h^(h>>16))&0xffff
    out=out+(h/65535.).astype(np.float32)*np.where(dx,f[:,0],1-f[:,0])*np.where(dy,f[:,1],1-f[:,1])*np.where(dz,f[:,2],1-f[:,2])
 return out
def fbm(p,scale,seed,octaves=3):
 a=1.;s=0.;w=0.
 for k in range(octaves):s=s+a*vnoise(p*scale*2**k,seed+k);w+=a;a*=.5
 return s/w
step=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def main(s):
 t0=time.time();G=np.load('uv/geo.npz');I=json.loads(str(G['info']));O=I['objects'];looks=I['looks'];V,F,K=G['V'].astype(float),G['F'],G['K'];L=np.load('uv/laid.npz');uv,sheet,chart=L['uv'].astype(float),L['sheet'],L['chart'];like=np.load('uv/copies.npz')['like'];rng=np.random.RandomState(7+s)
 obj=np.zeros(len(F),int)
 for i,o in enumerate(O):obj[o['f'][0]:o['f'][1]]=i
 own=(like[obj]==obj);nc=chart.max()+1;has=np.zeros(nc,bool);q=(chart>=0)&own;has[chart[q]]=True;use=np.nonzero((sheet==s)&(own|~has[np.maximum(chart,0)]))[0]
 T=uv[use]*R;P=V[F[use]];tid=np.full((R,R),-1,np.int32);pos=np.zeros((R,R,3),np.float32)
 for grow in(1.,0.):
  for t,x,y,w in raster(T,R,R,grow=grow):tid[y,x]=t;pos[y,x]=np.einsum('ij,ijk->ik',w,P[t])
 on=tid>=0;look=np.array(looks,object)[K[use]];paint=np.isin(look,PAINT);cid=chart[use];ch=np.where(on,cid[np.maximum(tid,0)],-1)
 # how the sheet runs over the surface: points a metre along each axis of the craft
 e1,e2=P[:,1]-P[:,0],P[:,2]-P[:,0];a,b,c=(e1*e1).sum(1),(e1*e2).sum(1),(e2*e2).sum(1);D=np.maximum(a*c-b*b,1e-18)[:,None];r1=(c[:,None]*e1-b[:,None]*e2)/D;r2=(a[:,None]*e2-b[:,None]*e1)/D;d1,d2=T[:,1]-T[:,0],T[:,2]-T[:,0];gu=r1*d1[:,:1]+r2*d2[:,:1];gv=r1*d1[:,1:]+r2*d2[:,1:]
 J=np.nonzero((on&paint[np.maximum(tid,0)]).ravel())[0];tj=tid.ravel()[J];p=pos.reshape(-1,3)[J];print('sheet %d: %.2f million points of paint, %.0f s'%(s,len(J)/1e6,time.time()-t0),flush=True)
 air=np.stack([.16*(fbm(p,1.3,11,2)-.5)*2,-np.ones(len(p)),.16*(fbm(p,1.3,23,2)-.5)*2],1);du=(gu[tj]*air).sum(1);dv=(gv[tj]*air).sum(1);sp=np.hypot(du,dv);den=np.sqrt(np.linalg.norm(np.cross(gu[tj],gv[tj]),axis=1));ok=sp>.30*den
 # solids: what belongs together. A streak starts where something else lies just ahead
 from flat import topo
 from scipy.sparse import coo_matrix
 from scipy.sparse.csgraph import connected_components
 every=np.nonzero(sheet>0)[0];_,op,_,_,_,_=topo(V[F[every]]+obj[every][:,None,None]*np.array([0,0,50.]));h=np.nonzero(op>=0)[0];_,lab=connected_components(coo_matrix((np.ones(len(h)),(h//3,op[h]//3)),(len(every),)*2),False);solid=np.full(len(F),-1);solid[every]=lab
 # rims of all the others: points along sides that fold or end, both sheets
 Pe=V[F[every]];E=np.concatenate([np.stack([Pe[:,i],Pe[:,(i+1)%3]],1) for i in range(3)]);hs=np.concatenate([3*np.arange(len(every))+i for i in range(3)]);_,op,fold,_,_,_=topo(V[F[every]]+obj[every][:,None,None]*np.array([0,0,50.]));sharp=(fold[hs]>28)&((op[hs]<0)|(op[hs]>hs));E=E[sharp];who=hs[sharp]//3;ln=np.linalg.norm(E[:,1]-E[:,0],axis=1);n=np.maximum(1,np.ceil(ln/.006)).astype(int);r=np.repeat(np.arange(len(E)),n);k=np.arange(n.sum())-np.repeat(np.cumsum(n)-n,n);f=((k+.5)/n[r])[:,None];X=(E[r,0]*(1-f)+E[r,1]*f).astype(np.float32);who=who[r];xs=solid[every[who]];xl=K[every[who]];print('  %.2f million points of rims, %.0f s'%(len(X)/1e6,time.time()-t0),flush=True)
 tree=cKDTree(X);N=np.cross(e1,e2);N/=np.maximum(np.linalg.norm(N,axis=1),1e-14)[:,None];up=-air;up-=(up*N[tj]).sum(1)[:,None]*N[tj];up/=np.maximum(np.linalg.norm(up,axis=1),1e-9)[:,None]
 mine=solid[use][tj];so=np.zeros(len(J),np.float32);oi=np.zeros(len(J),np.float32);ps=np.array([SOOT.get(l,0.) for l in looks]);po=np.array([OIL.get(l,0.) for l in looks]);q=p+up*.009+N[tj]*.001
 for i in range(0,len(J),400000):
  m=slice(i,i+400000);d,j=tree.query(q[m],k=10,distance_upper_bound=.0105,workers=2);hit=(j<len(X));jj=np.where(hit,j,0);other=hit&(xs[jj]!=mine[m][:,None]);so[m]=(np.where(other,ps[xl[jj]],0.)).max(1);oi[m]=(np.where(other,po[xl[jj]],0.)).max(1)
 print('  neighbours %.0f s'%(time.time()-t0),flush=True)
 # not along the whole seam, but in places; behind a slit nearly everywhere
 n1=fbm(p,14.,31,3);n2=fbm(p,3.,37,2);runs=.22+.78*step(fbm(p,64.,61,3),.34,.68);hot=so>.7;so=np.where(hot,so*step(n1,.26,.50)*(.70+.30*n2),so*step(n1+.35*(n2-.5),.47,.66)*(.45+1.1*n2))*runs;oi=oi*step(fbm(p,24.,41,2)+.3*(n2-.5),.56,.72)*(.6+.8*fbm(p,2.,43,1))*(.4+.6*runs)
 Sso=np.zeros(R*R,np.float32);Soi=np.zeros(R*R,np.float32);Sso[J]=np.clip(so,0,1);Soi[J]=np.clip(oi,0,1)
 B=np.load('uv/stuck.npz')['bolts'];B=B[B[:,0]==s];yy,xx=np.mgrid[-4:5,-4:5]
 for _,c_,u,v,r,*_m in B:
  g=rng.rand()
  if g<.36:continue
  x,y=u*R,v*R;d=max(gu.shape[0] and 1.,1.);i0,j0=int(x),int(y)
  if not(5<i0<R-5 and 5<j0<R-5) or tid[j0,i0]<0:continue
  dens=math.sqrt(np.linalg.norm(np.cross(gu[tid[j0,i0]],gv[tid[j0,i0]])));w=np.clip(1-(np.hypot(xx+i0+.5-x,yy+j0+.5-y)/max(1.15*r*dens,1.2))**2,0,1);k=((yy+j0)*R+xx+i0).ravel();w=w.ravel()*(ch.ravel()[k]==c_);amp=(.25+.72*rng.rand()**1.4);A=Soi if rng.rand()<.62 else Sso;A[k]=np.maximum(A[k],w*amp)
 # carried along: each point asks what lies ahead of it, twice as far each time
 ux=np.zeros(R*R,np.float32);uy=np.zeros(R*R,np.float32);loss=np.zeros(R*R,np.float32);good=np.zeros(R*R,bool);ux[J]=np.where(ok,-du/np.maximum(sp,1e-9),0);uy[J]=np.where(ok,-dv/np.maximum(sp,1e-9),0);loss[J]=1/np.maximum(sp,1e-3)/LONG;good[J]=ok
 y0,x0=np.divmod(np.arange(R*R),R);cr=ch.ravel()
 for k in range(8):
  xf=x0[J]+ux[J];yf=y0[J]+uy[J];xi=np.clip(np.round(xf),0,R-1).astype(np.int64);yi=np.clip(np.round(yf),0,R-1).astype(np.int64);n=yi*R+xi;live=good[J]&(cr[n]==cr[J]);co=np.stack([yf,xf]);g=lambda A:map_coordinates(A.reshape(R,R),co,order=1,mode='nearest')
  for A in(Sso,Soi):A[J]=np.where(live,np.maximum(A[J],g(A)-loss[J]*(1. if A is Sso else 1.25)),A[J])
  nx,ny,nl,ng=g(ux),g(uy),g(loss),good[n];ux[J]+=np.where(live,nx,0);uy[J]+=np.where(live,ny,0);loss[J]+=np.where(live,nl,0);good[J]=live&ng
 print('  streaks %.0f s'%(time.time()-t0),flush=True)
 # ragged edges, mottled, fading from the place where it began
 mott=fbm(p,38.,51,3);sh=den*.011;xf=x0[J]+(fbm(p,52.,71,2)-.5)*2*sh;yf=y0[J]+(fbm(p,52.,83,2)-.5)*2*sh;n=np.clip(np.round(yf),0,R-1).astype(np.int64)*R+np.clip(np.round(xf),0,R-1).astype(np.int64);same=cr[n]==cr[J];S1,S2=(np.where(same,map_coordinates(A.reshape(R,R),np.stack([yf,xf]),order=1,mode='nearest'),A[J]) for A in(Sso,Soi))
 so=np.clip(S1,0,1)**.62*(.50+.90*mott)*step(S1+.30*(mott-.5),.0,.20);oi=np.clip(S2,0,1)**.55*(.70+.55*mott)*step(S2+.24*(mott-.5),.0,.16)
 out=[]
 _,idx=distance_transform_edt(~on,return_indices=True)
 for A in(so,oi):M=np.zeros(R*R,np.float32);M[J]=np.clip(A,0,1);M=M.reshape(R,R)[idx[0],idx[1]];out.append(np.clip(zoom(gaussian_filter(M,.55),2,order=1,grid_mode=True,mode='nearest'),0,1))
 # a few scratches: thin, short, each its own way, some in twos and threes
 Z=2*R;scr=np.zeros((Z,Z),np.float32);seen=np.load('uv/need.npz')['need'][use]>170;Jc=J[seen[tj]];area=(1/np.maximum(den,1)**2).sum();n=int(area*(5.2 if s==1 else 3.2));print('  %.0f m2 of paint, %d scratches'%(area,n))
 for _ in range(n):
  k=Jc[rng.randint(len(Jc))];y,x=divmod(k,R);t=tid[y,x];dn=2*math.sqrt(np.linalg.norm(np.cross(gu[t],gv[t])));a0=rng.rand()*2*math.pi
  for _r in range(1 if rng.rand()<.7 else rng.randint(2,4)):
   ln=dn*min(.17,.028+.05*rng.exponential());a1=a0+rng.normal()*.16;bow=rng.normal()*.10;m=max(6,int(ln*1.5));f=np.linspace(-.5,.5,m);cx=2*x+1+rng.normal()*dn*.012;cy=2*y+1+rng.normal()*dn*.012;px=cx+ln*(f*math.cos(a1)-bow*(f*f)*math.sin(a1));py=cy+ln*(f*math.sin(a1)+bow*(f*f)*math.cos(a1));g=(1-(2*np.abs(f))**3)*(.35+.65*rng.rand())
   for qx,qy,w in((0,0,None),(1,0,None),(0,1,None),(1,1,None)):
    X0=np.floor(px-.5).astype(int);Y0=np.floor(py-.5).astype(int);fx=px-.5-X0;fy=py-.5-Y0;w=(fx if qx else 1-fx)*(fy if qy else 1-fy)*g;xi,yi=X0+qx,Y0+qy;okp=(xi>=0)&(xi<Z)&(yi>=0)&(yi<Z);xi,yi,w=xi[okp],yi[okp],w[okp];same=ch[yi//2,xi//2]==ch[y,x];np.maximum.at(scr,(yi[same],xi[same]),w[same])
 im=np.stack([out[0],out[1],np.clip(scr*1.5,0,1)],2);Image.fromarray((im[::-1]*255+.5).astype(np.uint8)).save('uv/wear%d.png'%s,compress_level=3);print('sheet %d: soot on %.3f of the paint, oil on %.3f, %.0f s'%(s,(so>.3).mean(),(oi>.3).mean(),time.time()-t0),flush=True)
if __name__=='__main__':
 for s in([int(sys.argv[1])] if len(sys.argv)>1 else (1,2)):main(s)
