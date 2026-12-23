# Outfit armour fitted to the mannequin in body.json. Nodes are the mannequin's joints:
# U torso, H head, R root (hips), AL/AR upper arms, EL/ER forearms, LL/LR legs.
# Tags for the game: zone h/b/l, type (impact material), nc=1 - no bullet collision.
import json
from kitlib import *

here = os.path.dirname(os.path.abspath(__file__))
gauss = lambda x, c, w: math.exp(-((x - c) / w) ** 2)
lerp = lambda a, b, t: a + (b - a) * t
SIDES = ((-1, 'L'), (1, 'R'))


def at(surf, u, v, h=0.):
    """matrix that puts +z of a small part on the surface normal"""
    e = 1e-3
    du, dv = Vector(surf(u + e, v)) - Vector(surf(u - e, v)), Vector(surf(u, v + e)) - Vector(surf(u, v - e))
    n = du.cross(dv).normalized()
    p = V(*(Vector(surf(u, v)) + n * h))
    return Matrix.Translation(p) @ V(*n).to_track_quat('Z', 'Y').to_matrix().to_4x4()


def dome(r, h):
    bm = bmesh.new()
    rings = [[bm.verts.new((math.cos(2 * math.pi * k / 7) * r * q, math.sin(2 * math.pi * k / 7) * r * q, z)) for k in range(7)] for q, z in ((1, -h * .2), (.72, h * .72))]
    top = bm.verts.new((0, 0, h))
    for A, B in zip(rings, rings[1:]):
        for k in range(7):
            bm.faces.new((A[k], A[(k + 1) % 7], B[(k + 1) % 7], B[k]))
    for k in range(7):
        bm.faces.new((rings[-1][k], rings[-1][(k + 1) % 7], top))
    return bm


def hexbolt(r=.0072, h=.005):
    bm = bmesh.new()
    pt = lambda k, q, z: bm.verts.new((math.cos(math.pi / 3 * k + .3) * q, math.sin(math.pi / 3 * k + .3) * q, z))
    rings = [[pt(k, q, z) for k in range(6)] for q, z in ((r, -.001), (r, h * .75), (r * .82, h))]
    for A, B in zip(rings, rings[1:]):
        for k in range(6):
            bm.faces.new((A[k], A[(k + 1) % 6], B[(k + 1) % 6], B[k]))
    bm.faces.new(rings[-1])
    return bm


def studs(m, node, zone, surf, pts, h, big=False, mat='bolt', r=.0052):
    m.add(join(*[move(hexbolt() if big else dome(r, r * .62), at(surf, u, v, h)) for u, v in pts]), mat, node, bevel=0, edge=False, sharp=70, zone=zone, type='metal', nc=1)


def weld(m, node, zone, surf, pts, h, r=.0036):
    """lumpy bead along points on a surface"""
    P = [Vector(p) for p in pts]
    L = sum((b - a).length for a, b in zip(P, P[1:]))
    n = max(4, int(L / .0078))
    out, acc = [], [0]
    for a, b in zip(P, P[1:]):
        acc.append(acc[-1] + (b - a).length)
    for i in range(n + 1):
        d = L * i / n
        k = next(k for k in range(len(P) - 1) if d <= acc[k + 1] + 1e-9)
        q = P[k].lerp(P[k + 1], (d - acc[k]) / (acc[k + 1] - acc[k]))
        out.append(tuple(V(*(at(surf, q.x, q.y, h) @ Vector((0, 0, 0))))))
    # V maps game -> Blender and V(V(V(p))) undoes it; wire expects game coordinates
    G = [(p[0], -p[1], -p[2]) for p in out]
    bm = wire(G, r, 5, 1)
    bm.verts.ensure_lookup_table()
    for i in range(n + 1):
        c = sum((bm.verts[i * 5 + k].co for k in range(5)), Vector()) / 5
        for k in range(5):
            v = bm.verts[i * 5 + k]
            v.co = c + (v.co - c) * (1.18 if i % 2 else .8) * (1 + .15 * math.sin(i * 2.3 + k))
    m.add(bm, 'weld', node, bevel=0, sharp=180, zone=zone, type='metal', nc=1)


def strip(m, node, zone, pts, mat='vestBlk', w=.015, t=.0024, nc=1):
    """webbing laid along points, wide across x"""
    m.add(wire(pts, t, 8, 4, w / t), mat, node, bevel=0, sharp=70, zone=zone, type='cloth', nc=nc)


def band(m, node, zone, surf, a0, a1, y, h, mat='vestBlk', t=.004, nc=1, step=.042):
    m.add(plate([(a0, y - h / 2, .002), (a1, y - h / 2, .002), (a1, y + h / 2, .002), (a0, y + h / 2, .002)], t, surf, (step, 1)), mat, node, bevel=0, sharp=60, zone=zone, type='cloth', nc=nc)


def buckle(m, node, zone, surf, u, v, w=.026, h=.032, d=.004, mat='bolt', turn=0):
    M = at(surf, u, v, d) @ Matrix.Rotation(rad(turn), 4, 'Z')
    s = lambda pts, z0, z1: _flat(pts, z0, z1)
    o, i = w / 2, w / 2 - .0045
    hh, hi = h / 2, h / 2 - .0045
    bars = [s([(-o, -hh), (-i, -hh), (-i, hh), (-o, hh)], -.0016, .0016), s([(i, -hh), (o, -hh), (o, hh), (i, hh)], -.0016, .0016),
            s([(-o, hi), (o, hi), (o, hh), (-o, hh)], -.0018, .0018), s([(-o, -hh), (o, -hh), (o, -hi), (-o, -hi)], -.0018, .0018), s([(-.001, -hh), (.0015, -hh), (.0015, hh), (-.001, hh)], .0005, .0032)]
    m.add(join(*[move(b, M) for b in bars]), mat, node, bevel=0, edge=False, zone=zone, type='metal', nc=1)


def _flat(pts, z0, z1):
    bm = bmesh.new()
    a, b = [bm.verts.new((*p, z0)) for p in pts], [bm.verts.new((*p, z1)) for p in pts]
    bm.faces.new(a[::-1])
    bm.faces.new(b)
    for i in range(len(a)):
        j = (i + 1) % len(a)
        bm.faces.new((a[i], a[j], b[j], b[i]))
    return bm


def rrect(w, h, r, x=0, y=0):
    return [(x - w / 2, y - h / 2, r), (x + w / 2, y - h / 2, r), (x + w / 2, y + h / 2, r), (x - w / 2, y + h / 2, r)]


def belt(m, pouches):
    s = bent(.175, .78, c=(0, -.075, -.008))
    band(m, 'U', 'b', s, -math.pi * .174, math.pi * .174 - 1e-4, 0, .042, 'boot', .006, 0, .03)
    b = bent(.175, .78, c=(0, .875, -.008))
    buckle(m, 'R', 'b', b, 0, 0, .052, .046, .006)
    for a in pouches:  # stitched pouches with a flap
        M = at(s, a * .174, -.012, .02)
        m.add(move(_flat([(p.x, p.y) for p in fillet(rrect(.062, .074, .01))], -.017, .014), M), 'boot', 'U', bevel=.005, seg=1, zone='b', type='cloth')
        m.add(move(_flat([(p.x, p.y) for p in fillet([(-.033, -.004, .012), (.033, -.004, .012), (.033, .04, .004), (-.033, .04, .004)])], .013, .0175), M), 'boot', 'U', bevel=.0018, seg=1, zone='b', type='cloth')
        m.add(move(dome(.005, .0035), M @ Matrix.Translation((0, .004, .0175))), 'bolt', 'U', bevel=0, zone='b', type='metal', nc=1)


def knees(m, mat, typ, r=.0905):
    for sx, n in SIDES:
        s = bent(r, 1.02, .16, (0, -.425, .003), 0, lambda u, v: .009 * gauss(math.hypot(u, v * .8), 0, .035) + .0025 * gauss(abs(v), .043, .006))
        m.add(plate([(-.036, -.066, .02), (.036, -.066, .02), (.052, -.01, .02), (.044, .06, .018), (-.044, .06, .018), (-.052, -.01, .02)], .005, s, .0165), mat, 'L' + n, bevel=.0016, zone='l', type=typ)
        for y in (-.036, .036):
            band(m, 'L' + n, 'l', bent(r - .0045, 1.02, c=(0, -.425 + y, 0)), .045, 2 * math.pi * (r - .0045) - .045, 0, .017, 'vestBlk', .003, 1, .03)


def road():
    m = Model('road')
    # ---- tin can helmet: rolled beads, dents, hand-cut eye slit, punched ear holes
    R, y0, y1 = .124, -.084, .188
    hole = lambda u, v, cu, cv, r, d: -d * math.exp(-(((u - cu) ** 2 + (v - cv) ** 2) / r ** 2))
    noise_ = dent(3, .0014, 14)

    def f(u, v):
        b = sum(.0024 * gauss(v, c, .0042) for c in (-.046, -.006, .118, .15))
        return b + noise_(u, v) + hole(u, v, .13, .015, .034, .0085) + hole(u, v, -.24, .1, .04, .009) + hole(u, v, -.085, .135, .024, .006) + hole(u, v, .3, -.03, .03, .006)
    s = bent(R, f=f)
    rows = sorted([c + d for c in (-.046, -.006, .118, .15) for d in (-.0055, 0, .0055)] + [-.07, -.026, .014, .034, .058, .082, .102, .134, .17])
    xs = [-.09, -.055, -.02, .02, .055, .09]
    lo, hi = [.047, .0445, .0465, .0455, .0438, .0465], [.0715, .0728, .0705, .0722, .073, .071]
    slit = [(x, y, .004 if abs(x) > .08 else .0005) for x, y in zip(xs, lo)] + [(x, y, .004 if abs(x) > .08 else .0005) for x, y in zip(xs[::-1], hi[::-1])]
    holes = [move(cyl(.0042, .06, .2, 0, 0, 10), Matrix.Translation(V(0, .03 + dy, 0)) @ rot(ry=sx * 90 + dx)) for sx in (-1, 1) for dx, dy in ((0, 0), (9, 0), (-9, 0), (4.5, .014), (-4.5, .014), (4.5, -.014), (-4.5, -.014))]
    m.add(plate([(-math.pi * R, y0), (math.pi * R, y0), (math.pi * R, y1), (-math.pi * R, y1)], .0022, s, .0205, vs=rows, inner=True), 'can', 'H', bevel=0, sharp=50, cuts=[front(slit, .04, .2)] + holes, uv='keep', zone='h', type='metal', du=.5)
    # folded lip round the slit
    P = fillet(slit, 3)
    lip = []
    for a, b in zip(P, P[1:] + P[:1]):
        k = max(1, int((b - a).length / .014))
        lip += [a.lerp(b, i / k) for i in range(k)]
    pt = [s(R * math.asin(max(-1, min(1, p.x / R))), p.y) for p in lip]
    pt = [(x * 1.012, y, z * 1.012) for x, y, z in pt]
    m.add(wire(pt + pt[:1], .0021, 6, 1, 1.2), 'sEdge', 'H', bevel=0, sharp=70, zone='h', type='metal', nc=1)
    m.add(lathe([(y1 - .004, R - .001), (y1 - .004, R + .0036), (y1 + .0015, R + .0046), (y1 + .0055, R + .0026), (y1 + .0055, R - .0015), (y1 - .001, R - .0045), (y1 - .001, .091), (y1 + .002, .088), (y1 + .002, .084), (y1 - .001, .081), (y1 - .001, .05), (y1 + .0012, .046), (y1 - .001, .042), (y1 - .001, 0)], seg=44, axis='y'), 'sEdge', 'H', bevel=0, sharp=50, zone='h', type='metal')
    m.add(lathe([(y0 + .005, R - .0015), (y0 + .005, R + .0034), (y0, R + .0044), (y0 - .004, R + .002), (y0 - .004, R - .002), (y0, R - .004)], seg=44, axis='y'), 'sEdge', 'H', bevel=0, sharp=50, zone='h', type='metal', nc=1)
    # chin strap on bolted tabs
    cs = bent(R)
    for sx in (-1, 1):
        u = sx * R * 1.62
        m.add(plate(rrect(.022, .034, .004, u, -.066), .0024, bent(R + .0036), .012), 'bolt', 'H', bevel=.0006, edge=False, zone='h', type='metal', nc=1)
        studs(m, 'H', 'h', cs, [(u, -.058)], .0045, True)
    strip(m, 'H', 'h', [(-R - .001, -.078, -.006), (-.108, -.094, .012), (-.062, -.108, .042), (0, -.113, .055), (.062, -.108, .042), (.108, -.094, .012), (R + .001, -.078, -.006)], w=.0085)
    # ---- quilted vest under the signs, webbing and buckles
    q = lambda u, v: .0028 * (abs(math.sin(u * 52)) ** .5 * abs(math.sin(v * 52)) ** .5)
    vest = [(-.17, -.215, .02), (.17, -.215, .02), (.196, -.12, .02), (.196, .055, .03), (.135, .13, .04), (.122, .222, .01), (.07, .222, .01), (.045, .15, .03), (-.045, .15, .03), (-.07, .222, .01), (-.122, .222, .01), (-.135, .13, .04), (-.196, .055, .03), (-.196, -.12, .02)]
    for ry in (0, 180):
        m.add(plate(vest, .008, bent(.2, .705, .8, (0, .3, 0), ry, q), .0205), 'vestBlk', 'U', bevel=.002, zone='b', type='cloth')
    side_ = bent(.203, .72, c=(0, .3, 0))
    for sx in (-1, 1):
        strip(m, 'U', 'b', [(sx * .097, .455, .137), (sx * .1, .51, .104), (sx * .105, .553, .05), (sx * .108, .566, 0), (sx * .105, .55, -.055), (sx * .1, .51, -.103), (sx * .097, .455, -.137)], w=.021, t=.0034)
        buckle(m, 'U', 'b', bent(.2, .705, .8, (0, .3, 0)), sx * .096, .165, .05, .026, .0145)
        for y in (-.11, .03):
            a = sorted((sx * .2 * .86, sx * .2 * 2.28))
            band(m, 'U', 'b', side_, a[0], a[1], y, .03, t=.0046)
            buckle(m, 'U', 'b', side_, sx * .203 * 1.42, y, .024, .04, .004)
    # ---- road signs hammered to the body
    oct_ = [(.152 * math.cos(rad(22.5 + 45 * i)) / math.cos(rad(22.5)), .152 * math.sin(rad(22.5 + 45 * i)) / math.cos(rad(22.5)), .004) for i in range(8)]
    d1, d2 = dent(5, .005, 11), dent(8, .005, 11)
    hit = lambda u, v, P: sum(hole(u, v, *p, .012, .0045) for p in P)
    s1 = bent(.213, .725, .9, (0, .3, 0), 0, lambda u, v: d1(u, v) + hit(u, v, ((.085, .07), (-.095, -.05), (.03, -.11))) + .012 * max(0, (u + v - .16) / .08) ** 2)
    m.add(plate(oct_, .0042, s1, .0195), 'sStop', 'U', bevel=.001, uv='keep', zone='b', type='metal')
    studs(m, 'U', 'b', s1, [(-.05, .128), (.05, .128), (-.05, -.128), (.05, -.128), (-.128, 0), (.128, 0)], .0022, True)
    s2 = bent(.213, .74, .9, (0, .3, 0), 180, lambda u, v: d2(u, v) + hit(u, v, ((-.06, .09), (.08, -.03))) + .01 * max(0, (-u - v - .17) / .08) ** 2)
    m.add(plate(rrect(.27, .3, .018), .0042, s2, .0215), 'sWarn', 'U', bevel=.001, uv='keep', zone='b', type='metal')
    studs(m, 'U', 'b', s2, [(sx * .116, sy * .13) for sx in (-1, 1) for sy in (-1, 1)], .0022, True)
    for sx, n in SIDES:
        d = dent(11 + sx, .004, 14)
        sp = bent(.079, 1.02, .085, (0, -.008, 0), sx * 90, d)
        m.add(plate(rrect(.118, .064, .012, 0, -.058), .007, bent(.069, 1, .3, (0, -.008, 0), sx * 90), .016), 'vestBlk', 'A' + n, bevel=.0018, zone='l', type='cloth')
        m.add(plate(rrect(.128, .142, .022, 0, .018), .004, sp, .0205), 'sBlue' if sx > 0 else 'sGreen', 'A' + n, bevel=.001, uv='keep', zone='l', type='metal')
        studs(m, 'A' + n, 'l', sp, [(-.046, -.036), (.046, -.036), (-.046, .06), (.046, .06)], .0022, True)
        band(m, 'A' + n, 'l', bent(.0665, 1, c=(0, -.112, 0)), -math.pi * .0665, math.pi * .0665 - 1e-4, 0, .02)
        buckle(m, 'A' + n, 'l', bent(.0665, 1, c=(0, -.112, 0)), sx * .105, 0, .02, .028, .003)
        t = bent(.1035, 1, .6, (0, -.21, 0), sx * 12, dent(20 + sx, .0045, 12))
        m.add(plate(rrect(.14, .205, .018), .0042, t, .0235), 'sOrange' if sx > 0 else 'sChev', 'L' + n, bevel=.001, uv='keep', zone='l', type='metal')
        studs(m, 'L' + n, 'l', t, [(-.053, .085), (.053, .085), (-.053, -.085), (.053, -.085)], .0022, True)
        for y in (-.148, -.268):
            lr = .0965 if y > -.2 else .0935
            band(m, 'L' + n, 'l', bent(lr, 1, c=(0, y, 0)), .05, 2 * math.pi * lr - .05, 0, .024)
            buckle(m, 'L' + n, 'l', bent(lr, 1, c=(0, y, 0)), sx * lr * 1.45, 0, .022, .034, .003)
    knees(m, 'vestBlk', 'cloth')
    belt(m, (-1.05, 1.05, 1.6))
    # hood of the hoodie bunched behind the neck
    hood = wire([(-.1, .53, .055), (-.115, .552, 0), (-.088, .562, -.06), (0, .563, -.098), (.088, .562, -.06), (.115, .552, 0), (.1, .53, .055)], .03, 12, 3, 1.05)
    for v in hood.verts:
        v.co += Vector((1, 1, 1)) * .007 * noise.noise(v.co * 28)
    m.add(hood, 'hoodie', 'U', bevel=0, sharp=180, zone='b', type='cloth')
    return m


def metal():
    m = Model('metal')
    S = lambda **k: dict(zone='b', type='metal', **k)
    # ---- breastplate with a keel, pressed ribs and a welded reinforcement
    dn = dent(4, .003, 10)
    keel = lambda u: .017 * math.exp(-abs(u) / .045)
    pec = lambda u, v: .009 * (gauss(u, .085, .06) + gauss(u, -.085, .06)) * gauss(v, .085, .075)
    c1 = bent(.218, .705, 1.15, (0, .25, 0), 0, lambda u, v: keel(u) + pec(u, v) + dn(u, v) - .012 * max(0, (-v - .02) / .09) ** 2)
    chest = [(-.155, -.105, .012), (0, -.122, .03), (.155, -.105, .012), (.184, -.05, .02), (.182, .07, .02), (.142, .13, .04), (.148, .236, .012), (.082, .238, .012), (.05, .178, .03), (-.05, .178, .03), (-.082, .238, .012), (-.148, .236, .012), (-.142, .13, .04), (-.182, .07, .02), (-.184, -.05, .02)]
    m.add(plate(chest, .0062, c1, .0188), 'mvk', 'U', bevel=.0016, **S())
    rim = fillet(chest, 3)
    k0 = max(range(len(rim)), key=lambda i: rim[i].x * .2 - abs(rim[i].y - .236))
    neck = [p for p in rim if p.y > .168 and abs(p.x) < .09]
    m.add(wire([tuple(at_(c1, p.x, p.y - .003, .004)) for p in neck], .0046, 7, 2), 'mvkE', 'U', bevel=0, sharp=70, **S(nc=1))
    c1b = lambda u, v: at_(c1, u, v, .0062)
    pad = [(-.1, .02, .008), (0, -.012, .02), (.1, .02, .008), (.118, .1, .012), (.07, .135, .012), (-.07, .135, .012), (-.118, .1, .012)]
    m.add(plate(pad, .005, c1b, .0165), 'mvk2', 'U', bevel=.0012, **S())
    weld(m, 'U', 'b', c1, [(-.103, .018), (0, -.0155), (.103, .018)], .005)
    weld(m, 'U', 'b', c1, [(-.121, .1), (-.071, .139), (.071, .139), (.121, .1)], .005)
    studs(m, 'U', 'b', c1, [(sx * x, y) for sx in (-1, 1) for x, y in ((.118, .215), (.163, .05), (.165, -.035), (.135, -.09), (.07, -.1))], .003, r=.006)
    # belly lames slide under each other
    for j, (y, r) in enumerate(((-.135, .213), (-.197, .209))):
        l = bent(r, .69, 1.2, (0, .25, 0), 0, lambda u, v: keel(u) * .8 + dn(u, v + 1) + .003)
        w = .172 - .008 * j
        m.add(plate([(-w, y - .036, .01), (0, y - .046, .03), (w, y - .036, .01), (w, y + .04, .006), (-w, y + .04, .006)], .005, l, (.0158, .02)), 'mvk2' if j == 0 else 'mvk', 'U', bevel=.0014, **S())
        studs(m, 'U', 'b', l, [(sx * (w - .016), y - .02) for sx in (-1, 1)] + [(sx * .075, y - .03) for sx in (-1, 1)], .0024)
    # ---- back plate with a spine ridge and a cross weld
    bk = dent(6, .003, 10)
    c2 = bent(.217, .71, 1.1, (0, .26, 0), 180, lambda u, v: .01 * math.exp(-abs(u) / .03) + .007 * (gauss(u, .09, .05) + gauss(u, -.09, .05)) * gauss(v, .09, .07) + bk(u, v) + .003 * gauss(v, -.05, .006) + .003 * gauss(v, -.11, .006))
    m.add(plate([(-.15, -.215, .02), (.15, -.215, .02), (.176, -.15, .02), (.178, .07, .03), (.14, .13, .04), (.142, .215, .012), (.06, .222, .012), (-.06, .222, .012), (-.142, .215, .012), (-.14, .13, .04), (-.178, .07, .03), (-.176, -.15, .02)], .0062, c2, (.0192, .023)), 'mvk2', 'U', bevel=.0016, **S())
    weld(m, 'U', 'b', c2, [(-.17, .02), (.17, .02)], .004)
    studs(m, 'U', 'b', c2, [(sx * x, y) for sx in (-1, 1) for x, y in ((.115, .195), (.158, .05), (.158, -.13), (.09, -.195), (.03, .2))], .003, r=.006)
    side_ = bent(.21, .7, c=(0, .25, 0))
    for sx in (-1, 1):
        strip(m, 'U', 'b', [(sx * .112, .468, .13), (sx * .117, .52, .1), (sx * .122, .561, .05), (sx * .124, .573, 0), (sx * .122, .557, -.055), (sx * .117, .515, -.105), (sx * .112, .468, -.133)], 'boot', .024, .0042)
        for y in (-.12, .03):
            a = sorted((sx * .21 * .84, sx * .21 * 2.3))
            band(m, 'U', 'b', side_, a[0], a[1], y, .032, 'boot', .005, 0)
            buckle(m, 'U', 'b', side_, sx * .21 * 1.5, y, .026, .044, .0045)
    # gorget
    gs = bent(.092, 1.02, c=(0, .54, -.004), f=lambda u, v: .55 * max(0, .012 - v) ** 1.2)
    m.add(plate([(-.2, -.034, .01), (.2, -.034, .01), (.2, .018, .006), (-.2, .018, .006)], .0045, gs, (.0158, .01)), 'mvk', 'U', bevel=.0012, **S())
    nk = lathe([(.52, .078), (.545, .073), (.565, .076), (.585, .071), (.605, .074), (.63, .069), (.655, .066)], seg=24, axis='y')
    for v in nk.verts:
        v.co += Vector((v.co.x, v.co.y, 0)) * .12 * noise.noise(v.co * 40)
    m.add(nk, 'hoodieD', 'U', bevel=0, sharp=180, zone='b', type='cloth')
    # ---- layered pauldrons and bracers
    L = lambda **k: dict(zone='l', type='metal', **k)
    for sx, n in SIDES:
        for j in range(3):
            r = .086 - .004 * j
            w, yc = .158 - .014 * j, r * (.72 - .62 * j)
            pd = bent(r, 1, r, (0, -.012, 0), sx * 90, lambda u, v, j=j: dent(30 + j + sx, .003, 14)(u, v) + .0035 * gauss(v, r * (.72 - .62 * j) - .032, .006) + .004 * math.exp(-abs(u) / .03))
            m.add(plate(rrect(w, .078, .014, 0, yc), .005, pd, .0165), ('mvk', 'mvk2', 'mvk')[j], 'A' + n, bevel=.0014, **L())
            studs(m, 'A' + n, 'l', pd, [(-w / 2 + .014, yc - .018), (w / 2 - .014, yc - .018)], .0024)
        band(m, 'A' + n, 'l', bent(.066, 1, c=(0, -.13, 0)), -math.pi * .066, math.pi * .066 - 1e-4, 0, .022, 'boot')
        br = bent(.0575, .96, c=(0, -.15, 0), ry=sx * 78, f=lambda u, v: .006 * math.exp(-abs(u) / .02) - v * .06 + dent(40 + sx, .002, 16)(u, v))
        m.add(plate([(-.062, -.085, .012), (.062, -.085, .012), (.078, .075, .016), (-.078, .075, .016)], .0045, br, (.0158, .023)), 'mvk2', 'E' + n, bevel=.0012, **L())
        studs(m, 'E' + n, 'l', br, [(sy * .058, y) for sy in (-1, 1) for y in (-.055, .05)], .0022)
        for y in (-.1, -.2):
            q = .056 if y > -.15 else .05
            band(m, 'E' + n, 'l', bent(q, .95, c=(0, y, 0)), -math.pi * q, math.pi * q - 1e-4, 0, .018, 'boot', .0035)
    # ---- plate kilt hanging from the belt
    for i, a in enumerate((-1.08, -.37, .37, 1.08, math.pi - .66, math.pi, math.pi + .66)):
        # each plate is bent round the hips, keeled and flared at the hem
        fr = lambda u, v, a=a, i=i: bent(.203, .76, 0, (0, .855, 0), 0, lambda p, q: .008 * math.exp(-abs(p - a * .203) / .03) + .1 * max(0, .04 - q) ** 1.35 + dent(50 + i, .003, 11)(p - a * .203, q) + (.0035 if i % 2 else 0))(u + a * .203, v)
        m.add(plate([(-.058, -.112, .014), (0, -.128, .02), (.058, -.112, .014), (.063, .118, .008), (-.063, .118, .008)], .005, fr, (.0205, .034)), 'mvk' if i % 2 else 'mvk2', 'R', bevel=.0014, **L())
        studs(m, 'R', 'l', fr, [(-.042, .1), (.042, .1), (-.042, -.095), (.042, -.095)], .0024)
    knees(m, 'mvk', 'metal')
    belt(m, ())
    # ---- welded face mask: brow ridge, nose keel, angled eye holes, breathing holes
    H = lambda **k: dict(zone='h', type='metal', **k)
    md = dent(9, .002, 18)

    def ff(u, v):
        nose = .013 * math.exp(-abs(u) / .012) * gauss(v, -.012, .045)
        brow = .0065 * gauss(v, .036, .011) * (1 - .4 * gauss(u, 0, .012))
        cheek = .006 * (gauss(u, .05, .022) + gauss(u, -.05, .022)) * gauss(v, -.022, .022)
        jaw = -.006 * max(0, abs(u) - .03) / .05 * gauss(v, -.085, .035)
        return nose + brow + cheek + jaw + md(u, v)
    ms = bent(.095, 1.36, .19, (0, .045, .004), 0, ff)
    face = [(-.034, -.112, .012), (.034, -.112, .012), (.07, -.078, .016), (.098, -.02, .01), (.1, .06, .02), (.07, .108, .02), (-.07, .108, .02), (-.1, .06, .02), (-.098, -.02, .01), (-.07, -.078, .016)]
    eyes = [front([(sx * .012, .049, .004), (sx * .06, .051, .006), (sx * .063, .067, .005), (sx * .04, .072, .006), (sx * .013, .0655, .004)][::sx], .03, .2) for sx in (-1, 1)]
    air = [cyl(.0034, .06, .2, sx * (.017 + .0115 * i), -.02 - .014 * j - .002 * i, 6) for sx in (-1, 1) for i in range(3) for j in range(2)]
    m.add(plate(face, .005, ms, (.0127, .0118)), 'mvk', 'H', bevel=.0011, cuts=eyes + air, **H())
    for sx in (-1, 1):  # bolted cheek plates
        ck = lambda u, v: at_(ms, u, v, .0046)
        m.add(plate([(sx * .056, -.05, .006), (sx * .088, -.03, .006), (sx * .09, .0, .006), (sx * .06, -.008, .006)][::sx], .0035, ck, .011), 'mvk2', 'H', bevel=.001, **H())
        studs(m, 'H', 'h', ms, [(sx * .083, -.01), (sx * .064, -.04)], .0062, r=.0042)
    weld(m, 'H', 'h', ms, [(0, -.045), (0, -.106)], .0028, .0028)
    weld(m, 'H', 'h', ms, [(-.092, .052), (-.05, .0565), (0, .05), (.05, .0565), (.092, .052)], .0028, .0028)
    studs(m, 'H', 'h', ms, [(sx * x, y) for sx in (-1, 1) for x, y in ((.03, .094), (.066, .092), (.09, .062))], .0024, r=.0044)
    # ---- balaclava: sides and back of the head
    m.add(plate([(.092, -.1, .01), (.505, -.1, .01), (.505, .11, .05), (.092, .11, .05)], .003, bent(.095, 1.14, .2, (0, .045, -.002)), .034), 'hoodieD', 'H', bevel=0, sharp=180, zone='h', type='cloth')
    # ---- cloth hood over the head
    bm, rows, N, K = bmesh.new(), [], 26, 14
    for i in range(K + 1):
        t = i / K
        ph = rad(lerp(-34, 90, t))
        c = max(0, math.cos(ph)) ** .55 if i < K else 0
        z = -.012 - math.sin(ph) * .122
        row = []
        for j in range(N + 1):
            a = lerp(-1, 1, j / N)
            w, h = .113 * c, .125 * c
            if abs(a) < .62:
                g = a / .62 * math.pi / 2
                x, y = math.sin(g) * w, .062 + math.cos(g) * h
            else:
                q = (abs(a) - .62) / .38
                x, y = math.copysign(w * (1 - .16 * math.sin(q * math.pi * .5)), a), .062 - q * .142
            p = V(x, y, z + (.012 * math.cos(a * math.pi / 2) if i < 2 else 0))
            n = Vector((p.x, p.y - .012, p.z - .05)).normalized()
            fold = .0045 * math.sin(a * 21 + 3 * t + 2 * math.sin(t * 7)) * (.3 + .7 * abs(a)) + .006 * noise.noise(p * 26)
            row.append(bm.verts.new(p + n * fold))
        rows.append(row)
    for A, B in zip(rows, rows[1:]):
        for j in range(N):
            bm.faces.new((A[j], A[j + 1], B[j + 1], B[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    hem = [(v.co.x, v.co.z, -v.co.y) for v in rows[0]]
    bmesh.ops.solidify(bm, geom=bm.faces[:] + bm.edges[:] + bm.verts[:], thickness=.004)
    m.add(bm, 'hoodieD', 'H', bevel=0, sharp=80, zone='h', type='cloth')
    m.add(wire(hem, .0052, 7, 1), 'hoodieD', 'H', bevel=0, sharp=180, zone='h', type='cloth', nc=1)
    cape = wire([(-.112, .53, .05), (-.135, .553, 0), (-.105, .56, -.065), (0, .556, -.108), (.105, .56, -.065), (.135, .553, 0), (.112, .53, .05)], .026, 12, 3, 1.1)
    for v in cape.verts:
        v.co += Vector((1, 1, 1)) * .008 * noise.noise(v.co * 24)
    m.add(cape, 'hoodieD', 'U', bevel=0, sharp=180, zone='b', type='cloth')
    return m


def hose(m, node, zone, pts, r=.0125, pitch=.0085, mat='rubber'):
    """corrugated breathing hose"""
    P = catmull([Vector(p) for p in pts], 12)
    L = [0]
    for a, b in zip(P, P[1:]):
        L.append(L[-1] + (b - a).length)
    n = int(L[-1] / pitch) * 2
    Q, k = [], 0
    for i in range(n + 1):
        d = L[-1] * i / n
        while k < len(P) - 2 and d > L[k + 1]:
            k += 1
        Q.append(tuple(P[k].lerp(P[k + 1], (d - L[k]) / max(L[k + 1] - L[k], 1e-9))))
    bm = wire(Q, r, 9, 1)
    bm.verts.ensure_lookup_table()
    for i in range(n + 1):
        c = sum((bm.verts[i * 9 + j].co for j in range(9)), Vector()) / 9
        for j in range(9):
            v = bm.verts[i * 9 + j]
            v.co = c + (v.co - c) * (1 if i % 2 else .8)
    m.add(bm, mat, node, bevel=0, sharp=180, zone=zone, type='rubber', nc=1)


def hazmat():
    m = Model('hazmat')
    # ---- hood: one profile gives the cloth, the visor, its gasket and the straps
    prof = catmull([(y, q, 0) for y, q in ((-.137, .137), (-.115, .122), (-.09, .112), (-.05, .112), (0, .1155), (.05, .116), (.1, .11), (.14, .0955), (.17, .0735), (.189, .043), (.1985, .0002))], 3)

    def rad_(y):
        for a, b in zip(prof, prof[1:]):
            if y <= b.x:
                return lerp(a.y, b.y, max(0, (y - a.x) / (b.x - a.x)))
        return 0

    def hs(h=0., g=None):
        def s(u, v):
            a = u / .116
            q = rad_(v) + h + (g(a, v) if g else 0)
            return (math.sin(a) * q, v, math.cos(a) * q * 1.12)
        return s
    bm = lathe([(p.x, p.y) for p in prof], seg=36, axis='y')
    for v in bm.verts:
        x, y, z = v.co.x, v.co.z, -v.co.y
        a = math.atan2(x, z)
        back = .5 - .5 * math.cos(a)
        k = 1 + (.03 * math.sin(a * 11 + y * 30) * gauss(y, -.12, .035) + .022 * math.sin(y * 62 + 1.6 * math.sin(a * 2)) * back + .07 * noise.noise(v.co * 24) * (.25 + .75 * back))
        v.co = V(x * k, y, z * 1.12 * k)
    m.add(bm, 'suit', 'H', bevel=0, sharp=180, zone='h', type='rubber')
    win = [(-.06, -.03, .02), (.06, -.03, .02), (.108, .015, .03), (.104, .112, .03), (.05, .137, .03), (-.05, .137, .03), (-.104, .112, .03), (-.108, .015, .03)]
    m.add(plate(win, .003, hs(.004), .03), 'black', 'H', bevel=0, sharp=180, zone='h', type='glass', nc=1)
    m.add(plate(win, .003, hs(.0085, lambda a, v: .009 * math.cos(min(1.4, abs(a))) ** 2 * gauss(v, .05, .08)), (.0135, .0135)), 'visor', 'H', bevel=0, sharp=180, zone='h', type='glass')
    rim = fillet(win, 5)
    g = [at_(hs(), p.x, p.y, .0065) for p in rim]
    m.add(wire(g + g[:1], .0068, 8, 1), 'rubber', 'H', bevel=0, sharp=180, zone='h', type='rubber', nc=1)
    studs(m, 'H', 'h', hs(), [(sx * u, v) for sx in (-1, 1) for u, v in ((.03, -.03), (.03, .137), (.107, .045), (.105, .09))], .0115, r=.0044)
    # ---- respirator: rubber cone, exhale valve, two angled canisters, head straps
    cone = lathe([(.085, .064), (.118, .0625), (.128, .057), (.142, .052), (.156, .041), (.163, .029), (.165, 0)], seg=26)
    m.add(move(cone, Matrix.Translation(V(0, -.06, 0)) @ Matrix.Diagonal((1, 1, .84, 1))), 'rubber', 'H', bevel=0, sharp=50, zone='h', type='rubber')
    m.add(lathe([(.158, .023), (.168, .0235), (.1755, .0215), (.178, .017), (.178, 0)], y=-.06, seg=20), 'poly', 'H', bevel=.0006, zone='h', type='rubber')
    m.add(join(*[box(.026 - abs(i) * .007, .0028, .002, 0, -.06 + i * .0072, .1784) for i in (-1, 0, 1)]), 'black', 'H', bevel=0, zone='h', type='rubber', nc=1)
    for sx in (-1, 1):
        M = Matrix.Translation(V(sx * .04, -.07, .127)) @ rot(rx=10, ry=sx * 47)
        m.add(move(lathe([(0, .021), (.006, .021), (.0075, .031), (.011, .0335), (.0165, .0335), (.0175, .032), (.0195, .032), (.0205, .0335), (.0265, .0335), (.0275, .032), (.0295, .032), (.0305, .0335), (.041, .0335), (.044, .031), (.044, .0275), (.042, .0265), (.042, 0)], seg=26), M), 'poly', 'H', bevel=0, sharp=34, zone='h', type='metal')
        m.add(move(lathe([(.0325, .0334), (.0325, .0342), (.0385, .0342), (.0385, .0334)], seg=26), M), 'red', 'H', bevel=0, zone='h', type='metal', nc=1)
        m.add(join(*[move(cyl(.0034, .0415, .0424, math.sin(b) * q, math.cos(b) * q, 7), M) for q, k in ((0, 1), (.0095, 6), (.0185, 10)) for b in (2 * math.pi * i / k for i in range(k))]), 'black', 'H', bevel=0, zone='h', type='metal', nc=1)
    for y0, y1 in ((-.045, .02), (-.075, -.085)):
        for sx in (-1, 1):
            q = [(sx * .116 * a, lerp(y0, y1, ss_(a, .45, 2.2))) for a in (.45, .7, .95, 1.2, 1.45, 1.7, 1.95, 2.2, 2.5, 2.8, 3.142)]
            strip(m, 'H', 'h', [at_(hs(), u, v, .0055) for u, v in q], w=.0065, t=.0019)
    # ---- coverall: storm flap with snaps, chest patch, pocket
    T = lambda h=0., ry=0, f=None: bent(.2385 + h, .7, 1.2, (0, .4, 0), ry, f)
    fold = lambda u, v: .0022 * math.sin(v * 70 + u * 14) + dent(3, .002, 14)(u, v)
    m.add(plate([(-.021, -.4, .004), (.026, -.4, .004), (.026, .085, .01), (-.021, .085, .01)], .008, T(0, 0, fold), (.02, .024)), 'suit', 'U', bevel=.0022, zone='b', type='rubber')
    studs(m, 'U', 'b', T(), [(.016, -.37 + .085 * i) for i in range(5)], .0062, r=.0048)
    m.add(plate(rrect(.076, .084, .008, .142, -.045), .0035, T(.004), .02), 'sWarn', 'U', bevel=0, edge=False, uv='keep', zone='b', type='cloth')
    # ---- harness over the shoulders, chest and hips
    for sx in (-1, 1):
        fr = [at_(T(), sx * u, v, .0035) for u, v in ((.087, -.475), (.09, -.32), (.092, -.2), (.095, -.08), (.098, .03), (.1, .095))]
        bk = [at_(T(0, 180), -sx * u, v, .0035) for u, v in ((.098, .095), (.092, .03), (.085, -.05))]
        strip(m, 'U', 'b', fr + [(sx * .108, .55, .075), (sx * .113, .574, .01), (sx * .109, .554, -.065)] + bk, w=.018, t=.0036, nc=0)
        buckle(m, 'U', 'b', T(), sx * .0945, -.1, .046, .04, .009)
        m.add(plate(rrect(.048, .1, .012, sx * .099, .05), .009, T(.006), .025), 'vestBlk', 'U', bevel=.002, zone='b', type='cloth')
        buckle(m, 'U', 'b', T(), sx * .092, -.21, .044, .03, .009, turn=90)
    band(m, 'U', 'b', T(.002), -.377, .377, -.21, .03, t=.005, nc=0)
    band(m, 'U', 'b', T(.002, 180), -.377, .377, -.21, .03, t=.005, nc=0)
    w = bent(.203, .752, c=(0, -.06, 0))
    band(m, 'U', 'b', w, -math.pi * .203, math.pi * .203 - 1e-4, 0, .046, t=.006, nc=0)
    buckle(m, 'U', 'b', w, 0, 0, .056, .05, .0055)
    for a in (-1.15, 1.75):
        M = at(w, a * .203, -.015, .02)
        m.add(move(_flat([(p.x, p.y) for p in fillet(rrect(.066, .084, .01))], -.018, .015), M), 'vestBlk', 'U', bevel=.005, zone='b', type='cloth')
        m.add(move(_flat([(p.x, p.y) for p in fillet([(-.035, -.006, .012), (.035, -.006, .012), (.035, .045, .004), (-.035, .045, .004)])], .014, .0185), M), 'vestBlk', 'U', bevel=.0018, zone='b', type='cloth')
    M = at(w, .62 * .203, -.012, .016)  # radiation meter on the belt
    m.add(move(_flat([(p.x, p.y) for p in fillet(rrect(.05, .074, .006))], -.014, .013), M), 'poly', 'U', bevel=.0022, zone='b', type='metal')
    m.add(move(_flat([(p.x, p.y) for p in fillet(rrect(.036, .024, .003, 0, .016))], .0128, .0138), M), 'white', 'U', bevel=0, zone='b', type='metal', nc=1)
    m.add(move(_flat([(-.001, .007), (.0008, .007), (.011, .024), (.0095, .025)], .0137, .0144), M), 'red', 'U', bevel=0, zone='b', type='metal', nc=1)
    m.add(join(*[move(dome(.0048, .005), M @ Matrix.Translation((x, -.016, .013))) for x in (-.012, .012)]), 'bolt', 'U', bevel=0, sharp=70, zone='b', type='metal', nc=1)
    # ---- backpack: frame, twin bottles, valves, manifold with a gauge
    m.add(front(rrect(.21, .37, .03, 0, .285), -.186, -.168), 'poly', 'U', bevel=.004, zone='b', type='armor')
    for sx in (-1, 1):
        x, z = sx * .06, -.241
        m.add(lathe([(.082, 0), (.0825, .03), (.09, .046), (.103, .0545), (.12, .0555), (.425, .0555), (.446, .051), (.463, .0385), (.472, .0215), (.476, .0155), (.486, .0155)], x=x, seg=24, axis='y', at=z), 'tank', 'U', bevel=0, sharp=60, zone='b', type='metal')
        m.add(lathe([(.484, .0125), (.487, .0165), (.512, .0165), (.515, .0125), (.522, .007)], x=x, seg=14, axis='y', at=z), 'bare', 'U', bevel=.0008, edge=False, zone='b', type='metal')
        m.add(lathe([(.52, .006), (.522, .0165), (.525, .019), (.531, .019), (.534, .016), (.534, 0)], x=x, seg=12, axis='y', at=z), 'red', 'U', bevel=0, zone='b', type='metal')
        for y in (.165, .375):
            m.add(lathe([(y - .013, .0562), (y - .012, .0592), (y + .012, .0592), (y + .013, .0562)], x=x, seg=24, axis='y', at=z), 'vestBlk', 'U', bevel=0, sharp=50, zone='b', type='armor', nc=1)
    for y in (.165, .375):
        m.add(box(.03, .03, .05, 0, y, -.215), 'steelC', 'U', bevel=.003, zone='b', type='metal', nc=1)
    m.add(cylx(.0075, -.05, .05, .5, -.241, 12), 'bare', 'U', bevel=0, edge=False, zone='b', type='metal', nc=1)
    m.add(box(.03, .032, .032, 0, .5, -.241), 'steelC', 'U', bevel=.003, zone='b', type='metal')
    m.add(lathe([(-.257, .012), (-.262, .02), (-.2735, .0205), (-.2738, .0188), (-.2715, .0184)], y=.5, seg=20), 'bare', 'U', bevel=0, edge=False, sharp=40, zone='b', type='metal', nc=1)
    m.add(cyl(.0184, -.2735, -.2728, 0, .5, 20), 'white', 'U', bevel=0, zone='b', type='metal', nc=1)
    m.add(box(.0016, .013, .0008, .003, .505, -.2742, rz=-28), 'red', 'U', bevel=0, zone='b', type='metal', nc=1)
    # ---- regulator on the chest and the hoses
    cz = at_(T(), 0, -.06, 0)
    m.add(lathe([(cz[2] - .006, .034), (cz[2] + .014, .034), (cz[2] + .017, .031), (cz[2] + .017, .026), (cz[2] + .021, .0245), (cz[2] + .023, .02), (cz[2] + .023, 0)], y=cz[1], seg=24), 'poly', 'U', bevel=.0006, zone='b', type='metal')
    m.add(lathe([(cz[2] + .0165, .0325), (cz[2] + .0185, .0315), (cz[2] + .0185, .0275), (cz[2] + .0165, .0265)], y=cz[1], seg=24), 'bare', 'U', bevel=0, edge=False, zone='b', type='metal', nc=1)
    hose(m, 'U', 'b', [(.016, .5, -.245), (.06, .555, -.235), (.125, .605, -.15), (.163, .607, -.03), (.158, .565, .085), (.115, .47, .172), (.07, .385, .19), (.028, .345, .178)])
    hose(m, 'U', 'b', [(0, .37, .178), (-.006, .42, .205), (-.004, .48, .205), (0, .535, .165), (0, .56, .13)], .0135)
    # ---- arms and legs: gauntlets, taped boots, knee and thigh patches
    for sx, n in SIDES:
        m.add(lathe([(-.325, .043), (-.3, .049), (-.27, .0545), (-.222, .062), (-.216, .0655), (-.21, .0655), (-.206, .061)], seg=24, axis='y'), 'rubber', 'E' + n, bevel=0, sharp=60, zone='l', type='rubber')
        band(m, 'E' + n, 'l', bent(.0605, 1, c=(0, -.196, .001)), -math.pi * .0605, math.pi * .0605 - 1e-4, 0, .02)
        for y, q in ((-.612, .0985), (-.655, .0905)):
            band(m, 'L' + n, 'l', bent(q, 1, c=(0, y, 0)), -math.pi * q, math.pi * q - 1e-4, 0, .026)
            buckle(m, 'L' + n, 'l', bent(q, 1, c=(0, y, 0)), sx * q * 1.35, 0, .022, .034, .003)
        th = bent(.109, 1.02, c=(0, -.21, 0), ry=sx * 62)
        m.add(plate(rrect(.105, .12, .012, 0, -.012), .014, th, .02), 'suit', 'L' + n, bevel=.004, zone='l', type='rubber')
        m.add(plate([(-.056, .016, .012), (.056, .016, .012), (.056, .054, .004), (-.056, .054, .004)], .006, bent(.118, 1.02, c=(0, -.21, 0), ry=sx * 62), .02), 'suit', 'L' + n, bevel=.0016, zone='l', type='rubber')
        studs(m, 'L' + n, 'l', bent(.118, 1.02, c=(0, -.21, 0), ry=sx * 62), [(-.036, .027), (.036, .027)], .003, r=.0052)
    knees(m, 'vestBlk', 'cloth', .1085)
    return m


def ss_(x, a, b):
    t = max(0, min(1, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def at_(surf, u, v, h):
    """game-space point lifted h above the surface"""
    p = at(surf, u, v, h).translation
    return (p.x, p.z, -p.y)


def bodyshape(node, roles, kit):
    """distance from the joint's vertical axis to the mannequin, looked up by angle and height"""
    J = json.load(open(os.path.join(here, 'body.json')))
    P, F = [], []
    for p in J[kit]:
        if p['node'] == node and p['role'] in roles:
            F += [[i + len(P) for i in p['f'][k:k + 3]] for k in range(0, len(p['f']), 3)]
            P += [V(*(c / 1000 for c in p['v'][k:k + 3])) for k in range(0, len(p['v']), 3)]
    T = BVHTree.FromPolygons(P, F)

    def r(a, y, o=(0, 0, 0), el=0., d=.004):
        D = V(math.sin(a) * math.cos(el), math.sin(el), math.cos(a) * math.cos(el))
        c = V(o[0], y + o[1], o[2])
        h = T.ray_cast(c + D * .6, -D, .6)
        return .6 - h[3] if h[0] else d
    return r


def grid(f, na, nv, closed=True, holes=(), jag=.42, us=1):
    """single cloth sheet f(i/na, j/nv) -> game point, with its own UVs; holes: cells left out"""
    bm = bmesh.new()
    uvl = bm.loops.layers.uv.new('UVMap')
    n = na if closed else na + 1
    R = [[bm.verts.new(V(*f(i / na, j / nv))) for i in range(n)] for j in range(nv + 1)]
    for i, j in {(a + p, b + q) for a, b in holes for p in (0, 1) for q in (0, 1)}:  # torn, not cut
        R[j][i % n].co = V(*f((i + jag * math.sin(i * 7.3 + j * 3.1)) / na, (j + jag * math.sin(i * 2.7 + j * 5.9)) / nv))
    for j in range(nv):
        for i in range(na):
            if (i, j) in holes:
                continue
            q = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            fc = bm.faces.new([R[b][a % n] for a, b in q])
            for l, (a, b) in zip(fc.loops, q):
                l[uvl].uv = (a * us / na - i * us // na, b / nv)  # stays inside 0..1, na must divide by us
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def twist(pts, r, step=.0115, seg=5, pitch=.034, seed=0, smooth=6):
    """laid rope: a tube with two lobes turning along its length"""
    P = catmull([Vector(p) for p in pts], smooth) if smooth > 1 else [Vector(p) for p in pts]
    L = [0]
    for a, b in zip(P, P[1:]):
        L.append(L[-1] + (b - a).length)
    n, Q, k = max(3, int(L[-1] / step)), [], 0
    for i in range(n + 1):
        d = L[-1] * i / n
        while k < len(P) - 2 and d > L[k + 1]:
            k += 1
        Q.append(tuple(P[k].lerp(P[k + 1], (d - L[k]) / max(L[k + 1] - L[k], 1e-9))))
    bm = wire(Q, r, seg, 1)
    bm.verts.ensure_lookup_table()
    for i in range(n + 1):
        c = sum((bm.verts[i * seg + j].co for j in range(seg)), Vector()) / seg
        for j in range(seg):
            v = bm.verts[i * seg + j]
            v.co = c + (v.co - c) * (1 + .24 * math.cos(2 * (2 * math.pi * j / seg - 2 * math.pi * L[-1] * i / n / pitch) + seed))
    return bm


def burlap():
    m = Model('burlap')
    C = dict(type='cloth')
    # ---- poncho: sack cloth hanging in folds, gathered by a rope, torn hem and holes
    XR = catmull([(t, r, 0) for t, r in ((0, .214), (.2, .191), (.55, .216), (.75, .234), (.88, .23), (.95, .172), (1, .078))], 8)
    ZR = catmull([(t, r, 0) for t, r in ((0, .157), (.2, .14), (.55, .161), (.75, .161), (.88, .143), (.95, .113), (1, .064))], 8)

    pel, tor = bodyshape('R', ('pel',), 'baggy'), bodyshape('U', ('tor',), 'baggy')

    def at_t(P, t):
        for a, b in zip(P, P[1:]):
            if t <= b.x:
                return lerp(a.y, b.y, max(-.6, (t - a.x) / max(b.x - a.x, 1e-6)))
        return P[-1].y

    def pr(a, y, h=0.):
        """poncho point at angle a (0 = front) and height y in torso space"""
        t = (y + .14) / .72
        k = (.0105 * math.sin(a * 9 + 1.3) + .005 * math.sin(a * 17) + .004 * math.sin(a * 5 + y * 9)) * ss_(.55 - t, 0, .5) * (1 - .85 * gauss(t, .2, .045))
        k += .004 * math.sin(a * 23 + 2 * math.sin(a * 3)) * gauss(t, .2, .1) * (1 - gauss(t, .2, .02))  # gathers above and below the rope
        k += .006 * noise.noise(Vector((math.sin(a) * 2.2, math.cos(a) * 2.2, y * 13))) * ss_(1.02 - t, 0, .15) * (1 - gauss(t, .2, .03))
        x, z = math.sin(a) * (at_t(XR, t) + k), math.cos(a) * (at_t(ZR, t) + k)
        if y < .12:  # never let the trousers show through
            q, b = math.hypot(x, z), math.atan2(x, z)
            w = max(pel(b, y + .95), pel(b, y + .94), pel(b, y + .96), tor(b, y)) + .006
            if q < w:
                x, z = x * w / q, z * w / q
        return (x + math.sin(a) * h, y, z + math.cos(a) * h)
    hem = lambda a: -.15 - .02 * noise.noise(Vector((math.sin(a) * 4, math.cos(a) * 4, 3))) - .013 * abs(math.sin(a * 8.5 + math.sin(a * 3) * 2)) - .012 * math.cos(a * 2)
    NA, NV = 88, 34
    holes = {(9, 5), (10, 5), (9, 6), (61, 9), (62, 9), (62, 10), (30, 3), (31, 3), (79, 14), (47, 5), (47, 6)}
    sheet = grid(lambda i, j: pr(2 * math.pi * i, lerp(hem(2 * math.pi * i), .58, j)), NA, NV, True, holes, us=2)
    m.add(sheet, 'burlapD', 'U', bevel=0, sharp=180, uv='keep', zone='b', **C)
    m.add(wire([pr(2 * math.pi * i / 40, .578, .002 + .002 * math.sin(i * 2.1)) for i in range(41)], .0058, 7, 1), 'burlapD', 'U', bevel=0, sharp=180, zone='b', nc=1, **C)
    fr = []
    for i in range(54):  # loose threads along the hem
        a = 2 * math.pi * (i + .5 * math.sin(i * 5.1)) / 54
        y, l = hem(a), .013 + .016 * abs(math.sin(i * 3.7))
        p, q = pr(a, y), pr(a + .03 * math.sin(i * 2.9), y - l, .002 * math.sin(i))
        fr.append(wire([p, tuple(lerp(u, v, .5) + .0015 * math.sin(i * 1.3 + k) for k, (u, v) in enumerate(zip(p, q))), q], .00125, 3, 1))
    m.add(join(*fr), 'rope', 'U', bevel=0, sharp=180, zone='b', nc=1, **C)
    # sewn-on patches with big stitches
    for a, y, w, h, mat, tl in ((.88, .09, .085, .075, 'cap', .1), (-2.35, .47, .07, .075, 'bandana', -.14), (-.72, -.075, .07, .065, 'boot', .12), (2.3, -.07, .08, .07, 'cap', -.1)):
        sf = lambda u, v, a=a, y=y, tl=tl: pr(a + (u * math.cos(tl) - v * math.sin(tl)) / .19, y + u * math.sin(tl) + v * math.cos(tl), .0022)
        m.add(plate(rrect(w, h, .006), .0022, sf, .017), mat, 'U', bevel=0, sharp=180, zone='b', nc=1, **C)
        st = []
        for sx in (-1, 1):
            st += [wire([at_(sf, sx * (w / 2 - .007), v, .0022), at_(sf, sx * (w / 2 + .005), v + .002, .003)], .0011, 4, 1) for v in np.linspace(-h / 2 + .009, h / 2 - .009, 5)]
            st += [wire([at_(sf, u, sx * (h / 2 - .007), .0022), at_(sf, u + .002, sx * (h / 2 + .005), .003)], .0011, 4, 1) for u in np.linspace(-w / 2 + .009, w / 2 - .009, 5)]
        m.add(join(*st), 'rope', 'U', bevel=0, sharp=180, zone='b', nc=1, **C)
    # ---- rope belt, two turns and a knot with frayed ends
    for k in range(2):
        m.add(twist([pr(2 * math.pi * i / 48, .009 - .0125 * k + .003 * math.sin(i * .7 + k * 2), .004) for i in range(49)], .0062, smooth=1, seed=k), 'rope', 'U', bevel=0, sharp=180, zone='b', nc=1, **C)
    K = lambda u, v, h: at_(lambda p, q: pr(.5 + p / .17, q), u, v, h)
    m.add(ball(.0135, *K(0, .003, .009), 1, .95, .8, 10, 7), 'rope', 'U', bevel=0, sharp=180, zone='b', nc=1, **C)
    for s in (-1, 1):
        m.add(twist([K(0, .003, .012), K(s * .024, .022, .016), K(s * .042, .012, .013), K(s * .03, -.007, .012), K(0, .001, .013)], .0052, seed=s), 'rope', 'U', bevel=0, sharp=180, zone='b', nc=1, **C)
        e = K(s * .022 + .004, -.118 - s * .012, .008)
        m.add(twist([K(s * .004, -.004, .013), K(s * .012, -.03, .012), K(s * .014, -.075, .01), e], .0052, seed=s), 'rope', 'U', bevel=0, sharp=180, zone='b', nc=1, **C)
        m.add(join(*[wire([e, (e[0] + .006 * math.sin(q * 2.1), e[1] - .02, e[2] + .006 * math.cos(q * 2.1))], .0011, 3, 1) for q in range(6)]), 'rope', 'U', bevel=0, sharp=180, zone='b', nc=1, **C)

    # ---- boards: split ends, cracks, bent nails, rope lashing
    def board(node, zone, M, w, y0, y1, t, sd):
        R = random.Random(sd)
        end = lambda y, s: [(x * w / 2 * .97, y + s * R.uniform(-.011, .004)) for x in ((-.98, -.55, -.2, .1, .5, .98) if s < 0 else (.98, .6, .25, -.15, -.5, -.98))]
        b = _flat(end(y0, -1) + [(w / 2, lerp(y0, y1, .4) + R.uniform(-.02, .02))] + end(y1, 1) + [(-w / 2, lerp(y0, y1, .6) + R.uniform(-.02, .02))], -t / 2, t / 2)
        x, l = R.uniform(-.25, .25) * w, R.uniform(.05, .09)
        cr = _flat([(x - .0016, y1 + .02), (x + .0012, y1 - l), (x + .003, y1 + .02)], -.1, .1)
        kn = Matrix.Rotation(R.uniform(-.035, .035), 4, 'Z')
        m.add(move(b, M @ kn), 'plankD', node, bevel=.0022, seg=1, cuts=[move(cr, M @ kn)], zone=zone, type='wood')
        for y in (y0 + .028, y1 - .03):
            N = M @ kn @ Matrix.Translation((R.uniform(-.2, .2) * w, y, t / 2))
            m.add(move(dome(.0046, .0026), N), 'bolt', node, bevel=0, edge=False, sharp=70, zone=zone, type='metal', nc=1)
    front_ = lambda ry: bent(.226, .725, c=(0, .3, 0), ry=ry)
    for ry, xs, h0, h1 in ((0, (-.108, -.036, .036, .108), -.145, .145), (180, (-.074, 0, .074), -.135, .14)):
        for i, x in enumerate(xs):
            board('U', 'b', at(front_(ry), x, 0, .012), .067, h0 - .01 * (i % 2) - .006, h1 + (.012, -.008, .006, -.012)[i], .0165, 10 * ry + i)
    board('U', 'b', at(front_(0), 0, -.004, .0285) @ Matrix.Rotation(rad(74), 4, 'Z'), .043, -.125, .128, .0125, 7)

    def over(x, h=.006):
        """height of the poncho above (x, z), for ropes that cross the shoulder"""
        def y(z):
            q = .579
            while q > .3:
                t = (q + .14) / .72
                if (x / at_t(XR, t)) ** 2 + (z / at_t(ZR, t)) ** 2 <= 1:
                    break
                q -= .002
            return q + h
        return y
    for sx in (-1, 1):
        f, b = at_(front_(0), sx * .099, .118, .027), at_(front_(180), -sx * .079, .112, .027)
        y = over(abs(f[0]) + .004)
        mid = [(sx * (abs(f[0]) + .004), y(z), z) for z in (.095, .06, .025, -.015, -.05, -.085)]
        m.add(twist([at_(front_(0), sx * .103, .085, .026), f] + mid + [b, at_(front_(180), -sx * .082, .08, .026)], .0062, seed=sx), 'rope', 'U', bevel=0, sharp=180, zone='b', nc=1, **C)
    for y in (.075, -.095):
        q = []
        for i in range(57):
            a = 2 * math.pi * i / 56
            p = pr(a, .3 + y + .003 * math.sin(i * .9), .004)
            for ry, lim in ((0, .72), (180, .55)):
                d = math.atan2(math.sin(a - rad(ry)), math.cos(a - rad(ry)))
                if abs(d) < lim:
                    p = at_(front_(ry), d * .2 * 1.02, y, .0245 + .002 * math.sin(i))
            q.append(p)
        m.add(twist(q, .0056, smooth=1, seed=y), 'rope', 'U', bevel=0, sharp=180, zone='b', nc=1, **C)
    # ---- shoulder pad cut from a tyre, burlap wound round the forearms
    Z = dict(zone='l')
    ty = bent(.0765, 1, .08, (0, -.012, 0), 90)
    m.add(plate([(-.062, -.05, .012), (.062, -.05, .012), (.07, .04, .02), (.045, .115, .02), (-.045, .115, .02), (-.07, .04, .02)], .007, ty, .0175), 'rubber', 'AR', bevel=.0016, edge=False, type='rubber', **Z)
    tr = [plate([(p.x + x, p.y + v) for p in fillet([(-.013, -.0085), (.011, -.0035), (.013, .0085), (-.011, .0035)][::1])], .006, lambda a, b: at_(ty, a, b, .006), 1) for v in np.arange(-.036, .1, .0205) for x in (-.038, 0, .038) if abs(x) < .03 or v < .07]
    m.add(join(*tr), 'rubber', 'AR', bevel=0, edge=False, sharp=40, type='rubber', nc=1, **Z)
    for y in (-.066, -.03):
        m.add(twist([at_(bent(.0715, 1, c=(0, y, 0)), 2 * math.pi * .0715 * i / 26, .003 * math.sin(i), .001 + (.0135 if abs(math.atan2(math.sin(2 * math.pi * i / 26 - math.pi / 2), math.cos(2 * math.pi * i / 26 - math.pi / 2))) < .85 else 0)) for i in range(27)], .0046, smooth=1), 'rope', 'AR', bevel=0, sharp=180, type='cloth', nc=1, **Z)

    def bind(node, roles, y0, y1, turns, mat, h=.004, na=22, lift=.0075):
        """strip wound round a limb: overlapping turns with a raised edge"""
        r = bodyshape(node, roles, 'baggy')
        rows = turns * 3
        R0 = [[max(r(2 * math.pi * i / na, lerp(y0, y1, j / rows)), r(2 * math.pi * i / na, lerp(y0, y1, j / rows) + .012), .02) for i in range(na)] for j in range(rows + 1)]

        def f(i, j):
            jj, a = round(j * rows), 2 * math.pi * i
            ii = round(i * na) % na
            q = min((R0[jj][ii] + R0[jj][ii - 1] + R0[jj][(ii + 1) % na]) / 3, .1) + h + (lift, .0005, lift * .5)[jj % 3] + .002 * noise.noise(Vector((a * 2, jj * .9, 1)))
            return (math.sin(a) * q, lerp(y0, y1, j) + .011 * math.sin(a + jj * .2) + .002 * math.sin(a * 5 + jj), math.cos(a) * q)
        m.add(grid(f, na, rows, us=2), mat, node, bevel=0, sharp=60, uv='keep', type='cloth', **Z)
    for sx, n in SIDES:
        bind('E' + n, ('fa', 'hand'), -.262, -.1, 5, 'burlapD', .003)
        bind('L' + n, ('leg',), -.462, -.36, 3, 'cap' if sx > 0 else 'burlapD', .004)
        m.add(twist([at_(bent(.1005, 1, c=(0, -.375, 0)), 2 * math.pi * .1005 * i / 26, .004 * math.sin(i * 1.1), .001) for i in range(27)], .0042, smooth=1), 'rope', 'L' + n, bevel=0, sharp=180, type='cloth', nc=1, **Z)
        # shins: two boards each
        sh = bent(.0935, 1.0, c=(0, -.585, .003))
        for i, u in enumerate((-.031, .031)):
            board('L' + n, 'l', at(sh, u, 0, .0085), .056, -.108 - .008 * (i ^ (sx > 0)), .108 + .008 * i, .0142, 50 + i + 3 * sx)
        for y in (-.515, -.655):
            q = []
            for i in range(27):
                a = 2 * math.pi * i / 26
                d = math.atan2(math.sin(a), math.cos(a))
                q.append(at_(bent(.0935, 1, c=(0, y, .003)), d * .0935, .003 * math.sin(i * .8), .0205 if abs(d) < .62 else .0045))
            m.add(twist(q, .0052, smooth=1, seed=y), 'rope', 'L' + n, bevel=0, sharp=180, type='cloth', nc=1, **Z)
    # ---- bandana tied over the nose, its corner hanging on the chest
    hd = bodyshape('H', ('head',), 'baggy')
    H = dict(zone='h', type='cloth')
    NB, KB = 48, 13
    top = lambda a: .034 + .004 * math.cos(a) - .003 * math.cos(2 * a)
    bot = lambda a: -.062 - .075 * max(0, 1 - abs(a) / 1.25) ** 1.1 - .012 * gauss(abs(a), 1.7, .5) + .03 * ss_(abs(a), 1.9, 3.1)
    raw = [[hd(-math.pi + 2 * math.pi * i / NB, max(-.05, lerp(bot(-math.pi + 2 * math.pi * i / NB), top(-math.pi + 2 * math.pi * i / NB), j / KB))) for i in range(NB)] for j in range(KB + 1)]
    for _ in range(3):  # cloth bridges the hollows of the face
        raw = [[max(raw[j][i], (raw[j][i - 1] + raw[j][(i + 1) % NB]) / 2, (raw[max(j - 1, 0)][i] + raw[min(j + 1, KB)][i]) / 2) for i in range(NB)] for j in range(KB + 1)]
    for i in range(NB):  # stretched from the nose to the corner that lies over the collar
        a = -math.pi + 2 * math.pi * i / NB
        ys = [lerp(bot(a), top(a), j / KB) for j in range(KB + 1)]
        w = [raw[j][i] for j in range(KB + 1)]
        for j, y in enumerate(ys):
            if y < -.066:
                p = pr(a, min(y + .655, .578), .016 if y > -.092 else .009)
                w[j] = max(w[j], math.hypot(p[0], p[2]))
        for j, y in enumerate(ys):  # upper envelope along the drop
            for p in range(j):
                for q in range(j + 1, KB + 1):
                    w[j] = max(w[j], lerp(w[p], w[q], (y - ys[p]) / (ys[q] - ys[p])))
            raw[j][i] = lerp(raw[j][i], w[j], ss_(1.75 - abs(a), 0, .35))

    def ban(i, j):
        a = -math.pi + 2 * math.pi * i
        jj, y = round(j * KB), lerp(bot(a), top(a), j)
        drop = max(0, -.045 - y)
        q = raw[jj][round(i * NB) % NB] + .0065 + .002 * math.sin(y * 85 + 2.2 * math.cos(a * 2)) * (.4 + .6 * abs(math.sin(a))) + .0028 * math.sin(a * 7 + y * 14) * min(1, drop * 22)
        return (math.sin(a) * q, y, math.cos(a) * q)
    m.add(grid(ban, NB, KB, us=4), 'bandana', 'H', bevel=0, sharp=180, uv='keep', nc=1, **H)  # hits count by what is under it: face, neck or chest
    m.add(wire([ban(i / NB, 1) for i in range(NB + 1)], .0032, 6, 1), 'bandana', 'H', bevel=0, sharp=180, nc=1, **H)
    bk = ban(0, .55)
    m.add(ball(.0145, bk[0], bk[1], bk[2] - .006, 1.1, .85, .8, 10, 7), 'bandana', 'H', bevel=0, sharp=180, nc=1, **H)
    for s in (-1, 1):
        m.add(wire([(bk[0], bk[1], bk[2] - .009), (s * .018, bk[1] - .022, bk[2] - .02), (s * .027, bk[1] - .055, bk[2] - .012), (s * .041, bk[1] - .088, bk[2] - .02)], .0036, 8, 4, 3.4), 'bandana', 'H', bevel=0, sharp=180, nc=1, **H)
    # ---- worn cap: six panels, seams, button, curved peak
    c0 = (0, .078, .002)
    NC, KC = 48, 12
    el = lambda j: rad(lerp(-3, 90, j))
    rw = [[hd(2 * math.pi * i / NC, 0, c0, min(el(j / KC), rad(89.5)), .09) for i in range(NC)] for j in range(KC + 1)]
    for _ in range(4):
        rw = [[max(rw[j][i], (rw[j][i - 1] + rw[j][(i + 1) % NC]) / 2) for i in range(NC)] for j in range(KC + 1)]

    def cap(i, j):
        a, e, jj = 2 * math.pi * i, el(j), round(j * KC)
        seam = abs(math.sin(a * 3 + .0))
        q = (rw[jj][round(i * NC) % NC] if jj < KC else sum(rw[KC]) / NC) + .0095 + .004 * math.sin(j * math.pi) + .0022 * (seam ** .5 - .6) * math.cos(e) + .0045 * noise.noise(Vector((math.sin(a) * 1.7, math.cos(a) * 1.7, j * 4))) * (1 - j)
        return (math.sin(a) * math.cos(e) * q, c0[1] + math.sin(e) * q, c0[2] + math.cos(a) * math.cos(e) * q)
    m.add(grid(cap, NC, KC), 'cap', 'H', bevel=0, sharp=180, uv='keep', **H)
    for lift, r in ((0, .0034), (1.6 / KC, .0014)):
        m.add(wire([cap(i / NC, 0) if not lift else tuple(lerp(u, v, .6) * k for u, v, k in zip(cap(i / NC, 1 / KC), cap(i / NC, 2 / KC), (1.012, 1, 1.012))) for i in range(NC + 1)], r, 6, 1), 'cap', 'H', bevel=0, sharp=180, nc=1, **H)
    tp = cap(0, 1)
    m.add(move(dome(.0075, .005), Matrix.Translation(V(*tp))), 'cap', 'H', bevel=0, sharp=180, nc=1, **H)

    def peak(u, v):
        a = lerp(-1.02, 1.02, u)
        p = cap((a / (2 * math.pi)) % 1 if abs(a) > 1e-9 else 0, 0)
        i = (a / (2 * math.pi)) * NC
        k = math.floor(i)
        A, B_ = cap((k % NC) / NC, 0), cap(((k + 1) % NC) / NC, 0)
        p = tuple(lerp(s_, e_, i - k) for s_, e_ in zip(A, B_))
        d = .074 * max(0, 1 - abs(a / 1.02) ** 2.6) ** .6 * v
        x = p[0] * .985 + math.sin(a) * d * .35
        return (x, p[1] + .003 - .16 * d - 3.4 * x * x * v - .004 * v * v, p[2] * .985 + d)
    pk = grid(peak, 18, 5, False)
    rim = [peak(i / 24, 1) for i in range(25)]
    bmesh.ops.solidify(pk, geom=pk.faces[:] + pk.edges[:] + pk.verts[:], thickness=.0034)
    m.add(pk, 'cap', 'H', bevel=0, sharp=60, **H)
    m.add(wire(rim, .0026, 6, 1), 'cap', 'H', bevel=0, sharp=180, nc=1, **H)
    m.add(join(*[wire([tuple(q + (.0022 if k == 1 else 0) for k, q in enumerate(peak(i / 24, v))) for i in range(2, 23)], .0009, 3, 1) for v in (.5, .72)]), 'cap', 'H', bevel=0, sharp=180, nc=1, **H)
    return m


KITS = {'road': road, 'metal': metal, 'hazmat': hazmat, 'burlap': burlap}
BODY = {'hazmat': 'suit', 'burlap': 'baggy'}  # clothing shape under the outfit
VIEWS = {'front': ((.45, 1.45, 2.3), (0, 1.13, 0), 62, (760, 1000)), 'back': ((-1.1, 1.5, -2.1), (0, 1.13, 0), 62, (760, 1000)), 'head': ((.28, 1.7, .72), (0, 1.6, 0), 60, (800, 700))}


def build(k, path, opt):
    J = json.load(open(os.path.join(here, 'body.json')))
    C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    N = {n: C @ Matrix([a[i::4] for i in range(4)]) @ C.inverted() for n, a in J['nodes'].items()}
    solid = []
    for p in J[BODY.get(k, 'parts')]:
        v = np.array(p['v'], float).reshape(-1, 3) / 1000
        v = np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1)
        w = np.array(N[p['node']])
        solid.append((p['role'], (v @ w[:3, :3].T + w[:3, 3])[np.array(p['f'])]))
    m = KITS[k]()
    m.finish(path, [t for _, t in solid], .8, .06, N, 36)
    if 'render' in opt:
        for r, t in solid:
            me = bpy.data.meshes.new('body')
            me.from_pydata(t.tolist(), [], np.arange(len(t)).reshape(-1, 3).tolist())
            me.materials.append(material('rubber' if k == 'hazmat' and r in ('hand', 'foot') else 'suit' if k == 'hazmat' else 'skin' if r in ('head', 'hand', 'neck') else 'burlapC' if k == 'burlap' else 'boot' if r == 'foot' else 'hoodie'))
            bpy.context.scene.collection.objects.link(bpy.data.objects.new('body', me))
        for v, (eye, tgt, lens, size) in VIEWS.items():
            render(os.path.join(opt['render'], k + '-' + v + '.png'), eye, tgt, lens, size)
