from kit import *
# tower centred on the origin, nave running east (+x), north +y
t0,t1,c,a,bw,xE=24.86,39.57,18.18,7.97,3.66,64.21;he,hr,ha,hb=15.7,20.0,7.36,10.26;tm=(t0+t1)/2
PAINT={'wall':((.80,.755,.665),.9),'trim':((.86,.825,.75),.75),'granite':((.58,.53,.44),.85),'roof':((.046,.066,.057),.6),'rib':((.074,.100,.088),.55),'flat':((.50,.49,.46),.9),'glass':((.022,.030,.042),.1),'louvre':((.045,.075,.095),.6),'wood':((.23,.065,.022),.6),'warm':((.60,.55,.46),.8),'dark':((.03,.027,.025),.9),'lead':((.05,.06,.06),.6),'pave':((.43,.41,.37),.85),'pave2':((.31,.30,.28),.85),'lattice':((.47,.42,.34),.85),'grass':((.09,.155,.045),.95)}
def build(ribs=True):
    b=B()
    def win(f,x,w,z0,sp,ap,c=0,glass='glass',d=.32,sur=.24,sill=True,lab=True,shut=False):
        """returns the hole; draws its white surround"""
        P=arch(x,w,z0,sp,ap);Q=arch(x,w+2*sur,z0,sp,ap+sur*1.35)
        b.ext('trim',f,Q,c,c+.07,[P])
        if sill:b.fbox('trim',f,x-w/2-sur-.08,x+w/2+sur+.08,z0-.24,z0,c,c+.20)
        if lab:
            for s in(-1,1): b.fbox('trim',f,x+s*(w/2+sur+.1)-.22,x+s*(w/2+sur+.1)+.22,sp-.14,sp+.02,c,c+.13)
        if shut:
            for s in(-1,1):
                g=F(f(x+s*w/2,0,c-.02),f.u*(.35*-s)+f.n*.94);h=sp+(ap-sp)*.55
                b.ext('wood',g,[(0,z0+.05),(w*.48,z0+.05),(w*.48,sp),(0,h)] if s<0 else [(0,z0+.05),(w*.48,z0+.05),(w*.48,sp),(0,h)],-.03,.03)
        return (P,d,glass)
    def setoff(f,x0,x1,z0,z1,c0,cb,ct,n=3):
        """white weathering where a buttress steps back: cb deep below, ct above"""
        for k in range(n):
            za,zb=z0+(z1-z0)*k/n,z0+(z1-z0)*(k+1)/n;g=cb+(ct-cb)*(k+.15)/n
            b.fbox('trim',f,x0-.06,x1+.06,za,zb,c0,g+.07)
        b.fbox('trim',f,x0-.11,x1+.11,z0-.14,z0+.02,c0,cb+.13)
    def gab(f,xm,hw,z,c0,c1,h):
        b.ext('trim',f,[(xm-hw-.1,z),(xm+hw+.1,z),(xm,z+h)],c0,c1+.06);b.ext('wall',f,[(xm-hw+.12,z+.02),(xm+hw-.12,z+.02),(xm,z+h-.3)],c1,c1+.075)
    def butt(f,x,hw,stages,c0=0,plinth=True,top='gab'):
        """stages: (z top, projection) from the foot"""
        z=0
        if plinth: b.fbox('trim',f,x-hw-.16,x+hw+.16,0,.9,c0,c0+stages[0][1]+.20);b.fbox('trim',f,x-hw-.26,x+hw+.26,0,.42,c0,c0+stages[0][1]+.30)
        for i,(zt,p) in enumerate(stages):
            b.fbox('wall',f,x-hw,x+hw,z,zt,c0-.3,c0+p)
            if i+1<len(stages): q=stages[i+1][1];setoff(f,x-hw,x+hw,zt-.9,zt,c0-.3,p,q)
            z=zt-.9 if i+1<len(stages) else zt
        if top=='gab': gab(f,x,hw,z,c0-.5,c0+stages[-1][1],1.0)
        elif top=='slope': setoff(f,x-hw,x+hw,z-.1,z+.9,c0-.3,stages[-1][1],.1)
    def gable_face(f,w,ze,zr,holes,cop=.42,c=0):
        """gabled end wall with white coping; f origin at the middle"""
        b.wall('wall',f,[(-w,0),(w,0),(w,ze),(0,zr),(-w,ze)],holes,c)
        k=(zr-ze)/w
        for s in(-1,1):
            P=[(0,zr-.1),(0,zr+cop+.12),(s*(w+.35),ze+cop-.05*k),(s*(w+.35),ze-.25),(s*w,ze-.1)];b.ext('trim',f,P,c-.45,c+.20)
            b.ext('trim',f,[(s*(w-.95),ze-.45+.1),(s*.0,zr-1.15),(s*.0,zr-1.35),(s*(w-.95),ze-.65+.1)],c,c+.08)
    def cross(f,z,c=0,s=1.):
        b.fbox('trim',f,-.28*s,.28*s,z,z+.45*s,c-.28,c+.28);b.fbox('trim',f,-.10*s,.10*s,z+.45*s,z+2.3*s,c-.1,c+.1);b.fbox('trim',f,-.68*s,.68*s,z+1.45*s,z+1.68*s,c-.1,c+.1);b.ext('trim',f,disc(0,z+1.56*s,.42*s,16),c-.08,c+.08,[disc(0,z+1.56*s,.30*s,16)])
    def roofq(p0,p1,p2,p3):
        b.quad('roof',p0,p1,p2,p3)
        if ribs: b.ribs('rib',p0,p1,p2,p3,.40,.085)
    def rose(f,z,r,c=0,n=10):
        b.ext('trim',f,disc(0,z,r+.30,32),c,c+.10,[disc(0,z,r,32)])
        for k in range(n):
            t=2*math.pi*k/n;q=V(math.cos(t),math.sin(t));m=V(-q[1],q[0])*.035;P=[tuple(q*.22*r+m+V(0,z)),tuple(q*.22*r-m+V(0,z)),tuple(q*r-m+V(0,z)),tuple(q*r+m+V(0,z))];b.ext('lead',f,P,c-.28,c-.20)
        for s in(.22,.82): b.ext('lead',f,disc(0,z,r*s+.03,20),c-.28,c-.19,[disc(0,z,r*s-.03,20)])
        return (disc(0,z,r,32),.30,'glass')
    # ─── tower ───
    R=3.95;h1,h2=19.85,37.7
    for q,(o,u) in enumerate((((0,R,0),(-1,0,0)),((-R,0,0),(0,-1,0)),((0,-R,0),(1,0,0)),((R,0,0),(0,1,0)))):
        f=F(o,u);east=q==3;H=[]
        if not east:
            A=arch(0,2.7,.25,4.5,7.0);H.append((A,1.6,'warm'))
            for k,(w,z) in enumerate(((.9,1.25),(.6,.95),(.3,.6))): b.ext('trim',f,arch(0,2.7+2*w,0,4.5,7.0+w*1.25),-.34+.10*(3-k)*.9-.36+.3,-.30+.12*(2-k)+.05,[arch(0,2.7+2*w-.6 if k<2 else 2.7,0,4.5,7.0+(w-.3)*1.25)])
            for s in(-1,1): b.fbox('trim',f,s*1.95-.55,s*1.95+.55,4.28,4.52,-.3,.02)
            b.fbox('granite',f,-2.6,2.6,0,.18,0,1.0)
            H+=[win(f,s*.95,.56,12.4,17.3,18.7,-.35,lab=False,sur=.28) for s in(-1,1)]
            b.ext('trim',f,[(-.3,9.35),(0,8.85),(.3,9.35),(.3,9.75),(-.3,9.75)],-.35,-.25)
        H.append(rose(f,23.5,.95,-.35))
        b.ext('trim',f,disc(0,23.5,1.62,32)[:17]+disc(0,23.5,1.38,32)[:17][::-1],-.35,-.18)
        b.ext('trim',f,[(-.75,24.85),(.75,24.85),(.16,25.7),(.06,26.5),(-.06,26.5),(-.16,25.7)],-.35,-.2);b.ext('trim',f,disc(0,26.7,.24,8),-.35,-.12)
        for s in(-1,1): b.fbox('trim',f,s*2.15-.6,s*2.15+.6,23.25,23.5,-.35,-.17)
        H+=[win(f,s*1.15,.92,30.2,32.9,34.0,-.35,'louvre',sur=.42,lab=True) for s in(-1,1)]
        for s in(-1,1):
            for z in np.arange(30.3,33.3,.17): b.fbox('trim',f,s*1.15-.44,s*1.15+.44,z,z+.045,-.66,-.58)
        b.wall('wall',f,rect(-R+.02,R-.02,0,h2),H,-.35)
        # strings, lattice band, corbel table
        for z,t in((h1-.2,.42),(10.05,.36),(28.55,.36)): b.fbox('trim',f,-R,R,z,z+t*.55,-.35,.02)
        b.fbox('trim',f,-2.75,2.75,27.75,28.55,-.35,-.22);b.fbox('lattice',f,-2.75,2.75,27.92,28.42,-.22,-.215)
        for k in range(11):
            x=-2.75+k*.5
            for s in(0,1): b.ext('trim',f,[(x+s*.5,27.9),(x+s*.5+.06,27.9),(x+(1-s)*.5+.06,28.44),(x+(1-s)*.5,28.44)],-.215,-.17)
        for k in range(8): x=-2.45+k*.7;b.ext('trim',f,[(x-.2,36.75),(x+.2,36.75),(x+.1,36.3),(x-.1,36.3)],-.35,-.02);b.ext('trim',f,[(x-.35,37.3),(x+.35,37.3),(x+.35,36.75)]+[(x+.25*math.cos(t),36.75+.25*math.sin(t)) for t in np.linspace(0,math.pi,7)]+[(x-.35,36.75)],-.35,-.05)
        for k in range(9) if not east else (): x=-2.4+k*.6;b.ext('trim',f,[(x-.3,10.1),(x+.3,10.1),(x,9.7)],-.35,-.15)
        b.fbox('trim',f,-R-.05,R+.05,37.3,37.7,-.4,.10)
        b.fbox('granite',f,-R+.9,R-.9,37.7,38.55,-.45,-.05)
        for k in range(5): x=-2.3+k*1.15;b.fbox('granite',f,x-.33,x+.33,38.55,39.25,-.45,-.05);b.fbox('granite',f,x-.38,x+.38,39.25,39.4,-.5,0)
        # angle buttresses: two faces at each corner
        for s in(-1,1):
            x=s*(R-.62)
            if east and s*f.u[1]!=0: lo=20.2
            else: lo=0
            st=[(8.6,1.35),(15.0,1.0),(28.4,.62),(36.6,.14)]
            z=0;
            for i,(zt,p) in enumerate(st):
                if zt<=lo: z=zt;continue
                b.fbox('wall',f,x-.62,x+.62,max(z,lo),zt,-.36,p)
                if i<3: setoff(f,x-.62,x+.62,zt-1.05,zt+.05,-.35,p,st[i+1][1])
                z=zt-1.05 if i<3 else zt
            if not lo:
                b.fbox('trim',f,x-.80,x+.80,0,.95,-.3,1.55);b.fbox('trim',f,x-.92,x+.92,0,.45,-.3,1.70);gab(f,x,.62,7.3,-.3,1.38,1.9)
            gab(f,x,.62,27.1,-.3,.64,2.1);setoff(f,x-.62,x+.62,35.0,36.7,-.35,.5,.12)
            b.fbox('wall',f,x-.62,x+.62,36.5,37.35,-.36,.12)
    for sx in(-1,1):
        for sy in(-1,1):
            x,y=sx*(R-.55),sy*(R-.55);b.box('granite',x-.66,x+.66,y-.66,y+.66,37.7,40.1)
            for o,u in(((x,y+.66,0),(-1,0,0)),((x-.66,y,0),(0,-1,0)),((x,y-.66,0),(1,0,0)),((x+.66,y,0),(0,1,0))): b.ext('granite',F(o,u),[(-.72,39.9),(.72,39.9),(0,41.9)],-.5,.10)
            b.lathe('granite',x,y,[(.62,40.1),(.22,44.1),(.34,44.15),(.34,44.3)],8,.5)
            b.lathe('granite',x,y,[(.16,44.3),(.38,44.62),(.24,44.85),(.34,45.05),(0,45.45)],8)
    b.box('flat',-R,R,-R,R,37.5,37.75);b.lathe('trim',0,0,[(.05,37.7),(.04,44.)],6)
    # stair turret, NE corner
    tx,ty=4.95,4.35;b.lathe('wall',tx,ty,[(1.5,0),(1.5,9.6),(1.28,10.3),(1.28,20.9)],8,.5);b.lathe('trim',tx,ty,[(1.72,0),(1.72,.8),(1.5,1.0)],8,.5);b.lathe('trim',tx,ty,[(1.28,20.3),(1.45,20.45),(1.45,20.65)],8,.5);b.lathe('granite',tx,ty,[(1.42,20.65),(1.42,21.3),(1.1,21.3),(1.1,20.9),(0,20.9)],8,.5)
    for k in range(8):
        t=2*math.pi*(k+.0)/8;x,y=tx+1.28*math.cos(t),ty+1.28*math.sin(t);f=F((x,y,0),(-math.sin(t),math.cos(t),0),(math.cos(t),math.sin(t),0));b.fbox('granite',f,-.26,.26,21.3,21.75,-.15,.08)
        if k in(1,2,3):
            for z in(3.5,6.6,12.5,16.8): b.fbox('dark',f,-.05,.05,z,z+1.3,-.1,.01-.1*0+(.24 if z<9 else 0))
    f=F((tx,ty+1.5*math.cos(math.pi/8),0),(-1,0,0));b.ext('trim',f,arch(0,1.15,0,1.5,2.7),-.1,.12,[arch(0,.75,0,1.5,2.35)]);b.face('wood',f,[arch(0,.75,0,1.5,2.35)],.03)
    # ─── high walls: nave, transepts, chancel ───
    def clere(f,l,n,ze=he,zb=0):
        H=[]
        for i in range(n):
            x=(i+.5)*l/n;P=arch(x,.95,11.35,11.55,12.95);H.append(win(f,x,.95,11.4,11.6,12.9,sur=.26,lab=False))
            for dx,dz in((-.19,.35),(.19,.35),(0,.72)): b.ext('lead',f,disc(x+dx,11.4+dz,.21,10),-.28,-.2,[disc(x+dx,11.4+dz,.15,10)])
        b.wall('wall',f,rect(0,l,zb,ze),H)
        for i in range(n+1):
            x=min(max(i*l/n,.22),l-.22);b.fbox('wall',f,x-.22,x+.22,zb,ze-.2,0,.16);b.fbox('trim',f,x-.26,x+.26,ze-.32,ze-.1,0,.2)
        b.fbox('lattice',f,0,l,ze-.78,ze-.28,0,.03)
        for k in range(int(l/.55)): x=k*.55;b.ext('trim',f,[(x,ze-.76),(x+.06,ze-.76),(x+.31,ze-.3),(x+.25,ze-.3)],.03,.06);b.ext('trim',f,[(x+.55,ze-.76),(x+.49,ze-.76),(x+.25,ze-.3),(x+.31,ze-.3)],.03,.06)
        b.fbox('trim',f,0,l,ze-.9,ze-.78,0,.1);b.fbox('roof',f,0,l,ze-.1,ze+.06,0,.38)
    x0=R+.0
    for s in(1,-1):
        g=lambda x,y,l:F((x,s*y,0),(-s,0,0)) if s>0 else F((x,s*y,0),(1,0,0))
        clere(F((t0,a,0),(-1,0,0)) if s>0 else F((x0,-a,0),(1,0,0)),t0-x0,5)
        clere(F((xE,a,0),(-1,0,0)) if s>0 else F((t1,-a,0),(1,0,0)),xE-t1,5)
        for x,sg in((t0,-1),(t1,1)):     # transept flanks
            f=F((x,s*a,0),(0,s,0),(sg,0,0));clere(f,c-a,2)
        # transept gable
        f=F((tm,s*c,0),(-s,0,0),(0,s,0));w=(t1-t0)/2
        H=[rose(f,16.55,.80)]+[win(f,x,.95 if x else 1.25,7.4,11.3 if x else 12.4,12.6 if x else 14.0,sur=.26) for x in(-2.3,0,2.3)]
        gable_face(f,w,he,hr,H)
        b.fbox('trim',f,-3.6,-1.2,15.75,15.95,0,.12);b.fbox('trim',f,1.2,3.6,15.75,15.95,0,.12)
        b.wall('trim',f,arch(0,2.9,0,3.0,5.1),[(arch(0,2.0,0,2.9,4.5),.07,'wood')],.10)
        for sx in(-1,1):
            butt(f,sx*(w-.62),.62,[(4.9,1.35),(9.3,.95),(14.9,.5)],top='slope');gab(f,sx*(w-.62),.62,3.9,-.2,1.37,1.5)
            ff=F((tm+sx*w,s*c,0),(0,s,0),(sx,0,0));butt(ff,-.66,.62,[(4.9,1.25),(9.3,.9),(14.9,.5)],top='slope')
        cross(F((tm,s*(c-.15),0),(-s,0,0),(0,s,0)),hr+.45)
    f=F((x0+.02,0,0),(0,-1,0));b.face('wall',f,[[(-a,0),(a,0),(a,he),(0,hr),(-a,he)]]);b.ext('trim',f,[(-a-.35,he-.25),(-a-.35,he+.2),(0,hr+.5),(a+.35,he+.2),(a+.35,he-.25),(0,hr-.05)],-.3,.12);b.fbox('trim',f,-a,a,0,.75,0,.14)
    # roofs
    e=.38;ze=he;k=(hr-he)/a
    Ex=xE-.2;X0=x0-.2
    va,vb=t0,t1;rw=(t1-t0)/2;kt=(hr-he)/rw
    for s in(1,-1):
        yb=s*(a+e);zb=ze-e*k
        P=lambda x,y,z:V(x,s*y,z)
        roofq(P(X0,a+e,zb),P(t0-e,a+e,zb),P(tm,0,hr),P(X0,0,hr));roofq(P(t1+e,a+e,zb),P(Ex,a+e,zb),P(Ex,0,hr),P(tm,0,hr))
        roofq(P(t0-e,a+e,zb),P(t0-e,c-.3,zb),P(tm,c-.3,hr),P(tm,0,hr));roofq(P(t1+e,c-.3,zb),P(t1+e,a+e,zb),P(tm,0,hr),P(tm,c-.3,hr))
    b.box('rib',X0,Ex,-.16,.16,hr-.08,hr+.14);b.box('rib',tm-.16,tm+.16,-c+.3,c-.3,hr-.08,hr+.14)
    for x,y in((11.5,0),(18.5,0),(47,0),(55,0),(tm,12),(tm,-12)): b.lathe('lead',x,y,[(.28,hr+.1),(.28,hr+.62),(.45,hr+.66),(0,hr+.98)],8)
    # ─── east end ───
    f=F((xE,0,0),(0,1,0));A=arch(0,5.3,4.5,10.4,14.9);
    b.ext('trim',f,arch(0,6.3,4.2,10.4,15.55),0,.22,[arch(0,5.3,4.5,10.4,14.9)])
    gable_face(f,a,he,hr,[(A,.55,'glass')])
    for i in range(1,5): x=-2.65+i*1.06;b.fbox('trim',f,x-.08,x+.08,4.5,10.4,-.5,-.28)
    for i in range(5): x=-2.65+(i+.5)*1.06;b.ext('trim',f,arch(x,1.14,10.0,10.35,11.4),-.5,-.28,[arch(x,.94,9.99,10.35,11.25)])
    for x,z,r in((0,13.05,.98),(-1.35,11.75,.66),(1.35,11.75,.66),(-.62,11.6,.42),(.62,11.6,.42),(-1.95,11.0,.36),(1.95,11.0,.36)):
        b.ext('trim',f,disc(x,z,r,18),-.5,-.28,[disc(x,z,r-.11,18)])
        if r>.6:
            for t in np.linspace(0,2*math.pi,6,endpoint=False): b.ext('trim',f,disc(x+.58*r*math.cos(t),z+.58*r*math.sin(t),.30*r,8),-.48,-.3,[disc(x+.58*r*math.cos(t),z+.58*r*math.sin(t),.21*r,8)])
    b.fbox('trim',f,-3.4,3.4,4.15,4.45,0,.3);b.fbox('trim',f,-6.6,6.6,2.9,3.05,0,.14)
    for s in(-1,1):
        b.fbox('trim',f,min(s*3.2,s*6.6),max(s*3.2,s*6.6),10.15,10.35,0,.14);butt(f,s*(a-.66),.66,[(5.6,1.45),(10.6,.95),(14.8,.5)],top='slope');gab(f,s*(a-.66),.66,4.5,-.2,1.47,1.7)
    cross(F((xE-.15,0,0),(0,1,0)),hr+.45,s=1.15)
    # ─── nave aisles, with the lean-to along the west flank of each transept ───
    yo=a+bw
    for s in(1,-1):
        P=lambda x,y,z:V(x,s*y,z);xa=5.9
        f=F((t0-bw,s*yo,0),(-1,0,0)) if s>0 else F((xa,-yo,0),(1,0,0));l=t0-bw-xa;n=4
        b.wall('wall',f,rect(0,l,0,ha),[win(f,(i+.5)*l/n,1.15,1.7,4.2,5.5,shut=True) for i in range(n)])
        b.fbox('trim',f,0,l,0,.75,0,.14);b.fbox('trim',f,0,l,ha-.3,ha+.02,0,.16)
        for i in range(n+1): butt(f,min(max(i*l/n,.35),l-.35),.36,[(3.3,1.15),(6.5,.72)],top='gab')
        # west wall with sloping coping
        g=F((xa,s*a,0),(0,s,0),(-1,0,0));b.face('wall',g,[[(0,0),(bw,0),(bw,ha),(0,hb)]],0);b.ext('trim',g,[(-.2,hb+.1),(bw+.3,ha-.1),(bw+.3,ha+.45),(-.2,hb+.65)],-.3,.2)
        # flank
        yc=c-1.15;h=F((t0-bw,s*yo,0),(0,s,0),(-1,0,0));l2=yc-yo;b.wall('wall',h,rect(0,l2,0,ha),[win(h,l2/2+.1,1.15,1.7,4.2,5.5,shut=True)]);b.fbox('trim',h,0,l2,ha-.3,ha+.02,0,.16);b.fbox('trim',h,0,l2,0,.75,0,.14)
        g=F((t0,s*yc,0),(-1,0,0),(0,s,0));b.wall('wall',g,[(0,0),(bw,0),(bw,ha),(0,hb)],[win(g,bw*.5,1.0,1.7,4.2,5.4,shut=True)]);b.ext('trim',g,[(-.1,hb+.1),(bw+.3,ha-.1),(bw+.3,ha+.45),(-.1,hb+.65)],-.3,.2)
        butt(g,bw-.4,.4,[(3.3,1.0),(6.6,.65)],top='gab')
        d=.3;zz=ha-d*(hb-ha)/bw
        roofq(P(xa,yo+d,zz),P(t0-bw-d,yo+d,zz),P(t0,a,hb),P(xa,a,hb));roofq(P(t0-bw-d,yo+d,zz),P(t0-bw-d,yc,zz),P(t0,yc,hb),P(t0,a,hb))
    # ─── chancel aisles: a narrow lean-to on the north, the wide vestries on the south ───
    yn=12.4;f=F((xE-.5,yn,0),(-1,0,0));l=xE-.5-t1;n=5
    b.wall('wall',f,rect(0,l,0,ha),[win(f,(i+.5)*l/n,1.15,1.7,4.2,5.5,shut=True) for i in range(n)]);b.fbox('trim',f,0,l,ha-.3,ha+.25,-.25,.16);b.fbox('trim',f,0,l,0,.75,0,.14)
    for i in range(n+1): butt(f,min(max(i*l/n,.4),l-.4),.38,[(3.3,1.15),(6.9,.72)],top='gab')
    g=F((xE-.5,a,0),(0,1,0));w=yn-a;b.wall('wall',g,[(0,0),(w,0),(w,ha),(0,hb)],[win(g,w*.52,1.15,1.7,4.6,5.9,shut=True)]);b.ext('trim',g,[(0,hb+.05),(w+.3,ha+.0),(w+.3,ha+.5),(0,hb+.55)],-.3,.2);b.fbox('trim',g,0,w,0,.75,0,.14);butt(g,w-.42,.42,[(3.3,1.1),(6.9,.7)],top='gab')
    zz=ha+.1;roofq(V(Ex-.5,yn-.25,zz),V(t1,yn-.25,zz),V(t1,a,hb),V(Ex-.5,a,hb))
    ys=17.2;xm=51.0;f=F((t1,-ys,0),(1,0,0));l=xE-.5-t1;n=6;z1,z2=9.5,7.75
    H=[win(f,(i+.5)*l/n,1.25,1.7,4.6,6.0,shut=True) for i in range(n)]
    b.wall('wall',f,[(0,0),(l,0),(l,z2),(xm-t1,z2),(xm-t1,z1),(0,z1)],H)
    b.fbox('trim',f,0,xm-t1,z1-.35,z1+.25,-.3,.18);b.fbox('trim',f,xm-t1,l,z2-.35,z2+.25,-.3,.18);b.fbox('trim',f,0,l,0,.75,0,.14)
    for i in range(n+1): butt(f,min(max(i*l/n,.45),l-.45),.42,[(3.5,1.25),((8.6 if i*l/n<xm-t1 else 7.1),.8)],top='gab')
    g=F((xE-.5,-ys,0),(0,1,0));w=ys-a;b.wall('wall',g,[(0,0),(w,0),(w,hb-.1),(w*.52,z2),(0,z2)],[win(g,w*.30,1.3,1.7,4.6,6.0,shut=True),win(g,w*.72,1.3,1.7,4.6,6.0,shut=True)])
    b.ext('trim',g,[(-.2,z2-.3),(w*.52,z2-.3),(w,hb-.4),(w,hb+.15),(w*.52,z2+.28),(-.2,z2+.28)],-.3,.2);b.fbox('trim',g,0,w,6.5,6.65,0,.12);b.fbox('trim',g,0,w,0,.75,0,.14)
    for x in(.45,w*.51): butt(g,x,.42,[(3.5,1.2),(7.1,.8)],top='gab')
    b.box('wall',xm-.3,xm,-ys,-a,z2-1,z1);b.box('trim',xm-.35,xm+.1,-ys,-a,z1-.1,z1+.25);b.box('flat',t1,xm,-ys+.2,-a,z1-.6,z1-.45);b.box('flat',xm,xE-.7,-ys+.2,-12.3,z2-.55,z2-.4)
    roofq(V(xm,-12.4,z2-.35),V(xE-.8,-12.4,z2-.35),V(xE-.8,-a,hb-.25),V(xm,-a,hb-.25))
    for x,y in((54,-14.6),(56.3,-14.6),(58.6,-14.4)): b.box('flat',x,x+1.5,y-.5,y+.5,z2-.4,z2+.7);b.lathe('dark',x+.75,y,[(.42,z2+.70),(.42,z2+.74),(0,z2+.74)],12)
    # ground
    return b
