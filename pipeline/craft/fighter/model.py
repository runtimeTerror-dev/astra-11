# The whole craft. sh b.sh model.py [build] [shoot] [cpu] views=a,b [pose=0..1] [lit=dark|idle|burn] [tag=] [size=WxH] [spp=] [clay] [hide=word,word] [floor]
import sys,os,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import low
from shape import *
import kit,looks,stage,engine,wing,body,cabin,wing as W_
arg=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [];kv=dict(x.split('=',1) for x in arg if '=' in x);BLEND=HERE+'fighter.blend'
PLACES=((0,0,-1,'left upper'),(1,0,1,'right upper'),(2,1,-1,'left lower'),(3,1,1,'right lower'))      # number, 0 upper 1 lower, side, name
V3=lambda M,p:tuple(float(x) for x in (np.asarray(M)@np.array([*p,1.]))[:3]);D3=lambda M,d:tuple(float(x) for x in np.asarray(M)[:3,:3]@np.asarray(d,float))
def build():
 t0=time.time();bpy.ops.wm.read_factory_settings(use_empty=True);looks.build();E=engine.build();WG=[wing.build(k) for k in(0,1)];Bd=body.build();Cb=cabin.build();t1=time.time();forge(LIB);t2=time.time()
 for i,k,s,w in PLACES:
  M=side(k,s,0);h=(HU,HL)[k];J=empty('joint %s wing'%w,(s*h[0],0,h[1]),type='joint',along=(0,1,0),drive='wings:%g'%(s*(OPEN[k]-SHUT[k])));pieces,g=WG[k];name=lambda t,w=w:t.replace('{w}',w);swap=lambda t,k=k:t.replace('{T}',('top','under')[k]).replace('{U}',('under','top')[k])
  # flaps on hinges of their own
  FJ={}
  for nm,a,b in g['flaps']:a,b=np.array(V3(M,a)),np.array(V3(M,b));a,b=(a,b) if a[0]<b[0] else (b,a);FJ[name(nm)]=empty('joint '+name(nm),a,carrier=J,type='joint',along=unit(b-a),drive='pitch:%g roll:%g hover:6'%((-14,12)[k],-14*s),parent=w+' wing')
  loc=shiftM(0,0,11.*k)@scaleM(s,1,1);hand=1 if np.linalg.det(M[:3,:3])>0 else -1
  for p in pieces:
   if p.p.get('hand',hand)!=hand:continue
   q={a:name(b) if isinstance(b,str) else b for a,b in p.p.items()};c=J if 'of' in q or q.get('joint')==w+' wing' else FJ[q['joint']]
   if hasattr(p,'cut'):n_=np.array(D3(M,p.cut[1]));n_/=np.linalg.norm(n_);q['tear_plane']=(*map(float,n_),float(n_@np.array(V3(M,p.cut[0]))))
   if 'out' in q:q['out']=D3(M,q['out'])
   o=place(p,M,name(p.name),carrier=c,loc=loc,into='craft stubs' if 'of' in q else 'craft',**q)
   if 'of' in q:o.hide_render=True
   if 'hand' in q:o['on']=q['on']
  # engine: local places of its own, the same for all four, because they share one texture
  Me=M@pod(k);FJ=empty('joint %s fan'%w,V3(Me,(0,-.52,0)),carrier=J,type='joint',along=(0,1,0),drive='spin:1',parent=w+' wing');RJ=empty('joint %s petals'%w,V3(Me,(0,engine.HINGE[0],0)),carrier=J,type='joint',along=(0,1,0),drive='gas:-6 burn:7',parent=w+' wing',ring=w+' nozzle ring',radius=engine.HINGE[1])
  for p in E:
   q=dict(p.p);q['system']='engine%d'%i;q['parent']={'spar':w+' wing spar'}.get(q['parent'],w+' '+q['parent']);n=w+' '+swap(p.name);j=J;pv=None;q['joint']=w+' wing'
   if p.name=='fan':j=FJ;q['joint']=w+' fan'
   if 'hinge' in q:a=(q['hinge']*30.+15)*rad;c=V3(Me,(engine.HINGE[1]*math.cos(a),engine.HINGE[0],engine.HINGE[1]*math.sin(a)));q['joint']=w+' petals';q['seat']=c;q['out']=D3(Me,(math.cos(a),0,math.sin(a)));q['hinge']=tuple(map(float,np.cross(D3(Me,(0,-1,0)),q['out'])));pv=c;j=J
   o=place(p,Me,n,carrier=j,pivot=pv,tint='left upper '+p.name.replace('{T}','top').replace('{U}','under'),**q)
  r=.365;y=-LEN-.0;Sk=lambda nm,at,**k_:empty(nm,V3(Me,at),carrier=J,joint=w+' wing',**k_)
  Sk('engine %d'%i,(0,y,0),type='engine',along=(0,-1,0),radius=r,share=.25,piece=w+' engine',ring=w+' nozzle ring',lip=w+' intake lip');Sk('intake %d'%i,(0,.0,0),type='intake',along=(0,1,0),radius=.41,piece=w+' intake lip')
  Sk('touch %s engine'%w,(0,-1.4,-.53 if 0 else .53),type='touch',piece=w+' engine')
  Sw=lambda nm,at,**k_:empty(nm,V3(M,at),carrier=J,joint=w+' wing',**k_);Sw('tip '+w,g['tip'],type='tip',along=(0,-1,0),piece=w+' wing tip');Sw('beacon '+w,g['lamp'],type='beacon',along=(s,0,0),piece=w+' tip lamp',rgb=(1,.10,.05) if s<0 else (1,1,1));Sw('touch %s tip'%w,g['tip'],type='touch',piece=w+' wing tip')
  m,d=g['mouths'][0 if k==0 else 0];Sw('thruster %s tip'%w,m,type='thruster',along=D3(M,d),radius=.013,piece=w+' wing tip')
 # hull
 for p in Bd:
  q=dict(p.p);pv=None;c=None
  if hasattr(p,'ram'):pv=q['ram_to']
  elif 'ram_from' in q:pv=q['ram_from']
  if q.get('joint','').find('skid')>0:continue
  place(p,pivot=pv,carrier=c,**q)
 for S in body.HOOK['skids']:
  n=S['name'];a=empty('joint %s skid leg'%n,S['pivot'],type='joint',along=S['axis'],drive='hover:%.7g'%S['turn']);b=empty('joint %s skid foot'%n,S['ankle'],carrier=a,type='joint',along=S['faxis'],drive='hover:%.7g'%S['fturn'],parent='%s skid leg'%n)
  for p in Bd:
   if p.p.get('joint')=='%s skid leg'%n:place(p,carrier=a)
   if p.p.get('joint')=='%s skid foot'%n:place(p,carrier=b)
  # the place it stands on once the leg is down; the file has it folded
  R=Matrix.Rotation(S['turn']*rad,3,Vector(S['axis']));Q=Matrix.Rotation(S['fturn']*rad,3,Vector(S['faxis']));e=Vector(S['pivot'])+R@(Vector(S['ankle'])-Vector(S['pivot'])+Q@(Vector(S['foot'])-Vector(S['ankle'])));empty('skid '+n,tuple(e),type='skid',piece='%s skid foot'%n)
 for n,s in body.SIDES:c,d=body.HOOK['headlight '+n];empty('headlight '+n,c,type='headlight',along=d,piece=n+' headlight')
 for i,(n,m,d) in enumerate(body.MOUTHS):empty('thruster '+n,m,type='thruster',along=d,radius=.013,piece=n)
 for n,p in(('beak',(0,7.18,-.31)),('chin',(0,4.6,-.78)),('belly',(0,1.4,-.985)),('spine',(0,-.4,.90)),('tail',(0,-4.41,.05))):empty('touch '+n,p,type='touch')
 for i,(x,y,z) in enumerate(((-.12,1.8,-.98),(.12,1.8,-.98),(-1.15,-.6,-.60),(1.15,-.6,-.60))):empty('lift %d'%i,(x,y,z),type='lift',along=(0,0,-1),**({} if i<2 else dict(joint=('left','right')[i%2]+' lower wing')))
 # cabin
 empty('seat',cabin.EYE,type='seat')
 for i,p in enumerate(cabin.HOOK['hood']):empty('hood %d'%i,p,type='hood')
 for i,(p,c) in enumerate((((0,1.93,.84),(1.,.88,.74)),((-.33,2.95,.415),(.60,.78,1.)),((.33,2.95,.415),(1.,.66,.36)))):empty('flood %d'%i,p,type='flood',rgb=c)
 a=empty('joint stick',cabin.HOOK['stick'],type='joint',along=(1,0,0),drive='stick:14');b=empty('joint lever',cabin.HOOK['lever'],type='joint',along=(1,0,0),drive='lever:-38')
 for p in Cb:
  o=place(p,carrier={'stick':a,'lever':b}.get(p.p.get('joint')))
  if p.name=='instrument panel':
   me=o.data;uv=me.uv_layers.new(name='metres');co=np.array([v.co[:] for v in me.vertices]);
   for poly in me.polygons:
    m=me.materials[poly.material_index].name
    if m.startswith('screen'):
     c,u,v,n,w,h,t=[S for S in cabin.SCREENS if S[6]==int(m[-1])][0]
     for l in poly.loop_indices:q=co[me.loops[l].vertex_index]-c;uv.data[l].uv=(np.dot(q,u)/w+.5,np.dot(q,v)/h+.5)
 # flames, for pictures only
 for i,k,s,w in PLACES:
  for nm,R,L,l,d in(('jet',((.335,0),(.350,.35),(.275,1.6),(.170,3.6),(.055,6.2)),6.2,0.,.30),('jet mantle',((.375,0),(.400,.5),(.360,1.9),(.270,4.4),(.110,7.6)),7.6,1.,.02)):
   T=Curve([(y,r) for r,y in R]);Y=np.linspace(0,L,34);v,f=rings([[pol_(float(T(np.array([y]))[0]),a,-LEN+d-y) for a in np.linspace(0,360,40,endpoint=False)] for y in Y],True,False);me=bpy.data.meshes.new(nm);me.from_pydata((v@(side(k,s,0)@pod(k))[:3,:3].T+(side(k,s,0)@pod(k))[:3,3]).tolist(),[],f);me.materials.append(bpy.data.materials['plume']);me.shade_smooth()
   for an,val in(('along',np.repeat(Y/L,40)),('layer',np.full(len(v),l))):at=me.attributes.new(an,'FLOAT','POINT');at.data.foreach_set('value',val.astype(np.float32))
   o=bpy.data.objects.new('%s %s'%(w,nm),me);coll('flames').objects.link(o);c=bpy.data.objects['joint %s wing'%w];o.parent=c;o.matrix_parent_inverse=Matrix.Translation(-c.matrix_world.translation);o.visible_shadow=False
 t3=time.time();print('solids %.0f s, bevels %.0f s, scene %.0f s'%(t1-t0,t2-t1,t3-t2))
pol_=lambda r,a,y:A(r*math.cos(a*rad),y,r*math.sin(a*rad))
def drives(o):return {k:float(v) for k,v in (x.split(':') for x in o['drive'].split())}
def pose(k,gas=0.,burn=0.,hover=None):
 "0 open, 1 shut; petals narrow with gas, wide with burn"
 for o in bpy.data.objects:
  if o.type=='EMPTY' and o.get('type')=='joint':
   d=drives(o)
   if 'wings' in d or 'skid' in o.name:o.rotation_mode='QUATERNION';o.rotation_quaternion=Matrix.Rotation((d['wings']*k if 'wings' in d else d['hover']*(k if hover is None else hover))*rad,4,Vector(o['along'])).to_quaternion()
   if d.get('gas') is not None:
    a=d['gas']*gas+d['burn']*burn
    for p in bpy.data.objects:
     if p.type=='MESH' and p.get('hinge') is not None and p.get('joint')==o.name[6:]:
      p.rotation_mode='QUATERNION';ax=Vector(p['hinge']);out=Vector(p['out']);sg=1 if ax.cross(Vector((0,-1,0))).dot(out)>0 else -1;p.rotation_quaternion=Matrix.Rotation(a*sg*rad,4,ax).to_quaternion();f=bpy.data.objects.get(p.name+' fine')
      if f:f.rotation_mode='QUATERNION';f.rotation_quaternion=p.rotation_quaternion
 for wk,y,foot,head in body.RAMS:
  for n,s in body.SIDES:
   w='%s %s wing ram'%(n,('upper','lower')[wk]);a=Vector((s*foot[0],y,foot[1]));f=lambda q:Vector(V3(side(wk,s,q),(head[0],y,head[1])));b0,b=f(0),f(k);r=(b0-a).rotation_difference(b-a)
   for nm,p in((w,a),(w+' rod',b)):
    o=bpy.data.objects.get(nm)
    if o:o.rotation_mode='QUATERNION';o.rotation_quaternion=r;o.location=p
def inside(w):
 "for pictures: the lamps of the cabin, and for the view from the seat a country with a horizon"
 for o in list(bpy.data.objects):
  if o.type=='EMPTY' and o.get('type')=='flood':
   l=bpy.data.lights.new(o.name,'POINT');l.energy=float(kv.get('flood',.9));l.shadow_soft_size=.03;l.specular_factor=.10;l.color=tuple(o['rgb']);q=bpy.data.objects.new('light '+o.name,l);q.location=o.matrix_world.translation;q.visible_camera=q.visible_glossy=q.visible_transmission=False;bpy.context.scene.collection.objects.link(q)
 t=w.node_tree;m=next(n for n in t.nodes if n.type=='MIX_SHADER');src=m.inputs[0].links[0].from_socket;k=t.nodes.new('ShaderNodeMath');k.operation='MULTIPLY';k.name='what the lens sees';t.links.new(src,k.inputs[1]);k.inputs[0].default_value=1.;t.links.new(k.outputs[0],m.inputs[0])
 g=np.random.RandomState(4);X_=np.linspace(-1,1,190);X_=np.sign(X_)*np.abs(X_)**2.2*5200;from mathutils import noise;hz=lambda x,y:-90+260*max(0.,noise.fractal(Vector((x/900,y/900+3.1,.4)),.9,2.,7)-.12)*min(1,math.hypot(x,y+2600)/1500);V=[(x,y+2600,hz(x,y)) for y in X_ for x in X_];n=len(X_);me=bpy.data.meshes.new('land');me.from_pydata(V,[],[(j*n+i,j*n+i+1,j*n+n+i+1,j*n+n+i) for j in range(n-1) for i in range(n-1)]);z=looks.Net('land');c=z.new('NewGeometry').outputs['Position'];z.bsdf(color=z.mix(z.span(z.noise(c,.02,8,.6),.35,.65),(.020,.018,.017),(.075,.066,.058)),rough=.8,normal=z.bump(z.noise(c,.06,8,.65),.9,6.));me.materials.append(z.m);o=bpy.data.objects.new('land',me);bpy.context.scene.collection.objects.link(o);o.hide_render=True;o.visible_diffuse=False;o.visible_glossy=False;o.visible_shadow=False
def lit(what):
 looks.state(**dict(dark=dict(idle=0.,burn=0.,ember=.25,heat=0.,lamp=1.),idle=dict(idle=1.,burn=0.,ember=.9,heat=.10,lamp=1.),burn=dict(idle=.6,burn=1.,ember=1.4,heat=.34,lamp=1.))[what])
 for o in bpy.data.collections['flames'].objects:o.hide_render=what!='burn'
def torn(names):
 "these pieces gone, with all that hangs on them; the stubs show"
 par={o.name:o.get('parent') for o in bpy.data.objects if o.type=='MESH' and o.get('kind')};gone=set()
 for n in par:
  k=n
  while k in par:
   if k in names:gone.add(n);break
   k=par[k]
 for o in bpy.data.objects:
  if o.type!='MESH':continue
  if o.get('over'):o.hide_render=o['over'] not in gone or o.get('of') in gone
  elif o.name in gone or o.get('on') in gone or o.get('of') in gone or (o.name.startswith('flame') and 0):o.hide_render=True
 print('gone',len(gone),'of',len(par))
def count():
 n=t=e=0;K={};S_={};T={}
 for c in sorted(kit.CROSSED,reverse=True)[:24]:print('  crossed face, mm2 the wrong way round:',*c)
 for o in bpy.data.objects:
  if o.type!='MESH':continue
  if o.get('kind'):n+=1;c=len(o.data.polygons);t+=c;K[o['kind']]=K.get(o['kind'],0)+1;S_[o['system']]=S_.get(o['system'],0)+1;T[o['system']]=T.get(o['system'],0)+c
  elif o.get('fine'):e+=len(o.data.polygons)
 print('%d pieces, %d triangles, %d more only for pictures and the bake'%(n,t,e));print('kinds',K);print('systems',S_);print('triangles',T)
VIEWS=stage.VIEWS
VIEWS.update(chase155=((0,-15.5,3.4),.098,65),engine=((3.05,-6.85,2.35),(1.35,-3.62,.98),40),chase=((0,-13.5,3.1),.098,65),chase62=((0,-13.5,3.1),.098,62),near=((0,-13.5,3.1),(0,0,-.10),31),close=((0,-7.6,2.3),(0,0,.0),46),rear34=((8.2,-11.6,4.6),(0,-.1,.05),32),rear34l=((-8.2,-11.6,4.6),(0,-.1,.05),32),front34=((8.2,13.4,2.6),(0,.9,.05),31),low34=((7.4,-11.8,-2.2),(.1,-.4,.1),32),side=((30,.6,.3),(0,1.2,.1),17),top=((0,1.2,30),(0,1.21,0),24),behind=((0,-22,.3),(0,0,.2),20),front=((0,24,.3),(0,0,.2),20),
 leaves=((.35,-6.3,2.3),(1.30,-3.0,1.35),30),hinges=((3.9,-2.6,3.4),(2.45,.05,1.62),30),nozzles=((.25,-9.4,2.5),(1.65,-3.4,.35),24),spine=((-.9,-6.4,3.2),(0,-.7,.45),34),shoulder=((-.55,-5.0,2.3),(1.15,-.9,.15),42),cockpit=((2.6,5.3,2.1),(0,2.55,.45),26),beak=((2.9,8.6,.75),(.1,4.6,-.25),32),intake=((3.6,5.0,1.9),(1.7,1.0,.35),34),blade=((6.4,-4.2,3.3),(3.2,.2,.6),36),belly=((3.8,3.2,-4.6),(.2,-.2,-.2),46),seat=((0,2.40,.68),0.,74),seatdown=((0,2.40,.68),-.42,74),hood=((.16,2.36,.76),(0,3.12,.44),46),pilot=((-1.25,4.05,1.25),(0,2.42,.52),26),
 seatleft=((0,2.40,.68),(-.75,1.97,.36),74),seatright=((0,2.40,.68),(.75,1.97,.36),74),seatside=((0,2.40,.68),(-1.,2.5,.45),74),tail=((.75,-7.4,1.5),(0,-3.5,.0),30),arm=((.9,-5.4,1.9),(1.25,-.7,-.25),34),skid=((3.2,-4.4,-1.6),(.4,-1.6,-.7),32),well=((1.5,-2.9,-1.9),(.22,-1.45,-.62),32),wellnose=((1.2,5.6,-1.7),(0,4.1,-.85),32),wingtop=((3.4,-6.0,3.4),(3.3,.6,1.6),36))
if __name__=='__main__':
 if 'build' in arg:
  build();pose(0);lit('dark');count();bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=BLEND,compress=True)
 if 'shoot' in arg:
  if 'build' not in arg:bpy.ops.wm.open_mainfile(filepath=BLEND)
  W,H=map(int,kv.get('size','1200x750').split('x'));k=float(kv.get('pose',0));L=kv.get('lit','dark');pose(k,1. if L=='idle' else 0.,1. if L=='burn' else 0.);lit(L)
  if 'clay' in arg:
   n=looks.Net('clay');n.bsdf(color=(.16,.165,.18),rough=.42)
   for o in bpy.data.objects:
    if o.type=='MESH' and not o.name.startswith('flame'):
     for i in range(len(o.data.materials)):
      if o.data.materials[i].get('class') not in(4,):o.data.materials[i]=bpy.data.materials['clay']
  for h in [x for x in kv.get('hide','').split(',') if x]:
   for o in bpy.data.objects:
    if h in o.name:o.hide_render=True
  if 'backs' in arg:                    # what the game would not draw glows magenta
   for m in bpy.data.materials:
    if not m.use_nodes or m.get('class') in(4,23) or m.name.startswith(('glass','plume')):continue
    t=m.node_tree;O=next((x for x in t.nodes if x.type=='OUTPUT_MATERIAL' and x.inputs[0].links),None)
    if not O:continue
    g=t.nodes.new('ShaderNodeNewGeometry');e=t.nodes.new('ShaderNodeEmission');e.inputs[0].default_value=(1,0,1,1);e.inputs[1].default_value=6.;x=t.nodes.new('ShaderNodeMixShader');t.links.new(g.outputs['Backfacing'],x.inputs[0]);t.links.new(O.inputs[0].links[0].from_socket,x.inputs[1]);t.links.new(e.outputs[0],x.inputs[2]);t.links.new(x.outputs[0],O.inputs[0])
  if 'off' in kv:torn(kv['off'].replace('_',' ').split(','))
  if 'nofine' in arg:
   for o in bpy.data.objects:
    if o.get('fine'):o.hide_render=True
  W_o=stage.world();stage.lights(1.);inside(W_o)
  stage.setup(W,H,int(kv.get('spp',32)),cpu='cpu' in arg,exposure=float(kv.get('exp',0)))
  if 'floor' in arg:stage.floor(-1.24)
  # a view may bring its own state: near:burn, near:dark:1 (engines, wings 0 open 1 shut)
  for v in kv['views'].split(','):
   t0=time.time();v,*z=v.split(':');nm=v
   if z:l_=z[0] or L;k_=float(z[1]) if len(z)>1 else k;pose(k_,1. if l_=='idle' else 0.,1. if l_=='burn' else 0.);lit(l_);nm='%s_%s%s'%(v,l_,'_shut' if k_>.5 else '')
   seat=v.startswith(('seat','hood'));bpy.data.objects['land'].hide_render=not seat;W_o.node_tree.nodes['what the lens sees'].inputs[0].default_value=0. if seat else 1.
   for o in bpy.data.objects:
    if o.get('pilot'):o.hide_render=seat
   stage.camera(v,view=VIEWS[v]);stage.shoot(HERE+'work/%s_%s.png'%(kv.get('tag','x'),nm));print(v,'%.0f s'%(time.time()-t0))
