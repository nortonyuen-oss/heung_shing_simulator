# Terminal extension test: straighten the isometric axis (vertical shear k=34/65.6), repeat one
# gate bay (post to post, u 1160-1247 in the sheared frame), then shear back.
from PIL import Image
SRC='Models/airPort/12x12/airport12-01.png'
im=Image.open(SRC).convert('RGBA'); k=34/65.6; W=2048; OFF=400; R0,R1=150,330; U0,U1=1160,1247
uns=im.transform((W,800),Image.AFFINE,(1,0,0,k,1,-OFF),resample=Image.BICUBIC)
band=uns.crop((0,R0,W,R1)); mod=band.crop((U0,0,U1,band.height)); pitch=U1-U0
def extend(n):
    out=Image.new('RGBA',(W+pitch*n,band.height),(0,0,0,0)); out.paste(band.crop((0,0,U1,band.height)),(0,0))
    for i in range(n): out.alpha_composite(mod,(U1+pitch*i,0))
    out.alpha_composite(band.crop((U1,0,W,band.height)),(U1+pitch*n,0)); return out
def reshear(b):
    full=Image.new('RGBA',(b.width,800)); full.paste(b,(0,R0))
    return full.transform((b.width,1100),Image.AFFINE,(1,0,0,-k,1,OFF),resample=Image.BICUBIC)
if __name__=='__main__':
    for n in (0,1,2,3): reshear(extend(n)).save(f'airport-parts-draft/terminal-ext{n}.png')
