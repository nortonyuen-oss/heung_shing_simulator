"""The fishing boats' paint after years at sea, their names, and their lights by night."""
import math

import bpy
from mathutils import Vector as V

import vehicle_kit as K
import ship_age
import ship_night

# material: (faded, grime, rust, flaking paint), as ship_age.AGE
AGE = {'hull': (.40, .65, .62, .35), 'band': (.25, .85, .60, .25), 'boot': (.40, .75, .40, .35), 'strake': (.35, .7, .55, .3), 'cap': (.3, .8, .30, .3), 'lining': (.35, .85, .45, .35), 'deck': (.25, .95, .15, 0), 'updeck': (.3, .9, .35, .2),
       'enamel': (.1, .4, .3, 0), 'white': (.15, .72, .48, .06), 'side': (.2, .8, .5, .1), 'trim': (.40, .6, .35, .28), 'fascia': (.35, .6, .3, .2), 'mast': (.40, .55, .40, .25), 'spar': (.35, .55, .45, .25), 'oldspar': (.3, .8, .2, .3), 'gear': (.42, .7, .60, .28), 'door': (.3, .55, .1, .1),
       'shut': (.35, .55, .05, .22), 'plastic': (.1, .55, .1, 0), 'iron': (.1, .5, .85, 0), 'rust': (.1, .5, .6, 0), 'pipe': (.1, .55, .75, 0), 'steel': (.1, .5, .35, 0), 'frame': (.1, .5, .2, 0), 'rope': (.3, .8, 0, 0), 'rubber': (.35, .6, 0, 0),
       'tarp': (.45, .60, 0, 0), 'tarp2': (.45, .6, 0, 0), 'shade': (.3, .5, 0, 0), 'net': (.5, .7, 0, 0), 'net2': (.5, .7, 0, 0), 'pinknet': (.45, .6, 0, 0), 'sheet': (.4, .6, 0, 0), 'sack': (.2, .7, 0, 0), 'float': (.4, .55, 0, 0), 'cork': (.2, .7, 0, 0),
       'floor': (.3, .7, 0, .1), 'ceil': (.1, .4, 0, 0), 'ink': (.3, .5, .15, 0),
       'barrel': (.4, .55, 0, .05), 'barrel2': (.4, .55, 0, .05), 'crate': (.4, .55, 0, .05), 'crate2': (.4, .55, 0, .05), 'flag': (.3, .4, 0, 0), 'cloth': (.2, .4, 0, 0), 'green': (.2, .4, 0, 0), 'glass': (.05, .25, 0, 0), 'board': (.3, .8, 0, .2),
       # the junk's: bare and tarred timber, sun-bleached sails
       'wale': (.45, .5, .10, .25), 'red': (.40, .75, .12, .42), 'plank': (.50, .65, .08, .25), 'inner': (.4, .7, 0, .2), 'dark': (.45, .5, .06, .22), 'canopy': (.45, .85, .10, .25), 'house': (.45, .55, 0, .25), 'bamboo': (.3, .6, 0, 0), 'seat': (.3, .55, 0, .15),
       'sail': (.42, .50, 0, 0), 'bunt': (.35, .6, 0, 0), 'patch': (.35, .5, 0, 0), 'patch2': (.3, .5, 0, 0), 'flap': (.2, .85, 0, 0), 'line': (.2, .6, 0, 0), 'sign': (.25, .4, 0, .08)}
WET = ('hull', 'boot', 'strake', 'rubber', 'red', 'wale')

WARM, AMBER, FLOOD, FISH = (1.0, .66, .30), (1.0, .50, .13), (1.0, .88, .66), (1.0, .84, .52)
POWER = 2.0
PAINT = {'pale': (.74, .74, .68), 'cream': (.78, .70, .46), 'gold': (.76, .52, .13), 'ink': (.02, .02, .025), 'navy': (.012, .05, .20), 'slate': (.07, .08, .09)}
SEA = (.012, .075, .070)                                  # what the lamps show of the water
ZH = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'


# ── lettering ──
def at_bow(H, text, x0, z0, height, paint='pale'):
    """a name painted on both bows, reading from outside, bent to the planking."""
    def side(s):
        return lambda u, v: H.at(H.u(x0 - s * u, z0 + v), z0 + v, s, .028)
    return text, height, paint, [side(1), side(-1)]


def astern(H, text, z0, height, paint='pale'):
    out = .10 if paint == 'ink' else .02                    # on the trawler's cement band
    return text, height, paint, [lambda u, v: V((H.x(0, z0 + v) - out, -u, z0 + v))]


def letter(names, coll):
    for i, (text, height, paint, places) in enumerate(names):
        m = bpy.data.materials.get('Paint ' + paint) or K.material('Paint ' + paint, PAINT[paint], .6)
        for k, place in enumerate(places): K.letters(text, ZH, height, place, m, coll, f'Name {i}{k}', weight=.012, solid=True)


# ── night ──
def rooms(m, color, strength, soft=False):
    """windows: most of the panes lit, some brighter than others, a few dark. soft: one long pane, its light uneven but without edges."""
    t = m.node_tree; n, l = t.nodes, t.links; p = n['Principled BSDF']
    g = n.new('ShaderNodeNewGeometry'); s = n.new('ShaderNodeVectorMath'); s.operation = 'SNAP'; s.inputs[1].default_value = (1.7, 1.7, 1.3); w = n.new('ShaderNodeTexWhiteNoise')
    r = n.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value = .18; r.inputs['From Max'].default_value = .9; r.inputs['To Min'].default_value = .03 * strength; r.inputs['To Max'].default_value = strength
    if soft:
        q = n.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value = .42; q.inputs['Detail'].default_value = 1; r.interpolation_type = 'SMOOTHSTEP'
        r.inputs['From Min'].default_value = .30; r.inputs['From Max'].default_value = .66; r.inputs['To Min'].default_value = .16 * strength
        l.new(g.outputs['Position'], q.inputs['Vector']); l.new(q.outputs[0], r.inputs['Value']); l.new(r.outputs[0], p.inputs['Emission Strength']); p.inputs['Emission Color'].default_value = (*color, 1); return
    l.new(g.outputs['Position'], s.inputs[0]); l.new(s.outputs[0], w.inputs['Vector']); l.new(w.outputs['Value'], r.inputs['Value']); l.new(r.outputs[0], p.inputs['Emission Strength'])
    p.inputs['Emission Color'].default_value = (*color, 1)


def glow(M, panes=((1.0, .62, .26), .95)):
    for n, c, s in (('bulb', (1.0, .74, .38), 9.0), ('lamp', (1.0, .86, .58), 7.0), ('enamel', (1.0, .78, .45), .30), ('navred', (1.0, .03, .015), 8.0), ('navgreen', (.02, 1.0, .22), 5.0)):
        if n in M: p = M[n].node_tree.nodes['Principled BSDF']; p.inputs['Emission Color'].default_value = (*c, 1); p.inputs['Emission Strength'].default_value = s
    rooms(M['glass'], *panes)
    for n in ('bulb', 'lamp', 'glass', 'enamel', 'navred', 'navgreen'):
        if n in M: M[n].cycles.emission_sampling = 'NONE'
    ship_night.twinkle({n: M.get(n) or M['bulb'] for n in ('bulb', 'amber')}, 0)


def lights(obs, coll, lamps):
    for n in ('bulb', 'lamp', 'glass', 'enamel', 'navred', 'navgreen'):
        if n in obs: obs[n].visible_diffuse = False
    for i, (kind, at, way, color, watts) in enumerate(lamps):
        d = bpy.data.lights.new(f'Lamp {i}', kind.upper()); d.color = color; d.energy = watts * POWER; d.shadow_soft_size = .10; d['watts'] = watts * POWER
        o = bpy.data.objects.new(d.name, d); coll.objects.link(o); o.location = at; o.visible_camera = False; o.visible_glossy = False
        if kind == 'spot': d.spot_size = math.radians(115); d.spot_blend = .8; o.rotation_euler = V(way).to_track_quat('-Z', 'Y').to_euler()


def flicker(frame):
    """the second night picture: every lamp a little brighter or dimmer than in the first."""
    ship_night.twinkle({n: bpy.data.materials['bulb'] for n in ('bulb', 'amber')}, frame)
    for d in bpy.data.lights:
        if 'watts' in d: d.energy = d['watts'] * (1 + .30 * math.sin(2.4 * hash_of(d.name) + 3.14159 * frame))


def hash_of(name):
    return sum(ord(c) * (i + 3) for i, c in enumerate(name)) % 97
