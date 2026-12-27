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
glass=material('Glass  |  smoked blue','455763',.22,.145,.31)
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
# M stock. Right handed Blender XYZ, +X to leading end, Y to port.
from mathutils.geometry import tessellate_polygon
letters=json.loads(Path('lettering.json').read_text())
def textmesh(m,label,fn,w,h,norm):
 paths=letters[label]
 points=[fn(x*w,z*h) for path in paths for x,z in path]
 tris=[(i,i+1,i+2) for i in range(0,len(points),3)]   # lettering.json holds triangles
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
# Cab corner cheek and front fascia wrap around each other.
F=(-1,0,0)
def face(y,z,d=0):return (inset(z)-d,y,z)
def cabrow(q,z,lo=.70,slim=0):
 r=.149;w=W(z)-slim;c=w-r
 return [(inset(z),q*lo,z),(inset(z),q*c,z)]+[(inset(z)+r*(1-cos(a)),q*(c+r*sin(a)),z) for a in seq(0,pi/2,9)[1:]]+[(.78,q*w,z)]
def fascia(q,levels,m,lo=.7,slim=0):
 grid(m,[cabrow(q,z,lo,slim) for z in levels],(-1,q,0),True)
def paint(z):return stripe if any(a<z<b for a,b in bands) else nosepaint
part('01_Cab_shell')
for q in [-1,1]:
 levels=[.998,1.049,1.10,1.165,1.27,1.28,1.316,1.631,1.68,1.72,1.982]
 for u,v in zip(levels,levels[1:]):fascia(q,[u,v],paint((u+v)/2))
 fascia(q,[1.982,3.27,3.33,3.402],nosepaint,1.39)
 yc,zc,w,h=winds
 glazed(nosepaint,face,min(q*.70,q*1.39),max(q*.70,q*1.39),1.982,3.402,q*yc,zc,w,h,.074,F,.043,0,tint)
 edge(trim,face,q*yc,zc,w+.025,h+.026,.083,-.001,.007)
 # moulded return under windscreen and latch
 tube(body,[face(q*y,z,.002) for y,z in [(.725,2.121),(.733,1.887),(.759,1.853),(1.337,1.853),(1.37,1.886),(1.37,2.114)]],.009)
 for z in [1.928,3.387]:disc(steel,face(q*1.274,z,.009),0,.016,.019,12)
 # bottom fairing, black bumper and paired recessed lamps
 fascia(q,[.54,.59,.865,.939],nosepaint,.673,.026)
 fascia(q,[.939,.99,.998],dark,.672,.023)
 box(dark,(.012,q*1.031,.976),.067,.705,.082,.028,0,.011)
 box(black,(.512,q*.921,.706),.497,1.04,.41,.043,0,.018)
 disc(rub,(.497,q*1.532,.761),1,.072,.045,32)
 disc(steel,(.497,q*1.552,.761),1,.061,.012,32)
 disc(dark,(.497,q*1.562,.761),1,.047,.012,32)
 part('02_Lanterns')
 def low(y,z,d):return (.146-(z-.59)*.377-d,y,z)
 panel(shut,low,1.061*q,.762,.704,.313,.041,.005,F)
 panel(body,low,1.061*q,.762,.666,.286,.031,.012,F)
 edge(trim,low,1.061*q,.762,.66,.283,.031,.012,.009)
 for p in [-1,1]:
  c=q*(1.065+p*.149)
  panel(rub,low,c,.796,.271,.155,.056,.018,F)
  panel(chrome,low,c,.796,.25,.138,.049,.021,F)
  panel(red if p==1 else lamp,low,c,.796,.226,.121,.043,.025,F)
  for j in range(-5,6):
   rod(burg if p==1 else alloy,low(c+.017*j,.748,.026),low(c+.017*j,.843,.026),.0027,6)
  for j in [-1,1]:disc(steel,low(c+j*.137,.893,.016),0,.008,.011,10)
 textmesh(burg,'METRO-CAMMELL',lambda y,z:low(q*1.061+y,.661+z,.019),.579,.044,F)
 part('03_Wipers')
 for y in [1.085,1.132]:
  disc(dark,face(q*y,1.961,.027),0,.028,.059,16)
  rod(black,face(q*y,1.961,.055),face(q*(y-.256),2.55,.081),.012,8)
 tube(steel2,[face(q*.822,2.544,.067),face(q*.786,2.39,.061),face(q*.796,2.167,.045)],.013)
 tube(steel2,[face(q*.822,2.544,.067),face(q*.846,2.728,.061),face(q*.865,2.931,.045)],.013)
 rod(rub,face(q*.79,2.104,.029),face(q*.873,2.984,.029),.016)
 disc(dark,face(q*.830,2.55,.072),0,.023,.044,16)
 part('04_Roller_blinds')
 panel(dark,face,q*yc,3.155,.593,.315,.029,-.025,F)
 panel(paper,face,q*yc,3.161,.527,.239,.02,-.022,F)
 if q==-1:
  for z,label,w,h in [(3.197,'觀塘',.285,.131),(3.089,'KWUN TONG',.393,.048)]:
   textmesh(screen,label,lambda y,t:face(q*yc+y,z+t,-.018),w,h,F)
 else:
  for i,digit in enumerate('001'):
   panel(white,face,q*yc+(i-1)*.166,3.161,.155,.217,.005,-.021,F)
   textmesh(screen,digit,lambda y,t:face(q*yc+(i-1)*.166+y,3.161+t,-.018),.117 if digit=='0' else .094,.169,F)
 part('01_Cab_shell')
# Centre evacuation hatch
part('05_Emergency_ramp')
for b,a in zip([.96,1.045,1.165,1.27,1.28,1.316,1.631,1.68,3.34,3.397],[1.045,1.165,1.27,1.28,1.316,1.631,1.68,3.34,3.397,3.402]):
 plane(dark,face,-.702,.702,b,a,-.012,F)
 if b>=1.045 and a<=3.397:plane(paint((a+b)/2),face,-.692,.692,b,a,.003,F)
for q in [-1,1]:
 tube(shut,[face(q*.696,z,.001) for z in [1.044,1.68,3.34,3.397]],.005)
 box(steel2,(.008,q*.532,1.013),.057,.156,.073,.017,2,.006)
rod(steel,(.008,-.62,1.011),(.008,.62,1.011),.019)
# original red band device in relief
part('06_Roundel')
for q in [-1,1]:
 tube(nosepaint,[face(1.043+.099*cos(a),1.472+q*(.137-.099*sin(a)),.005) for a in seq(0,pi,22)],.016,10)
rod(nosepaint,face(1.043,1.331,.005),face(1.043,1.613,.005),.016)
part('01_Cab_shell')
# Fair the top of the nose into the arched roof.
def crown(y,t):
 m=abs(y)
 z=3.402+t*(Z(y)-3.402)
 d=.149
 x=inset(3.402)+d*(1-sqrt(max(0,1-(max(m-(1.54-d),0)/d)**2)))
 return (x+(.81-x)*(1-cos(t*pi/2))*.84+.16*t*(.81-x),y,z)
lats=sorted(set([-y for y,z in arc if y<1.54]+[y for y,z in arc if y<1.54]+[q*(1.391+.149*sin(t)) for q in [-1,1] for t in seq(0,pi/2,14)]+[q*.694 for q in [-1,1]]))
grid(nosepaint,[[(crown(y,t)[0],y,3.402+sin(t*pi/2)*(Z(y)-3.402)) for y in lats] for t in seq(0,1,18)],(-1,0,1))
for q in [-1,1]:
 pts=[(crown(q*1.54,t)[0],q*1.54,3.402+sin(t*pi/2)*(Z(1.54)-3.402)) for t in seq(0,1,18)]
 poly(nosepaint,pts+[(.81,q*1.54,3.402)],(0,q,0))
 tube(trim,[(crown(q*.699,t)[0],q*.699,3.402+sin(t*pi/2)*(Z(.699)-3.402)) for t in seq(0,1,18)],.006)
for m,s,r,d in [(dark,.321,.119,.149),(steel,.273,.113,.048),(black,.246,.094,.014),(lamp,.238,.074,.02)]:
 disc(m,(s,0,3.567),0,r,d,48,1,.006)
tor(chrome,(.228,0,3.567),0,.078,.005)

# Body sides and sliding pockets. All openings are true holes.
part('09_Footboards')
for q in [-1,1]:
 for level,y in [(.535,1.498),(.861,1.546)]:
  box(steel2,(1.22,q*(y-.068),level),.722,.148,.058,.016,2,.009)
  for j in range(3):box(trim,(1.22,q*(y-.019-.037*j),level+.034),.71,.012,.012)
 for x in [.93,1.51]:
  tube(steel2,[(x,q*1.454,.93),(x,q*1.454,.519),(x,q*1.393,.499),(x,q*1.279,.499)],.023)
part('10_Solebar')
box(steel2,(11.79,0,.932),22.55,2.942,.202,.041,2,.016)
box(floor,(11.659,0,1.058),22.816,3.014,.084,.038,2,.012)
for q in [-1,1]:
 vec=(0,q,0)
 side='L' if q==1 else 'R'
 def S(x,z,d=0):return (x,q*(W(z)+d),z)
 def surf(x0,x1,hlist,m=body,d=0):
  grid(m,[[S(x0,z,d),S(x1,z,d)] for z in hlist],vec,False)
 part('11_Waist_'+side)
 surf(.78,L,[.88,.89,1.042,1.091])
 surf(.78,L,[3.196,3.27,3.33])
 for z,t,m in [(.9,.042,trim),(.951,.009,shut),(1.04,.024,line),(3.21,.022,line),(3.26,.014,shut),(3.302,.027,trim)]:
  surf(.78,L,[z,z+t],m,.003)
 for z in [.912,1.078,3.253,3.321]:rod(alloy,S(.78,z,.005),S(L,z,.005),.007,6)
 for x in [2.175,L-.14]:
  tube(trim,[S(x,z,0) for z in [1.092,1.28,1.72,3.193]],.006)
 # windows between passenger doors
 for i,((x,y),a,b) in enumerate(zip(windows,[2.17]+[d+.708 for d in doorC],[d-.708 for d in doorC]+[L])):
  surf(a,b,[1.09,1.28,1.72]);surf(a,b,[1.09,1.28,1.72],inside,-.133)
  cx=(x+y)/2
  glazed(body,S,a,b,1.72,3.196,cx,2.546,y-x,1.063,.122,vec,.042,0,glass,False)
  for k in [-1,1]:
   for z in [1.287,1.673,3.134]:disc(line,S(cx+k*((b-a)/2-.068),z,.0018),1,.007,.006,8)
  # bevel and return of the reveal to the cabin
  frame(inside,S,cx,2.546,y-x-.041,1.025,.106,-.038,y-x+.032,1.115,.127,-.132,vec,6)
  def I(x,z,d):return S(x,z,d-.132)
  grid(inside,[[I((a+b)/2+j,2.458+k,0) for j,k in rr(b-a,1.476,.0001,6)],[I(cx+j,2.546+k,0) for j,k in rr(y-x+.032,1.115,.127,6)]],(0,-q,0),False,True)
  for z,h,m,d in [(2.824,.044,rub,-.003),(2.823,.027,alloy,.002),(2.85,.011,steel,.001)]:
   plane(m,S,x+.033,y-.033,z-h/2,z+h/2,d,vec)
  for s in [x+.124,y-.124]:
   box(shut,S(s,2.878,-.023),.085,.023,.034,.01,1)
  for z in [1.3,1.74]:rod(trim,S(a+.09,z,-.142),S(b-.09,z,-.142),.013,8)
 part('12_Crew_'+side)
 for a,b in [(.78,.806),(1.644,2.17)]:surf(a,b,[1.091,1.28,1.72,3.196])
 surf(.806,1.644,[1.091,1.28,1.72],body,-.012)
 glazed(body,S,.806,1.644,1.72,3.196,1.22,2.549,.475,1.132,.092,vec,.032,-.012)
 for x in [.79,.813,1.637,1.654]:
  tube(rub,[S(x,z,.002) for z in [1.094,1.28,1.72,3.199]],.009,8)
 for z in [1.106,3.182]:rod(shut,S(.799,z,.007),S(1.646,z,.007),.009)
 for z in [1.238,1.785]:
  panel(shut,S,.898,z,.07,.155,.014,-.007,vec)
  panel(black,S,.898,z,.045,.121,.01,-.004,vec)
  tube(alloy,[S(.91,z-.052,-.003),S(.91,z-.046,.008),S(.91,z+.047,.008),S(.91,z+.052,-.003)],.009)
 for z in [1.38,2.03,2.94]:
  rod(alloy,S(1.635,z-.048,.014),S(1.635,z+.048,.014),.014)
 panel(steel,S,1.907,2.152,.462,2.035,.029,.005,vec)
 panel(dark,S,1.907,2.152,.392,1.984,.013,.008,vec)
 for i in range(35):
  h=1.19+.0564*i
  plane(line,S,1.71,2.105,h-.019,h+.018,.013,vec)
  rod(alloy,S(1.711,h-.019,.015),S(2.105,h-.019,.015),.006,6)
 edge(steel,S,1.907,2.152,.445,2.014,.024,.014,.008)
 # equipment number on the car end
 panel(steel2,S,22.222,1.706,.395,.166,.014,.004,vec)
 textmesh(white,'A01',lambda a,b:S(22.222+q*a,1.706+b,.006),.26,.095,vec)
 for i,x in enumerate(doorC):
  part('13_Sliding_track_'+side)
  for a in [-1,1]:
   t=x+a*.709
   grid(steel,[[S(t,z,d) for d in [-.148,.001]] for z in [1.088,1.28,1.72,3.205]],(-a,0,0),False)
   tube(rub,[S(t,z,0) for z in [1.09,1.28,1.72,3.199]],.015)
   tube(rub,[S(t,z,-.135) for z in [1.09,1.28,1.72,3.199]],.012)
   for z in [1.237,3.032]:
    box(trim,S(t+a*.041,z,.004),.052,.018,.051,.007,1)
  box(steel,(x,q*1.509,1.088),1.505,.181,.032,.01,2)
  for y in [1.444,1.476,1.508,1.54,1.572]:
   box(shut,(x,q*y,1.106),1.432,.006,.004)
  box(dark,(x,q*1.471,3.203),1.527,.164,.064,.012,1)
  box(trim,(x,q*1.552,3.199),1.564,.018,.049,.009,1)
  for b in [-1,1]:disc(red,S(x+.73*b,3.232,.015),1,.019,.026,12)
  for a in [-1,1]:
   part('Door_'+side+'_'+str(i+1)+'_'+('F' if a<0 else 'B'))
   c=x+.354*a
   surf(c-.346,c+.346,[1.115,1.28,1.72],body,-.047)
   surf(c-.346,c+.346,[1.115,1.28,1.72],inside,-.083)
   glazed(body,S,c-.346,c+.346,1.72,3.185,c,2.513,.506,1.115,.081,vec,.038,-.047)
   for y in [-1,1]:
    s=c+y*.345
    grid(rub,[[S(s,z,d) for d in [-.085,-.042]] for z in [1.115,1.28,1.72,3.185]],(y,0,0),False)
    for d in [-.083,-.047]:
     tube(rub,[S(s,z,d) for z in [1.122,1.28,1.72,3.182]],.011 if y==-a else .006,8)
   for z in [1.128,1.159,3.17]:
    plane(line,S,c-.345,c+.345,z-.006,z+.006,-.045,vec)
   for z in [1.13,3.152]:
    for j in [-.29,.29]:disc(steel,S(c+j,z,-.045),1,.006,.006,8)
   # internal warning labels below the door lights
   panel(burg,S,c,1.841,.36,.048,.005,-.086,(0,-q,0))
   textmesh(white,'請勿靠近車門',lambda u,v:S(c-q*u,1.841+v,-.088),.301,.034,(0,-q,0))
# continuous roof and channels with flush ventilation cassettes
part('14_Roll_formed_roof')
curve=[(-y,z) for y,z in arc[:0:-1]]+arc
grid(roof,[[(x,y,z) for y,z in curve] for x in [.809,L]],(0,0,1))
for q in [-1,1]:
 box(nosepaint,(.795,q*1.522,3.364),.03,.036,.076)
 for j,y in enumerate([.757,.82,.922,1.024,1.126,1.228,1.33,1.426,1.509,1.535]):
  if y>1.532:continue
  rod(steel if j%2 else trim,(.822,q*y,Z(y)-.002),(L,q*y,Z(y)-.002),.0125,8)
 for x in [.829,2.17,5.66,7.11,9.855,13.15,16.48,17.51,20.84,22.91]:
  tube(shut,[(x,q*y,z) for y,z in arc],.008)
 for x in [1.334,7.55,15.6,22.13]:
  box(shut,(x,q*.38,3.802),.79,.649,.049,.031,2,.006)
  box(trim,(x,q*.38,3.829),.753,.614,.011,.023)
  for j in [-1,1]:box(steel,(x+.22*j,q*.595,3.839),.11,.041,.013,.01)
for k,p in enumerate(ac):
 part('15_HVAC_'+str(k+1))
 box(steel2,(p,0,3.79),2.914,1.549,.107,.078,2,.018)
 box(roof,(p,0,3.849),2.854,1.499,.069,.071,2,.019)
 for q in [-1,1]:
  x=p+q*.691
  disc(dark,(x,0,3.885),2,.563,.011,48)
  for a in seq(0,2*pi,9)[:-1]:
   def bl(r,t,h):return (x+r*cos(t+a),r*sin(t+a),h)
   poly(steel2,[bl(.091,-.24,3.895),bl(.49,.01,3.895),bl(.509,.36,3.895),bl(.157,.209,3.895)],(0,0,1))
  for i in range(1,9):tor(steel,(x,0,3.899),2,.067*i,.007,40,5)
  tor(alloy,(x,0,3.899),2,.555,.011,56,6)
  for a in seq(0,2*pi,8)[:-1]:rod(trim,(x,0,3.902),(x+.556*cos(a),.556*sin(a),3.902),.008,6)
  disc(steel,(x,0,3.901),2,.094,.018,24)
  for j in range(11):
   box(steel2,(p-.564+.113*j,q*.652,3.884),.079,.111,.007,.009)
  for j in range(13):disc(alloy,(p-1.31+j*.218,q*.702,3.889),2,.012,.015,6)
for x in [5.904,9.114,13.956,17.15]:
 box(line,(x,0,3.806),.632,1.435,.078,.038,2,.019)
 for j in range(12):box(shut,(x-.26+.048*j,0,3.846),.027,1.306,.008)

# Saloon, with a view along the car when looking in through an open pocket door.
part('20_Interior')
box(orange,(12.56,0,3.246),20.992,2.845,.068,.031,2,.01)
box(inside,(1.181,0,3.412),1.782,2.942,.072,.04)
box(inside,(2.118,0,2.174),.118,2.974,2.197,.045,0,.019)
box(trim,(2.192,0,2.139),.044,.773,2.04,.049,0,.011)
box(body,(2.22,0,2.133),.021,.724,1.991,.025,0)
box(steel,(2.245,.273,2.03),.041,.12,.036,.013,0)
box(white,(2.247,0,2.629),.018,.417,.317,.009,0)
textmesh(burg,'香城地鐵',lambda y,z:(2.26,-y,2.671+z),.335,.074,(1,0,0))
for q in [-1,1]:
 box(inside,(12.576,q*1.224,3.128),20.969,.353,.187,.054,0,.023)
 box(white,(12.586,q*1.077,3.085),20.962,.065,.094,.026,0,.012)
 for x in doorC:
  box(white,(x,q*1.026,3.132),1.712,.017,.124,.009,1)
  rod(stripe,(x-.731,q*1.013,3.127),(x+.731,q*1.013,3.127),.009,6)
  for j in range(9):disc(black,(x-.7+j*.175,q*1.012,3.127),1,.018,.01,10)
 for z,y in [(2.918,.762)]:
  rod(chrome,(2.32,q*y,z),(22.903,q*y,z),.021,10)
 for j in range(13):
  x=2.85+1.558*j
  rod(alloy,(x,q*.762,2.918),(x,q*.762,3.217),.018)
  box(line,(x,q*.762,3.193),.129,.092,.038,.022)
 for a,b in [(2.258,3.726)]+[(x+.88,x+3.07) for x in doorC[:4]]+[(21.29,22.932)]:
  part('21_Seats_'+str(q))
  # extruded stainless-steel shell, seams dividing individual seats
  profile=[(.885,1.506),(.878,1.542),(.902,1.572),(.96,1.568),(1.189,1.519),(1.259,1.534),(1.302,1.572),(1.332,1.642),(1.383,1.946),(1.389,1.977),(1.4,1.982)]
  grid(bench,[[(t,q*y,z) for y,z in profile] for t in [a,b]],(0,-q,1))
  box(steel,((a+b)/2,q*1.225,1.332),b-a,.398,.447,.032,0,.011)
  for z in [1.217,1.256,1.295,1.334]:box(shut,((a+b)/2,q*1.021,z),b-a-.11,.019,.019)
  num=5 if b-a>2 else 3
  for j in range(1,num):
   x=a+(b-a)*j/num
   tube(line,[(x,q*y,z) for y,z in profile],.006,5)
  for x in [a,b]:
   # glass partition and arched handrail
   box(body,(x,q*1.128,1.519),.045,.623,.216,.071,0,.012)
   box(glass,(x,q*1.119,2.104),.007,.556,.994,.036,0)
   box(inside,(x,q*1.104,2.633),.039,.605,.059,.016,0)
   tube(chrome,[(x,q*y,z) for y,z in [(.825,1.105),(.825,2.547),(.824,2.697),(.813,2.747),(.782,2.796),(.762,2.84),(.762,2.918)]],.019,10)
   for z in [1.183,2.634]:disc(steel,(x,q*.825,z),2,.027,.052,10)
  part('22_Ball_grips')
  for j in range(num):
   x=a+(j+.5)*(b-a)/num
   box(steel,(x,q*.762,2.919),.034,.058,.064,.012,0)
   rod(rub,(x,q*.762,2.891),(x,q*.762,2.681),.009,6)
   # spherical dangling grips from the first generation
   lathe(black,(x,q*.762,2.646),2,[(.044*sin(t),.044*cos(t)) for t in seq(-1.44,1.44,7)],10,1,True)
   disc(handle,(x,q*.762,2.702),2,.013,.059,8)
part('23_Grab_poles')
for j in range(13):
 x=2.921+1.589*j
 box(white,(x,0,3.194),.109,1.924,.028,.014)
for x in doorC:
 for dx in [-.816,.816]:
  rod(alloy,(x+dx,0,1.1),(x+dx,0,3.206),.024,12)
  for z in [1.138,3.171]:disc(steel,(x+dx,0,z),2,.062,.071,14,1,.009)
  disc(handle,(x+dx,0,2.001),2,.025,.611,12)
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
disc(steel2,(1.241,-.968,1.338),2,.118,.475,16)
box(plastic,(1.241,-.968,1.579),.563,.508,.107,.088,2,.038)
box(plastic,(1.52,-.968,1.86),.104,.518,.689,.054,0,.038,rot=.079)
# inter-car diaphragm
part('25_Headstock')
poly(body,[(L,y,z) for y,z in curve]+[(L,w,z) for z,w in widths[::-1]]+[(L,-w,z) for z,w in widths],(1,0,0))
box(inside,(L-.045,0,2.175),.056,2.871,2.148,.042,0)
box(dark,(L+.052,0,2.169),.104,1.85,2.338,.122,0,.026)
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
box(trim,(L+.242,0,1.091),.229,1.539,.057,.009)
for i in range(7):box(steel2,(L+.161+.03*i,0,1.122),.008,1.46,.009)

# Running gear. Rail contact is on the tyre, not on the flange.
for no,x in enumerate(bogies):
 part('30_Bogie_'+str(no+1))
 box(dark,(x,0,.64),.693,2.11,.292,.059,1,.019)
 for q in [-1,1]:
  box(steel2,(x,q*1.05,.673),3.152,.227,.229,.067,1,.031)
  box(dark,(x,q*1.038,.786),2.854,.261,.049,.022,1)
  for j in range(4):
   disc(rub,(x,q*1.171,.588+.074*j),2,.231,.08,24,1,.023)
  for z in [.533,.868]:disc(steel2,(x,q*1.171,z),2,.249,.042,24,1,.007)
  for a in [-1,1]:
   rod(steel2,(x+.842*a,q*1.184,.354),(x+.381*a,q*1.184,.709),.057)
   rod(alloy,(x+.853*a,q*1.184,.342),(x+.623*a,q*1.184,.523),.033)
   for p,z in [(.842,.354),(.381,.709)]:
    disc(steel,(x+a*p,q*1.207,z),1,.052,.171,12)
    disc(shut,(x+a*p,q*1.301,z),1,.028,.038,6)
   s=x+a*1.1
   tube(steel,[(s+a*.324,q*1.202,.667),(s+a*.326,q*1.279,.384),(s+a*.278,q*1.29,.222),(s+a*.179,q*1.231,.187),(s,q*1.18,.29)],.014)
   t=s+a*.307
   for j in range(2):
    yy=q*(1.038+.142*j)
    tube(line,[(t+.084*cos(b),yy+.084*sin(b),.339+.254*b/(8*pi)) for b in seq(0,8*pi,43)],.017,6)
   box(steel2,(t,q*1.079,.32),.239,.351,.066,.021,1,.012)
   box(steel2,(s,q*1.087,.432),.402,.236,.342,.071,1,.023)
   for y,r,d,m in [(1.209,.168,.113,dark),(1.268,.144,.038,steel2),(1.297,.101,.046,steel),(1.33,.069,.032,shut)]:
    disc(m,(s,q*y,.431),1,r,d,22,1,.009)
   for b in seq(0,2*pi,6)[:-1]:disc(line,(s+.117*cos(b),q*1.293,.43+.117*sin(b)),1,.016,.023,6)
 for a in [-1,1]:
  t=x+a*1.1
  part('31_Axle_'+str(2*no+(1 if a<0 else 2)))
  rod(steel2,(t,-1.164,.43),(t,1.164,.43),.113,18)
  for q in [-1,1]:
   p=(t,.759*q,.43)
   lathe(steel,p,1,[(-.088,.318),(-.079,.438),(-.069,.458),(-.053,.455),(-.042,.436),(-.032,.43),(.081,.43),(.089,.415),(.089,.36),(.072,.352),(.039,.31),(.032,.182),(.092,.158),(.098,.126)],48,q,True)
   tor(alloy,(t,q*.848,.43),1,.396,.011)
   disc(shut,(t,q*.468,.43),1,.264,.095,28,1,.025)
   disc(steel,(t,q*.526,.43),1,.238,.036,28,1,.01)
  part('30_Bogie_'+str(no+1))
  rod(steel2,(t-a*.502,-.603,.453),(t-a*.502,.603,.453),.244,24)
  for y in [-.52,-.23,.23,.52]:disc(dark,(t-a*.502,y,.453),1,.265,.031,24)
part('32_Traction_and_air')
for q in [-1,1]:
 for y,z in [(1.27,.811),(1.304,.842),(1.329,.86)]:rod(steel2,(.686,q*y,z),(22.921,q*y,z),.022,8)
 for x in [6.3,11.2,16.68]:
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
 def C(d,y,z):return (e*d+(L if e>0 else 0),y,z)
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
root=bpy.data.objects.new('Heung Shing | A01-A • White cab • G02',None);scene.collection.objects.link(root)
root.empty_display_size=.25
root['body_length_m']=L;root['width_m']=3.2;root['height_m']=3.91;root['door_centres_m']=doorC
root['axle_stations_m']=axes;root['rail_gauge_m']=1.432;root['study']='A01-A visual study'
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
bpy.ops.wm.save_as_mainfile(filepath=str(base/'A01A_G02.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(base/'A01A_G02.glb'),export_format='GLB',export_yup=True,export_extras=True,export_tangents=False,export_texcoords=False)
print('complete')
