# Gloved hands: finger chains and palms melted together by a voxel remesh, plus creased sleeves.
# Node handR stands at the pistol grip, handL under the handguard; the game moves them to each gun.
from kitlib import *


def blob(chains, voxel=.0022, smooth=5, keep=.2):
    """chains of (x, y, z, r): overlapping spheres and cones fused into one soft surface"""
    bm = bmesh.new()
    for ch in chains:
        P = [Vector((*c,)) for c in ch]
        S = catmull(P, 4) if len(P) > 2 else P
        for a, b in zip(S, S[1:]):
            n = max(1, int((V(*a[:3]) - V(*b[:3])).length / (min(a[3], b[3]) * .45)))
            for k in range(n + 1):
                q = a.lerp(b, k / n)
                bmesh.ops.create_icosphere(bm, subdivisions=2, radius=q[3], matrix=Matrix.Translation(V(*q[:3])))
    me = bpy.data.meshes.new('h')
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new('h', me)
    bpy.context.scene.collection.objects.link(ob)
    a = ob.modifiers.new('r', 'REMESH')
    a.mode, a.voxel_size = 'VOXEL', voxel
    a = ob.modifiers.new('s', 'SMOOTH')
    a.factor, a.iterations = .5, smooth
    a = ob.modifiers.new('d', 'DECIMATE')
    a.ratio = keep
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    out = bmesh.new()
    m = ob.evaluated_get(dg).to_mesh()
    out.from_mesh(m)
    ob.to_mesh_clear()
    bpy.data.objects.remove(ob)
    return out


def sleeve(pts, r0, r1, seed, amp=.0028, rings=30, seg=26):
    """cloth tube along pts with ring folds bunched near the wrist"""
    P = catmull([V(*p) for p in pts], 10)
    bm, R, up = bmesh.new(), [], Vector((0, 0, 1))
    for i in range(rings + 1):
        t = i / rings
        f = t * (len(P) - 1)
        k = min(int(f), len(P) - 2)
        c, d = P[k].lerp(P[k + 1], f - k), (P[k + 1] - P[k]).normalized()
        u = (up - d * up.dot(d)).normalized()
        s = d.cross(u)
        ring = []
        for j in range(seg):
            a = 2 * math.pi * j / seg
            w = amp * (1.5 - t) * (math.sin(t * 46 + 1.7 * math.sin(a * 2 + seed) + .6 * math.sin(a * 5)) * (.55 + .45 * math.sin(a * 3 + seed + t * 9)))
            r = r0 + (r1 - r0) * t + w - (.004 if i == 0 else 0)
            ring.append(bm.verts.new(c + (u * math.cos(a) + s * math.sin(a)) * r))
        R.append(ring)
    for A, B in zip(R, R[1:]):
        for k in range(seg):
            bm.faces.new((A[k], A[(k + 1) % seg], B[(k + 1) % seg], B[k]))
    bm.faces.new(R[0])
    bm.faces.new(R[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def hands():
    m = Model('hands')
    # right hand round the pistol grip, index finger on the trigger
    R = [[(.021, .012, .024, .0165), (.019, -.012, .031, .018), (.02, -.034, .038, .0165)], [(.0265, .012, .008, .0125), (.0265, -.034, .022, .0125)], [(.016, -.02, .045, .02), (.026, -.034, .066, .0235), (.032, -.044, .086, .0245)],
         [(.0255, .021, .008, .0115), (.0285, .0245, -.02, .0098), (.0275, .0255, -.038, .0094), (.0165, .0245, -.056, .0088), (.003, .0235, -.0605, .0078)],
         [(.013, .02, .037, .0135), (-.008, .029, .031, .0118), (-.0215, .0285, .011, .0108), (-.0245, .024, -.009, .0092), (-.0235, .0215, -.017, .0084)]]
    for i in range(3):
        y, z = .0015 - .0195 * i, .0065 * i
        R.append([(.0265, y + .001, .006 + z, .0112), (.0275, y, -.014 + z, .0102), (.0165, y - .001, -.0305 + z, .0099), (-.003, y - .001, -.0325 + z, .0096), (-.0195, y, -.0235 + z, .0093), (-.0235, y + .001, -.0085 + z, .0082)])
    m.add(blob(R), 'glove', 'handR', bevel=0, sharp=180)
    m.add(sleeve([(.031, -.043, .076), (.052, -.074, .15), (.1, -.14, .36)], .0305, .043, 1), 'sleeve', 'handR', bevel=0, sharp=180)
    m.add(wire([(.031 + .0275 * math.cos(a), -.041 + .0275 * math.sin(a) * .95, .074 + .0275 * math.sin(a) * .36) for a in [2 * math.pi * k / 16 for k in range(17)]], .0042, 6, 1, .55), 'dark', 'handR', bevel=0)
    # left hand under the handguard: thumb on the near side, fingers curl up on the far side
    L = [[(-.012, -.0125, -.026, .0135), (-.01, -.0145, .004, .0155), (-.008, -.018, .034, .018)], [(.012, -.0125, -.026, .013), (.012, -.0145, .004, .0145), (.01, -.018, .03, .017)], [(-.002, -.02, .03, .021), (-.013, -.031, .062, .024), (-.022, -.04, .086, .0255)],
         [(-.018, -.016, .03, .0155), (-.0325, -.004, .012, .0125), (-.0385, .0125, -.008, .011), (-.0375, .0245, -.027, .0096), (-.036, .029, -.037, .0086)]]
    for i in range(4):
        z = -.0355 + .0208 * i
        k = (.95, 1, .98, .88)[i]
        L.append([(.008, -.0125, z + .002, .0108), (.026, -.0085, z, .0103), (.0375, .006, z - .001, .0101), (.0385, .0225 * k, z - .002, .0097), (.0345, .038 * k, z - .002, .0086)])
    m.add(blob(L), 'glove', 'handL', bevel=0, sharp=180)
    m.add(sleeve([(-.019, -.038, .076), (-.05, -.078, .15), (-.17, -.22, .37)], .0315, .045, 3), 'sleeve', 'handL', bevel=0, sharp=180)
    m.add(wire([(-.019 + .0285 * math.cos(a), -.0365 + .0285 * math.sin(a) * .93, .074 + .0285 * math.sin(a) * .38 + .008 * math.cos(a)) for a in [2 * math.pi * k / 16 for k in range(17)]], .0042, 6, 1, .55), 'dark', 'handL', bevel=0)
    # stitched panels on the backs of the hands
    return m


VIEWS = {'left': ((-.42, .12, .1), (0, -.03, .05), 35), 'front': ((-.2, .2, -.4), (0, -.02, .05), 35)}
