# Materials. All procedural, all in metres of the assembly (attribute loc), so that wear and heat run on from plate to plate.
# Taken over from the concept fighter_b and carried on.
import bpy,os
HERE=os.path.dirname(os.path.abspath(__file__)).replace('\\','/')+'/'
def dice(s):
 "the number between 0 and 1 that Blender deals an object of this name"
 i=0
 for c in s.encode():i=(i*37+c)&0xffffffff
 M=0xffffffff;rot=lambda x,k:((x<<k)|(x>>(32-k)))&M;a=b=c=(0xdeadbeef+21)&M;a=(a+i)&M
 for x,y,z in(('c','b',14),('a','c',11),('b','a',25),('c','b',16),('a','c',4),('b','a',14),('c','b',24)):
  q=dict(a=a,b=b,c=c);q[x]=((q[x]^q[y])-rot(q[y],z))&M;a,b,c=q['a'],q['b'],q['c']
 return c/0xffffffff
class Net:
 "short hand for shader nodes"
 def __init__(s,name):
  s.m=bpy.data.materials.new(name);s.m.use_fake_user=True;s.m.use_nodes=True;s.t=s.m.node_tree;s.t.nodes.clear();s.out=s.t.nodes.new('ShaderNodeOutputMaterial')
 def new(s,kind,**k):
  n=s.t.nodes.new('ShaderNode'+kind)
  for a,b in k.items():setattr(n,a,b)
  return n
 def put(s,sock,v):
  if v is None:return
  if isinstance(v,bpy.types.NodeSocket):s.t.links.new(v,sock)
  elif isinstance(v,(tuple,list)) and sock.type=='RGBA':sock.default_value=(*v,1) if len(v)==3 else v
  else:sock.default_value=v
 def math(s,op,a,b=None,c=None,clamp=False):
  n=s.new('Math',operation=op,use_clamp=clamp)
  for i,v in enumerate((a,b,c)):
   if v is not None:s.put(n.inputs[i],v)
  return n.outputs[0]
 def mul(s,a,b,c=False):return s.math('MULTIPLY',a,b,clamp=c)
 def add(s,a,b,c=False):return s.math('ADD',a,b,clamp=c)
 def sub(s,a,b,c=False):return s.math('SUBTRACT',a,b,clamp=c)
 def span(s,x,a,b,to=(0,1),smooth=False):
  n=s.new('MapRange',clamp=True,interpolation_type='SMOOTHSTEP' if smooth else 'LINEAR');s.put(n.inputs['Value'],x);n.inputs['From Min'].default_value=a;n.inputs['From Max'].default_value=b;n.inputs['To Min'].default_value=to[0];n.inputs['To Max'].default_value=to[1];return n.outputs[0]
 def mix(s,f,a,b,blend='MIX'):
  n=s.new('Mix',data_type='RGBA',blend_type=blend,clamp_factor=True);s.put(n.inputs[0],f);s.put(n.inputs[6],a);s.put(n.inputs[7],b);return n.outputs[2]
 def blend(s,f,a,b):n=s.new('Mix',data_type='FLOAT');s.put(n.inputs[0],f);s.put(n.inputs[2],a);s.put(n.inputs[3],b);return n.outputs[0]
 def ramp(s,f,stops,mode='LINEAR'):
  n=s.new('ValToRGB');s.put(n.inputs[0],f);e=n.color_ramp;e.interpolation=mode
  while len(e.elements)<len(stops):e.elements.new(.5)
  for k,(p,c) in zip(e.elements,stops):k.position=p;k.color=(*c,1) if len(c)==3 else c
  return n.outputs[0]
 def coord(s):n=s.new('Attribute');n.attribute_name='loc';return n.outputs['Vector']
 def facing(s,x=0,y=1,z=0):
  'how much a surface looks that way (in the craft)'
  g=s.new('NewGeometry');d=s.new('VectorMath',operation='DOT_PRODUCT');s.put(d.inputs[0],g.outputs['Normal']);d.inputs[1].default_value=(x,y,z);return d.outputs['Value']
 def value(s,name,v=0.):n=s.new('Value');n.name=name;n.outputs[0].default_value=v;return n.outputs[0]
 def scaled(s,v,k):n=s.new('Mapping');s.put(n.inputs[0],v);n.inputs['Scale'].default_value=k;return n.outputs[0]
 def noise(s,v,scale,detail=4,rough=.55,dist=0.,lac=2.):
  n=s.new('TexNoise');s.put(n.inputs['Vector'],v);n.inputs['Scale'].default_value=scale;n.inputs['Detail'].default_value=detail;n.inputs['Roughness'].default_value=rough;n.inputs['Distortion'].default_value=dist;return n.outputs[0]
 def axis(s,v,i):return s.new_sep(v).outputs[i]
 def new_sep(s,v):n=s.new('SeparateXYZ');s.put(n.inputs[0],v);return n
 def edges(s,r=.012,k=4):
  "1 on edges, 0 on flats"
  b=s.new('Bevel',samples=k);b.inputs[0].default_value=r;g=s.new('NewGeometry');d=s.new('VectorMath',operation='DOT_PRODUCT');s.put(d.inputs[0],b.outputs[0]);s.put(d.inputs[1],g.outputs['Normal']);return s.span(d.outputs['Value'],.995,.80)
 def depth(s,d=.12,k=6,inside=False):n=s.new('AmbientOcclusion',samples=k,inside=inside,only_local=False);n.inputs['Distance'].default_value=d;return n.outputs['AO']
 def bump(s,h,strength=.2,dist=.01,normal=None):n=s.new('Bump');n.inputs['Strength'].default_value=strength;n.inputs['Distance'].default_value=dist;s.put(n.inputs['Height'],h);s.put(n.inputs['Normal'],normal);return n.outputs[0]
 def bsdf(s,**k):
  n=s.new('BsdfPrincipled');T={'color':'Base Color','metal':'Metallic','rough':'Roughness','normal':'Normal','coat':'Coat Weight','coat_rough':'Coat Roughness','emit':'Emission Color','power':'Emission Strength','aniso':'Anisotropic','ior':'IOR','alpha':'Alpha','trans':'Transmission Weight','spec':'Specular IOR Level'}
  for a,b in k.items():s.put(n.inputs[T[a]],b)
  s.t.links.new(n.outputs[0],s.out.inputs[0]);return n
 def random(s):n=s.new('Attribute');n.attribute_name='rnd';return n.outputs['Fac']      # of the piece, see dice() and kit.mesh()
 def wear(s,sheet):
  "soot, oil and scratches as they lie on the sheet (wear.py). Before the craft is laid out for the first time the picture is black"
  f=HERE+'uv/wear%d.png'%sheet
  if not os.path.exists(f):i=bpy.data.images.new('none',8,8);i.filepath_raw=f;i.file_format='PNG';i.save()
  u=s.new('UVMap');u.uv_map='sheet';t=s.new('TexImage');t.image=bpy.data.images.load(f,check_existing=True);t.image.colorspace_settings.name='Non-Color';s.put(t.inputs[0],u.outputs[0]);q=s.new('SeparateColor');s.put(q.inputs[0],t.outputs[0]);return q.outputs[0],q.outputs[1],q.outputs[2]

STATES={}
def tone(n,a,v,r,vary,big,mid):
 "a colour that differs from plate to plate, a little warmer here, colder there"
 t=n.add(n.add(n.span(r,0,1,(1-vary,1+vary)),n.span(big,.3,.7,(-.12,.12))),n.span(mid,.3,.7,(-.05,.05)));r2=n.math('FRACT',n.mul(r,7.31))
 b=n.mix(n.span(r2,0,1),tuple(x*k for x,k in zip(a,(1.07,1.,.90))),tuple(x*k for x,k in zip(a,(.95,1.,1.07))));return n.mix(1.,b,n.ramp(n.mul(t,.5),[(0,(0,0,0)),(1,(2,2,2))]),'MULTIPLY')
PAINTS={};LOOK={}      # LOOK: what the page shows where the pictures are missing: colour, roughness, 1 for metal
def paint(name,a,wear=.5,rough=.42,vary=.14,soot=.5,under=(.42,.41,.40),prime=(.16,.17,.11),coat=.0,sheet=1):
 "layered armour paint: primer and metal come through on edges and where the wind meets it. Soot and oil start at a slit, a seam or a bolt and run aft from there, scratches lie as they came: wear.py"
 LOOK[name]=(*a,rough,0.);PAINTS.setdefault(name,dict(a=a,wear=wear,rough=rough,vary=vary,soot=soot,under=under,prime=prime,coat=coat))
 n=Net(name);v=n.coord();r=n.random();big=n.noise(v,1.1,3,.5);mid=n.noise(v,7,6,.62);fine=n.noise(v,46,5,.6);black,oil,scr=n.wear(sheet)
 c=tone(n,a,v,r,vary,big,mid);c=n.mix(n.span(big,.52,.74,(0,.30)),c,tuple(.72*x for x in a))
 e=n.edges(.024);ao=n.depth(.14);wind=n.span(n.facing(),.25,.95,(0,.30))
 # along an edge more than half is gone, a hand's breadth here and a finger's there; eight millimetres in, hardly any
 k=n.add(n.add(e,n.mul(wind,.8)),n.add(n.mul(n.sub(mid,.5),1.7),n.mul(n.sub(fine,.5),.8)));gate=n.math('MAXIMUM',n.span(e,.04,.18),n.mul(wind,2.2));T=1.14-.40*wear
 chip1=n.mul(n.span(k,T,T+.05),gate);chip2=n.mul(n.span(k,T+.13,T+.19),gate)
 pits=n.mul(n.span(n.noise(v,23,3,.5),.70-.03*wear,.725-.03*wear),n.span(mid,.52,.62));chip1=n.math('MAXIMUM',chip1,n.mul(pits,.9))
 dirt=n.mul(n.span(ao,.92,.30),.85);black=n.mul(black,min(1.,1.7*soot));oil=n.mul(oil,min(1.,1.5*soot))
 c=n.mix(n.mul(scr,.45),c,tuple(1.5*x+.05 for x in a));c=n.mix(chip1,c,prime);c=n.mix(chip2,c,under);c=n.mix(n.mul(black,.86),c,(.020,.0185,.0175));c=n.mix(n.mul(oil,.72),c,(.013,.0112,.0095));c=n.mix(dirt,c,(.015,.0135,.012))
 gl=n.span(n.math('FRACT',n.mul(r,13.7)),0,1,(-.11,.13))                    # some plates were polished, others are dull
 R=n.add(n.add(rough,gl),n.add(n.span(mid,.3,.7,(-.08,.09)),n.span(big,.35,.65,(-.09,.09))));R=n.blend(chip1,R,.55);R=n.blend(chip2,R,.32);R=n.blend(n.mul(black,.8),R,.74);R=n.blend(n.mul(oil,.7),R,.24);R=n.blend(dirt,R,.86)
 h=n.add(n.mul(n.noise(v,3.0,2,.5),1.),n.mul(fine,.03));h=n.sub(h,n.add(n.mul(chip1,.05),n.mul(scr,.015)));n.bsdf(color=c,metal=n.mul(n.mul(chip2,.95),n.sub(1,black)),rough=R,normal=n.bump(h,.22,.02),coat=coat,coat_rough=.22);return n.m
def metal(name,a,rough=.42,wear=.5,brush=0,dirt=.8,vary=.12,metal_=1.,bright=(.62,.60,.57)):
 "bare or blackened metal, grimy in its corners and rubbed on its edges"
 LOOK[name]=(*a,rough,1.)
 n=Net(name);v=n.coord();r=n.random();mid=n.noise(v,9,6,.62);big=n.noise(v,1.7,3,.5);e=n.edges(.010);ao=n.depth(.12);c=tone(n,a,v,r,vary,big,mid)
 k=n.span(n.add(e,n.span(mid,.3,.7,(-.4,.4))),.55-.3*wear,.9-.3*wear);k=n.mul(k,n.span(e,.02,.2));c=n.mix(k,c,bright)
 d=n.mul(n.span(ao,.95,.25),dirt);c=n.mix(d,c,(.018,.015,.012));R=n.add(rough,n.add(n.span(mid,.3,.7,(-.09,.13)),n.span(big,.3,.7,(-.05,.05))));R=n.blend(k,R,.27);R=n.blend(d,R,.85)
 h=n.noise(n.scaled(v,(60,3,60)) if brush else v,1 if brush else 30,4,.6);n.bsdf(color=c,metal=n.mul(metal_,n.sub(1,n.mul(d,.8))),rough=R,normal=n.bump(h,.10,.01));return n.m
STAIN=[(.0,(.40,.385,.36)),(.16,(.45,.40,.33)),(.30,(.48,.37,.24)),(.42,(.37,.24,.17)),(.52,(.235,.150,.175)),(.62,(.130,.140,.235)),(.72,(.170,.220,.290)),(.84,(.24,.24,.24)),(1.,(.050,.045,.041))]
def hot(name,y0,y1,rough=.33,wobble=.30,soot=.5,dark=1.,glow=None):
 "titanium and nickel that has been hot: straw, bronze, violet, blue, grey, soot, from y0 to y1. glow: name of the value that makes it shine from its hot end"
 LOOK[name]=(.40,.36,.31,rough,1.);n=Net(name);v=n.coord();mid=n.noise(v,6,6,.62);big=n.noise(v,2.1,3,.55);fine=n.noise(n.scaled(v,(70,4,70)),1,4,.6);r=n.random();y=n.axis(v,1)
 p0=n.span(y,y0,y1);p=n.add(p0,n.add(n.span(big,.3,.7,(-wobble*.5,wobble*.5)),n.add(n.span(mid,.3,.7,(-.05,.05)),n.span(r,0,1,(-.06,.06)))),True)
 c=n.ramp(p,[(q,tuple(x*dark for x in k)) for q,k in STAIN]);e=n.edges(.008);ao=n.depth(.10)
 c=n.mix(n.mul(n.span(e,.1,.7),.45),c,(.60,.55,.48));d=n.mul(n.span(ao,.95,.25),.75);c=n.mix(d,c,(.02,.015,.012));s=n.mul(n.span(n.noise(n.scaled(v,(5,.6,5)),2.3,5,.6),.52,.76),soot);c=n.mix(s,c,(.026,.021,.019))
 R=n.add(rough,n.add(n.span(mid,.3,.7,(-.06,.12)),n.span(p,.7,1.,(0,.20))));R=n.blend(d,R,.85);R=n.blend(s,R,.72);k=dict(color=c,metal=n.sub(1,n.mul(n.math('MAXIMUM',d,s),.7)),rough=R,normal=n.bump(fine,.10,.008))
 if glow:
  g=n.mul(n.math('POWER',n.span(n.add(p0,n.span(mid,.3,.7,(-.10,.10))),.35,1.05),2.2),n.value(glow));k.update(emit=n.ramp(n.span(g,0,1.),[(0,(.55,.03,.0)),(.35,(1.,.12,.015)),(1,(1.,.36,.08))]),power=n.mul(g,2.2))
 n.bsdf(**k);return n.m
def dull(name,a,rough=.8,edge=.35,vary=.12,speck=.0):
 "ceramic, rubber, cloth"
 LOOK[name]=(*a,rough,0.)
 n=Net(name);v=n.coord();mid=n.noise(v,11,6,.65);big=n.noise(v,1.7,3,.5);r=n.random();e=n.edges(.012);c=tone(n,a,v,r,vary,big,mid);k=n.mul(n.span(n.add(e,n.span(mid,.3,.7,(-.4,.4))),.4,.75),edge);c=n.mix(k,c,(.24,.22,.20))
 if speck:c=n.mix(n.mul(n.span(n.noise(v,90,2,.5),.62,.70),speck),c,(.2,.19,.18))
 n.bsdf(color=c,rough=n.add(rough,n.span(mid,.3,.7,(-.10,.08))),normal=n.bump(n.noise(v,60,3,.6),.12,.006));return n.m
def carbon(name):
 LOOK[name]=(.018,.0185,.021,.36,0.);n=Net(name);v=n.coord();w=n.new('TexChecker');n.put(w.inputs['Vector'],v);w.inputs['Scale'].default_value=95.;f=w.outputs['Fac'];n.bsdf(color=n.mix(f,(.010,.0105,.012),(.026,.027,.030)),rough=n.blend(f,.42,.30),coat=.6,coat_rough=.18);return n.m
def simple(name,a,rough,metal_=0,**k):LOOK[name]=(*a,rough,float(metal_));n=Net(name);n.bsdf(color=a,rough=rough,metal=metal_,**k);return n.m
def glow(name,a,power,key=None):
 LOOK[name]=(*(.85*x for x in a),.45,0.);n=Net(name);e=n.new('Emission');n.put(e.inputs[0],a);n.put(e.inputs[1],n.mul(n.value(key,1.),power) if key else power);n.t.links.new(e.outputs[0],n.out.inputs[0]);return n.m
def radiator(name,key,power=1.5,dark=(.055,.048,.043)):
 "blackened fins; the deeper between them, the more they glow"
 n=Net(name);v=n.coord();ao=n.depth(.10,8);b=n.noise(v,2.4,3,.55);g=n.mul(n.span(ao,.62,.05),n.span(b,.30,.68,(.25,1.)));e=n.edges(.006,3)
 c=n.mix(n.mul(n.span(e,.1,.7),.5),dark,(.30,.22,.15));n.bsdf(color=c,metal=.75,rough=.5,emit=n.ramp(g,[(0,(.10,.008,.0)),(.5,(.80,.10,.01)),(1,(1.,.34,.07))]),power=n.mul(n.mul(n.math('POWER',g,1.5),power),n.value(key,1.)));return n.m
def throat(name,y0,y1,base=(.34,.315,.28),warm=5.,cold=60.,deep=2.4,mouth=(.135,.122,.112)):
 "inside of a nozzle, y0 at the mouth, y1 at the turbine: burnt ceramic, ash-pale deep inside and sooty at the mouth. Glows orange when it idles or cools, is lit pale blue by the burning jet"
 n=Net(name);v=n.coord();y=n.axis(v,1);p=n.span(y,y0,y1);mid=n.noise(v,9,5,.6);run=n.noise(n.scaled(v,(7,.8,7)),2.,5,.6);c=n.mix(p,mouth,base);c=n.mix(n.mul(n.span(run,.46,.72),.62),c,(.030,.026,.023));c=n.mix(n.span(mid,.34,.70,(0,.35)),c,tuple(1.25*x for x in base));ao=n.depth(.035,5);c=n.mix(n.span(ao,.85,.2),c,(.012,.010,.009))
 g=n.mul(n.math('POWER',p,deep),n.span(mid,.3,.7,(.75,1.2)));e1=n.ramp(p,[(0,(1.,.13,.02)),(.5,(1.,.26,.06)),(1,(1.,.48,.16))]);e2=n.ramp(p,[(0,(.36,.30,1.)),(.45,(.42,.56,1.)),(1,(.74,.88,1.))])
 a=n.mul(n.mul(g,n.value('idle')),warm);b=n.mul(n.mul(n.math('POWER',p,1.3),n.value('burn')),cold);t=n.add(a,b);f=n.math('DIVIDE',b,n.add(t,1e-4));n.bsdf(color=c,metal=.0,rough=n.span(mid,.3,.7,(.42,.66)),emit=n.mix(f,e1,e2),power=t);return n.m
def holder(name):
 "flame holder: black iron, red at idle, drowned in the blue-white of the jet"
 n=Net(name);i=n.value('idle');b=n.value('burn');t=n.add(n.mul(i,7.),n.mul(b,11.));f=n.math('DIVIDE',n.mul(b,11.),n.add(t,1e-4));v=n.coord();m=n.noise(v,9,5,.6);n.bsdf(color=n.mix(n.span(m,.34,.68),(.23,.200,.170),(.095,.080,.070)),metal=.45,rough=.48,emit=n.mix(f,(1.,.24,.05),(.70,.86,1.)),power=t);return n.m
def core(name):
 n=Net(name);i=n.value('idle');b=n.value('burn');t=n.add(n.mul(i,5.),n.mul(b,24.));f=n.math('DIVIDE',n.mul(b,24.),n.add(t,1e-4));n.bsdf(color=(.02,.017,.016),rough=.7,emit=n.mix(f,(1.,.34,.10),(.76,.90,1.)),power=t);return n.m
def glass(name,tint=(.93,.91,.86),film=(1.,.90,.74)):
 'clear, a breath of gold in the reflection. Seen from inside it hardly mirrors'
 n=Net(name);s=n.new('BsdfAnisotropic');n.put(s.inputs[0],film);s.inputs['Roughness'].default_value=.05;t=n.new('BsdfTransparent');n.put(t.inputs[0],tint)
 m=n.new('MixShader');g=n.new('NewGeometry');w=n.new('LayerWeight');w.inputs[0].default_value=.5;q=n.add(.04,n.mul(n.math('POWER',w.outputs['Facing'],5.),.96));n.put(m.inputs[0],n.mul(q,n.blend(g.outputs['Backfacing'],1.,.45)));n.t.links.new(t.outputs[0],m.inputs[1]);n.t.links.new(s.outputs[0],m.inputs[2]);n.t.links.new(m.outputs[0],n.out.inputs[0]);return n.m
def plume(name):
 "body of the jet, for pictures only: pale blue-white core, violet rim, warm where it mixes with air. attribute along: 0 at the mouth, 1 at its end; layer: 0 core, 1 mantle"
 n=Net(name);u=n.new('Attribute');u.attribute_name='along';a=u.outputs['Fac'];q=n.new('Attribute');q.attribute_name='layer';l=q.outputs['Fac'];w=n.new('LayerWeight');w.inputs[0].default_value=.30;f=n.sub(1,w.outputs['Facing'])
 d=n.mul(n.math('POWER',f,2.6),n.math('POWER',n.sub(1,a),2.0));dia=n.span(n.math('SINE',n.mul(a,58.)),-.1,1.,(.55,1.9));core_=n.mul(n.mul(d,dia),n.value('burn'));c1=n.ramp(a,[(0,(.70,.86,1.)),(.3,(.50,.66,1.)),(.7,(.42,.36,1.)),(1,(.7,.3,.3))]);c2=n.ramp(a,[(0,(.30,.26,1.)),(.35,(.42,.26,.9)),(.7,(.95,.36,.20)),(1,(.6,.16,.05))])
 e=n.new('Emission');n.put(e.inputs[0],n.mix(l,c1,c2));n.put(e.inputs[1],n.mul(core_,n.blend(l,3.4,.8)));t=n.new('BsdfTransparent');m=n.new('AddShader');n.t.links.new(e.outputs[0],m.inputs[0]);n.t.links.new(t.outputs[0],m.inputs[1]);n.t.links.new(m.outputs[0],n.out.inputs[0]);return n.m
def state(**k):
 "sets the named values everywhere: idle, burn, ember, heat"
 for m in bpy.data.materials:
  if m.use_nodes:
   for x in m.node_tree.nodes:
    if x.type=='VALUE' and x.name.split('.')[0] in k:x.outputs[0].default_value=k[x.name.split('.')[0]]
def screen(name,file,power=1.1):
 n=Net(name);u=n.new('UVMap');u.uv_map='metres';t=n.new('TexImage');t.image=bpy.data.images.load(file,check_existing=True);n.t.links.new(u.outputs[0],t.inputs[0]);n.bsdf(color=(.004,.005,.006),rough=.12,emit=t.outputs[0],power=n.mul(n.value('lamp',1.),power));return n.m
def cabin_looks():
 paint('cab',(.052,.056,.055),.45,.52,.06,.10,prime=(.16,.17,.12),sheet=2);dull('cab black',(.014,.0145,.016),.60,.25,.10);metal('cab metal',(.22,.215,.21),.42,.5);dull('cab cloth',(.050,.046,.038),.92,.15);dull('cab strap',(.115,.100,.070),.85,.10);dull('cab mark',(.34,.20,.030),.55,.35);simple('cab white',(.55,.55,.52),.6);dull('hood',(.030,.029,.028),.93,.18,speck=.10);dull('cab pad',(.024,.0225,.021),.58,.35);simple('void',(.002,.002,.002),.9)
 dull('suit',(.075,.080,.074),.88,.12);dull('suit dark',(.022,.023,.025),.70,.2);dull('glove',(.020,.019,.018),.62,.2);paint('helmet',(.30,.30,.29),.35,.30,.02,.10,sheet=2);simple('visor',(.10,.062,.018),.06,1.);simple('dial',(.012,.013,.014),.3)
 glow('key glow',(1.,.50,.14),1.0,'lamp');glow('key cold',(.40,.75,1.),.8,'lamp')
 for i in range(4):screen('screen %d'%i,HERE+'work/screen%d.png'%i)
# name: class of the page, sheet, coat
PAGE={}
def page(cls,sheet,coat,*names):
 for x in names:
  m=bpy.data.materials.get(x)
  if m:
   m['class']=cls;m['sheet']=sheet;m['coat']=coat
   if cls in(1,10):m['look']=list(map(float,LOOK[x]))
def twins():
 "every look has a twin with ~ that lies on the other sheet: paint of the engine cowls, steel of the wing roots"
 for m in list(bpy.data.materials):
  if m.name.startswith('stencil'):paint(m.name+'~',sheet=2,**PAINTS[m.name]);continue
  if m.get('sheet',0)<1:continue
  s=3-m['sheet']
  if m.name in PAINTS:q=paint(m.name+'~',sheet=s,**PAINTS[m.name])
  else:q=m.copy();q.name=m.name+'~'
  q.use_fake_user=True;q['sheet']=s
  for k in('class','coat','look'):
   if k in m:q[k]=m[k]
def build():
 PAINTS.clear();paint('paint',(.385,.374,.352),.50,.44);paint('paint dark',(.088,.088,.092),.42,.40);paint('paint light',(.460,.448,.420),.55,.46);paint('mark',(.430,.235,.042),.75,.50,.08,.7);paint('prime',(.105,.112,.062),.35,.6,.10,.55,prime=(.2,.2,.18),sheet=2)
 metal('steel',(.215,.213,.215),.40);metal('gun',(.078,.079,.083),.44,.40);metal('dark',(.030,.031,.034),.55,.25,metal_=.6);metal('nickel',(.42,.385,.335),.33,.6);metal('lip',(.34,.325,.30),.30,.7,brush=1);metal('brass',(.40,.255,.115),.38,.5);metal('worn',(.40,.385,.37),.36,.7);metal('fan',(.30,.285,.265),.34,.6);metal('duct',(.10,.10,.103),.5,.3);simple('chrome',(.78,.77,.75),.10,1.)
 dull('ceramic',(.030,.028,.027),.62,.60,speck=.4);dull('rubber',(.014,.014,.015),.62,.2);dull('cloth',(.045,.044,.040),.9,.1);carbon('carbon');metal('rib',(.060,.056,.050),.60,.35,metal_=.7)
 hot('case',-1.2,-3.6,.36,.30,.4);hot('hot',-2.0,-4.1,.34,.34,.30);hot('petal',-3.05,-5.0,.35,.26,.40,glow='heat');throat('petal in',-4.80,-3.10,(.30,.270,.232),2.2,2.0,1.6);metal('seal',(.085,.074,.066),.46,.5,dirt=.4);throat('throat',-4.6,-3.20,(.36,.335,.30),5.,9.);hot('tail',-3.2,-4.3,.38,.2,.3,1.1);metal('blade',(.37,.335,.295),.36,.5,dirt=.35)
 metal('edge',(.115,.108,.100),.36,.85,vary=.10);glow('strip',(1.,.93,.80),2.2,'lamp');glow('lamp tip',(1.,.86,.66),7.,'lamp');throat('lift',-9,-10,(.05,.045,.05),0.,0.);holder('holder');core('core');radiator('ember','ember',1.1);radiator('ember hot','ember',2.0)
 glass('glass');simple('glass dark',(.006,.007,.009),.06,0,coat=1.);glow('lamp',(1.,.92,.78),14.,'lamp');glow('field',(.40,.62,1.),.9,'lamp');simple('lens',(.01,.012,.016),.04,0,coat=1.);glow('lamp white',(1.,.90,.74),6.,'lamp');glow('lamp cold',(.55,.75,1.),1.6,'lamp');glow('lamp red',(1.,.030,.010),1.1,'lamp');glow('lamp green',(.10,1.,.35),4.,'lamp');glow('panel',(1.,.52,.16),2.2,'lamp');glow('panel cold',(.35,.75,1.),1.6,'lamp')
 paint('stencil',(.40,.395,.375),.80,.52,.05,.6);paint('stencil dark',(.030,.030,.033),.85,.50,.05,.3);paint('stencil mark',(.430,.235,.042),.80,.50,.05,.5);plume('plume');state(idle=0.,burn=0.,ember=.35,heat=0.,lamp=1.)
 cabin_looks();page(10,2,0,'cab','cab black','cab metal','cab cloth','cab strap','cab mark','cab white','hood','cab pad','void','suit','suit dark','glove','helmet','visor','dial','key glow','key cold','lens');page(11,0,0,'screen 0','screen 1','screen 2','screen 3')
 for i in range(4):bpy.data.materials['screen %d'%i]['tone']=i
 page(1,1,1,'paint','paint dark','paint light','mark');page(1,2,1,'prime');page(1,2,0,'steel','gun','dark','nickel','lip','brass','worn','fan','duct','chrome','ceramic','rubber','cloth','carbon','case');page(1,1,0,'edge');page(6,0,0,'strip');page(7,0,0,'lamp tip');page(8,2,0,'lift');page(12,2,0,'hot','petal','tail','ember','ember hot');page(5,2,0,'petal in','seal','throat','blade','holder','core');page(23,2,0,'rib');simple('buried',(.03,.03,.033),.55,.6);page(3,0,0,'buried');page(4,0,0,'glass');page(1,1,0,'glass dark');page(16,0,0,'lamp');page(6,0,0,'field');page(7,0,0,'lamp red');twins()
