# Which piece is seen at a point of a picture of 2560x1600, and where it lies on its sheet (points from the top left). sh p.sh at.py <folder of the export> eye(x,y,z) aim(x,y,z) degrees-upright X Y [X Y ...]
import sys,json,numpy as np
D=sys.argv[1]+'/';E,A=[np.array([float(v) for v in a.split(',')]) for a in sys.argv[2:4]];fov=float(sys.argv[4]);pts=np.array(sys.argv[5:],float).reshape(-1,2)
J=json.load(open(D+'fighter.json'));B=open(D+'fighter.bin','rb').read();g=lambda k:(lambda s:np.frombuffer(B,s['type'],s['count']*s['wide'],s['at']).reshape(-1,s['wide']))(J['streams'][k])
P=(g('pos').astype(float)*J['box']/32767)[:,[0,2,1]];I=g('index').reshape(-1,3).astype(int);I=I[g('over')[I[:,0],0]==65535];uv=g('sheet').astype(float)/65535*4096;k=g('kind');pc=g('piece')[:,0]
pil=np.array(['pilot' in p['name'] for p in J['pieces']]);I=I[(k[I[:,0],0]!=4)&~pil[pc[I[:,0]]]]   # through the glass, without the pilot
T=P[I];a,b,c=T[:,0],T[:,1],T[:,2];e1,e2=b-a,c-a
f=(A-E)/np.linalg.norm(A-E);r=np.cross(f,[0,0,1]);r/=np.linalg.norm(r);u=np.cross(r,f);h=np.tan(np.radians(fov/2))
for X,Y in pts:
 d=f+r*(X-1280)/800*h+u*(800-Y)/800*h;p=np.cross(d,e2);det=(e1*p).sum(1);det=np.where(abs(det)<1e-14,1e-14,det);s=E-a;x=(s*p).sum(1)/det;q=np.cross(s,e1);y=(q@d)/det;t=(e2*q).sum(1)/det;ok=(x>=0)&(y>=0)&(x+y<=1)&(t>.01);t=np.where(ok,t,9e9);i=t.argmin()
 if t[i]>1e9:print(X,Y,'nothing');continue
 w=np.array([1-x[i]-y[i],x[i],y[i]]);m=w@uv[I[i]];v=I[i][0];print(int(X),int(Y),J['pieces'][pc[v]]['name'],'class',k[v,0],'sheet',k[v,3],'at',m.round(1),'%.2f m'%(t[i]*np.linalg.norm(d)))
