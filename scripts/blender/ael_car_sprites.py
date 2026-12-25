"""機場快綫 (Airport Express) car sprites, built and rendered in Blender (Cycles).

Run headless:
  blender -b --factory-startup -P scripts/blender/ael_car_sprites.py -- [options]

Options:
  --cars front,middle,rear   car types to render (default: all three)
  --dirs N,NE,...            directions (default: all eight)
  --coupled                  also render front + middle + rear coupled on a NE track
  --only-coupled             render only the coupled test
  --samples 96               Cycles samples (denoised)
  --res 640                  pixels per direction (square)
  --out DIR                  output folder (default: scripts/source-art/ael)
  --no-lines                 skip the Freestyle outlines

Model: one car is 24 m long, 3.1 m wide and 3.8 m from rail top to roof, then
drawn 1.25 times across and up (CROSS_SCALE) to match the game's metro cars.
Origin at the car centre on rail level, length along +X. "front" has its cab
at +X, "rear" at -X, "middle" has flat ends with gangways at both. The look
follows Norton's hybrid sheets (ael-*-hybrid, 2026-12-25): warm silver body,
dark window band over a teal stripe, a royal-blue streamlined nose with white,
gold and teal rays sweeping back from it, white roof units and a pantograph
with red arms on every car. No logos, lettering or numbers.

Camera: orthographic, 30 degrees elevation (true 2:1), 45 degrees azimuth, never
moves. Render scale: 1 m along a map axis = 16 px across and 8 px down (a
vertical metre is 19.6 px). The game is 20 m a tile at 100x50 px, i.e. 2.5 px
across per metre at zoom 1: scale these renders by 2.5 / 16 = 0.15625 for true
size (or 0.203 to match the metro cars, which are drawn 1.3 times).

Directions are the screen direction the car's +X end points to. The car rotates,
the camera and the sun do not. The car centre (rail level) is the image centre.
"""

import bpy
import bmesh
import math
import os
import sys
import json
import argparse
from mathutils import Vector, Matrix

# ---------------------------------------------------------------- arguments

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
ap = argparse.ArgumentParser()
ap.add_argument('--cars', default='front,middle,rear')
ap.add_argument('--dirs', default='N,NE,E,SE,S,SW,W,NW')
ap.add_argument('--coupled', action='store_true')
ap.add_argument('--only-coupled', action='store_true')
ap.add_argument('--samples', type=int, default=96)
ap.add_argument('--res', type=int, default=640)
ap.add_argument('--out', default=None)
ap.add_argument('--no-lines', action='store_true')
ap.add_argument('--look', default='AgX - Punchy')
ap.add_argument('--shadow', action='store_true', help='bake a ground shadow (the game\'s rail sprites have none)')
ap.add_argument('--mask', action='store_true',
                help='render flat masks instead of the art: window glass red, white lamps green, red lamps blue '
                     '(the night light and lamp points of the game art, ael_game_art.py)')
args = ap.parse_args(argv)

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
OUT = os.path.abspath(args.out) if args.out else os.path.join(ROOT, 'scripts', 'source-art', 'ael')

# ---------------------------------------------------------------- dimensions (metres)

CAR_LEN = 24.0
HALF_LEN = CAR_LEN / 2
HALF_W = 3.1 / 2
ROOF_Z = 3.8            # rail top to roof
BODY_Z = 1.0            # bottom of the body shell
FLOOR_Z = 1.16          # top of the floor inside
R_BOTTOM = 0.12         # bottom corner radius of the body section
R_ROOF = 0.45           # roof edge bevel
SHELL = 0.05            # body wall thickness (cars with windows)
PITCH = 24.6            # car centre to car centre when coupled (0.6 m between ends)
# The game's rail art draws the cross-section bigger than true against the length
# (metro cars: thickness / length 0.238 on the diagonals, 0.216 side-on; a true
# 24 x 3.1 x 3.8 m car gives 0.19 and 0.17). Each car is built true to size and
# then scaled by this across and up, so it reads as 3.9 m wide and 4.75 m tall.
CROSS_SCALE = 1.25
BOGIE_X = 8.5

# cab end: a streamlined nose, NOSE_LEN long, ending in a small lamp panel at the tip
NOSE_LEN = 3.4
CAB_START = HALF_LEN - NOSE_LEN    # where the taper begins, toward the cab
TIP_TOP, TIP_BOTTOM, TIP_HALF_W = 1.78, 1.06, 0.82
CAB_BULKHEAD = 8.1                 # back wall of the driver's cab, toward the cab


def nose_top(d):
    """Height of the top of the section d metres back from the tip."""
    t = min(1.0, max(0.0, d / NOSE_LEN))
    return TIP_TOP + (ROOF_Z - TIP_TOP) * (1 - (1 - t) ** 2.2)


def nose_bottom(d):
    return BODY_Z + (TIP_BOTTOM - BODY_Z) * max(0.0, 1 - d / 0.45) ** 2


def nose_half_width(d):
    t = min(1.0, max(0.0, d / 2.0))
    return TIP_HALF_W + (HALF_W - TIP_HALF_W) * (1 - (1 - t) ** 2.6)


# livery heights on the side (top down: silver, window band, dark line, teal, light line, lower body)
BAND_Z = (2.18, 3.10)
DARKLINE_Z = (2.12, 2.18)
STRIPE_Z = (1.86, 2.12)
LIGHTLINE_Z = (1.80, 1.86)
LAMP_Z = (1.44, 1.68)              # white-red-white lamp band on the tip panel
WINDOW_Z = (2.28, 3.02)
WIN_W = 1.95
WIN_R = 0.12
GASKET = 0.06
# blue nose: d < 1.7 + 1.25 (z - 1), at most 4.9 m back on the roof
BLUE_D0, BLUE_SLOPE, BLUE_MAX = 1.7, 1.25, 4.9
# rays sweeping back from the nose: apex (d, z), then (from deg, to deg, colour, ends d)
RAY_APEX = (2.2, 1.45)
RAYS = ((-17, -10, 'teal2', 7.6), (-8.5, -4, 'white', 8.2), (-2.5, 1.5, 'gold', 8.6),
        (3, 7, 'white', 7.4), (8.5, 12.5, 'teal2', 7.8), (14, 17.5, 'gold', 6.8))
# middle car: leaves low at both ends, apex just past the end (from the end, z)
LEAF_APEX = (-0.2, 1.2)
LEAVES = ((2, 7, 'teal2', 3.6), (9, 13.5, 'gold', 3.1), (15.5, 20, 'teal2', 3.3), (22, 26, 'gold', 2.6))

CAB_DOORS = (2.85, -5.5)     # door centres, along the car toward the cab
MIDDLE_DOORS = (-5.7, 5.7)
DOOR_W = 1.5
DOOR_Z = (BODY_Z + R_BOTTOM + 0.03, 3.14)
MIDDLE_WINDOWS = (-10.05, -7.85, -3.45, -1.15, 1.15, 3.45, 7.85, 10.05)
CAB_WINDOWS = (-10.05, -7.85, -3.4, -1.25, 0.9, 4.75, 6.85)    # toward the cab
CAB_WIN_W = 1.9
MIDDLE_AC, MIDDLE_PANTO = (-7.0, 0.0, 7.0), -3.5
CAB_AC, CAB_PANTO = (-7.7, -0.9), -4.3                          # toward the cab

# ---------------------------------------------------------------- camera & light

ELEVATION = math.radians(30.0)
AZIMUTH = math.radians(45.0)
PX_ACROSS_PER_M = 16.0                                   # along a map axis
PX_PER_M = PX_ACROSS_PER_M / math.cos(math.radians(45))  # ortho scale, ~22.63 px/m

# screen angle phi: 0 = down the screen, 90 = right, 180 = up, -90 = left
DIRECTIONS = {'N': 180, 'NE': 135, 'E': 90, 'SE': 45, 'S': 0, 'SW': -45, 'W': -90, 'NW': -135}
DIAGONALS = ('NE', 'SE', 'SW', 'NW')


def yaw_for(direction):
    """World yaw that makes the car's +X end point to this screen direction."""
    return math.radians(DIRECTIONS[direction]) + AZIMUTH


# sun: fixed to the camera, from over the viewer's shoulder (SUN_PHI 0 shines the way the
# camera looks), so both diagonals light their visible side alike, as the game's metro cars do
SUN_PHI = math.radians(0)
SUN_ELEVATION = math.radians(42)
SUN_STRENGTH = 3.6
SUN_ANGLE = math.radians(3)
WORLD_STRENGTH = 0.9
LINE_COLOUR = (0.05, 0.06, 0.08)
LINE_PX = 1.3

# ---------------------------------------------------------------- materials


def srgb(hex_colour):
    h = hex_colour.lstrip('#')
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)


def set_input(node, names, value):
    for name in names if isinstance(names, (list, tuple)) else [names]:
        if name in node.inputs:
            node.inputs[name].default_value = value
            return True
    return False


def principled(name, colour, metallic=0.0, roughness=0.5, coat=0.0, emission=0.0, ior_level=0.5):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes['Principled BSDF']
    set_input(bsdf, 'Base Color', srgb(colour))
    set_input(bsdf, 'Metallic', metallic)
    set_input(bsdf, 'Roughness', roughness)
    set_input(bsdf, ['Specular IOR Level', 'Specular'], ior_level)
    set_input(bsdf, ['Coat Weight', 'Clearcoat'], coat)
    set_input(bsdf, ['Coat Roughness'], 0.05)
    if emission:
        set_input(bsdf, ['Emission Color'], srgb(colour))
    set_input(bsdf, ['Emission Strength'], emission)
    mat.diffuse_color = srgb(colour)
    return mat


def glass_material():
    """Window glass: tinted see-through from outside with a sheen; seen from
    inside (the far side of the car) it is opaque, so windows never show the
    background through the car."""
    mat = bpy.data.materials.new('ael_window_glass')
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    clear = nt.nodes.new('ShaderNodeBsdfTransparent')
    clear.inputs['Color'].default_value = (0.30, 0.34, 0.37, 1)
    far = nt.nodes.new('ShaderNodeBsdfDiffuse')
    far.inputs['Color'].default_value = srgb('#1E2A36')
    through = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(geo.outputs['Backfacing'], through.inputs['Fac'])
    nt.links.new(clear.outputs[0], through.inputs[1])
    nt.links.new(far.outputs[0], through.inputs[2])
    gloss = nt.nodes.new('ShaderNodeBsdfGlossy')
    gloss.inputs['Roughness'].default_value = 0.06
    gloss.inputs['Color'].default_value = (0.55, 0.68, 0.75, 1)
    lw = nt.nodes.new('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.35
    fac = nt.nodes.new('ShaderNodeMath')
    fac.operation = 'MULTIPLY_ADD'
    fac.use_clamp = True
    nt.links.new(lw.outputs['Fresnel'], fac.inputs[0])
    fac.inputs[1].default_value = 0.4
    fac.inputs[2].default_value = 0.30
    mix = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(fac.outputs[0], mix.inputs['Fac'])
    nt.links.new(through.outputs[0], mix.inputs[1])
    nt.links.new(gloss.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs['Surface'])
    mat.diffuse_color = srgb('#2E3D4C')
    return mat


def shade_nodes(nt, ao_dist=0.22, ao_mix=0.35, grime=0.0, bevel=0.025, mottle=0.0):
    """Sockets shared by every BSDF of one material: a shade factor (ambient
    occlusion, a little grime low down, a soft painted mottle) and a bevelled normal."""
    ao = nt.nodes.new('ShaderNodeAmbientOcclusion')
    ao.samples = 8
    ao.inputs['Distance'].default_value = ao_dist
    lerp = nt.nodes.new('ShaderNodeMapRange')
    lerp.inputs['To Min'].default_value = 1.0 - ao_mix
    lerp.inputs['To Max'].default_value = 1.0
    nt.links.new(ao.outputs['AO'], lerp.inputs['Value'])
    shade = lerp.outputs['Result']
    if grime:
        tc = nt.nodes.new('ShaderNodeTexCoord')
        sep = nt.nodes.new('ShaderNodeSeparateXYZ')
        nt.links.new(tc.outputs['Object'], sep.inputs[0])
        low = nt.nodes.new('ShaderNodeMapRange')       # 1 at the body bottom, 0 from 1.9 m up
        low.inputs['From Min'].default_value = BODY_Z
        low.inputs['From Max'].default_value = 1.9
        low.inputs['To Min'].default_value = 1.0 - grime
        low.inputs['To Max'].default_value = 1.0
        nt.links.new(sep.outputs[2], low.inputs['Value'])
        mul = nt.nodes.new('ShaderNodeMath')
        mul.operation = 'MULTIPLY'
        nt.links.new(shade, mul.inputs[0])
        nt.links.new(low.outputs['Result'], mul.inputs[1])
        shade = mul.outputs[0]
    if mottle:
        tc2 = nt.nodes.new('ShaderNodeTexCoord')
        noise = nt.nodes.new('ShaderNodeTexNoise')
        noise.inputs['Scale'].default_value = 0.9
        noise.inputs['Detail'].default_value = 4.0
        noise.inputs['Roughness'].default_value = 0.6
        nt.links.new(tc2.outputs['Object'], noise.inputs['Vector'])
        mr = nt.nodes.new('ShaderNodeMapRange')
        mr.inputs['From Min'].default_value = 0.3
        mr.inputs['From Max'].default_value = 0.7
        mr.inputs['To Min'].default_value = 1.0 - mottle
        mr.inputs['To Max'].default_value = 1.0 + mottle
        nt.links.new(noise.outputs['Fac'], mr.inputs['Value'])
        mul2 = nt.nodes.new('ShaderNodeMath')
        mul2.operation = 'MULTIPLY'
        nt.links.new(shade, mul2.inputs[0])
        nt.links.new(mr.outputs['Result'], mul2.inputs[1])
        shade = mul2.outputs[0]
    normal = None
    if bevel:
        bv = nt.nodes.new('ShaderNodeBevel')
        bv.samples = 6
        bv.inputs['Radius'].default_value = bevel
        normal = bv.outputs['Normal']
    return shade, normal


def shade_bsdf(nt, bsdf, shade, normal):
    """Multiply the BSDF's base colour by the shade factor and use the bevel normal."""
    col = tuple(bsdf.inputs['Base Color'].default_value)
    mul = nt.nodes.new('ShaderNodeVectorMath')
    mul.operation = 'MULTIPLY'
    mul.inputs[0].default_value = col[:3]
    nt.links.new(shade, mul.inputs[1])
    nt.links.new(mul.outputs[0], bsdf.inputs['Base Color'])
    if normal is not None:
        nt.links.new(normal, bsdf.inputs['Normal'])


def enrich(mat, **kw):
    nt = mat.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    if bsdf is None:
        return
    shade, normal = shade_nodes(nt, **kw)
    shade_bsdf(nt, bsdf, shade, normal)


MATS = {}


def make_materials():
    # colours picked from Norton's hybrid sheets, then set for the AgX Punchy view
    MATS['silver'] = principled('ael_silver', '#CFC8BB', metallic=0.15, roughness=0.36, coat=0.15)
    MATS['roof'] = principled('ael_roof', '#E2DACB', metallic=0.15, roughness=0.45, coat=0.1)
    MATS['band'] = principled('ael_window_band', '#3E5868', metallic=0.15, roughness=0.26, coat=0.3)
    MATS['darkline'] = principled('ael_dark_line', '#12252A', roughness=0.3)
    MATS['teal'] = principled('ael_teal', '#119C8A', metallic=0.1, roughness=0.32, coat=0.2)
    MATS['lightline'] = principled('ael_light_line', '#B5BDB4', metallic=0.3, roughness=0.3)
    MATS['lower_cab'] = principled('ael_champagne', '#B89D76', metallic=0.15, roughness=0.38, coat=0.15)
    MATS['lower_mid'] = principled('ael_warm_grey', '#ADA59A', metallic=0.15, roughness=0.38, coat=0.15)
    MATS['blue'] = principled('ael_nose_blue', '#1458A8', metallic=0.25, roughness=0.3, coat=0.3)
    MATS['white'] = principled('ael_ray_white', '#F0EEE6', metallic=0.05, roughness=0.3, coat=0.2)
    MATS['gold'] = principled('ael_ray_gold', '#D9B95A', metallic=0.3, roughness=0.3, coat=0.2)
    MATS['teal2'] = principled('ael_ray_teal', '#1FAE98', metallic=0.1, roughness=0.3, coat=0.2)
    MATS['mask'] = principled('ael_windscreen', '#14212C', metallic=0.1, roughness=0.08, ior_level=0.7, coat=0.5)
    MATS['lamp'] = principled('ael_lamp_white', '#F4F2EA', roughness=0.1, coat=0.5, emission=0.8)
    MATS['red'] = principled('ael_lamp_red', '#C0222E', roughness=0.12, coat=0.5, emission=0.5)
    MATS['inside'] = principled('ael_interior_wall', '#B9BEC4', roughness=0.6)
    MATS['under'] = principled('ael_underframe', '#121315', roughness=0.7)
    MATS['equip'] = principled('ael_equipment', '#2B2E33', metallic=0.3, roughness=0.55)
    MATS['rubber'] = principled('ael_rubber', '#141619', roughness=0.7)
    MATS['gangway'] = principled('ael_gangway', '#1E2023', roughness=0.9)
    MATS['steel'] = principled('ael_steel', '#A7ADB3', metallic=0.45, roughness=0.35)
    MATS['ceramic'] = principled('ael_insulator', '#C9C6BE', roughness=0.25, coat=0.3)
    MATS['carbon'] = principled('ael_carbon', '#1A1A1A', roughness=0.6)
    MATS['housing'] = principled('ael_lamp_housing', '#15171A', roughness=0.3)
    MATS['panto_red'] = principled('ael_pantograph_red', '#B0333B', metallic=0.2, roughness=0.35, coat=0.3)
    MATS['ac'] = principled('ael_roof_unit', '#D7D9D7', metallic=0.2, roughness=0.4)
    MATS['ac_dark'] = principled('ael_roof_grille', '#9AA1A5', metallic=0.3, roughness=0.55)
    MATS['amber'] = principled('ael_door_lamp', '#E8A021', roughness=0.2, emission=0.6)
    MATS['bogie'] = principled('ael_bogie', '#25282C', metallic=0.3, roughness=0.6)
    MATS['spring'] = principled('ael_spring', '#3A3D41', metallic=0.5, roughness=0.5)
    MATS['wheel'] = principled('ael_wheel', '#4A4C4F', metallic=0.9, roughness=0.35)
    MATS['seat_blue'] = principled('ael_seat_blue', '#2D4FA3', roughness=0.85)
    MATS['seat_white'] = principled('ael_seat_white', '#E4E6E8', roughness=0.75)
    MATS['carpet'] = principled('ael_carpet', '#22479E', roughness=0.95)
    MATS['ceiling'] = principled('ael_ceiling', '#EEF0F2', roughness=0.5)
    MATS['light'] = principled('ael_ceiling_light', '#FFF5E6', roughness=0.5, emission=3.0)
    MATS['rack'] = principled('ael_luggage_rack', '#B7C4CC', metallic=0.5, roughness=0.3)
    MATS['glass'] = glass_material()
    MATS['catcher'] = principled('shadow_catcher', '#FFFFFF', roughness=1.0, ior_level=0.0)
    MATS['ballast'] = principled('track_ballast', '#7A746C', roughness=0.95)
    MATS['sleeper'] = principled('track_sleeper', '#8D8A84', roughness=0.9)
    MATS['rail'] = principled('track_rail', '#5E5F61', metallic=0.8, roughness=0.35)
    for key, mat in MATS.items():
        if key in ('glass', 'catcher', 'light', 'lamp', 'red', 'mask', 'amber'):
            continue
        enrich(mat, bevel=0.0 if key in ('ballast', 'sleeper', 'carpet') else 0.025,
               mottle=0.05 if key in ('ac', 'roof') else 0.0)

# ---------------------------------------------------------------- mesh helpers

COLL = {}


def collections():
    sc = bpy.context.scene
    for key in ('lines', 'nolines'):
        c = bpy.data.collections.new(f'ael_{key}')
        sc.collection.children.link(c)
        COLL[key] = c


def mesh_object(name, bm, mats, parent, smooth_angle=None, lines=True):
    me = bpy.data.meshes.new(name)
    if smooth_angle is not None:
        for f in bm.faces:
            f.smooth = True
        for e in bm.edges:
            if not e.is_manifold or e.calc_face_angle(math.pi) > smooth_angle:
                e.smooth = False
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(MATS[m])
    ob = bpy.data.objects.new(name, me)
    COLL['lines' if lines else 'nolines'].objects.link(ob)
    ob.parent = parent
    return ob


def rounded_rect(x0, x1, z0, z1, r, n=4):
    pts = []
    for cx, cz, a0 in ((x1 - r, z1 - r, 0), (x0 + r, z1 - r, 90), (x0 + r, z0 + r, 180), (x1 - r, z0 + r, 270)):
        for i in range(n + 1):
            a = math.radians(a0 + 90 * i / n)
            pts.append((cx + r * math.cos(a), cz + r * math.sin(a)))
    return pts


class Parts:
    """Many small pieces gathered into one mesh, one material slot each."""

    def __init__(self, name, parent, lines=True, smooth=math.radians(40)):
        self.name, self.parent, self.lines, self.smooth = name, parent, lines, smooth
        self.bm = bmesh.new()
        self.mats = []

    def _slot(self, mat):
        if mat not in self.mats:
            self.mats.append(mat)
        return self.mats.index(mat)

    def _faces(self, verts):
        faces = set()
        for v in verts:
            faces.update(v.link_faces)
        return faces

    def box(self, centre, size, mat, bevel=0.0, rot=None):
        res = bmesh.ops.create_cube(self.bm, size=1.0)
        verts = res['verts']
        bmesh.ops.scale(self.bm, vec=Vector(size), verts=verts)
        if bevel > 0:
            edges = list({e for v in verts for e in v.link_edges})
            out = bmesh.ops.bevel(self.bm, geom=edges, offset=bevel, segments=2, affect='EDGES')
            verts = list({v for f in out['faces'] for v in f.verts} | set(v for v in verts if v.is_valid))
            verts = [v for v in verts if v.is_valid]
        if rot is not None:
            bmesh.ops.transform(self.bm, matrix=rot.to_4x4(), verts=verts)
        bmesh.ops.translate(self.bm, vec=Vector(centre), verts=verts)
        idx = self._slot(mat)
        for f in self._faces(verts):
            f.material_index = idx

    def cyl(self, centre, radius, depth, mat, axis='Z', segments=16, radius2=None):
        res = bmesh.ops.create_cone(self.bm, cap_ends=True, cap_tris=False, segments=segments,
                                    radius1=radius, radius2=radius if radius2 is None else radius2, depth=depth)
        verts = res['verts']
        if axis == 'Y':
            bmesh.ops.rotate(self.bm, verts=verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(90), 3, 'X'))
            # round again once the car is scaled up by CROSS_SCALE (wheels, hinges)
            bmesh.ops.scale(self.bm, vec=(CROSS_SCALE, 1, 1), verts=verts)
        elif axis == 'X':
            bmesh.ops.rotate(self.bm, verts=verts, cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(90), 3, 'Y'))
        bmesh.ops.translate(self.bm, vec=Vector(centre), verts=verts)
        idx = self._slot(mat)
        for f in self._faces(verts):
            f.material_index = idx

    def rod(self, a, b, thick, mat, round_=False):
        a, b = Vector(a), Vector(b)
        d = b - a
        if round_:
            res = bmesh.ops.create_cone(self.bm, cap_ends=True, cap_tris=False, segments=8,
                                        radius1=thick / 2, radius2=thick / 2, depth=d.length)
            verts = res['verts']
            rot = d.normalized().to_track_quat('Z', 'Y').to_matrix().to_4x4()
            bmesh.ops.transform(self.bm, matrix=rot, verts=verts)
            bmesh.ops.translate(self.bm, vec=(a + b) / 2, verts=verts)
            idx = self._slot(mat)
            for f in self._faces(verts):
                f.material_index = idx
        else:
            rot = d.normalized().to_track_quat('X', 'Z').to_matrix()
            self.box((a + b) / 2, (d.length, thick, thick), mat, rot=rot)

    def side_panel(self, pts, y, mat):
        """Flat polygon in the plane y (points in x, z)."""
        vs = [self.bm.verts.new((x, y, z)) for x, z in pts]
        # a loop counter-clockwise in (x, z) faces -y: reverse it on the +y side
        f = self.bm.faces.new(list(reversed(vs)) if y > 0 else vs)
        f.material_index = self._slot(mat)

    def side_ring(self, outer, inner, y, mat):
        """Flat ring between two loops with the same point count, plane y."""
        vo = [self.bm.verts.new((x, y, z)) for x, z in outer]
        vi = [self.bm.verts.new((x, y, z)) for x, z in inner]
        idx = self._slot(mat)
        n = len(outer)
        for i in range(n):
            j = (i + 1) % n
            quad = (vo[i], vo[j], vi[j], vi[i])
            f = self.bm.faces.new(tuple(reversed(quad)) if y > 0 else quad)
            f.material_index = idx

    def finish(self):
        if not self.bm.verts:
            self.bm.free()
            return None
        return mesh_object(self.name, self.bm, self.mats, self.parent, smooth_angle=self.smooth, lines=self.lines)

# ---------------------------------------------------------------- body section

SIDE_LEVELS = [BODY_Z + R_BOTTOM, LAMP_Z[0], LAMP_Z[1], LIGHTLINE_Z[0], STRIPE_Z[0], STRIPE_Z[1], BAND_Z[0],
               WINDOW_Z[0], 2.65, WINDOW_Z[1], BAND_Z[1], ROOF_Z - R_ROOF]
SIDE_F = [(z - SIDE_LEVELS[0]) / (SIDE_LEVELS[-1] - SIDE_LEVELS[0]) for z in SIDE_LEVELS]
ARC_N = 6
TOP_N = 8
BOT_N = 2


def ring(w, zb, zt, rb, rt):
    """Rounded-rectangle section in (y, z), counter-clockwise seen from +X.
    Always the same number of points, so sections can be lofted."""
    rb = min(rb, w * 0.5)
    rt = min(rt, w * 0.95, (zt - zb) * 0.45)
    z0, z1 = zb + rb, zt - rt
    pts = []
    for i in range(BOT_N):
        pts.append(((w - rb) * i / BOT_N, zb))
    for i in range(ARC_N):
        a = math.radians(-90 + 90 * i / ARC_N)
        pts.append((w - rb + rb * math.cos(a), z0 + rb * math.sin(a)))
    for f in SIDE_F[:-1]:
        pts.append((w, z0 + f * (z1 - z0)))
    for i in range(ARC_N):
        a = math.radians(90 * i / ARC_N)
        pts.append((w - rt + rt * math.cos(a), z1 + rt * math.sin(a)))
    for i in range(TOP_N):
        pts.append(((w - rt) - 2 * (w - rt) * i / TOP_N, zt))
    for i in range(ARC_N):
        a = math.radians(90 + 90 * i / ARC_N)
        pts.append((-(w - rt) + rt * math.cos(a), z1 + rt * math.sin(a)))
    for f in reversed(SIDE_F[1:]):
        pts.append((-w, z0 + f * (z1 - z0)))
    for i in range(ARC_N):
        a = math.radians(180 + 90 * i / ARC_N)
        pts.append((-(w - rb) + rb * math.cos(a), z0 + rb * math.sin(a)))
    for i in range(BOT_N):
        pts.append((-(w - rb) + (w - rb) * i / BOT_N, zb))
    return pts


def cab_params(along):
    """Section of the nose at this distance from the car centre, toward the cab."""
    d = max(0.0, HALF_LEN - along)
    return nose_half_width(d), nose_bottom(d), nose_top(d), R_BOTTOM, R_ROOF


def nose_point(d, y, proud=0.0):
    """Point on the windscreen (the top of the nose sections), toward the cab."""
    return Vector((HALF_LEN - d, y, nose_top(d) + proud))


def livery_material(nose_sign):
    """One material for the body shell, drawn from the object-space position and
    normal so every edge is a clean line whatever the mesh. Top down on the side:
    warm silver, a dark window band, a dark line, a teal stripe, a light line and
    the lower body (champagne on the cab cars, warm grey on the middle car). A cab
    car has a royal-blue nose with a black windscreen and a white-red-white lamp
    band, and white, gold and teal rays sweeping back from it; the middle car has
    teal and gold leaves low at both ends. Faces that look into the car (the inside
    of the wall) are the light interior grey."""
    mat = bpy.data.materials.new(f'ael_livery_{nose_sign}')
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    pos = nt.nodes.new('ShaderNodeSeparateXYZ')
    nrm = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['Object'], pos.inputs[0])
    nt.links.new(tc.outputs['Normal'], nrm.inputs[0])
    X, Y, Z = pos.outputs[0], pos.outputs[1], pos.outputs[2]
    NX, NY, NZ = nrm.outputs[0], nrm.outputs[1], nrm.outputs[2]

    def m(op, a, b=None, clamp=False):
        n = nt.nodes.new('ShaderNodeMath')
        n.operation = op
        n.use_clamp = clamp
        for i, v in enumerate((a, b)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                n.inputs[i].default_value = v
            else:
                nt.links.new(v, n.inputs[i])
        return n.outputs[0]

    def band(v, lo, hi):
        return m('MULTIPLY', m('GREATER_THAN', v, lo), m('LESS_THAN', v, hi))

    def both(a, b):
        return m('MULTIPLY', a, b)

    def rays(d, apex, table):
        """Masks per colour for rays fanning from apex (d, z) toward larger d."""
        dx = m('MAXIMUM', m('SUBTRACT', d, apex[0]), 0.001)
        r = m('DIVIDE', m('SUBTRACT', Z, apex[1]), dx)
        low = both(m('GREATER_THAN', d, apex[0] + 0.05), m('LESS_THAN', Z, STRIPE_Z[1]))
        masks = {}
        for lo, hi, colour, end in table:
            ray = both(both(low, band(r, math.tan(math.radians(lo)), math.tan(math.radians(hi)))),
                       m('LESS_THAN', d, end))
            masks[colour] = m('MAXIMUM', masks[colour], ray) if colour in masks else ray
        return masks

    zero = m('MULTIPLY', X, 0.0)
    roof = both(m('GREATER_THAN', Z, 3.55), m('GREATER_THAN', NZ, 0.55))
    layers = [('roof', roof), ('band', band(Z, *BAND_Z)), ('darkline', band(Z, *DARKLINE_Z)),
              ('teal', band(Z, *STRIPE_Z)), ('lightline', band(Z, *LIGHTLINE_Z)),
              ('lower_cab' if nose_sign else 'lower_mid', m('LESS_THAN', Z, LIGHTLINE_Z[0]))]
    if nose_sign:
        along = m('MULTIPLY', X, float(nose_sign))
        d = m('SUBTRACT', HALF_LEN, along)
        n_along = m('MULTIPLY', NX, float(nose_sign))
        for colour, mask in rays(d, RAY_APEX, RAYS).items():
            layers.append((colour, mask))
        reach = m('MINIMUM', m('ADD', BLUE_D0, m('MULTIPLY', m('SUBTRACT', Z, BODY_Z), BLUE_SLOPE)), BLUE_MAX)
        layers.append(('blue', m('LESS_THAN', d, reach)))
        # windscreen: the forward-facing part of the nose, framed in blue at the roof and the corners
        windscreen = both(both(band(Z, 1.9, 3.28), m('GREATER_THAN', n_along, 0.45)),
                          both(m('LESS_THAN', d, 2.0), m('LESS_THAN', m('ABSOLUTE', NY), 0.45)))
        side_window = both(both(band(d, 1.5, 3.2), band(Z, WINDOW_Z[0], WINDOW_Z[1])),
                           m('GREATER_THAN', m('ABSOLUTE', NY), 0.6))
        layers.append(('mask', m('MAXIMUM', windscreen, side_window)))
        lamp = both(both(band(Z, *LAMP_Z), m('GREATER_THAN', n_along, 0.8)), m('LESS_THAN', d, 0.5))
        red = both(lamp, m('LESS_THAN', m('ABSOLUTE', Y), 0.34))
        layers.append(('lamp', lamp))
        layers.append(('red', red))
    else:
        ad = m('SUBTRACT', HALF_LEN, m('ABSOLUTE', X))
        for colour, mask in rays(ad, LEAF_APEX, LEAVES).items():
            layers.append((colour, mask))
    layers.append(('under', m('MAXIMUM', m('LESS_THAN', NZ, -0.6), m('LESS_THAN', Z, BODY_Z + 0.03))))
    # inside of the wall: the normal points back toward the axis of the car
    rz = m('SUBTRACT', Z, 2.4)
    inward = m('ADD', m('MULTIPLY', NY, Y), m('MULTIPLY', NZ, rz))
    radius = m('ADD', m('SQRT', m('ADD', m('MULTIPLY', Y, Y), m('MULTIPLY', rz, rz))), 0.001)
    # (side walls, roof and floor only: their normals have no X part, unlike the nose)
    layers.append(('inside', both(m('LESS_THAN', m('DIVIDE', inward, radius), -0.5),
                                  m('LESS_THAN', m('ABSOLUTE', NX), 0.25))))

    shade, normal = shade_nodes(nt, ao_dist=0.3, ao_mix=0.4, grime=0.10, bevel=0.03, mottle=0.045)

    def bsdf(key):
        src = MATS[key].node_tree.nodes['Principled BSDF']
        b = nt.nodes.new('ShaderNodeBsdfPrincipled')
        for name in ('Base Color', 'Metallic', 'Roughness', 'Specular IOR Level', 'Coat Weight',
                     'Coat Roughness', 'Emission Strength'):
            if name in src.inputs and name in b.inputs:
                b.inputs[name].default_value = src.inputs[name].default_value
        if 'Emission Color' in b.inputs:
            b.inputs['Emission Color'].default_value = MATS[key].diffuse_color
        # the source BSDF's colour may already be linked (enriched): read the plain colour
        b.inputs['Base Color'].default_value = MATS[key].diffuse_color
        shade_bsdf(nt, b, shade, normal if key not in ('mask', 'lamp', 'red') else None)
        return b.outputs[0]

    shader = bsdf('silver')
    for key, fac in layers:
        mix = nt.nodes.new('ShaderNodeMixShader')
        nt.links.new(fac, mix.inputs['Fac'])
        nt.links.new(shader, mix.inputs[1])
        nt.links.new(bsdf(key), mix.inputs[2])
        shader = mix.outputs[0]
    nt.links.new(shader, out.inputs['Surface'])
    MATS[f'livery_{nose_sign}'] = mat
    return f'livery_{nose_sign}'


def build_body(parent, nose_sign, cutter=None):
    """nose_sign +1: cab at +X (front car), -1: cab at -X (rear car), 0: middle car.
    With a cutter (window openings), the shell is given a wall thickness and the
    openings are cut through it."""
    flat = (HALF_W, BODY_Z, ROOF_Z, R_BOTTOM, R_ROOF)
    K = 28
    nose = [HALF_LEN - NOSE_LEN * (1 - k / K) ** 1.6 for k in range(K + 1)]   # denser toward the tip
    if nose_sign == 0:
        stations = [(-HALF_LEN, flat), (HALF_LEN, flat)]
    elif nose_sign > 0:
        stations = [(-HALF_LEN, flat)] + [(x, cab_params(x)) for x in nose]
    else:
        stations = [(-x, cab_params(x)) for x in reversed(nose)] + [(HALF_LEN, flat)]
    # extra stations along the flat body so the cut window edges stay tidy
    if cutter is not None:
        lo, hi = -HALF_LEN, HALF_LEN
        if nose_sign > 0:
            hi = CAB_START
        elif nose_sign < 0:
            lo = -CAB_START
        extra = [lo + (hi - lo) * i / 24 for i in range(1, 24)]
        stations = sorted(stations + [(x, flat) for x in extra], key=lambda s: s[0])

    bm = bmesh.new()
    rings = []
    for x, p in stations:
        rings.append([bm.verts.new((x, y, z)) for y, z in ring(*p)])
    n = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], b[i], b[j], a[j]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    key = f'livery_{nose_sign}' if f'livery_{nose_sign}' in MATS else livery_material(nose_sign)
    ob = mesh_object('ael_body', bm, [key], parent, smooth_angle=math.radians(32))
    if cutter is not None:
        sol = ob.modifiers.new('wall', 'SOLIDIFY')
        sol.thickness = SHELL
        sol.offset = -1.0
        sol.use_even_offset = True
        boo = ob.modifiers.new('openings', 'BOOLEAN')
        boo.operation = 'DIFFERENCE'
        boo.solver = 'EXACT'
        boo.object = cutter
    return ob

# ---------------------------------------------------------------- windows & doors


def make_cutter(parent, openings):
    """One hidden object holding a prism through both side walls per opening."""
    bm = bmesh.new()
    for x0, x1, z0, z1, r in openings:
        pts = rounded_rect(x0, x1, z0, z1, r)
        a = [bm.verts.new((x, -HALF_W - 0.4, z)) for x, z in pts]
        b = [bm.verts.new((x, HALF_W + 0.4, z)) for x, z in pts]
        bm.faces.new(a)
        bm.faces.new(list(reversed(b)))
        for i in range(len(pts)):
            j = (i + 1) % len(pts)
            bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('ael_cutter')
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new('ael_cutter', me)
    COLL['nolines'].objects.link(ob)
    ob.parent = parent
    ob.hide_render = True
    ob.display_type = 'WIRE'
    return ob


def glazing(parts, openings):
    """Glass set into each opening, with a black rubber gasket round it."""
    for x0, x1, z0, z1, r in openings:
        hole = rounded_rect(x0, x1, z0, z1, r)
        outer = rounded_rect(x0 - GASKET, x1 + GASKET, z0 - GASKET, z1 + GASKET, r + GASKET)
        for side in (-1, 1):
            parts.side_ring(outer, hole, side * (HALF_W + 0.006), 'rubber')
            parts.side_panel(hole, side * (HALF_W - 0.02), 'glass')


def window_openings(centres, sign=1, width=WIN_W):
    z0, z1 = WINDOW_Z
    return [(sign * c - width / 2, sign * c + width / 2, z0, z1, WIN_R) for c in centres]


def door_window_openings(centres, sign=1):
    out = []
    z0, z1 = WINDOW_Z
    for c in centres:
        for dx in (-DOOR_W / 4, DOOR_W / 4):
            cx = sign * c + dx
            out.append((cx - 0.24, cx + 0.24, z0, z1, 0.08))
    return out


def door_seals(parts, cx, width, z0, z1, seam=True):
    t = 0.045
    for side in (-1, 1):
        y = side * (HALF_W + 0.008)
        outer = rounded_rect(cx - width / 2 - t, cx + width / 2 + t, z0 - t, z1 + t, 0.1 + t)
        inner = rounded_rect(cx - width / 2, cx + width / 2, z0, z1, 0.1)
        parts.side_ring(outer, inner, y, 'rubber')
        if seam:
            parts.box((cx, y, (z0 + z1) / 2), (0.03, 0.012, z1 - z0), 'rubber')


ROOF_SEAMS = (-10.6, -8.9, -5.2, -3.5, -1.75, 1.75, 3.5, 5.2, 8.9, 10.6)


def body_trim(parts, decals, nose_sign, doors, ac_x, panto_x):
    """Rain gutter under the roof edge, end seams, door lamps and handles; faint roof
    seams go in decals (no outlines)."""
    lo, hi = -HALF_LEN + 0.1, HALF_LEN - 0.1
    if nose_sign > 0:
        hi = CAB_START
    elif nose_sign < 0:
        lo = -CAB_START
    for side in (-1, 1):
        parts.box(((lo + hi) / 2, side * (HALF_W + 0.012), 3.42), (hi - lo, 0.024, 0.035), 'steel')
        for x in (-HALF_LEN + 0.35, HALF_LEN - 0.35):
            if nose_sign and nose_sign * x > 0:
                continue
            parts.box((x, side * (HALF_W + 0.004), 2.24), (0.02, 0.01, 2.2), 'rubber')
        for d in doors:
            parts.box((d, side * (HALF_W + 0.02), 3.27), (0.16, 0.05, 0.05), 'amber', bevel=0.01)
            for dx in (-0.1, 0.1):          # door handles / emergency release plates
                parts.box((d + dx, side * (HALF_W + 0.012), 1.7), (0.05, 0.02, 0.14), 'steel')
    flat = HALF_W - R_ROOF - 0.05
    for x in ROOF_SEAMS:
        if lo < x < hi and all(abs(x - a) > 1.5 for a in ac_x) and abs(x - panto_x) > 1.1:
            decals.box((x, 0, ROOF_Z + 0.002), (0.018, 2 * flat, 0.004), 'ac_dark')

# ---------------------------------------------------------------- roof


def build_roof(parts, nose_sign, ac_x, panto_x):
    for x in ac_x:
        parts.box((x, 0, ROOF_Z + 0.08), (2.7, 2.05, 0.16), 'ac', bevel=0.04)
        parts.box((x, 0, ROOF_Z + 0.19), (2.5, 1.85, 0.06), 'ac', bevel=0.02)
        # condenser fans on one half, a finned grille on the other
        for dy in (-0.45, 0.45):
            c = (x - 0.62, dy, ROOF_Z + 0.225)
            parts.cyl(c, 0.30, 0.012, 'ac_dark', segments=20)
            parts.cyl((c[0], c[1], c[2] + 0.004), 0.33, 0.006, 'ac', segments=20, radius2=0.31)
            parts.cyl((c[0], c[1], c[2] + 0.012), 0.08, 0.02, 'steel', segments=10)
            parts.box((c[0], c[1], c[2] + 0.012), (0.62, 0.025, 0.012), 'steel')
            parts.box((c[0], c[1], c[2] + 0.012), (0.025, 0.62, 0.012), 'steel')
        parts.box((x + 0.62, 0, ROOF_Z + 0.222), (0.95, 1.35, 0.008), 'ac_dark')
        for i in range(12):
            fx = x + 0.62 - 0.44 + i * 0.08
            parts.box((fx, 0, ROOF_Z + 0.232), (0.03, 1.3, 0.024), 'ac')
    if nose_sign:
        tip = nose_sign * (CAB_START - 1.6)
        parts.box((tip, 0, ROOF_Z + 0.07), (0.32, 0.05, 0.14), 'housing', bevel=0.01)   # radio aerial
    x, z = panto_x, ROOF_Z
    for dx in (-0.55, 0.55):
        for dy in (-0.45, 0.45):
            for k in range(4):
                parts.cyl((x + dx, dy, z + 0.02 + k * 0.04), 0.075 if k % 2 == 0 else 0.055, 0.04, 'ceramic', segments=10)
    for a, b in (((x - 0.6, -0.45), (x + 0.6, -0.45)), ((x - 0.6, 0.45), (x + 0.6, 0.45)),
                 ((x - 0.55, -0.5), (x - 0.55, 0.5)), ((x + 0.55, -0.5), (x + 0.55, 0.5))):
        parts.rod((a[0], a[1], z + 0.19), (b[0], b[1], z + 0.19), 0.06, 'housing')
    # raised: the head sits about 1.2 m above the roof; red arms, dark head
    hinge = Vector((x - 0.5, 0, z + 0.26))
    knee = Vector((x + 0.8, 0, z + 0.75))
    head = Vector((x - 0.2, 0, z + 1.2))
    parts.cyl(hinge, 0.07, 0.5, 'housing', axis='Y', segments=10)
    for dy in (-0.07, 0.07):
        parts.rod(hinge + Vector((0, dy, 0)), knee + Vector((0, dy, 0)), 0.075, 'panto_red', round_=True)
    parts.rod(hinge + Vector((0.25, 0.12, -0.04)), knee + Vector((-0.15, 0.05, -0.1)), 0.025, 'steel', round_=True)
    parts.cyl(knee, 0.05, 0.2, 'housing', axis='Y', segments=10)
    parts.rod(Vector((x + 0.45, -0.2, z + 0.21)), hinge + Vector((0.35, -0.08, 0.2)), 0.05, 'equip', round_=True)   # lifting cylinder
    for dy in (-0.28, 0.28):
        parts.rod(knee, head + Vector((0, dy, 0)), 0.06, 'panto_red', round_=True)
    parts.box((head.x, 0, head.z), (0.42, 1.2, 0.05), 'housing', bevel=0.01)
    for dx in (-0.16, 0.16):
        parts.box((head.x + dx, 0, head.z + 0.035), (0.1, 1.5, 0.04), 'carbon', bevel=0.01)
        for side in (-1, 1):
            parts.rod((head.x + dx, side * 0.68, head.z + 0.02), (head.x + dx, side * 0.9, head.z - 0.08), 0.03, 'steel', round_=True)
    # short lead from the pantograph to a roof insulator
    parts.rod((x + 0.6, 0.3, z + 0.2), (x + 1.25, 0.3, z + 0.08), 0.035, 'rubber', round_=True)
    parts.cyl((x + 1.3, 0.3, z + 0.04), 0.035, 0.08, 'ceramic', segments=8)

# ---------------------------------------------------------------- underframe


EQUIPMENT = ((-5.6, 1.8, -1, 1.0, 0.50), (-3.4, 2.2, 1, 1.1, 0.55), (-1.0, 1.6, -1, 0.9, 0.45),
             (1.2, 2.4, 1, 1.0, 0.50), (3.6, 1.4, -1, 0.9, 0.42), (5.4, 1.8, 1, 1.0, 0.50),
             (-4.0, 1.2, -1, 0.7, 0.35), (2.9, 1.0, -1, 0.7, 0.32))


def build_underframe(parts, nose_sign):
    parts.box((0, 0, 0.88), (14.0, 0.9, 0.24), 'under')
    for x, length, side, depth, height in EQUIPMENT:
        parts.box((x, side * (1.27 - depth / 2), BODY_Z + 0.02 - height / 2), (length, depth, height), 'equip', bevel=0.02)
        parts.box((x, side * 1.275, BODY_Z + 0.02 - height + 0.06), (length - 0.1, 0.01, 0.025), 'steel')   # box seam
    for bx in (-BOGIE_X, BOGIE_X):
        for side in (-1, 1):
            parts.box((bx, side * 1.02, 0.63), (2.9, 0.16, 0.2), 'bogie', bevel=0.03)
            parts.box((bx, side * 1.02, 0.55), (1.1, 0.18, 0.28), 'bogie', bevel=0.03)
            parts.cyl((bx, side * 0.95, 0.86), 0.22, 0.16, 'rubber', segments=16)        # air spring
            for wx in (-1.25, 1.25):
                parts.box((bx + wx, side * 1.03, 0.43), (0.3, 0.22, 0.26), 'bogie', bevel=0.02)   # axle box
                parts.cyl((bx + wx * 0.72, side * 1.03, 0.62), 0.085, 0.18, 'spring', segments=10)
                parts.cyl((bx + wx, side * 0.72, 0.43), 0.43, 0.12, 'wheel', axis='Y', segments=24)
                parts.cyl((bx + wx, side * 0.64, 0.43), 0.455, 0.03, 'wheel', axis='Y', segments=24)   # flange
                parts.cyl((bx + wx, side * 0.80, 0.43), 0.13, 0.05, 'bogie', axis='Y', segments=12)    # hub
                parts.box((bx + wx * 0.7, side * 0.86, 0.47), (0.24, 0.2, 0.22), 'equip', bevel=0.02)  # brake unit
        parts.box((bx, 0, 0.6), (0.45, 2.0, 0.2), 'bogie', bevel=0.02)
        for wx in (-1.25, 1.25):
            parts.cyl((bx + wx, 0, 0.43), 0.07, 1.4, 'bogie', axis='Y', segments=10)
        parts.box((bx - 0.62, 0.15, 0.5), (0.7, 0.75, 0.3), 'equip', bevel=0.03)    # traction motor
        parts.box((bx + 0.62, -0.15, 0.5), (0.7, 0.75, 0.3), 'equip', bevel=0.03)


def build_flat_end(parts, sign):
    x = sign * HALF_LEN
    parts.box((x + sign * 0.02, 0, 2.25), (0.04, 2.1, 2.5), 'gangway')
    for k in range(8):
        big = k % 2 == 0
        parts.box((x + sign * (0.05 + k * 0.035), 0, 2.25), (0.035, 1.85 if big else 1.75, 2.42 if big else 2.32),
                  'gangway', bevel=0.012)
    parts.box((x + sign * 0.16, 0, 0.88), (0.32, 0.22, 0.14), 'under')
    parts.box((x + sign * 0.28, 0, 0.88), (0.08, 0.44, 0.3), 'bogie', bevel=0.02)
    for dy in (-0.32, 0.32):
        parts.rod((x, dy, 0.78), (x + sign * 0.25, dy, 0.7), 0.05, 'rubber', round_=True)   # brake hoses

# ---------------------------------------------------------------- cab


def build_cab(parts, sign):
    """Lamp lenses on the tip panel, wipers on the windscreen, skirt under the nose."""
    def at(p):
        return Vector((sign * p.x, p.y, p.z))
    tip = HALF_LEN + 0.012
    zc = sum(LAMP_Z) / 2
    for side in (-1, 1):
        parts.box(at(Vector((tip, side * 0.56, zc))), (0.03, 0.3, 0.16), 'lamp', bevel=0.02)
        parts.box(at(Vector((tip - 0.004, side * 0.56, zc))), (0.03, 0.36, 0.21), 'housing', bevel=0.02)
    parts.box(at(Vector((tip, 0, zc))), (0.03, 0.56, 0.13), 'red', bevel=0.02)
    for y in (-0.38, 0.38):                     # wipers, parked low on the screen
        a, b = nose_point(0.3, y - 0.1, 0.02), nose_point(0.95, y + 0.18, 0.02)
        parts.rod(at(a), at(b), 0.03, 'housing')
        parts.cyl(at(a), 0.035, 0.04, 'housing', axis='Z', segments=8)
    parts.box((sign * (HALF_LEN - 0.75), 0, 0.8), (1.3, 2.3, 0.44), 'under', bevel=0.04)
    parts.box((sign * (HALF_LEN - 0.12), 0, 0.92), (0.14, 0.9, 0.22), 'housing', bevel=0.03)   # coupler cover


# ---------------------------------------------------------------- interior


def build_interior(parts, lo, hi, doors):
    """Seats, carpet, ceiling with light strips and luggage racks, seen through
    the windows (white seat backs over blue, as in the Airport Express)."""
    parts.box(((lo + hi) / 2, 0, FLOOR_Z - 0.02), (hi - lo, 2 * (HALF_W - SHELL) - 0.02, 0.04), 'carpet')
    parts.box(((lo + hi) / 2, 0, 3.49), (hi - lo, 2.7, 0.04), 'ceiling')
    for y in (-0.9, 0.9):
        parts.box(((lo + hi) / 2, y, 3.46), (hi - lo - 0.4, 0.14, 0.02), 'light')
    for side in (-1, 1):
        parts.box(((lo + hi) / 2, side * 1.33, 3.27), (hi - lo, 0.3, 0.03), 'rack')
        parts.box(((lo + hi) / 2, side * 1.19, 3.24), (hi - lo, 0.02, 0.07), 'steel')
    x = lo + 0.55
    while x < hi - 0.5:
        if all(abs(x - d) > 1.35 for d in doors):
            facing = 1 if x > 0 else -1
            for y in (-1.2, -0.72, 0.72, 1.2):
                parts.box((x, y, 1.6), (0.48, 0.44, 0.14), 'seat_blue', bevel=0.03)
                parts.box((x - facing * 0.22, y, 1.9), (0.1, 0.44, 0.46), 'seat_blue', bevel=0.02)
                parts.box((x - facing * 0.22, y, 2.33), (0.13, 0.44, 0.42), 'seat_white', bevel=0.04)
            x += 0.95
        else:
            x += 0.25
    for d in doors:
        for dx in (-0.95, 0.95):
            for y in (-0.95, 0.95):
                parts.cyl((d + dx, y, (FLOOR_Z + 3.47) / 2), 0.02, 3.47 - FLOOR_Z, 'steel', segments=8)
        for dx in (-1.15, 1.15):      # glass screens beside the doorway
            for side in (-1, 1):
                parts.box((d + dx, side * 1.2, 2.0), (0.03, 0.55, 1.5), 'rack')

# ---------------------------------------------------------------- car


def build_car(car_type, name='car'):
    root = bpy.data.objects.new(f'{name}_{car_type}', None)
    COLL['lines'].objects.link(root)
    root.scale = (1.0, CROSS_SCALE, CROSS_SCALE)
    nose_sign = {'front': 1, 'rear': -1, 'middle': 0}[car_type]
    outside = Parts('ael_details', root)
    inside = Parts('ael_interior', root, lines=False)
    decals = Parts('ael_decals', root, lines=False)
    if nose_sign == 0:
        doors = list(MIDDLE_DOORS)
        openings = window_openings(MIDDLE_WINDOWS) + door_window_openings(MIDDLE_DOORS)
        ac_x, panto_x = MIDDLE_AC, MIDDLE_PANTO
        build_interior(inside, -HALF_LEN + SHELL + 0.05, HALF_LEN - SHELL - 0.05, doors)
    else:
        doors = [nose_sign * c for c in CAB_DOORS]
        openings = window_openings(CAB_WINDOWS, nose_sign, CAB_WIN_W) + door_window_openings(CAB_DOORS, nose_sign)
        ac_x, panto_x = [nose_sign * a for a in CAB_AC], nose_sign * CAB_PANTO
        lo, hi = sorted((nose_sign * CAB_BULKHEAD, -nose_sign * (HALF_LEN - SHELL - 0.05)))
        build_interior(inside, lo, hi, doors)
        inside.box((nose_sign * (CAB_BULKHEAD + 0.03), 0, 2.3), (0.05, 3.0, 2.4), 'inside')
    cutter = make_cutter(root, openings)
    build_body(root, nose_sign, cutter)
    glazing(outside, openings)
    for c in doors:
        door_seals(outside, c, DOOR_W, *DOOR_Z)
    body_trim(outside, decals, nose_sign, doors, ac_x, panto_x)
    build_roof(outside, nose_sign, ac_x, panto_x)
    build_underframe(outside, nose_sign)
    if nose_sign:
        build_cab(outside, nose_sign)
        build_flat_end(outside, -nose_sign)
    else:
        build_flat_end(outside, 1)
        build_flat_end(outside, -1)
    outside.finish()
    inside.finish()
    decals.finish()
    return root


def build_track(parent, half_length):
    parts = Parts('track', parent, smooth=None)
    parts.box((0, 0, -0.32), (half_length * 2, 3.4, 0.24), 'ballast', bevel=0.08)
    n = int(half_length * 2 / 0.65)
    for i in range(n):
        x = -half_length + 0.325 + i * 0.65
        parts.box((x, 0, -0.18), (0.26, 2.5, 0.08), 'sleeper')
    for side in (-1, 1):
        parts.box((0, side * 0.7175, -0.08), (half_length * 2, 0.08, 0.15), 'rail')
    parts.finish()

# ---------------------------------------------------------------- scene


def clear_scene():
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.cameras, bpy.data.lights):
        for item in list(block):
            block.remove(item)
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)


def setup_render(res_x, res_y, samples):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    cy = sc.cycles
    cy.device = 'CPU'
    cy.samples = samples
    cy.use_adaptive_sampling = True
    cy.adaptive_threshold = 0.02
    cy.use_denoising = True
    for attr, value in (('denoiser', 'OPENIMAGEDENOISE'), ('max_bounces', 6), ('diffuse_bounces', 3),
                        ('glossy_bounces', 3), ('transmission_bounces', 4), ('transparent_max_bounces', 16),
                        ('caustics_reflective', False), ('caustics_refractive', False), ('blur_glossy', 1.0),
                        ('pixel_filter_type', 'BLACKMAN_HARRIS'), ('filter_width', 1.2)):
        if hasattr(cy, attr):
            setattr(cy, attr, value)
    sc.render.resolution_x, sc.render.resolution_y = res_x, res_y
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = True
    sc.render.use_motion_blur = False
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.render.image_settings.color_depth = '8'
    sc.render.image_settings.compression = 90
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = args.look
    sc.view_settings.exposure = 0.0
    sc.view_settings.gamma = 1.0
    sc.display_settings.display_device = 'sRGB'


def setup_compositor():
    """The car blocks part of the sky over a wide area, which leaves a very
    faint shade far out on the shadow catcher. Fade alpha under ~10 % out so the
    sprite ends cleanly (shadows and edges above that are kept as rendered)."""
    sc = bpy.context.scene
    sc.use_nodes = True
    sc.render.use_compositing = True
    nt = sc.node_tree
    nt.nodes.clear()
    rl = nt.nodes.new('CompositorNodeRLayers')
    comp = nt.nodes.new('CompositorNodeComposite')
    comp.use_alpha = True
    sub = nt.nodes.new('CompositorNodeMath')
    sub.operation = 'SUBTRACT'
    sub.inputs[1].default_value = 0.035
    div = nt.nodes.new('CompositorNodeMath')
    div.operation = 'DIVIDE'
    div.use_clamp = True
    div.inputs[1].default_value = 0.06
    mask = nt.nodes.new('CompositorNodeSetAlpha')
    mask.mode = 'APPLY'
    nt.links.new(rl.outputs['Alpha'], sub.inputs[0])
    nt.links.new(sub.outputs[0], div.inputs[0])
    nt.links.new(rl.outputs['Image'], mask.inputs['Image'])
    nt.links.new(div.outputs[0], mask.inputs['Alpha'])
    nt.links.new(mask.outputs[0], comp.inputs['Image'])


def setup_lines():
    sc = bpy.context.scene
    sc.render.use_freestyle = not args.no_lines
    if args.no_lines:
        return
    sc.render.line_thickness_mode = 'ABSOLUTE'
    sc.render.line_thickness = LINE_PX
    vl = sc.view_layers[0]
    vl.use_freestyle = True
    fs = vl.freestyle_settings
    fs.crease_angle = math.radians(140)
    ls = fs.linesets[0] if fs.linesets else fs.linesets.new('outline')
    ls.select_by_visibility = True
    ls.visibility = 'VISIBLE'
    ls.select_by_edge_types = True
    ls.select_silhouette = True
    ls.select_border = True
    ls.select_crease = True
    ls.select_by_collection = True
    ls.collection = COLL['nolines']
    ls.collection_negation = 'EXCLUSIVE'
    ls.linestyle.color = LINE_COLOUR
    ls.linestyle.thickness = 1.0
    ls.linestyle.alpha = 1.0


def setup_camera(res_x):
    cam_data = bpy.data.cameras.new('ortho')
    cam_data.type = 'ORTHO'
    cam_data.sensor_fit = 'HORIZONTAL'
    cam_data.ortho_scale = res_x / PX_PER_M
    cam_data.clip_start = 0.1
    cam_data.clip_end = 400
    cam_data.dof.use_dof = False
    cam = bpy.data.objects.new('camera', cam_data)
    bpy.context.scene.collection.objects.link(cam)
    d = 120.0
    cam.location = (d * math.cos(ELEVATION) * math.cos(AZIMUTH), d * math.cos(ELEVATION) * math.sin(AZIMUTH), d * math.sin(ELEVATION))
    cam.rotation_euler = (math.pi / 2 - ELEVATION, 0, AZIMUTH + math.pi / 2)
    bpy.context.scene.camera = cam
    return cam


def setup_sun():
    theta = SUN_PHI + AZIMUTH      # horizontal direction of the light, in world terms
    data = bpy.data.lights.new('sun', 'SUN')
    data.energy = SUN_STRENGTH
    data.angle = SUN_ANGLE
    sun = bpy.data.objects.new('sun', data)
    bpy.context.scene.collection.objects.link(sun)
    sun.rotation_euler = (math.pi / 2 - SUN_ELEVATION, 0, theta + math.pi / 2)
    return sun


def setup_world():
    """Pale sky above, darker ground below: something for the paint to reflect."""
    world = bpy.data.worlds.get('World') or bpy.data.worlds.new('World')
    bpy.context.scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputWorld')
    bg = nt.nodes.new('ShaderNodeBackground')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    rng = nt.nodes.new('ShaderNodeMapRange')
    rng.inputs['From Min'].default_value = -1.0
    rng.inputs['From Max'].default_value = 1.0
    nt.links.new(tc.outputs['Generated'], sep.inputs[0])
    nt.links.new(sep.outputs[2], rng.inputs['Value'])
    nt.links.new(rng.outputs['Result'], ramp.inputs['Fac'])
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0.35, srgb('#7E8184')
    els[1].position, els[1].color = 1.0, srgb('#A9BCD2')
    mid = els.new(0.52)
    mid.color = srgb('#C9CED3')
    nt.links.new(ramp.outputs['Color'], bg.inputs['Color'])
    bg.inputs['Strength'].default_value = WORLD_STRENGTH
    nt.links.new(bg.outputs[0], out.inputs['Surface'])


def shadow_catcher(parent, half_x=45.0, half_y=45.0):
    bm = bmesh.new()
    corners = [bm.verts.new((sx * half_x, sy * half_y, 0.0)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    bm.faces.new(corners)
    me = bpy.data.meshes.new('shadow_catcher')
    bm.to_mesh(me)
    bm.free()
    me.materials.append(MATS['catcher'])
    ob = bpy.data.objects.new('shadow_catcher', me)
    COLL['nolines'].objects.link(ob)
    ob.parent = parent
    ob.is_shadow_catcher = True
    return ob

# ---------------------------------------------------------------- checks


def project(cam, point, res_x, res_y):
    """World point -> pixel (x right, y down) for the ortho camera."""
    m = cam.matrix_world.inverted()
    p = m @ Vector(point)
    px_per_m = res_x / cam.data.ortho_scale
    return (res_x / 2 + p.x * px_per_m, res_y / 2 - p.y * px_per_m)


def alpha_bbox(path):
    img = bpy.data.images.load(path)
    w, h = img.size
    px = img.pixels[:]
    bpy.data.images.remove(img)
    xs, ys = [], []
    for y in range(h):
        base = (h - 1 - y) * w * 4      # Blender pixels start at the bottom row
        for x in range(w):
            if px[base + x * 4 + 3] > 0.02:
                xs.append(x)
                ys.append(y)
    if not xs:
        return None
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    return {'x0': x0, 'y0': y0, 'x1': x1, 'y1': y1, 'touches_edge': x0 == 0 or y0 == 0 or x1 == w - 1 or y1 == h - 1}

# ---------------------------------------------------------------- main


def render(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


MASK_COLOURS = {'glass': (1, 0, 0), 'lamp': (0, 1, 0), 'red': (0, 0, 1)}


def mask_mode(root):
    """Every material on the car flat black emission, but the window glass red and the lamps' lenses
    green (white) and blue (red): what the game lights at night, seen as the art sees it."""
    flats = {}

    def flat(rgb):
        if rgb not in flats:
            mat = bpy.data.materials.new(f'mask_{rgb}')
            mat.use_nodes = True
            nt = mat.node_tree
            nt.nodes.clear()
            out = nt.nodes.new('ShaderNodeOutputMaterial')
            em = nt.nodes.new('ShaderNodeEmission')
            em.inputs['Color'].default_value = (*rgb, 1)
            em.inputs['Strength'].default_value = 1.0
            nt.links.new(em.outputs[0], out.inputs['Surface'])
            flats[rgb] = mat
        return flats[rgb]

    by_name = {MATS[k].name: rgb for k, rgb in MASK_COLOURS.items()}
    for ob in [root] + list(root.children_recursive):
        if ob.type != 'MESH':
            continue
        for slot in ob.material_slots:
            slot.material = flat(by_name.get(slot.material.name if slot.material else '', (0, 0, 0)))


def remove_tree(root):
    for ob in list(root.children_recursive) + [root]:
        data = ob.data
        bpy.data.objects.remove(ob, do_unlink=True)
        if isinstance(data, bpy.types.Mesh) and data.users == 0:
            bpy.data.meshes.remove(data)


def main():
    os.makedirs(OUT, exist_ok=True)
    clear_scene()
    collections()
    make_materials()
    res = args.res
    setup_render(res, res, args.samples)
    if args.mask:
        args.no_lines = True
        sc = bpy.context.scene
        sc.cycles.use_denoising = False
        sc.cycles.use_adaptive_sampling = False
        sc.view_settings.view_transform = 'Standard'
        sc.view_settings.look = 'None'
    setup_lines()
    setup_compositor()
    cam = setup_camera(res)
    setup_sun()
    setup_world()

    report = {'px_per_m_axis_across': PX_ACROSS_PER_M, 'px_per_m': PX_PER_M, 'res': res,
              'engine': 'cycles', 'samples': args.samples, 'shadow': args.shadow, 'cars': {}}
    dirs = [d.strip().upper() for d in args.dirs.split(',') if d.strip()]
    cars = [] if args.only_coupled else [c.strip() for c in args.cars.split(',') if c.strip()]

    for car_type in cars:
        root = build_car(car_type)
        if args.mask:
            mask_mode(root)
        if args.shadow and not args.mask:
            shadow_catcher(root)
        folder = os.path.join(OUT, car_type)
        os.makedirs(folder, exist_ok=True)
        report['cars'][car_type] = {}
        for d in dirs:
            root.rotation_euler = (0, 0, yaw_for(d))
            bpy.context.view_layer.update()
            path = os.path.join(folder, f'ael_{car_type}_{d.lower()}{"_mask" if args.mask else ""}.png')
            render(path)
            a = project(cam, root.matrix_world @ Vector((HALF_LEN, 0, 0)), res, res)
            b = project(cam, root.matrix_world @ Vector((-HALF_LEN, 0, 0)), res, res)
            c = project(cam, root.matrix_world @ Vector((0, 0, 0)), res, res)
            dx, dy = a[0] - b[0], a[1] - b[1]
            length = math.hypot(dx, dy)
            slope = abs(dy / dx) if abs(dx) > 1e-6 else float('inf')
            bbox = alpha_bbox(path)
            report['cars'][car_type][d] = {
                'end_to_end_px': round(length, 2), 'dx': round(dx, 2), 'dy': round(dy, 2),
                'slope': None if slope == float('inf') else round(slope, 4),
                'centre_px': [round(c[0], 2), round(c[1], 2)], 'alpha_bbox': bbox}
            note = f'slope {slope:.4f} (2:1 = 0.5)' if d in DIAGONALS else ''
            print(f'[ael] {car_type:6s} {d:2s}: +X end {a[0]:.1f},{a[1]:.1f}  -X end {b[0]:.1f},{b[1]:.1f}  '
                  f'length {length:.1f} px  {note}  bbox {bbox}', flush=True)
        remove_tree(root)

    if args.coupled or args.only_coupled:
        cw, ch = 1400, 900
        setup_render(cw, ch, args.samples)
        cam.data.ortho_scale = cw / PX_PER_M
        train = bpy.data.objects.new('train', None)
        COLL['lines'].objects.link(train)
        for car_type, x in (('front', PITCH), ('middle', 0.0), ('rear', -PITCH)):
            root = build_car(car_type, name=f'coupled_{car_type}')
            root.parent = train
            root.location.x = x
        catcher = shadow_catcher(train, half_x=PITCH + 45.0, half_y=45.0) if args.shadow else None
        train.rotation_euler = (0, 0, yaw_for('NE'))
        bpy.context.view_layer.update()
        render(os.path.join(OUT, 'ael_coupled_ne_cars.png'))
        if catcher is not None:
            catcher.hide_render = True    # the ballast takes the shadows itself (the catcher would hide the track)
        track = bpy.data.objects.new('track', None)
        COLL['lines'].objects.link(track)
        track.parent = train
        track.scale = (1.0, CROSS_SCALE, CROSS_SCALE)   # gauge to match the widened cars
        build_track(track, 48.0)
        bpy.context.view_layer.update()
        render(os.path.join(OUT, 'ael_coupled_ne_test.png'))
        step = project(cam, train.matrix_world @ Vector((PITCH, 0, 0)), cw, ch)
        origin = project(cam, train.matrix_world @ Vector((0, 0, 0)), cw, ch)
        report['coupled'] = {'size': [cw, ch], 'pitch_m': PITCH,
                             'pitch_px': [round(step[0] - origin[0], 3), round(step[1] - origin[1], 3)]}
        print(f'[ael] coupled NE: one car pitch ({PITCH} m) = {step[0]-origin[0]:.2f}, {step[1]-origin[1]:.2f} px', flush=True)

    tag = 'coupled' if args.only_coupled else '-'.join(cars) + ('-coupled' if args.coupled else '')
    if args.mask:
        tag += '-mask'
    with open(os.path.join(OUT, f'ael_render_report_{tag}.json'), 'w') as fh:
        json.dump(report, fh, indent=1)
    print('[ael] done ->', OUT, flush=True)


main()
