"""The two halves together: python both.py LOOK OUT.png [ne|nw|sw|se] [SAMPLES]"""
import math
import sys

import shuntak as T
import ferry as F
import boat_kit as B
import vehicle_kit as K

look, out = sys.argv[1:3]; way = {'ne': (-.62, -.74), 'nw': (.62, -.74), 'sw': (.62, .74), 'se': (-.62, .74)}[(sys.argv[3:4] or ['ne'])[0]]
sea = F.build(look); new, K.reset_scene = K.reset_scene, lambda s=0: None; land = T.build(look); K.reset_scene = new
for o in land.objects: o.location.z += 3                     # the street stands three metres over the water
B.shoot('/tmp/both', look, {'both': ((*way, .46), 400, (96, -66, 66), (1900, 1700))}, None, int((sys.argv[4:5] or [16])[0]))
import shutil
shutil.move(f'/tmp/both/{look}_both.png', out)
