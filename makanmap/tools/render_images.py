# Regenerates public/images. Needs Python 3.13 and: pip install bpy
# Usage: python tools/render_images.py 100 32
import bpy, sys, math, random
from mathutils import Vector
W,H=1600,1000
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=int(SAMP); s.cycles.use_denoising=True
    s.cycles.max_bounces=6; s.cycles.device='CPU'; s.render.resolution_x=W; s.render.resolution_y=H
    s.render.resolution_percentage=PCT; s.view_settings.view_transform='AgX'
    try: s.view_settings.look='AgX - Medium High Contrast'
    except Exception as e: print(e)
    s.render.image_settings.file_format='JPEG'; s.render.image_settings.quality=88
    return s
M={}
def mat(n,c,rough=.6,metal=0,emit=None,es=0,trans=0,noise=0,scale=8,wood=False):
    k=n
    if k in M: return M[k]
    m=bpy.data.materials.new(n); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if trans: b.inputs['Transmission Weight'].default_value=trans
    if emit: b.inputs['Emission Color'].default_value=(*emit,1); b.inputs['Emission Strength'].default_value=es
    if noise:
        t=nt.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=scale; t.inputs['Detail'].default_value=8
        co=nt.nodes.new('ShaderNodeTexCoord'); mp=nt.nodes.new('ShaderNodeMapping'); 
        if wood: mp.inputs['Scale'].default_value=(8,8,.6)
        nt.links.new(co.outputs['Object'],mp.inputs[0]); nt.links.new(mp.outputs[0],t.inputs['Vector'])
        r=nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.3; r.color_ramp.elements[1].position=.7
        r.color_ramp.elements[0].color=(*[x*(1-noise) for x in c],1); r.color_ramp.elements[1].color=(*[min(1,x*(1+noise*.6)) for x in c],1)
        nt.links.new(t.outputs[0],r.inputs[0]); nt.links.new(r.outputs[0],b.inputs['Base Color'])
        bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.15; nt.links.new(t.outputs[0],bp.inputs['Height']); nt.links.new(bp.outputs[0],b.inputs['Normal'])
    M[k]=m; return m
def box(x,y,z,w,d,h,m,bev=0):
    """x,y = min corner"""
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x+w/2,y+d/2,z+h/2)); o=bpy.context.object; o.scale=(w,d,h)
    bpy.ops.object.transform_apply(location=False,scale=True)
    o.data.materials.append(m)
    if bev:
        q=o.modifiers.new('b','BEVEL'); q.width=bev; q.segments=3
    return o
def mats(pal):
    M.clear()
    wall={'white':(.8,.77,.7),'sand':(.62,.5,.36),'grey':(.34,.34,.33),'brick':(.22,.075,.04)}[pal]
    mat('wall',wall,.8,noise=.06,scale=3); mat('stone',(.3,.27,.23),.85,noise=.45,scale=5)
    mat('wood',(.3,.14,.06),.5,noise=.4,scale=3,wood=True); mat('dark',(.02,.022,.022),.4,.5)
    mat('conc',(.45,.44,.41),.8,noise=.12,scale=2); mat('pave',(.42,.39,.34),.7,noise=.15,scale=2)
    mat('grass',(.05,.12,.025),.95,noise=.5,scale=1.5); mat('leaf',(.04,.1,.03),.8,noise=.5,scale=4); mat('trunk',(.05,.03,.02),.9)
    mat('glass',(.75,.85,.85),.02,trans=1); mat('water',(.02,.2,.24),.03,noise=.2,scale=1.5)
    mat('glow',(1,.8,.55),1,emit=(1,.45,.14),es=GLOW); mat('curtain',(.8,.72,.6),.9)
    mat('lamp',(1,.8,.5),1,emit=(1,.66,.32),es=14)
GLOW=3
def window(x,y,z,w,h,n):
    """facing -y at plane y"""
    box(x,y+.12,z,w,.02,h,M['glass'])
    for i in range(n+1): box(x+i*w/n-.035,y+.02,z,.07,.16,h,M['dark'])
    box(x,y+.02,z,w,.16,.07,M['dark']); box(x,y+.02,z+h-.07,w,.16,.07,M['dark'])
    # lit room behind
    box(x,y+3.2,z,w,.05,h,M['glow']); box(x,y+.4,z-.02,w,2.8,.02,M['wood'])
    for k in (0,1): box(x+(w-.5 if k else 0),y+.3,z,.5,.08,h,M['curtain'])
    if w>3:
        box(x+w*.3,y+2.4,z,w*.32,.6,.75,M['dark']); box(x+w*.72,y+2.9,z,.7,.25,h*.7,M['wood']); box(x+w*.35,y+3.1,z+1.3,w*.2,.06,.8,M['stone'])
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.16,location=(x+w*.45,y+1.8,z+h-.7)); bpy.context.object.data.materials.append(M['lamp'])
def sidewindow(x,y,z,d,h,n):
    box(x-.12,y,z,.02,d,h,M['glass'])
    for i in range(n+1): box(x-.16,y+i*d/n-.035,z,.16,.07,h,M['dark'])
    box(x-3.2,y,z,.05,d,h,M['glow'])
def vol(x,y,z,w,d,h,m,wins=(),t=.3):
    """front wall with openings: wins=(offset,width,sill,height,mullions)"""
    box(x,y+d-t,z,w,t,h,m); box(x,y,z,t,d-t,h,m); box(x+w-t,y,z,t,d-t,h,m); box(x,y,z+h,w,d,.3,M['conc']); box(x,y,z-.02,w,d,.05,M['conc'])
    cur=t
    for (o,ww,s,hh,n) in wins:
        if o>cur: box(x+cur,y,z,o-cur,t,h,m)
        if s>0: box(x+o,y,z,ww,t,s,m)
        if s+hh<h: box(x+o,y,z+s+hh,ww,t,h-s-hh,m)
        window(x+o,y,z+s,ww,hh,n); cur=o+ww
    if cur<w-t: box(x+cur,y,z,w-t-cur,t,h,m)
def tree(x,y,h,r,seed):
    R=random.Random(seed); bpy.ops.mesh.primitive_cylinder_add(radius=.12*r,depth=h*.6,location=(x,y,h*.3)); bpy.context.object.data.materials.append(M['trunk'])
    import bmesh
    me=bpy.data.meshes.new('l'); v=[];f=[]
    for i in range(5200):
        # leaves scattered in clumps
        c=R.randrange(9); RR=random.Random(seed*100+c); cx,cy,cz=RR.uniform(-.55,.55)*r,RR.uniform(-.55,.55)*r,h*.72+RR.uniform(-.35,.5)*r
        a,b=R.uniform(0,6.28),math.acos(R.uniform(-1,1)); q=r*.62*(R.random()**.3)
        p=Vector((cx+q*math.sin(b)*math.cos(a),cy+q*math.sin(b)*math.sin(a),cz+q*math.cos(b)*.8))
        u=Vector((R.uniform(-1,1),R.uniform(-1,1),R.uniform(-1,1))).normalized()*.13; w=u.cross(Vector((R.random(),R.random(),R.random()))).normalized()*.08
        k=len(v); v+= [p-u,p+w,p+u,p-w]; f.append((k,k+1,k+2,k+3))
    me.from_pydata(v,[],f); o=bpy.data.objects.new('l',me); o.location=(x,y,0); bpy.context.collection.objects.link(o); me.materials.append(M['leaf'])
def shrub(x,y,w,d,h,seed):
    R=random.Random(seed); v=[];f=[]
    for i in range(int(900*w*max(d,.6))):
        p=Vector((R.uniform(0,w),R.uniform(0,d),h*R.random()**.5)); u=Vector((R.uniform(-1,1),R.uniform(-1,1),R.uniform(-1,1))).normalized()*.07; q=u.orthogonal().normalized()*.045
        k=len(v); v+=[p-u,p+q,p+u,p-q]; f.append((k,k+1,k+2,k+3))
    me=bpy.data.meshes.new('s'); me.from_pydata(v,[],f); o=bpy.data.objects.new('s',me); o.location=(x,y,0); bpy.context.collection.objects.link(o); me.materials.append(M['leaf'])
def hills(seed):
    from mathutils import noise
    mat('hill',(.05,.075,.06),1,noise=.4,scale=.05)
    for layer,(dist,hh) in enumerate(((190,24),(300,52))):
        v=[];f=[];n=160
        for i in range(n):
            x=-420+i*840/(n-1); t=hh*(.55+.6*noise.fractal((x*.012+seed*3,layer*9,0),.9,2.1,6)); v+=[(x,dist,-2),(x,dist+60,max(4,t))]
            if i: k=2*i; f.append((k-2,k,k+1,k-1))
        me=bpy.data.meshes.new('h'); me.from_pydata(v,[],f); o=bpy.data.objects.new('h',me); bpy.context.collection.objects.link(o); me.materials.append(M['hill'])
    box(-500,60,-.35,1000,300,.2,M['grass']); box(-500,-60,-.35,440,130,.2,M['grass']); box(60,-60,-.35,440,130,.2,M['grass'])
def world(s,elev,rot,strength,exp=0):
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; nt=w.node_tree; bg=nt.nodes['Background']
    t=nt.nodes.new('ShaderNodeTexSky')
    for k in ('MULTIPLE_SCATTERING','NISHITA'):
        try: t.sky_type=k; break
        except Exception: pass
    t.sun_elevation=math.radians(elev); t.sun_rotation=math.radians(rot); t.sun_disc=elev>3
    nt.links.new(t.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=strength; s.view_settings.exposure=exp
def cam(s,loc,to,lens=28,shift=0):
    c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); bpy.context.collection.objects.link(o); o.location=loc
    o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); c.lens=lens; c.shift_y=shift; s.camera=o
def site(pool=True,seed=1):
    box(-60,-60,-.3,120,120,.25,M['grass']); box(-12,-9.5,-.1,30,9.6,.12,M['pave'])
    for i in range(-12,18,2): box(i,-9.5,.021,.03,9.6,.003,M['dark'])
    if pool:
        box(-10,-8,.0,11,4.2,.06,M['conc']); box(-9.7,-7.7,.03,10.4,3.6,.05,M['water'])
    box(-22,14,0,50,.3,2.6,M['stone'])
    R=random.Random(seed)
    for i in range(15): tree(-46+i*6.5+R.uniform(-2,2),17+R.uniform(0,9),R.uniform(7,11),R.uniform(2.8,4.4),seed*50+i)
    hills(seed); shrub(-22,13,50,.8,1.5,seed+7)
    tree(-13.5,1,6,2,seed+900); tree(19,-2,6.5,2.1,seed+901)
    shrub(-12,-.9,7,.8,.8,seed); shrub(11,-.9,6,.8,.7,seed+1)
def villa(v,pal,pool=True):
    mats(pal); site(pool,v+3); m=M['wall']
    if v%3==0:
        vol(-8,0,0,17,10,3.4,M['stone'],[(1,7,0,3,4),(9.4,1.4,0,2.8,1),(12,4,.6,2.2,2)])
        vol(-10,-2,3.7,13,11,3.3,m,[(1,8.5,.2,2.8,5)]); vol(3,1,3.7,7,8,3,M['wood'],[(1.5,3.5,.4,2.2,2)])
        for i in range(9): box(1.2+i*.2,-2.1,3.75,.07,.12,3.2,M['wood'])
        box(-10.4,-2.6,7,14,12,.28,M['conc']); box(-9.6,-1.6,0,.28,.28,3.7,M['dark'])
    elif v%3==1:
        vol(-9,0,0,9,10,3.4,m,[(.8,7,0,3.0,4)]); vol(0,-1.5,0,3,11,7.4,M['stone'],[(.6,1.7,0,2.9,1)]); vol(3,0,0,8,10,3.4,m,[(1,5.8,.0,3,3)])
        vol(-9,-1.2,3.7,9,11,3.2,m,[(1,6.5,.3,2.6,3)]); vol(3,1.5,3.7,8,8,3.2,M['wood'],[(1,5.5,.0,2.8,3)])
        box(3,0,3.7,8,.03,1,M['glass']); box(3,-.02,4.68,8,.07,.06,M['dark']); box(-9.5,-1.8,6.95,10,12,.3,M['conc'])
    else:
        vol(-10,0,0,20,9,3.6,m,[(1,5,0,3.1,3),(7,2,0,3.1,1),(10,8.5,0,3.1,5)])
        for i in range(6): box(-10+i*4-.1,-2.6,0,.3,.3,3.6,m)
        box(-10.8,-3,3.6,22,3.3,.35,M['conc']); vol(-6,1,3.95,13,8,3.2,M['stone'],[(1,4.5,.3,2.6,3),(7,5,.3,2.6,3)]); box(-6.6,.3,7.15,14.4,9,.3,M['conc'])
    for x in (-6,-2,5,8): 
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.11,location=(x,-.35,2.9)); bpy.context.object.data.materials.append(M['lamp'])
def tower(v,pal):
    mats(pal); site(False,v+20); n=13 if v==0 else 9
    R=random.Random(v); ox=-9 if v==0 else -11; w=18 if v==0 else 22
    vol(ox-2,-1,0,w+4,14,4.5,M['stone'],[(1.5,w-.5,0,4,9)])
    for f in range(n):
        z=4.8+f*3.3
        box(ox,0,z,w,12,.3,M['conc']); bays=5
        for b in range(bays):
            bw=w/bays; x=ox+b*bw; rec=1.4 if (b+f*v)%2==0 else 0
            box(x,rec,z+.3,.25,3,3,M['wall']); box(x+bw*.72,rec,z+.3,bw*.28,.2,3,M['wood'] if (b+f)%3==0 else M['wall'])
            box(x+.25,rec+.1,z+.3,bw*.72-.25,.02,3,M['glass']); box(x+bw*.36,rec+.02,z+.3,.06,.12,3,M['dark'])
            if R.random()<.62: box(x+.25,rec+2.6,z+.3,bw*.72-.25,.05,3,M['glow'])
            else: box(x+.25,rec+1.2,z+.3,bw*.72-.25,.05,3,M['curtain'])
            if rec: box(x+.1,.05,z+.3,bw-.1,.03,1.05,M['glass']); box(x+.1,.03,z+1.35,bw-.1,.06,.05,M['dark'])
        box(ox,11.8,z,w,.2,3.3,M['wall']); box(ox+w-.2,0,z,.2,12,3.3,M['wall']); box(ox,1.5,z,.2,10.5,3.3,M['wall'])
    box(ox-.4,-.4,4.8+n*3.3,w+.8,12.8,1,M['conc'])
def room(kind,pal):
    mats('white'); w,d,h=9,7,3.1
    mat('floor',(.36,.2,.1) if kind!='kitchen' else (.55,.52,.47),.3,noise=.25,scale=2,wood=False); mat('fab',{'living':(.55,.5,.42),'bed':(.7,.66,.6),'kitchen':(.05,.12,.09)}[kind],.95,noise=.1,scale=30)
    mat('green',(.02,.09,.06),.9,noise=.1,scale=30); mat('brass',(.6,.4,.15),.25,1); mat('marble',(.8,.78,.74),.15,noise=.12,scale=1.5); mat('rug',(.5,.44,.36),1,noise=.2,scale=25)
    box(0,0,-.1,w,d,.1,M['floor']); box(0,0,h,w,d,.1,M['wall']); box(w,0,0,.2,d,h,M['wall']); box(0,-.2,0,w,.2,h,M['wall'])
    box(-.2,0,0,.2,1,h,M['wall']); box(-.2,6.4,0,.2,.6,h,M['wall'])
    for i in range(5): box(-.1,1+i*1.35-.03,0,.06,.06,h,M['dark'])
    box(-.09,1,0,.02,5.4,h,M['glass'])
    for y in (1,5.9): 
        for k in range(5): box(.12+.05*(k%2),y+k*.1-.0,0,.05,.09,h,M['curtain'])
    box(-40,-40,-.6,39.9,90,.3,M['grass']); 
    for i in range(4): tree(-9-i*2,-2+i*4,6,2.4,70+i)
    feat=M['wood'] if kind!='kitchen' else M['wall']
    box(0,d,0,w,.2,h,M['wall'])
    if kind=='living':
        for i in range(44): box(4.6+i*.1,d-.05,0,.055,.05,h,feat)
        box(2.2,2,0.005,4.6,3.2,.02,M['rug'])
        box(2.6,5.0,.12,3.8,1,.34,M['fab'],.06); box(2.6,5.8,.12,3.8,.25,.8,M['fab'],.08)
        for i in range(3): box(2.75+i*1.2,5.45,.46,1.1,.3,.45,M['fab' if i!=1 else 'green'],.09)
        for x in (2.45,6.35): box(x,5,.12,.22,1.05,.55,M['fab'],.07)
        box(3.6,3,.0,1.7,.9,.36,M['marble'],.03); box(4.0,3.3,.36,.35,.25,.05,M['green']); 
        for x in (6.9,): box(x,2.6,.15,.95,.95,.3,M['green'],.08); box(x+.72,2.6,.15,.25,.95,.75,M['green'],.08)
        box(1.3,d-.06,1.2,1.5,.04,1.2,M['dark']); box(1.36,d-.08,1.26,1.38,.03,1.08,M['stone'])
        lx=(7.3,6.2)
    elif kind=='bed':
        for i in range(6): box(1.8+i*.95,d-.12,.0,.9,.12,1.7,M['fab'],.04)
        box(3.2,3.9,.1,2.6,2.9,.3,M['wood'],.03); box(3.25,3.9,.4,2.5,2.85,.3,M['marble'],.1); box(3.2,3.85,.5,2.6,1.7,.26,M['green'],.1)
        for x in (3.4,4.6): box(x,6.1,.7,1,.5,.25,M['curtain'],.1); 
        for x in (2.3,6): box(x,6.2,.1,.7,.55,.5,M['wood'],.02); bpy.ops.mesh.primitive_cylinder_add(radius=.17,depth=.32,location=(x+.35,6.45,.95)); bpy.context.object.data.materials.append(M['lamp'])
        box(2,2.6,.005,5,2.6,.02,M['rug']); lx=None
    else:
        mat('cab',(.03,.1,.075),.45)
        box(1.5,d-.65,0,7.5,.65,.88,M['cab']); box(1.5,d-.68,.88,7.5,.68,.05,M['marble']); box(1.5,d-.06,.93,7.5,.06,.9,M['marble'])
        for i in range(10): box(1.5+i*.75,d-.665,.05,.012,.02,.8,M['dark'])
        box(1.5,d-.4,1.95,7.5,.4,.9,M['wood']); box(1.6,d-.38,1.92,7.2,.05,.02,M['lamp'])
        box(2.6,3.2,0,3.8,1.1,.9,M['marble'],.02)
        for i in range(3): 
            bpy.ops.mesh.primitive_cylinder_add(radius=.2,depth=.06,location=(3.3+i*1.15,2.8,.68)); bpy.context.object.data.materials.append(M['wood'])
            bpy.ops.mesh.primitive_cylinder_add(radius=.025,depth=.66,location=(3.3+i*1.15,2.8,.33)); bpy.context.object.data.materials.append(M['brass'])
            bpy.ops.mesh.primitive_uv_sphere_add(radius=.14,location=(3.3+i*1.15,3.75,2.0)); bpy.context.object.data.materials.append(M['lamp'])
            box(3.295+i*1.15,3.745,2.1,.01,.01,1,M['brass'])
        lx=None
    if lx:
        bpy.ops.mesh.primitive_cylinder_add(radius=.2,depth=.35,location=(*lx,1.6)); bpy.context.object.data.materials.append(M['lamp'])
        bpy.ops.mesh.primitive_cylinder_add(radius=.015,depth=1.5,location=(*lx,.75)); bpy.context.object.data.materials.append(M['brass'])
    l=bpy.data.lights.new('a','AREA'); l.energy=120; l.size=4; l.color=(1,.9,.78); o=bpy.data.objects.new('a',l); o.location=(5,3,3.05); bpy.context.collection.objects.link(o)
J={
 'hero-villa':lambda s:(villa(0,'white'),world(s,2.2,250,.35,0),cam(s,(-13,-20,2.1),(0,2,3.6),27,.03)),
 'hero-court':lambda s:(villa(2,'sand'),world(s,9,235,.13,0),cam(s,(12,-21,2),(-1,2,3.6),27,.03)),
 'hero-tower':lambda s:(tower(0,'white'),world(s,1.5,250,.4,0),cam(s,(-34,-52,4),(6,4,19),25)),
 'villa-brick':lambda s:(villa(1,'brick',False),world(s,24,215,.1,0),cam(s,(11,-18,1.8),(0,2,3.6),27,.03)),
 'villa-grey':lambda s:(villa(1,'grey'),world(s,3,240,.3,0),cam(s,(-14,-17,2),(0,2,3.4),27,.03)),
 'villa-white':lambda s:(villa(2,'white'),world(s,32,140,.09,0),cam(s,(-12,-19,1.9),(1,2,3.6),27,.03)),
 'villa-sand':lambda s:(villa(0,'sand',False),world(s,14,225,.11,0),cam(s,(11,-19,1.9),(-1,2,3.6),27,.03)),
 'tower-grey':lambda s:(tower(1,'grey'),world(s,20,215,.1,0),cam(s,(28,-44,3),(-2,4,14),26)),
 'tower-sand':lambda s:(tower(1,'sand'),world(s,2.5,245,.35,0),cam(s,(-32,-40,5),(1,4,14),26)),
 'interior-living':lambda s:(room('living',0),world(s,22,95,.12,.6),cam(s,(7.6,.5,1.45),(2.6,6,1.15),20)),
 'interior-bedroom':lambda s:(room('bed',0),world(s,16,95,.12,.6),cam(s,(7.8,.6,1.5),(3.2,6,1.0),21)),
 'interior-kitchen':lambda s:(room('kitchen',0),world(s,28,95,.12,.6),cam(s,(7.9,.5,1.5),(3.2,6,1.2),20)),
}
a=sys.argv; PCT=int(a[1]); SAMP=a[2]; names=a[3:] or list(J)
for n in names:
    s=reset(); GLOW=1.5 if n in('hero-villa','hero-tower','villa-grey','tower-sand') else .35
    J[n](s); s.render.filepath=f'public/images/{n}.jpg'; bpy.ops.render.render(write_still=True); print('DONE',n,flush=True)
