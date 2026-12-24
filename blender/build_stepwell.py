"""Models the InteractUp stepwell + figures, bakes light, exports GLB.
Run:  python blender/build_stepwell.py <out_dir> [bake_size] [samples]     (pip install bpy numpy)
Lightmap channels: R = open sky, G = sun bounce (indirect only), B = lamps.
World units are metres, Blender Z-up; the GLB is Y-up. Palace side is Blender +Y (three.js -Z).
"""
import bpy, bmesh, math, random, sys, os
import numpy as np

OUT = sys.argv[1]; SIZE = int(sys.argv[2]) if len(sys.argv) > 2 else 2048
SAMPLES = int(sys.argv[3]) if len(sys.argv) > 3 else 48
random.seed(7)
N, H, R0, STEP = 9, 2.4, 7.0, 2.7        # levels, riser height, pool half-size, terrace depth
TOP = N * H
R = [R0 + i * STEP for i in range(N + 1)]

PINK = (0.80, 0.26, 0.22); ROSE = (0.86, 0.36, 0.30); DEEP = (0.60, 0.13, 0.16)
CREAM = (0.96, 0.82, 0.66); TEAL = (0.02, 0.24, 0.26); GOLD = (0.95, 0.50, 0.06); LAMP = (1, .6, .2)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

class Builder:
    def __init__(s): s.v = []; s.f = []; s.c = []; s.m = []; s.map = {}
    def vert(s, p):
        k = (round(p[0], 4), round(p[1], 4), round(p[2], 4))
        if k not in s.map: s.map[k] = len(s.v); s.v.append(k)
        return s.map[k]
    def face(s, pts, col, mat=0):
        ids = [s.vert(p) for p in pts]
        if len(set(ids)) < 3: return
        s.f.append(ids); s.c.append(col); s.m.append(mat)
    def box(s, a, b, col, T, skip=''):
        (x0, y0, z0), (x1, y1, z1) = a, b
        q = {'d': [(x0,y0,z0),(x0,y1,z0),(x1,y1,z0),(x1,y0,z0)], 'u': [(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)],
             'f': [(x0,y0,z0),(x1,y0,z0),(x1,y0,z1),(x0,y0,z1)], 'b': [(x1,y1,z0),(x0,y1,z0),(x0,y1,z1),(x1,y1,z1)],
             'l': [(x0,y1,z0),(x0,y0,z0),(x0,y0,z1),(x0,y1,z1)], 'r': [(x1,y0,z0),(x1,y1,z0),(x1,y1,z1),(x1,y0,z1)]}
        for k, p in q.items():
            if k not in skip: s.face([T(*i) for i in p], col)

B = Builder()

def side(k):
    """Local frame: x along the wall, y outward from the pool, z up. k=0 is the palace side (+Y)."""
    c, s = [(1, 0), (0, -1), (-1, 0), (0, 1)][k]
    return lambda x, y, z: (c * x + s * y, -s * x + c * y, z)

def jitter(col, a=.07):
    d = 1 + random.uniform(-a, a); return tuple(min(1, c * d) for c in col)

def stair_unit(T, cx, r, z0, w, d, n=7):
    """Double flight that climbs from both ends to a landing, flush with the terrace above."""
    h = H / n; tw = .62; dx = (w - tw) / 2 / n; band = .085
    col = jitter(PINK); tread = jitter(ROSE, .04)
    for sgn in (-1, 1):
        for k in range(n):                       # columns, outside -> landing
            xa = cx + sgn * (w / 2 - k * dx); xb = cx + sgn * (w / 2 - (k + 1) * dx)
            z = z0 + (k + 1) * h; y0 = r - d
            def q(*p):
                p = [T(*i) for i in p]; return p if sgn < 0 else p[::-1]
            B.face(q((xa,y0,z0),(xb,y0,z0),(xb,y0,z-band),(xa,y0,z-band)), col)
            B.face(q((xa,y0,z-band),(xb,y0,z-band),(xb,y0,z),(xa,y0,z)), CREAM)
            B.face(q((xa,y0,z),(xb,y0,z),(xb,r,z),(xa,r,z)), tread)
            B.face(q((xa,r,z-h),(xa,y0,z-h),(xa,y0,z),(xa,r,z)), col)
    x0, x1, y0, z = cx - tw/2, cx + tw/2, r - d, z0 + H
    B.face([T(x0,y0,z0),T(x1,y0,z0),T(x1,y0,z-band),T(x0,y0,z-band)], col)
    B.face([T(x0,y0,z-band),T(x1,y0,z-band),T(x1,y0,z),T(x0,y0,z)], CREAM)
    B.face([T(x0,y0,z),T(x1,y0,z),T(x1,r,z),T(x0,r,z)], tread)

lamps = []
def arch_bay(T, cx, r, z0, w, h, depth=1.5, ow=.68, lamp=True):
    """Wall bay with a cusped pointed arch opening onto a lit recess."""
    half = w / 2; o = w * ow / 2; spring = z0 + h * .46; apex = z0 + h * .86; seg = 10
    pts = []
    for i in range(seg + 1):                      # right springing -> apex
        t = i / seg; a = t * math.pi / 2
        x = o * math.cos(a) ** .82 if t < 1 else 0
        zz = spring + (apex - spring) * (math.sin(a) ** 1.25)
        cusp = 1 - .07 * abs(math.sin(t * math.pi * 3))
        pts.append((x * cusp, zz))
    col = jitter(ROSE, .05); top = z0 + h
    for sgn in (-1, 1):
        def F(p, c):
            p = [T(*i) for i in p]; B.face(p if sgn > 0 else p[::-1], c)
        prev = (o, z0)
        F([(cx+sgn*o,r,z0),(cx+sgn*half,r,z0),(cx+sgn*half,r,spring),(cx+sgn*pts[0][0],r,spring)], col)
        F([(cx+sgn*o,r+depth,z0),(cx+sgn*o,r,z0),(cx+sgn*pts[0][0],r,spring),(cx+sgn*pts[0][0],r+depth,spring)], CREAM)
        for a, b in zip(pts, pts[1:]):
            wa, wb = [half * (1 - (p[1]-spring)/(apex-spring)*0) for p in (a, b)]
            F([(cx+sgn*a[0],r,a[1]),(cx+sgn*wa,r,a[1]),(cx+sgn*wb,r,b[1]),(cx+sgn*b[0],r,b[1])], col)
            F([(cx+sgn*a[0],r+depth,a[1]),(cx+sgn*a[0],r,a[1]),(cx+sgn*b[0],r,b[1]),(cx+sgn*b[0],r+depth,b[1])], CREAM)
        F([(cx,r,apex),(cx+sgn*half,r,apex),(cx+sgn*half,r,top),(cx,r,top)], col)
    B.face([T(cx-o,r+depth,z0),T(cx+o,r+depth,z0),T(cx+o,r+depth,apex),T(cx-o,r+depth,apex)], TEAL)
    B.face([T(cx-o,r,z0),T(cx+o,r,z0),T(cx+o,r+depth,z0),T(cx-o,r+depth,z0)], ROSE)
    B.box((cx-half+.02, r-.16, top-.2), (cx+half-.02, r, top), CREAM, T, 'b')
    if lamp: lamps.append(T(cx, r + depth*.45, z0 + .35))

PALACE = 7.2                                      # half-width of the palace block
for i in range(N):
    z, r, inner = i * H, R[i], (R[i-1] if i else R0 - .55)
    for k in range(4):
        T = side(k)
        # terrace floor (mitred trapezoid, split so light resolves evenly)
        cells = max(4, int(r / 2)); 
        for c in range(cells):
            a, b = c / cells * 2 - 1, (c + 1) / cells * 2 - 1
            B.face([T(a*inner,inner,z),T(b*inner,inner,z),T(b*r,r,z),T(a*r,r,z)], jitter(ROSE, .05))
        # riser wall
        gaps = [(-r, r)] if k or i < 0 else [(-r, -PALACE), (PALACE, r)]
        if k == 0 and r <= PALACE + .5: gaps = []
        for a, b in gaps:
            m = max(1, round((b - a) / 4))
            for c in range(m):
                xa, xb = a + (b-a)*c/m, a + (b-a)*(c+1)/m
                B.face([T(xa,r,z),T(xb,r,z),T(xb,r,z+H),T(xa,r,z+H)], jitter(DEEP, .06))
        # stairs
        uw, pitch = 3.5, 3.72
        def row(a, b):
            count = int((b - a) // pitch); off = a + ((b - a) - count * pitch) / 2
            for u in range(count): stair_unit(T, off + (u + .5) * pitch, r, z, uw, 1.25)
        if k: row(-r + 1.3, r - 1.3)
        else:
            if r - 1.3 - PALACE > pitch: row(PALACE + .1, r - 1.3); row(-r + 1.3, -PALACE - .1)
            bays = 5; hw = min(PALACE, r)
            for u in range(bays):
                arch_bay(T, -hw + (u + .5) * 2*hw/bays, r, z, 2*hw/bays, H)

# pool walls and bed
for k in range(4):
    T = side(k); q = R0 - .55
    B.face([T(-q,q,-3),T(q,q,-3),T(q,q,0),T(-q,q,0)], TEAL)
B.face([(-R0,-R0,-3),(R0,-R0,-3),(R0,R0,-3),(-R0,R0,-3)], TEAL)

# speaker's plinth: three square tiers standing in the water + causeway to the near side
I = lambda x, y, z: (x, y, z)
for s, za, zb in ((2.3, -3, .12), (1.75, .12, .36), (1.2, .36, .6)):
    B.box((-s,-s,za), (s,s,zb-.07), jitter(PINK), I, 'du'); B.box((-s,-s,zb-.07), (s,s,zb), CREAM, I, 'd')
B.box((-.7,-R0+.5,-3), (.7,-2.3,.06), ROSE, I, 'db')

# rim plaza
P = 44.0; r = R[N-1]
for k in range(4):
    T = side(k)
    for c in range(10):
        a, b = c/10*2-1, (c+1)/10*2-1
        for t0, t1 in ((0, .3), (.3, 1)):
            ra, rb = r + (P-r)*t0, r + (P-r)*t1
            B.face([T(a*ra,ra,TOP),T(b*ra,ra,TOP),T(b*rb,rb,TOP),T(a*rb,rb,TOP)], jitter(ROSE,.04))
    # low parapet with merlons, broken at the middle for the entrance
    e = r + 4.2
    for sgn in (-1, 1):
        x = 3.2
        while x < e - 1.4:
            B.box((sgn*x-(1.5 if sgn<0 else 0), e, TOP), (sgn*x+(1.5 if sgn>0 else 0), e+.35, TOP+.8), jitter(PINK), T, 'd')
            x += 1.9

def lathe(prof, cx, cy, col, seg=16, sq=False):
    for (ra, za), (rb, zb) in zip(prof, prof[1:]):
        for j in range(seg):
            a, b = 2*math.pi*j/seg, 2*math.pi*(j+1)/seg
            p = [(cx+ra*math.cos(a),cy+ra*math.sin(a),za),(cx+ra*math.cos(b),cy+ra*math.sin(b),za),
                 (cx+rb*math.cos(b),cy+rb*math.sin(b),zb),(cx+rb*math.cos(a),cy+rb*math.sin(a),zb)]
            B.face([q for i, q in enumerate(p) if q not in p[:i]], col)

def chhatri(cx, cy, z, s=1.0):
    B.box((cx-2.1*s,cy-2.1*s,z),(cx+2.1*s,cy+2.1*s,z+.4*s), CREAM, I, 'd')
    for sx in (-1, 1):
        for sy in (-1, 1):
            lathe([(.24*s,z+.4*s),(.16*s,z+.8*s),(.15*s,z+2.5*s),(.28*s,z+2.9*s)], cx+sx*1.55*s, cy+sy*1.55*s, PINK, 8)
    B.box((cx-2.0*s,cy-2.0*s,z+2.9*s),(cx+2.0*s,cy+2.0*s,z+3.15*s), PINK, I)
    B.box((cx-2.5*s,cy-2.5*s,z+3.15*s),(cx+2.5*s,cy+2.5*s,z+3.27*s), CREAM, I)
    dome = [(1.75*s,z+3.27*s)] + [(1.75*s*math.cos(a)**.8, z+3.27*s+1.75*s*math.sin(a)) for a in np.linspace(.15,1.45,7)] + [(.09*s,z+5.1*s),(.13*s,z+5.3*s),(0,z+5.8*s)]
    lathe(dome, cx, cy, GOLD, 20)
for sx in (-1, 1):
    for sy in (-1, 1): chhatri(sx*(r+7.5), sy*(r+7.5), TOP, 1.25)
# palace crown: two arcaded storeys above the rim, stepping back, with three domes
T = side(0)
for st, (hw, bays, y0) in enumerate(((10.5, 7, r+4.5), (6.0, 4, r+6.0))):
    z = TOP + st * 3.6
    for u in range(bays): arch_bay(T, -hw+(u+.5)*2*hw/bays, y0, z, 2*hw/bays, 3.6, 2.0)
    B.box((-hw,y0+2.01,z),(hw,y0+6,z+3.6), PINK, T, 'df'); B.box((-hw,y0,z+3.6),(hw,y0+6,z+3.75), CREAM, T, 'd')
    for sg in (-1, 1): B.face([T(sg*hw,y0,z),T(sg*hw,y0+2.01,z),T(sg*hw,y0+2.01,z+3.6),T(sg*hw,y0,z+3.6)][::sg], PINK)
chhatri(0, r+9, TOP+7.35, 1.1); chhatri(-8.3, r+7.4, TOP+3.75, .8); chhatri(8.3, r+7.4, TOP+3.75, .8)

# ---- mesh
me = bpy.data.meshes.new('stepwell'); me.from_pydata(B.v, [], B.f); me.validate()
ob = bpy.data.objects.new('stepwell', me); scene.collection.objects.link(ob)
ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'CORNER')
for p in me.polygons:
    for li in p.loop_indices: ca.data[li].color = (*B.c[p.index], 1)
print('faces', len(me.polygons), 'tris', sum(len(p.vertices)-2 for p in me.polygons), 'lamps', len(lamps))
bpy.context.view_layer.objects.active = ob; ob.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=.0008, scale_to_bounds=False)
bpy.ops.object.mode_set(mode='OBJECT')

mat = bpy.data.materials.new('stone'); mat.use_nodes = True; nt = mat.node_tree
bsdf = nt.nodes['Principled BSDF']; bsdf.inputs['Roughness'].default_value = .9
attr = nt.nodes.new('ShaderNodeVertexColor'); attr.layer_name = 'Color'
nt.links.new(attr.outputs['Color'], bsdf.inputs['Base Color'])
img = bpy.data.images.new('bake', SIZE, SIZE, float_buffer=True, is_data=True)
tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = img; nt.nodes.active = tex
me.materials.append(mat)

# ---- lights
world = bpy.data.worlds.new('w'); scene.world = world; world.use_nodes = True
bg = world.node_tree.nodes['Background']; bg.inputs[0].default_value = (1,1,1,1)
sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 3; sun.angle = .01
so = bpy.data.objects.new('sun', sun); scene.collection.objects.link(so); so.rotation_euler = (math.radians(38), 0, math.radians(35))
lo = []
for p in lamps:
    l = bpy.data.lights.new('lamp', 'POINT'); l.energy = 45; l.shadow_soft_size = .15
    o = bpy.data.objects.new('lamp', l); o.location = p; scene.collection.objects.link(o); lo.append(o)

scene.render.engine = 'CYCLES'; cy = scene.cycles; cy.samples = SAMPLES; cy.use_denoising = False; cy.max_bounces = 5; cy.diffuse_bounces = 4
bk = scene.render.bake; bk.margin = 6; bk.use_pass_color = False
chan = []
for name, sky, su, la, direct in (('sky',1,0,0,1), ('sun',0,1,0,0), ('lamp',0,0,1,1)):
    bg.inputs[1].default_value = sky; so.hide_render = not su
    for o in lo: o.hide_render = not la
    bk.use_pass_direct = bool(direct); bk.use_pass_indirect = True
    bpy.ops.object.bake(type='DIFFUSE')
    a = np.empty(SIZE*SIZE*4, np.float32); img.pixels.foreach_get(a)
    a = a.reshape(SIZE, SIZE, 4); lum = a[..., :3] @ np.array([.3, .45, .25], np.float32)
    # edge-preserving 3x3 median takes the residual Monte Carlo noise out
    st = np.stack([np.roll(lum, (dy, dx), (0, 1)) for dy in (-1,0,1) for dx in (-1,0,1)]); lum = np.median(st, 0)
    print(name, 'mean', lum.mean(), 'p99', np.percentile(lum, 99), flush=True); chan.append(lum)
# sqrt-encode so 8 bits hold the shadows; scales are mirrored in src/world/stone.ts
sc = (1.0, .45, 1.2)
rgb = np.stack([np.sqrt(np.clip(c / s, 0, 1)) for c, s in zip(chan, sc)], -1)
from PIL import Image
im = Image.fromarray((rgb[::-1] * 255 + .5).astype(np.uint8))
im.save(os.path.join(OUT, 'textures/light.webp'), quality=88, method=6)
im.resize((1024, 1024), Image.LANCZOS).save(os.path.join(OUT, 'textures/light-1k.webp'), quality=86, method=6)

mat2 = bpy.data.materials.new('stone_out'); me.materials.clear(); me.materials.append(mat2)
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'models/stepwell-raw.glb'), use_selection=True, export_yup=True,
    export_vertex_color='ACTIVE', export_materials='NONE', export_normals=True)
