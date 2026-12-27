"""Reimport the exported GLB, measure it, and photograph it under studio lights.
blender -b -t 8 -P studio.py -- width samples front back ..."""
import bpy,sys,os,json,math
from mathutils import Vector
from math import *
from pathlib import Path
base=Path(__file__).resolve().parent
os.chdir(base)
out=base/'finalshots';out.mkdir(exist_ok=True)
args=sys.argv[sys.argv.index('--')+1:]
width,ns=map(int,args[:2])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(base/'KCR144_Y01.glb'),merge_vertices=False)
bpy.context.view_layer.update()
parts=[o for o in bpy.context.scene.objects if o.type=='MESH']
V=Vector
P=[o.matrix_world@v.co for o in parts for v in o.data.vertices]
def ext(pts):return [[round(a,5) for a in map(f,zip(*pts))] for f in (min,max)]
info=dict(bounds=ext(P),components=len(parts),triangles=sum(len(o.data.polygons) for o in parts),groups={o.name:ext([o.matrix_world@v.co for v in o.data.vertices]) for o in parts})
print('GLB',info['bounds'],info['triangles'],flush=True)
(out/'reimport.json').write_text(json.dumps(info,indent=1,ensure_ascii=False))
s=bpy.context.scene;s.render.engine='CYCLES'
s.cycles.samples=ns;s.cycles.max_bounces=2;s.cycles.diffuse_bounces=1;s.cycles.glossy_bounces=1;s.cycles.transparent_max_bounces=9
s.cycles.use_denoising=False;s.cycles.use_adaptive_sampling=False;s.cycles.sample_clamp_indirect=3
s.render.use_persistent_data=True
s.render.image_settings.file_format='PNG';s.render.resolution_percentage=100
s.view_settings.view_transform='AgX';s.view_settings.look='AgX - High Contrast';s.view_settings.exposure=0
world=bpy.data.worlds.new('Dome');s.world=world;world.use_nodes=True
bg=world.node_tree.nodes.get('Background');bg.inputs[0].default_value=(.84,.895,1,1);bg.inputs[1].default_value=.57
# For the ray tracer, translate alpha-blended glass to a deterministic
# transparent component plus the skylight reflection. No mesh changes.
for m in bpy.data.materials:
 if not m.use_nodes:continue
 m.cycles.emission_sampling='NONE'
 if not m.name.startswith(('Glass  |  smoked','Glass  |  windscreen')):continue
 t=m.node_tree;N=t.nodes;L=t.links
 outnode=next(n for n in N if n.type=='OUTPUT_MATERIAL')
 a=N.new('ShaderNodeBsdfTransparent');b=N.new('ShaderNodeEmission')
 side='smoked' in m.name
 a.inputs['Color'].default_value=(.566,.62,.656,1) if side else (.588,.649,.678,1)
 b.inputs['Color'].default_value=(.024,.029,.04,1) if side else (.014,.019,.022,1)
 fr=N.new('ShaderNodeFresnel');fr.inputs[0].default_value=1.44
 mul=N.new('ShaderNodeMath');mul.operation='MULTIPLY_ADD';mul.inputs[1].default_value=3.42;mul.inputs[2].default_value=.51
 L.new(fr.outputs[0],mul.inputs[0]);L.new(mul.outputs[0],b.inputs[1])
 add=N.new('ShaderNodeAddShader');L.new(a.outputs[0],add.inputs[0]);L.new(b.outputs[0],add.inputs[1]);L.new(add.outputs[0],outnode.inputs[0])
# Studio surface and large softboxes
bpy.ops.mesh.primitive_plane_add(size=1200,location=(0,0,-.033))
plane=bpy.context.object;mat=bpy.data.materials.new('Studio');mat.use_nodes=True
bs=mat.node_tree.nodes.get('Principled BSDF');bs.inputs[0].default_value=(.53,.592,.678,1);bs.inputs['Roughness'].default_value=.64
plane.data.materials.append(mat)
def aim(o,t):o.rotation_euler=(V(t)-o.location).to_track_quat('-Z','Y').to_euler()
def softbox(name,p,target,power,a,b,c):
 data=bpy.data.lights.new(name,'AREA');ob=bpy.data.objects.new(name,data);s.collection.objects.link(ob)
 ob.location=p;aim(ob,target);data.shape='RECTANGLE';data.energy=power;data.size=a;data.size_y=b;data.color=c
softbox('Softbox A',(8.6,4.7,10.8),(0,0,1.6),2090,13,4,(1,.949,.887))
softbox('Softbox B',(-5,-3.2,8.4),(-1,0,2.2),1480,12,3,(.81,.891,1))
softbox('Front strip',(14,-4,5.8),(4,0,1.9),881,6,1.5,(.915,.967,1))
softbox('Rear strip',(-10,3,5),(-5,0,1.8),630,5,2,(1,.95,.9))
softbox('Car lighting',(-1.1,0,3.044),(-1.1,0,1.305),243,1.29,18,(1,.908,.801))
softbox('Side strip',(4.9,7.0,2.67),(0,0,1.6),396,8,3,(.93,.95,1))
softbox('Nose fill',(16,2.9,2.1),(10.9,0,2.5),216,3.7,3,(1,.986,.956))
cam=bpy.data.objects.new('Review',bpy.data.cameras.new('Review'));s.collection.objects.link(cam);s.camera=cam
cam.data.clip_end=500;cam.data.clip_start=.018
views={'front':(20.1,13.6,3.5),'back':(-23,-16,5.1),'door':(0,30,0),'driver':(0,-30,0),'head':(30,0,0),'tail':(-30,0,0),'roof':(0,0,30),'visor':(6.4,3.75,1.05),'hub':(1.67,5,.72),'detail':(3.5,-1.7,.41),'interior':(-5,-.017,.0),'inlet':(1.35,5.21,.42)}
production=width==0
for code in args[2:]:
 if production:
  width,s.cycles.samples=dict(front=(1820,8),back=(1520,5),visor=(1330,7),interior=(1340,7),inlet=(1110,5),detail=(960,4),hub=(1040,5),head=(1220,5),tail=(1220,4)).get(code,(1290,4))
 iso=code in ['NE','NW','SW','SE']
 perspective=code in ['front','back','visor','hub','detail','interior','inlet']
 zoom=code in ['visor','hub','detail','interior','inlet']
 vec=V((1 if code[0]=='S' else -1,1 if code[1]=='W' else -1,sqrt(2/3)))*12 if iso else V(views[code])
 target=V(dict(visor=(11.136,.0,2.084),hub=(8.015,1.14,.698),detail=(11.864,.0,1.017),interior=(5.664,-.19,2.125),inlet=(-.195,1.287,2.067)).get(code,(0,0,1.952)))
 cam.location=target+vec;aim(cam,target)
 if code=='roof':cam.rotation_euler=(0,0,pi)
 s.render.resolution_x=round(width*(.7 if code in ["head","tail"] else (1.27 if code in ["door","driver","roof"] else 1)))
 ratio=1.37 if iso else ((1.51 if code in ['hub','interior','inlet'] else 1.06) if zoom else (2.26 if perspective else (.912 if code in ['head','tail'] else (6.45 if code=='roof' else 5.03))))
 s.render.resolution_y=round(s.render.resolution_x/ratio)
 cam.data.sensor_fit='HORIZONTAL';cam.data.shift_x=0;cam.data.shift_y=0
 cam.data.type='PERSP' if perspective else 'ORTHO'
 bpy.context.view_layer.update()
 view=cam.matrix_world.inverted()
 pts=[view@p for p in P]
 def us(p):return (p.x/-p.z,p.y/-p.z) if perspective else (p.x,p.y)
 xx,yy=zip(*(us(p) for p in pts))
 span=max(max(xx)-min(xx),(max(yy)-min(yy))*ratio)
 frame=span*(1.106 if perspective else 1.077)
 if perspective:cam.data.lens=cam.data.sensor_width/frame
 else:cam.data.ortho_scale=frame
 cam.data.shift_x=(max(xx)+min(xx))*.5/frame
 cam.data.shift_y=(max(yy)+min(yy))*.5/frame
 if zoom:cam.data.lens=dict(interior=15.7,visor=51,hub=44,inlet=46,detail=35)[code];cam.data.shift_x=0;cam.data.shift_y=0
 for obj in parts:
  if obj.name.startswith('Door_L_'):
   obj.location.x=11.885-[4.48,12.08,19.68][int(obj.name[7])-1]+(1 if obj.name.endswith('F') else -1)*(.354+(.705 if code=='inlet' else 0))
 s.render.filepath=str(out/(code+'.png'))
 bpy.ops.render.render(write_still=True)

