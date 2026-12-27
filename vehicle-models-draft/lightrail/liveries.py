"""The light rail liveries: colours, stripes, lettering. Drawn on the sheets of lrv_body.py by build_lrv.py.

  orange   the first cars' own: white cab ends, orange belts, orange doors (Phases I and II)
  kcr      yellow front, blue round the windows, red band and doors, the railway's red mark (Phases I to III)
  mtr      white, red band, lavender, lime and purple stripes (Phase IV, the rebuilt Phase I, Phase V)

The stripes were traced off photos flattened through their solved cameras (README.md): s metres back from the front, z up.
Lettering is laid out as its reader sees it (v to the reader's right) and turned by `F` for a right-hand car, which is
mirrored whole at the end: so it reads the right way round on both.
"""
import shapely as sh
import shapely.affinity as aff
from shapely.geometry import LineString, Point, Polygon, box as rect

import lrv_body as R
import cab_front as C

T, B, union = R.T, R.B, R.union
CJK = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
SANS = '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf'
BOLD = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'
ICONS = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'

# role: (colour, metal, rough)
STEEL = dict(side=('A4A6A5', .55, .36), low=('A4A6A5', .55, .36), roof=('9A9DA0', .35, .45), cove=('8F9295', .45, .42), cooler=('A9ACAE', .25, .5),
             seat=('4C6F96', 0, .6), pole=('D9A32B', .1, .4))
COLOURS = {
    'orange': dict(STEEL, surround=('989B9D', .5, .38), band=('4E5357', .1, .45), cab=('F1F1ED', .05, .3), cabroof=('EDEDE9', .05, .34), apron=('747B80', .12, .45),
                   door=('E8641B', .05, .32), panel=('F1F1ED', .05, .3), lowpanel=('E8571A', .05, .3), bumper=('6A737A', .1, .45), smile=('E8571A', .05, .3),
                   boss=('C4262E', .05, .3), signframe=('F1F1ED', .05, .3), arm=('8C4331', .15, .45), back=('F1F1ED', .05, .3), seat=('D06A2A', 0, .6), pole=('C9CCCE', .6, .3)),
    'kcr': dict(STEEL, surround=('1B377C', .08, .3), band=('C1232C', .06, .3), cab=('85898C', .3, .38), cabroof=('8D9194', .3, .4), apron=('8A8F92', .2, .45),
                door=('AE1F2A', .06, .32), panel=('F6CF1F', .03, .3), lowpanel=('F6CF1F', .03, .3), bumper=('34383C', .1, .5), smile=('C1232C', .05, .3),
                boss=('C4262E', .05, .3), signframe=('85898C', .3, .38), arm=('8E222B', .12, .42), back=('85898C', .3, .38)),
    'mtr': dict(STEEL, side=('EEF0F1', .04, .3), low=('EEF0F1', .04, .3), surround=('181B1E', .1, .22), band=('BF1220', .06, .28), cab=('F2F3F3', .04, .28), roof=('E4E6E7', .05, .4),
                cove=('E9EBEC', .05, .36), cabroof=('F2F3F3', .04, .3), apron=('545A5F', .12, .45), door=('EEF0F1', .04, .3), panel=('F2F3F3', .04, .28), lowpanel=('F2F3F3', .04, .28),
                bumper=('596067', .12, .45), smile=('C4111F', .05, .26), boss=('A80F1C', .05, .28), signframe=('F2F3F3', .04, .3), cooler=('9FA8B0', .2, .5),
                arm=('8A1D31', .12, .42), back=('F2F3F3', .04, .28), pole=('E9A21C', .1, .4), seat=('6A5A94', 0, .6)),
}
KAWASAKI_CAB = {'orange': 'F1F1ED', 'kcr': 'C9CCCD'}
CARS = {('comeng', 'orange'): ('1039', '屯門碼頭', 'TUEN MUN FERRY PIER', '615'), ('kawasaki', 'orange'): ('1077', '元朗', 'YUEN LONG', '610'),
        ('comeng', 'kcr'): ('1032', '天逸', 'TIN YAT', '761P'), ('kawasaki', 'kcr'): ('1076', '屯門碼頭', 'TUEN MUN FERRY PIER', '614P'), ('goninan', 'kcr'): ('1095', '元朗', 'YUEN LONG', '614'),
        ('phase4', 'mtr'): ('1111', '天水圍循環綫', 'Tin Shui Wai Circular', '705'), ('refurb', 'mtr'): ('1023', '屯門碼頭', 'TUEN MUN FERRY PIER', '614'), ('phase5', 'mtr'): ('1138', '元朗', 'YUEN LONG', '610')}
RUN = {'comeng': '096', 'kawasaki': '224', 'goninan': '135', 'phase4': '888', 'refurb': '610', 'phase5': '143'}

# Phase V's ribbons down the right side of 1138: (s, top, bottom)
WAVES = {
    'lav': [(.0, 1.315, 1.275), (.1, 1.32, 1.28), (.5, 1.37, 1.33), (.9, 1.44, 1.38), (1.3, 1.545, 1.465), (1.7, 1.65, 1.56), (2.0, 1.68, 1.60), (2.5, 1.65, 1.59), (2.9, 1.605, 1.545), (3.3, 1.565, 1.515),
            (3.7, 1.55, 1.50), (4.1, 1.55, 1.51), (4.5, 1.575, 1.535), (4.9, 1.63, 1.57), (5.3, 1.68, 1.615), (5.7, 1.715, 1.66), (6.1, 1.725, 1.685), (6.5, 1.715, 1.675), (7.3, 1.685, 1.635),
            (8.1, 1.675, 1.62), (8.9, 1.66, 1.595), (9.7, 1.65, 1.585), (10.5, 1.66, 1.585), (11.5, 1.675, 1.585), (12.2, 1.685, 1.59), (13.0, 1.70, 1.61), (13.8, 1.725, 1.635), (14.4, 1.742, 1.655),
            (15.0, 1.735, 1.655), (15.6, 1.69, 1.635), (16.2, 1.64, 1.58), (16.7, 1.63, 1.55), (17.3, 1.655, 1.55), (17.9, 1.66, 1.57), (18.5, 1.56, 1.485), (19.1, 1.42, 1.365), (19.7, 1.335, 1.295), (20.2, 1.32, 1.28)],
    'lime': [(.0, 1.18, 1.14), (.1, 1.185, 1.14), (.5, 1.19, 1.135), (.9, 1.22, 1.15), (1.3, 1.33, 1.21), (1.7, 1.46, 1.31), (2.0, 1.52, 1.37), (2.3, 1.535, 1.415), (2.7, 1.515, 1.44), (3.1, 1.50, 1.425),
             (3.5, 1.48, 1.405), (4.1, 1.46, 1.375), (4.7, 1.45, 1.36), (5.2, 1.47, 1.375), (5.7, 1.53, 1.405), (6.1, 1.575, 1.43), (6.5, 1.585, 1.46), (6.9, 1.57, 1.48), (7.5, 1.54, 1.485), (8.2, 1.515, 1.475),
             (9.0, 1.50, 1.455), (9.7, 1.505, 1.42), (10.5, 1.515, 1.40), (11.3, 1.53, 1.39), (12.0, 1.535, 1.405), (12.9, 1.55, 1.45), (13.6, 1.585, 1.49), (14.2, 1.62, 1.53), (14.7, 1.63, 1.535),
             (15.2, 1.60, 1.51), (15.9, 1.55, 1.45), (16.5, 1.52, 1.435), (17.2, 1.525, 1.46), (17.8, 1.52, 1.44), (18.4, 1.42, 1.33), (19.0, 1.27, 1.20), (19.6, 1.19, 1.14), (20.2, 1.185, 1.14)],
    'purple': [(.0, 1.235, 1.19), (.1, 1.235, 1.19), (.5, 1.25, 1.195), (.9, 1.29, 1.225), (1.3, 1.405, 1.33), (1.7, 1.535, 1.46), (2.0, 1.57, 1.515), (2.3, 1.555, 1.42), (2.6, 1.485, 1.385), (2.9, 1.43, 1.345),
               (3.2, 1.375, 1.315), (3.5, 1.325, 1.275), (4.0, 1.265, 1.225), (4.5, 1.255, 1.205), (5.0, 1.26, 1.205), (5.5, 1.29, 1.22), (6.0, 1.31, 1.24), (6.5, 1.355, 1.265), (7.0, 1.405, 1.30), (7.4, 1.415, 1.325),
               (7.9, 1.405, 1.335), (8.5, 1.385, 1.33), (9.2, 1.355, 1.305), (10.0, 1.325, 1.255), (10.8, 1.285, 1.225), (11.4, 1.27, 1.22), (12.0, 1.285, 1.23), (12.8, 1.325, 1.255), (13.5, 1.385, 1.30),
               (14.0, 1.44, 1.335), (14.6, 1.495, 1.375), (15.1, 1.49, 1.395), (15.6, 1.43, 1.375), (16.1, 1.36, 1.325), (16.6, 1.34, 1.29), (17.2, 1.35, 1.305), (17.8, 1.385, 1.33), (18.4, 1.35, 1.29),
               (19.0, 1.275, 1.22), (19.6, 1.24, 1.195), (20.2, 1.235, 1.19)],
    'lav2': [(1.2, 1.20, 1.198), (1.7, 1.32, 1.265), (2.0, 1.38, 1.285), (2.5, 1.40, 1.29), (2.9, 1.36, 1.275), (3.3, 1.31, 1.245), (3.7, 1.27, 1.215), (4.1, 1.235, 1.185), (4.5, 1.21, 1.16), (5.0, 1.21, 1.15),
             (5.6, 1.225, 1.165), (6.2, 1.25, 1.175), (6.8, 1.285, 1.185), (7.4, 1.33, 1.20), (8.0, 1.34, 1.20), (8.7, 1.33, 1.18), (9.4, 1.30, 1.145), (10.0, 1.26, 1.11), (10.7, 1.23, 1.10), (11.4, 1.225, 1.115),
             (12.0, 1.235, 1.14), (12.8, 1.26, 1.165), (13.5, 1.305, 1.175), (14.2, 1.36, 1.175), (14.9, 1.40, 1.175), (15.5, 1.385, 1.165), (16.1, 1.33, 1.16), (16.8, 1.30, 1.165), (17.4, 1.315, 1.18), (17.9, 1.33, 1.21),
             (18.4, 1.29, 1.23), (18.9, 1.222, 1.22)],
}


def ribbon(knots, a=None, b=None):
    import numpy as np
    from scipy.interpolate import PchipInterpolator
    s, u, v = zip(*knots)
    x = np.linspace(s[0], s[-1], int((s[-1] - s[0]) / .05) + 2)
    f, g = PchipInterpolator(s, u)(x), PchipInterpolator(s, v)(x)
    return Polygon([(float(p), float(q)) for p, q in zip(x, f)] + [(float(p), float(q)) for p, q in zip(x[::-1], g[::-1])]).buffer(0)


def line(points, w):
    return LineString(points).buffer(w / 2, cap_style='flat', join_style='round')


def eased(a, b, z0, z1, n=16):
    """From (a, z0) to (b, z1), level at both ends, straight between."""
    out = []
    for k in range(n + 1):
        t = k / n
        out.append((a + (b - a) * t, z0 + (z1 - z0) * (t * t * (3 - 2 * t))))
    return out


class Livery:
    def __init__(self, N, M, design, name, hand):
        self.N, self.M, self.design, self.name = N, M, design, name
        self.F = 1 if hand == 'left' else -1
        self.grey = name == 'grey'
        self.number, self.zh, self.en, self.route = CARS.get((design, name), ('', '', '', ''))
        for role, (c, metal, rough) in COLOURS.get(name, {}).items():
            T.tint_material(M[role], c, metal, rough)
        if design == 'goninan' and name == 'kcr':
            for role in ('cab', 'cabroof', 'signframe', 'back'):
                T.tint_material(M[role], 'D3D7D9', .08, .32)
        if design in ('goninan', 'phase4', 'phase5') and name != 'grey':
            T.tint_material(M['cooler'], {'goninan': 'B4B8BA', 'phase4': '9FA8B0', 'phase5': '83888C'}[design], .2, .5)
        P = lambda k, c, metal=.04, rough=.3: N['material']('Livery  |  ' + k, c, metal, rough)
        self.P = {k: P(k, c) for k, c in dict(lav='B3A4E2', lime='A9CB19', purple='46257A', orange='E8571A', white='F4F4F2', ink='17191B', yellow='F2C21A', red='BE1E2B', blue='1B2F57',
                                              green='1F9E5F', boxwhite='E9EAE9', boxgrey='C3C6C8').items()}
        if design == 'phase5':
            T.tint_material(self.P['lav'], '9D93DF', .04, .3)
        self.led = {k: N['material']('Sign  |  ' + k, c, 0, .5) for k, c in dict(amber='FF9320', lime='C9EE4A', white='F2F6EE').items()}
        import bpy
        for m in self.led.values():
            p = bpy.data.materials[m].node_tree.nodes['Principled BSDF']
            p.inputs['Emission Color'].default_value = p.inputs['Base Color'].default_value
            p.inputs['Emission Strength'].default_value = .55

    # ---- colours laid in the sheets
    def side(self, q):
        """[(outline, material), ...] painted before the car's own bands."""
        P, L = self.P, R.L
        if self.name == 'mtr':
            if self.design == 'phase5':
                wedge = Polygon([(-1, 1.835), (1.46, 1.835), (1.44, 1.825), (.10, 1.615), (-1, 1.45)])
                return [(wedge, self.M['smile'])] + [(ribbon(WAVES[k]), P[k[:3] if k == 'lav2' else k]) for k in ('lime', 'purple', 'lav', 'lav2')]
            return [(g, P[k]) for k, g in self.stripes(1.0)]
        if self.name == 'orange':
            return [(g, P['orange']) for g in (self.belts1() if self.design == 'comeng' else self.belts2())]
        return []

    @staticmethod
    def stripes(_):
        """Phase IV: four stripes that dip at both ends; the lime crosses over the purple."""
        a, b = .72, 1.62
        j = lambda s: R.L - s
        way = lambda z0, z1, u=a, v=b: [(-1, z0)] + eased(u, v, z0, z1) + eased(j(v), j(u), z1, z0) + [(R.L + 1, z0)]
        return [('lime', line(way(1.135, 1.435, .78, 1.62), .046)), ('purple', line(way(1.215, 1.305, .72, 1.66), .044)), ('lav', line(way(1.30, 1.56), .040)),
                ('lav', line(eased(.82, 1.62, 1.135, 1.175) + eased(j(1.62), j(.82), 1.175, 1.135), .040))]

    @staticmethod
    def belts1():
        """Phase I, after car 1039: a double line under the windows that ends in an arrow at the cab, an orange cheek under the
        cab's window, a wedge from the lamp panel, a line round the cab's window."""
        out = [rect(R.J0, 1.685, R.J1, 1.80), rect(R.J0, 1.60, R.J1, 1.657),
               Polygon([(R.J0, 1.60), (R.J0, 1.80), (1.60, 1.80), (1.14, 1.60)]),
               Polygon([(-1, 1.70), (.72, 1.70), (1.35, 1.975), (-1, 1.975)]),
               Polygon([(-1, 1.47), (.70, 1.47), (1.50, 1.085), (-1, 1.085)]),
               rect(R.J1, 1.60, R.L + 1, 1.80)]
        return out

    @staticmethod
    def belts2():
        """Phase II, after the game's own picture of it: one broad line under the windows, falling to the lamp panel at the cab."""
        return [Polygon([(R.L + 1, 1.70), (R.L + 1, 1.815), (1.52, 1.815), (.66, 1.40), (-1, 1.40), (-1, 1.085), (.50, 1.085), (1.66, 1.70)])]

    def end(self, e):
        P = self.P
        if self.name == 'mtr' and (self.design != 'phase5' or e == 1):
            g = [('purple', 1.215, .044), ('lime', 1.137, .046), ('lav', 1.30, .040)]
            return [(rect(-9, z - w / 2, 9, z + w / 2), P[k]) for k, z, w in g]
        if self.name == 'orange' and e == 0:
            return [(rect(-9, 1.70 + .02, 9, 1.985), P['orange'])] if self.design == 'comeng' else []
        if self.name == 'orange':
            z0, z1 = (1.60, 1.80) if self.design == 'comeng' else (1.70, 1.815)
            return [(rect(-9, z0, 9, z1), P['orange'])]
        return []

    def corners(self, car):
        """The same stripes round the corners."""
        P = self.P
        for e in (0, 1):
            if self.name == 'mtr':
                rows = [('purple', 1.193, 1.237), ('lime', 1.114, 1.160), ('lav', 1.280, 1.320)] if self.design != 'phase5' else [('purple', 1.19, 1.235), ('lime', 1.14, 1.185), ('lav', 1.28, 1.32)]
            elif self.name == 'orange' and e == 0:
                rows = [('orange', 1.70, 1.980), ('orange', 1.085, 1.47)] if self.design == 'comeng' else [('orange', 1.085, 1.40)]
            elif self.name == 'orange':
                rows = [('orange', 1.60, 1.80) if self.design == 'comeng' else ('orange', 1.70, 1.815)]
            else:
                rows = []
            for k, z0, z1 in rows:
                car.corner_band(P[k], e, z0, z1)

    def door_bands(self, x):
        """What crosses a pair of doors, middle at x."""
        P = self.P
        if self.name != 'mtr':
            return []
        if self.design == 'phase5':
            return self.side(1)
        a, b, n = x - R.DH, x + R.DH, 12
        bow = lambda z0, z1, i=.20, o=.68: [(a - .1, z0)] + eased(a + i * R.DH, a + o * R.DH, z0, z1, n) + eased(b - o * R.DH, b - i * R.DH, z1, z0, n) + [(b + .1, z0)]
        out = [('purple', line(bow(1.305, 1.505), .042)), ('lime', line(bow(1.435, 1.635), .046)), ('lav', line([(a - .1, 1.56), (a + .30 * R.DH, 1.56)], .040)), ('lav', line([(b + .1, 1.56), (b - .30 * R.DH, 1.56)], .040)),
               ('lav', line(bow(1.175, 1.415, .10, .62), .034)), ('lav', line(bow(1.33, 1.30, .45, .75), .030)), ('lav', line(bow(1.30, 1.20, .42, .78), .034)), ('lav', line(bow(1.28, 1.105, .38, .82), .034))]
        lens = LineString(bow(1.305, 1.505)).coords
        under = Polygon(list(lens) + [(b + .1, 0), (a - .1, 0)])
        full = [(k, g if i < 5 else g.intersection(under).intersection(rect(a + .30 * R.DH, 0, b - .30 * R.DH, 9))) for i, (k, g) in enumerate(out)]
        return [(g, P[k]) for k, g in full]

    # ---- lettering
    @staticmethod
    def fit(text, box, font=SANS, narrow=1.0, align='c'):
        """Words drawn as big as a box (v0, z0, v1, z1) lets them be."""
        v0, z0, v1, z1 = box
        g = C.lettering(text, 0, 0, z1 - z0, font)
        a, _, b, _ = g.bounds
        k = min(narrow, (v1 - v0) / (b - a))
        g = aff.scale(g, k, 1, origin=(0, 0))
        a, c, b, d = g.bounds
        dx = {'c': (v0 + v1) / 2 - (a + b) / 2, 'l': v0 - a, 'r': v1 - b}[align]
        return aff.translate(g, dx, (z0 + z1) / 2 - (c + d) / 2)

    def on_front(self, g):
        return aff.scale(g, self.F, 1, origin=(0, 0))

    def on_back(self, g):
        return aff.scale(g, -self.F, 1, origin=(0, 0))

    def on_side(self, q, g, s):
        return aff.translate(aff.scale(g, q * self.F, 1, origin=(0, 0)), s, 0)

    def letters(self, car):
        """The signs, the car's number, the marks, the small labels."""
        if self.grey:
            return
        N, P, d, F = self.N, self.P, self.design, self.fit
        N['part']('06_Lettering')
        led = self.led['lime' if d == 'goninan' else 'white' if self.name == 'orange' else 'amber']
        num = self.led['lime' if d == 'goninan' else 'amber']
        v, z0, z1, up = {'comeng': (.62, 3.20, 3.52, .002), 'kawasaki': (.62, 3.20, 3.52, .002), 'goninan': (.60, 3.19, 3.535, .002),
                         'phase4': (.47, 3.045, 3.315, .001), 'refurb': (.47, 3.045, 3.315, .001), 'phase5': (.49, 3.09, 3.35, .001)}[d]
        cut = v - (.50 if len(self.route) > 3 else .40)
        h = z1 - z0
        for text, box, font, m in ((self.zh, (-v + .02, z0 + .015, cut - .03, z0 + h * .64), CJK, led), (self.en, (-v + .02, z0 + h * .74, cut - .03, z1 - .01), SANS, led),
                                   (self.route, (cut, z0 + .03, v - .02, z1 - .05), BOLD, num)):
            car.cap(m, 0, self.on_front(F(text, box, font)), up)
        run = F(RUN[d], (-.53, 2.80, -.27, 2.905), BOLD) if self.name == 'mtr' else F(RUN[d], (-.02, 2.115, .24, 2.20), SANS, 1.2)
        car.cap(num if self.name == 'mtr' else P['white'], 0, self.on_front(run), .001 if self.name == 'mtr' else .008)
        car.cap(self.led['amber'], 1, self.on_back(F(self.route, (-.225, 3.235, .225, 3.415), BOLD)), .010)
        ink = P['white'] if self.name == 'orange' else P['ink']
        for q in (1, -1):
            N['part']('19_Marks_' + ('L' if q > 0 else 'R'))
            put = lambda m, g, s, up=.002: car.lay(m, q, self.on_side(q, g, s), up, du=.2, dv=.05)
            if self.name != 'mtr':
                put(ink, F(self.number, (-.20, 1.215, .20, 1.375), SANS, .85), .42, .032)
            else:
                put(ink, F(self.number, (-.21, 1.645, .21, 1.79), SANS, .80), 1.625)
            if self.name == 'mtr':
                put(ink, F(self.number, (-.21, 1.645, .21, 1.79), SANS, .80), R.L - 1.625)
            if self.name == 'kcr':
                put(P['red'], aff.translate(KCR_MARK, -1.2915, 0), 1.2915)
            if d == 'phase5':
                put(P['red'], Point(0, 2.45).buffer(.088, quad_segs=16), 1.64)
                put(P['white'], T.roundel(0, 2.45, .118), 1.64, .004)
            elif self.name == 'mtr':
                c = Point(0, 3.13)
                put(P['white'], c.buffer(.066).difference(c.buffer(.053)), 2.22)
                put(P['white'], T.roundel(0, 3.13, .080), 2.22)
            for i, (a, b) in enumerate(R.LEFT if q > 0 else R.RIGHT):      # the emergency windows' labels
                if i in ((0, 5) if q > 0 else (0, 5, 8)) and self.name != 'orange':
                    m = (a + b) / 2
                    car.lay(P['green'], q, rect(m - .32, 2.83, m + .32, 2.885), -.006)
                    for s in (a + .24, b - .24):
                        car.lay(P['green'], q, rect(s - .075, 1.985, s + .075, 2.10), -.006)
                        car.lay(P['white'], q, rect(s - .050, 2.005, s + .050, 2.055), -.005)
            if q > 0 and self.name != 'orange':
                car.lay(P['blue'], 1, rect(3.86, 1.66, 4.06, 1.86), .008)
                car.lay(P['white'], 1, self.on_side(1, F('\u267f', (-.08, 1.68, .08, 1.84), ICONS), 3.96), .010)
                for x in R.DOORS:
                    for k in (-1, 1):
                        if self.name == 'mtr':
                            c = x + k * (.006 + R.DH - .022) / 2 + k * .03
                            car.lay(P['yellow'], 1, rect(c - .16, 2.76, c + .16, 2.83), .000)
            box = rounded_box(2.40, 1.24, 2.62, 1.50) if q < 0 else None    # the door release's little box
            if box:
                m = P['boxwhite'] if self.name == 'mtr' else P['boxgrey']
                car.lay(m, q, box, .020)
                car.rim(m, q, box, .020, -.002, False)
                car.lay(N['dark'], q, rect(2.475, 1.275, 2.545, 1.30), .022)
            low = lambda s, z, d=0.0: (s, q * (R.width(R.SOLE) * R.half(s) / R.HW + d - .05 * ((R.SOLE - z) / (R.SOLE - R.SKIRT)) ** 2), z)
            for a, b, m in ((1.42, 1.60, 'yellow'), (1.64, 1.76, 'red')) if self.name != 'orange' else ():
                B.lay(N, P[m], rect(a, .80, b, .85), lambda s, z: low(s, z, .004), (0, q, 0))
        if self.name != 'orange':
            N['part']('02_Back')
            car.cap(P['ink'], 1, self.on_back(F(self.number, (-.24, 1.64, .24, 1.80), SANS, .85)), .004)
            car.cap(P['green'], 1, rect(-.215, 2.86, .215, 2.94), .004)


def rounded_box(a, z0, b, z1):
    return T.rounded(a, z0, b, z1, .015)


_K = lambda *p: Polygon([(.95 + (x - 900) / 1200, 1.6 - y / 1200) for x, y in p])
KCR_MARK = union([_K((1105, 265), (1215, 265), (1170, 405), (1245, 575), (1130, 575), (1050, 415)), _K((1265, 265), (1385, 265), (1335, 412), (1225, 412)),
                  _K((1375, 108), (1495, 108), (1560, 265), (1510, 412), (1395, 412), (1440, 265))])
