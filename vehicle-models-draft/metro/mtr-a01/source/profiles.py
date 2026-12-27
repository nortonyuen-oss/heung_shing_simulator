"""Heung Shing A01-A. Drawing stations in m from the leading face to the trailing body panel.
Run python profiles.py before Blender. SVG and model use this same station table."""
from math import *
import json
from pathlib import Path
base=Path(__file__).resolve().parent
L=23.08
doorC=[4.59,8.54,12.49,16.44,20.39]
bogies=[3.925,19.155]
axes=[x+t for x in bogies for t in (-1.1,1.1)]
windows=[[2.43,3.50]]+[[x+1.115,x+2.835] for x in doorC[:4]]+[[21.51,22.71]]
# (height, width to side) and (height, nose inset)
widths=[[.81,1.539],[.89,1.553],[1.1,1.583],[1.28,1.6],[1.72,1.6],[3.27,1.54],[3.33,1.54]]
nose=[[.54,.19],[.59,.146],[.94,.014],[.99,0],[1.68,0],[3.34,.245],[3.49,.28],[3.58,.319],[3.65,.368],[3.70,.438],[3.74,.535],[3.77,.68],[3.805,.82]]
arc=[[0,3.805],[.29,3.80],[.66,3.779],[.96,3.735],[1.175,3.681],[1.335,3.626],[1.427,3.583],[1.488,3.53],[1.525,3.46],[1.54,3.374],[1.54,3.33]]
bands=[[1.165,1.27],[1.316,1.631]]
winds=[1.045,2.678,.638,1.335]
ac=[3.92,11.54,19.16]
boxes=[[1.204,.94],[6.58,1.76],[8.42,1.73],[10.5,2.29],[12.88,2.15],[15.15,2.16],[16.94,1.18],[21.97,1.16]]
prof={k:v for k,v in globals().copy().items() if type(v)==list and k[0]!='_'}
prof['L']=L
(base/'stations.json').write_text(json.dumps(prof,indent=1))
ink='#183044';blue='#006b77';light='#e4e9e9';gl='#c0d5dc';wt='#fff';red='#c73c31'
a=['<svg xmlns="http://www.w3.org/2000/svg" width="2000" height="1550" viewBox="0 0 2000 1550"><rect width="2000" height="1550" fill="#fafbf9"/>']
put=a.append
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
txt(72,56,'HEUNG SHING     /     ROLLING STOCK                                           A01 – A     /     01',19,blue,700)
txt(70,116,'Metro-Cammell   /   White cab',46,ink,700)
txt(1307,85,'DRIVING MOTOR CAR     •     HONG KONG',24,ink,700)
txt(1307,118,'Form study     /     dimensions in mm     /     G02',20,blue)
for g in (0,1):
 h=520+392*g
 txt(72,h-334,['01    PORT   /   CAB LEFT','02    STARBOARD   /   CAB RIGHT'][g],17,blue,700)
 group(88 if not g else 88+L*79,h,1-2*g)
 path([(-.4,0),(L+.4,0)],c=blue,w=.009)
 for x in [-.28,L-.03]:rect(x,.622,.36,.208,.026,light)
 for x,l in boxes:
  rect(x-l/2,.266,l,.685,.045,light)
  for i in range(5):rect(x-l*.36,.392+.068*i,l*.72,.023,.01,wt)
 for x in bogies:
  for p in [x-1.1,x+1.1]:
   for r,f in [(.43,light),(.365,wt),(.30,light),(.146,wt)]:disc(p,.43,r,f)
  rect(x-1.69,.53,3.38,.26,.048,light)
  for p in [x-1.1,x+1.1]:
   rect(p-.196,.275,.392,.362,.045,light);disc(p,.43,.131,wt);disc(p,.43,.073,light)
  for i in range(4):rect(x-.23,.56+i*.068,.46,.061,.03,gl)
 path([(s,z) for z,s in nose]+[(L,3.805),(L,.88),(.63,.88),(.63,.54)],wt,True)
 rect(.82,3.33,L-.82,.47,.042,light)
 for x in ac:
  rect(x-1.44,3.75,2.88,.16,.049,light)
  for i in range(16):rect(x-.75+i*.095,3.78,.035,.097,.009,ink)
 for z in [.99,1.1,3.23,3.295,3.49,3.62]:path([(.79,z),(L,z)],w=.01)
 for z,t in bands:rect(0,z,.78,t-z,0,red,red)
 rect(.79,1.085,.863,2.188,.053,wt);rect(.978,1.984,.472,1.136,.088,gl)
 rect(1.69,1.11,.46,2.16,.016,light)
 for i in range(23):path([(1.74,1.19+.089*i),(2.1,1.19+.089*i)],w=.019)
 for x,y in windows:
  rect(x,2.015,y-x,1.063,.113,gl,ink,.043)
  path([(x,2.824),(y,2.824)],w=.044)
 for x in doorC:
  rect(x-.748,1.09,1.496,2.105,.015,light)
  for t in (-1,1):
   rect(x+t*.354-.252,1.96,.504,1.115,.088,gl,ink,.038)
  path([(x,1.09),(x,3.183)],w=.039)
  for z in [1.13,3.166]:path([(x-.7,z),(x+.7,z)],w=.011)
 for x in [.78,2.186,L-.19]:path([(x,.92),(x,3.38)])
 for x in [0,L,*axes]:path([(x,.23),(x,-.16)],c=blue,w=.009)
 path([(0,-.11),(L,-.11)],c=blue,w=.01)
 end()
 txt(925,h+32,'23 080',17,blue,700)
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
  for y,z in bands:rect(-1.59,y,3.18,z-y,0,red,red)
  for q in (-1,1):
   yy,z,w,h=winds
   rect(q*yy-w/2,z-h/2,w,h,.07,gl,ink,.031)
   rect(q*yy-w/2+.023,3.042,w-.046,.267,.036,ink)
   path([(q*1.093,1.94),(q*.817,2.61)],w=.026)
   path([(q*.768,2.24),(q*.856,2.958)],w=.022)
   rect(q*1.11-.425,.54,.85,.44,.056,light);rect(q*1.06-.328,.603,.656,.286,.025,wt)
   for r in (-1,1):rect(q*(1.063+.14*r)-.116,.693,.232,.136,.043,red if r==1 else gl)
  rect(-.696,1.051,1.392,2.303,.046);disc(0,3.541,.113,gl);disc(0,3.541,.084,wt)
 else:
  for i in range(5):rect(-.942+.032*i,.963+.025*i,1.884-.064*i,2.391-.05*i,.18,gl)
  rect(-.771,1.103,1.542,2.061,.096,light)
  for q in (-1,1):
   rect(q*.33-.235,1.83,.47,1.065,.06,gl);disc(q*1.263,3.138,.069,red)
  path([(0,1.11),(0,3.16)])
 rect(-.32,.46,.64,.512,.056,gl);rect(-.27,.573,.54,.302,.042,light);disc(.12,.738,.074,ink)
 end()
txt(1060,991,'05    ROOF PLAN    /    CAB AT LEFT',17,blue,700)
group(1060,1100,1,37.6)
rect(.04,-1.6,L-.04,3.2,.21,wt)
for q in [-1,1]:
 for y in [.83,1,1.17,1.36,1.47]:path([(.82,q*y),(L,q*y)])
for x in ac:
 rect(x-1.44,-.747,2.88,1.494,.092,light)
 for i in [-.692,.692]:
  disc(x+i,0,.55,gl)
  for j in range(1,6):disc(x+i,0,.081*j)
end()
txt(1060,1243,'SETTING OUT',17,blue,700)
for i,(k,v) in enumerate([('Body envelope','23 080 × 3 200 × 3 910'),('Rail gauge   /   floor','1 432   /   1 100'),('Door centres from nose','4 590   ·   8 540   ·   12 490   ·   16 440   ·   20 390'),('Bogie centres from nose','3 925   ·   19 155'),('Passenger access','5 pairs per side   /   1 400 nominal opening')]):
 txt(1060,1285+38*i,k,18);txt(1365,1285+38*i,v,18,ink,700)
txt(1060,1510,'Model dimensions include estimates. This is a visual reconstruction.',17,blue)
put('</svg>')
(base/'A01A_Lines.svg').write_text(chr(10).join(a))

