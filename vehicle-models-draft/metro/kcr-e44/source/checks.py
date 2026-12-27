"""Check dimensions, door axes and the eight game frames. Requires Python 3 plus ImageMagick."""
import json,struct,zlib,base64,subprocess,re
from pathlib import Path
p=Path('KCR144_Y01.glb').read_bytes()
magic,version,size,n,typ=struct.unpack('<4sIII4s',p[:20])
assert magic==b'glTF' and version==2 and size==len(p)
doc=json.loads(p[20:20+n])
nodes={a['name']:a for a in doc['nodes']}
door={k:v for k,v in nodes.items() if k.startswith('Door_')}
assert len(door)==12
assert len([k for k in nodes if k.startswith('Blind_')])==4
assert any(n.get('extras',{}).get('seats')==88 for n in nodes.values())
poses={}
for s in ['L','R']:
 for i,c in enumerate([4.48,12.08,19.68]):
  key=f'Door_{s}_{i+1}_'
  a,b=door[key+'F'],door[key+'B']
  x,y,z=a['translation']
  assert abs(x-11.885+c-.354)<1e-5 and ((z<0)==(s=='L'))
  def limits(o):
   acc=[doc['accessors'][m['attributes']['POSITION']] for m in doc['meshes'][o['mesh']]['primitives']]
   return (min(g['min'][0] for g in acc)+o['translation'][0],max(g['max'][0] for g in acc)+o['translation'][0])
  for leaf in [a,b]:
   lo,hi=limits(leaf)
   assert .69<hi-lo<.725
  gap=limits(a)[0]-limits(b)[1]
  openGap=gap+a['extras']['travel_m']-b['extras']['travel_m']
  assert abs(gap)<.006 and openGap>=1.39
  poses[key[:-1]]={'closed_gap_m':round(gap,5),'open_between_leaves_m':round(openGap,5)}
for j,x in enumerate([2.62,5.12,18.65,21.15]):
 X,Y,Z=nodes['31_Axle_'+str(j+1)]['translation']
 assert abs(11.885-X-x)<.00001 and abs(Y-.43)<.00001
html=Path('KCR144_Viewer.html').read_text()
encoded=''.join(re.findall('RAILDATA[.]push[(]"([a-zA-Z0-9+/=]+)"[)]',html))
assert zlib.decompress(base64.b64decode(encoded))==p
assert 'src="http' not in html
frames={}
for f in sorted(Path('sprites').glob('*.png')):
 bb=subprocess.check_output(['magick',str(f),'-alpha','extract','-threshold','5%','-format','%w %h %@','info:']).decode().strip()
 w,h,bbox=bb.split()
 assert int(w)==496 and int(h)==352
 W,H,X,Y=map(int,re.split('[x+]',bbox))
 assert 1<X and 1<Y and X+W<495 and Y+H<351
 frames[f.stem]=bbox
assert len(frames)==8
report={'game_frames_alpha_bounds_5pct':frames,'viewer_contains_identical_glb':True,'sliding_pairs':poses,'axles':4,'leaves':12,'seats':88,'blinds':4,'scene_nodes':len(nodes)}
print(json.dumps(report,indent=1))

