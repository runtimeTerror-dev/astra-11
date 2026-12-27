# Looks at every single note once: true pitch and how it wanders, where it sounds, how loud, how much of it is noise.
# python notes.py <raw folder> <notes.json> [workers]
import os,re,sys,json,warnings;warnings.filterwarnings('ignore')
import numpy as np,soundfile as sf
from scipy import signal as S
from concurrent.futures import ProcessPoolExecutor
SEMI={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def named(f):
 b=os.path.basename(f);m=re.search(r'_([A-G])(s|#)?(\d)(?=[_.])',b)
 return None if not m or re.search(r'Cymb|gong|bassdrum|HB_|glass_break',b,re.I) else 440*2**((12*(int(m[3])+1)+SEMI[m[1]]+(1 if m[2] else 0)-69)/12)
def env(m,r,w=.02):
 n=int(w*r);k=len(m)//n;return np.sqrt((m[:k*n].reshape(k,n)**2).mean(1)+1e-20),n
def track(m,r,f,H):
 """pitch over time from the phase of the strongest partials, 50 a second"""
 t=np.arange(len(m))/r;hop=int(r/50);num=0;den=1e-30
 for h in H:
  if h*f>.45*r:continue
  z=m*np.exp(-2j*np.pi*h*f*t);w=S.firwin(int(r/min(14,.35*f))|1,min(14,.35*f),fs=r);z=S.oaconvolve(z,w,mode='same')[::hop];a=np.abs(z)**2;d=np.angle(z[1:]*np.conj(z[:-1]))*50/(2*np.pi)/h;q=a[1:]*h*h/(1+(h/4)**4);num=num+d*q;den=den+q
 return f+num/den,den
def look(a):
 f,raw=a
 try:x,r=sf.read(raw+'/'+f,always_2d=True,dtype='float64')
 except Exception as e:return f,dict(error=str(e)[:80])
 m=x.mean(1);m=m-m.mean();e,n=env(m,r);p=e.max();L=20*np.log10(e/p);on=np.where(L>-26)[0];a0,b0=int(on[0]),int(on[-1])+1;q=20*np.log10(np.percentile(e[max(0,b0):],50)+1e-12) if len(e)-b0>10 else 20*np.log10(np.sort(e)[:max(3,len(e)//40)].mean()+1e-12)
 # The part that holds: within 9 dB of the median of the sounding part.
 mid=np.median(L[a0:b0]);ok=np.convolve((L>mid-9).astype(float),np.ones(9)/9,'same')>.6;i=j=a0+(b0-a0)//2
 while i>a0 and ok[i-1]:i-=1
 while j<b0-1 and ok[j+1]:j+=1
 o=dict(rate=r,sec=round(len(m)/r,3),on=round(a0*n/r,3),off=round(b0*n/r,3),hold=[round(i*n/r,3),round((j+1)*n/r,3)],peak=round(20*np.log10(np.abs(x).max()+1e-12),1),rms=round(20*np.log10(np.sqrt((m[i*n:(j+1)*n]**2).mean())+1e-12),1),floor=round(float(q),1),corr=round(float(np.corrcoef(x[:,0],x[:,-1])[0,1]),2) if x.shape[1]>1 else 1.)
 y=m[i*n:(j+1)*n];N=1<<int(np.ceil(np.log2(max(len(y),4*r))));P=np.abs(np.fft.rfft(y*np.hanning(len(y)),N))**2;F=np.fft.rfftfreq(N,1/r);c=np.cumsum(P);o['mid']=round(float(F[np.searchsorted(c,.5*c[-1])]),1);o['top']=round(float(F[np.searchsorted(c,.99*c[-1])]),1)
 f0=named(f)
 if f0:
  def at(v,w=2.5):lo,hi=np.searchsorted(F,[v*2**(-w*20/1200),v*2**(w*20/1200)]);return P[lo:max(hi,lo+1)].max()
  best=None
  for k in(.5,1,2,4):
   g=f0*k
   if g<24 or g>4500:continue
   H=[at(g*h) for h in range(1,11) if g*h<.45*r];odd=sum(H[0:9:2]);allh=sum(H)
   if odd>.012*allh and allh>.05*P.max():best=g;break
  if best:
   G=best*2**(np.arange(-90,91)/1200);sc=[sum(np.log(1e-6+np.interp(g*h,F,P)/P.max())/h**.5 for h in range(1,7) if g*h<.45*r) for g in G];g=G[int(np.argmax(sc))];H=np.array([at(g*h) for h in range(1,9) if g*h<.45*r]);H=list(np.argsort(H*np.arange(1,len(H)+1)**.7)[::-1][:4]+1)
   v,w=track(y,r,g,H);good=w>np.median(w)*.05
   if good.sum()>10:
    hz=float(np.average(v[good],weights=np.sqrt(w[good])));s=np.interp(np.arange(len(v)),np.where(good)[0],v[good]);k=25;s=np.convolve(np.pad(s,k,'edge'),np.hanning(2*k+3)[1:-1]/np.hanning(2*k+3)[1:-1].sum(),'valid')
    vib=1200*np.log2(np.maximum(v[good],1)/np.maximum(s[good],1));o.update(hz=round(hz,3),name=round(f0,2),drift=[round(float(q),1) for q in np.clip(1200*np.log2(s[::10]/hz),-60,60)],vib=round(float(np.std(np.clip(vib,-80,80))),1))
    # Tone against breath and bow: energy in narrow bands round the partials.
    hit=np.zeros(len(F),bool);k=np.arange(1,int(min(6000,.45*r)/hz)+1)*hz
    for q in k:lo,hi=np.searchsorted(F,[q*2**(-45/1200)-2,q*2**(45/1200)+2]);hit[lo:hi]=True
    b=(F>20)&(F<6000);o['noise']=round(float(10*np.log10(P[b&~hit].sum()/P[b&hit].sum()+1e-9)),1)
 return f,o
if __name__=='__main__':
 raw,out=sys.argv[1:3];L=[]
 for d,_,F in os.walk(raw):L+=[os.path.relpath(os.path.join(d,f),raw).replace('\\','/') for f in F if re.search(r'\.(wav|mp3|flac)$',f,re.I)]
 L.sort()
 with ProcessPoolExecutor(int(sys.argv[3]) if len(sys.argv)>3 else 4) as ex:R=dict(ex.map(look,[(f,raw) for f in L],chunksize=8))
 json.dump(R,open(out,'w'),separators=(',',':'));print(len(R),'notes,',sum('hz' in v for v in R.values()),'with a pitch,',sum('error' in v for v in R.values()),'unreadable')
