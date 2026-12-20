"""Terminal annex sprite from the existing 12x12 airport art.
Works in the sheared frame (u = x, v = y - k*x) where the terminal's long axis is horizontal.
The annex ground is the original diamond's strip v in [-387, -47] (5 tiles deep): it keeps the
original left/back/right diamond edges, so the result is a clean parallelogram footprint.
Extra gate bays are inserted at the facade post u=U0; their landside rows (above the roof) come
from a tower-free patch so the control tower is NOT duplicated."""
import json, sys
from PIL import Image, ImageDraw
SRC='Models/airPort/12x12/airport12-01.png'
OUT='airport-parts-draft/'
TW=1574/12; TH=817/12            # painted tile size of the 12x12 art (2.0:1.04, see scaleYMultiplier)
k=34/65.6; OFF=500; W=2048
U0,U1=1160,1247; PITCH=U1-U0     # one gate bay, post to post
V_BACK,V_FRONT=-440,-47          # rows kept (v); the diamond's back edge is v=-387
V_PATCH_BOTTOM=-246              # rows above this are landside only (tower base is at about -247)
PATCH_U=(1345,1345+PITCH)        # tower-free landside patch

def shear(im):   return im.transform((W,1000),Image.AFFINE,(1,0,0,k,1,-OFF),resample=Image.BICUBIC)
def unshear(b,w):return b.transform((w,1400),Image.AFFINE,(1,0,0,-k,1,OFF),resample=Image.BICUBIC)

def build(n_bays):
    im=Image.open(SRC).convert('RGBA'); uns=shear(im)
    r0,r1=V_BACK+OFF,V_FRONT+OFF
    band=uns.crop((0,r0,W,r1)); h=band.height
    mod=band.crop((U0,0,U1,h))
    patch=band.crop((PATCH_U[0],0,PATCH_U[1],V_PATCH_BOTTOM+OFF-r0)).copy()
    mod.alpha_composite(Image.new('RGBA',(1,1)))  # no-op, keeps mode
    # feathered replacement of the landside rows
    ph=patch.height; feather=8
    mask=Image.new('L',(PITCH,ph),255); md=ImageDraw.Draw(mask)
    for i in range(feather): md.line([(0,ph-1-i),(PITCH,ph-1-i)],fill=int(255*i/feather))
    top=mod.crop((0,0,PITCH,ph)); top.paste(patch,(0,0),mask); 
    base=mod.crop((0,0,PITCH,ph)); mod.paste(Image.alpha_composite(Image.new('RGBA',base.size,(0,0,0,0)),top),(0,0))
    out=Image.new('RGBA',(W+PITCH*n_bays,h),(0,0,0,0)); out.paste(band.crop((0,0,U0,h)),(0,0))
    for i in range(n_bays): out.alpha_composite(mod,(U0+PITCH*i,0))
    out.alpha_composite(band.crop((U0,0,W,h)),(U0+PITCH*n_bays,0))
    # soften the repeat seams of the landside rows: cross-fade a slightly wider copy of the patch
    F=24; ph=patch.height
    wide=band.crop((PATCH_U[0]-F,0,PATCH_U[1]+F,ph))
    ramp=Image.new('L',(wide.width,ph),255); rd=ImageDraw.Draw(ramp)
    for i in range(F):
        a=int(255*(i+1)/(F+1)); rd.line([(i,0),(i,ph)],fill=a); rd.line([(wide.width-1-i,0),(wide.width-1-i,ph)],fill=a)
    vfade=Image.new('L',(1,ph),255)
    for y in range(ph-8,ph): vfade.putpixel((0,y),int(255*(ph-1-y)/8))
    ramp=Image.composite(ramp,Image.new('L',ramp.size,0),Image.new('L',ramp.size,255))
    from PIL import ImageChops
    ramp=ImageChops.multiply(ramp,vfade.resize(ramp.size))
    wa=wide.getchannel('A'); wide.putalpha(ImageChops.multiply(wa,ramp))
    for i in range(1,n_bays):      # interior boundaries only
        out.alpha_composite(wide,(U0+PITCH*i-F,0))
    full=Image.new('RGBA',(out.width,1000)); full.paste(out,(0,r0))
    iso=unshear(full,out.width)
    return iso

def main(n):
    iso=build(n); bb=iso.getbbox(); sprite=iso.crop(bb)
    L=12+PITCH*n/ (65.6)          # tiles along the long axis
    # expected ground parallelogram (iso px, original-image coordinates)
    u_left=1030-(V_FRONT+387)*(65.6/68)
    P0=(u_left,V_FRONT+k*u_left)
    ex,ey=65.6,34
    D=(387+V_FRONT*-1-0)/68 if False else (-V_FRONT*-1+(-387)*-1)/68
    D=(-V_FRONT*-1)  # placeholder
    D=(abs(-387)-abs(V_FRONT))/68
    pts=[P0,(P0[0]+L*ex,P0[1]+L*ey),(P0[0]+L*ex+D*ex,P0[1]+L*ey-D*ey),(P0[0]+D*ex,P0[1]-D*ey)]
    prev=Image.new('RGBA',iso.size,(40,40,40,255)); prev.alpha_composite(iso)
    ImageDraw.Draw(prev).polygon(pts,outline=(255,0,0,255),width=3)
    prev.crop((bb[0]-20,bb[1]-20,bb[2]+20,bb[3]+20)).convert('RGB').save(OUT+f'terminal-annex-{n}bays-check.png')
    sprite.save(OUT+f'terminal-annex-{n}bays.png')
    info=dict(extra_bays=n,gates=8+n,footprint_long_tiles=round(L,2),footprint_deep_tiles=round(D,2),
      sprite_size=sprite.size,bbox_in_canvas=bb,ground_corners_px=[(round(x-bb[0],1),round(y-bb[1],1)) for x,y in pts])
    print(json.dumps(info,ensure_ascii=False)); return info
if __name__=='__main__':
    json.dump([main(n) for n in (1,3)],open(OUT+'terminal-annex-info.json','w'),indent=1)
