# The workbench of the sound pipeline: from a raw recording to a finished file. Sounds are float64 at 48 kHz, mono [n] or stereo [n,2], full scale 1.
#
# A pack is one Python file (first.py shows how):
#   import os,sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from lib import *
#   P=Pack('sea')
#   @P.cue('surf','bed','environment',top=-30,rate=48000,what='far, wide, low')
#   def surf():return [mix((raw(380646,.5,16.5),0),(lp(raw(371153,.5,17),900),-6))]        # a list of takes, loudness does not matter yet
#   if __name__=='__main__':P.main()
# `python -I pipeline/sound/sea.py` makes all of it, `... sea.py surf wave` only these. It writes assets/sound/sea/*.ogg, assets/sound/sea/CREDITS.md and cues/sea.json beside this file (the page has no use for that one),
# brings every take to -23 LUFS (lower where its peak would pass -1 dBTP) and measures what the browser will get. raw() notes by itself who has to be named. Then: check.py sea, join.py.
#
# Loudness is that of the file played as it is, a mono file on both sides. Loops, beds and ramps count as a whole (ramps: the loudest 3 s), single takes by their loudest .4 s.
import os,sys,json,subprocess,re,glob
import numpy as np,soundfile as sf,soxr
from scipy import signal as S,ndimage as nd
R=48000;PAD=4096;EPS=1e-20
HERE=os.path.dirname(os.path.abspath(__file__)).replace('\\','/');ROOT=os.path.dirname(os.path.dirname(HERE));SOUND=ROOT+'/assets/sound'
FF=os.environ.get('FFMPEG_DIR','');FF=FF and FF.rstrip('/\\')+'/' # ffmpeg and ffprobe come from the PATH, or from the folder that FFMPEG_DIR names
def _find():
 d=ROOT
 while len(d)>3:
  if os.path.isdir(d+'/audio/raw'):return d+'/audio'
  d=os.path.dirname(d)
 return ''
AUDIO=(os.environ.get('ASTRA_AUDIO') or _find()).replace('\\','/') # the raw recordings lie outside the repository. fetch.py gets them
db=lambda x:10*np.log10(np.maximum(x,EPS))     # of a power
amp=lambda d:10**(d/20)                        # dB to a factor
n_=lambda s:int(round(s*R))                    # seconds to samples
mono=lambda x:x if x.ndim==1 else x.mean(1)
two=lambda x:np.stack([x,x],1) if x.ndim==1 else x
def on(f,x,*a,**k):
 """a function for one channel on every channel"""
 return f(x,*a,**k) if x.ndim==1 else np.stack([f(x[:,c],*a,**k) for c in range(x.shape[1])],1)
# ---- raw recordings ----
_list=None;used=[];cuts={} # cuts: which seconds of which file, so that one can go back and look for a voice or a bird in exactly these
def listing():
 """id or file name -> {file,title,author,licence,address}. All that the bank is made of stands in sources.json. A greater collection to choose from may lie with the recordings: fsd.json, pub.json, and a sources.json in raw/<place>/"""
 global _list
 if _list is None:
  _list={};more=lambda f,k:json.load(open(AUDIO+f,encoding='utf8'))[k] if os.path.exists(AUDIO+f) else []
  for c in more('/fsd.json','clips'):_list[str(c['id'])]=dict(file=AUDIO+'/'+c['file'],title=c['title'],author=c['author'],licence=c['licence']['name'],address=f"FSD50K clip {c['id']}, https://zenodo.org/records/4060432")
  for c in more('/pub.json','files'):_list[c['id']]=dict(file=AUDIO+'/'+c['file'],title=c['title'],author=c['author'],licence=c['licence']['name'],address=c['source'])
  for f in glob.glob(AUDIO+'/raw/*/sources.json')+glob.glob(AUDIO+'/raw/*/*/sources.json'):
   for c in json.load(open(f,encoding='utf8')):c=dict(c);c['file']=os.path.dirname(f).replace('\\','/')+'/'+c['file'];_list[os.path.basename(c['file']).rsplit('.',1)[0]]=c
  for c in json.load(open(HERE+'/sources.json',encoding='utf8')):_list[c['id']]=dict(file=AUDIO+'/'+c['file'],**{k:c[k] for k in('title','author','licence','address')})
 return _list
def find(k):
 L=listing();k=str(k)
 if k in L:return L[k]
 m=[v for n,v in L.items() if k.lower() in n.lower()]
 if len(m)!=1:raise KeyError(f'{k}: {len(m)} recordings '+', '.join(os.path.basename(v['file']) for v in m[:6]))
 return m[0]
def raw(k,a=0,b=None,ch=None,gain=0):
 """seconds a to b of a raw recording by its FSD50K number or (part of) its file name. ch: None mixes to mono, 'st' keeps two channels, 0 or 1 takes one"""
 v=find(k)
 if not re.search(r'CC0|public domain',v['licence'],re.I):raise ValueError(f"{k}: licence {v['licence']}")
 if v not in used:used.append(v)
 cuts.setdefault(v['file'],[]).append([round(float(a),2),None if b is None else round(float(b),2),ch])
 x=read(v['file'],a,b)
 if ch=='st':x=two(x[:,0]) if x.shape[1]==1 else x[:,:2]
 elif ch is None:x=x.mean(1)
 else:x=x[:,ch]
 return (x-x.mean(0))*amp(gain)
def read(f,a=0,b=None):
 """any sound file as [n,channels] at 48 kHz"""
 if f.lower().endswith(('.wav','.flac')):
  with sf.SoundFile(f) as s:r=s.samplerate;s.seek(int(a*r));x=s.read(-1 if b is None else int((b-a)*r),dtype='float64',always_2d=True)
 else:
  q=json.loads(subprocess.run([FF+'ffprobe','-v','error','-select_streams','a:0','-show_entries','stream=sample_rate,channels','-of','json',f],capture_output=True,text=True).stdout)['streams'][0];r,c=int(q['sample_rate']),int(q['channels'])
  x=np.frombuffer(subprocess.run([FF+'ffmpeg','-v','error']+(['-ss',str(a)] if a else [])+['-i',f]+(['-t',str(b-a)] if b is not None else [])+['-map','0:a:0','-f','f32le','-'],capture_output=True).stdout,'<f4').reshape(-1,c).astype(float)
 return x if r==R else soxr.resample(x,r,R,'VHQ')
# ---- measuring: loudness after ITU-R BS.1770 ----
KW=np.array([[1.53512485958697,-2.69169618940638,1.19839281085285,1,-1.69065929318241,.73248077421585],[1,-2,1,1,-1.99004745483398,.99007225036621]])
def _run(x,w,h=.01):
 """K-weighted power of every stretch of w seconds"""
 x=two(x);k=n_(w)
 if len(x)<k:x=np.pad(x,((0,k-len(x)),(0,0)))
 c=np.concatenate([[0],np.cumsum((S.sosfilt(KW,x,axis=0)**2).sum(1))]);i=np.arange(0,len(x)-k+1,n_(h));return (c[i+k]-c[i])/k
LU=lambda e:-.691+db(e)
def lufs(x):
 e=_run(x,.4,.1);g=e[LU(e)>-70]
 return float(LU(g[LU(g)>LU(g.mean())-10].mean())) if len(g) else -99.
loudest=lambda x,w=.4:float(LU(_run(x,w)).max())
def loud(x,kind='bed'):return loudest(x) if kind=='one' else loudest(x,3.) if kind=='ramp' else lufs(x)
def peak(x):
 """true peak, dBTP"""
 return float(db(np.abs(S.resample_poly(x,4,1,axis=0)).max()**2))
THIRDS=31.5*2**(np.arange(-2,29)/3) # 20 Hz to 20 kHz
def thirds(x,N=8192):
 """level in every third of an octave, dB"""
 x=mono(x);N=min(N,len(x));f,p=S.welch(x,R,nperseg=N,noverlap=N//2);w=f[1]
 return db(np.array([p[(f>=c/2**(1/6))&(f<c*2**(1/6))].sum()*w if ((f>=c/2**(1/6))&(f<c*2**(1/6))).any() else np.interp(c,f,p)*c*.23 for c in THIRDS]))
def stft(x,N=4096,h=None):
 h=h or N//4;w=np.hanning(N+1)[:-1];p=np.pad(x,(N,N+h));k=(len(p)-N)//h+1;i=np.arange(N)[None]+h*np.arange(k)[:,None];return np.fft.rfft(p[i]*w,axis=1)
def istft(X,n,N=4096,h=None):
 h=h or N//4;w=np.hanning(N+1)[:-1];y=np.fft.irfft(X,N,axis=1)*w;o=np.zeros(N+h*(len(X)-1));s=np.zeros(len(o))
 for i,v in enumerate(y):o[i*h:i*h+N]+=v;s[i*h:i*h+N]+=w*w
 return (o/np.maximum(s,1e-9))[N:N+n]
def hiss(x,f0,seed=7):
 """Above f0 nothing but the hiss of a recording is left. Birds, crickets and pings go: every band is drawn anew at its middle level over a second and a half, and swells with the gusts as the middle of all bands does"""
 rng=np.random.default_rng(seed);N=2048;B=48;f=np.fft.rfftfreq(N,1/R);q=f>f0*.9;k=np.clip(np.log2(f[q]/(f0*.9))/.3,0,1)*np.pi/2
 def one(c):
  X=stft(c,N);A=np.abs(X[:,q])+1e-9;m=nd.median_filter(np.array([np.median(A[i:i+B],0) for i in range(0,len(A),B)]),(3,31),mode='nearest');t=np.arange(len(A));at=(np.arange(len(m))+.5)*B;M=np.array([np.interp(t,at,v) for v in m.T]).T
  M*=nd.median_filter(np.median(A/M,1),9)[:,None];Y=stft(rng.normal(size=len(c)),N)[:,q];Y*=M/np.median(np.abs(Y));X[:,q]=X[:,q]*np.cos(k)+Y*np.sin(k);return istft(X,len(c),N)
 return one(x) if x.ndim==1 else np.stack([one(c) for c in x.T],1)
def lines(x,N=16384,over=9.,f0=25,f1=16000):
 """steady lines: share of the energy (0..1), their pitches and levels"""
 x=mono(x);x=np.pad(x,(0,max(0,N-len(x))));f,p=S.welch(x,R,nperseg=N,noverlap=N*3//4,average='median');b=(f>=f0)&(f<=f1);l=db(p);fl=nd.percentile_filter(l,40,size=61);near=nd.maximum_filter1d(l,5);top=(l>=near)&(l>fl+over)&b;keep=nd.binary_dilation(top,iterations=3)&(l>fl+3)
 return float(np.maximum(p-10**(fl/10),0)[keep].sum()/(p[b].sum()+EPS)),f[top],l[top]-fl[top]
def again(x,lo=1.5,hi=40,bands=((30,150),(150,800),(800,4000),(4000,12000))):
 """does the waveform come back: strongest correlation with a later stretch, per band, and after how many seconds"""
 x=mono(x);out=[];hi=min(hi,len(x)/R*.6)
 for a,b in bands:
  y=S.sosfiltfilt(S.butter(3,[a,b],'band',fs=R,output='sos'),x);w=n_(min(12,len(x)/R*.35));z=y[:w+n_(hi)];q=y[:w];c=S.fftconvolve(z,q[::-1],'valid');e=np.concatenate([[0],np.cumsum(z**2)]);c=c/np.sqrt((e[w:w+len(c)]-e[:len(c)])*(q**2).sum()+EPS);k=n_(lo)
  if len(c)<=k:out.append((0.,0.));continue
  i=k+int(np.argmax(np.abs(c[k:])));out.append((float(c[i]),i/R))
 return out
def swing(x,w=.4):
 """level every w/4 seconds: spread, and how far the loudest moment stands above the middle, dB"""
 l=LU(_run(x,w,w/4));l=l[l>-90];return (float(l.std()),float(l.max()-np.median(l))) if len(l) else (0.,0.)
def life(x,lag=1.):
 """how far a third of an octave has moved after lag seconds, rms dB. Dead noise gives 3.2, real machines 3.6 to 5"""
 P=np.abs(stft(mono(x),4096,960))**2;f=np.fft.rfftfreq(4096,1/R);B=db(np.array([P[:,(f>=c/2**(1/6))&(f<c*2**(1/6))].sum(1) for c in THIRDS[6:]]).T+1e-12)[6:-6];B=B[:,B.mean(0)>B.mean(0).max()-55];k=int(lag/.02)
 return float(np.sqrt(((B[k:]-B[:-k])**2).mean())) if len(B)>k*1.4 else 0.
def cut(x,hop=960,k=8):
 """where one film ends in the middle of a stretch and the next begins: the largest change of colour within a sixth of a second as a multiple of the usual one, when, and in dB. Real cuts gave 3.3 to 11, running machines 1.7 to 2.6"""
 P=np.abs(stft(mono(x),2048,hop))**2;f=np.fft.rfftfreq(2048,1/R);B=db(np.array([P[:,(f>=c/2**(1/6))&(f<c*2**(1/6))].sum(1) for c in THIRDS[4:28]]).T+1e-12);B=np.maximum(B,B.mean(0).max()-42)
 c=np.cumsum(np.vstack([np.zeros(B.shape[1]),B]),0);i=np.arange(k+3,len(B)-k-3)
 if len(i)<20:return 0.,0.,0.
 d=np.sqrt(np.mean(((2*c[i]-c[i-k]-c[i+k])/k)**2,1));j=int(d.argmax());return float(d[j]/np.median(d)),(j+k+3)*hop/R,float(d[j])
def centre(x):
 """middle of the spectrum, Hz"""
 f,p=S.welch(mono(x),R,nperseg=min(8192,len(x)));return float((f*p).sum()/(p.sum()+EPS))
def clicks(x,over=14.):
 """where single samples jump out of what is around them"""
 y=np.abs(np.convolve(mono(x),[1,-3,3,-1],'same'));m=np.sqrt(np.maximum(nd.uniform_filter1d(y**2,2048),0))+1e-7;i=np.flatnonzero(y>over*m);return i[np.r_[True,np.diff(i)>480]] if len(i) else i
def whistles(x,f0=2000,over=8.,least=15.,N=1024):
 """birds, crickets, pings: narrow and short, over dB above the middle of their pitch in a second and above their neighbours in the same moment. [(s, Hz, dB over the usual, dB under the loudest line)]. No listening model found one of them"""
 X=db(np.abs(stft(mono(x),N))**2+1e-14);h=N//4/R;a=X-np.repeat(nd.median_filter(X[::4],(47,1),mode='nearest'),4,0)[:len(X)];q=(a>over)&(X-nd.median_filter(X,(1,31),mode='nearest')>over)&(X>X.max()-60);q[:,:int(f0*N/R)]=q[:,int(15000*N/R):]=False;G,_=nd.label(q,np.ones((3,3)));o=[]
 for i,s in enumerate(nd.find_objects(G)):
  k=G[s]==i+1;t,f=s
  if (t.stop-t.start)*h<.035 or (f.stop-f.start)*R/N>1500 or k.sum()<9:continue
  e=np.where(k,X[s],-300);c=f.start+np.unravel_index(int(e.argmax()),e.shape)[1];u=float(e.max()-np.median(X[:,c]))
  if u>least:o.append((round(t.start*h,1),round(c*R/N),round(u),round(float(e.max()-X.max()))))
 return o
# ---- cutting, layers, level ----
def fade(x,a=.003,b=.02):
 """fades in over a seconds and out over b, both rounded"""
 x=x.copy();i,o=min(n_(a),len(x)),min(n_(b),len(x));s=(1,)*(x.ndim-1)
 if i:x[:i]*=(np.sin(np.linspace(0,np.pi/2,i,endpoint=False))**2).reshape(-1,*s)
 if o:x[-o:]*=(np.cos(np.linspace(0,np.pi/2,o))**2).reshape(-1,*s)
 return x
def at(x,s):
 """x, s seconds later (earlier if negative)"""
 k=n_(s);return x[-k:] if k<0 else np.concatenate([np.zeros((k,)+x.shape[1:]),x])
def level(x,l=-23.,kind='bed'):return x*amp(l-loud(x,kind))
def mix(*L,kind='bed',sec=None):
 """layers (sound, dB) or (sound, dB, seconds later): each is brought to the same loudness first, so that the dB say what one hears"""
 Y=[]
 for l in L:
  x,g,t=(l+(0,))[:3];x=level(x,-23+g,kind);Y.append(at(x,t))
 if any(y.ndim==2 for y in Y):Y=[two(y) for y in Y]
 n=n_(sec) if sec else max(map(len,Y)) if kind=='one' else min(map(len,Y));o=np.zeros((n,)+Y[0].shape[1:])
 for y in Y:o[:min(n,len(y))]+=y[:n]
 return o
def takes(x,n=99,sec=1.,gap=.25,over=12.,pre=.004,f=80,tail=.25):
 """cuts single sounds out of a recording: every rise by more than `over` dB, the n loudest, in the order in which they come. A take ends where the next one starts"""
 y=np.abs(S.sosfilt(S.butter(2,f,'hp',fs=R,output='sos'),mono(x)));h=96;e=nd.maximum_filter1d(y,480)[::h];l=20*np.log10(e+1e-7);b=nd.minimum_filter1d(l,int(.08*R/h),origin=int(.04*R/h)-1);o=[]
 for i in np.flatnonzero(l>b+over):
  if not o or (i-o[-1])*h>gap*R:o.append(int(i))
 E=[l[i:i+int(.1*R/h)].max() for i in o];k=sorted(sorted(range(len(o)),key=lambda j:-E[j])[:n]);out=[]
 for j in k:
  a=max(0,o[j]*h-n_(pre)-240);z=min(len(x),a+n_(sec),(o[j+1]*h-n_(pre)) if j+1<len(o) else len(x))
  # the first sample that matters, to 1 ms
  s=y[a:z];p=s[:n_(.12)].max();a+=max(0,int(np.argmax(s>p*.05))-n_(pre));out.append(fade(x[a:z],min(.002,pre),(z-a)/R*tail))
 return out
def attack(x,least=10.,h=48):
 """where the hardest blow in x begins, in samples: the greatest rise of the level within 8 ms, among the places that come within `least` dB of the loudest"""
 m=np.abs(hp(mono(x),70));e=np.sqrt(np.convolve(m[:len(m)//h*h].reshape(-1,h).max(1)**2,[.25,.5,.25],'same'));E=20*np.log10(e/(e.max()+EPS)+1e-4);v=np.concatenate([np.full(24,E[:12].min()),E,np.full(8,-80)])
 up=np.array([v[i+24:i+32].max() for i in range(len(E))]);low=np.array([v[i+8:i+22].mean() for i in range(len(E))]);i=int(np.argmax(np.where(up>-least,up-low+.6*up,-999)));q=e[i:i+8].max() if len(e[i:i+8]) else e[i];j=i+int(np.argmax(e[i:i+8]))
 while j>0 and j>i-6 and e[j-1]>q*.09:j-=1
 return max(0,j*h)
def one(k,t,sec,sp=1.,gain=0,ch=None,pre=.002,tail=.35,look=.12,after=.12,fall=None):
 """one single event out of a recording: the hardest blow between `look` before and `after` behind second t, cut from its very start, sec seconds long as it will be heard, played at the speed sp.
 tail: share of the length that is faded out; fall: seconds in which it sinks by 20 dB on top of what it does by itself"""
 a=max(0,t-look);x=raw(k,a,t+after+sec*sp+.3,ch,gain);i=attack(x[:n_(t-a+after)]);x=x[max(0,i-n_(pre*sp)):][:n_(sec*sp)+64]
 if sp!=1:x=speed(x,sp)
 x=x[:n_(sec)]
 if fall:x=x*on_(10**(-np.maximum(0,np.arange(len(x))/R-pre-.01)/fall),x)
 return fade(x,min(.0012,pre*.7),len(x)/R*tail)
def env(x,rise=.01,hold=.05,fall=.5):
 """the shape of a blow for something that goes on: up within `rise` seconds, held, then 20 dB down in `fall` seconds and on"""
 t=np.arange(len(x))/R;e=np.sin(np.pi/2*np.clip(t/max(rise,1e-4),0,1))**2*10**(-np.maximum(0,t-rise-hold)/fall);return x*on_(e,x)
on_=lambda v,x:v if x.ndim==1 else v[:,None]
def bed(k,a,b,sp=1.,ch=None,sec=None):
 """a stretch of a recording at the speed sp; seconds are those of the recording"""
 x=raw(k,a,b,ch);x=speed(x,sp) if sp!=1 else x;return x if sec is None else x[:n_(sec)]
def trim(x,floor=-55.,end=.06):
 """ends a single sound where it has sunk to `floor` dB below its loudest 5 ms"""
 e=np.sqrt(nd.uniform_filter1d(mono(x)**2,240));i=np.flatnonzero(e>e.max()*amp(floor));return fade(x[:min(len(x),i[-1]+n_(end))],0,end)
# ---- colour ----
def _sos(x,s,zero):return S.sosfiltfilt(s,x,axis=0) if zero else S.sosfilt(s,x,axis=0)
def hp(x,f,o=2,zero=False):return _sos(x,S.butter(o,f,'hp',fs=R,output='sos'),zero)
def lp(x,f,o=2,zero=False):return _sos(x,S.butter(o,f,'lp',fs=R,output='sos'),zero)
def bp(x,a,b,o=2,zero=False):return _sos(x,S.butter(o,[a,b],'band',fs=R,output='sos'),zero)
def notch(x,fs,q=30):
 for f in np.atleast_1d(fs):x=S.sosfiltfilt(S.tf2sos(*S.iirnotch(f,q,R)),x,axis=0)
 return x
def curve(x,H):
 """any gain over frequency without a shift in time: H(f) in dB"""
 n=len(x);m=1<<int(np.ceil(np.log2(n+R//4)));f=np.fft.rfftfreq(m,1/R);g=amp(H(np.maximum(f,1.)));return np.fft.irfft(np.fft.rfft(x,m,axis=0)*(g if x.ndim==1 else g[:,None]),m,axis=0)[:n]
def shut(x,f,w=400):
 """nothing above f, steeper than any filter: where a lossy source breaks off, single bins tinkle"""
 return curve(x,lambda q:np.interp(q,(f,f+w),(0,-90)))
def eq(x,*P):
 """equaliser through points (Hz, dB), smooth in between, flat outside"""
 a=np.log2([p[0] for p in P]);b=[p[1] for p in P];return curve(x,lambda f:np.interp(np.log2(f),a,b))
def bell(x,f0,g,oct=1.):
 """one bell: g dB at f0, `oct` octaves wide"""
 return curve(x,lambda f:g*np.exp(-.5*(np.log2(f/f0)/(oct/2.35))**2))
def match(x,to,amount=1.,limit=12.,lo=30,hi=16000):
 """gives x the colour of another sound (or of a list of thirds), at most `limit` dB up or down"""
 d=(to if isinstance(to,(list,np.ndarray)) and len(to)==len(THIRDS) else thirds(to))-thirds(x);k=(THIRDS>=lo)&(THIRDS<=hi);d=np.clip(nd.gaussian_filter1d((d-np.median(d[k]))[k],.7),-limit,limit)*amount;return eq(x,*zip(THIRDS[k],d))
def speed(x,r):
 """tape speed: .5 is half as fast and an octave down"""
 return soxr.resample(x,R*r,R,'VHQ')
def warp(x,p):
 """reads x at places p (samples, may be anywhere in between), for changing speeds"""
 y=np.asarray(soxr.resample(x,R,4*R,'VHQ'));return nd.map_coordinates(y,[np.asarray(p)*4],order=3,mode='nearest') if x.ndim==1 else np.stack([nd.map_coordinates(y[:,c],[np.asarray(p)*4],order=3,mode='nearest') for c in range(x.shape[1])],1)
def sat(x,drive=6.,wet=1.,odd=.0):
 """warm overload: drive in dB over a peak of 1. odd: how unsymmetrical"""
 p=np.abs(x).max()+1e-12;y=S.resample_poly(x/p,4,1,axis=0)*amp(drive);y=(np.tanh(y+odd)-np.tanh(odd));y=S.resample_poly(y,1,4,axis=0)[:len(x)];y*=np.sqrt((x**2).mean()/((y**2).mean()+EPS));return x*(1-wet)+y*wet
def punch(x,attack=6.,body=0.,ms=12.):
 """transient shaper: attack and what follows, in dB"""
 e=np.abs(two(x)).max(1);f=S.lfilter([1],[1,-np.exp(-1/(.0008*R))],nd.maximum_filter1d(e,48));a=np.exp(-1/(ms/1000*R));s=S.lfilter([1-a],[1,-a],f*(1-np.exp(-1/(.0008*R))));f=f*(1-np.exp(-1/(.0008*R)));d=np.clip(20*np.log10((f+1e-6)/(s+1e-6))/12,0,1);g=amp(nd.uniform_filter1d(attack*d+body*(1-d),96));return x*(g if x.ndim==1 else g[:,None])
def _slow(p,w):
 """a power, smoothed over w seconds, in blocks of 5 ms: long windows cost nothing"""
 h=240;m=len(p)//h+1;q=np.pad(p,(0,m*h-len(p)),mode='edge').reshape(m,h).mean(1);q=nd.gaussian_filter1d(q,max(.6,w*R/2/h),mode='nearest');return np.interp(np.arange(len(p)),(np.arange(m)+.5)*h,q)
def even(x,amount=1.,w=1.,limit=12.,ear=False):
 """rides the level: takes out what moves slower than w seconds. ear: goes by loudness instead of power"""
 m=mono(x);l=np.sqrt(_slow((S.sosfilt(KW,m) if ear else m)**2,w))+1e-9;g=np.clip((np.median(l)/l)**amount,amp(-limit),amp(limit));return x*(g if x.ndim==1 else g[:,None])
def lively(x,much=1.8,edges=(140,380,1000,2600,6500),fast=.008,slow=1.5,limit=12.):
 """makes the movement a recording has by itself larger: in every band the level within `fast` seconds is pushed away from its mean over `slow` seconds, `much` times as far (1: unchanged). Four engines at once average each other out into noise; what goes in must therefore move more than one engine does"""
 def f(v):
  o=0;rest=v
  for e in list(edges)+[None]:
   if e:q=S.butter(2,e,'lp',fs=R,output='sos');b=S.sosfiltfilt(q,rest);rest=rest-b
   else:b=rest
   h=48;m=np.pad(b,(0,-len(b)%h)).reshape(-1,h);p=(m**2).mean(1)+1e-16;w=max(1,int(fast*1000));k=int(slow*1000);E=nd.uniform_filter1d(p,w,mode='reflect');M=nd.uniform_filter1d(p,k,mode='reflect');g=np.clip((much-1)*5*np.log10(E/M),-limit,limit);t=np.arange(len(g))*h+h/2;y=b*amp(np.interp(np.arange(len(b)),t,g));o=o+y*np.sqrt((b**2).mean()/((y**2).mean()+EPS))
  return o
 return on(f,x)
def gate(x,floor=-50.,down=20.,ms=30.):
 """expander: what lies below `floor` dB under the peak sinks by up to `down`"""
 e=np.sqrt(nd.uniform_filter1d(mono(x)**2,n_(ms/1000)));l=20*np.log10(e/e.max()+1e-9);g=amp(nd.uniform_filter1d(np.clip((l-floor)*1.5,-down,0),n_(ms/1000)));return x*(g if x.ndim==1 else g[:,None])
def room(x,ir,wet=-12.,dry=0.):
 """puts x into a recorded room. ir: sound of the room, starting with its blow"""
 ir=ir/np.sqrt((two(ir)**2).sum(0).mean());y=S.fftconvolve(two(x),two(ir),axes=0)*amp(wet);y[:len(x)]+=two(x)*amp(dry);return y if x.ndim==2 or ir.ndim==2 else y[:,0]
# ---- cleaning ----
def denoise(x,noise,amount=15.,N=2048,over=1.5,hold=.97):
 """takes steady noise out: noise is a piece of it (array, or seconds (a,b) of x). amount: at most so many dB. Follows the level smoothly, so nothing chirps"""
 if isinstance(noise,tuple):noise=x[n_(noise[0]):n_(noise[1])]
 def one(x,q):
  Q=(np.abs(stft(q,N))**2)[4:-4].mean(0);Q=nd.gaussian_filter1d(Q,1.5)*over;X=stft(x,N);P=np.abs(X)**2;G=np.empty_like(P);lo=amp(-amount);last=np.ones(len(Q))*lo
  for i in range(len(P)):
   r=P[i]/(Q+EPS);prior=hold*last+(1-hold)*np.maximum(r-1,0) if i else np.maximum(r-1,0);prior=np.maximum(prior,.5*np.maximum(r-1,0)*(r>4));g=np.maximum(prior/(1+prior),lo);last=g*g*r;G[i]=g
  return istft(X*nd.gaussian_filter1d(G,.8,axis=1),len(x),N)
 return one(x,mono(noise)) if x.ndim==1 else np.stack([one(x[:,c],noise[:,c] if noise.ndim==2 else noise) for c in range(x.shape[1])],1)
def dehum(x,f0=60,n=12,q=40,over=6.):
 """notches out the mains and those of its harmonics that really stand out"""
 f,p=S.welch(mono(x),R,nperseg=min(1<<16,len(x)));l=db(p);F=[]
 for k in range(1,n+1):
  a=(f>k*f0*.99-.6)&(f<k*f0*1.01+.6);b=(f>k*f0-12)&(f<k*f0+12)&~a
  if a.any() and b.any() and l[a].max()>np.median(l[b])+over:F.append(f[a][l[a].argmax()])
 return notch(x,F,q) if F else x
def declick(x,over=14.,w=24):
 """mends single clicks: the samples round each are drawn again from what lies before and behind (least squares on a predictor of order 32)"""
 def one(x):
  x=x.copy()
  for c in clicks(x,over):
   a,b=max(600,c-w),min(len(x)-600,c+w)
   if b<=a:continue
   s=x[a-512:b+512].copy();u=np.r_[s[:512],s[512+b-a:]];r=S.correlate(u,u,'full')[len(u)-1:][:33];r[0]*=1.0001
   try:h=np.linalg.solve(np.array([[r[abs(i-j)] for j in range(32)] for i in range(32)]),r[1:])
   except np.linalg.LinAlgError:continue
   e=np.r_[1,-h];n=b-a;z=s[512-32:512+n+32].copy();z[32:32+n]=0;M=np.zeros((n+32,n));t=np.zeros(n+32)
   for i in range(n+32):
    t[i]=-(e*z[i:i+33][::-1]).sum()
    for j in range(33):
     q=i+32-j-32
     if 0<=q<n:M[i,q]=e[j]
   x[a:b]=np.linalg.lstsq(M,t,rcond=None)[0]
  return x
 return on(one,x)
def declip(x,top=.985):
 """rounds flat tops: the samples at the ceiling are drawn again through their neighbours"""
 def one(x):
  p=np.abs(x).max();h=np.abs(x)>=p*top;run,k=nd.label(h);y=x.copy()
  for s in nd.find_objects(run):
   a,b=s[0].start,s[0].stop
   if b-a>=3 and a>8 and b<len(x)-8:i=np.r_[a-8:a,b:b+8];from scipy.interpolate import CubicSpline;y[a:b]=np.sign(x[a])*np.maximum(np.abs(CubicSpline(i,x[i])(np.arange(a,b))),np.abs(x[a:b]))
  return y
 return on(one,x)
# ---- loops and beds ----
def loop(x,sec=None,cross=.4,span=.5,seed=0):
 """a loop without a seam: ends flow into the start over `cross` seconds where the waves fit best. The length may give by `span` seconds. Returns the loop alone; Pack adds the overlap"""
 m=mono(x);c=n_(cross);sec=sec or len(x)/R-cross-span;L0=n_(sec);best=(-2,0,0);lo=S.resample_poly(m,1,8);k=c//8
 for a in np.linspace(0,max(0,len(m)-L0-c-n_(span)-1),7).astype(int):
  q=lo[a//8:a//8+k];z=lo[(a+L0)//8:(a+L0)//8+k+n_(span)//8]
  if len(z)<k:continue
  r=S.fftconvolve(z,q[::-1],'valid')/np.sqrt(np.maximum(S.fftconvolve(z*z,np.ones(k),'valid'),1e-12)*(q*q).sum()+EPS);i=int(r.argmax())
  if r[i]>best[0]:best=(float(r[i]),a,L0+i*8)
 r,a,L=best;L=L//48*48;t=np.linspace(0,np.pi/2,c,endpoint=False);u,v=np.sin(t),np.cos(t);A,B=m[a:a+c],m[a+L:a+L+c]
 r=float((A*B).sum()/np.sqrt((A*A).sum()*(B*B).sum()+EPS));g=1/np.sqrt(np.maximum(u*u+v*v+2*max(r,0)*u*v,1e-9)) # equal power for noise, equal sum for tones, and all between
 y=x[a:a+L].copy();s=(slice(None),)+(None,)*(x.ndim-1);y[:c]=x[a:a+c]*(u*g)[s]+x[a+L:a+L+c]*(v*g)[s];return y
padded=lambda x:np.concatenate([x[-PAD:],x,x[:PAD]])
def shuffle(x,sec,piece=(2.5,5.),cross=1.,seed=0):
 """a bed as the engine plays it: pieces from random places, never within a second of the last four starts"""
 g=np.random.default_rng(seed);n=n_(cross);N=n_(sec);up=np.sin(np.linspace(0,np.pi/2,n));o=np.zeros((N+n_(piece[1]+cross),)+x.shape[1:]);t=0;last=[];s=(slice(None),)+(None,)*(x.ndim-1)
 while t<N:
  k=min(len(x)-8,n_(g.uniform(*piece))+n)
  for _ in range(12):
   a=int(g.random()*(len(x)-k))
   if not any(abs(a-q)<R for q in last):break
  last=(last+[a])[-4:];y=x[a:a+k].copy();y[:n]*=up[s];y[-n:]*=up[::-1][s];o[t:t+k]+=y;t+=k-n
 return o[:N]
def chain(*X,cross=1.5,alike=.7):
 """several stretches one after the other, for a bed: more to choose from without laying them over each other, which would average their life away. alike: how far their colours are brought together"""
 T=np.mean([thirds(level(x,-23)) for x in X],0);o=None;m=n_(cross);k=np.arange(m)/m
 for x in X:
  u=thirds(level(x,-23));g=np.clip(alike*(T-u),-9,9);k_=(THIRDS>30)&(THIRDS<16000)&(np.maximum(T,u)>max(T.max(),u.max())-55);x=level(curve(x,lambda f:np.interp(np.log(np.maximum(f,20)),np.log(THIRDS[k_]),nd.gaussian_filter1d(g[k_],1.))),-23)
  o=x if o is None else np.concatenate([o[:-m],o[-m:]*on_(np.cos(k*np.pi/2),x)+x[:m]*on_(np.sin(k*np.pi/2),x),x[m:]])
 return o
def wide(x,seed=0,sec=None):
 """a mono bed as the engine makes it wide: one row of pieces left, another right"""
 sec=sec or len(x)/R*3;return np.stack([shuffle(mono(x),sec,seed=seed),shuffle(mono(x),sec,seed=seed+1)],1)
# ---- machines that run up ----
def track(x,lo,hi,hop=.01,N=8192,step=25.,orders=(1,),seed=None,up=False):
 """follows a gliding line between lo and hi Hz: the brightest way through the spectrogram that never jumps by more than `step` cents a hop. orders: harmonics that are counted with it.
 seed: [(second, Hz),...] places the line must pass. up: it may only rise. Returns Hz every hop seconds"""
 h=n_(hop);x=mono(x);P=np.abs(stft(x,N,h)[N//h-N//(2*h):])**2;f=np.fft.rfftfreq(N,1/R);K=int(1200*np.log2(hi/lo)/10)+1;F=lo*2**(np.arange(K)*10/1200);E=np.zeros((len(P),K))
 for o in orders:
  q=F*o;ok=q<R/2*.95;b=np.clip(np.searchsorted(f,q),1,len(f)-2);l=db(np.maximum(np.maximum(P[:,b-1],P[:,b]),P[:,b+1]));bg=nd.median_filter(l,(1,41),mode='nearest');E+=np.where(ok,np.clip(l-bg,-3,25),0)
 for t,v in seed or []:i=min(len(E)-1,int(t/hop));E[i]-=1e3*(np.abs(1200*np.log2(F/v))>60)
 w=max(1,int(step/10));C=E[0].copy();back=np.zeros(E.shape,np.int32)
 for i in range(1,len(E)):
  best=np.full(K,-1e18);arg=np.zeros(K,np.int32)
  for d in range(0 if up else -w,w+1):
   s=np.full(K,-1e18)
   if d>=0:s[d:]=C[:K-d]-.15*abs(d)
   else:s[:d]=C[-d:]-.15*abs(d)
   m=s>best;best[m]=s[m];arg[m]=d
  C=best+E[i];back[i]=arg
 k=int(C.argmax());o=np.empty(len(E))
 for i in range(len(E)-1,-1,-1):
  o[i]=F[k];k-=back[i][k]
 return nd.gaussian_filter1d(o,5)
def split(x,N=8192,over=6.,width=41):
 """takes a machine apart: what stands as a line above the breath around it, and the breath. tones+breath is the recording"""
 def one(x):
  X=stft(x,N);A=np.abs(X);l=np.log(nd.gaussian_filter1d(A,1.2,axis=0)+1e-9);fl=nd.median_filter(l,(1,width),mode='nearest');d=(l-fl)*8.686;m=1/(1+np.exp(-(d-over)*1.2));m=nd.maximum_filter(m,(1,3));b=X*(1-m)+X*m*np.minimum(1,np.exp(fl)/(A+1e-9));y=istft(b,len(x),N);return x-y,y
 if x.ndim==1:return one(x)
 q=[one(x[:,c]) for c in range(x.shape[1])];return np.stack([a for a,_ in q],1),np.stack([b for _,b in q],1)
def steady(x,n,to,hop=.01):
 """bends a recording whose revolutions are n (every hop seconds) so that it runs at `to` all the time: tones of a run-up become fit for a loop"""
 v=np.interp(np.arange(len(x))/R,np.arange(len(n))*hop,n);p=np.cumsum(v)/to;return warp(x,np.interp(np.arange(int(p[-1])),p,np.arange(len(x))))
def pull(x,over=5.,N=8192,wide=.011):
 """only the lines of a machine that runs steadily (after steady()): a fixed comb of gates, set where the spectrum over the whole time has a line. Each line keeps its own trembling and wandering (wide: share of its pitch).
 Returns the lines and a list of (Hz, dB over the breath)"""
 X=stft(x,N);f=np.fft.rfftfreq(N,1/R);g=np.geomspace(60,20000,2400);q=nd.gaussian_filter1d(np.interp(g,f,db((np.abs(X)**2).mean(0))),2.);fl=nd.percentile_filter(q,30,size=121);top=(q>=nd.maximum_filter1d(q,13))&(q>fl+over);L=[(float(g[i]),float(q[i]-fl[i])) for i in np.flatnonzero(top)];m=np.zeros(len(f))
 for c,_ in L:m=np.maximum(m,np.clip(1.7-np.abs(f-c)/max(2.2*f[1],wide*c),0,1))
 return istft(X*np.sin(m*np.pi/2)**2,len(x),N),L
def speeds(P,sec,full=1.,hop=.01):
 """revolutions every hop seconds from a few points (second, Hz of a line); between stretches that are more than 60 s apart, and outside, nothing is known. full: Hz at full speed"""
 t=np.arange(0,sec,hop);n=np.full(len(t),np.nan)
 for run in P:
  k=(t>=run[0][0])&(t<=run[-1][0]);n[k]=np.interp(t[k],*zip(*run))/full
 return n
def crown(y,top,f,drop=3.,slow=1.5,soft=9000):
 """goes on above f, where y breaks off (a lossy source played slower), with what another recording has there: as loud above the edge as y is just below it, less drop dB, and falling from soft Hz on"""
 k=min(len(y),len(top));y,top=y[:k],top[:k];r=lambda x,a,b:np.sqrt(np.maximum(nd.uniform_filter1d(mono(bp(x,a,b,3))**2,n_(slow)),0))+EPS
 g=np.clip(r(y,f*.74,f*.93)/r(top,f*1.05,f*1.34),0,30)*amp(-drop);return lp(y,f*1.04,4)+lp(hp(top,f*1.02,4),soft,1)*on_(g,top)
def ramp(x,n,seconds=20.,lo=.05,hi=1.08,piece=.35,law=None,tol=.012,seed=5,hop=.01):
 """lays the runs of a machine out so that its revolutions rise from lo to hi over `seconds`. n: revolutions every hop seconds, any shape (up, down, resting), nan where nothing is known.
 Pieces of .35 s are taken wherever the machine ran at the speed that is wanted, each a little faster or slower where it did not quite. law: position 0..1 -> revolutions. Returns the sound and its revolutions every hop seconds"""
 g=np.random.default_rng(seed);law=law or (lambda u:lo+(hi-lo)*u);L=n_(piece);H=L//2;N=n_(seconds);w=np.sin(np.pi*(np.arange(L)+.5)/L);o=np.zeros(N+2*L);last=[];m=int(piece/hop);ok=~np.isnan(n)&(np.arange(len(n))<min(len(n),int(len(x)/R/hop))-m-2);run=nd.minimum_filter1d(ok.astype(int),m+1,origin=-(m//2));idx=np.flatnonzero(ok&(run>0));V=n[np.minimum(idx+m//2,len(n)-1)]
 for i in range(0,N+L,H):
  v=law(min(1,i/N));d=np.abs(np.log(np.maximum(V,1e-3)/max(v,1e-3)));c=np.flatnonzero(d<=max(tol,d.min()+.004))
  for _ in range(12):
   k=idx[c[g.integers(len(c))]]
   if not any(abs(k-q)<m for q in last):break
  last=(last+[k])[-4:];r=min(1.25,max(.8,v/max(1e-3,n[min(k+m//2,len(n)-1)])));q=np.minimum(k*hop*R+np.arange(L)*r,len(x)-2);j=q.astype(int);o[i:i+L]+=(x[j]+(x[j+1]-x[j])*(q-j))*w
 return o[H:N+H],np.array([law(min(1,k*hop/seconds)) for k in range(int(seconds/hop)+1)])
# ---- files ----
def low(x,rate):
 """what is left of x when the browser decodes it at a low rate"""
 return x if rate>=R else soxr.resample(soxr.resample(x,R,rate,'VHQ'),rate,R,'VHQ')[:len(x)]
def encode(f,x,kbps):
 """Opus in Ogg. Exactly as long as x"""
 x=np.asarray(x,'<f4');c=1 if x.ndim==1 else x.shape[1];os.makedirs(os.path.dirname(os.path.abspath(f)),exist_ok=True)
 r=subprocess.run([FF+'ffmpeg','-y','-v','error','-f','f32le','-ar',str(R),'-ac',str(c),'-i','-','-map_metadata','-1','-fflags','+bitexact','-flags:a','+bitexact','-c:a','libopus','-b:a',f'{kbps}k','-vbr','on','-application','audio','-frame_duration','20','-f','ogg',f],input=x.tobytes(),capture_output=True)
 if r.returncode:raise RuntimeError(r.stderr.decode()[-300:])
def decode(f,rate=R):
 """the file as the page gets it: decoded, at its low rate, brought back to 48 kHz for measuring"""
 x,r=sf.read(f,dtype='float64',always_2d=True);assert r==R,f;x=x[:,0] if x.shape[1]==1 else x;return low(x,rate)
KBPS={16000:40,24000:56,48000:80}
def finish(f,x,kind,rate=R,kbps=None,lufs_=-23.,ceil=-1.):
 """loudness, ceiling, code, and measured again from the finished file. Returns (loudness, seconds, bytes)"""
 kbps=kbps or int(KBPS[rate]*(1.6 if x.ndim==2 else 1));x=x-x.mean(0) if kind!='one' else x
 if kind=='loop':k=min(len(x),R);x=hp(np.concatenate([x[-k:],x,x[:k]]),16,2,True)[k:k+len(x)] # round the seam, or the filter would leave a step there
 else:x=hp(x,16 if kind!='one' else 12,2,zero=kind!='one')
 y=padded(x) if kind=='loop' else x;y=low(y,rate);g=lufs_-loud(y,kind)
 for _ in range(4):
  encode(f,y*amp(g),kbps);z=decode(f,rate);p=peak(z);l=loud(z,kind)
  # The code eats up to 1.5 dB of crackling: that is given back where the peaks leave room.
  if p>ceil:g-=p-ceil+.05
  elif l<lufs_-.25 and p<ceil-.3:g+=min(lufs_-l,ceil-.1-p)
  else:break
 return loud(z,kind),len(x)/R,os.path.getsize(f)
class Pack:
 """one pack of the bank: cues, files, credits"""
 def __init__(s,name):s.name=name;s.todo={};s.dir=f'{SOUND}/{name}';s.json=f'{HERE}/cues/{name}.json'
 def cue(s,name,kind,bus,top=-30,rate=R,what='',kbps=None,lufs=-23.,**more):
  """kind one, loop, bed or ramp. more goes into the cue as it is (piece, cross, width, at, drift, max, cents, dB, size ...). The function returns the takes; a ramp returns (sound, revolutions)"""
  def f(fn):s.todo[name]=(fn,dict(kind=kind,bus=bus,top=top,rate=rate,what=what,kbps=kbps,lufs=lufs,more=more));return fn
  return f
 def build(s,name):
  fn,o=s.todo[name];used.clear();cuts.clear();T=fn();k=o['kind'];extra={}
  if isinstance(T,dict):extra={a:b for a,b in T.items() if a!='takes'};T=T['takes']
  if k=='ramp' and isinstance(T,tuple):
   x,n=T;q=f'{name}.n.json';os.makedirs(s.dir,exist_ok=True);json.dump([round(float(v),4) for v in n],open(f'{s.dir}/{q}','w'));T=[x];extra['n']={'step':round(len(x)/R/(len(n)-1),6),'from':round(float(n[0]),4),'to':round(float(n[-1]),4),'file':q};extra.setdefault('grain',{'len':.16,'over':4,'spread':.09})
  T=[T] if isinstance(T,np.ndarray) else T;F=[name+(f'_{i+1}' if len(T)>1 else '')+'.ogg' for i in range(len(T))]
  for g in glob.glob(f'{s.dir}/{name}.ogg')+[g for g in glob.glob(f'{s.dir}/{name}_*.ogg') if re.fullmatch(re.escape(name)+r'_\d+\.ogg',os.path.basename(g))]:
   if os.path.basename(g) not in F:os.remove(g)
  M=[finish(f'{s.dir}/{f}',x,k,o['rate'],o['kbps'],o['lufs']) for f,x in zip(F,T)];l=min(m[0] for m in M)
  # One number stands for all takes, so the others follow the one whose peak holds it down.
  if max(m[0] for m in M)>l+.3:M=[m if m[0]<=l+.3 else finish(f'{s.dir}/{f}',x,k,o['rate'],o['kbps'],l) for m,f,x in zip(M,F,T)]
  D={'bus':o['bus'],'kind':k,'takes':F,'rate':o['rate'],'lufs':round(float(np.mean([m[0] for m in M])),2),'top':o['top'],'pack':s.name,**({'pad':PAD} if k=='loop' else {}),**({'piece':[2.5,5],'cross':1.0,'width':.8} if k=='bed' else {}),**({'max':3,'cents':50,'dB':1.5} if k=='one' else {}),**extra,**o['more'],'seconds':[round(m[1],3) for m in M],'what':o['what']}
  return name,D,[dict(title=u['title'],author=u['author'],licence=u['licence'],address=u['address'],file=u['file'].replace(AUDIO+'/',''),cuts=cuts[u['file']]) for u in used],sum(m[2] for m in M)
 def main(s,argv=None):
  from concurrent.futures import ProcessPoolExecutor
  a=[v for v in (sys.argv[1:] if argv is None else argv) if '=' not in v];w=int(next((v[5:] for v in sys.argv if v.startswith('jobs=')),4));N=a or list(s.todo);bad=[n for n in N if n not in s.todo]
  if bad:sys.exit('no such cue: '+' '.join(bad))
  os.makedirs(HERE+'/cues',exist_ok=True);C=json.load(open(s.json,encoding='utf8')) if os.path.exists(s.json) else {};src=C.pop('_from',{});fail=[]
  import __main__
  # A new process takes seconds to load scipy: a few cues are made faster in this one.
  pool=ProcessPoolExecutor(min(w,len(N))) if len(N)>3 and w>1 else None;J={n:pool.submit(_job,os.path.abspath(__main__.__file__),n) if pool else None for n in N}
  for n,j in J.items():
   try:_,D,U,b=j.result() if j else s.build(n);C[n]=D;src[n]=U;print(f"{n:14}{D['kind']:5}{len(D['takes']):3} x {np.mean(D['seconds']):5.2f} s {D['lufs']:7.2f} LUFS {b/1000:7.0f} kB",flush=True)
   except Exception as e:fail.append(n);print(f'{n:14}FAILED',type(e).__name__,str(e)[:300],flush=True)
  if pool:pool.shutdown()
  # Two runs may have made different cues at the same time: only what was made here is written over what lies there now.
  if os.path.exists(s.json):
   O=json.load(open(s.json,encoding='utf8'));o=O.pop('_from',{});C={**O,**{n:C[n] for n in N if n in C}};src={**o,**{n:src[n] for n in N if n in src}}
  C={n:C[n] for n in s.todo if n in C};src={n:src[n] for n in C if n in src};s.write(C,src)
  if fail:sys.exit(1)
 def write(s,C,src):
  with open(s.json,'w',encoding='utf8',newline='\n') as f:f.write('{\n'+',\n'.join(f' {json.dumps(k)}:{json.dumps(v,ensure_ascii=False)}' for k,v in {**C,'_from':src}.items())+'\n}\n')
  T=lambda v:str(v).replace('|','/').replace('\n',' ').strip()
  with open(s.dir+'/CREDITS.md','w',encoding='utf8',newline='\n') as f:
   f.write(f'# Sources of the pack `{s.name}`\n\nEvery recording is CC0 or in the public domain. All were cut, layered and shaped for the game (`pipeline/sound`).\n\n| cue | file | title | author | licence | address |\n|---|---|---|---|---|---|\n')
   for n,U in src.items():
    d=C[n]['takes'];g=d[0] if len(d)==1 else f'{n}_1 to _{len(d)}.ogg'
    for u in U:f.write(f"| {n} | {g} | {T(u['title'])} | {T(u['author'])} | {T(u['licence'])} | {T(u['address'])} |\n")
def _job(path,name):
 import importlib.util as I
 q=I.spec_from_file_location('pack_file',path);m=I.module_from_spec(q);q.loader.exec_module(m);P=next(v for v in vars(m).values() if isinstance(v,Pack));return P.build(name)
