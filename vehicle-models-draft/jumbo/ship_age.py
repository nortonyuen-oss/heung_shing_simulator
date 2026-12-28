"""Years at sea, painted over the ship's colours: sun-faded paint, soot in the corners, rain streaks, rust, weed at the
waterline. All of it is worked out from the place on the ship, so there are no picture files."""
import bpy

# material: (faded, grime, rust, flaking paint), 0..1
AGE = {
    'tile': (.62, .75, .0, .0), 'gold': (.30, .70, .12, .0), 'goldcap': (.3, .6, .1, 0), 'gild': (.30, .60, 0, 0), 'red': (.45, .65, .15, .30), 'column': (.35, .6, .10, .22), 'rail': (.55, .65, .22, .30),
    'panel': (.2, .85, .15, 0), 'cap': (.1, .55, 0, 0), 'wall': (.3, .7, 0, .15), 'redwall': (.45, .75, .10, .30), 'plaster': (.2, .85, .10, .1), 'pink': (.35, .75, .05, .15), 'blind': (.2, .65, 0, 0),
    'paintblue': (.45, .60, 0, .20), 'paintsky': (.50, .65, 0, .22), 'paintnavy': (.35, .5, 0, .18), 'paintpale': (.2, .7, 0, .1), 'paintred': (.4, .55, 0, .18), 'mosaic': (.3, .5, 0, 0), 'frieze': (.4, .6, 0, .2),
    'timber': (.4, .6, 0, .15), 'timberhi': (.4, .6, 0, .2), 'pagodapanel': (.45, .6, 0, .25), 'screen': (.4, .6, 0, .2), 'screenhi': (.4, .6, 0, .2), 'door': (.3, .5, 0, .1), 'step': (.4, .7, .05, .2), 'board': (.35, .5, 0, .08),
    'letter': (.2, .4, 0, 0), 'latt': (.1, .75, .1, 0), 'awning': (.55, .6, 0, 0), 'awning2': (.4, .6, 0, 0), 'hull': (.45, .80, .62, .30), 'hulldeck': (.4, .8, .35, .2), 'hulltrim': (.4, .6, .4, .2), 'promdeck': (.2, .85, .1, 0),
    'deck': (.25, .95, .05, 0), 'stage': (.2, .85, .3, 0), 'rooftop': (.2, .95, .15, 0), 'canopy': (.45, .85, .05, 0), 'canopytrim': (.4, .6, .15, .1), 'spire': (.35, .45, 0, .1), 'white': (.1, .7, .2, 0), 'steel': (.2, .65, .45, 0),
    'jumbo': (.40, .60, .12, .10), 'zhen': (.3, .5, .3, 0), 'zhenedge': (.3, .5, .3, 0), 'glass': (.05, .25, 0, 0), 'pane': (.1, .4, 0, 0), 'frame': (.2, .5, .1, 0), 'soffit': (.2, .6, 0, .1),
    'pinkwall': (.35, .85, .70, .12), 'whitewall': (.15, .80, .72, .10), 'bluewall': (.25, .75, .25, .05), 'greenwall': (.45, .80, .55, .20), 'greenframe': (.4, .7, .55, .2), 'greenroof': (.5, .85, .25, .1),
    'greentin': (.40, .7, .20, .05), 'whitetin': (.15, .75, .55, 0), 'tinroof': (.2, .75, .65, 0), 'shelf': (.3, .8, .75, 0), 'brownroof': (.3, .6, .2, 0), 'alu': (.1, .55, .05, 0), 'alupanel': (.2, .8, .30, 0),
    'ac': (.15, .75, .35, 0), 'tarp': (.4, .75, 0, 0), 'tread': (.2, .8, .4, 0), 'shutterred': (.4, .7, .4, .2), 'shuttergreen': (.4, .7, .4, .2), 'rubber': (.3, .5, 0, 0), 'globe': (0, .15, 0, 0), 'kitchen': (0, .3, 0, 0), 'kitchen2': (0, .3, 0, 0)}
SOOT, RUST, RUST2, RUNS, WEED = (.045, .036, .026), (.26, .080, .018), (.070, .026, .013), (.40, .15, .035), (.026, .038, .014)


class Nodes:
    def __init__(self, m):
        self.t = m.node_tree; self.n, self.l = self.t.nodes, self.t.links
        g = self.n.new('ShaderNodeNewGeometry'); self.pos = g.outputs['Position']
        s = self.n.new('ShaderNodeSeparateXYZ'); self.l.new(self.pos, s.inputs[0]); self.x, self.y, self.z = s.outputs
        q = self.n.new('ShaderNodeSeparateXYZ'); self.l.new(g.outputs['Normal'], q.inputs[0]); self.up = self.math('ABSOLUTE', q.outputs[2])

    def put(self, socket, v):
        if isinstance(v, bpy.types.NodeSocket): self.l.new(v, socket)
        elif isinstance(v, tuple) and len(v) == 3 and socket.type == 'RGBA': socket.default_value = (*v, 1)
        else: socket.default_value = v

    def math(self, op, a, b=0.0, clamp=False):
        n = self.n.new('ShaderNodeMath'); n.operation = op; n.use_clamp = clamp
        self.put(n.inputs[0], a)
        if op != 'ABSOLUTE': self.put(n.inputs[1], b)
        return n.outputs[0]

    def noise(self, scale, stretch=(1, 1, 1), detail=4, rough=.6, off=0):
        v = self.n.new('ShaderNodeVectorMath'); v.operation = 'MULTIPLY_ADD'; self.l.new(self.pos, v.inputs[0]); v.inputs[1].default_value = stretch; v.inputs[2].default_value = (off, off * 1.7, off * .3)
        n = self.n.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; n.inputs['Roughness'].default_value = rough
        self.l.new(v.outputs[0], n.inputs['Vector']); return n.outputs[0]

    def ramp(self, v, lo, hi, a=0.0, b=1.0):
        n = self.n.new('ShaderNodeMapRange'); n.interpolation_type = 'SMOOTHSTEP'
        for k, q in enumerate((v, lo, hi, a, b)): self.put(n.inputs[k], q)
        return n.outputs[0]

    def mix(self, f, a, b, how='MIX'):
        n = self.n.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = how; n.clamp_factor = True
        self.put(n.inputs[0], f)
        rgba = [s for s in n.inputs if s.type == 'RGBA']; self.put(rgba[0], a); self.put(rgba[1], b)
        return next(s for s in n.outputs if s.type == 'RGBA')


WET = ('hull', 'hulltrim', 'hulldeck', 'rubber', 'stage', 'greenframe', 'tyre')


def age(mats, k=1.0, table=AGE, afloat=WET, weed=(.30, .95)):
    """k: how old; 0 leaves the paint new. afloat: what stands in the water; weed: the heights it thins out between."""
    for name, (fade, grime, rust, flake) in table.items():
        m = mats.get(name)
        if m is None or k <= 0: continue
        p = m.node_tree.nodes['Principled BSDF']
        c = tuple(p.inputs['Base Color'].default_value)[:3]
        q = Nodes(m); mul = lambda a, b: q.math('MULTIPLY', a, b)
        lum = .3 * c[0] + .6 * c[1] + .1 * c[2]
        # bleached by the sun: greyer and a little lighter, in broad patches
        pale = tuple(v * .52 + lum * .42 + .035 for v in c)
        patch = q.ramp(q.noise(.35, off=3), .32, .68, .35, 1.0)
        out = q.mix(mul(patch, fade * k), c, pale)
        if name == 'tile':                                   # some courses replaced or faded to blue-grey, moss in the hollows
            w = q.ramp(q.noise(.16, (1, 1, .3), 2, off=21), .53, .60); out = q.mix(mul(w, .75 * k), out, (.10, .21, .19))
            w = q.ramp(q.noise(.9, (1, 1, .2), 2, off=77), .60, .64); out = q.mix(mul(w, .5 * k), out, (.045, .16, .06))
            w = q.ramp(q.noise(1.3, (2.6, 2.6, .5), 3, off=8), .54, .68); out = q.mix(mul(w, .72 * k), out, (.028, .050, .02))
        # fine mottling, so that no large surface is one flat colour
        out = q.mix(.55 * k, out, q.mix(q.ramp(q.noise(5.5, detail=6, rough=.7, off=5), .3, .7), (.52, .50, .46), (1.14, 1.13, 1.10)), 'MULTIPLY')
        # paint flaked off to what is under it
        if flake:
            f = q.ramp(q.noise(3.2, (1, 1, .8), 8, .72, off=11), .655 - .06 * flake, .675 - .06 * flake)
            out = q.mix(mul(f, .8 * k), out, tuple(v * .35 + u * .65 for v, u in zip(c, (.20, .15, .11))))
        # rain streaks down the upright faces, puddle stains on the flat ones
        side = q.ramp(q.up, .45, .9, 1.0, 0.0)
        s = q.ramp(q.noise(1.0, (3.6, 3.6, .20), 5, .65, off=17), .47, .72); flat = q.ramp(q.noise(.8, detail=6, rough=.68, off=29), .46, .66)
        wet = q.math('ADD', mul(s, side), mul(flat, q.math('SUBTRACT', 1.0, side)), True)
        out = q.mix(mul(wet, .72 * grime * k), out, tuple(a * .5 + b * .35 for a, b in zip(SOOT, c)))
        # soot where surfaces meet
        a = q.n.new('ShaderNodeAmbientOcclusion'); a.samples = 6; a.inputs['Distance'].default_value = .55
        hollow = q.ramp(a.outputs['AO'], .35, .95, 1.0, 0.0)
        out = q.mix(mul(hollow, .85 * grime * k), out, tuple(a_ * .6 + b * .16 for a_, b in zip(SOOT, c)))
        # rust: blotches, and the runs under them
        if rust:
            blot = q.ramp(q.noise(1.1, (1, 1, .55), 8, .70, off=41), .66 - .17 * rust, .72 - .13 * rust)
            run = mul(q.ramp(q.noise(1.0, (5.5, 5.5, .16), 4, .6, off=47), .62 - .14 * rust, .80 - .12 * rust), side)
            tone = q.mix(q.ramp(q.noise(4.0, detail=6, off=53), .38, .62), RUST, RUST2)
            out = q.mix(mul(run, .70 * k), out, RUNS if lum > .3 else RUST); out = q.mix(mul(blot, .85 * k), out, tone)
        # weed and slime at the waterline
        if name in afloat:
            h = q.math('ADD', q.z, mul(q.math('SUBTRACT', q.noise(1.6, (1, 1, .2), 5, off=61), .5), 1.6 * weed[1]))
            out = q.mix(mul(q.ramp(h, weed[0], weed[1], 1.0, 0.0), .95 * k), out, WEED)
        q.l.new(out, p.inputs['Base Color'])
        r = p.inputs['Roughness'].default_value
        p.inputs['Roughness'].default_value = min(.9, r + .22 * k) if name not in ('glass', 'globe', 'kitchen', 'kitchen2') else r + .06 * k
        p.inputs['Coat Weight'].default_value *= 1 - .8 * k
        p.inputs['Metallic'].default_value *= 1 - .4 * k
