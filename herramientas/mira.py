import bpy,sys; from mathutils import Vector as Vec
a=sys.argv[sys.argv.index('--')+1:]; S=bpy.context.scene
for o in S.objects:
    if o.name.startswith('publico'): o.hide_render=True
    if o.type=='LIGHT': o.hide_render=False
    if o.type=='MESH':
        c=o.data.color_attributes.get('horno'); print(o.name,len(o.data.vertices),sum(len(p.vertices)-2 for p in o.data.polygons),[round(v,2) for v in o.dimensions])
import os; B=os.path.dirname(bpy.data.filepath)+'/tex/'
for n,t in(('piedra','piedra'),('losas','losas')):
    m=bpy.data.materials[n]; x=m.node_tree.nodes.new('ShaderNodeTexImage'); x.image=bpy.data.images.load(B+t+'_color.webp'); m.node_tree.links.new(x.outputs[0],m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
p,t=[Vec((float(v[0]),-float(v[2]),float(v[1]))) for v in (a[1].split(','),a[2].split(','))]; c=bpy.data.cameras.new('c'); c.sensor_fit='VERTICAL'; c.angle=float(a[3])*3.14159/180; o=bpy.data.objects.new('c',c); S.collection.objects.link(o); o.location=p; o.rotation_euler=(t-p).to_track_quat('-Z','Y').to_euler(); S.camera=o
S.render.resolution_x,S.render.resolution_y=1280,720; S.render.resolution_percentage=100; S.cycles.samples=48; S.cycles.use_denoising=True; S.cycles.denoiser='OPENIMAGEDENOISE'; S.cycles.device='CPU'; S.view_settings.exposure=1.2; S.render.filepath=a[0]; S.render.image_settings.file_format='PNG'; bpy.ops.render.render(write_still=True)
