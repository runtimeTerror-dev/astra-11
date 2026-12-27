# Looks every finished file over. python -I pipeline/sound/check.py [pack ...] [cue ...] [-v]      one line per file that has something wrong, all lines with -v, ends with 1 if anything FAILS
# What it measures: loudness against bank.json, true peak, offset and flat tops, how high the sound reaches and whether it ends in a cliff (a lossy source), steady lines, single tones and mains hum,
# the floor under single sounds, clicks inside, cuts of the film the sound came with, the seam of loops, whistles in the surroundings (birds, crickets), whether a bed comes round or has events that give it away, takes that are the same twice, what is left in mono, length and size.
# A cue may say in its JSON why it is allowed to break a rule: "allow":{"lines":"a shaft is a line"}.
import os,sys,json,glob;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from lib import *
sys.stdout.reconfigure(encoding='utf8')
PLAN={} # length and number of takes as planned, from pipeline/sound/plan.json
p=HERE+'/plan.json'
if os.path.exists(p):PLAN=json.load(open(p))
def reach(x,rate=R,deep=38):
 """highest third of an octave within 50 dB of the loudest, and a cliff: where the level falls by 18 dB within a sixth of an octave, although the octave below still carries something one can hear (within deep dB of the strongest)"""
 t=thirds(x);i=np.flatnonzero(t>t.max()-50);f,q=S.welch(mono(x),R,nperseg=min(4096,len(x)));l=nd.uniform_filter1d(db(q*np.maximum(f,20)),5);c=0
 for a in np.geomspace(5000,min(17000,rate*.42),40):
  u,v=np.interp([a,a*2**(1/6)],f,l)
  if u-v>18 and u>l.max()-deep:c=a;break
 return float(THIRDS[i[-1]]),c
def note(x):
 """how much of a single sound is one single tone: the share of its strongest line (3 % wide) in everything above 100 Hz. A bell or a beep has nearly all of it there, a knock on metal spreads it"""
 m=mono(x);N=int(min(len(m),R*.35));f,q=S.welch(m,R,nperseg=N,nfft=max(N,16384));k=f>100;f,q=f[k],q[k];i=int(q.argmax());return float(q[np.abs(f-f[i])<max(.015*f[i],1.5*R/N)].sum()/(q.sum()+EPS)),float(f[i])
def look(cue,d,i):
 t=d['takes'][i];f=f"{SOUND}/{d['pack']}/{t}";k=d['kind'];bad,odd,ok=[],[],d.get('allow',{});say=lambda what,text,hard=True:(odd if what in ok or not hard else bad).append(text)
 if not os.path.exists(f):return dict(cue=cue,take=t,bad=['file is missing'],odd=[],line='')
 x=decode(f,d['rate']);z=decode(f);m=mono(x);sec=len(x)/R;kb=os.path.getsize(f)/1000;l=loud(x,k);p=peak(x)
 y=x[PAD:-PAD] if k=='loop' else x
 if abs(l-d['lufs'])>.5 and not(k=='one' and len(d['takes'])>1 and abs(l-d['lufs'])<1.):say('loudness',f"loudness {l:.1f}, the list says {d['lufs']:.1f}")
 if p>-.95:say('peak',f'true peak {p:.2f}')
 dc=abs(m.mean())/(np.abs(m).max()+EPS)
 if k!='one' and dc>.002:say('offset',f'offset {dc:.4f}')
 a=np.abs(z if z.ndim==1 else z[:,0]);h=(a[1:-1]>=a[:-2])&(a[1:-1]>a[2:])&(a[1:-1]>.985*a.max());flat=int(h.sum()) # what was clipped stops at the same height again and again
 if flat>max(6,2.5*sec):say('flat',f'{flat} peaks of the same height: clipped')
 r,c=reach(y,d['rate'],24 if k=='one' else 38)
 if d['rate']==R and r<4500:say('dull',f'nothing above {r:.0f} Hz: rate 24000 or 16000 would do',False)
 if c:say('cliff',f'cliff at {c/1000:.1f} kHz',c<9000 and d['rate']==R and k!='one')
 s,F,O=lines(y)
 if k=='one':
  s,w=note(y)
  if s>.6:say('note',f'{100*s:.0f}% of it is one tone of {w:.0f} Hz')
 elif s>{'bed':.35,'loop':.6,'ramp':.35}[k]:say('lines',f'{100*s:.0f}% of the energy in steady lines ({", ".join(f"{v:.0f}" for v in F[np.argsort(-O)][:5])} Hz)')
 for h in(50,60):
  g=[j for j,v in enumerate(F) if min(abs(v-n*h) for n in range(1,9))<1.6 and O[j]>12]
  if len(g)>=3 and k!='one':say('hum',f'mains hum: lines at {", ".join(f"{F[j]:.0f}" for j in g[:5])} Hz')
 if len(F) and k=='bed':
  # A line that stands far out of a bed is a note one learns.
  j=int(O.argmax())
  if O[j]>22:say('line',f'line at {F[j]:.0f} Hz, {O[j]:.0f} dB over what is around it')
 q=clicks(z if k!='loop' else z[PAD:-PAD]);q=q[(q>200)&(q<len(z)-200-2*PAD*(k=='loop'))]
 if k!='one' and len(q)>max(1,sec/6):say('clicks',f'{len(q)} clicks, first at {q[0]/R:.2f} s')
 e=np.sqrt(np.maximum(nd.uniform_filter1d(mono(z)**2,96),0));E=20*np.log10(e/e.max()+1e-9);fl=float(np.percentile(E,5));info=''
 if k=='one':
  j=int(np.argmax(E>-30))/R;tail=float(E[-n_(.002):].max());first=20*np.log10(np.abs(z[:3]).max()/np.abs(z).max()+1e-9);info=f'starts {1000*j:.0f} ms, ends {tail:.0f} dB'
  if tail>-36:say('end',f'ends at {tail:.0f} dB: cut off')
  if first>-20:say('start',f'the first sample stands at {first:.0f} dB: a click')
  if j>.03 and not d.get('slow'):say('late',f'the sound comes {1000*j:.0f} ms after the start')
 if k=='loop':
  L=len(x)-2*PAD;err=20*np.log10(np.std(x[:2*PAD]-x[L:L+2*PAD])/np.std(x)+1e-9);v=mono(z)[PAD:-PAD];st=abs(v[0]-v[-1])/(np.percentile(np.abs(np.diff(v)),90)+1e-9);n=n_(.05);A,B=thirds(v[-n:],2400),thirds(v[:n],2400);o=np.array([10*np.log10((10**(A[w:w+3]/10)).sum()/(10**(B[w:w+3]/10)).sum()) for w in range(6,27,3)]);info=f'overlap {err:.0f} dB, step {st:.1f}'
  if err>-7:say('overlap',f'the overlap does not match ({err:.0f} dB)')
  if st>4 and abs(v[0]-v[-1])>.03*np.std(v):say('seam',f'a step at the seam, {st:.1f} times the usual')
 if k in('bed','loop'):
  sd,mx=swing(y);A=again(y);w=max(abs(a) for a,_ in A) if A else 0;info=(info+f' swing {sd:.1f}, highest +{mx:.1f}, comes back {w:.2f}, life {life(y):.1f}').strip()
  if k=='bed' and w>.5:say('again',f'the recording comes back by itself ({w:.2f} after {[b for a,b in A if abs(a)==w][0]:.1f} s)')
  q,t0,h=cut(y)
  if q>3 and h>5:say('cut',f'the colour changes at once at {t0:.1f} s ({h:.0f} dB, {q:.1f} times the usual): a cut in the source?')
  if d['bus']=='environment':
   w=whistles(y)
   if w:say('whistles',f'{len(w)} whistles, '+', '.join(f'{b/1000:.1f} kHz at {a} s ({g} dB)' for a,b,g,_ in sorted(w,key=lambda v:-v[2])[:3])+': birds?',False)
  if k=='bed' and mx>8:say('event',f'an event stands {mx:.0f} dB out: it will be recognised')
 if x.ndim==2:
  h=10*np.log10((mono(x)**2).mean()/((x**2).mean()+EPS)+EPS);cr=float((x[:,0]*x[:,1]).mean()/np.sqrt((x[:,0]**2).mean()*(x[:,1]**2).mean()+EPS));info+=f' mono {h:.1f} dB, correlation {cr:.2f}'
  if h<-4.5:say('mono',f'loses {-h:.1f} dB in mono')
 P=PLAN.get(cue)
 if P:
  if not .7<=(sec-2*PAD/R*(k=='loop'))/P['sec']<=1.45:say('length',f"{sec:.1f} s, planned {P['sec']}",False)
  if i==0 and len(d['takes'])<P['takes']:say('takes',f"{len(d['takes'])} takes, planned {P['takes']}",False)
  if x.ndim!=P['ch']:say('channels',f"{x.ndim} channels, planned {P['ch']}",False)
 return dict(cue=cue,take=t,bad=bad,odd=odd,line=f"{t:22}{k:5}{sec:6.2f} s {l:6.1f} LUFS {p:5.1f} dBTP  reach {r/1000:4.1f}k  lines {100*s:3.0f}%  centre {centre(y):5.0f}  floor {fl:4.0f}  {kb:5.0f} kB  {info}",pic=thirds(y).tolist(),env=(lambda v:v[:50].tolist())(np.interp(np.arange(50)*.02,np.arange(len(E[::96]))*.002,E[::96])),kb=kb,lufs=l,peak=p)
def _look(a):
 try:return look(*a)
 except Exception as e:return dict(cue=a[0],take=a[1]['takes'][a[2]],bad=[f'{type(e).__name__}: {e}'],odd=[],line='')
if __name__=='__main__':
 from concurrent.futures import ProcessPoolExecutor
 a=[v for v in sys.argv[1:] if v[0]!='-'];C={};packs={os.path.basename(f)[:-5]:json.load(open(f,encoding='utf8')) for f in glob.glob(HERE+'/cues/*.json')}
 for n,D in packs.items():
  for k,d in D.items():
   if k[0]!='_' and (not a or n in a or k in a):C[k]=dict(d,pack=n)
 J=[(k,d,i) for k,d in C.items() for i in range(len(d['takes']))];T={};fails=0
 with ProcessPoolExecutor(4) as p:
  for (k,d,i),r in zip(J,p.map(_look,J)):
   T.setdefault(k,[]).append(r);fails+=bool(r['bad'])
   if r['bad'] or r['odd'] or '-v' in sys.argv:print(('FAILS ' if r['bad'] else 'odd   ' if r['odd'] else 'good  ')+r['line'],'|','; '.join(r['bad']+['('+o+')' for o in r['odd']]),flush=True)
 for k,Q in T.items():
  if C[k]['kind']!='one':continue
  # All takes of a cue have one loudness; the take with the highest peak sets it.
  l,p=[max(q.get(v,-99) for q in Q) for v in('lufs','peak')]
  if l<-23.6 and p<-2.5:print(f"FAILS {k}: {l:.1f} LUFS though the peaks leave room ({p:.1f})");fails+=1
  for i in range(len(Q)):
   for j in range(i):
    if 'pic' not in Q[i] or 'pic' not in Q[j]:continue
    u,v=np.array(Q[i]['pic']),np.array(Q[j]['pic']);w=(u>u.max()-45)|(v>v.max()-45);far=float(np.sqrt(((u-u.mean()-v+v.mean())[w]**2).mean()));g=float(np.corrcoef(Q[i]['env'],Q[j]['env'])[0,1])
    if far<1.5 and g>.97:print(f"FAILS {k}: takes {j+1} and {i+1} are the same sound (thirds {far:.1f} dB apart, envelopes {g:.2f})");fails+=1
 S_={}
 for k,Q in T.items():s=S_.setdefault(C[k]['pack'],[0,0]);s[0]+=len(Q);s[1]+=sum(q.get('kb',0) for q in Q)
 for n,(c,kb) in S_.items():print(f'{n}: {c} files, {kb/1000:.2f} MB')
 print(f'{sum(len(q) for q in T.values())} files, {fails} fail');sys.exit(1 if fails else 0)
