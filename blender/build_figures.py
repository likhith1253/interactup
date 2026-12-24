"""Models the crowd figures. Vertex colour: R = garment mask, G = tone (skin/hair), B = occlusion.
Run: python blender/build_figures.py <out_dir>"""
import bpy, math, sys, os
from mathutils import Vector
OUT = sys.argv[1]
bpy.ops.wm.read_factory_settings(use_empty=True)

def part(kind, mask, tone, rings, seg=8):
    """Loft: rings = [(centre, rx, ry, axis)]; capped at both ends."""
    V, F = [], []
    for c, rx, ry, ax in rings:
        ax = Vector(ax).normalized(); u = Vector((1,0,0)); u = (u - ax*u.dot(ax)).normalized(); w = ax.cross(u)
        for j in range(seg):
            a = 2*math.pi*j/seg; V.append(Vector(c) + u*rx*math.cos(a) + w*ry*math.sin(a))
    n = len(rings)
    for i in range(n-1):
        for j in range(seg): F.append((i*seg+j, i*seg+(j+1)%seg, (i+1)*seg+(j+1)%seg, (i+1)*seg+j))
    F.append(tuple(reversed(range(seg)))); F.append(tuple((n-1)*seg+j for j in range(seg)))
    return V, F, mask, tone

Z = (0,0,1)
def tube(pts, radii, mask, tone, seg=6):
    rings = []
    for i, p in enumerate(pts):
        a, b = Vector(pts[max(0,i-1)]), Vector(pts[min(len(pts)-1,i+1)]); rings.append((p, radii[i], radii[i], b-a))
    return part('t', mask, tone, rings, seg)
def ball(c, r, mask, tone, seg=8, sy=1.0, sz=1.15, n=6):
    return part('b', mask, tone, [((c[0],c[1],c[2]-r*sz*math.cos(t)), r*math.sin(t), r*sy*math.sin(t), Z) for t in [.25+(math.pi-.5)*i/(n-1) for i in range(n)]], seg)

SKIN, HAIR = .62, .06
def head(x, y, z, bun=False, veil=False, seg=8):
    p = [ball((x,y,z), .115, 0, SKIN, seg), ball((x,y+.028,z+.035), .122, 0, HAIR, seg)]
    if bun: p.append(ball((x,y+.15,z+.03), .055, 0, HAIR, 6, n=4))
    if veil: p.append(ball((x,y+.045,z+.03), .145, 1, 0, seg)); 
    p.append(tube([(x,y,z-.2),(x,y,z-.08)], [.05,.045], 0, SKIN)); return p

def standing(robe=.62, arms='down', seg=8, **k):          # faces -Y
    p = [part('torso',1,0,[((0,0,robe),.17,.125,Z),((0,0,.95),.15,.11,Z),((0,0,1.18),.185,.115,Z),((0,0,1.36),.19,.1,Z),((0,0,1.43),.09,.07,Z)],seg)]
    if robe < .3: p[0] = part('sari',1,0,[((0,0,.03),.235,.2,Z),((0,0,.5),.19,.16,Z),((0,0,.95),.145,.11,Z),((0,0,1.2),.175,.115,Z),((0,0,1.36),.18,.1,Z),((0,0,1.43),.09,.07,Z)],seg)
    else:
        for s in (-1,1): p.append(tube([(s*.085,0,.02),(s*.09,0,.35),(s*.08,0,.7)],[.055,.065,.08],0,.85))
    for s in (-1,1):
        if arms == 'up' and s > 0: P=[(.18,0,1.36),(.33,-.05,1.55),(.36,-.08,1.86)]
        elif arms == 'up': P=[(-.18,0,1.36),(-.33,-.05,1.13),(-.40,-.30,1.24)]
        elif arms == 'clap': P=[(s*.18,0,1.35),(s*.26,-.12,1.1),(s*.04,-.3,1.2)]
        else: P=[(s*.19,0,1.35),(s*.24,.02,1.08),(s*.21,-.05,.82)]
        p.append(tube(P,[.06,.05,.04],1,0)); e=Vector(P[-1]); p.append(ball(tuple(e),.045,0,SKIN,6,n=4))
    return p + head(0,-.01,1.63,seg=seg,**k)

def seated(lean=0, arms='lap', **k):                       # sits at z=0 (seat), feet one step below
    y=lean
    p=[part('torso',1,0,[((0,0,.02),.2,.17,Z),((0,y*.3,.25),.16,.12,Z),((0,y*.7,.48),.185,.115,Z),((0,y,.62),.185,.1,Z),((0,y,.69),.09,.07,Z)])]
    for s in (-1,1):
        p.append(tube([(s*.1,.02,.1),(s*.13,-.42,.14),(s*.12,-.44,-.28)],[.1,.075,.05],1 if k.get('veil') else 0,.8))
        if arms=='up': P=[(s*.18,y,.6),(s*.32,y-.04,.85),(s*.27,y-.08,1.12)]
        elif arms=='clap': P=[(s*.18,y,.6),(s*.25,y-.16,.4),(s*.03,y-.32,.52)]
        else: P=[(s*.18,y,.6),(s*.25,y-.1,.35),(s*.1,-.33,.24)]
        p.append(tube(P,[.058,.048,.038],1,0)); p.append(ball(P[-1],.043,0,SKIN,6,n=4))
    return p+head(0,y-.02,.89,**k)

figs = {'sit_a': seated(), 'sit_b': seated(-.07,'clap',bun=True), 'sit_c': seated(.02,'lap',veil=True),
        'stand_a': standing(), 'stand_b': standing(.05,'clap',veil=True), 'speaker': standing(.5,'up',seg=14)}
for name, parts in figs.items():
    V,F,C=[],[],[]
    for v,f,m,t in parts:
        o=len(V); V+=v; F+=[tuple(i+o for i in q) for q in f]; C+=[(m,t)]*len(v)
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V],[],F); me.validate()
    zs=[v.z for v in V]; lo,hi=min(zs),max(zs)
    ca=me.color_attributes.new('Color','FLOAT_COLOR','POINT')
    for i,(m,t) in enumerate(C): ca.data[i].color=(m,t,.45+.55*((V[i].z-lo)/(hi-lo))**.7,1)
    for p in me.polygons: p.use_smooth=len(p.vertices)<6
    ob=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(ob); ob.select_set(True)
    print(name,sum(len(p.vertices)-2 for p in me.polygons))
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,'models/figures-raw.glb'),export_yup=True,export_vertex_color='ACTIVE',export_materials='NONE',export_normals=True)
