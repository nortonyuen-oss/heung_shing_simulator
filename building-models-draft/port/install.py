"""The port's rendered pictures (port_all.sh) into the game: python install.py OUT_OF_PORT_ALL. The day pictures go to
Models/containerPort/estate, the painted nights to scripts/source-art/containerPort/night, under the names constants.js has."""
import os, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
SRC, ROOT = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
DAY, NIGHT = os.path.join(ROOT, 'Models/containerPort/estate'), os.path.join(ROOT, 'scripts/source-art/containerPort/night')
KINDS = {k: 'gu' for k in ('quay', 'yard', 'yardb', 'yardc', 'empty', 'gate', 'office', 'cfs', 'park', 'quayhalf', 'yardhalf', 'parkhalf')}; KINDS['lane'] = 'g'
jobs = [(f'{k}{l}-{v}1', f'{k}-{l}-{v}') for k, ls in KINDS.items() for l in ls for v in 'abcd']
for c in ('red', 'navy'):
    jobs += [(f'{c}/crane_down{l}-{v}1', f'crane{c}down-{l}-{v}') for v in 'ab' for l in 'ub'] + [(f'{c}/crane_down-{v}1', f'crane{c}down-u-{v}') for v in 'cd'] + [(f'{c}/crane_up-{v}1', f'crane{c}up-u-{v}') for v in 'abcd']


def one(job):
    src, name = job; sub, base = os.path.split(src); day, night = os.path.join(SRC, sub, base + '.png'), os.path.join(SRC, sub, 'night', base + '.png'); sizes = []
    for path, to in ((day, DAY), (night, NIGHT)):
        im = Image.open(path).convert('RGBA'); sizes.append(im.size); im.save(os.path.join(to, f'portEstate-{name}.png'), optimize=True)
    assert sizes[0] == sizes[1] and all(n & (n - 1) == 0 for n in sizes[0]), (name, sizes)
    return name


os.makedirs(DAY, exist_ok=True); os.makedirs(NIGHT, exist_ok=True)
with ThreadPoolExecutor(3) as pool: print(len(list(pool.map(one, jobs))), 'pictures')
