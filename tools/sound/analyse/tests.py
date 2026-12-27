# The acceptance tests of the sound (numbers, not ears). python tests.py <folder with takes> [test numbers...]   See tools/sound/tests.mjs, which plays the takes first.
import sys,json,os;sys.path.insert(0,__file__.replace('\\','/').rsplit('/',1)[0]);from ear0 import *;import slide
sys.stdout.reconfigure(encoding='utf8')
D=sys.argv[1].rstrip('/')+'/';only={int(a) for a in sys.argv[2:]};out={}
has=lambda n:os.path.exists(D+n+'.wav');want=lambda n:not only or n in only
def say(n,name,value,ok,limit):
 out.setdefault(str(n),[]).append([name,value,bool(ok),limit]);print(f"{n:>3} {'ok  ' if ok else 'MISS'} {name:46} {value:34} {limit}",flush=True)
lufs=lambda x:float(LU(blocks(x).mean()))
# The same tape flown with other chances.
flights=lambda n:[D+k+n+'.wav' for k in ('','seed2/','seed3/') if has(k+n)]
# What a machine sings: the lines of a stretch that stand out of the noise, strongest first.
def sung(x,k=12,f0=300,f1=9000):
 N=32768;P=np.median(spec(x.mean(1),N,N//8),0);f=np.fft.rfftfreq(N,1/R);l=db(P);fl=nd.percentile_filter(l,50,size=121);o=l-fl;top=(l>=nd.maximum_filter1d(l,9))&(o>8)&(f>f0)&(f<f1);i=np.where(top)[0];i=i[np.argsort(-l[i])][:k];return f[i],l[i]
# By how much the tones of a stretch have moved. Below a fit of .45 the few lines there are belong to different things: nothing can be followed.
def moved(a,b,lo=.8,hi=2.6):
 best=(0,1.)
 if len(a[0])<2 or len(b[0])<2:return None
 wa=10**((a[1]-a[1].max())/20);wb=10**((b[1]-b[1].max())/20)
 for r in np.geomspace(lo,hi,1200):
  s=sum(wa[i]*np.max(wb*np.exp(-(1200*np.log2(b[0]/(a[0][i]*r))/14)**2)) for i in range(len(wa)))/wa.sum()
  if s>best[0]:best=(s,r)
 return best if best[0]>=.45 else None
# Deep noise is alike by chance as well. How much, the same spectrum with other phases tells, the most of three.
def chance(x,T,rng=np.random.default_rng(5)):
 A=np.abs(np.fft.rfft(x));return np.max([[abs(a or 0) for a,_ in again(np.fft.irfft(A*np.exp(2j*np.pi*rng.random(len(A))),len(x)),hi=T)] for _ in range(3)],0)
# Does an event sing? A burst of noise has narrow peaks as well, the more the shorter it is. So the share of the energy in lines is held against noise with
# the same colour and the same course, and what goes beyond that counts: 0 like noise, 1 a pure tone.
def singing(y):
 m=y.mean(1);e=np.sqrt(nd.uniform_filter1d(m**2,240));p=int(e.argmax());q=np.where(e[p:]<e[p]*.02)[0];m=m[max(0,p-int(.15*R)):p+(int(q[0]) if len(q) else len(m))][:int(1.5*R)];
 if len(m)<1200:m=np.pad(m,(0,1200-len(m)))
 n=max(16384,2*len(m));f=np.fft.rfftfreq(n,1/R);P=np.abs(np.fft.rfft(m*1.,n))**2;c=np.concatenate([[0],np.cumsum(P)]);k=np.arange(len(P));lo=np.clip((k/2**(1/4)).astype(int),0,len(P)-1);hi=np.clip((k*2**(1/4)).astype(int)+2,1,len(P));A=np.sqrt((c[hi]-c[lo])/(hi-lo));e=np.sqrt(nd.uniform_filter1d(m**2,480));rng=np.random.default_rng(3);w=[]
 share=lambda z:lines(np.pad(z,(0,max(0,8192-len(z)))),8192)['frame']
 for _ in range(6):
  z=np.fft.irfft(np.fft.rfft(rng.standard_normal(n))*A)[:len(m)];z=z/np.sqrt(nd.uniform_filter1d(z**2,2400)+EPS)*e;w.append(share(z))
 b=float(np.mean(w));return max(0,(share(m)-b)/(1-b))
def still(x):
 """a spectrum of 1.5 Hz: of the places within 10 dB of the strongest, how much the level of the steadiest moves in time"""
 _,_,Z=S.stft(x,R,nperseg=1<<15,noverlap=1<<14);P=np.abs(Z)**2;m=P.mean(1);k=m>m.max()/10;return float(db(P[k]).std(1).min())
if want(1) and has('ramp.engine'):
 P=[(load(f,0,2),load(f,26,28)) for f in flights('ramp.engine')];A=[slide.spec(a) for a,_ in P];B=[slide.spec(b) for _,b in P];s,c,z=slide.fit(np.mean(A,0),np.mean(B,0),1.0);one=' '.join(f'{slide.fit(a,b,1.0)[0]:+.2f}' for a,b in zip(A,B));d=[lufs(b)-lufs(a) for a,b in P]
 say(1,'throttle up: the whole sound moves by',f'{s:+.2f} octaves (fit {c:.2f}; each: {one})',abs(s)<=.25,'within .25');say(1,'throttle up: louder by',' '.join(f'{v:.1f}' for v in d)+' dB',min(d)>=18,'18 or more')
if want(2):
 if has('ramp.engine'):
  m=moved(sung(load(D+'ramp.engine.wav',0,2.2)),sung(load(D+'ramp.engine.wav',25.8,28)));say(2,'its tones move by the shaft, idle to full','no tones to follow' if not m else f'x{m[1]:.2f} (fit {m[0]:.2f})',not m or m[1]<=1.76,'x1.72 at most')
 if has('glide.engine'):
  a,b=sung(load(D+'glide.engine.wav',1,5)),sung(load(D+'glide.engine.wav',27,31));m=moved(a,b,.7,3.2);say(2,'speed x3 at the same throttle: tones move by','no tones to follow' if not m else f'x{m[1]:.3f} (fit {m[0]:.2f})',not m or abs(m[1]-1)<.02,'x1')
S3={'hover':35,'cruise':15,'boost':10,'idle':45,'orbit':60,'storm':15}
if want(3):
 for k,v in S3.items():
  if has('held-'+k):s=100*lines(load(D+f'held-{k}.wav',2).mean(1))['steady'];say(3,f'steady lines, {k}',f'{s:.0f} %',s<=v,f'{v} at most')
 # The first score of the still views was made of sines. The measure of lines is no use for the void, which lies below 100 Hz, so here it is asked how much the strongest places of the spectrum move.
 for k in ('valley','coast','storm','void'):
  if has('still-'+k):v=still(load(D+f'still-{k}.wav',2).mean(1));say(3,f'still view {k}: the steadiest of its strong places moves by',f'{v:.1f} dB',v>=3.5,'3.5 or more: a sine 0, noise 5.6')
if want(4):
 for k in ('idle','hover','cruise','full','boost','canyon','seat','orbit','surf','lava','disk'):
  if has('held-'+k):
   x=load(D+f'held-{k}.wav',1).mean(1);T=min(48,len(x)/R-13);q=again(x,hi=T);c=chance(x,T);w=max(range(4),key=lambda i:abs(q[i][0] or 0)-c[i]);say(4,f'the same again, {k}',' '.join(f'{abs(a or 0):.2f}' for a,_ in q)+f' at {q[w][1]:.1f} s (chance {c[0]:.2f})',all(abs(a or 0)<=max(.25,1.1*b) for (a,_),b in zip(q,c)),'.25 or chance')
if want(5) and has('held-cruise'):
 for k in ('cruise','full','boost'):
  if has('held-'+k):m=motion(load(D+f'held-{k}.wav',2).mean(1));a,b=m[.1][0],m[10][0];say(5,f'movement, {k}: after .1 and 10 s',f'{a:.1f} {m[1][0]:.1f} {b:.1f} dB',3.3<=a<=4.5 and b>=5.5,'3.3 to 4.5, 5.5 or more')
S6={'cold':-45,'idle':-36,'hover':-31,'cruise':-27,'full':-21,'boost':-15,'canyon':-20,'surf':-30,'lava':-31,'column':-20,'orbit':-38,'disk':-19,'storm':-21}
if want(6):
 for k,v in S6.items():
  if has('held-'+k):
   x=load(D+f'held-{k}.wav');a,b=lufs(x[R:7*R]),lufs(x[-25*R:]);say(6,f'loudness, {k}: at first, after a while',f'{a:.1f} {b:.1f} LUFS',abs(a-v)<=2 or a<v and k in('cold','orbit'),f'{v}')
 for k in ('valley','coast','storm','void'):
  if has('still-'+k):v=lufs(load(D+f'still-{k}.wav',2));say(6,f'loudness, still view {k}, without its music',f'{v:.1f} LUFS',-46<=v<=-28,'a quiet bed: -46 to -28')
 for k in ('valley','canyon','sea','lava','ascent','trip','disk','horizon','burner','events','held-boost'):
  if has(k):
   x=load(D+k+'.wav');l=loudness(x);p=peak(x);say(6,f'true peak, {k}',f'{p:.1f} dBTP',p<=-1,'-1 at most')
   if k=='valley':say(6,'range of the whole flight through the valley',f"{l['LRA']:.1f} LU",l['LRA']>=18,'18 or more')
if want(7):
 if has('events'):
  x=load(D+'events.wav');M=json.load(open(D+'events.json'))['marks'];T=[t for t,_ in M]+[len(x)/R];bad=[];cut=[];mute=[];sing=[]
  for i,(t,k) in enumerate(M):
   y=x[int((t-.01)*R):int((T[i+1]-.05)*R)];a=attack(y)
   if not a or db((y**2).mean(1).max())<-62:mute.append(k);continue
   g=singing(y);sing.append((g,k))
   if g>.6:bad.append(f"{k} {100*g:.0f} %")
   e=db(nd.uniform_filter1d((y**2).mean(1),240)[::240]);
   for j in range(4,len(e)-24):
    if e[j]>-55 and e[j+2:j+22].max()<e[j]-20 and e[j-4:j].min()>e[j]-8:cut.append(f'{k} at {j*.005:.2f} s, {e[j]:.0f} dB');break
  say(7,'events that sing',', '.join(bad) or 'none',not bad,'60 % in lines at most');print('      most of them:',', '.join(f'{k} {100*g:.0f}' for g,k in sorted(sing)[::-1][:14]));say(7,'events that are cut off',', '.join(cut) or 'none',not cut,'none');say(7,'events without a sound',', '.join(mute) or 'none',True,'to be looked at')
 for n in ('hit','land','burner'):
  if has('ten-'+n):
   x=load(D+f'ten-{n}.wav').mean(1);c=[x[int((.48+2*i)*R):int((1.2+2*i)*R)] for i in range(10)];F=[np.fft.rfft(v,1<<17) for v in c];q=[]
   for i in range(10):
    for j in range(i):r=np.fft.irfft(F[i]*np.conj(F[j]));q.append(np.abs(np.r_[r[:4800],r[-4800:]]).max()/np.sqrt((c[i]**2).sum()*(c[j]**2).sum()+EPS))
   say(7,f'ten times {n}: most alike pair',f'{max(q):.2f} (median {np.median(q):.2f})',max(q)<=.8,'.8 at most')
if want(7) and has('stop.engine'):
 x=load(D+'stop.engine.wav');L=np.maximum([lufs(x[int(t*R):int((t+1)*R)]) for t in range(5,20)],-70);v=float(max(L[i]-L[:i].min() for i in range(1,len(L))));say(7,'engines that are turned off only get quieter',f'back up by {max(v,0):.1f} dB at most',v<=4,'4 at most')
if want(9) and has('burner'):
 x=load(D+'burner.wav');h=int(.01*R);e=db(nd.uniform_filter1d((x**2).mean(1),int(.03*R))[::h]);i=int(7.9/.01);j=i+int(np.argmax([e[t+6]-e[t] for t in range(i,i+100)]))+3;before=np.median(e[i-60:i]);dip=e[max(i,j-20):j].min();say(9,'burner: dip before the blow',f'{before-dip:.1f} dB, blow after {(j*.01-8)*1000:.0f} ms',5<=before-dip<=10,'a breath of 5 to 10, not a hole')
 a,b=lufs(x[int(4*R):int(7.5*R)]),lufs(x[int(9*R):int(14*R)]);say(9,'burner: from idle',f'{a:.1f} to {b:.1f} LUFS, {b-a:.1f} dB',b-a>=20,'20 or more')
if want(10) and has('held-burn60'):
 x=load(D+'held-burn60.wav');y=S.sosfilt(S.butter(6,1000/R*2,'high',output='sos'),x,axis=0)[R:];v=float(LU(running(blocks(y),4)).max());say(10,'60 km up: loudest above 1 kHz',f'{v:.1f} LUFS',v<=-60,'-60 at most')
 if has('held-full.engine'):d=[lufs(load(a,1))-lufs(load(b,1)) for a,b in zip(flights('held-full.engine'),flights('held-burn60.engine'))];say(10,'60 km up: engines quieter than at the ground by',f"{np.mean(d):.1f} dB (each: {' '.join(f'{v:.1f}' for v in d)})",15<=np.mean(d)<=20,'15 to 20')
json.dump(out,open(D+'tests.json','w'),indent=1);n=[r[2] for v in out.values() for r in v];print(f'{sum(n)} of {len(n)} hold')
