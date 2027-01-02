import json,sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
LAT=TTFont('/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf')
CJK=TTFont('/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc',fontNumber=0)
def word(s,w,h,gap=.06,cjk=False,halved=None):
    f=CJK if cjk else LAT; gs=f.getGlyphSet(); cm=f.getBestCmap(); upm=f['head'].unitsPerEm
    boxes=[]
    for c in s:
        g=gs[cm[ord(c)]]; b=BoundsPen(gs); g.draw(b); boxes.append((g,b.bounds,))
    lo=min(b[1] for _,b in boxes); hi=max(b[3] for _,b in boxes)
    total=sum(b[2]-b[0] for _,b in boxes); free=w-gap*(len(s)-1)*w
    sx=free/total; x=0; out=[]
    for g,b in boxes:
        y0,y1=(b[1],b[3]) if cjk else (lo,hi)
        sy=h/(y1-y0); p=SVGPathPen(gs,ntos=lambda v:('%.3f'%v).rstrip('0').rstrip('.'))
        g.draw(TransformPen(p,(sx,0,0,-sy,x-b[0]*sx,y1*sy))); out.append(p.getCommands()); x+=(b[2]-b[0])*sx+gap*w
    return ''.join(out)
W={'BUS':('BUS',1.575,1.6),'STOP':('STOP',2.0,1.6),'巴士':('巴士',2.08,2.7,.1,True),'站':('站',1.0,2.7,.06,True),
 'SLOW':('SLOW',2.28,2.8),'慢駛':('慢駛',2.08,4.7,.08,True),
 'TAXI':('TAXI',1.9,1.6),'的士':('的士',1.9,1.9,.08,True),
 'LOOK RIGHT':None}
res={k:dict(w=v[1],h=v[2],d=word(*v)) for k,v in W.items() if v}
json.dump(res,open(sys.argv[1],'w'),ensure_ascii=False)
print({k:len(v['d']) for k,v in res.items()})
