"""Compact square terminal (Terminal B) from the existing 12x12 airport art.
Sheared frame (u = x, v = y - k*x): the terminal's long axis is horizontal. We keep the north end
(offices + hall A, u < A) and the south end (office block, u >= B), drop the middle (hall B and the
control tower stay with the main airport), then clip to an exact LxL isometric diamond."""
import sys, json
from PIL import Image, ImageDraw
SRC='Models/airPort/12x12/airport12-01.png'; OUT='airport-parts-draft/'
FEATHER=28
k=34/65.6; OFF=500; W=2048; EX,EY=65.6,34; TILE_V=68
V_BACK=-387                       # the original diamond's back edge in the sheared frame

def build(L, a, b, tag):
    im=Image.open(SRC).convert('RGBA')
    uns=im.transform((W,1000),Image.AFFINE,(1,0,0,k,1,-OFF),resample=Image.BICUBIC)
    v_front=V_BACK+L*TILE_V
    r0,r1=V_BACK-60+OFF, v_front+OFF
    band=uns.crop((0,r0,W,r1)); h=band.height
    out=Image.new('RGBA',(W-(b-a),h),(0,0,0,0))
    out.paste(band.crop((0,0,a,h)),(0,0)); out.paste(band.crop((b,0,W,h)),(a,0))
    F=int(FEATHER)                 # cross-fade the join so the cut is not a straight seam
    if F>0:
        from PIL import ImageChops
        patch=band.crop((b-F,0,b,h)); ramp=Image.new('L',(F,h))
        for x in range(F): ramp.paste(int(255*(x+1)/(F+1)),(x,0,x+1,h))
        patch.putalpha(ImageChops.multiply(patch.getchannel('A'),ramp)); out.alpha_composite(patch,(a-F,0))
    # clip to the LxL parallelogram: left edge = original left edge, width L*65.6, depth L tiles
    mask=Image.new('L',out.size,0); md=ImageDraw.Draw(mask)
    def ul(v): return 1030-(v-V_BACK)*(EX/TILE_V)          # left edge u at row v
    pts=[(ul(V_BACK),V_BACK),(ul(V_BACK)+L*EX,V_BACK),(ul(v_front)+L*EX,v_front),(ul(v_front),v_front)]
    ext=[(x,y-V_BACK+60) for x,y in pts]
    # allow the roofs/tower to rise above the back edge: open the mask upwards
    top=[(ext[0][0],0),(ext[1][0],0)]
    md.polygon([top[0],top[1],ext[1],ext[2],ext[3],ext[0]],fill=255)
    alpha=out.getchannel('A'); from PIL import ImageChops
    out.putalpha(ImageChops.multiply(alpha,mask))
    full=Image.new('RGBA',(out.width,1000)); full.paste(out,(0,r0))
    iso=full.transform((out.width,1400),Image.AFFINE,(1,0,0,-k,1,OFF),resample=Image.BICUBIC)
    bb=iso.getbbox(); sprite=iso.crop(bb)
    # expected ground parallelogram in iso px
    P0=(ul(v_front),v_front+k*ul(v_front))
    g=[P0,(P0[0]+L*EX,P0[1]+L*EY),(P0[0]+L*EX+L*EX,P0[1]+L*EY-L*EY),(P0[0]+L*EX,P0[1]-L*EY)]
    # (P0 is the left/front corner; right corner is P0 + L*(EX,EY) + L*(EX,-EY))
    g=[P0,(P0[0]+L*EX,P0[1]+L*EY),(P0[0]+2*L*EX,P0[1]),(P0[0]+L*EX,P0[1]-L*EY)]
    prev=Image.new('RGBA',iso.size,(40,40,40,255)); prev.alpha_composite(iso)
    ImageDraw.Draw(prev).polygon(g,outline=(255,0,0,255),width=2)
    prev.crop((bb[0]-10,bb[1]-10,bb[2]+10,bb[3]+10)).convert('RGB').save(OUT+f'terminal-{tag}-check.png')
    sprite.save(OUT+f'terminal-{tag}.png')
    return dict(tag=tag,L=L,cut=[a,b],sprite_size=sprite.size,bbox=bb,ground=[(round(x-bb[0],1),round(y-bb[1],1)) for x,y in g])
if __name__=='__main__':
    L=int(sys.argv[1]); a=int(sys.argv[2]); b=int(sys.argv[3])
    print(json.dumps(build(L,a,b,f'compact{L}_{a}_{b}')))
