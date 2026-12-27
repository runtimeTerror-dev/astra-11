# Light and lenses. The disk of ASTRA stands low on the left: a wide band, white-gold; far from it dark orange; everything else blue-black.
import bpy,math
from mathutils import Vector,Matrix
from looks import Net
rad=math.pi/180
def world(key=(-1.,-.10,.20),power=1.,back=(.010,.0125,.018),warm=1.):
 w=bpy.data.worlds.new('sky');bpy.context.scene.world=w;w.use_nodes=True;t=w.node_tree;t.nodes.clear();n=Net.__new__(Net);n.t=t;n.out=t.nodes.new('ShaderNodeOutputWorld')
 K=Vector(key).normalized();UU=Vector((-K.y,K.x,0)).normalized();UU=(UU+Vector((0,0,.22))).normalized();UU=(UU-K*UU.dot(K)).normalized();VV=K.cross(UU)
 if VV.z<0:VV=-VV
 d=n.new('TexCoord').outputs['Generated'];dot=lambda v:(lambda q:(n.put(q.inputs[0],d),setattr(q.inputs[1],'default_value',v),q.outputs['Value'])[-1])(n.new('VectorMath',operation='DOT_PRODUCT'))
 a=dot(UU);b=dot(VV);f=dot(K);c=n.new('CombineXYZ');n.put(c.inputs[0],n.mul(a,1.3));n.put(c.inputs[1],n.mul(b,15.));s=n.noise(c.outputs[0],1.6,7,.62,.5)
 q=n.add(n.math('POWER',n.math('ABSOLUTE',n.mul(a,1/.78)),2.6),n.math('POWER',n.math('ABSOLUTE',n.mul(b,1/.155)),2.0));m=n.mul(n.math('EXPONENT',n.mul(q,-1.)),n.span(f,-.02,.30,(0,1),True))
 h=n.mul(m,n.span(s,.28,.72,(.25,1.35)));col=n.ramp(h,[(0,(0,0,0)),(.10,(.22,.055,.012)),(.35,(.95,.42,.12)),(.7,(1.,.74,.42)),(1.,(1.,.90,.72))])
 # the other side: a weak glow like that of lava, low
 g=dot(Vector((-K.x,-K.y*.4+.2,-.22)).normalized());o=n.mul(n.math('POWER',n.math('MAXIMUM',g,0.),5.),.16);z=dot(Vector((0,0,1)));sky=n.ramp(n.span(z,-1,1),[(0,(.010,.007,.006)),(.46,(.022,.015,.012)),(.54,(.013,.019,.034)),(1,(.010,.017,.036))])
 tot=n.mix(1.,n.mix(1.,n.mix(1.,col,(17.*power*warm,17.*power*warm,17.*power*warm),'MULTIPLY'),sky,'ADD'),n.mix(1.,n.ramp(o,[(0,(0,0,0)),(1,(1.,.30,.07))]),(1.,1.,1.),'MULTIPLY'),'ADD')
 for l in tot.node.inputs:pass
 bg=n.new('Background');n.put(bg.inputs[0],tot);bg.inputs[1].default_value=1.
 # what the lens sees: a quiet dark, lighter toward the disk
 lp=n.new('LightPath');e=n.span(f,-.4,1.,(0,1),True);cam=n.mix(e,back,(back[0]*2.4,back[1]*1.75,back[2]*1.15));cam=n.mix(n.span(z,-.6,.35),n.mix(1.,cam,(.45,.45,.45),'MULTIPLY'),cam)
 b2=n.new('Background');n.put(b2.inputs[0],cam);mx=n.new('MixShader');t.links.new(lp.outputs['Is Camera Ray'],mx.inputs[0]);t.links.new(bg.outputs[0],mx.inputs[1]);t.links.new(b2.outputs[0],mx.inputs[2]);t.links.new(mx.outputs[0],n.out.inputs[0]);w.cycles.sampling_method='MANUAL';w.cycles.sample_map_resolution=1024;return w
def lamp(name,at,to,size,power,col,shape='RECTANGLE',spread=180):
 l=bpy.data.lights.new(name,'AREA');l.shape=shape;l.size,l.size_y=size;l.energy=power;l.color=col;l.spread=spread*rad;o=bpy.data.objects.new(name,l);bpy.context.scene.collection.objects.link(o);d=Vector(to)-Vector(at);o.matrix_world=Matrix.Translation(at)@d.to_track_quat('-Z','Y').to_matrix().to_4x4();o.visible_camera=False;return o
def lights(k=1.,key=(-1.,-.10,.20)):
 K=Vector(key).normalized()
 lamp('key',K*26+Vector((0,0,1)),(0,0,0),(13,3.6),9500*k,(1.,.80,.55));lamp('rim',(11,7,9),(0,0,0),(7,3),900*k,(.50,.68,1.));lamp('rim aft',(5,-15,10),(0,-1,0),(6,4),420*k,(.45,.62,1.))
def floor(z=-1.95):
 import bmesh
 me=bpy.data.meshes.new('floor');me.from_pydata([(-70,-70,z),(70,-70,z),(70,70,z),(-70,70,z)],[],[(0,1,2,3)]);n=Net('floor');v=n.coord();a=n.noise(v,.9,8,.6,.3);b=n.noise(v,14,6,.6)
 n.bsdf(color=n.mix(n.span(a,.3,.7),(.008,.0085,.010),(.020,.020,.021)),rough=n.add(n.span(a,.35,.65,(.13,.42)),n.span(b,.3,.7,(-.03,.05))),normal=n.bump(n.add(a,n.mul(b,.10)),.35,.05));me.materials.append(n.m);o=bpy.data.objects.new('floor',me);bpy.context.scene.collection.objects.link(o);return o
# name: place, target or pitch, field of view (upright), wings open, lit, floor
VIEWS={'chase':((0,-13.5,3.1),.098,65),'chase_near':((0,-13.5,3.1),(0,0,-.15),29),'front34':((7.4,11.6,2.3),(0,.35,.05),29),'front34_high':((8.0,10.5,5.6),(0,.2,0),29),'rear34_low':((6.6,-11.2,-1.3),(.1,-.7,.05),31),'rear34':((7.6,-11.5,4.4),(0,-.6,0),28),'side':((19,.10,.30),(0,.05,.05),24),'top':((0,.05,21),(0,.06,0),35),'front':((0,20,.5),(0,0,.05),21),'behind':((0,-20,.4),(0,0,.05),21),
 'nozzles_close':((1.15,-8.9,2.35),(1.25,-3.9,.55),36),'cockpit_close':((2.55,4.9,2.15),(.05,2.35,.62),34),'wing_root_close':((-.9,-5.6,3.5),(1.35,-1.6,.55),36),'intake_close':((3.9,5.4,2.6),(1.9,1.4,1.2),32),'slab_close':((5.9,-5.4,3.6),(3.5,-1.3,1.55),34)}
def camera(name,W=1600,H=900,view=None):
 at,to,fov=view or VIEWS[name];c=bpy.data.cameras.new(name);c.sensor_fit='VERTICAL';c.angle=fov*rad;c.clip_end=400;c.clip_start=.05;o=bpy.data.objects.new(name,c);bpy.context.scene.collection.objects.link(o);p=Vector(at)
 if isinstance(to,(int,float)):F=Vector((0,math.cos(to),math.sin(to)));up=Vector((0,0,1))
 else:F=(Vector(to)-p).normalized();up=Vector((0,1,0)) if abs(F.z)>.95 else Vector((0,0,1))
 R=F.cross(up).normalized();U=R.cross(F);o.matrix_world=Matrix.Translation(p)@Matrix((R,U,-F)).transposed().to_4x4();bpy.context.scene.camera=o;return o
def setup(W=1600,H=900,samples=64,engine='CYCLES',exposure=0.,cpu=False):
 s=bpy.context.scene;s.render.threads_mode='FIXED';s.render.threads=6;s.render.resolution_x=W;s.render.resolution_y=H;s.render.resolution_percentage=100;s.render.engine=engine;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=exposure
 if engine=='CYCLES':
  p=bpy.context.preferences.addons['cycles'].preferences;p.compute_device_type='OPTIX';p.get_devices()
  for d in p.devices:d.use=d.type=='OPTIX'
  c=s.cycles;c.device='CPU' if cpu else 'GPU';c.samples=samples;c.use_adaptive_sampling=True;c.adaptive_threshold=.02;c.use_denoising=True;c.denoiser='OPENIMAGEDENOISE'
  try:c.denoising_use_gpu=not cpu
  except Exception:pass
  c.max_bounces=7;c.diffuse_bounces=3;c.glossy_bounces=4;c.transmission_bounces=6;c.transparent_max_bounces=16;c.sample_clamp_indirect=6.;c.caustics_reflective=False;c.caustics_refractive=False;s.render.use_persistent_data=True
def shoot(path,quality=92):
 s=bpy.context.scene;s.render.image_settings.file_format='JPEG' if path.endswith('jpg') else 'PNG';s.render.image_settings.quality=quality;s.render.filepath=path;bpy.ops.render.render(write_still=True)
