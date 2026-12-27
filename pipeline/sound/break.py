# The pack `break`: what gives way. Loaded behind the first one, because nobody breaks anything in the first minute. `python -I pipeline/sound/break.py [cue ...]`
# Why each recording was chosen stands in choices.md. Times are seconds of the raw recordings.
import os,sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from lib import *
P=Pack('break')
GIR,CAR='usc_Mvmt_GIRDERS','CAR_CRUSHER'
def sink(x,f0,f1,sec,law=1.,slope=18.):
 """the high sounds go: a low-pass that slides from f0 to f1 Hz within sec seconds, slope dB per octave"""
 X=stft(mono(x),2048);t=np.arange(len(X))*512/R;c=f0*(f1/f0)**(np.clip(t/sec,0,1)**law);f=np.fft.rfftfreq(2048,1/R)[None];return istft(X*amp(-slope*np.maximum(0,np.log2(np.maximum(f,1)/c[:,None]))),len(x),2048)
def late(x,t,sec):
 """x, t seconds later, in a sound of sec seconds"""
 y=np.zeros(n_(sec));a=n_(t);k=min(len(x),len(y)-a);y[a:a+k]=x[:k];return y
thud=lambda k,t,s,sec=.4,f=190,fall=.25:lp(one(k,t,sec,s,tail=.6,fall=fall),f,3)
@P.cue('tear','one','mechanical',top=-18,slow=1,what='sheet metal under force')
def tear():
 # One recording leads each take, a girder that wrenches or steel dragged over steel; under it a steel disk on concrete for the edge of the rip and a can crushed close by for the folds that snap over.
 # Three takes start with a crack and run out, three grow until something lets go.
 FR=340521;out=[]
 for i,((q,b,r),(e,c,v),(k,a,s),u) in enumerate((((GIR,3.4,1.),(340512,.1,.52),(188398,1.36,.6),.05),((FR,1.4,.6),(340512,.1,.6),(188393,1.7,.5),3.85),((GIR,41.,.8),(378297,.38,.4),(188397,1.2,.5),2.25),((FR,4.5,.62),(378297,.42,.35),(188398,2.7,.55),.05),((GIR,8.3,.95),(340512,.12,.45),(188393,.92,.5),3.85),((FR,2.7,.52),(340512,.15,.4),(188397,1.8,.5),2.25))):
  body=hp(bed(q,b,b+1.5*r,r),50);can=sat(hp(bed(k,a,a+1.45*s,s),220,3),10,.7);rip=hp(bed(e,c,c+min(.62,1.4*v),v),500)
  if q==FR:body=mix((body,0),(even(bed(GIR,(44.5,24.,30.2)[i//2],(44.5,24.,30.2)[i//2]+1.3,.8),.6,.4),-6),sec=1.42)
  if i%2:t=np.arange(n_(1.4))/R;g=amp(np.interp(t,[0,.12,.95,1.02,1.4],[-24,-11,0,-3,-34]));body,can=[mono(z)[:len(g)]*g[:len(z)] for z in (body,can)];y=mix((body,0),(can,-9),(fade(rip,.35,.12),-6,.12),(one(340520,.06,.3,.45,tail=.6),-7,.94),(thud(369924,u,.55),-6,.95),kind='one',sec=1.4)
  else:y=mix((env(body,.006,.5,1.1),0),(env(can,.002,.7,1.2),-8),(fade(rip,.03,.4),-6,.04),(thud(369924,u,.6),-5),kind='one',sec=1.4)
  out.append(fade(sat(y,4,.5),.002,.35))
 return out
@P.cue('snap','one','mechanical',top=-20,what='bolts, spars')
def snap():
 # Ice under tension breaks as fast as steel does; a chain that runs over its pulley is the metal of it.
 L=((177214,1.92,.5,386173,.46,.5,2.25),(329744,5.0,.45,386173,.04,.6,.05),(177214,1.48,.6,386172,.0,.45,3.85),(329744,1.1,.5,340520,.06,.55,6.1),(177214,1.07,.55,386173,.25,.45,2.25),(329744,9.05,.42,386172,.345,.5,.05),(177214,1.73,.45,386173,.345,.55,3.85),(329744,10.25,.5,340520,.06,.42,6.1))
 return [fade(sat(mix((hp(one(k,t,.3,s,tail=.6,look=.05,after=.05,fall=.35),90),0),(one(q,u,.3,r,tail=.6,look=.03,after=.03,fall=.22),-1),(thud(369924,w,.7,.3,220,.14),-3),kind='one',sec=.3),5,.6),.0008,.16) for k,t,s,q,u,r,w in L]
@P.cue('plate_off','one','mechanical',top=-18,what='it goes, flutters, is gone')
def plate_off():
 # One blow, then the sheet itself as it swings: a steel sheet being changed on a cutting table, twice, out of step, sinking away from the ear. (Strokes laid out by hand were heard as a machine gun.)
 S_='340642';out=[]
 for i,((k,t,s,w),(a,r),(b,q)) in enumerate((((177214,1.92,.5,2.25),(2.74,.8),(5.27,1.1)),((329744,5.0,.42,.05),(5.27,.72),(4.08,.95)),((177214,1.48,.5,3.85),(4.08,.66),(2.74,1.2)),((329744,1.1,.45,6.1),(2.74,.62),(5.27,.8)),((177214,1.07,.45,2.25),(5.27,.9),(2.74,.7)))):
  A=bed(S_,a,a+1.3*r,r);B=bed(S_,b,b+1.1*q,q);wob=lively(mix((A,0),(B,-3,.07+.02*i),kind='one',sec=1.2),1.7);p=np.cumsum(1-.22*np.linspace(0,1,n_(1.2))**1.3);wob=warp(wob,p*len(wob)/max(len(wob),p[-1]+1));gone=env(sink(wob,9000,600,1.05,1.3),.002,.10,.62)
  bang=one(340495,(.16,.79,1.45,.79,.16)[i],.35,.55+.04*i,tail=.6,look=.05,after=.05,fall=.25);air=env(sink(bed('usc_R19_17',4+2*i,5.4+2*i),5000,500,.9),.05,.12,.6)
  out.append(fade(sat(mix((hp(one(k,t,.4,s,tail=.6,look=.05,after=.05,fall=.3),90),1),(thud(369924,w,.6),-1),(gone,0),(bang,-2,(.17,.21,.15,.24,.19)[i]),(air,-12),kind='one',sec=1.2),5,.5),.0008,.4))
 return out
@P.cue('glass_crack','one','mechanical',top=-22,what='a line runs through the pane')
def glass_crack():
 # The whole run of each crack stays as it was recorded: one blow and the small ones that follow it.
 return [fade(mix((hp(one(k,t,.6,s,tail=.5,look=.06,after=.06,fall=1.3),130),0),(bp(one(155620,u,.25,.55,tail=.7,fall=.12),150,900),-9),kind='one',sec=.6),.0008,.25) for k,t,s,u in ((342546,1.35,.72,1.0),(329744,5.72,.62,6.72),(342546,4.08,.8,1.0),(119452,.58,.7,6.72),(342546,2.72,.66,1.0),(329744,8.88,.7,6.72))]
@P.cue('glass_go','one','mechanical',top=-14,what='the pane goes')
def glass_go():
 return [fade(sat(mix((one(155620,t,1.5,s,tail=.3,look=.1,after=.1),0),(one(q,u,1.5,r,tail=.4,look=.1,after=.1,fall=2.),-3),(hp(one(163364,w,1.3,.8,tail=.5,look=.1,after=.1),900),-9,.16),(thud(251759,.02,.75,.6,170,.3),-2),kind='one',sec=1.5),4,.5),.0008,.6) for t,s,q,u,r,w in ((1.0,.88,276938,1.86,.8,3.85),(6.72,.82,276939,1.86,.86,1.65))]
@P.cue('air_out','one','mechanical',top=-16,what='the cabin loses its air, the high sounds go with it')
def air_out():
 # Ballast tanks blown empty: the blow, then a pressure that sinks. What carries the high sounds is the air itself, so they go first.
 return [fade(sink(mix((one('blowing_out_expl',t,3.,s,tail=.3),0),(one(405407,.13,1.6,r,tail=.5),-4),(env(bed('usc_R19_17',u,u+3.05),.05,.5,2.4),-9),(thud(251759,.02,.7,.7,150,.35),-3),kind='one',sec=3.),13000,420,2.6,.8),.001,1.2) for t,s,r,u in ((1.16,.95,.85,5.),(26.9,.82,.7,9.5))]
@P.cue('arc','one','mechanical',top=-24,what='electric arcs, dry')
def arc():
 # A short breaks through (camera flash, flint), burns for a moment (arc welder, big arcs), tears off. Never two of the same length. The plate it strikes knocks with it.
 A='Arc_Huge';out=[]
 for (k,t,s),(f,u),d,h in (((396240,.12,.85),(406614,.16),.33,.12),((A,28.25,.9),(386381,.01),.2,.05),((396240,1.56,.9),(406614,.09),.3,.10),((A,32.35,.8),(406614,.23),.35,.16),((396240,.93,.8),(386381,.08),.16,.04),((A,1.62,1.),(406614,.16),.34,.12),((396240,2.28,.95),(406614,.03),.24,.07),((A,36.6,1.1),(386381,.29),.28,.09),((396240,2.72,.8),(406614,.23),.22,.06),((A,13.6,.85),(386381,.01),.35,.14)):
  y=env(hp(even(bed(k,t,t+(d+.02)*s,s),.6,.05),160),.001,h,.22);out.append(fade(mix((y,0),(hp(one(f,u,min(.16,d),.8,tail=.7,look=.03,after=.03,fall=.12),400),-1),(thud(369924,2.25,.9,min(d,.2),260,.08),-10),kind='one',sec=d),.0008,min(.06,d*.3)))
 return out
@P.cue('fire','bed','mechanical',top=-26,what='something burns on board',allow={'clicks':'fire crackles'})
def fire():return [mix((dehum(bed('usc_R27_25',33,45,.95)),0),(sat(hp(bed(164471,5,17,.95),350),16,1),-3),(lp(bed('Burn_Fire',8,19,.8),320),-6),sec=12.)]
@P.cue('blast_far','one','environment',top=-20,rate=24000,slow=1,what='the same from far away')
def blast_far():
 # Over kilometres only the low end arrives, and it rolls: blasts of a quarry, under them a real far explosion that reaches down to 20 Hz.
 return [fade(mix((lp(one('usc_G45_35',t,min(7.,g/s),s,tail=.35,look=.3,after=.3,pre=.02),1500,1),0),(lp(one(149966,.02,4.,r,tail=.5,pre=.01),200),-2),(lp(even(bed('usc_R09_52',a,a+5.5,.8),.5,1.),260)*np.linspace(1,0,n_(5.5/.8))[:n_(5.5/.8)]**2,-9,.25),kind='one',sec=7.),.012,3.) for t,s,r,a,g in ((29.31,.85,.9,3.,9),(19.35,.75,.75,8.,9),(14.3,.68,1.,13.,4.9))]
@P.cue('wreck','one','mechanical',top=-14,slow=1,what='great structures going down')
def wreck():
 # A blow opens it, the frame wrenches apart, something falls into it, the pieces settle. Girders and a tunnel that caves in, a skip that is hit, a door in a great hall for the room.
 out=[];M='usc_Clpse_Mine';H='usc_Crsh_Heavy_metal'
 for (h,ht,hs),(g_,gt,gs),(m,mt),(d,dt,ds,dl),(l,lt,ls,ll) in (((H,.02,.55),(GIR,30.2,.58),(M,8.),(321143,.02,.62,1.35),(340642,2.75,.6,3.0)),((369924,3.85,.5),(CAR,6.4,.62),(M,17.),(214232,3.6,.55,1.9),(340495,.79,.5,2.9)),((H,3.93,.52),(GIR,41.,.55),(M,26.),(372901,.02,.62,1.1),(214232,1.58,.6,2.7)),((372901,.02,.55),(GIR,8.4,.6),(M,12.4),(406197,.3,.5,1.6),(321143,.02,.8,2.5)),((214232,3.6,.5),(CAR,11.,.58),(M,31.),(H,2.22,.5,1.2),(340642,5.29,.62,2.3))):
  open_=one(h,ht,2.6,hs,tail=.5);wr=bed(g_,gt,gt+4.9*gs,gs);wr=env(lively(even(hp(wr,40),.5,.6),1.4),.05,1.7,2.8);mine=env(even(bed(m,mt,mt+4.9*.8,.8),.5,.6),.3,1.8,2.9);y=mix((open_,0),(wr,0,.05),(mine,-7,.1),(one(d,dt,2.8,ds,tail=.6),-2,dl),(one(l,lt,1.8,ls,tail=.6),-7,ll),(lp(one('usc_Crsh_Heavy_stone',2.65,2.,.5,tail=.6),170),-6,dl+.05),kind='one',sec=5.);out.append(fade(sat(y,5,.6),.001,1.6))
 return out
if __name__=='__main__':P.main()
