import bpy, math, sys
from mathutils import Vector, Matrix
EXP=.05
VIEW=('AgX','AgX - Punchy')
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(name,color,rough=.45,metal=0,trans=0,coat=0,emit=0,sss=0):
    m=bpy.data.materials.new(name); m.use_nodes=True
    b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    h=color.lstrip('#'); c=[(int(h[i:i+2],16)/255) for i in (0,2,4)]; c=[x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c]
    b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    b.inputs['Transmission Weight'].default_value=trans; b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.08
    if emit: b.inputs['Emission Color'].default_value=(*c,1); b.inputs['Emission Strength'].default_value=emit
    return m
def fin(o,m,smooth=True,bevel=0,sub=0):
    if o.data.materials: o.data.materials[0]=m
    else: o.data.materials.append(m)
    if bevel:
        b=o.modifiers.new('b','BEVEL'); b.width=bevel; b.segments=5; b.limit_method='ANGLE'; b.angle_limit=.6
    if sub: s=o.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=sub
    if smooth and hasattr(o.data,'polygons'):
        for p in o.data.polygons: p.use_smooth=True
        w=o.modifiers.new('w','WEIGHTED_NORMAL') if bevel else None
    return o
def obj(name,verts,faces):
    me=bpy.data.meshes.new(name); me.from_pydata(verts,[],faces); me.update(); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); return o
def smoothp(pts,n=6):
    """Catmull-Rom through points; repeat a point to keep a corner."""
    out=[]
    for i in range(len(pts)-1):
        p0=pts[max(i-1,0)];p1=pts[i];p2=pts[i+1];p3=pts[min(i+2,len(pts)-1)]
        if p1==p2: continue
        for k in range(n):
            t=k/n; out.append(tuple(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3) for a,b,c,d in zip(p0,p1,p2,p3)))
    out.append(pts[-1]); return out
def lathe(profile,m,seg=72,loc=(0,0,0),rot=(0,0,0),scale=1,smooth=0,bevel=0):
    p=smoothp(profile,smooth) if smooth else profile
    v=[];f=[]
    for r,z in p:
        for s in range(seg):
            a=2*math.pi*s/seg; v.append((max(r,1e-4)*math.cos(a),max(r,1e-4)*math.sin(a),z))
    for i in range(len(p)-1):
        for s in range(seg):
            a=i*seg+s;b=i*seg+(s+1)%seg; f.append((a,b,b+seg,a+seg))
    o=obj('lathe',v,f); o.location=loc; o.rotation_euler=rot; o.scale=(scale,)*3; return fin(o,m,bevel=bevel)
def cyl(r,h,m,loc=(0,0,0),rot=(0,0,0),bevel=.02,r2=None,seg=72):
    r2=r if r2 is None else r2; b=min(bevel,h/2.01,min(x for x in (r,r2))/1.01)
    pr=[(0,-h/2)]+[(r-b+b*math.sin(t*math.pi/10),-h/2+b-b*math.cos(t*math.pi/10)) for t in range(6)]+[(r2-b+b*math.cos(t*math.pi/10),h/2-b+b*math.sin(t*math.pi/10)) for t in range(6)]+[(0,h/2)]
    return lathe(pr,m,seg,loc,rot)
def box(sx,sy,sz,m,loc=(0,0,0),rot=(0,0,0),bevel=.05):
    x,y,z=sx/2,sy/2,sz/2
    o=obj('box',[(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)],[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)])
    o.location=loc;o.rotation_euler=rot
    return fin(o,m,bevel=bevel)
def ball(r,m,loc=(0,0,0),scale=(1,1,1)):
    o=lathe([(r*math.sin(math.pi*i/40),-r*math.cos(math.pi*i/40)) for i in range(41)],m,64,loc); o.scale=scale; return o
def tube(pts,r,m,closed=False,smooth=10,loc=(0,0,0),rot=(0,0,0),taper=None):
    c=bpy.data.curves.new('t','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=8; c.use_fill_caps=True
    p=smoothp(pts,smooth) if smooth else pts
    s=c.splines.new('POLY'); s.points.add(len(p)-1)
    for i,(q,d) in enumerate(zip(p,s.points)): d.co=(*q,1); d.radius=taper(i/(len(p)-1)) if taper else 1
    s.use_cyclic_u=closed; s.use_smooth=True
    o=bpy.data.objects.new('t',c); bpy.context.collection.objects.link(o); o.data.materials.append(m); o.location=loc;o.rotation_euler=rot; return o
def torus(R,r,m,loc=(0,0,0),rot=(0,0,0)): return tube([(R*math.cos(2*math.pi*i/72),R*math.sin(2*math.pi*i/72),0) for i in range(72)],r,m,True,0,loc,rot)
def group(objs,loc=(0,0,0),rot=(0,0,0),scale=1):
    e=bpy.data.objects.new('g',None); bpy.context.collection.objects.link(e)
    for o in objs:
        if o.parent is None: o.parent=e
    e.location=loc;e.rotation_euler=rot;e.scale=(scale,)*3; return e
def light(loc,size,power,target=(0,0,.8),color=(1,1,1)):
    l=bpy.data.lights.new('l','AREA'); l.size=size; l.energy=power; l.color=color; o=bpy.data.objects.new('l',l); bpy.context.collection.objects.link(o); o.location=loc
    o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
def camera(loc,target,lens=70):
    c=bpy.data.cameras.new('c'); c.lens=lens; o=bpy.data.objects.new('c',c); bpy.context.collection.objects.link(o); o.location=loc
    o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); bpy.context.scene.camera=o; return o
def world(v=.9,color=(1,1,1)):
    w=bpy.data.worlds.new('w'); bpy.context.scene.world=w; w.use_nodes=True; b=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND'); b.inputs[0].default_value=(*color,1); b.inputs[1].default_value=v
def render(path,w,h,samples=64,clear=True):
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.device='CPU'; s.cycles.samples=samples; s.cycles.use_denoising=True; s.render.resolution_x=w; s.render.resolution_y=h; s.render.resolution_percentage=100
    s.render.film_transparent=clear; s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA' if clear else 'RGB'; s.render.filepath=path
    s.view_settings.view_transform,s.view_settings.look=VIEW; s.view_settings.exposure=EXP
    s.render.threads_mode='FIXED'; s.render.threads=int(__import__('os').environ.get('T','4'))
    bpy.ops.render.render(write_still=True)
