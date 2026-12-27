"""The dark face with the red smile that the S-Train, the Q-Train (and the R-Train, which has its own nose) wear.

  front(N, spec, p)     p: the measures read off the photographs (see build_strain.py, build_qtrain.py)
"""
from shapely.geometry import LineString, Point, Polygon, box as rect

import cab_front as C
import car_body as B
import train_kit as T

skin, whole, rounded, union = T.skin, T.whole, T.rounded, T.sh.unary_union
FONT = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'


def paints(N):
    m = N['material']
    return dict(frame=m('Cab  |  silver nose', 'C2C6CA', .35, .28), mask=m('Mask  |  black gloss', '1B1D22', .25, .16), cap=m('Mask  |  graphite roof', '34373E', .30, .30),
                band=m('Cab  |  crimson', 'C41E36', .10, .26), boss=m('Cab  |  mark boss', 'B81A30', .15, .22), skirt=m('Cab  |  skirt', '6A6C70', .25, .42),
                led=m('Lens  |  tail LED', 'FF2A1C', 0, .3), sign=m('Lens  |  display amber', 'FF8A3A', 0, .4), bright=m('Chrome  |  lamp bowl', 'D9DEE0', .75, .18),
                dots=m('Lens  |  lamp dots', 'E8EEF0', .1, .3), panel=m('Paint  |  anthracite', '4C4F56', .30, .28), leaf=m('Paint  |  door black', '25272C', .30, .24),
                red=m('Paint  |  crimson line', 'B4243C', .15, .30), tail=m('Lens  |  tail strip', '7A1016', 0, .25))


def front(N, spec, p):
    m = N['paints']
    part, box = N['part'], N['box']
    BACK, R = spec['x0'], p.get('R', .18)
    f = C.profile(p['lean'])
    X = lambda y, z: min(BACK - .01, f(z) + p['bow'] * (abs(y) / 1.42) ** 2.4)
    widths, arc = spec['widths'], spec['arc']
    side = p['foot'] + [(w, z) for z, w in widths]
    raw = Polygon(side + [(y, z) for y, z in arc[::-1][1:]] + [(-y, z) for y, z in arc[1:]][:-1] + [(-y, z) for y, z in side[::-1]])
    section = raw.buffer(-.09, join_style='mitre').buffer(.09, quad_segs=8).buffer(.0005)

    part('01_Cab_shell')
    way = Polygon(p['way'])                              # the coupler's opening
    lo, hi = p['red_z']
    zs = p['skirt_z']
    low = p.get('skirt_m', m['skirt'])
    over = lambda y, z: low if z < zs else m['cap'] if z > hi else m['band'] if z > lo else m['frame']
    face = T.edge_round(N, over, section, X, R, BACK, n=10, clip=lambda y, z: way.buffer(.01).contains(Point(y, z))).difference(way)
    panel = C.both(C.curve(p['outer']) + [(0, 4.2)]).intersection(face)
    dial = C.both(C.curve(p['inner']) + [(0, 4.2)]).intersection(panel)
    smile = panel.difference(dial)
    a, b, c, d = p['door']                               # half its width below and above, its foot and head
    door = Polygon([(-a, c), (a, c), (b, d), (-b, d)]).buffer(-.05, join_style='mitre').buffer(.05, quad_segs=8)
    y0, y1, z0, z1 = p['screen']
    windows = [Polygon([(q * y0, z0), (q * y1, z0), (q * (y1 + p.get('flare', 0)), z1), (q * y0, z1)]).buffer(-.03, join_style='mitre').buffer(.03, quad_segs=6).intersection(dial.buffer(-.03)) for q in (-1, 1)]
    pane, trim = (rounded(-h, z, h, t, .025) for h, z, t in (p['pane'], p['pane_trim']))
    signs = [Polygon([(q * u, v) for u, v in g]).buffer(-.02, join_style='mitre').buffer(.02) for q, g in p['signs']]
    lamps = [Polygon([(q * u, v) for u, v in p['lamp']]).buffer(-.012, join_style='mitre').buffer(.012, quad_segs=6).intersection(dial.buffer(-.012)) for q in (-1, 1)]
    lamps = [g for l in lamps for g in whole(l)]
    ln = LineString(C.curve([((u[0] + v[0]) / 2, (u[1] + v[1]) / 2) for u, v in zip(p['outer'], p['inner'])]))
    s0, s1 = p['bows']
    n = 40
    run = [ln.interpolate(t / 200, normalized=True) for t in range(201)]
    run = LineString([(t.x, t.y) for t in run if t.x >= s0 and t.y <= s1])
    bows = [g for q in (-1, 1) for g in whole(LineString([(q * x, z) for x, z in run.coords]).buffer(p['bow_w'], quad_segs=8).intersection(smile.buffer(-.008)))]
    h, z, t = p['top_lamp']
    top_lamp = rounded(-h, z, h, t, .012)
    cut = union(windows + signs + [pane] + lamps + bows + [top_lamp])

    foot = rect(-3, 0, 3, zs)
    skin(N, low, face.intersection(foot), X)
    skin(N, m['frame'], face.difference(panel).difference(foot), X)
    roof = rect(-3, p['cap_z'], 3, 9)
    skin(N, m['cap'], dial.intersection(roof).difference(cut), X)
    skin(N, m['mask'], dial.difference(roof).difference(cut), X)
    skin(N, m['band'], smile.difference(cut), X)
    joint = lambda l, w=.006, k=None: C.joint(N, X, l, face.difference(cut), w, .002, k)
    joint(door.exterior, .005, N['steel2'])
    joint(LineString([(-a - .02, p['groove']), (a + .02, p['groove'])]), .008, N['black'])
    joint(LineString([(-2, zs), (2, zs)]), .005)
    joint(trim.exterior, .006, N['steel'])
    for q in (-1, 1):                                    # the edge of each glass panel beside the way out
        joint(LineString([(q * (b + .02), z1 + .05), (q * 1.5, z1 + .05)]), .003)
        joint(LineString([(q * (a + .02), z0 - .06), (q * 1.5, z0 - .06)]), .003)
    if p.get('number'):
        skin(N, N['shut'], C.lettering(p['number'], 1.02, zs + .17, .075), X, .002)

    part('06_Roundel')
    C.badge(N, X, m['boss'], *p['badge'])
    part('07_Windscreens')
    for w in windows + [pane]:
        C.glazing(N, X, w, .018)
    part('04_Displays')
    for w in signs:
        C.display(N, X, w)
    if p.get('dest'):
        text, y, z, h = p['dest']
        skin(N, m['sign'], C.lettering(text, y, z, h, FONT), X, .001)
    number, y, z, pitch, h = p['set']
    for i, ch in enumerate(number):
        skin(N, m['sign'], C.lettering(ch, y + (i - (len(number) - 1) / 2) * pitch, z, h), X, .001)
    if p.get('eye'):                                     # a small round lamp in the glass
        y, z, r = p['eye']
        skin(N, N['chrome'], Point(y, z).buffer(r), X, .003)
        skin(N, N['screen'], Point(y, z).buffer(r * .6), X, .005)

    part('02_Lanterns')
    y, z, r = p['bulb']
    for g in lamps:
        q = 1 if g.centroid.x > 0 else -1
        C.bowl(N, X, g, p.get('bowl', m['bright']), [(q * y, z, r, N['lamp'])], .035)
        near = g.buffer(-.028)
        pts = [Point(q * u, v) for u, v in p.get('spots', [])]
        if pts:
            skin(N, m['dots'], union([s.buffer(.017, quad_segs=3) for s in pts]).intersection(near), X, -.028)
    for g in bows:
        skin(N, N['black'], g, X, .001)
        skin(N, m['tail'], g.buffer(-.008), X, .003)
    k = int(run.length / .036)
    pts = [run.interpolate(i * .036 + .02) for i in range(k)]
    for q in (-1, 1):
        skin(N, m['led'], union([Point(q * s.x, s.y).buffer(.011, quad_segs=3) for s in pts]), X, .006)
    skin(N, N['chrome'], top_lamp.difference(top_lamp.buffer(-.010)), X, .002)
    skin(N, m['led'], top_lamp.buffer(-.010), X, -.002)

    part('08_Lower_beam')
    box(N['black'], (.86, 0, .62), .40, 1.70, .56, .03, 2)
    box(N['dark'], (.26, 0, p['door'][2] - .16), .14, 1.10, .07, .02, 0, .010)
    B.rim(N, m['frame'], way.intersection(rect(-3, p['lean'][0][0] + .02, 3, 9)), lambda y, z, d: (X(y, z) - d, y, z), 0, -.12, True)
    for q in (-1, 1):
        if p.get('ribs'):                                # the ribbed blocks that keep one train from riding up another
            u0, u1, v0, v1 = p['ribs']
            c = (u0 + u1) / 2
            s = X(c, (v0 + v1) / 2)
            box(m['skirt'], (s + .02, q * c, (v0 + v1) / 2), .16, u1 - u0, v1 - v0, .012, 0)
            for i in range(4):
                box(m['skirt'], (s - .085, q * c, v0 + (v1 - v0) * (i + .5) / 4), .07, u1 - u0, (v1 - v0) * .12, .006, 0)
    part('03_Wipers')
    for q in p['wipers']:
        C.wiper(N, X, q, *p['wiper'])
