# What the pilot sees: b.sh ahead.py. Writes uv/ahead.npz: points of picture that fell on each triangle, straight ahead, a little lower, with the head turned, and from the raised seat of the page (numbering of dump.py). As see.py, only for the seat and finer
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
S.render.image_settings.file_format='OPEN_EXR';S.render.image_settings.color_depth='32';S.render.image_settings.color_mode='RGB';TMP=HERE+'uv/ahead.exr'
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
model.pose(0);seat(True);E=A(*cabin.EYE)
shot('ahead',E,0.,74,2560,1600);shot('seat',E,-.42,74,2560,1600)
for i,(x,z) in enumerate(((-.05,0),(.05,0),(0,.05),(0,-.04))):shot('seat',E+A(x,0,z),-.15,74,2560,1600)
for k,(d,f) in enumerate((((-.75,-.43,-.32),74),((.75,-.43,-.32),74))):shot('side',E,tuple(E+A(*d)),f,2560,1600)
# the page sets the pilot higher, to see the nose over the hood: 7 cm up, 4 cm back, a lens of 72 degrees and wider at speed, screens up to 21:9. Only for baking what is seen with more rays (bake.py fine near)
for t in(0.,-.1,.1,-.42):shot('raised',E+A(0,-.04,.07),t,84,3200,1350)
for x,z in((-.04,.07),(.04,.07),(0,.09)):shot('raised',E+A(x,-.04,z),-.1,80,3200,1350)
np.savez_compressed(HERE+'uv/ahead.npz',**{k:v[1:] for k,v in G.items()});print('%.0f s'%(time.time()-t0),{k:int((v>0).sum()) for k,v in G.items()},'of',n)
