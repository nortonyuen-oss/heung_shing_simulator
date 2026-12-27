"""Run with Blender 4.3, after profiles.py. All measurements in metres."""
import bpy, math, sys, json, os
from pathlib import Path
from math import *
from mathutils import Vector, Matrix
from collections import defaultdict
base=Path(__file__).resolve().parent
os.chdir(base)
globals().update(json.loads(Path('stations.json').read_text()))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
meshdata={}
mats={}
def material(name,h,metal=0,rough=.36,alpha=1):
 m=bpy.data.materials.new(name);m.use_nodes=True
 co=tuple((int(h[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
 p=m.node_tree.nodes.get('Principled BSDF')
 for k,v in [('Base Color',co),('Metallic',metal),('Roughness',rough),('Alpha',alpha)]:p.inputs[k].default_value=v
 m.diffuse_color=co[:3]+(alpha,);m.metallic=metal;m.roughness=rough
 if alpha!=1:m.surface_render_method='BLENDED'
 if name.startswith(('Seat ','Moquette','Rail ','Diffuser','Floor ','Lining','Lens  |  projector')):
  p.inputs['Emission Color'].default_value=co
  p.inputs['Emission Strength'].default_value=.33 if name.startswith(('Moquette','Seat ')) else (.63 if name.startswith(('Diffuser','Lens')) else .115)
 mats[name]=m
 return name
shell=material('Porcelain  |  body panels','E9ECEE',.18,.24)
inside=material('Lining  |  light grey','C6CFD4',.09,.38)
trim=material('Satin  |  belt extrusion','9EABB3',.6,.285)
rub=material('Gasket  |  charcoal','171B21',0,.52)
black=material('Mask  |  gloss graphite','1A2028',.24,.195)
shut=material('Recess  |  panel gap','444F58',.2,.42)
dark=material('Chassis  |  deep grey','20252B',.14,.52)
glass=material('Glass  |  smoked blue','334651',.22,.145,.388)
tint=material('Glass  |  windscreen','435865',.22,.116,.255)
reflect=material('Glass  |  mirror','90ACB9',.73,.089)
wheel=material('Rubber  |  sidewall','24252A',.01,.65)
groove=material('Rubber  |  recess','0E1014',.01,.69)
alloy=material('Alloy  |  machined','CED3D5',.82,.205)
chrome=material('Steel  |  polished','E2E5EB',.88,.131)
steel=material('Steel  |  bead blasted','8B949F',.77,.27)
lamp=material('Lens  |  projector','E1F2FF',.32,.145)
red=material('Lens  |  stop','B31825',.19,.17)
amber=material('Lens  |  indicator','F49F28',.23,.21)
number=material('Reflector  |  plate','E7BD49',.21,.27)
screen=material('LED  |  display off','101419',.02,.345)
seat=material('Moquette  |  indigo','514C66',0,.75)
piping=material('Moquette  |  headrest','655F7E',0,.73)
plastic=material('Seat  |  ABS shell','353647',.05,.46)
rail=material('Rail  |  champagne','D8B87C',.39,.31)
floor=material('Floor  |  speckle grey','545B64',0,.69)
white=material('Diffuser  |  frosted','F1F0E9',.05,.28)
axis=[(1,0,0),(0,1,0),(0,0,1)]
V=Vector
group='Shell'
def part(key):
 global group
 group=key
def buf(m):
 if group not in meshdata:meshdata[group]=[[],[],[],[]]
 v,f,a,mm=meshdata[group]
 if m not in mm:mm.append(m)
 return v,f,a,mm.index(m)
def add(m,vs,faces,smooth=False):
 v,f,a,mi=buf(m);k=len(v)
 v.extend([(L/2-x,y,z) for x,y,z in vs])
 f.extend([tuple(k+i for i in face[::-1]) for face in faces]);a.extend([(mi,smooth)]*len(faces))
def seq(a,b,n):return [a+(b-a)*i/n for i in range(n+1)]
def interp(lst,x):
 if x<=lst[0][0]:return lst[0][1]
 for (a,b),(c,d) in zip(lst,lst[1:]):
  if x<=c:return b+(d-b)*(x-a)/(c-a)
 return lst[-1][1]
def grid(m,rows,direction=None,smooth=True,loop=False,caps=False):
 n=len(rows[0]);k=len(rows);vs=[p for row in rows for p in row];fs=[]
 for i in range(k-1):
  for j in range(n if loop else n-1):
   a=i*n+j;b=i*n+(j+1)%n
   fs.append((a,b,b+n,a+n))
 rev=False
 if direction:
  for f in fs[len(fs)//2:]+fs[:len(fs)//2]:
   a,b,c,d=[V(vs[i]) for i in f];t=(b-a).cross(d-a).dot(V(direction))
   if abs(t)>1e-12:rev=t<0;break
 if caps:fs+=[tuple(reversed(range(n))),tuple(range(n*(k-1),n*k))]
 if rev:fs=[t[::-1] for t in fs]
 add(m,vs,fs,smooth)
def poly(m,pts,direction=None):
 if direction:
  from mathutils.geometry import normal
  if normal([V(p) for p in pts]).dot(V(direction))<0:pts=pts[::-1]
 add(m,pts,[list(range(len(pts)))])
def rr(w,h,r,n=4):
 r=min(r,w/2-.00001,h/2-.00001)
 if r<=0:return [(w*u/2,h*v/2) for u,v in [(1,1),(-1,1),(-1,-1),(1,-1)]]
 return [(u*(w/2-r)+r*cos(t),v*(h/2-r)+r*sin(t)) for i,(u,v) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]) for t in seq(i*pi/2,(i+1)*pi/2,n)]
def xyz(p,a,u,v,d):
 q=list(p);q[a]+=d;q[(a+1)%3]+=u;q[(a+2)%3]+=v;return q
def box(m,p,l,w,h,r=0,a=2,b=0,n=3,rot=0):
 lens=[l,w,h];hh=lens[a]/2;u,v=lens[(a+1)%3],lens[(a+2)%3]
 b=min(hh*.9,b,r*.94)
 def ring(d,sh):
  t=[xyz(p,a,x,y,d) for x,y in rr(u-2*sh,v-2*sh,r-sh,n)]
  if rot:
   for pt in t:
    x,z=pt[0]-p[0],pt[2]-p[2];pt[0]=p[0]+x*cos(rot)+z*sin(rot);pt[2]=p[2]+z*cos(rot)-x*sin(rot)
  return t
 if b:
  rs=[ring(q*(hh-b+b*sin(t)),b*(1-cos(t))) for q in [-1,1] for t in ([pi/2,pi/4,0] if q==-1 else [0,pi/4,pi/2])]
  grid(m,rs,loop=True);poly(m,rs[0][::-1]);poly(m,rs[-1])
 else:grid(m,[ring(-hh,0),ring(hh,0)],loop=True,caps=True,smooth=False)
def tube(m,points,r,n=8,closed=False):
 P=list(map(V,points));rs=[];prev=None
 for i,p in enumerate(P):
  d=(P[(i+1)%len(P) if closed else min(i+1,len(P)-1)]-P[i-1 if i or closed else 0]).normalized()
  if prev==None:prev=d.orthogonal().normalized()
  b=d.cross(prev).normalized();a=b.cross(d).normalized();prev=a
  rs.append([p+r*(cos(t)*a+sin(t)*b) for t in seq(0,2*pi,n)[:-1]])
 grid(m,rs+([rs[0]] if closed else []),loop=True,caps=not closed)
def rod(m,a,b,r,n=10):tube(m,[a,b],r,n)
def lathe(m,p,a,profile,n=48,q=1,cap=False):
 rows=[[xyz(p,a,r*cos(t),q*r*sin(t),q*d) for t in seq(0,2*pi,n)[:-1]] for d,r in profile]
 grid(m,rows,loop=True,caps=cap)
def disc(m,p,a,r,depth,n=24,q=1,bevel=.0):
 b=min(bevel,depth*.45,r*.4);d=depth/2
 if b:profile=[(-d,r-b),(-d+b,r),(d-b,r),(d,r-b)]
 else:profile=[(-d,r),(d,r)]
 lathe(m,p,a,profile,n,q,True)
def tor(m,p,a,rad,r,n=36,k=6):
 lathe(m,p,a,[(r*sin(t),rad+r*cos(t)) for t in seq(0,2*pi,k)],n)
# KCR • E44. Right handed Blender XYZ, +X to leading end, Y to port.
from mathutils.geometry import tessellate_polygon
letters=json.loads(Path('lettering.json').read_text())
def textmesh(m,label,fn,w,h,norm):
 paths=letters[label]
 points=[fn(x*w,z*h) for path in paths for x,z in path]
 tris=[(i,i+1,i+2) for i in range(0,len(points),3)]
 fs=[]
 for a,b,c in tris:
  n=(V(points[b])-V(points[a])).cross(V(points[c])-V(points[a]))
  if n.length_squared>1e-23:fs.append((a,b,c) if n.dot(V(norm))>0 else (a,c,b))
 add(m,points,fs)
body=material('Enamel  |  warm white','E5E5DE',.21,.29)
nosepaint=material('Cab  |  ivory GRP','F6F5EA',.085,.232)
stripe=material('Cab  |  vermilion','D52A21',.18,.25)
roof=material('Roof  |  aluminium','8A8E90',.47,.41)
steel2=material('Underframe  |  oxide','4A5055',.43,.43)
line=material('Stainless  |  door runner','A8AAAB',.61,.28)
handle=material('Seat  |  red vinyl','CF4131',.11,.33)
orange=material('Lining  |  burnt orange','DC6F31',.06,.43)
bench=material('Seat  |  brushed stainless','A7AFB4',.6,.36)
paper=material('Diffuser  |  linen','E5E2C9',.02,.59)
burg=material('Etching  |  maker','8D251D',.05,.47)
def inset(x):return interp(nose,x)
def W(z):return interp(widths,z)
def Z(y):return interp(arc,abs(y))
def plane(m,fn,x0,x1,z0,z1,d=0,vec=None):
 grid(m,[[fn(x,z,d) for x in [x0,x1]] for z in [z0,z1]],vec,False)
def edge(m,fn,x,z,w,h,r,d,a,steps=5):
 tube(m,[fn(x+i,z+j,d) for i,j in rr(w,h,r,steps)],a,8,True)
def frame(m,fn,x,z,w,h,r,d,w2,h2,r2,d2,vec,n=5):
 rows=[[fn(x+i,z+j,D) for i,j in rr(W,H,R,n)] for W,H,R,D in [(w,h,r,d),(w2,h2,r2,d2)]]
 grid(m,rows,vec,False,True)
def panel(m,fn,x,z,w,h,r,d,vec):
 poly(m,[fn(x+i,z+j,d) for i,j in rr(w,h,r,7)],vec)
def glazed(m,fn,x0,x1,z0,z1,cx,cz,w,h,r,vec,seal=.032,off=0,g=glass,inn=True):
 # The inner rectangle is a hole, with a return lip, compression bead and one glass surface.
 for d,M,v in [(off,m,vec)]+([(off-.036,inside,tuple(-x for x in vec))] if inn else []):
  def ring(X,Y,W,H,R):return [fn(X+i,Y+j,d) for i,j in rr(W,H,R,6)]
  grid(M,[ring((x0+x1)/2,(z0+z1)/2,x1-x0,z1-z0,.0002),ring(cx,cz,w,h,r)],v,False,True)
 frame(rub,fn,cx,cz,w+.003,h+.003,r,off+.001,w-2*seal,h-2*seal,r-seal*.86,off-.013,vec,6)
 frame(black,fn,cx,cz,w-2*seal,h-2*seal,r-seal*.86,off-.013,w-.002,h-.002,r,off-.037,tuple(-x for x in vec),6)
 edge(rub,fn,cx,cz,w-seal*.61,h-seal*.61,r-.31*seal,off+.002,.010)
 panel(g,fn,cx,cz,w-1.94*seal,h-1.94*seal,r-seal*.86,off-.014,vec)
# Original KCR cab • recessed black vestibule and sloping twin windshields
F=(-1,0,0)
yellow=material('Cab  |  traffic yellow','FFB500',.15,.24)
saffron=material('Cab  |  recess','EBA017',.115,.35)
alum=material('Coach  |  satin aluminium','C8CBC8',.54,.335)
body=alum
stripe=material('KCR  |  oxide red','C52B29',.16,.31)
charcoal=material('Cab  |  band','27262A',.09,.40)
enamel=material('Interior  |  magnolia','E8DAC0',.09,.45)
orange=material('Seat  |  tangerine','F09148',.07,.345)
rim=material('Seat  |  moulded edge','FFA457',.06,.335)
groove=material('Seat  |  moulded relief','D46726',.03,.43)
cabin=material('Lining  |  warm cream','E2D2BA',.04,.42)
deck=material('Floor  |  grey vinyl','787A78',.03,.52)
innwhite=material('Diffuser  |  tube','F7F7EA',.08,.193)
mats[innwhite].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=1.4
warm=material('Lens  |  projector amber','FFE1A6',.09,.165)
mats[warm].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value=1.82
def face(y,z,d=0):return (inset(z)-d,y,z)
def crown(z):return interp(nose,z)
def frontrow(q,z,lo,slim=0):
 r=.149;w=W(z)-slim;c=w-r
 return [face(q*lo,z)]+[(inset(z)+r*(1-cos(a)),q*(c+r*sin(a)),z) for a in seq(0,pi/2,12)]+[(.87,q*w,z)]
def fascia(q,levels,m,lo=.38):
 grid(m,[frontrow(q,z,lo) for z in levels],(-1,q,0),True)
def sidepanel(x,z,d=0):return (x,q*(W(z)+d),z)
for q in [-1,1]:
 part('01_Cab_cheeks')
 # sweep the livery belt around each cheek
 for levels,m in [([.622,.702,.829,.892,.922,1.069],yellow),([1.069,1.127],yellow),([1.127,1.286],charcoal),([1.286,1.52,1.72],yellow)]:
  fascia(q,levels,m)
 fascia(q,[1.72,3.27,3.35],yellow,1.39)
 cx,cz,w,h=winds
 # windshield, deep sunken yellow bezel
 lo,hi=sorted([q*.38,q*1.39])
 def recess(u,v,d):return face(u,v,d-.023)
 glazed(yellow,recess,lo,hi,1.72,3.35,q*cx,cz,w,h,.089,F,.041,0,tint)
 # return to the shell
 for y in [lo,hi]:
  grid(yellow,[[face(y,z,d) for d in [-.024,0]] for z in [1.72,3.35]],(0,-1 if y==hi else 1,0),False)
 for z in [1.72,3.35]:grid(yellow,[[face(y,z,d) for y in [lo,hi]] for d in [-.024,0]],(0,0,1),False)
 edge(charcoal,face,q*cx,cz,w-.003,h-.006,.084,-.015,.013)
 edge(saffron,face,q*cx,cz,w+.049,h+.061,.101,-.022,.009)
 tube(yellow,[face(q*y,z,-.011) for y,z in [(.399,3.343),(.399,1.723),(.51,1.723),(1.386,1.723),(1.386,3.343)]],.015)
 # sloping grab irons
 part('02_Cab_irons')
 for z in [1.735,2.974]:
  disc(steel,face(q*.459,z,.002),0,.042,.055,20)
  disc(alloy,face(q*.459,z,.027),0,.03,.033,16)
 tube(chrome,[face(q*.459,z,d) for z,d in [(1.735,.029),(1.735,.092),(1.753,.113),(1.78,.119),(2.926,.119),(2.955,.113),(2.974,.092),(2.974,.028)]],.018,12)
 # wiper spindle, articulated arms, blade
 part('03_Wiper_drive')
 for u in [.886,.939]:
  disc(dark,face(q*u,1.739,.019),0,.028,.059,20)
  rod(steel2,face(q*u,1.738,.046),face(q*(u-.195),2.509,.067),.012)
  rod(black,face(q*u,1.738,.046),face(q*(u-.063),1.992,.055),.017)
 tube(black,[face(q*y,z,d) for y,z,d in [(.744,2.036,.005),(.728,2.297,.046),(.716,2.514,.067),(.693,2.76,.046),(.667,2.989,.004)]],.012)
 rod(rub,face(q*.754,1.957,-.013),face(q*.66,3.012,-.013),.014,8)
 disc(shut,face(q*.715,2.506,.067),0,.023,.05,16)
 part('04_Square_lamps')
 lampy=.946*q
 for m,d,w,h,r in [(shut,.011,.371,.307,.066),(alloy,.017,.355,.29,.06),(rub,.022,.299,.235,.046)]:
  panel(m,face,lampy,1.207,w,h,r,d,F)
 edge(chrome,face,lampy,1.207,.344,.277,.061,.021,.009)
 disc(steel,face(lampy,1.207,.027),0,.112,.017,36)
 tor(chrome,face(lampy,1.207,.038),0,.095,.009)
 disc(warm,face(lampy,1.207,.04),0,.084,.02,32,1,.007)
 for j in [-3,-2,-1,0,1,2,3]:
  dz=sqrt(.078**2-(.019*j)**2)
  rod(lamp,face(lampy+.019*j,1.207-dz,.051),face(lampy+.019*j,1.207+dz,.051),.0026,6)
 for y in [-.124,.124]:
  for z in [-.086,.086]:disc(trim,face(lampy+y,1.207+z,.025),0,.006,.009,8)
 # Number and builder badge
 textmesh(charcoal,'E44' if q<0 else 'Metro-Cammell',lambda y,z:face(lampy+y,1.001+z,.0025),.21 if q<0 else .707,.078 if q<0 else .072,F)
 textmesh(charcoal,'144',lambda x,z:sidepanel(.48+q*x,1.015+z,.003),.184,.089,(0,q,0))
 part('05_Jumper_leads')
 for a in ([.581,1.251] if q<0 else [.591]):
  box(steel2,face(q*a,1.34,.02),.068,.146,.196,.024,0,.007)
  for b in [-1,1]:
   for t in [-1,1]:disc(alloy,face(q*a+b*.054,1.34+t*.07,.056),0,.009,.009,8)
  disc(black,face(q*a,1.347,.089),0,.066,.103,24,1,.012)
  rod(black,face(q*a,1.35,.139),face(q*a,1.255,.168),.059,16)
  disc(steel,face(q*a,1.226,.168),2,.048,.037,16,1,.008)
  disc(rub,face(q*a,1.179,.168),2,.038,.056,16)
 if q<0:
  cable=[(-.169,-1.251,1.171),(-.184,-1.251,.911)]+[(-.184,-.916-.335*cos(t),.851-.324*sin(t)) for t in seq(0,pi,21)]+[(-.17,-.581,1.17)]
 else:
  cable=[(-.168,.591,1.179),(-.163,.591,1.07),(-.151,.604,.878),(-.123,.644,.674),(-.027,.661,.602),(.164,.661,.517)]
 tube(rub,cable,.023,12)
 tube(number,[(x-.022,y,z) for x,y,z in cable],.004,6)
 # footplate extension and a folded maintenance ladder
 if q==1:
  for z in [.606,.711]:
   rod(steel2,(-.085,.69,z),(-.085,1.396,z),.018)
   for y in [.714,1.371]:rod(steel2,(-.085,y,z),(.17,y,z+.06),.019,8)
  for y in [.796,1.298]:
   tube(steel2,[(-.082,y,.72),(-.172,y,.591),(-.168,y,.482),(-.131,y,.455)],.023)
  rod(steel2,(-.131,.793,.456),(-.131,1.314,.456),.021,10)
  box(yellow,(-.089,1.382,.617),.093,.017,.086,.007,1)
# Vestibule returns and inset black gangway door
part('06_Vestibule')
for q in [-1,1]:
 grid(black,[[face(q*.379,z,d) for d in [0,-.105]] for z in [1.067,1.52,3.35]],(0,-q,0),False)
for z0,z1 in [(1.065,1.52),(1.52,3.351)]:
 plane(charcoal,face,-.38,.38,z0,z1,-.09,F)
 plane(dark,face,-.338,.338,z0,min(3.202,z1),-.076,F)
for q in [-1,1]:
 tube(rub,[face(q*.344,z,-.064) for z in [1.067,1.52,3.212]],.015)
for z in [1.095,3.19]:rod(black,face(-.335,z,-.067),face(.335,z,-.067),.013)
panel(alloy,face,-.294,2.049,.068,.188,.013,-.072,F)
panel(shut,face,-.294,2.049,.045,.153,.007,-.07,F)
rod(chrome,face(-.283,1.993,-.052),face(-.283,2.108,-.052),.012)
panel(shut,face,0,2.993,.19,.092,.003,-.073,F)
textmesh(paper,'KCR',lambda u,v:face(u,2.995+v,-.071),.147,.057,F)
box(steel2,(-.112,0,1.028),.478,.88,.064,.022,2,.008)
box(alloy,(-.121,0,1.062),.474,.916,.019,.019,2,.005)
for j in range(17):box(trim,(-.329+j*.022,0,1.074),.005,.894,.005)
box(steel2,(.291,0,.839),.542,1.081,.344,.02,0)
# Roof fillet with uninterrupted tangent at cab shoulder
part('07_Crown')
extra=[q*(1.356+.149*sin(t)) for q in [-1,1] for t in seq(0,pi/2,12)]
cuts=sorted(set([round(y,7) for y in [q*y for q in [-1,1] for y,z in arc]+extra+[-.38,.38]]))
def cap(y,t,off=0):
 base=inset(3.35)+.149*(1-sqrt(max(0,1-(max(0,abs(y)-1.356)/.149)**2)))
 return (base+(.87-base)*(1-cos(t*pi/2))-.001*off,y,3.35+(Z(y)-3.35)*sin(t*pi/2)+.001*off)
for a,b,m in [(-1.505,-.38,yellow),(-.38,.38,charcoal),(.38,1.505,yellow)]:
 grid(m,[[cap(y,t) for y in cuts if a<=y<=b] for t in seq(0,1,23)],(-1,0,1))
for q in [-1,1]:
 tube(steel2,[cap(q*.38,t,1) for t in seq(0,1,23)],.006,6)
 tube(saffron,frontrow(q,3.349,.382),.005)
 plane(charcoal,face,-.381,.381,3.2,3.35,.002,F)
 panel(steel2,face,.181*q,3.464,.266,.237,.038,.016,F)
 panel(rub,face,.181*q,3.464,.249,.215,.033,.02,F)
 if q==-1:
  panel(red,face,.181*q,3.464,.22,.188,.033,.026,F)
  for i in range(10):rod(burg,face(-.265+.018*i,3.384,.028),face(-.265+.018*i,3.54,.028),.003,5)
 else:
  for j in range(7):rod(shut,face(.085,3.38+j*.027,.029),face(.281,3.38+j*.027,.029),.0057)
  for j in range(9):rod(shut,face(.086+.024*j,3.385,.027),face(.086+.024*j,3.538,.027),.0057)
# yellow high voltage warning decal
panel(number,face,-.458,3.123,.123,.179,.004,-.019,F)
edge(dark,face,-.458,3.123,.118,.171,.004,-.017,.003)
poly(charcoal,[face(u,z,-.014) for u,z in [(-.45,3.195),(-.492,3.127),(-.451,3.127),(-.466,3.083),(-.425,3.143),(-.461,3.143)]],F)
textmesh(black,'25 kV',lambda y,z:face(y-.458,z+3.061,-.014),.092,.023,F)
# Each alternative blind is stowed just behind the opaque cassette. Viewer moves one into position.
part('08_Blind_box')
panel(screen,face,-.958,3.029,.762,.329,.023,-.065,F)
panel(black,face,-1.121,1.951,.359,.216,.009,-.06,F)
textmesh(white,'28',lambda y,z:face(-1.121+y,1.951+z,-.052),.265,.151,F)
for j,(zh,en) in enumerate([('九龍','Kowloon'),('羅湖','Lo Wu'),('沙田','Sha Tin'),('大埔墟','Tai Po Market')]):
 part('Blind_'+str(j))
 for label,z,w,h in [(zh,2.986,.355 if j<3 else .513,.146),(en,3.116,[.406,.287,.37,.557][j],.069)]:
  textmesh(white,label,lambda u,v:face(-.968+u,z+v,-.052-.033*j),w,h,F)

# Body sides and sliding pockets. All openings are true holes.
part('09_Footboards')
for q in [-1,1]:
 for level,y in [(.535,1.464),(.861,1.493)]:
  box(steel2,(1.22,q*(y-.068),level),.722,.148,.058,.016,2,.009)
  for j in range(3):box(trim,(1.22,q*(y-.019-.037*j),level+.034),.71,.012,.012)
 for x in [.93,1.51]:
  tube(steel2,[(x,q*1.454,.93),(x,q*1.454,.519),(x,q*1.393,.499),(x,q*1.279,.499)],.023)
part('10_Solebar')
box(steel2,(12.113,0,.921),23.284,2.881,.169,.041,2,.016)
box(floor,(11.97,0,1.036),23.56,2.82,.062,.038,2,.012)
for q in [-1,1]:
 vec=(0,q,0)
 side='L' if q==1 else 'R'
 def S(x,z,d=0):return (x,q*(W(z)+d),z)
 def surf(x0,x1,hlist,m=body,d=0):
  grid(m,[[S(x0,z,d),S(x1,z,d)] for z in hlist],vec,False)

 part('11_Waist_'+side)
 surf(.87,L,[.852,.902,1.035,1.066])
 surf(.87,L,[3.155,3.27,3.35])
 for z,t,m in [(.855,.049,steel),(.914,.016,trim),(.963,.013,line),(1.038,.022,line),(3.163,.027,shut),(3.213,.011,line),(3.317,.021,trim)]:
  surf(.87,L,[z,z+t],m,.003)
 for z in [.931,1.051,3.182,3.342]:rod(alloy,S(.87,z,.006),S(L,z,.006),.008,8)
 for x in [.884,1.73,L-.072]:
  tube(shut,[S(x,z,.003) for z in [.859,1.069,1.72,3.284,3.35]],.009)
 for (x,y),(a,b) in zip(windows,baylimits):
  surf(a,b,[1.065,1.72]);surf(a,b,[1.065,1.72],enamel,-.13)
  cx=(x+y)/2
  glazed(body,S,a,b,1.72,3.155,cx,2.4245,y-x,1.093,.135,vec,.04,0,glass,False)
  edge(line,S,cx,2.4245,y-x+.014,1.107,.139,.003,.006)
  frame(enamel,S,cx,2.4245,y-x-.03,1.062,.12,-.036,y-x+.032,1.15,.141,-.13,vec,6)
  grid(enamel,[[S((a+b)/2+j,2.4375+k,-.13) for j,k in rr(b-a,1.435,.0001,6)],[S(cx+j,2.4245+k,-.13) for j,k in rr(y-x+.032,1.15,.141,6)]],(0,-q,0),False,True)
  for z in [1.203,1.791,3.062]:
   for u in [a+.051,b-.051]:disc(line,S(u,z,.0018),1,.0065,.006,8)
  if a>2:plane(stripe,S,a,b,1.451,1.622,.004,vec)
  plane(line,S,a+.012,b-.012,1.824,1.844,-.136,(0,-q,0))
 part('12_Crew_'+side)
 for a,b in [(.87,.904),(1.699,1.736)]:surf(a,b,[1.066,1.72,3.155])
 surf(.904,1.699,[1.066,1.72],alum,-.009)
 glazed(alum,S,.904,1.699,1.72,3.155,1.302,2.454,.49,1.13,.069,vec,.033,-.009)
 plane(steel2,S,1.086,1.518,2.447,2.478,-.018,vec)
 plane(trim,S,1.085,1.519,2.453,2.47,-.013,vec)
 for x in [.908,1.695]:
  tube(rub,[S(x,z,.001) for z in [1.066,1.72,3.155]],.009)
 for z in [1.073,3.149]:rod(rub,S(.911,z,.004),S(1.697,z,.004),.009)
 for z in [1.427,1.74]:
  panel(shut,S,1.606,z,.071,.15,.014,-.006,vec)
  panel(black,S,1.606,z,.043,.114,.01,-.003,vec)
  tube(alloy,[S(1.617,z-.048,-.003),S(1.617,z-.043,.011),S(1.617,z+.046,.011),S(1.617,z+.051,-.003)],.008)
 for z in [1.391,2.095,2.934]:rod(alloy,S(.903,z-.043,.011),S(.903,z+.043,.011),.012)
 # original rising, split-link KCR belt
 part('12_Early_KCR_belt_'+side)
 for a,b,d in [(.87,.9,.003),(.916,1.688,-.005),(1.704,2.044,.004)]:
  plane(stripe,S,a,b,1.154,1.313,d,vec)
 def mark(coords):poly(stripe,[S(x,z,.004) for x,z in coords],vec)
 mark([(2.044,1.154),(2.147,1.154),(2.191,1.324),(2.044,1.324)])
 mark([(2.092,1.352),(2.207,1.352),(2.245,1.478),(2.13,1.478)])
 mark([(2.232,1.352),(2.354,1.352),(2.392,1.478),(2.27,1.478)])
 mark([(2.378,1.352),(2.495,1.352),(2.535,1.479),(2.417,1.479)])
 mark([(2.511,1.506),(2.641,1.506),(2.641,1.622),(2.55,1.622)])
 plane(stripe,S,2.641,3.772,1.451,1.622,.004,vec)
 mark([(2.533,1.451),(2.641,1.451),(2.641,1.506),(2.511,1.506)])
 textmesh(charcoal,'144',lambda a,b:S(23.37+q*a,1.269+b,.003),.185,.079,vec)
 for i,x in enumerate(doorC):
  part('13_Sliding_track_'+side)
  for a in [-1,1]:
   t=x+a*.709
   grid(steel,[[S(t,z,d) for d in [-.148,.001]] for z in [1.054,1.28,1.72,3.205]],(-a,0,0),False)
   tube(rub,[S(t,z,0) for z in [1.067,1.28,1.72,3.159]],.015)
   tube(rub,[S(t,z,-.135) for z in [1.067,1.28,1.72,3.159]],.012)
   for z in [1.237,3.032]:
    box(trim,S(t+a*.041,z,.004),.052,.018,.051,.007,1)
  box(steel,(x,q*1.455,1.054),1.505,.181,.032,.01,2)
  for y in [1.394,1.426,1.458,1.49,1.522]:
   box(shut,(x,q*y,1.072),1.432,.006,.004)
  box(dark,(x,q*1.432,3.178),1.527,.164,.064,.012,1)
  box(trim,(x,q*1.504,3.159),1.564,.018,.049,.009,1)
  for b in [-1,1]:disc(red,S(x+.73*b,3.208,.015),1,.019,.026,12)
  for sign in (-1,1):
   r=x+sign*.757
   plane(number,S,r-.036,r+.036,1.073,3.15,-.151,(0,-q,0))
   for j in range(15):
    ht=1.083+.136*j
    poly(dark,[S(r+u,ht+v,-.153) for u,v in [(-.036,0),(.036,.062),(.036,.125),(-.036,.063)]],(0,-q,0))
  for a in [-1,1]:
   part('Door_'+side+'_'+str(i+1)+'_'+('F' if a<0 else 'B'))
   c=x+.354*a
   surf(c-.346,c+.346,[1.076,1.28,1.72],body,-.047)
   surf(c-.346,c+.346,[1.076,1.28,1.72],inside,-.083)
   glazed(body,S,c-.346,c+.346,1.72,3.149,c,2.425,.496,1.087,.081,vec,.038,-.047)
   for y in [-1,1]:
    s=c+y*.345
    grid(rub,[[S(s,z,d) for d in [-.085,-.042]] for z in [1.076,1.28,1.72,3.149]],(y,0,0),False)
    for d in [-.083,-.047]:
     tube(rub,[S(s,z,d) for z in [1.081,1.28,1.72,3.149]],.011 if y==-a else .006,8)
   for z in [1.087,1.119,3.137]:
    plane(line,S,c-.345,c+.345,z-.006,z+.006,-.045,vec)
   for z in [1.104,3.11]:
    for j in [-.29,.29]:disc(steel,S(c+j,z,-.045),1,.006,.006,8)
   plane(stripe,S,c-.346,c+.346,1.451,1.622,-.044,vec)
   for b in [-1,1]:
    for j in range(8):disc(line,S(c+b*.274,2.016+j*.114,-.085),1,.007,.008,8)
   # internal warning labels below the door lights
   panel(burg,S,c,1.764,.36,.048,.005,-.086,(0,-q,0))
   textmesh(white,'請勿倚靠車門',lambda u,v:S(c-q*u,1.764+v,-.088),.301,.034,(0,-q,0))

# Roof with two raised ventilator units and narrow seams
part('14_Roof')
curve=[(-y,z) for y,z in arc[:0:-1]]+arc
grid(roof,[[(x,y,z) for y,z in curve] for x in [.87,L]],(0,0,1))
for q in [-1,1]:
 for y in [.876,.96,1.072,1.175,1.275,1.366,1.464]:
  rod(trim,(.87,q*y,Z(y)-.004),(L,q*y,Z(y)-.004),.011,8)
 for x in [.876,1.623,5.012,7.036,9.921,12.084,14.636,16.216,18.363,21.881,23.733]:
  tube(steel,[(x,q*y,z) for y,z in arc],.006)
 for x in [1.21,7.09,12.08,16.996,22.812]:
  box(shut,(x,q*.37,3.732),.741,.665,.069,.044,2,.009)
  box(trim,(x,q*.37,3.765),.706,.627,.026,.021,2,.009)
  for j in [-1,1]:box(steel,(x+.22*j,q*.595,3.781),.11,.041,.013,.01)
for k,p in enumerate(ac):
 part('15_HVAC_'+str(k+1))
 box(steel2,(p,0,3.691),3.342,1.846,.166,.078,2,.021)
 grid(trim,[[(p+x,y,z) for x,z in [(-1.662,3.706),(-1.59,3.81),(-1.443,3.982),(-1.325,4.02),(1.325,4.02),(1.443,3.982),(1.59,3.81),(1.662,3.706),(1.595,3.662),(-1.593,3.662)]] for y in [-.918,.918]],(1,0,1),False,True,True)
 for q in [-1,1]:
  box(steel2,(p,q*.921,3.861),2.46,.016,.219,.036,1,.005)
  for j in range(32):box(trim,(p-1.176+j*.076,q*.938,3.861),.031,.027,.187,.004,1)
  for j in [-1,1]:box(steel,(p+j*.621,q*.943,3.861),.045,.039,.21)
  x=p+q*.691
  disc(dark,(x,0,4.022),2,.563,.011,48)
  for a in seq(0,2*pi,9)[:-1]:
   def bl(r,t,h):return (x+r*cos(t+a),r*sin(t+a),h)
   poly(steel2,[bl(.091,-.24,4.033),bl(.49,.01,4.033),bl(.509,.36,4.033),bl(.157,.209,4.033)],(0,0,1))
  for i in range(1,9):tor(steel,(x,0,4.039),2,.067*i,.007,40,5)
  tor(alloy,(x,0,4.039),2,.555,.011,56,6)
  for a in seq(0,2*pi,8)[:-1]:rod(trim,(x,0,4.042),(x+.556*cos(a),.556*sin(a),4.042),.008,6)
  disc(steel,(x,0,4.041),2,.094,.018,24)
  for j in range(11):
   box(steel2,(p-.564+.113*j,q*.652,4.021),.079,.194,.007,.009)
  for j in range(13):disc(alloy,(p-1.31+j*.218,q*.702,4.025),2,.012,.015,6)
# Standard-class seating. Moulded shells with curved pans, shoulders and fluted backs.
part('20_Interior')
box(cabin,(12.73,0,3.189),21.928,2.789,.068,.031,2,.009)
box(cabin,(1.141,0,3.334),1.403,2.772,.058,.036,2)
box(enamel,(1.767,0,2.123),.089,2.814,2.145,.045,0,.014)
for s,e in [(1.826,1),(L-.079,-1)]:
 box(trim,(s,0,2.063),.042,.836,1.992,.076,0,.009)
 box(enamel,(s+e*.036,0,2.055),.044,.782,1.927,.062,0,.01)
 box(charcoal,(s+e*.064,0,2.384),.021,.487,.79,.093,0)
 box(shut,(s+e*.076,0,2.384),.016,.436,.734,.082,0)
 box(alloy,(s+e*.085,.298,2.095),.039,.082,.206,.013,0)
 rod(steel,(s+e*.103,.266,2.058),(s+e*.105,.366,2.058),.013)
 textmesh(stripe,'九廣鐵路',lambda u,v:(s+e*.087,-e*u,2.899+v),.361,.078,(e,0,0))
for y in [-.5,.073]:
 box(trim,(12.735,y,1.067),21.666,.019,.003)
for j in range(18):
 x=2.388+j*1.184
 box(steel,(x,0,3.116),1.18,.479,.079,.028,2,.009)
 box(innwhite,(x,0,3.072),1.087,.416,.025,.029,2,.008)
 for q in [-1,1]:
  box(alloy,(x,q*.25,3.102),1.187,.033,.075,.006,1)
for q in [-1,1]:
 box(enamel,(12.733,q*1.199,3.073),21.934,.344,.165,.028,0,.019)
 box(steel2,(12.722,q*.926,3.139),21.866,.227,.052,.012,0)
 for j in [-2,-1,0,1,2]:
  box(trim,(12.723,q*(.927+j*.042),3.11),21.87,.011,.009)
 for i in range(41):
  s=2.084+.532*i
  # advertising frames with abstract period geometric linework
  box(line,(s,q*1.029,3.068),.446,.023,.129,.007,1)
  box(paper,(s,q*1.015,3.068),.416,.009,.109)
  box([stripe,steel2,orange][i%3],(s-q*.133,q*1.008,3.071),.091,.008,.073)
  for j in [-1,0,1]:box(steel,(s+q*.058,q*1.007,3.062+j*.022),.231,.008,.009)
 for x in doorC:
  part('21_Partitions')
  for a in [-1,1]:
   t=x+a*.886
   box(alum,(t,q*.931,1.546),.054,.964,.952,.051,0,.012)
   box(enamel,(t+.029*a,q*.936,1.546),.011,.919,.896,.032,0)
   box(enamel,(t-.029*a,q*.936,1.546),.011,.919,.896,.032,0)
   box(glass,(t,q*.931,2.309),.008,.912,.603,.041,0)
   rod(chrome,(t,q*.466,1.969),(t,q*1.401,1.969),.021)
   tube(chrome,[(t,q*y,z) for y,z in [(.46,1.091),(.46,2.352),(.476,2.515),(.527,2.745),(.567,2.997),(.573,3.158)]],.02,10)
   disc(steel,(t,q*.46,1.096),2,.045,.051,14)
   disc(steel,(t,q*.57,3.139),2,.047,.062,14)
  rod(chrome,(x-.886,q*.517,2.715),(x+.886,q*.517,2.715),.019)
  part('22_Hanging_grips')
  for j in [-2,-1,0,1,2]:
   t=x+j*.313
   box(steel,(t,q*.517,2.71),.039,.056,.058,.009,0)
   rod(steel2,(t,q*.517,2.68),(t,q*.517,2.494),.01,8)
   for h in range(6):disc(trim,(t,q*.517,2.539+h*.024),2,.014,.016,8)
   lathe(black,(t,q*.517,2.466),2,[(.044*sin(v),.044*cos(v)) for v in seq(-1.46,1.46,8)],12,1,True)
   disc(steel,(t,q*.517,2.504),2,.025,.032,12)
seat_count=0
def chair(x,y,a):
 global seat_count
 seat_count+=1
 def pt(u,v,z):return (x+a*u,y+v,z)
 profile=[(.47,1.464),(.473,1.488),(.461,1.512),(.419,1.524),(.321,1.519),(.159,1.484),(.088,1.491),(.042,1.518),(.009,1.569),(-.012,1.761),(-.037,1.981),(-.036,2.025),(-.032,2.046)]
 # seat edge radius is modelled into each transverse section
 ribs=[(-.206,-.007),(-.205,.002),(-.197,.009),(-.183,.009),(-.147,-.001),(0,-.018),(.147,-.001),(.183,.009),(.197,.009),(.205,.002),(.206,-.007)]
 def row(j,depth=0):
  u,h=profile[j];t=min(1,max(0,(j-6)/2))
  return [pt(u+(lift-depth)*t+(-.034 if j==0 else 0)*(abs(v)/.206)**7,v*(.906 if j==12 else .973 if j==11 else 1),h+(lift-depth)*(1-t)-(.021 if j==12 else 0)*(abs(v)/.206)**7) for v,lift in ribs]
 front=[row(j) for j in range(len(profile))];back=[row(j,.032) for j in range(len(profile))]
 grid(orange,front,(a,0,1));grid(orange,back,(-a,0,-1))
 for j in [-1,0]:
  grid(rim,[[r[j] for r in arr] for arr in [front,back]],(0,-1 if j==0 else 1,0))
  grid(rim,[front[j],back[j]],(a,0,0) if j==0 else (0,0,1))
 for h in [1.659,1.76,1.861,1.962]:
  u=-.013-(h-1.76)*.113
  tube(groove,[pt(u-.013+.019*(v/.159)**2,v,h) for v in [-.164,-.096,0,.096,.164]],.0046,5)
for i,(l,r) in enumerate(windows):
 part('23_Saloon_'+str(i+1))
 mid=(l+r)/2
 for a in [-1,1]:
  x=mid-a*(.668 if i in [0,7,8] else .787)
  for q in [-1,1]:
   n=2 if q==-1 or (i==0 and a==1) or (i==8 and a==-1) else 3
   width=.429*n
   yc=q*(1.398-width*.5)
   box(dark,(x+a*.212,yc,1.251),.447,width-.031,.362,.027,1,.013)
   box(black,(x+a*.205,yc,1.438),.481,width,.048,.022,2,.007)
   box(shut,(x+a*.215,yc,1.109),.366,width+.004,.058,.019,2)
   for j in range(n):chair(x,q*(1.18-j*.429),a)
   y=q*(1.18-(n-1)*.429)
   tube(alloy,[(x-.048*a,y+v,z) for v,z in [(-.125,2.015),(-.125,2.075),(-.11,2.093),(-.093,2.101),(.093,2.101),(.11,2.093),(.125,2.075),(.125,2.015)]],.013,8)
assert seat_count==88

# driving position and instrument banks
part('24_Cab_desk')
for q in [-1,1]:
 box(steel2,(.437,q*.99,1.462),.478,.784,.751,.057,2,.022)
 box(dark,(.499,q*.99,1.87),.676,.802,.129,.041,2,.022)
 for j in range(4):
  x=.449;y=q*(.747+j*.164)
  disc(alloy,(x,y,1.938),2,.071,.017,24)
  disc(screen,(x,y,1.949),2,.059,.011,24)
  rod(white,(x,y,1.96),(x-.042,y+.021,1.96),.003)
  for k in [1,2,3]:
   box([red,number,lamp][k-1],(.534+.068*k,y,1.948),.051,.039,.026,.007)
 box(shut,(.41,q*.461,1.802),.317,.144,.41,.021)
 rod(steel,(.401,q*.461,1.901),(.536,q*.461,2.084),.017)
 rod(rub,(.536,q*.356,2.084),(.536,q*.52,2.084),.028)
disc(steel2,(1.185,-.968,1.338),2,.118,.475,16)
box(plastic,(1.185,-.968,1.579),.563,.508,.107,.088,2,.038)
box(plastic,(1.476,-.968,1.86),.104,.518,.689,.054,0,.038,rot=.079)
# inter-car diaphragm
part('25_Headstock')
poly(body,[(L,y,z) for y,z in curve]+[(L,w,z) for z,w in widths[::-1]]+[(L,-w,z) for z,w in widths],(1,0,0))
box(inside,(L-.045,0,2.175),.056,2.769,2.148,.042,0)
box(dark,(L+.052,0,2.144),.104,1.85,2.338,.122,0,.026)
for q in [-1,1]:
 for m,d,r in [(shut,.024,.081),(red,.044,.059)]:disc(m,(L+d,q*1.264,3.12),0,r,.037,24,1,.009)
 box(line,(L+.106,q*.368,2.119),.038,.724,2.073,.013,0)
 box(body,(L+.129,q*.368,2.119),.016,.704,2.05,.017,0)
 box(rub,(L+.142,q*.368,2.372),.012,.531,1.087,.073,0)
 box(black,(L+.151,q*.368,2.372),.012,.472,1.019,.052,0)
 for z in [1.54,2.882]:
  tube(alloy,[(L+d,q*y,z) for y,d in [(1.085,0),(1.084,.092),(1.289,.092),(1.289,0)]],.016)
 box(steel,(L+.152,q*.103,1.686),.033,.053,.188,.007,0)
 for z in [1.232,1.892,2.541,2.98]:disc(steel,(L+.022,q*1.437,z),0,.017,.044,8)
part('26_Gangway')
def aft(u,v,d):return (L+d,-u,v)
for i in range(6):
 w=1.916;h=2.443
 d=.016+i*.053
 frame(rub,aft,0,2.146,w-.116,h-.116,.091,d,w,h,.146,d+.021,(1,0,0))
 frame(dark,aft,0,2.146,w,h,.146,d+.021,w-.116,h-.116,.091,d+.053,(1,0,0))
frame(steel2,aft,0,2.146,1.896,2.421,.142,.334,1.622,2.134,.079,.334,(1,0,0))
for w,h,r in [(1.618,2.134,.078),(1.899,2.421,.146)]:edge(rub,aft,0,2.146,w,h,r,.332,.017)
for q in [-1,1]:box(rub,(L+.22,q*.782,2.146),.223,.074,2.136)
box(trim,(L+.242,0,1.055),.229,1.539,.057,.009)
for i in range(7):box(steel2,(L+.161+.03*i,0,1.085),.008,1.46,.009)

# Running gear. Rail contact is on the tyre, not on the flange.
for no,x in enumerate(bogies):
 part('30_Bogie_'+str(no+1))
 box(dark,(x,0,.64),.693,2.11,.292,.059,1,.019)
 for q in [-1,1]:
  box(steel2,(x,q*1.05,.673),3.437,.227,.229,.067,1,.031)
  box(dark,(x,q*1.038,.786),3.154,.261,.049,.022,1)
  for j in range(4):
   disc(rub,(x,q*1.171,.588+.074*j),2,.231,.08,24,1,.023)
  for z in [.533,.868]:disc(steel2,(x,q*1.171,z),2,.249,.042,24,1,.007)
  for a in [-1,1]:
   rod(steel2,(x+.842*a,q*1.184,.354),(x+.381*a,q*1.184,.709),.057)
   rod(alloy,(x+.853*a,q*1.184,.342),(x+.623*a,q*1.184,.523),.033)
   for p,z in [(.842,.354),(.381,.709)]:
    disc(steel,(x+a*p,q*1.207,z),1,.052,.171,12)
    disc(shut,(x+a*p,q*1.301,z),1,.028,.038,6)
   s=x+a*1.25
   tube(steel,[(s+a*.324,q*1.202,.667),(s+a*.326,q*1.279,.384),(s+a*.278,q*1.29,.222),(s+a*.179,q*1.231,.187),(s,q*1.18,.29)],.014)
   t=s+a*.307
   for j in range(2):
    yy=q*(1.024+.135*j)
    tube(line,[(t+.084*cos(b),yy+.084*sin(b),.339+.254*b/(8*pi)) for b in seq(0,8*pi,43)],.017,6)
   box(steel2,(t,q*1.079,.32),.239,.351,.066,.021,1,.012)
   box(steel2,(s,q*1.087,.432),.402,.236,.342,.071,1,.023)
   for y,r,d,m in [(1.209,.168,.113,dark),(1.268,.144,.038,steel2),(1.297,.101,.046,steel),(1.33,.069,.032,shut)]:
    disc(m,(s,q*y,.431),1,r,d,22,1,.009)
   for b in seq(0,2*pi,6)[:-1]:disc(line,(s+.117*cos(b),q*1.293,.43+.117*sin(b)),1,.016,.023,6)
 for a in [-1,1]:
  t=x+a*1.25
  part('31_Axle_'+str(2*no+(1 if a<0 else 2)))
  rod(steel2,(t,-1.164,.43),(t,1.164,.43),.113,18)
  for q in [-1,1]:
   p=(t,.761*q,.43)
   lathe(steel,p,1,[(-.088,.318),(-.079,.438),(-.069,.458),(-.053,.455),(-.042,.436),(-.032,.43),(.081,.43),(.089,.415),(.089,.36),(.072,.352),(.039,.31),(.032,.182),(.092,.158),(.098,.126)],48,q,True)
   tor(alloy,(t,q*.848,.43),1,.396,.011)
   disc(shut,(t,q*.468,.43),1,.264,.095,28,1,.025)
   disc(steel,(t,q*.526,.43),1,.238,.036,28,1,.01)
  part('30_Bogie_'+str(no+1))
  rod(steel2,(t-a*.502,-.603,.453),(t-a*.502,.603,.453),.091,18)
  for y in [-.52,-.23,.23,.52]:disc(dark,(t-a*.502,y,.453),1,.126,.031,24)
part('32_Batteries_and_air')
for q in [-1,1]:
 for y,z in [(1.27,.811),(1.304,.842),(1.329,.86)]:rod(steel2,(.686,q*y,z),(23.634,q*y,z),.022,8)
 for x in [6.62,11.04,16.995]:
  rod(steel2,(x-.536,q*1.113,.548),(x+.536,q*1.113,.548),.173,24)
  for p in [-.396,.396]:disc(line,(x+p,q*1.113,.548),0,.18,.047,18)
for i,(x,l) in enumerate(boxes):
 box(dark,(x,0,.627),l,1.787,.524,.034,1,.016)
 for q in [-1,1]:
  y=1.005 if i%2 else 1.065
  box(steel2,(x,q*.97,.57),l-.072,.181,.499,.034,1,.012)
  box(shut,(x,q*1.072,.57),l-.122,.033,.402,.018,1)
  if i in [1,3,5,7]:
   box(dark,(x,q*1.09,.57),l-.204,.017,.341,.016,1)
   for j in range(8):box(steel2,(x,q*1.112,.429+j*.04),l-.25,.026,.017)
  else:
   for p in [-1,1]:
    box(steel2,(x+p*(l-.12)/4,q*1.108,.57),(l-.15)/2,.024,.387,.019,1)
    box(line,(x+p*.106,q*1.127,.63),.081,.03,.032,.009,1)
  for p in [-1,1]:
   box(steel2,(x+p*(l-.25)/2,q*.843,.843),.07,.461,.139,.012)
   disc(steel,(x+p*(l-.19)/2,q*1.12,.409),1,.018,.029,6)
# Automatic centre couplers, multi-pin heads and hanging air hoses
for e in [-1,1]:
 part('33_Coupler_'+('Cab' if e<0 else 'Car'))
 def C(d,y,z):return (e*(d-.134)+(L if e>0 else 0),y,z)
 box(dark,C(-.442,0,.698),.66,.719,.406,.051,0,.023)
 for a,r,h,m in [(-.227,.236,.189,steel2),(.012,.159,.366,shut),(.143,.176,.041,steel),(.211,.139,.234,steel2)]:
  disc(m,C(a,0,.746),0,r,h,24,1,.013)
 box(steel2,C(.315,0,.748),.166,.554,.281,.055,0,.022)
 box(shut,C(.403,0,.748),.037,.586,.302,.041,0,.013)
 disc(dark,C(.424,e*.122,.747),0,.099,.014,20)
 disc(steel,C(.458,-e*.122,.747),0,.079,.086,16,1,.014)
 disc(steel2,C(.503,-e*.122,.747),0,.052,.029,16)
 box(dark,C(.286,0,.48),.235,.533,.187,.037,0,.009)
 box(steel2,C(.417,0,.48),.037,.506,.149,.016,0)
 box(rub,C(.439,0,.48),.018,.433,.106,.011,0)
 for j in range(9):
  for h in [.457,.5]:disc(line,C(.451,.045*(j-4),h),0,.009,.011,8)
 for q in [-1,1]:
  for j in [0,1]:
   tube(rub,[C(d,q*(y+j*.071),z+.065*j) for d,y,z in [(-.42,.562,.729),(-.157,.586,.492),(-.134,.543,.289),(-.057,.444,.237),(.025,.364,.254),(.101,.28,.382),(.166,.173,.46)]],.022)
  for h in [.65,.851]:disc(alloy,C(.428,q*.246,h),0,.022,.018,6)
root=bpy.data.objects.new('Heung Shing | KCR | E44 • 144 • Y01',None);scene.collection.objects.link(root)
root.empty_display_size=.25
root['body_length_m']=L;root['width_m']=3.1;root['height_m']=4.05;root['seats']=seat_count;root['door_centres_m']=doorC
root['axle_stations_m']=axes;root['rail_gauge_m']=1.435;root['study']='KCR 144 standard driving trailer'
for name,(v,f,a,mm) in meshdata.items():
 me=bpy.data.meshes.new(name);me.from_pydata(v,[],f)
 for m in mm:me.materials.append(mats[m])
 me.polygons.foreach_set('material_index',[idx for idx,sm in a])
 me.polygons.foreach_set('use_smooth',[sm for idx,sm in a])
 me.validate();me.update()
 ob=bpy.data.objects.new(name,me);scene.collection.objects.link(ob);ob.parent=root
 pivot=V((0,0,0))
 if name.startswith('Door_'):
  _,side,k,hand=name.split('_');off=1 if hand=='F' else -1
  pivot=V((L/2-doorC[int(k)-1]+.354*off,(1 if side=='L' else -1)*1.51,1.11))
  ob['travel_m']=.705*off
 if name.startswith('31_'):pivot=V((L/2-axes[int(name[-1])-1],0,.43))
 if name.startswith('30_'):pivot=V((L/2-bogies[int(name[-1])-1],0,.62))
 ob.location=pivot;me.transform(Matrix.Translation(-pivot))
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(base/'KCR144_Y01.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(base/'KCR144_Y01.glb'),export_format='GLB',export_yup=True,export_extras=True,export_tangents=False,export_texcoords=False)
print('complete')
