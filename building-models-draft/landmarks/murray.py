from kit import *
S=1.2                      # people against the columns: one unit of the solution is about 1.2 m
bl,be=3.06*S,2.66*S;L,W=17*bl,6*be;z1,z2,z3,z4,z5=[q*S for q in(2.97,5.52,6.72,9.32,11.33)];HR=14.71*S;HI=7.9*S;ST=.6*S
PAINT={'stone':((.64,.595,.52),.8),'stone2':((.58,.535,.465),.85),'joint':((.36,.33,.28),.9),'inner':((.72,.70,.66),.8),'roof':((.15,.085,.065),.8),'rib':((.235,.14,.105),.8),'ridge':((.42,.36,.30),.8),'glass':((.035,.045,.055),.08),'curtain glass':((.50,.50,.48),.25),'red':((.13,.028,.022),.5),'iron':((.022,.022,.026),.5),'dark':((.05,.045,.04),.9),'pave':((.42,.41,.38),.85),'pave2':((.27,.27,.26),.85),'step':((.55,.53,.48),.85)}
def build(ribs=True):
    b=B();y0=lambda i:-ST if 7<=i<10 else 0.
    def col(x,y,za,zb,ion):
        r=.235 if ion else .27;h=zb-za
        b.box('stone',x-.33,x+.33,y-.33,y+.33,za,za+.10)
        b.lathe('stone',x,y,[(r*1.22,za+.10),(r*1.22,za+.18),(r,za+.24),(r*.99,za+h*.4),(r*.84,zb-.30)],12)
        if ion:
            b.box('stone',x-.34,x+.34,y-.27,y+.27,zb-.24,zb-.09)
            for s in(-1,1):
                for dy in(-.28,.18): b.ext('stone',F((x+s*.29,y+dy,zb-.20),(1,0,0)),disc(0,0,.115,10),-.10,0)
        else: b.lathe('stone',x,y,[(r*.84,zb-.30),(r*1.3,zb-.16)],12);b.box('stone',x-.34,x+.34,y-.34,y+.34,zb-.16,zb-.05)
        b.box('stone',x-.31,x+.31,y-.31,y+.31,zb-.09,zb)
    def rail(f,a0,a1,z):
        b.fbox('iron',f,a0,a1,z+1.02,z+1.10,-.05,.05);b.fbox('iron',f,a0,a1,z+.10,z+.16,-.03,.03);b.fbox('iron',f,a0,a1,z+.80,z+.84,-.02,.02)
        n=3;w=(a1-a0)/n
        for k in range(n):
            x=a0+k*w;b.fbox('iron',f,x-.025,x+.025,z+.1,z+1.05,-.03,.03)
            for p,q in(((x,z+.13),(x+w,z+.82)),((x,z+.82),(x+w,z+.13))):
                d=.03;b.ext('iron',f,[(p[0],p[1]-d),(q[0],q[1]-d),(q[0],q[1]+d),(p[0],p[1]+d)],-.015,.015)
    def bays():
        """frames of every side: (frame, number of bays, bay width, tag)"""
        yield F((0,0,0),(1,0,0)),17,bl,'S';yield F((L,0,0),(0,1,0)),6,be,'E';yield F((L,W,0),(-1,0,0)),17,bl,'N';yield F((0,W,0),(0,-1,0)),6,be,'W'
    for f,n,w,tag in bays():
        runs=[(0,7,0.),(7,10,ST),(10,17,0.)] if tag in 'SN' else [(0,6,0.)]
        for i0,i1,c in runs:
            a0,a1=i0*w,i1*w;ea=.36 if i0==0 else 0;eb=.36 if i1==n else 0
            if c: ea=eb=.0
            # ground storey: coursed granite, one square-headed owaterfrontg a bay
            H=[]
            for i in range(i0,i1):
                x=(i+.5)*w;door=i%2==0 if tag!='S' else True;H.append((rect(x-.66,x+.66,.28 if door else .95,2.62),.55,'dark'))
            b.wall('stone',f,rect(a0-ea,a1+eb,0,z1-.22),H,c+.36)
            for i in range(i0,i1):
                x=(i+.5)*w;b.fbox('glass',f,x-.60,x+.60,.35,2.55,c-.16,c-.12);b.fbox('dark',f,x-.03,x+.03,.3,2.6,c-.12,c-.08)
                if tag=='S' and not 5<=i<12: b.fbox('step',f,x-.95,x+.95,0,.14,c+.36,c+1.0);b.fbox('step',f,x-.85,x+.85,.14,.28,c+.36,c+.7)
            for k in range(1,7):
                z=k*.47
                segs=[];x=a0-ea
                for i in range(i0,i1):
                    q=(i+.5)*w
                    if .28<z<2.62: segs.append((x,q-.66));x=q+.66
                segs.append((x,a1+eb))
                for p,q in segs: b.fbox('joint',f,p,q,z-.018,z+.018,c+.36,c+.368)
            b.fbox('stone',f,a0-ea-.08*(ea>0),a1+eb+.08*(eb>0),z1-.22,z1,c-.3,c+.46)
            # the two entablatures and the cornice
            for zb,zt,top in((z2,z3,0),(z4,z5,1)):
                h=zt-zb
                b.fbox('stone',f,a0-ea,a1+eb,zb,zt-.18,c-.34,c+.30);b.fbox('stone2',f,a0-ea,a1+eb,zb+h*.28,zb+h*.28+.07,c+.3,c+.36)
                b.fbox('stone',f,a0-ea-.1*(ea>0),a1+eb+.1*(eb>0),zt-.20,zt,c-.3,c+(.46 if not top else .62))
                if top:
                    b.fbox('stone',f,a0-ea-.2*(ea>0),a1+eb+.2*(eb>0),zt-.62,zt-.48,c-.3,c+.50)
                    for zz in(zb+1.0,zb+1.42): b.fbox('joint',f,a0-ea,a1+eb,zz,zz+.025,c+.3,c+.306)
            if c:   # the break forward: returns
                for a in(a0,a1):
                    for zb,zt in((0,z1),(z2,z3),(z4,z5)): b.fbox('stone',f,a-.3,a+.3,zb,zt-.02,0,c+.3)
            for za,zb in((z1,z2),(z3,z4)):
                up=za>5
                for i in range(i0,i1+1):
                    if not c and ((i==7 and i0==0 and n==17) or (i==10 and i0==10)): pass
                    if i==i0 and i0==0 and tag in 'EW': continue
                    if i==n and tag in 'EW': continue
                    p=f(i*w,0,c);col(p[0],p[1],za,zb,up)
                for i in range(i0,i1): rail(F(f(0,0,c),f.u),i*w+.24,(i+1)*w-.24,za)
                for i in range(i0,i1):
                    x=(i+.5)*w;glz=tag=='E' or (tag=='S' and i>=11) or (tag=='N' and i<6)
                    if glz:      # glazed in behind the columns, dark red joinery
                        g=w/2-.02;b.face('red',F(f(0,0,c-.55),f.u),[rect(x-g,x+g,za,zb)]+[rect(x+d-.36,x+d+.36,za+.95,zb-.72) for d in(-.86,0,.86)],0);b.face('curtain glass',F(f(0,0,c-.62),f.u),[rect(x-g,x+g,za+.9,zb-.7)],0)
                        for d in(-g,-.43,.43,g-.06): b.fbox('red',f,x+d,x+d+.06,za,zb,c-.55,c-.48)
                        b.fbox('red',f,x-g,x+g,zb-.45,zb-.39,c-.55,c-.46)
    # inner house behind the verandahs, with louvred doors
    vd=2.75
    b2=[(F((vd,vd,0),(1,0,0)),L-2*vd,'S'),(F((L-vd,vd,0),(0,1,0)),W-2*vd,'E'),(F((L-vd,W-vd,0),(-1,0,0)),L-2*vd,'N'),(F((vd,W-vd,0),(0,-1,0)),W-2*vd,'W')]
    for f,l,tag in b2:
        for za,zb in((z1,z2+.3),(z3,z4+.3)):
            n=round(l/bl);H=[(rect((i+.5)*l/n-.62,(i+.5)*l/n+.62,za+.02,za+2.5),.1,'red') for i in range(n)];b.wall('inner',f,rect(0,l,za,zb),H)
            for i in range(n): x=(i+.5)*l/n;b.fbox('iron',f,x-.015,x+.015,za,za+2.5,-.1,-.06)
    for z in(z1,z3,z4+.02): b.box('inner' if z>z3+1 else 'stone2',.2,L-.2,.2,W-.2,z-.12,z-.02 if z!=z4+.02 else z+.1)
    b.box('stone2',7*bl,10*bl,-ST+.2,W+ST-.2,z1-.12,z1-.02);b.box('stone2',7*bl,10*bl,-ST+.2,W+ST-.2,z3-.12,z3-.02);b.box('inner',7*bl,10*bl,-ST+.2,W+ST-.2,z4,z4+.1)
    # roof
    ze=z5-.35;i=.75;E=[V(i,i,ze),V(L-i,i,ze),V(L-i,W-i,ze),V(i,W-i,ze)];r0,r1=V(HI,W/2,HR),V(L-HI,W/2,HR)
    b.box('stone2',-.1,L+.1,-.1,W+.1,ze-.3,ze-.02)
    for q in((E[0],E[1],r1,r0),(E[2],E[3],r0,r1)): b.quad('roof',*q)
    b.tri('roof',(E[1],E[2],r1),(E[3],E[0],r0))
    if ribs:
        b.ribs('rib',E[0],E[1],r1,r0,.42,.10);b.ribs('rib',E[2],E[3],r0,r1,.42,.10);b.ribs('rib',E[1],E[2],r1,r1+V(0,1e-3,0),.42,.10);b.ribs('rib',E[3],E[0],r0,r0+V(0,1e-3,0),.42,.10)
    def bar(p,q,r=.13):
        d=q-p;l=np.linalg.norm(d);d/=l;s=np.cross(d,[0,0,1]);s/=np.linalg.norm(s);u=np.cross(s,d)
        c=[s*r*math.cos(t)+u*r*math.sin(t) for t in np.linspace(0,2*math.pi,7)]
        for a,e in zip(c,c[1:]): b.quad('ridge',p+a,p+e,q+e,q+a)
    bar(r0,r1,.16)
    for e,r in((E[0],r0),(E[3],r0),(E[1],r1),(E[2],r1)): bar(e,r)
    # chimneys, four pairs astride the ridge
    for x in CH:
        for s in(-1,1):
            y=W/2+s*2.35;zr=HR-(HR-ze)*2.35/(W/2-i);b.box('stone',x-.72,x+.72,y-.55,y+.55,zr-.5,zr+.95);b.box('stone',x-.82,x+.82,y-.65,y+.65,zr+.95,zr+1.07)
            b.box('stone',x-.48,x+.48,y-.38,y+.38,zr+1.07,zr+2.15);b.box('stone2',x-.62,x+.62,y-.52,y+.52,zr+2.15,zr+2.32);b.box('stone',x-.42,x+.42,y-.32,y+.32,zr+2.32,zr+2.6);b.box('stone2',x-.55,x+.55,y-.45,y+.45,zr+2.6,zr+2.74)
    # terrace on the sea front with its two flights
    a0,a1=6.35*bl,11.65*bl;yt=-ST-4.3;f=F((0,yt,0),(1,0,0))
    b.wall('stone',f,rect(a0,a1,0,z1-.2),[(rect(x-.7,x+.7,.05,2.5),.5,'dark') for x in np.linspace(a0+1.9,a1-1.9,5)])
    b.box('stone2',a0,a1,yt+.0,-ST,z1-.22,z1-.02);b.box('stone',a0-.1,a1+.1,yt-.12,yt+.3,z1-.22,z1)
    for a,s in((a0,-1),(a1,1)): b.box('stone',min(a,a+s*.3),max(a,a+s*.3),yt,-ST,0,z1-.2)
    for k in range(6): rail(f,a0+(a1-a0)*k/6+.05,a0+(a1-a0)*(k+1)/6-.05,z1)
    ns=20
    for a,s in((a0,-1),(a1,1)):
        rn=.32*ns
        for k in range(ns):
            x=a+s*(rn*k/ns);X=sorted((x,x+s*.34));b.box('step',*X,yt+.15,yt+2.3,0,z1-.02-(k+1)*(z1/ (ns+1)))
        for y in(yt+.1,yt+2.35):
            g=F((a,y,0),(s,0,0));b.ext('stone',g,[(0,0),(rn+.2,0),(rn+.2,.25),(0,z1+.1)],-.12,.12);b.ext('iron',g,[(0,z1+1.0),(rn,1.15),(rn,1.23),(0,z1+1.08)],-.03,.03)
            for t in np.linspace(.3,rn,14): zz=z1+.1+(.25-z1-.1)*t/rn;b.fbox('iron',g,t-.02,t+.02,zz,zz+.95,-.02,.02)
    # paving
    return b
CH=[q*bl for q in(3.5,5.5,11.5,13.5)]
