# Rebuilds models/*.glb:   blender -b -P tools/blender/build.py -- [names] [--render=<dir>] [--body=<json>]
# Without names everything is rebuilt. --render also saves preview pictures.
import sys, os
sys.dont_write_bytecode = True
here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, here)
import kitlib, guns
from kitlib import *
try:
    import armor
except ImportError:
    armor = None
try:
    import gloves
except ImportError:
    gloves = None

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
opt = dict(a[2:].split('=', 1) for a in args if a.startswith('--'))
names = [a for a in args if not a.startswith('--')]
out = os.path.join(here, '..', '..', 'models')
os.makedirs(out, exist_ok=True)
jobs = {**{k: ('gun', f) for k, f in guns.GUNS.items()}, **({k: ('kit', f) for k, f in armor.KITS.items()} if armor else {}), **({'hands': ('hands', gloves.hands)} if gloves else {})}
for k in names or jobs:
    kind, f = jobs[k]
    reset()
    path = os.path.join(out, k + '.glb')
    if kind == 'kit':
        armor.build(k, path, opt)
        continue
    m = f()
    m.finish(path)
    if 'render' in opt:
        for v, (eye, tgt, lens) in (guns.VIEWS if kind == 'gun' else gloves.VIEWS).items():
            render(os.path.join(opt['render'], k + '-' + v + '.png'), eye, tgt, lens)
