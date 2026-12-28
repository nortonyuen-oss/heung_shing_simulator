"""The floating restaurant after dark: thousands of bulbs that glow, and a few long soft lamps that do their lighting."""
import math

import bpy
from mathutils import Vector as V

WARM, AMBER = (1.0, .56, .17), (1.0, .42, .08)
POWER = 2.3                                                 # all the lamps together
TUBE = (.80, .97, 1.0)
GREEN, RED = (.05, 1.0, .22), (1.0, .04, .06)

# what glows by itself: colour, strength
GLOW = {'bulb': ((1.0, .62, .15), 2.6), 'globe': ((1.0, .74, .36), 2.0), 'amber': ((1.0, .46, .08), 1.7), 'glowred': ((1.0, .12, .03), 3.0), 'jumbo': ((.22, 1.0, .27), 1.5),
        'zhen': ((1.0, .30, .26), 1.9), 'zhenedge': ((1.0, .03, .05), 1.5), 'blind': ((1.0, .70, .36), .36), 'pane': ((1.0, .60, .24), .30), 'glass': ((1.0, .50, .14), .09), 'cap': ((1.0, .74, .42), .55), 'letter': ((1.0, .74, .30), .7),
        'kitchen': ((.74, .95, .93), .85), 'kitchen2': ((.70, .92, .90), .5), 'kitchen3': ((.60, .82, .80), .16), 'tubelight': ((.95, 1.0, 1.0), 3.0)}      # the kitchen's tube lights
TILE = (.095, .30, .05)                                     # under yellow bulbs the green tiles turn yellowish


def glow(materials):
    materials['tile'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*TILE, 1)
    for n, (c, s) in GLOW.items():
        m = materials[n]
        p = m.node_tree.nodes['Principled BSDF']
        p.inputs['Emission Color'].default_value = (*c, 1); p.inputs['Emission Strength'].default_value = s
        m.cycles.emission_sampling = 'NONE'                 # the lamps below do the lighting; the bulbs are only seen


def twinkle(materials, frame):
    """each bulb a little brighter or dimmer, differently in each frame."""
    for n in ('bulb', 'amber'):
        t = materials[n].node_tree; p = t.nodes['Principled BSDF']
        g = t.nodes.get('Twinkle')
        if g is None:
            q = t.nodes.new('ShaderNodeNewGeometry'); s = t.nodes.new('ShaderNodeVectorMath'); s.operation = 'SNAP'; s.inputs[1].default_value = (.37, .37, .37)
            g = t.nodes.new('ShaderNodeTexWhiteNoise'); g.name = 'Twinkle'; g.noise_dimensions = '4D'
            m = t.nodes.new('ShaderNodeMapRange'); k = p.inputs['Emission Strength'].default_value; m.inputs['To Min'].default_value = k * .55; m.inputs['To Max'].default_value = k * 1.45
            t.links.new(q.outputs['Position'], s.inputs[0]); t.links.new(s.outputs[0], g.inputs['Vector']); t.links.new(g.outputs['Value'], m.inputs['Value']); t.links.new(m.outputs[0], p.inputs['Emission Strength'])
        g.inputs['W'].default_value = 3.7 * frame


def lights(objects, coll, F1, F2, F3, DECK, PROM, MID):
    for n in GLOW:
        for o in objects:
            if o.name.split('.')[0] == n: o.visible_diffuse = False
    k = [0]

    def lamp(kind, at, color, watts, **q):
        k[0] += 1
        d = bpy.data.lights.new(f'Lamp {k[0]}', kind); d.color = color; d.energy = watts * POWER
        for a, v in q.items(): setattr(d, a, v)
        o = bpy.data.objects.new(d.name, d); coll.objects.link(o); o.location = at; o.visible_camera = False; o.visible_glossy = kind != 'AREA'
        return o

    def strip(a, c, to, per, color=WARM, w=.25):
        """a long lamp from a to c shining along `to`; per: watts a metre."""
        a, c, to = V(a), V(c), V(to).normalized()
        L = (c - a).length
        o = lamp('AREA', (a + c) / 2, color, per * L, shape='RECTANGLE', size=L, size_y=w)
        x = (c - a).normalized(); z = -to; y = z.cross(x).normalized(); z = x.cross(y)
        from mathutils import Matrix
        o.rotation_euler = Matrix((x, y, z)).transposed().to_euler()
        return o

    def ring(x0, y0, x1, y1, z, out, down, per, color=WARM, sides='fblr', cx=0.0):
        """lamps round a rectangle; out: +1 shines outwards, -1 inwards."""
        for s, a, c, n in (('f', (x0, y0, z), (x1, y0, z), (0, -1)), ('b', (x0, y1, z), (x1, y1, z), (0, 1)), ('l', (x0, y0, z), (x0, y1, z), (-1, 0)), ('r', (x1, y0, z), (x1, y1, z), (1, 0))):
            if s in sides: strip(a, c, (n[0] * out, n[1] * out, -down), per, color)

    # the long floors: under each eave onto the wall, and at each wall's foot down the tiles
    for z, y, wall in ((4.62, -.02, 1.27), (8.25, -.95, 1.27), (12.2, -1.2, 0.0)):
        for a, c in ((-37, -5.2), (5.2, 37)): strip((a, y, z), (c, y, z), (0, .8, -1), 11)
        for s in (-1, 1): strip((s * 38.7, .3, z), (s * 38.7, 18.2, z), (-s, 0, -.9), 9)
    for z, y, x in ((F2 + .62, 1.02, 37.7), (F3 + .62, -.22, 38.0), (DECK + .55, -.3, 38.1)):
        for a, c in ((-37.5, -6.0), (6.0, 37.5)): strip((a, y, z), (c, y, z), (0, -.75, -1), 8)
        for s in (-1, 1): strip((s * x, .2, z), (s * x, 18.0, z), (s * .75, 0, -1), 7)
    # the entrance
    strip((-5.6, -1.75, 9.3), (5.6, -1.75, 9.3), (0, .8, -1), 22); strip((-4.8, -1.0, 12.1), (4.8, -1.0, 12.1), (0, -.2, -1), 10); strip((-4.2, 0.1, 5.5), (4.2, .1, 5.5), (0, .5, -1), 26)
    # the promenade, and the light it throws on the water
    strip((-29, -.2, 3.6), (-6, -.2, 3.6), (0, -.6, -1), 9); strip((6, -.2, 3.6), (29, -.2, 3.6), (0, -.6, -1), 9)
    strip((-29, -4.6, 2.6), (29, -4.6, 2.6), (0, 1, -.35), 3.5)
    for s in (-1, 1): strip((s * 30.5, -.6, 4.2), (s * 37, -.6, 4.2), (0, -.4, -1), 16)
    for x, y, z in [(s * q, y, z) for s in (-1, 1) for q, y, z in ((35.6, -1.0, F1 + 2.7), (32.45, -1.0, F1 + 2.7), (14.5, -2.15, PROM + 2.5), (6.9, -2.15, PROM + 2.5))]:
        lamp('POINT', (x, y - .3, z), WARM, 55, shadow_soft_size=.35)
    # the roof deck's lamps
    for i in range(10): lamp('POINT', (-34 + 7.55 * i, 1.0, DECK + 2.1), AMBER, 26, shadow_soft_size=.2)
    # the roof house and the pagoda, tier by tier: (wall ring, eave height), (tiles from, height)
    ring(-21.9, 4.75, 21.9, 13.05, 16.35, -1, 1.3, 4, sides='flr')
    ring(-7.0, 3.35, 7.0, 14.45, 16.35, -1, 1.2, 7, sides='fblr'); ring(-20.4, 6.2, 20.4, 11.6, 18.6, 1, 1.1, 5); ring(-5.25, 5.0, 5.25, 12.8, 18.65, 1, .9, 9)
    ring(-5.7, 4.7, 5.7, 13.1, 19.75, -1, 1.2, 8); ring(-8.4, 5.9, 8.4, 11.9, 19.75, -1, 1.2, 8, sides='lr'); ring(-4.0, 6.35, 4.0, 11.45, 21.95, 1, .9, 8); ring(-6.6, 7.6, 6.6, 10.2, 21.9, 1, .9, 7, sides='lr')
    ring(-5.2, 5.75, 5.2, 12.05, 23.05, -1, 1.2, 8); ring(-2.9, 7.0, 2.9, 10.8, 25.4, 1, .8, 10)
    for y, d in ((6.4, -1), (11.4, 1)): strip((-1.6, y, 26.6), (1.6, y, 26.6), (0, d * .2, -1), 8)
    for s in (-1, 1):                                       # the corner pavilions
        x, y = s * 35.15, 14.5
        ring(x - 2.9, y - 2.9, x + 2.9, y + 2.9, 16.2, -1, 1.2, 9)
        for a in range(4): lamp('POINT', (x + 1.35 * math.cos(a * math.pi / 2), y + 1.35 * math.sin(a * math.pi / 2), 20.4), WARM, 26, shadow_soft_size=.2)
        for i in range(3): lamp('POINT', (s * (24 + 3.8 * i), 9.0, 14.9), WARM, 16, shadow_soft_size=.3)
    # the two neon signs and what they colour
    strip((-20.2, 5.4, 20.2), (-9.8, 5.4, 20.2), (0, -.45, -1), 26, GREEN, 1.6); lamp('POINT', (-15, 7.2, 20.6), GREEN, 70, shadow_soft_size=1.2); lamp('POINT', (-9.0, 5.8, 21.0), GREEN, 40, shadow_soft_size=.6)
    strip((12.6, 5.2, 21.5), (17.3, 5.2, 21.5), (0, -.35, -1), 46, RED, 2.2); lamp('POINT', (11.6, 5.8, 23.0), RED, 90, shadow_soft_size=1.0); lamp('POINT', (15, 8.0, 21.0), RED, 80, shadow_soft_size=1.0)
    # the working side: fewer, plainer lamps
    for x, y, z, w in ((30.2, 19.6, 4.3, 45), (20.0, 19.6, 4.3, 45), (15.9, 19.6, 4.3, 45), (-15.0, 19.6, 4.3, 45), (-20.4, 19.6, 4.3, 45), (-30.2, 19.6, 4.3, 45), (20.6, 17.3, 15.4, 40), (16.6, 17.3, 15.4, 40), (13.0, 17.3, 15.4, 40), (-13.6, 17.3, 15.4, 40), (-19.0, 17.3, 15.4, 40), (-8.0, 17.3, 15.4, 40)):
        lamp('POINT', (x, y, z), WARM, w, shadow_soft_size=.35)
    for z in (8.45, 11.85): strip((-9.2, 20.68, z), (8.7, 20.68, z), (0, .75, -1), 13, TUBE)          # the kitchen windows, onto the ledges and the water
    strip((-9, 21.5, 5.3), (8.6, 21.5, 5.3), (0, -.9, -1), 3, TUBE)
    for x in (16.4, 19.1, 21.8, -16.1, -18.3): strip((x - 1.1, 19.8, 7.7), (x + 1.1, 19.8, 7.7), (0, .8, -1), 7, TUBE)
    for x in (30.0, 26.5, 20.3, 17.0, -15.4, -19.0, -25.2, -28.9): strip((x - 1.2, 17.75, 4.2), (x + 1.2, 17.75, 4.2), (0, .8, -1), 7, TUBE)
    for s in (-1, 1): strip((s * 24, 20.7, 13.6), (s * 35, 20.7, 9.0), (0, -.7, -1), 4)


def dusk(sc):
    bg = sc.world.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (.11, .20, .46, 1); bg.inputs['Strength'].default_value = .42


def water(shift=0.0, base=(.006, .02, .045)):
    m = bpy.data.materials.new('Night water'); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    p = n['Principled BSDF']; p.inputs['Base Color'].default_value = (*base, 1); p.inputs['Roughness'].default_value = .09
    t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = .9; t.inputs['Detail'].default_value = 3
    c = n.new('ShaderNodeTexCoord'); v = n.new('ShaderNodeVectorMath'); v.operation = 'MULTIPLY_ADD'; v.inputs[1].default_value = (.55, 1.6, 1); v.inputs[2].default_value = (shift, shift * 2.3, shift)
    b = n.new('ShaderNodeBump'); b.inputs['Strength'].default_value = .55; b.inputs['Distance'].default_value = .35
    g = n.new('ShaderNodeNewGeometry')
    l.new(g.outputs['Position'], v.inputs[0]); l.new(v.outputs[0], t.inputs['Vector']); l.new(t.outputs[0], b.inputs['Height']); l.new(b.outputs['Normal'], p.inputs['Normal'])
    n.remove(c)
    return m


def bloom(path, k=1.0):
    """the haze round bright lamps, added to the finished picture (alpha is widened with it)."""
    import numpy as np
    from PIL import Image
    from scipy.ndimage import gaussian_filter as G
    im = np.asarray(Image.open(path).convert('RGBA')).astype(np.float32) / 255
    rgb, a = im[..., :3] ** 2.2 * im[..., 3:], im[..., 3]
    hot = np.clip(rgb - .45, 0, 1) * 1.6
    haze = sum(w * np.stack([G(hot[..., i], s * k) for i in range(3)], -1) for s, w in ((2, .35), (7, .45), (22, .55)))
    out = 1 - (1 - np.clip(rgb, 0, 1)) * (1 - np.clip(haze, 0, 1))
    al = np.maximum(a, np.clip(haze.max(-1) * 1.6, 0, 1))
    out = np.where(al[..., None] > 1e-4, out / np.maximum(al[..., None], 1e-4), 0)
    Image.fromarray((np.dstack([np.clip(out, 0, 1) ** (1 / 2.2), al]) * 255 + .5).astype(np.uint8)).save(path)
