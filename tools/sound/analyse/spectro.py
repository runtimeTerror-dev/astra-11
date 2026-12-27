# Spectrograms on one sheet: time across, pitch up (25 Hz to 20 kHz, logarithmic), one hue from dark (floor) to light (loud), loudness below.
# python spectro.py out.png [cols=2] [top=-20] [floor=-90] [secs=..] "label=file.wav[@from-to]" ...   A take of the harness brings its marks along (<file>.json).
import sys,json,re,os;sys.path.insert(0,__file__.replace('\\','/').rsplit('/',1)[0]);from ear0 import *
import matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt;from matplotlib.colors import LinearSegmentedColormap
BG,INK,SOFT,LINE='#191919','#efefef','#9c9c9c','#338ced'
MAP=LinearSegmentedColormap.from_list('one',['#111316','#0c2340','#0e3d7e','#1757ac','#257de0','#519ced','#84b9f3','#cce3fd','#ffffff'])
def picture(m,W=900,H=300,f0=25,f1=20000):
 # Three windows, so that the bass has pitch and a knock has time.
 rows=np.geomspace(f0,f1,H);out=np.zeros((H,W));c=np.linspace(0,len(m)-1,W)
 for N,a,b in ((16384,0,200),(4096,200,1500),(1024,1500,1e9)):
  w=np.hanning(N);p=np.pad(m,(N//2,N//2+1));P=np.array([np.abs(np.fft.rfft(p[int(i):int(i)+N]*w))**2 for i in c]).T/(w.sum()**2)*4;f=np.fft.rfftfreq(N,1/R);k=(rows>=a)&(rows<b)
  # power per third of an octave, so noise and lines are as loud as the ear takes them
  C=np.cumsum(np.vstack([np.zeros((1,W)),P]),0);lo=np.interp(rows[k]/2**(1/24),f,np.arange(len(f)));hi=np.interp(rows[k]*2**(1/24),f,np.arange(len(f)));hi=np.maximum(hi,lo+1)
  g=lambda q:np.array([np.interp(q,np.arange(len(C)),C[:,j]) for j in range(W)]).T
  out[k]=(g(hi)-g(lo))/1.5
 return db(out)
def sheet(out,items,cols=2,top=-24,floor=-92,title=None):
 rows=-(-len(items)//cols);T=.62 if title else .3;fig=plt.figure(figsize=(8.6*cols,3.75*rows+T),dpi=100,facecolor=BG);gs=fig.add_gridspec(rows*2,cols,height_ratios=[3.6,1]*rows,hspace=.32,wspace=.10,left=.045,right=.99,top=1-(T+.22)/(3.75*rows+T),bottom=.035)
 for n,(lab,f,t0,t1) in enumerate(items):
  x=load(f,t0 or 0,t1);m=x.mean(1);d=len(m)/R;r,c=divmod(n,cols);ax=fig.add_subplot(gs[2*r,c]);im=ax.imshow(picture(m),origin='lower',aspect='auto',cmap=MAP,vmin=floor,vmax=top,extent=[0,d,np.log2(25),np.log2(20000)],interpolation='nearest')
  ax.set_yticks([np.log2(v) for v in (50,100,200,500,1000,2000,5000,10000)],['50','100','200','500','1k','2k','5k','10k']);ax.set_title(lab,loc='left',color=INK,fontsize=11,pad=16 if os.path.exists(f[:-4]+'.json') else 5)
  j=re.sub(r'\.(engine|world|music|ui|score)$','',f[:-4])+'.json'
  if os.path.exists(j):
   J=json.load(open(j));last=-1e9;lane=0
   for t,s in [(a,b) for a,b in J['marks']]:
    t-=t0 or 0
    if 0<=t<d:ax.axvline(t,color='#ffffff',lw=.6,alpha=.45);ax.text(t+d*.003,np.log2(20000)+.12,s,color=SOFT,fontsize=7.5,va='bottom')
  b=fig.add_subplot(gs[2*r+1,c]);e=blocks(x);q=LU(running(e,4));tt=(np.arange(len(q))+4)*.1;b.plot(tt,np.maximum(q,-60),color=LINE,lw=1.6);b.set_xlim(0,d);b.set_ylim(-60,-5);b.set_yticks([-50,-30,-10]);b.set_ylabel('LUFS',color=SOFT,fontsize=8)
  for a in (ax,b):
   a.set_facecolor(BG);a.tick_params(colors=SOFT,labelsize=8,length=0)
   for s in a.spines.values():s.set_visible(False)
  b.grid(axis='y',color='#383838',lw=.6);ax.set_xlim(0,d)
 if title:fig.text(.045,1-.12/(3.75*rows+T),title,color=INK,fontsize=13,va='top')
 fig.savefig(out,facecolor=BG);plt.close(fig)
if __name__=='__main__':
 o={};it=[]
 for a in sys.argv[2:]:
  k,v=a.split('=',1)
  if k in('cols','top','floor','title'):o[k]=v if k=='title' else int(v);continue
  m=re.match(r'(.*)@([\d.]+)-([\d.]+)$',v);it.append((k,m[1],float(m[2]),float(m[3])) if m else (k,v,None,None))
 sheet(sys.argv[1],it,**o);print(sys.argv[1])
