# Numbers that describe a sound. Imported by measure.py and compare.py. Everything works on float arrays [samples, channels] at 48 kHz.
import numpy as np,soundfile as sf,soxr
from scipy import signal as S,ndimage as nd
R=48000;EPS=1e-20
db=lambda x:10*np.log10(np.maximum(x,EPS))
def load(f,t0=0,t1=None):
 x,r=sf.read(f,always_2d=True,dtype='float64')
 if r!=R:x=soxr.resample(x,r,R)
 return x[int(t0*R):None if t1 is None else int(t1*R)]
# --- loudness, ITU-R BS.1770 / EBU R128 ---
SOS=np.array([[1.53512485958697,-2.69169618940638,1.19839281085285,1,-1.69065929318241,.73248077421585],[1,-2,1,1,-1.99004745483398,.99007225036621]])
def blocks(x,h=.1):
 y=S.sosfilt(SOS,x,axis=0)**2;n=int(h*R);m=len(y)//n
 e=y[:m*n].reshape(m,n,-1).mean(1).sum(1);return e*(2 if x.shape[1]==1 else 1) # a mono clip plays on both sides
LU=lambda e:-.691+db(e)
def running(e,w):c=np.concatenate([[0],np.cumsum(e)]);w=min(w,len(e));return (c[w:]-c[:-w])/w
def loudness(x):
 e=blocks(x);m,s=running(e,4),running(e,30);g=m[LU(m)>-70]
 if not len(g):return dict(I=-99,M=-99,S=-99,S10=-99,S95=-99,LRA=0)
 I=LU(g[LU(g)>LU(g.mean())-10].mean());q=s[LU(s)>-70];q=LU(q[LU(q)>LU(q.mean())-20]) if len(q) else np.array([-99.])
 return dict(I=I,M=LU(m).max(),S=LU(s).max(),S10=np.percentile(q,10),S95=np.percentile(q,95),LRA=np.percentile(q,95)-np.percentile(q,10))
def peak(x):return db(np.abs(S.resample_poly(x,4,1,axis=0)).max()**2) # true peak
def crest(x,w=3.):
 n=int(min(w,len(x)/R)*R);v=[]
 for i in range(0,len(x)-n+1,max(1,n//2)):
  y=x[i:i+n];e=(y**2).mean()
  if e>1e-9:v.append(db((y**2).max())-db(e))
 return float(np.median(v)) if v else 0
# --- lines: narrow peaks that stand out of their surroundings ---
def spec(m,N=16384,h=None):
 h=h or N//4;w=np.hanning(N);k=(len(m)-N)//h+1
 if k<1:m=np.pad(m,(0,N-len(m)));k=1
 return np.array([np.abs(np.fft.rfft(m[i*h:i*h+N]*w))**2 for i in range(k)])
def lines(m,N=16384,over=9.,f0=25,f1=16000):
 """share of the energy that sits in narrow lines, frame by frame, and in lines that stay for the whole stretch"""
 P=spec(m,N);f=np.fft.rfftfreq(N,1/R);b=(f>=f0)&(f<=f1);tot=P[:,b].sum(1)+EPS
 def pick(p):
  l=db(p);floor=nd.percentile_filter(l,40,size=61);near=nd.maximum_filter1d(l,5);top=(l>=near)&(l>floor+over)&b;keep=nd.binary_dilation(top,iterations=3)&(l>floor+3)
  return top,keep,10**(floor/10)
 sh=[];every=max(1,len(P)//120)
 for p,t in zip(P[::every],tot[::every]):
  top,k,fl=pick(p);sh.append(np.maximum(p-fl,0)[k].sum()/t)
 q=np.median(P,0);top,k,fl=pick(q);steady=np.maximum(q-fl,0)[k].sum()/(q[b].sum()+EPS)
 return dict(frame=float(np.mean(sh)),steady=float(steady),n=int(top.sum()),at=f[top],pw=q[top])
def tuned(L,root=36.708,cents=18):
 """share of the line energy that lies on a D, an A or an E, and how much chance would give"""
 if not len(L['at']):return 0.,0.
 c=1200*np.log2(L['at']/root)%1200;hit=np.zeros(len(c),bool)
 for n in (0,702,204):hit|=np.minimum(abs(c-n),1200-abs(c-n))<cents
 return float(L['pw'][hit].sum()/L['pw'].sum()),3*2*cents/1200
def hnr(m,lo=40,hi=500):
 """harmonics to noise in 100 ms pieces (autocorrelation, after Boersma), median in dB, below 4 kHz"""
 y=S.resample_poly(m,1,4);r=R//4;n=int(.1*r);w=np.hanning(n);ww=np.correlate(w,w,'full')[n-1:];ww/=ww[0];a,b=int(r/hi),int(r/lo);v=[]
 for i in range(0,len(y)-n,max(n,(len(y)-n)//400)):
  z=y[i:i+n]-y[i:i+n].mean();z=z*w;c=np.fft.irfft(np.abs(np.fft.rfft(z,4*n))**2)[:n]
  if c[0]<1e-12:continue
  c=c/c[0]/np.maximum(ww,.05);q=float(np.clip(c[a:min(b,n*2//3)].max(),1e-4,.9999));v.append(10*np.log10(q/(1-q)))
 return float(np.median(v)) if v else 0.
# --- colour ---
OCT=[(22,45),(45,90),(90,180),(180,355),(355,710),(710,1400),(1400,2800),(2800,5600),(5600,11200),(11200,20000)]
def flatness(m,N=8192):
 """geometric over arithmetic mean of the averaged spectrum in each octave, dB, median over 1.4 s stretches. Noise comes out near -0.3, a few lines far below"""
 P=spec(m,N,N//2);f=np.fft.rfftfreq(N,1/R);g=15;K=max(1,len(P)//g);Q=[P[i*g:(i+1)*g].mean(0) for i in range(K)];out=[]
 for a,b in OCT:
  k=(f>=a)&(f<b);out.append(float(np.median([10*np.log10(np.exp(np.log(q[k]+EPS).mean())/(q[k].mean()+EPS)) for q in Q])))
 return out
def levels(m,N=8192):
 P=spec(m,N,N//2).mean(0);f=np.fft.rfftfreq(N,1/R);t=P[(f>20)&(f<20000)].sum()+EPS;return [float(db(P[(f>=a)&(f<b)].sum()/t)) for a,b in OCT]
def rolloff(m,q=.95):
 P=spec(m,8192,4096).mean(0);c=np.cumsum(P);return float(np.fft.rfftfreq(8192,1/R)[np.searchsorted(c,q*c[-1])])
def bands(m,hop=.02,N=2048):
 """third octave levels in dB every 20 ms"""
 h=int(hop*R);P=spec(m,N*2,h);f=np.fft.rfftfreq(2*N,1/R);c=63*2**(np.arange(0,25)/3);return db(np.array([P[:,(f>=a/2**(1/6))&(f<a*2**(1/6))].sum(1) for a in c]).T+1e-9)
def motion(m,lags=(.1,.3,1,3,10)):
 """how far the third octave picture has moved after so many seconds, rms dB per band, and the part of it that is colour and not level"""
 B=bands(m);act=B.mean(0)>B.mean(0).max()-60;B=B[:,act];out={}
 for t in lags:
  k=int(round(t/.02))
  if k>=len(B)*.7:out[t]=(None,None);continue
  d=B[k:]-B[:-k];out[t]=(float(np.sqrt((d**2).mean())),float(np.sqrt(((d-d.mean(1,keepdims=True))**2).mean())))
 return out
def beat(m):
 """swing of the band envelopes by rate: standard deviation in dB of what moves at .1-1, 1-4, 4-16 Hz"""
 B=bands(m);B=B[:,B.mean(0)>B.mean(0).max()-60];out=[]
 for a,b in ((.1,1),(1,4),(4,16)):
  if len(B)*.02<2.5/a:out.append(None);continue
  s=S.butter(2,[a/25,b/25],'band',output='sos');out.append(float(S.sosfiltfilt(s,B,axis=0).std(0).mean()))
 return out
# --- width ---
def width(x):
 if x.shape[1]<2:return [None]*4
 out=[]
 for a,b in ((30,150),(150,800),(800,4000),(4000,16000)):
  y=S.sosfiltfilt(S.butter(3,[a/R*2,b/R*2],'band',output='sos'),x,axis=0);out.append(float((y[:,0]*y[:,1]).sum()/np.sqrt((y[:,0]**2).sum()*(y[:,1]**2).sum()+EPS)))
 return out
# --- does it come again ---
def again(m,lo=1.5,hi=None,bandsof=((30,150),(150,800),(800,4000),(4000,12000))):
 """strongest exact return of the waveform after lo..hi seconds: normalised correlation, per band, with the lag. Two looks at the same loop give the share of the energy that the loop holds"""
 out=[];hi=hi or min(40,len(m)/R*.6)
 for a,b in bandsof:
  y=S.sosfiltfilt(S.butter(3,[a/R*2,b/R*2],'band',output='sos'),m);w=int(min(12,len(m)/R*.35)*R);q=y[:w];z=y[:w+int(hi*R)];n=1<<int(np.ceil(np.log2(len(z)+w)))
  c=np.fft.irfft(np.fft.rfft(z,n)*np.conj(np.fft.rfft(q,n)))[:max(1,len(z)-w)];e=np.concatenate([[0],np.cumsum(z**2)]);e=e[w:w+len(c)]-e[:len(c)];c=c/np.sqrt(e*(q**2).sum()+EPS);k=int(lo*R)
  if len(c)<=k:out.append((None,None));continue
  i=k+int(np.argmax(np.abs(c[k:])));out.append((float(c[i]),i/R))
 return out
# --- attacks ---
def attack(x):
 """one event: rise 10 to 90 percent in ms, how many separate hits in the first 400 ms, where the energy sits at the start and later, how the loudest line glides, decay"""
 m=x.mean(1);e=np.sqrt(np.maximum(nd.uniform_filter1d(m**2,48),0));p=int(e.argmax());pk=e[p]
 if pk<1e-5:return None
 a=p
 while a>0 and e[a]>.1*pk:a-=1
 i9=a+int(np.argmax(e[a:p+1]>=.9*pk));rise=(i9-a)/R*1000
 d=e[a:a+int(.4*R)];top,_=S.find_peaks(db(d**2),prominence=6,distance=int(.004*R))
 def cen(t0,t1):
  y=m[a+int(t0*R):a+int(t1*R)]
  if len(y)<256:return None,None
  P=np.abs(np.fft.rfft(y*np.hanning(len(y)),1<<15))**2;f=np.fft.rfftfreq(1<<15,1/R);k=(f>25)&(f<20000);c=np.cumsum(P[k]);return float((P[k]*f[k]).sum()/P[k].sum()),float(f[k][np.searchsorted(c,.95*c[-1])])
 def main(t0,t1):
  y=m[a+int(t0*R):a+int(t1*R)]
  if len(y)<256:return None
  P=np.abs(np.fft.rfft(y*np.hanning(len(y)),1<<16));return float(np.fft.rfftfreq(1<<16,1/R)[P.argmax()])
 L=lines(m[a:a+int(1.2*R)],8192)['frame'] if len(m)-a>8192 else None
 q=db(e**2);end=np.where(q[p:]>q[p]-40)[0];return dict(rise=rise,hits=len(top),start=cen(0,.03),later=cen(.15,.35),glide=[main(0,.05),main(.05,.12),main(.15,.3),main(.35,.6)],lines=L,t40=len(end) and end[-1]/R)
def all_of(x):
 m=x.mean(1);L=lines(m);t=tuned(L);l=loudness(x)
 return dict(sec=len(x)/R,**{k:float(v) for k,v in l.items()},peak=float(peak(x)),crest=crest(x),lines=L['frame'],steady=L['steady'],nlines=L['n'],tuned=t[0],chance=t[1],hnr=hnr(m),flat=flatness(m),level=levels(m),roll=rolloff(m),motion={str(k):v for k,v in motion(m).items()},beat=beat(m),width=width(x),again=again(m),top=[[float(a),float(b)] for a,b in sorted(zip(L['at'],db(L['pw'])-db(L['pw'].max())),key=lambda q:-q[1])[:14]] if L['n'] else [])
