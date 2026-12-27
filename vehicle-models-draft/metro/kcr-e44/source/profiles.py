"""Heung Shing KCR • E44 / 144. Drawing stations in m from the leading face to the trailing body panel.
Run python profiles.py before Blender. SVG and model use this same station table."""
from math import *
import json
from pathlib import Path
base=Path(__file__).resolve().parent
L=23.77
doorC=[4.48,12.08,19.68]
bogies=[3.87,19.90]
axes=[x+t for x in bogies for t in (-1.25,1.25)]
windows=[[2.044,3.463]]+[[d+t-.778,d+t+.778] for d in doorC[:2] for t in [1.92,3.8,5.68]]+[[20.778,22.052],[22.314,23.588]]
baylimits=[[1.736,3.772]]+[[d+a,d+b] for d in doorC[:2] for a,b in [(.708,2.86),(2.86,4.74),(4.74,6.892)]]+[[20.388,22.183],[22.183,L]]
widths=[[.622,1.498],[.829,1.527],[1.069,1.55],[1.72,1.55],[3.27,1.505],[3.35,1.505]]
nose=[[.622,.147],[.702,.105],[.892,.011],[.922,0],[1.52,0],[3.35,.274],[3.445,.297],[3.531,.334],[3.629,.423],[3.713,.596],[3.75,.861]]
arc=[[0,3.75],[.325,3.737],[.653,3.701],[.943,3.641],[1.168,3.578],[1.318,3.522],[1.406,3.481],[1.462,3.437],[1.495,3.397],[1.505,3.35]]
bands=[[1.127,1.286]]
winds=[.959,2.516,.827,1.454]
ac=[3.27,20.08]
boxes=[[1.302,.857],[6.65,1.441],[8.358,1.63],[10.35,2.22],[12.623,2.077],[14.956,2.19],[17.017,1.537],[22.547,1.056]]
prof={k:v for k,v in globals().copy().items() if type(v)==list and k[0]!='_'}
prof['L']=L
(base/'stations.json').write_text(json.dumps(prof,indent=1))
ink='#183044';blue='#006b77';light='#e4e9e9';gl='#c0d5dc';wt='#fff';red='#c73c31'
drawing=['<svg xmlns="http://www.w3.org/2000/svg" width="2000" height="2010" viewBox="0 0 2000 2010"><rect width="2000" height="2010" fill="#fafbf9"/>']
put=drawing.append
def txt(x,y,t,n=20,c=ink,b=500):
 put(f'<text x="{x}" y="{y}" font-family="DejaVu Sans" font-size="{n}" font-weight="{b}" fill="{c}">{t}</text>')
def group(x,y,d=1,s=79):
 put(f'<g transform="translate({x} {y}) scale({s*d} {-s})" stroke="{ink}" fill="none" stroke-linejoin="round" stroke-width=".014">')
def path(p,f='none',close=False,c=ink,w=.014):
 put('<path d="M'+' '.join(f'{x:.4f},{y:.4f}' for x,y in p)+('Z' if close else '')+f'" fill="{f}" stroke="{c}" stroke-width="{w}"/>')
def rect(x,y,w,h,r=0,f='none',c=ink,l=.014):
 put(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{f}" stroke="{c}" stroke-width="{l}"/>')
def disc(x,y,r,f='none'):put(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{f}"/>')
def end():put('</g>')
def label(x,y,t,n,col=ink,d=1):
 put(f'<text transform="translate({x} {y}) scale({d},-1)" text-anchor="middle" font-family="Noto Sans CJK HK,Arial,sans-serif" stroke="none" font-weight="700" font-size="{n}" fill="{col}">{t}</text>')
txt(72,56,'HEUNG SHING     /     ROLLING STOCK                                           E44     /     144',19,blue,700)
txt(70,116,'Kowloon–Canton Railway   /   E44',46,ink,700)
txt(1307,85,'DRIVING TRAILER     •     HONG KONG',24,ink,700)
txt(1307,118,'Form study     /     dimensions in mm     /     Y01',20,blue)
for g in (0,1):
 h=520+392*g
 txt(72,h-334,['01    PORT   /   CAB LEFT','02    STARBOARD   /   CAB RIGHT'][g],17,blue,700)
 group(65 if not g else 65+L*79,h,1-2*g)
 path([(-.4,0),(L+.4,0)],c=blue,w=.009)
 for x in [-.28,L-.03]:rect(x,.622,.36,.208,.026,light)
 for x,l in boxes:
  rect(x-l/2,.266,l,.685,.045,light)
  for i in range(5):rect(x-l*.36,.392+.068*i,l*.72,.023,.01,wt)
 for x in bogies:
  for p in [x-1.25,x+1.25]:
   for r,f in [(.43,light),(.365,wt),(.30,light),(.146,wt)]:disc(p,.43,r,f)
  rect(x-1.69,.53,3.38,.26,.048,light)
  for p in [x-1.25,x+1.25]:
   rect(p-.196,.275,.392,.362,.045,light);disc(p,.43,.131,wt);disc(p,.43,.073,light)
  for i in range(4):rect(x-.23,.56+i*.068,.46,.061,.03,gl)
 path([(s,z) for z,s in nose]+[(L,3.75),(L,.858),(.87,.858),(.87,.622)],wt,True)
 rect(.87,3.292,L-.87,.45,.038,light)
 for x in ac:
  path([(x-1.68,3.75),(x-1.429,3.995),(x-1.28,4.032),(x+1.28,4.032),(x+1.429,3.995),(x+1.68,3.75)],light,True)
  for i in range(28):rect(x-1.18+i*.088,3.802,.036,.153,.006,ink)
 for z in [.921,1.066,3.181,3.283,3.55]:path([(.87,z),(L,z)],w=.01)
 path([(s,z) for z,s in nose[:-1]]+[(.87,3.75),(.87,.622)],'#ffd16a',True)
 for z,t in bands:rect(0,z,.87,t-z,0,ink,ink)
 rect(.893,1.079,.827,2.098,.014,wt)
 rect(1.059,1.889,.49,1.13,.069,gl,ink,.029)
 rect(.87,1.154,1.23,.156,0,red,red)
 for j in range(3):rect(2.12+.143*j,1.226+.073*j,.103,.178,0,red,red)
 rect(2.57,1.451,L-2.57,.171,0,red,red)
 for x,y in windows:
  rect(x,1.878,y-x,1.093,.135,gl,ink,.034)
 for x in doorC:
  rect(x-.739,1.069,1.478,2.087,.009,'none',ink,.031)
  for t in (-1,1):rect(x+t*.354-.248,1.882,.496,1.087,.086,gl,ink,.034)
  path([(x,1.069),(x,3.156)],w=.027)
 for x in [.87,1.736,L-.084]:path([(x,.92),(x,3.29)])
 label(.483,1.004,'144',.124,ink,1-2*g)
 label(23.383,1.265,'144',.124,ink,1-2*g)
 for i,x in enumerate(doorC):
  for u in [x-.706,x+.706]:path([(u,1.064),(u,3.141)],w=.011)
  for z in [1.069,1.114,3.15]:path([(x-.698,z),(x+.698,z)],w=.01)
 for x in [0,L,*axes]:path([(x,.23),(x,-.16)],c=blue,w=.009)
 path([(0,-.11),(L,-.11)],c=blue,w=.01)
 end()
 txt(925,h+32,'23 770',17,blue,700)
for g in (0,1):
 x=295+488*g
 txt(x-205,991,['03    DRIVING END','04    GANGWAY END'][g],17,blue,700)
 group(x,1492,1,118)
 for q in (-1,1):
  rect(q*.76-.065,0,.13,.84,.023,ink);rect(q*1.071-.117,.24,.234,.64,.035,light)
 rect(-1.39,.37,2.78,.53,.064,gl)
 path([(-1.7,0),(1.7,0)],c=blue,w=.009)
 path([(-w,z) for z,w in widths]+[(-w,z) for w,z in arc[::-1]]+arc+[(w,z) for z,w in widths[::-1]],wt,True)
 if not g:
  path([(-w,z) for z,w in widths]+[(-w,z) for w,z in arc[::-1]]+arc+[(w,z) for z,w in widths[::-1]],'#ffda77',True)
  for y,z in bands:rect(-1.55,y,3.1,z-y,0,ink,ink)
  rect(-.38,1.069,.76,2.648,.01,ink)
  rect(-.347,1.091,.694,2.064,.006,'#374a58')
  rect(-.315,3.415,.262,.212,.039,red)
  rect(.053,3.415,.262,.212,.039,gl)
  rect(-.474,1.02,.948,.065,.011,gl)
  for q in [-1,1]:
   yy,z,w,h=winds
   rect(q*yy-w/2,z-h/2,w,h,.079,gl,ink,.042)
   if q<0:rect(q*yy-w/2+.033,2.91,w-.066,.286,.019,ink)
   path([(q*.913,1.722),(q*.713,2.49)],w=.025)
   path([(q*.72,2.033),(q*.677,2.879)],w=.023)
   rect(q*.468-.018,1.73,.036,1.155,.012,wt)
   rect(q*.946-.176,1.065,.352,.286,.056,gl)
   disc(q*.946,1.206,.101,ink);disc(q*.946,1.206,.076,wt)
   rect(q*.598-.06,1.16,.12,.18,.03,ink)
  label(-.965,3.105,'Kowloon',.092,wt)
  label(-.965,2.934,'九龍',.168,wt)
  label(-1.132,1.889,'28',.179)
  label(-.936,.953,'E44',.104)
  label(.941,.953,'Metro-Cammell',.091)
  label(0,2.979,'KCR',.071,wt)
  path([(-1.244,1.254),(-1.247,.832),(-1.144,.689),(-.993,.572),(-.787,.581),(-.601,.784),(-.601,1.255)],w=.033)
 else:
  for i in range(5):rect(-.942+.032*i,.963+.025*i,1.884-.064*i,2.391-.05*i,.18,gl)
  rect(-.771,1.103,1.542,2.061,.096,light)
  for q in (-1,1):
   rect(q*.33-.235,1.83,.47,1.065,.06,gl);disc(q*1.263,3.138,.069,red)
  path([(0,1.11),(0,3.16)])
 rect(-.32,.46,.64,.512,.056,gl);rect(-.27,.573,.54,.302,.042,light);disc(.12,.738,.074,ink)
 end()
txt(1060,991,'05    ROOF PLAN    /    CAB AT LEFT',17,blue,700)
group(1060,1100,1,36.7)
rect(.04,-1.55,L-.04,3.1,.21,wt)
for q in [-1,1]:
 for y in [.83,1,1.17,1.36,1.47]:path([(.82,q*y),(L,q*y)])
for x in ac:
 rect(x-1.659,-.915,3.318,1.83,.092,light)
 for i in [-.692,.692]:
  disc(x+i,0,.55,gl)
  for j in range(1,6):disc(x+i,0,.081*j)
end()
txt(1060,1243,'SETTING OUT',17,blue,700)
for i,(k,v) in enumerate([('Body envelope','23 770 × 3 100 × 3 750  (shell)'),('Rail gauge   /   floor','1 435   /   1 067'),('Door centres from nose','4 480   ·   12 080   ·   19 680'),('Bogie centres from nose','3 870   ·   19 900'),('Passenger access','3 pairs per side   /   1 400 nominal opening')]):
 txt(1060,1285+38*i,k,18);txt(1365,1285+38*i,v,18,ink,700)
txt(1060,1510,'Model dimensions include estimates. This is a visual reconstruction.',17,blue)
txt(72,1596,'06    STANDARD CLASS    /    SEATING STUDY',18,blue,700)
txt(1357,1596,'88 SEATS     /     THREE DOORWAYS PER SIDE',18,blue,700)
group(65,1782,1,79)
rect(.025,-1.55,L-.025,3.1,.173,wt)
rect(.03,-1.54,1.711,3.08,.132,'#ffda77')
for q in [-1,1]:
 rect(.286,q*.927-.413,.409,.826,.06,ink)
 rect(.979,q*.917-.277,.433,.554,.091,'#526a73')
 rect(1.354,q*.984-.267,.087,.533,.035,ink)
 for x,y in windows:rect(x,q*1.49-.032,y-x,.064,.03,gl)
 for x in doorC:
  rect(x-.703,q*1.504-.058,1.406,.116,0,red,red)
  for u in [x-.886,x+.886]:rect(u-.029,q*.926-.464,.058,.928,.026,ink)
  v=q*.887
  path([(x,q*1.352),(x,v)],w=.031,c=red)
  path([(x-.082,v+.087*q),(x,v),(x+.082,v+.087*q)],w=.029,c=red)
 path([(1.759,q*.432),(1.759,q*1.538)],w=.039)
label(.91,-.06,'CAB',.184)
for i,(l,r) in enumerate(windows):
 mid=(l+r)/2
 for a in [-1,1]:
  x=mid-a*(.668 if i in [0,7,8] else .787)
  for q in [-1,1]:
   n=2 if q==-1 or (i==0 and a==1) or (i==8 and a==-1) else 3
   for j in range(n):
    y=q*(1.18-j*.429)
    rect(min(x,x+.462*a),y-.198,.462,.396,.048,'#f4a259',ink,.012)
    rect(x-.035,y-.198,.07,.396,.02,'#ad541e',ink,.009)
    path([(x+.353*a,y-.157),(x+.353*a,y+.157)],c='#ad541e',w=.01)
for x in doorC:
 label(x,-.08,'D'+str(1+doorC.index(x)),.195,ink)
end()
txt(72,1971,'The seating plan follows this 3D model. Door and seat positions are estimates.',17,blue)
txt(1590,1971,'KCR    /    E44    /    144    •    Y01',18,ink,700)
put('</svg>')
(base/'KCR144_Lines.svg').write_text(chr(10).join(drawing))

