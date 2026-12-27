# Bakes the sheets. The look of every place is worked out by the same materials that made the pictures of the source.
#  b.sh bake.py prep [whole bare apart]   three scenes, uv/whole.blend (all in place), uv/bare.blend (skins taken off), uv/apart.blend (every piece alone, so that edges are its own)
#  bake.py open whole|bare 1|2       how open each place is: within half a metre, and within the reach that its own look asks for. uv/bk/open_*.npy
#  bake.py look [1|2 0..3]           a quarter of a sheet at twice its size: colour, then roughness and metal, then normals; the same for bolts and prints. uv/bk/look_*.npy
#  bake.py fine [near|charts=1,2]    colour, roughness and metal of all quarters once more with 24 samples instead of 4. near: only what the seat sees and the slits that glow, a sixth of the work. charts: only these
# On the card: sh bake.sh, or node tools/test/turn.mjs alone 170 blender -b -P bake.py -- look 1 0. With cpu at the end, on six threads of the processor: sh b.sh bake.py look 1 0 cpu
import bpy,sys,time,json,os,numpy as np
SP=os.path.dirname(os.path.abspath(__file__)).replace('\\','/')+'/';sys.path.insert(0,SP);import low
arg=sys.argv[sys.argv.index('--')+1:];CPU='cpu' in arg;T0=time.time();BK=SP+os.environ.get('BK','uv/bk/');os.makedirs(BK,exist_ok=True);R=int(os.environ.get('SIZE','4096'))
say=lambda *x:print('%5.1f s'%(time.time()-T0),*x,flush=True)
def build(name,V,F,C,N,J,uv,loc,rnd,sheet):
 me=bpy.data.meshes.new(name);n=len(F);me.vertices.add(len(V));me.vertices.foreach_set('co',V.astype(np.float32).ravel());me.loops.add(3*n);me.loops.foreach_set('vertex_index',F.astype(np.int32).ravel());me.polygons.add(n);me.polygons.foreach_set('loop_start',np.arange(0,3*n,3,dtype=np.int32));me.polygons.foreach_set('material_index',J.astype(np.int32))
 for l in N:me.materials.append(l if l is None else bpy.data.materials[l])
 me.update(calc_edges=True)
 for k,t,d,x in(('loc','FLOAT_VECTOR','POINT',loc),('rnd','FLOAT','FACE',rnd),('on','INT','FACE',sheet)):
  if x is None:continue
  a=me.attributes.new(k,t,d);a.data.foreach_set('vector' if t=='FLOAT_VECTOR' else 'value',x.astype(np.int32 if t=='INT' else np.float32).ravel())
 if uv is not None:l=me.uv_layers.new(name='sheet');l.data.foreach_set('uv',uv.astype(np.float32).ravel())
 me.shade_smooth();C=C/np.maximum(1e-9,np.linalg.norm(C,axis=2,keepdims=True));me.normals_split_custom_set(C.reshape(-1,3));o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o);return o
def prep(*modes):
 from atlas import Atlas;import looks
 A=Atlas();tone=A.tone();skin=np.array([o['p'].get('kind') in('plate','cowl','glass','lamp','aerial') or bool(o['p'].get('pilot')) for o in A.O]);pil=np.array([bool(o['p'].get('pilot')) for o in A.O]);glass=np.array([o['p'].get('kind')=='glass' for o in A.O]);stub=np.array(['of' in o['p'] and not o['p'].get('fine') for o in A.O])
 n=len(A.O);side=9;grid=np.array([((i%side)-4,(i//side%side)-4,(i//side**2)-3) for i in range(n)],float)*16.
 skin,pil,glass,stub=(x|x[A.on] for x in(skin,pil,glass,stub))
 def part(name,sel,off,looks_=True):
  t=np.nonzero(sel)[0];u,inv=np.unique(A.F[t],return_inverse=True);ob=np.zeros(len(A.V),int)
  for i,o in enumerate(A.O):ob[o['v'][0]:o['v'][1]]=i
  V=A.V[u]+off[ob[u]];N,J=A.look(t) if looks_ else ([None],np.zeros(len(t),int));return build(name,V,inv.reshape(-1,3),A.C[t],N,J,A.uv[t] if looks_ else None,A.L[u] if looks_ else None,tone[t] if looks_ else None,A.sheet[t] if looks_ else None)
 # layers of bolts: the highest last, it wins
 order=np.arange(len(A.F));q=np.nonzero(A.extra)[0]
 for mode in modes or('whole','bare','apart'):
  bpy.ops.wm.read_factory_settings(use_empty=True);looks.build();s=bpy.context.scene;off=np.zeros((n,3));alone=np.ones(n,bool) if mode=='apart' else skin|stub if mode=='bare' else pil|stub;off[alone]=grid[A.on[alone]] if mode!='apart' else grid[alone]
  part('main',A.main,off)
  if mode=='apart':
   part_sorted(A,part,'extra',q,off)
  else:
   part('bolts',A.extra&~A.print,off);p=part('prints',A.extra&A.print,off);p.visible_shadow=False
   # everything else stands in the light: copies, what lies on no sheet. Not the panes, and in the bare craft nothing of the copies' skins
   rest=~A.main&~A.extra&~A.print&~glass[A.obj]
   if mode=='bare':rest&=~skin[A.obj]
   part('rest',rest&~stub[A.obj]&~pil[A.obj],off,False)
  bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=SP+'uv/%s.blend'%mode,compress=False);say(mode,{o.name:len(o.data.polygons) for o in bpy.data.objects})
def part_sorted(A,part,name,q,off):
 # the triangles of one mesh are drawn in their order, so they are handed over sorted by height
 h=A.high[q];o=q[np.argsort(h,kind='stable')];keep=(A.F,A.C,A.K,A.uv,A.L,A.sheet,A.obj);t=o;u,inv=np.unique(A.F[t],return_inverse=True);ob=np.zeros(len(A.V),int)
 for i,x in enumerate(A.O):ob[x['v'][0]:x['v'][1]]=i
 N,J=A.look(t);build(name,A.V[u]+off[ob[u]],inv.reshape(-1,3),A.C[t],N,J,A.uv[t],A.L[u],A.tone()[t],A.sheet[t])
def setup(spp):
 s=bpy.context.scene;s.render.engine='CYCLES';c=s.cycles;c.samples=spp;c.use_adaptive_sampling=False;c.use_denoising=False;c.device='CPU' if CPU else 'GPU';s.render.threads_mode='FIXED';s.render.threads=6
 if not CPU:
  p=bpy.context.preferences.addons['cycles'].preferences;p.compute_device_type='OPTIX';p.get_devices()
  for d in p.devices:d.use=d.type=='OPTIX'
 b=s.render.bake;b.use_clear=True;b.margin=0;b.target='IMAGE_TEXTURES';b.use_selected_to_active=False;w=s.world or bpy.data.worlds.new('w');s.world=w
def target(img,o):
 for m in o.data.materials:
  t=m.node_tree;n=t.nodes.get('to') or t.nodes.new('ShaderNodeTexImage');n.name='to';n.image=img
  for x in t.nodes:x.select=False
  n.select=True;t.nodes.active=n
def lay(o,s,q=None,pick=None):
 "UV map to: the wanted sheet, or a quarter of it, fills the picture; all else lies outside"
 me=o.data;n=len(me.polygons);u=np.empty(6*n,np.float32);me.uv_layers['sheet'].data.foreach_get('uv',u);u=u.reshape(n,3,2);on=np.empty(n,np.int32);me.attributes['on'].data.foreach_get('value',on)
 if q is not None:u=u*2-[q%2,q//2]
 u=np.where(((on==s) if pick is None else (on==s)&pick)[:,None,None],u,np.array([[-9.,-9.],[-9.,-8.999],[-8.999,-9.]])[None]);l=me.uv_layers.get('to') or me.uv_layers.new(name='to');l=me.uv_layers['to'];l.data.foreach_set('uv',u.astype(np.float32).ravel());me.uv_layers.active=l;l.active_render=True
def run(o,img,file,over=None):
 for x in bpy.context.scene.objects:x.select_set(x==o)
 bpy.context.view_layer.objects.active=o;target(img,o);bpy.ops.object.bake(type='EMIT',margin=0,use_clear=True,uv_layer='to');b=np.empty(R*R*4,np.float32);img.pixels.foreach_get(b);b=b.reshape(R,R,4)[...,:3]
 if over is not None:                               # only a part was baked: it goes over what is there. True: this picture tells which points
  over=b[...,2]>.2 if over is True else over;a=np.load(file).astype(np.float32);a[over]=b[over];b=a
 np.save(file+'.new.npy',b.astype(np.float16));os.replace(file+'.new.npy',file);q=b.any(2);say(os.path.basename(file),'filled %.4f, mean %s'%(q.mean(),b[q].mean(0).round(3).tolist() if q.any() else ''));return over
def surface(m):
 t=m.node_tree;o=next(x for x in t.nodes if x.type=='OUTPUT_MATERIAL');return t,o,o.inputs[0].links[0].from_node if o.inputs[0].links else None
def shine(m,sock):
 "the material only shines, with what the socket says"
 t,o,_=surface(m);e=t.nodes.get('shine') or t.nodes.new('ShaderNodeEmission');e.name='shine'
 if isinstance(sock,bpy.types.NodeSocket):t.links.new(sock,e.inputs[0])
 else:
  for l in list(e.inputs[0].links):t.links.remove(l)
  e.inputs[0].default_value=(*sock,1)
 t.links.new(e.outputs[0],o.inputs[0])
def reach(m):
 for x in m.node_tree.nodes:
  if x.type=='AMBIENT_OCCLUSION':return x.inputs['Distance'].default_value
 return .12
def opened(mode,s):
 bpy.ops.wm.open_mainfile(filepath=SP+'uv/%s.blend'%mode);setup(int(os.environ.get('SPP','8')));say('open',mode,s);img=bpy.data.images.new('to',R,R,alpha=True,float_buffer=True,is_data=True);reaches={m.name:reach(m) for m in bpy.data.materials if m.use_nodes}
 for m in list(bpy.data.materials):
  if not m.use_nodes:continue
  d=reaches[m.name];t=m.node_tree;t.nodes.clear();o=t.nodes.new('ShaderNodeOutputMaterial');c=t.nodes.new('ShaderNodeCombineColor');c.inputs[2].default_value=1.
  for i,r in enumerate((.5,d)):a=t.nodes.new('ShaderNodeAmbientOcclusion');a.samples=16;a.inputs['Distance'].default_value=r;t.links.new(a.outputs['AO'],c.inputs[i])
  e=t.nodes.new('ShaderNodeEmission');t.links.new(c.outputs[0],e.inputs[0]);t.links.new(e.outputs[0],o.inputs[0])
 for nm in('main','bolts'):o=bpy.data.objects[nm];lay(o,s);run(o,img,BK+'open_%s_%d_%s.npy'%(mode,s,nm))
 np.save(BK+'open_%s_%d_prints.npy'%(mode,s),np.zeros(1,np.float16))   # they lie on the skin and are as open as it is; the file says that this scene is done
def look(s,q,spp=4,who=('main','extra'),what=('base','rest','normal'),pick=None):
 bpy.ops.wm.open_mainfile(filepath=SP+'uv/apart.blend');setup(int(os.environ.get('SPP',spp)));say('look',s,q);img=bpy.data.images.new('to',R,R,alpha=True,float_buffer=True,is_data=True);made=[]
 for nm in who:
  o=bpy.data.objects[nm];lay(o,s,q,pick);f=BK+'own_%d_%s.npy'%(s,nm);p=bpy.data.images.new('own '+nm,R,R,alpha=False,float_buffer=True,is_data=True);a=np.load(f).astype(np.float32);b=np.ones((R,R,4),np.float32);b[...,:3]=a[...,None];p.pixels.foreach_set(b.ravel());p.update();del a,b
  # what a look asks of its surroundings was measured with everything in place
  for i,m in enumerate(o.data.materials):
   m=m.copy();o.data.materials[i]=m;t=m.node_tree
   for x in [x for x in t.nodes if x.type=='AMBIENT_OCCLUSION']:
    u=t.nodes.new('ShaderNodeUVMap');u.uv_map='sheet';g=t.nodes.new('ShaderNodeTexImage');g.image=p;g.extension='EXTEND';t.links.new(u.outputs[0],g.inputs[0]);r=t.nodes.new('ShaderNodeSeparateColor');t.links.new(g.outputs[0],r.inputs[0])
    for l in list(x.outputs['AO'].links):t.links.new(r.outputs[0],l.to_socket)
   made.append((m,surface(m)[2]))
 def each(f):
  for m,b in made:
   if b is None:continue
   if b.type=='BSDF_PRINCIPLED':shine(m,f(m,b,lambda k:b.inputs[k].links[0].from_socket if b.inputs[k].links else b.inputs[k].default_value))
   elif b.type=='EMISSION' and b.name!='shine':v=b.inputs[0].default_value;shine(m,f(m,None,None) if f.__name__!='base' else tuple(.85*x for x in v[:3]))
 def base(m,b,g):v=g('Base Color');return v if isinstance(v,bpy.types.NodeSocket) else tuple(v[:3])
 def rest(m,b,g):
  flat=1. if m.name.startswith(('stencil','cab white')) else .5      # paint on the skin, not a thing of its own
  if b is None:return(.45,0.,flat)
  c=m.node_tree.nodes.new('ShaderNodeCombineColor');c.inputs[2].default_value=flat
  if m.name.startswith('ember'):                     # the slits do not glow evenly: how much, from .25 to 1, goes with them (see make in sheets.py)
   for x in m.node_tree.nodes:
    if x.type=='MAP_RANGE' and abs(x.inputs['To Min'].default_value-.25)<1e-6 and abs(x.inputs['To Max'].default_value-1.)<1e-6:v=m.node_tree.nodes.new('ShaderNodeMath');v.operation='MULTIPLY_ADD';m.node_tree.links.new(x.outputs[0],v.inputs[0]);v.inputs[1].default_value=.75;v.inputs[2].default_value=.25;m.node_tree.links.new(v.outputs[0],c.inputs[2])
  for i,k in enumerate(('Roughness','Metallic')):
   v=g(k)
   if isinstance(v,bpy.types.NodeSocket):m.node_tree.links.new(v,c.inputs[i])
   else:c.inputs[i].default_value=v
  return c.outputs[0]
 def normal(m,b,g):
  t=m.node_tree
  if b is not None and b.inputs['Normal'].links:v=b.inputs['Normal'].links[0].from_socket
  else:v=t.nodes.new('ShaderNodeNewGeometry').outputs['Normal']
  k=t.nodes.new('ShaderNodeVectorMath');k.operation='MULTIPLY_ADD';t.links.new(v,k.inputs[0]);k.inputs[1].default_value=(.5,.5,.5);k.inputs[2].default_value=(.5,.5,.5);return k.outputs[0]
 if pick is not None:
  each(rest);m=run(bpy.data.objects['main'],img,BK+'look_%d_%d_main_rest.npy'%(s,q),True);each(base);run(bpy.data.objects['main'],img,BK+'look_%d_%d_main_base.npy'%(s,q),m);return
 for f in [f for f in(base,rest,normal) if f.__name__ in what]:
  each(f)
  for nm in who:run(bpy.data.objects[nm],img,BK+'look_%d_%d_%s_%s.npy'%(s,q,nm,f.__name__))
if arg[0]=='prep':prep(*[x for x in arg[1:] if x!='cpu'])
elif arg[0]=='open':
 # what else is missing goes with it while there is time in this turn
 L=[(arg[1],int(arg[2]))];L+=[x for x in(('whole',1),('bare',1),('whole',2),('bare',2)) if x!=L[0]]
 for i,(m,s) in enumerate(L):
  if i==0 or time.time()-T0<95 and not CPU and not os.path.exists(BK+'open_%s_%d_prints.npy'%(m,s)):opened(m,s)
elif arg[0]=='look':
 # one after the other what is missing, as long as there is time in this turn; two of these at once do not take the same
 def mine(s,q):
  f=BK+'claim_%d_%d'%(s,q)
  if os.path.exists(BK+'look_%d_%d_extra_normal.npy'%(s,q)) or not os.path.exists(BK+'own_%d_extra.npy'%s) or os.path.exists(f) and time.time()-os.path.getmtime(f)<(1500 if os.path.getsize(f) else 200):return False
  open(f,'w').write('cpu' if CPU else '');return True   # the processor takes its time
 L=[(int(arg[1]),int(arg[2]))] if len(arg)>2 else [(s,q) for s in(1,2) for q in range(4)];each=0.
 for s,q in L:
  if (CPU or time.time()-T0+each<150) and mine(s,q):t=time.time();look(s,q);each=time.time()-t
elif arg[0]=='fine':
 # colour, roughness and metal once more with six times the samples: worn edges are drawn by chance, and with few samples they are grainy from the seat. fine_* says what is done
 # near: only what is seen from the seat, and the slits that glow, a sixth of the work; near_* says what is done. charts=799,801: only these charts, done or not
 each=0.;near='near' in arg;some=next((x[7:].split(',') for x in arg if x.startswith('charts=')),None);pick=None;L=[(s,q) for s in(2,1) for q in range(4)]
 if near or some:
  from atlas import Atlas;A=Atlas();m=np.nonzero(A.main)[0];c=np.zeros(A.chart.max()+1,bool)
  if some:c[[int(x) for x in some]]=True;pick=c[A.chart[m]];U=A.uv[m][pick];L=sorted({(int(s),2*int(v>.5)+int(u>.5)) for s,t in zip(A.sheet[m][pick],U) for u,v in t})
  else:Z=np.load(SP+'uv/ahead.npz');b=(~A.fine)&(A.chart>=0);c[A.chart[b&(sum(Z[k] for k in Z.files)>0)]]=True;pick=c[A.chart[m]]|np.array([l.startswith('ember') for l in A.looks])[A.K[m]]
 for s,q in L:
  f=BK+'fine_%d_%d'%(s,q);n=BK+'near_%d_%d'%(s,q);g=BK+'claim_fine_%d_%d'%(s,q)
  if not some and (os.path.exists(f) or near and os.path.exists(n)) or os.path.exists(g) and time.time()-os.path.getmtime(g)<(1500 if os.path.getsize(g) else 200) or not CPU and time.time()-T0+each>150:continue
  open(g,'w').write('cpu' if CPU else '');t=time.time();look(s,q,24,('main',),('base','rest'),pick);some or open(n if near else f,'w').write('24');os.remove(g);each=time.time()-t
