# Measures what the page will play. python -I measure.py [stems] [scenes] [name ...]
# stems: loudness, peak, how much lies under 120 Hz, standing lines, movement, what is left in mono, how well it is in tune with the others, size.
# scenes: every row of weights in src/sound/music.js, played four times with the stems at other places (nobody knows how they will meet), as the page does it: one after the other with 12 s over one another.
#  mud: how much louder the band 30 to 120 Hz of the sum is than that of its loudest stem.
import os,sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *;import stems
FILE=lambda n:f'{SOUND}/music/{n}.ogg'
@lru_cache(None)
def get(n,rate=1):
 x,r=sf.read(FILE(n),dtype='float64',always_2d=True);return x if rate==1 else np.stack([soxr.resample(x[:,c],R*rate,R,'HQ') for c in(0,1)],1)
def under(x,f=120):
 """share of the energy below f, and the same as the ear weighs it, dB"""
 F,p=S.welch(mono(x),R,nperseg=32768);k=F<f;w=np.abs(S.sosfreqz(KW,F,fs=R)[1])**2;return 10*np.log10(p[k].sum()/p.sum()),10*np.log10((p*w)[k].sum()/(p*w).sum())
GRID=np.array([D1*2**o*r for o in range(1,6) for r in STEP.values()])
def tune(x,lo=100,hi=700):
 """how far the held tones lie from the pitches all stems share: middle and spread in cents, by their power. Two stems that keep to them do not beat, they only shimmer as one large section does"""
 X=np.abs(stft(mono(x),131072,32768))**2;f=np.fft.rfftfreq(131072,1/R);i0,i1=np.searchsorted(f,(lo,hi));d=[];w=[]
 for p in X:
  i=np.arange(i0,i1);i=i[(p[i]>p[i-1])&(p[i]>=p[i+1])&(p[i]>1e-4*p[i0:i1].max())];a,b,c=np.log(p[i-1]+EPS),np.log(p[i]+EPS),np.log(p[i+1]+EPS);F=(i+.5*(a-c)/(a-2*b+c-EPS))*f[1];C=1200*np.log2(F[:,None]/GRID);C=C[np.arange(len(F)),np.abs(C).argmin(1)];k=np.abs(C)<35;d.append(C[k]);w.append(p[i][k])
 d,w=np.concatenate(d),np.concatenate(w)+EPS;m=(d*w).sum()/w.sum();return m,np.sqrt(((d-m)**2*w).sum()/w.sum())
def stream(n,sec,g,own):
 """a stem as music.js plays it"""
 rate=own.get('rate',1);x=get(own.get('file',n),rate);o=np.zeros((n_(sec),2));c=n_(12);one=bool(own);t=0 if one else -n_(g.uniform(0,30))
 while t<len(o):
  a=n_(own.get('at',g.random()*own.get('from',20))/rate);y=x[a:].copy()
  if not one:y[:c]*=ramp_(c)[:,None];y[-c:]*=ramp_(c)[::-1][:,None]
  i,j=max(0,t),min(len(o),t+len(y))
  if j>i:o[i:j]+=y[i-t:j-t]
  t+=len(y)+(n_(g.uniform(*own['again'])) if 'again' in own else len(o) if one else -c)
 return o
def scenes():
 """the weights as the page has them: read out of music.js, so that there is one table only"""
 s=open(ROOT+'/src/sound/music.js',encoding='utf8').read();q=lambda t:json.loads(re.sub(r'([\w]+):',r'"\1":',re.sub(r',\s*}','}',re.sub(r"'(\w+)'",r'"\1"',t)).replace(':.',':0.')));return q(re.search(r'SCENES=(\{.*?\n\})',s,re.S)[1]),q(re.search(r'const OWN=(\{.*?\}\})',s)[1])
def stem(n):
 x=get(n);u,w=under(x);t,s=tune(x);m=10*np.log10((mono(x)**2).mean()/((x**2).mean()+EPS));b=os.path.getsize(FILE(n))/1000
 return f'{n:8}{lufs(x):6.1f}{peak(x):6.1f}{u:7.1f}{w:9.1f} dB{100*lines(x)[0]:9.0f}%{life(x):7.1f}{life(x,3):6.1f}{m:9.1f}{t:+7.1f} +-{s:3.0f}{centre(x):7.0f}{b:7.0f}',b
ROUNDS=4
def scene(n):
 T,OWN=scenes();w=dict(T[n]);L=w.pop('lufs');base=L+23-10*np.log10(sum(10**(v/10) for k,v in w.items() if not OWN.get(k,{}).get('once')));V=[];Q=[];U=[];M=[]
 for k in range(ROUNDS):
  g=np.random.default_rng(100*k+7);P={s:stream(s,90,g,OWN.get(s,{}))*amp(v+base) for s,v in w.items()};x=sum(P.values());V.append(lufs(x));Q.append(loudest(x,3));U.append(under(x)[1])
  b=lambda y:10*np.log10((bp(mono(y),30,120)**2).mean()+EPS);M.append(b(x)-max(b(y) for y in P.values()))
 return f"{n:8}{L:6} {np.mean(V):6.1f} ({min(V):.1f} to {max(V):.1f}){np.mean(Q):10.1f}{np.mean(U):18.1f}{'':8}{np.mean(M):6.1f} ({max(M):.1f})"
if __name__=='__main__':
 from concurrent.futures import ProcessPoolExecutor
 a=sys.argv[1:];names=[n for n in a if n not in('stems','scenes')]
 with ProcessPoolExecutor(4) as ex:
  if 'scenes' not in a:
   print('stem      LUFS  peak  low part, weighted  lines movement 1s 3s   mono   cents off  middle   kB',flush=True);all_=0
   for t,b in ex.map(stem,[n for n in names or stems.ALL if os.path.exists(FILE(n))]):all_+=b;print(t,flush=True)
   print(f'all together {all_/1000:.2f} MB')
  if 'stems' not in a:
   print(f'\nscene    should  is, {ROUNDS} times         loudest 3 s  weighted part under 120 Hz   mud',flush=True)
   for t in ex.map(scene,[n for n in names or scenes()[0] if n in scenes()[0]]):print(t,flush=True)
