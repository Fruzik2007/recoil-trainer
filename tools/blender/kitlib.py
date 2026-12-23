# Small modelling library for the trainer. Everything is written in game coordinates:
# x right, y up, z towards the shooter (the muzzle looks to -z), metres.
# Blender is x right, y forward, z up, so (x, y, z) becomes (x, -z, y); the glTF exporter turns it back.
import bpy, bmesh, math, random, os
import numpy as np
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree

V = lambda x, y, z: Vector((x, -z, y))
rad = math.radians

# look of a material in other viewers; the game swaps in its own textured one by name
MATS = {
    'steel': ((.045, .047, .052), .85, .42), 'steelC': ((.05, .052, .058), .85, .4), 'steelE': ((.15, .152, .158), .9, .38),
    'bare': ((.6, .6, .62), 1, .3), 'wood': ((.23, .085, .03), 0, .42), 'bake': ((.13, .035, .02), 0, .34),
    'poly': ((.022, .022, .024), 0, .62), 'polyE': ((.06, .06, .064), 0, .5), 'dark': ((.006, .006, .007), .1, .8),
    'white': ((.7, .7, .68), 0, .6), 'red': ((.5, .02, .015), 0, .6),
    'glove': ((.05, .045, .04), 0, .75), 'sleeve': ((.1, .11, .06), 0, .9),
    'sStop': ((.45, .02, .015), .2, .45), 'sWarn': ((.7, .4, .02), .2, .45), 'sBlue': ((.03, .12, .36), .2, .45), 'sGreen': ((.03, .16, .07), .2, .45),
    'sOrange': ((.7, .17, .02), .2, .45), 'sChev': ((.03, .03, .03), .2, .45), 'sEdge': ((.4, .41, .42), .9, .4),
    'can': ((.45, .46, .47), .9, .35), 'canIn': ((.05, .05, .05), .4, .7), 'bolt': ((.2, .2, .2), .9, .45), 'weld': ((.25, .23, .2), .9, .5),
    'vestBlk': ((.02, .02, .022), 0, .85), 'boot': ((.07, .035, .018), 0, .6), 'hoodie': ((.03, .032, .036), 0, .95), 'hoodieD': ((.03, .032, .036), 0, .95),
    'mvk': ((.13, .14, .15), .9, .42), 'mvk2': ((.1, .1, .1), .9, .5), 'mvkE': ((.32, .33, .34), .95, .35), 'burlapC': ((.24, .18, .1), 0, 1), 'black': ((.004, .004, .004), 0, .7),
    'suit': ((.72, .47, .03), 0, .6), 'rubber': ((.02, .02, .021), 0, .55), 'visor': ((.008, .01, .012), .3, .06), 'tank': ((.35, .1, .03), .6, .45),
    'brass': ((.55, .36, .1), .9, .35), 'olive': ((.07, .085, .035), .1, .7), 'rope': ((.27, .18, .09), 0, 1), 'burlapD': ((.42, .33, .19), 0, 1),
    'bandana': ((.3, .03, .025), 0, .9), 'cap': ((.1, .11, .06), 0, .9), 'plankD': ((.14, .085, .05), 0, .8), 'skin': ((.52, .27, .17), 0, .6),
}
EDGE = {'steel': 'steelE', 'steelC': 'steelE', 'poly': 'polyE', 'mvk': 'mvkE', 'mvk2': 'mvkE', 'can': 'sEdge', **{k: 'sEdge' for k in ('sStop', 'sWarn', 'sBlue', 'sGreen', 'sOrange', 'sChev')}}

# these have no texture in the game, so they need no UVs and share more vertices
PLAIN = {'rope', 'mvkE', 'sEdge', 'weld', 'white', 'red', 'black', 'visor'}


def material(n):
    m = bpy.data.materials.get(n)
    if not m:
        c, me, ro = MATS[n]
        m = bpy.data.materials.new(n)
        m.use_nodes = True
        b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED')
        b.inputs['Base Color'].default_value = (*c, 1)
        b.inputs['Metallic'].default_value = me
        b.inputs['Roughness'].default_value = ro
        m.use_backface_culling = False
    return m


# ---------------------------------------------------------------- outlines
def fillet(pts, n=4):
    """polygon corners given as (a, b) or (a, b, radius) -> polygon with rounded corners"""
    out, L = [], len(pts)
    for i, p in enumerate(pts):
        r = p[2] if len(p) > 2 else 0
        c = Vector(p[:2])
        if not r:
            out.append(c)
            continue
        a, b = Vector(pts[i - 1][:2]) - c, Vector(pts[(i + 1) % L][:2]) - c
        ang = a.angle(b)
        d = min(r / math.tan(ang / 2), a.length * .49, b.length * .49)
        s, e = c + a.normalized() * d, c + b.normalized() * d
        for k in range(n + 1):
            t = k / n
            out.append(s * (1 - t) ** 2 + c * 2 * t * (1 - t) + e * t * t)
    return out


def catmull(pts, n=6):
    P = [Vector(p) for p in pts]
    P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    out = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]
        for k in range(n):
            t = k / n
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [P[-2]]


# ---------------------------------------------------------------- solids (return a bmesh)
def _prism(ring0, ring1):
    bm = bmesh.new()
    a, b = [bm.verts.new(p) for p in ring0], [bm.verts.new(p) for p in ring1]
    bm.faces.new(a)
    bm.faces.new(b[::-1])
    for i in range(len(a)):
        j = (i + 1) % len(a)
        bm.faces.new((a[j], a[i], b[i], b[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def side(pts, w, x=0, n=4):
    """side view outline (z, y[, r]) with thickness w across x"""
    o = fillet(pts, n)
    return _prism([V(x - w / 2, p.y, p.x) for p in o], [V(x + w / 2, p.y, p.x) for p in o])


def front(pts, z0, z1, n=4):
    """front view outline (x, y[, r]) stretched along the bore"""
    o = fillet(pts, n)
    return _prism([V(p.x, p.y, z0) for p in o], [V(p.x, p.y, z1) for p in o])


def box(w, h, d, x=0, y=0, z=0, rx=0, ry=0, rz=0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    M = Matrix.Translation(V(x, y, z)) @ rot(rx, ry, rz) @ Matrix.Diagonal((w, d, h, 1))
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
    return bm


def rot(rx=0, ry=0, rz=0):
    """game-space euler angles, degrees"""
    return Matrix.Rotation(rad(rz), 4, V(0, 0, 1)) @ Matrix.Rotation(rad(ry), 4, V(0, 1, 0)) @ Matrix.Rotation(rad(rx), 4, V(1, 0, 0))


def lathe(prof, x=0, y=0, seg=20, axis='z', at=0):
    """[(position along the axis, radius)...] turned round a line; radius 0 closes the end"""
    bm = bmesh.new()
    rings = []
    for t, r in prof:
        ring = []
        for k in range(seg if r > 1e-6 else 1):
            a = 2 * math.pi * k / seg
            u, v = math.sin(a) * r, math.cos(a) * r
            ring.append(bm.verts.new(V(x + u, y + v, t) if axis == 'z' else V(t, y + v, at + u) if axis == 'x' else V(x + u, t, at + v)))
        rings.append(ring)
    for A, B in zip(rings, rings[1:]):
        for k in range(seg):
            j = (k + 1) % seg
            f = [A[k % len(A)], A[j % len(A)], B[j % len(B)], B[k % len(B)]]
            f = [p for i, p in enumerate(f) if p not in f[:i]]
            if len(f) > 2:
                bm.faces.new(f)
    for R in (rings[0], rings[-1]):
        if len(R) > 1:
            bm.faces.new(R)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def cyl(r, z0, z1, x=0, y=0, seg=16, r2=None):
    return lathe([(z0, r), (z1, r if r2 is None else r2)], x, y, seg)


def cylx(r, x0, x1, y, z, seg=14):
    return lathe([(x0, r), (x1, r)], y=y, seg=seg, axis='x', at=z)


def cyly(r, y0, y1, x, z, seg=14, r2=None):
    return lathe([(y0, r), (y1, r if r2 is None else r2)], x=x, seg=seg, axis='y', at=z)


def loft(secs, n=20, smooth=4, cap=.25, off=(0, 0)):
    """soft body through sections (z, y, half width, half height, squareness, tilt in degrees[, x]);
    tilt 0: section stands across the bore, 90: section lies flat (path goes down)"""
    S = [tuple(s) + (0,) * (7 - len(s)) for s in secs]
    if smooth > 1 and len(S) > 2:
        P = [Vector((s[0], s[1], s[6])) for s in S], [Vector((s[2], s[3], s[4])) for s in S], [Vector((s[5], 0, 0)) for s in S]
        P = [catmull(p, smooth) for p in P]
        S = [(a.x, a.y, b.x, b.y, b.z, c.x, a.z) for a, b, c in zip(*P)]
    bm = bmesh.new()
    rings = []

    def ring(s, k=1., push=0.):
        z, y, hw, hh, e, tilt, x = s
        t = rad(tilt)
        up, fw = (math.cos(t), -math.sin(t)), (-math.sin(t), -math.cos(t))  # (y, z) of the section's height axis and of the path
        R = []
        for i in range(n):
            a = 2 * math.pi * i / n
            c, q = math.cos(a), math.sin(a)
            u = math.copysign(abs(c) ** (2 / e), c) * hw * k + off[0]
            v = math.copysign(abs(q) ** (2 / e), q) * hh * k + off[1]
            R.append(bm.verts.new(V(x + u, y + up[0] * v + fw[0] * push, z + up[1] * v + fw[1] * push)))
        return R
    a, b = S[0], S[-1]
    dirn = 1 if (Vector((b[0] - a[0], b[1] - a[1])).dot(Vector((-math.cos(rad(a[5])), -math.sin(rad(a[5]))))) > 0) else -1
    d0, d1 = min(a[2], a[3]) * cap, min(b[2], b[3]) * cap
    if cap:
        rings += [ring(a, 1 - cap * .9, -dirn * d0), ring(a, 1 - cap * .3, -dirn * d0 * .7)]
    rings += [ring(s) for s in S]
    if cap:
        rings += [ring(b, 1 - cap * .3, dirn * d1 * .7), ring(b, 1 - cap * .9, dirn * d1)]
    for A, B in zip(rings, rings[1:]):
        for k in range(n):
            j = (k + 1) % n
            bm.faces.new((A[k], A[j], B[j], B[k]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def wire(pts, r, seg=8, smooth=4, flat=1., closed=False):
    """round or flattened bar along points (x, y, z)"""
    P = [V(*p) for p in pts]
    P = catmull(P, smooth) if smooth > 1 else P
    bm, rings, up = bmesh.new(), [], None
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        if up is None:
            up = t.orthogonal().normalized() if abs(t.x) > .9 else (Vector((1, 0, 0)) - t * t.x).normalized()
        up = (up - t * up.dot(t)).normalized()
        s = t.cross(up)
        rings.append([bm.verts.new(p + up * math.cos(a) * r * flat + s * math.sin(a) * r) for a in (2 * math.pi * k / seg for k in range(seg))])
    for A, B in zip(rings, rings[1:]):
        for k in range(seg):
            bm.faces.new((A[k], A[(k + 1) % seg], B[(k + 1) % seg], B[k]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def ball(r, x, y, z, sx=1, sy=1, sz=1, u=14, v=9):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r)
    bmesh.ops.transform(bm, matrix=Matrix.Translation(V(x, y, z)) @ Matrix.Diagonal((sx, sz, sy, 1)), verts=bm.verts)
    return bm


def join(*bms):
    out = bmesh.new()
    for b in bms:
        me = bpy.data.meshes.new('t')
        b.to_mesh(me)
        out.from_mesh(me)
        bpy.data.meshes.remove(me)
    return out


def move(bm, M):
    bmesh.ops.transform(bm, matrix=M, verts=bm.verts)
    return bm


# ---------------------------------------------------------------- sheet plates on a curved surface
def plate(outline, t, surf, step=.018, n=4, vs=None, inner=False):
    """flat outline (u, v[, r]) cut into a grid, given thickness t and laid on surf(u, v) -> game-space point.
    Normals come from the surface itself, so dents and ridges in surf shape the metal.
    step: grid size, one number or (across, along); vs: exact rows to cut instead;
    inner: keep the underside, otherwise it is dropped after the booleans and bevels"""
    o = fillet(outline, n)
    bm = bmesh.new()
    bm.faces.new([bm.verts.new((p.x, p.y, 0)) for p in o])
    lo, hi = [min(p[k] for p in o) for k in (0, 1)], [max(p[k] for p in o) for k in (0, 1)]
    for k in (0, 1):
        m = max(1, round((hi[k] - lo[k]) / (step[k] if isinstance(step, tuple) else step)))
        for q in vs if vs and k else [lo[k] + (hi[k] - lo[k]) * i / m for i in range(1, m)]:
            co, no = [0, 0, 0], [0, 0, 0]
            co[k], no[k] = q, 1
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    uvl = bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        for l in f.loops:
            l[uvl].uv = ((l.vert.co.x - lo[0]) / (hi[0] - lo[0]), (l.vert.co.y - lo[1]) / (hi[1] - lo[1]))
    top = list(bm.faces)
    for q in top:
        q.material_index = 0 if inner else 2
    keep = set(top)
    P = {v: (v.co.x, v.co.y) for v in bm.verts}
    r = bmesh.ops.extrude_face_region(bm, geom=top)
    new = [e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)]
    for q in bm.faces:
        if q not in keep:
            q.material_index = 0
    flat = {(round(v.co.x, 6), round(v.co.y, 6)): v for v in P}
    e = 1e-3

    def nrm(a, b):
        du, dv = Vector(surf(a + e, b)) - Vector(surf(a - e, b)), Vector(surf(a, b + e)) - Vector(surf(a, b - e))
        return du.cross(dv).normalized()
    data = []
    for v in new:
        a, b = v.co.x, v.co.y
        q, m = Vector(surf(a, b)), nrm(a, b)
        data.append((v, q + m * t / 2))
        data.append((flat[(round(a, 6), round(b, 6))], q - m * t / 2))
    for v, q in data:
        v.co = V(*q)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def bent(R, zs=1., Rv=0., c=(0, 0, 0), ry=0, f=None):
    """surface bent round a vertical axis like the body: radius R across, R*zs deep, Rv vertical curvature, f(u, v) extra height"""
    A = rad(ry)

    def s(u, v):
        h = f(u, v) if f else 0
        y, r = v, R + h
        if Rv:
            b = v / Rv
            y, r = math.sin(b) * (Rv + h), R + math.cos(b) * (Rv + h) - Rv
        a = u / R
        x, z = math.sin(a) * r, math.cos(a) * r * zs
        return (c[0] + x * math.cos(A) + z * math.sin(A), c[1] + y, c[2] + z * math.cos(A) - x * math.sin(A))
    return s


def dent(seed, amp=.0025, freq=9.):
    o = Vector((seed * 3.7, seed * 1.3, seed * .7))
    return lambda u, v: amp * noise.noise(Vector((u * freq, v * freq, 0)) + o)


# ---------------------------------------------------------------- collecting parts
class Model:
    def __init__(self, name):
        self.name, self.groups, self.solid = name, {}, []

    def add(self, bm, mat, node='body', bevel=.0012, seg=1, edge=True, cuts=(), sharp=38, uv='box', grain=2, **tag):
        """bake one part: boolean cuts, bevel with a worn edge material, weighted normals, box UVs"""
        me = bpy.data.meshes.new('p')
        bm.to_mesh(me)
        bm.free()
        ob = bpy.data.objects.new('p', me)
        bpy.context.scene.collection.objects.link(ob)
        e = EDGE.get(mat) if edge is True else edge
        me.materials.append(material(mat))
        me.materials.append(material(e or mat))
        me.materials.append(material('dark'))  # slot 2: hidden undersides, not exported
        tmp = []
        for c in cuts:
            cm = bpy.data.meshes.new('c')
            c.to_mesh(cm)
            c.free()
            co = bpy.data.objects.new('c', cm)
            bpy.context.scene.collection.objects.link(co)
            md = ob.modifiers.new('b', 'BOOLEAN')
            md.object, md.operation, md.solver = co, 'DIFFERENCE', 'EXACT'
            tmp.append(co)
        if bevel:
            md = ob.modifiers.new('v', 'BEVEL')
            md.width, md.segments, md.limit_method, md.angle_limit, md.material = bevel, seg, 'ANGLE', rad(32), 1 if e else -1
            md.use_clamp_overlap = True
        ob.modifiers.new('t', 'TRIANGULATE').keep_custom_normals = True
        dg = bpy.context.evaluated_depsgraph_get()
        dg.update()
        m2 = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        for o in tmp + [ob]:
            bpy.data.objects.remove(o)
        m2.set_sharp_from_angle(angle=rad(sharp))
        ob = bpy.data.objects.new('p', m2)
        bpy.context.scene.collection.objects.link(ob)
        md = ob.modifiers.new('w', 'WEIGHTED_NORMAL')
        md.keep_sharp, md.weight, md.mode = True, 60, 'FACE_AREA_WITH_ANGLE'
        dg = bpy.context.evaluated_depsgraph_get()
        dg.update()
        m3 = ob.evaluated_get(dg).to_mesh()
        nl = len(m3.loops)
        P, N, vi, mi = np.empty(len(m3.vertices) * 3), np.empty(nl * 3), np.empty(nl, int), np.empty(len(m3.polygons), int)
        m3.vertices.foreach_get('co', P)
        m3.corner_normals.foreach_get('vector', N)
        m3.loops.foreach_get('vertex_index', vi)
        m3.polygons.foreach_get('material_index', mi)
        P, N = P.reshape(-1, 3)[vi], N.reshape(-1, 3)
        if uv == 'keep' or (tag.get('type') == 'metal' and len(m3.uv_layers)):  # sheet metal is unwrapped flat
            U = np.empty(nl * 2)
            m3.uv_layers[0].data.foreach_get('uv', U)
            U = U.reshape(-1, 2)
        else:
            U = self.boxuv(P, grain)
        ob.to_mesh_clear()
        bpy.data.objects.remove(ob)
        mi = np.repeat(mi, 3)
        for k, nm in ((0, mat), (1, e or mat)):
            s = mi == k
            if s.any():
                key = (node, nm, tuple(sorted(tag.items())))
                self.groups.setdefault(key, []).append((P[s], N[s], U[s] * (nm not in PLAIN)))
        return self

    @staticmethod
    def boxuv(P, grain):
        """box projection inside the part's own bounds; one texture tile covers up to 25 cm, u runs along the longest side"""
        lo, hi = P.min(0), P.max(0)
        d = hi - lo
        fn = np.cross(P[1::3] - P[0::3], P[2::3] - P[0::3])
        ax = np.repeat(np.abs(fn).argmax(1), 3)
        U = np.empty((len(P), 2))
        for a in range(3):
            o = [k for k in range(3) if k != a]
            o.sort(key=lambda k: -d[k])
            s = ax == a
            for j, k in enumerate(o):
                w = min(1, d[k] / .25 + .12)
                U[s, j] = .5 + ((P[s, k] - lo[k]) / max(d[k], 1e-6) - .5) * w * .96
        return U

    # ------------------------------------------------------------ finishing
    def finish(self, out, blockers=(), ao=.75, dist=.05, nodes=None, rays=40):
        """merge parts by node, material and tags, bake ambient occlusion into vertex colours, write .glb"""
        random.seed(4)
        M = nodes or {}
        tris, base = [], 0
        for (node, *_), L in self.groups.items():
            m = np.array(M.get(node, Matrix()))
            for P, _, _ in L:
                tris.append(P @ m[:3, :3].T + m[:3, 3])
        for t in blockers:
            tris.append(t)
        T = np.concatenate(tris)
        bvh = BVHTree.FromPolygons([tuple(p) for p in T], [(i, i + 1, i + 2) for i in range(0, len(T), 3)])
        dirs = []
        g = math.pi * (3 - math.sqrt(5))
        for i in range(rays):
            z = math.sqrt((i + .5) / rays)
            r = math.sqrt(1 - z * z)
            dirs.append(Vector((math.cos(i * g) * r, math.sin(i * g) * r, z)))
        par, tot = {}, 0
        col = bpy.context.scene.collection
        for (node, mat, tag), L in self.groups.items():
            P, N, U = (np.concatenate([l[k] for l in L]) for k in range(3))
            if node not in par:
                par[node] = bpy.data.objects.new(node, None)
                col.objects.link(par[node])
                if node in M:
                    par[node].matrix_world = M[node]
            m = np.array(M.get(node, Matrix()))
            W, Q = P @ m[:3, :3].T + m[:3, 3], N @ m[:3, :3].T
            cache, C = {}, np.ones((len(P), 4), dtype=np.float32)
            for i in range(len(P)):
                k = (*np.round(W[i], 5), *np.round(Q[i], 1))
                if k not in cache:
                    n = Vector(Q[i]).normalized()
                    q = n.to_track_quat('Z', 'Y')
                    o = Vector(W[i]) + n * 4e-4
                    s = 0
                    for d in dirs:
                        h = bvh.ray_cast(o, q @ d, dist)
                        if h[0]:
                            s += 1 - .7 * h[3] / dist
                    cache[k] = 1 - ao * s / rays
                C[i, :3] = cache[k]
            key, idx, inv = {}, [], []
            for i in range(len(P)):
                k = (*np.round(P[i], 6), *np.round(N[i], 3), *np.round(U[i], 4))
                if k not in key:
                    key[k] = len(idx)
                    idx.append(i)
                inv.append(key[k])
            me = bpy.data.meshes.new(node + '_' + mat)
            F = [f for f in np.array(inv).reshape(-1, 3).tolist() if len(set(f)) == 3]
            me.from_pydata(P[idx].tolist(), [], F)
            vi = np.array(F).ravel()
            ul = me.uv_layers.new(name='UVMap')
            ul.data.foreach_set('uv', U[idx][vi].ravel())
            ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
            ca.data.foreach_set('color', C[idx].ravel())
            me.color_attributes.active_color = ca
            me.color_attributes.render_color_index = 0
            me.polygons.foreach_set('use_smooth', [True] * len(F))
            me.normals_split_custom_set([tuple(v) for v in N[idx][vi]])
            me.materials.append(material(mat))
            ob = bpy.data.objects.new(node + '_' + mat, me)
            for a, b in tag:
                ob[a] = b
            ob['mat'] = mat
            col.objects.link(ob)
            ob.parent = par[node]
            tot += len(F)
        bpy.ops.object.select_all(action='DESELECT')
        for o in par.values():
            o.select_set(True)
            for c in o.children:
                c.select_set(True)
        bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_yup=True, export_apply=False, export_extras=True, export_vertex_color='ACTIVE',
                                  export_all_vertex_colors=False, export_animations=False, export_skins=False, export_morph=False, export_cameras=False, export_lights=False, export_image_format='NONE')
        print('MODEL %s: %d tris, %d meshes, %d KB' % (self.name, tot, len(self.groups), os.path.getsize(out) // 1024))
        return par


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


# ---------------------------------------------------------------- preview renders
def render(path, eye, target, lens=50, size=(1100, 620), samples=24):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples, sc.cycles.use_denoising = samples, True
    sc.render.resolution_x, sc.render.resolution_y = size
    sc.view_settings.view_transform = 'AgX'
    if not sc.world:
        w = sc.world = bpy.data.worlds.new('w')
        w.use_nodes = True
        bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
        bg.inputs[0].default_value, bg.inputs[1].default_value = (.5, .56, .62, 1), .7
        for e, p, s, c in ((60, (1.5, 2.2, 1.5), 1.2, (1, .93, .84)), (25, (-2, 1.2, .6), 1.5, (.8, .9, 1)), (30, (0, 1.4, -2), 1, (1, 1, 1))):
            l = bpy.data.lights.new('l', 'AREA')
            l.energy, l.size, l.color = e, s, c
            o = bpy.data.objects.new('l', l)
            o.location = V(*p)
            o.rotation_euler = (-V(*p)).to_track_quat('-Z', 'Y').to_euler()
            sc.collection.objects.link(o)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    cam.data.lens, cam.data.clip_start = lens, .005
    cam.location = V(*eye)
    cam.rotation_euler = (V(*target) - V(*eye)).to_track_quat('-Z', 'Y').to_euler()
    sc.collection.objects.link(cam)
    sc.camera = cam
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
