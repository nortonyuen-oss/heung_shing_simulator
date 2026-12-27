"""Optional. Regenerate the lettering outlines with fontTools and Noto Sans CJK."""
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen
import json
class Draw(BasePen):
 def __init__(self,g):
  BasePen.__init__(self,g); self.shapes=[]
 def _moveTo(self,p):self.shapes.append([p])
 def _lineTo(self,p):self.shapes[-1].append(p)
 def _closePath(self):pass
 def _curveToOne(self,a,b,c):
  s=self.shapes[-1][-1]
  for i in range(1,6):
   t=i/5;u=1-t
   self._lineTo(tuple(u**3*v+3*u*u*t*w+3*u*t*t*x+t**3*y for v,w,x,y in zip(s,a,b,c)))
font=TTFont('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc',fontNumber=4)
g=font.getGlyphSet();cmap=font.getBestCmap()
def lettering(text):
 paths=[];x=0
 for c in text:
  gl=g[cmap[ord(c)]];pen=Draw(g);gl.draw(pen)
  for path in pen.shapes:
   if path[0]==path[-1]:path.pop()
   if len(path)>2:paths.append([(a+x,b) for a,b in path])
  x+=gl.width+47
 X,Y=zip(*(pt for arr in paths for pt in arr))
 return [[(round((a-min(X))/(max(X)-min(X))-.5,6),round((b-min(Y))/(max(Y)-min(Y))-.5,6)) for a,b in arr] for arr in paths]
json.dump({s:lettering(s) for s in ('觀塘','KWUN TONG','0','1','A01','METRO-CAMMELL','1','2','3','4','5','香城地鐵','請勿靠近車門')},open('lettering.json','w'),ensure_ascii=False)

