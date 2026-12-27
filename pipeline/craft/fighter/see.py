# Who sees which triangle while the craft is whole: b.sh see.py [file.blend]. Writes uv/see.npz: for each view group the points of picture that fell on each triangle (numbering of dump.py).
import sys,math,os,time,numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from shape import *
import kit,looks,stage,cabin,model
a=sys.argv[sys.argv.index('--')+1:];F=a[0] if a else model.BLEND;bpy.ops.wm.open_mainfile(filepath=F);S=bpy.context.scene;t0=time.time()
n=0;show=[]
for o in bpy.data.objects:
 if o.type!='MESH':continue
 if not(o.get('kind') or 'of' in o or o.get('fine')) or o.name.endswith(' backs'):o.hide_render=True;continue   # the second faces come after the layout (lay.py)
 m=len(o.data.polygons);at=o.data.attributes.new('tri','FLOAT','FACE');at.data.foreach_set('value',np.arange(n+1,n+m+1,dtype=np.float32));n+=m;o.hide_render=bool(o.get('fine') or 'over' in o or 'of' in o)
for m in bpy.data.materials:
 if not m.use_nodes:continue
 t=m.node_tree;t.nodes.clear();O=t.nodes.new('ShaderNodeOutputMaterial')
 if m.name=='glass':q=t.nodes.new('ShaderNodeBsdfTransparent')
 else:q=t.nodes.new('ShaderNodeEmission');b=t.nodes.new('ShaderNodeAttribute');b.attribute_name='tri';t.links.new(b.outputs['Fac'],q.inputs[1]);q.inputs[0].default_value=(1,1,1,1)
 t.links.new(q.outputs[0],O.inputs[0])
w=bpy.data.worlds.new('black');w.use_nodes=True;w.node_tree.nodes['Background'].inputs[1].default_value=0.;S.world=w
stage.setup(1600,1600,1,cpu=True);c=S.cycles;c.use_denoising=False;c.use_adaptive_sampling=False;c.sample_clamp_indirect=0.;c.pixel_filter_type='BOX';c.filter_width=.01;c.max_bounces=0;c.transparent_max_bounces=8;S.render.threads_mode='FIXED';S.render.threads=6
S.render.image_settings.file_format='OPEN_EXR';S.render.image_settings.color_depth='32';S.render.image_settings.color_mode='RGB';TMP=HERE+'uv/see.exr'
G={}
def shot(group,at,to,fov,W=1600,H=1600,weight=1.):
 S.render.resolution_x=W;S.render.resolution_y=H;cam=stage.camera('c',view=(tuple(map(float,at)),to,fov));cam.data.clip_start=.02;S.render.filepath=TMP;bpy.ops.render.render(write_still=True)
 im=bpy.data.images.load(TMP);x=np.empty(W*H*im.channels,np.float32);im.pixels.foreach_get(x);x=x.reshape(-1,im.channels)[:,0];bpy.data.images.remove(im);bpy.data.objects.remove(cam)
 i=np.round(x).astype(np.int64);ok=(i>0)&(i<=n)&(np.abs(x-i)<.01);g=G.setdefault(group,np.zeros(n+1,np.float32));g+=np.bincount(i[ok],minlength=n+1)
def ball(k):
 i=np.arange(k)+.5;z=1-2*i/k;f=i*2.39996323;r=np.sqrt(1-z*z);return np.stack([r*np.cos(f),r*np.sin(f),z],1)
def round_(k,R=8.):
 for d in ball(k):shot('low' if d[2]<-.35 else 'high' if d[2]>.2 else 'level',d*R+A(0,1.2,0),(0,1.2,0) if abs(d[2])<.9 else (0,1.21,0),78)
def chase():
 for x,y,z in((0,-15.5,3.4),(-3.5,-15,3.),(3.5,-15,3.),(0,-15.3,5.5),(0,-15.5,1.6)):shot('chase',(x,y,z),.098 if z<4 else -.12+.0,62,2560,1600)
 for x,y,z in((0,-6.0,1.55),(-1.6,-6.2,1.5),(1.6,-6.2,1.5),(0,-8.5,2.4)):shot('chase',(x,y,z),(0,0,.1),70,2560,1600)
def seat(k):
 for o in bpy.data.objects:
  if o.get('pilot'):o.hide_render=k
model.pose(0);chase();round_(44)
for s in(-1,1):
 for z in(1,-1):
  for d in((0,-3.2,.5),(.8,-3.,-.3),(-.7,-2.6,.2)):p=A(s*1.35,-4.4,z*.9);shot('level',p+A(*d),tuple(p+A(0,1.5,0)),60)     # into the nozzles
  p=A(s*1.35,.5,z*.9);shot('level',p+A(s*.6,3.2,.3*z),tuple(p),50)                                                      # and the intakes
print('open %.0f s'%(time.time()-t0),flush=True)
model.pose(0,1.,0.);shot('chase',(0,-8.5,2.4),(0,0,.1),70,2560,1600);model.pose(0,0.,1.);chase();round_(12)
print('petals %.0f s'%(time.time()-t0),flush=True)
model.pose(1);round_(20);shot('chase',(0,-15.5,3.4),.098,62,2560,1600);model.pose(.5);round_(12);print('shut %.0f s'%(time.time()-t0),flush=True)
model.pose(0);seat(True);E=A(*cabin.EYE)
shot('seat',E,0.,74,2560,1600);shot('seat',E,-.42,74,2560,1600)
for i,(x,z) in enumerate(((-.05,0),(.05,0),(0,.05),(0,-.04))):shot('seat',E+A(x,0,z),-.15,74,2560,1600)
for d in((-1,.35,-.2),(1,.35,-.2),(-1,-.1,-.7),(1,-.1,-.7),(0,.5,1),(0,.35,-1)):shot('seat',E,tuple(E+A(*d)),84,2560,1600)
np.savez_compressed(HERE+'uv/see.npz',**{k:v[1:] for k,v in G.items()});print('%.0f s'%(time.time()-t0),{k:int((v>0).sum()) for k,v in G.items()},'of',n)
