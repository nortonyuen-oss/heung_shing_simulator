"""The game's pictures of the container terminal: python port_game.py NAME OUT [--crane red|navy] [--pose down|up] [--px 7.24] [shuntak/game.py's own: --only a,b,c,d --looks day,night --samples N --whole --reuse]

NAME: any of port.py's modules, or terminal. The crane stands on its quay module's own lot (4 x 3), reaching out of it over the
sea and over the yard, so that the two pictures lie over each other by their lots' corners. --px: pixels a metre (7.24 = the
game's near level, 1024 across four tiles)."""
import math
import os
import sys
import types

HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'shuntak')]
take = lambda flag, d: (sys.argv.pop(i), sys.argv.pop(i))[1] if flag in sys.argv and (i := sys.argv.index(flag)) else d
POSE, PX, NAME = take('--pose', 'down'), float(take('--px', 7.24)), sys.argv[1]
if NAME == 'crane': sys.argv[1] = f'crane_{POSE}'
MODEL = sys.argv[1]; sys.argv[1] = 'port'                                          # (port.py reads the module's name from the command line too)
import port
sys.argv[1] = MODEL
TALL = {'quay': 6, 'quayhalf': 6, 'lane': 6, 'yard': 46, 'yardb': 46, 'yardc': 46, 'yardhalf': 30, 'empty': 46, 'gate': 46, 'office': 62, 'cfs': 46, 'park': 46, 'parkhalf': 8, 'crane': 70 if POSE == 'down' else 108, 'terminal': 72}


def build(look):
    if NAME == 'crane':
        import random
        port.MODULES['crane'] = (lambda b, r: port.crane(port.At(b, 40, port.RAIL), POSE), 80, 60)
    return port.build(look, POSE, NAME)


W, D = (320, 240) if NAME == 'terminal' else (80, 60) if NAME == 'crane' else port.MODULES[NAME][1:]
M = types.ModuleType(MODEL); M.build, M.LOT, M.BASE, M.TALL = build, (0.0, 0.0, float(W), float(D)), 0.0, TALL[NAME]; M.PIECES = ((0, 0, W // 20, D // 20),); M.ACROSS = PX * 4 * 20 * math.sqrt(2)
M.BARE = 'mast', 'fence', 'rope', 'c_bar', 'rail', 'joint', 'line', 'hatch', 'leaf', 'amber', 'flood'
M.GLOW = (({'flood': 1.3, 'lampglass': .5, 'tube': .7, 'greenglass_warm': .12, 'pane_warm': .10}, (1.0, .93, .78)), ({'amber': 1.2}, (1.0, .58, .22)), ({'warnlamp': 1.0}, (1.0, .10, .06)))
if NAME == 'crane': M.EDGE, M.DROP = round(52 * PX), round(34 * PX)
if NAME == 'terminal': M.EDGE, M.DROP, M.TALL = round(40 * PX), round(24 * PX), 96
size = 2 ** math.ceil(math.log2((W + D) * math.sqrt(2) / 2 * PX + 2 * getattr(M, 'EDGE', 0))); high = ((W + D) * math.sqrt(2) / 4 + M.TALL * .866) * PX + getattr(M, 'DROP', 0) + 40
M.WIDE, M.HIGH = size, 2 ** math.ceil(math.log2(high)); sys.modules[MODEL] = M

THIN = 'fence', 'mast', 'rope', 'c_bar', 'hatch', 'steel'                          # no outlines on what is thinner than an outline


def soft(ink):
    def drawn(rgb, z, n, k, names, **kw):
        import cv2, numpy as np
        m = np.array([q.startswith(THIN) for q in names] + [False])[np.clip(k - 1, -1, len(names) - 1)].astype(np.uint8); m = cv2.GaussianBlur(cv2.dilate(m, np.ones((3, 3), np.uint8)).astype(np.float32), (0, 0), .7)[..., None] * .82
        return ink(rgb, z, n, k, names, **kw) * (1 - m) + rgb * m
    return drawn


if __name__ == '__main__':
    import game
    game.city.ink = soft(game.city.ink)
    game.main()
