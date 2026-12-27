"""Blender 4.3 • render the high-resolution frames. Bash sprites.sh downsamples to 496 x 352."""
from pathlib import Path
import sys
sys.argv=['blender','--','992','5']
path=Path(__file__).resolve().parent
exec(compile((path/'studio.py').read_text(),str(path/'studio.py'),'exec'))
plane.hide_render=True
s.render.film_transparent=True
s.render.image_settings.color_mode='RGBA'
s.render.resolution_x=992;s.render.resolution_y=704
s.cycles.samples=5
s.cycles.max_bounces=1
s.view_settings.look='AgX - Very High Contrast'
s.view_settings.exposure=.17
cam.data.type='ORTHO'
cam.data.sensor_fit='HORIZONTAL'
ppu=128*4/(20*sqrt(2))
cam.data.ortho_scale=496/ppu;cam.data.shift_x=0;cam.data.shift_y=47/496
dest=base/'sprites';dest.mkdir(exist_ok=True)
meta={'car':'KCR 144 Y01','scale_m_per_tile':20,'tile_px':[128,64],'render_scale':4,'render_px_per_m':ppu,'camera_elevation_deg':30,'canvas_px':[496,352],'rail_contact_anchor_px':[248,223],'directions_deg':{}}
for k,label in enumerate(('N','NE','E','SE','S','SW','W','NW')):
 a=radians(k*45-90)
 cam.location=V((sin(a),-cos(a),1/sqrt(3)))*32
 aim(cam,(0,0,0))
 s.render.filepath=str(out/('iso-'+label+'.png'));bpy.ops.render.render(write_still=True)
 meta['directions_deg'][label]=k*45-90
(dest/'KCR144_manifest.json').write_text(json.dumps(meta,indent=2))

