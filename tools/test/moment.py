# One sheet of the great moment: pictures on top, below them on one line of time what the flight does, what one hears and what the motors do.
#   python moment.py <folder of moment.mjs>/<place>_<kind> <wav or -> <sheet.jpg> [from] [to]
import sys,json,os,glob
import numpy as np, matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from PIL import Image,ImageDraw
import soundfile as sf
base,wav,out=sys.argv[1:4];D=json.load(open(base+'.json'));t0=float(sys.argv[4]) if len(sys.argv)>4 else 2.6;t1=float(sys.argv[5]) if len(sys.argv)>5 else 8.4
light=next((b/60 for b,e in D['told'] if e['type']=='over' and e.get('step')=='light'),next((b/60 for b,e in D['told'] if e['type']=='boost'),1.0))
R=np.array(D['rows']);t=R[:,0]/60;name=['speed','g','thrust','boost','over','wind','punch','energy','wide','dist','agl'];C={n:R[:,1+i] for i,n in enumerate(name)};OV=R[:,12:16];BU=R[:,16:20]
# pictures: those nearest to these moments after the blow
want=[-.2,-.08,0,.03,.07,.12,.2,.35,.6,1.0,2.5,4.05,4.3,4.8];files={int(os.path.basename(f)[:4])/60:f for f in glob.glob(base+'/*.jpg')};ts=np.array(sorted(files))
pick=[];[pick.append(float(ts[np.argmin(abs(ts-(light+w)))])) for w in want];pick=sorted(set(pick))[:14]
cols=7;W=2520;w=W//cols;im=Image.open(files[pick[0]]);h=round(w*im.height/im.width);rows=(len(pick)+cols-1)//cols
top=Image.new('RGB',(W,rows*(h+20)),(12,12,12));dr=ImageDraw.Draw(top)
for i,p in enumerate(pick):
 x,y=i%cols*w,i//cols*(h+20);top.paste(Image.open(files[p]).resize((w,h),Image.LANCZOS),(x,y));dr.text((x+6,y+h+4),'%+.2f s'%(p-light),fill=(230,215,190))
fig,ax=plt.subplots(5 if wav!='-' else 4,1,figsize=(W/100,9.6 if wav!='-' else 8),dpi=100,sharex=True,gridspec_kw={'hspace':.08});fig.patch.set_facecolor('#0d0d0f')
for a in ax:a.set_facecolor('#0d0d0f');a.tick_params(colors='#b8ab96',labelsize=8);[s.set_color('#3a352e') for s in a.spines.values()];a.grid(color='#26231f',lw=.6);a.axvline(light,color='#ffffff',lw=.7,alpha=.5)
def line(a,y,c,l,**k):a.plot(t,y,color=c,label=l,lw=1.4,**k)
a=ax[0];line(a,C['g'],'#ffb35c','push, g (along the way)');a.set_ylim(min(-6,np.nanmin(C['g'][(t>t0)&(t<t1)])),max(20,1.05*np.nanmax(C['g'][(t>t0)&(t<t1)])));b=a.twinx();b.plot(t,C['speed'],color='#7fb7ff',lw=1.2);b.tick_params(colors='#7fb7ff',labelsize=8);a.legend(loc='upper right',fontsize=8,facecolor='#0d0d0f',labelcolor='#d8ccb8');a.set_ylabel('g | m/s',color='#b8ab96',fontsize=8)
a=ax[1];line(a,C['thrust'],'#888','thrust');line(a,C['boost'],'#5c9dff','boost');line(a,C['over'],'#ffffff','over');line(a,C['wind'],'#c78bff','wind');line(a,C['punch'],'#ff6a4d','punch')
for i in range(4):a.plot(t,OV[:,i],color='#ffffff',lw=.6,alpha=.45,ls=':')
a.legend(loc='upper right',fontsize=8,ncol=5,facecolor='#0d0d0f',labelcolor='#d8ccb8')
a=ax[2];line(a,C['wide'],'#e8d28a','field of view, degrees');line(a,C['dist'],'#8ae8b8','lens from the craft, m');a.legend(loc='upper right',fontsize=8,ncol=2,facecolor='#0d0d0f',labelcolor='#d8ccb8')
# the motors: as ordered, and as a motor of its weight would follow
a=ax[3];n=int((t[-1]+1)*1000);T=np.arange(n)/1000;ch=np.zeros((4,n))
for at,k,q in D['sent']:
 i=int(at*1000)
 if i>=n or i<0:continue
 ch[:,i:]=0
 if k=='reset':continue
 s=i+int(q.get('startDelay',0));e=min(n,s+int(q.get('duration',0)));ch[:,s:e]=np.array([q.get('strongMagnitude',0),q.get('weakMagnitude',0),q.get('leftTrigger',0),q.get('rightTrigger',0)])[:,None]
names=['strong','weak','left trigger','right trigger'];col=['#ff7a4d','#ffd24d','#6fb6ff','#7dffb0'];up=[.05,.025,.02,.02];dn=[.085,.045,.03,.03]
for k in range(4):
 f=np.zeros(n);v=0.
 for i in range(n):
  g=ch[k,i];v+=(g-v)*(1-np.exp(-.001/(up[k] if g>v else dn[k])));f[i]=v
 a.plot(T,f+(3-k)*1.05,color=col[k],lw=1.3,label=names[k]);a.fill_between(T,(3-k)*1.05,ch[k]+(3-k)*1.05,color=col[k],alpha=.16,lw=0,step='post')
a.set_yticks([]);a.legend(loc='upper right',fontsize=8,ncol=4,facecolor='#0d0d0f',labelcolor='#d8ccb8');a.set_ylabel('hands: %d orders'%len(D['sent']),color='#b8ab96',fontsize=8)
if wav!='-':
 a=ax[4];s,fs=sf.read(wav);m=s.mean(1) if s.ndim>1 else s;N=2048;H=256;win=np.hanning(N);fr=np.lib.stride_tricks.sliding_window_view(m,N)[::H]*win;S=20*np.log10(np.abs(np.fft.rfft(fr))+1e-7);tt=(np.arange(len(S))*H+N/2)/fs;ff=np.fft.rfftfreq(N,1/fs)
 lo=np.geomspace(25,16000,180);G=np.array([np.interp(lo,ff,r) for r in S]).T;pk=np.percentile(G,99.7);a.pcolormesh(tt,np.arange(180),G,cmap='magma',vmin=pk-75,vmax=pk,shading='nearest');ticks=[30,60,125,250,500,1000,2000,4000,8000];a.set_yticks([np.interp(np.log(x),np.log(lo),np.arange(180)) for x in ticks]);a.set_yticklabels(ticks,fontsize=7)
 b=a.twinx();n2=int(.05*fs);q=np.concatenate([[0],np.cumsum(np.pad(m*m,(n2//2,n2-n2//2)))]);p=np.sqrt(np.maximum(0,(q[n2:]-q[:-n2])/n2))[:len(m)][::480];b.plot(np.arange(len(p))*480/fs,20*np.log10(p+1e-6),color='#9fffcf',lw=1.1);b.set_ylim(-60,0);b.tick_params(colors='#9fffcf',labelsize=8);a.set_ylabel('Hz | dB in 50 ms',color='#b8ab96',fontsize=8)
seen={}
for bt,e in D['told']:
 x=bt/60;l=e['type']+(' '+e['step'] if e.get('step') else '')+(' '+str(e['i']) if e.get('i') is not None and e['type']!='burner' else '')
 if t0<=x<=t1 and e['type'] in('over','white','mach','break','tear','hit','boost','slap','surge','cough'):
  if l in seen and x-seen[l]<.1:continue
  seen[l]=x;ax[1].text(x,1.02,l,rotation=60,fontsize=6.5,color='#cdbfa8',transform=ax[1].get_xaxis_transform(),va='bottom')
ax[-1].set_xlim(t0,t1);fig.subplots_adjust(left=.03,right=.97,top=.985,bottom=.035)
fig.canvas.draw();g=Image.frombytes('RGBA',fig.canvas.get_width_height(),fig.canvas.buffer_rgba()).convert('RGB')
s=Image.new('RGB',(W,top.height+g.height),(13,13,15));s.paste(top,(0,0));s.paste(g.resize((W,round(g.height*W/g.width))),(0,top.height));s.save(out,quality=90);print(out,s.size)
