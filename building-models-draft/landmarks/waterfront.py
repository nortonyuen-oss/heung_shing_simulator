from kit import *
# x from the middle (east +), y into the building from the front of the wings, z up
KX,KZ=37.5/33,1.145                      # the old block was laid out at 33 half broad; these bring it to what the photographs give
W,w,D,BK=33.,19.2,25.3,79.3;wg,yg=13.4,20.3      # outer face, court face, court's back wall, rear; the verandah storey's face in the court
TY,TD,TW=63.2,21.4,29.5                            # tower: front, depth, half width with its glass corners
PAINT={'wall':((.77,.725,.64),.8),'trim':((.74,.71,.65),.75),'stone':((.68,.635,.55),.85),'joint':((.40,.37,.32),.9),'glass':((.030,.030,.034),.1),'blue glass':((.018,.026,.050),.08),'mull':((.50,.49,.47),.5),'dark':((.035,.033,.032),.8),'green':((.010,.070,.045),.7),'awnblue':((.045,.13,.34),.7),'awnwhite':((.72,.74,.76),.7),'roof':((.055,.055,.058),.7),'flat':((.34,.33,.31),.9),'gold':((.75,.50,.16),.4),'signblack':((.022,.020,.018),.5),'black':((.018,.018,.020),.5),'tower':((.72,.68,.60),.75),'shop':((.62,.40,.16),.7),'pave':((.30,.29,.27),.85),'pave2':((.20,.195,.19),.85),'bush':((.035,.10,.025),.95),'water':((.16,.33,.38),.1),'soffit':((.50,.42,.32),.8)}
Z1,ZT=5.49,25.4
ROWS=[(11.0,12.65),(14.3,15.95),(17.5,19.15),(20.6,22.25)]
HEDGE=[]
def build(ribs=True):
    b=B()
    def sur(f,x0,x1,z0,z1,c=0,ear=True):
        """moulded surround of a window"""
        t=.20;b.fbox('trim',f,x0-t,x0,z0,z1,c,c+.09);b.fbox('trim',f,x1,x1+t,z0,z1,c,c+.09);b.fbox('trim',f,x0-t-.08,x1+t+.08,z1,z1+.26,c,c+.14);b.fbox('trim',f,x0-t-.06,x1+t+.06,z0-.18,z0,c,c+.17)
        b.fbox('trim',f,x0-t-.12,x1+t+.12,z1+.26,z1+.36,c,c+.24)
    def balus(f,x0,x1,z,c0,c1,h=.9):
        b.fbox('trim',f,x0,x1,z,z+.14,c0,c1);b.fbox('trim',f,x0,x1,z+h-.13,z+h,c0,c1);n=max(2,round((x1-x0)/.30));m=(c0+c1)/2
        for k in range(n): x=x0+(k+.5)*(x1-x0)/n;b.fbox('trim',f,x-.065,x+.065,z+.14,z+h-.13,m-.065,m+.065)
    def cornice(f,l,e0,e1,skip0=0,skip1=0,anti=True):
        """frieze, brackets and the deep eaves. e0,e1: +1 outer corner, -1 inner corner"""
        d=2.05;b.fbox('trim',f,0,l,25.35,25.6,0,.18);b.fbox('wall',f,0,l,25.6,27.05,-.3,.02);b.fbox('trim',f,0,l,26.8,27.05,0,.22)
        x0,x1=-d*(e0>0)+d*(e0<0),l+d*(e1>0)-d*(e1<0)
        P=[(0,0),(l,0),(x1,d),(x0,d)];
        for z0,z1,m in((27.05,27.15,'soffit'),(27.15,27.7,'trim')):
            A=[f(a,z0,c) for a,c in P];C=[f(a,z1,c) for a,c in P];b.quad(m,*A);b.quad(m,*C)
            for i in range(4): j=(i+1)%4;b.quad('trim',A[i],A[j],C[j],C[i])
        n=max(1,round(l/2.15))
        for k in range(n+1):
            x=.35+k*(l-.7)/n
            b.ext('trim',F(f(x,0,0),f.n,f.u),[(0,25.7),(.22,25.7),(.35,26.2),(1.5,26.8),(1.7,27.05),(0,27.05)],-.17,.17)
        if anti:
            n=max(1,round((x1-x0)/2.15))
            for k in range(n+1): x=x0+k*(x1-x0)/n;b.ext('trim',F(f(x,0,d-.25),f.u),[(-.33,27.7),(.33,27.7),(.30,28.05),(0,28.4),(-.30,28.05)],-.12,.12)
    def storeys(f,l,groups,top=None,rows=ROWS,holes=(),z0=Z1,body=True,lower=True):
        """plain ashlar wall: groups of (kind, x): P pair, S single, L loggia; returns nothing"""
        H=list(holes)
        for k,x in groups:
            for i,(a,c) in enumerate(rows):
                if k=='P':
                    for s in(-1,1): H.append((rect(x+s*.72-.46,x+s*.72+.46,a,c),.28,'glass'))
                    sur(f,x-1.18,x+1.18,a,c);b.fbox('trim',f,x-.26,x+.26,a,c,0,.07)
                elif k=='S': H.append((rect(x-.40,x+.40,a+.22,c),.28,'glass'));sur(f,x-.40,x+.40,a+.22,c)
                elif k=='D':       # the wings' ends: two windows apart
                    for s in(-1,1): H.append((rect(x+s*.95-.48,x+s*.95+.48,a,c),.28,'glass'));sur(f,x+s*.95-.48,x+s*.95+.48,a,c)
                elif k=='L':
                    H.append((rect(x-1.55,x+1.55,a-.75,c+.35),1.0,'glass'));b.fbox('trim',f,x-1.95,x-1.55,a-.8,c+.5,0,.14);b.fbox('trim',f,x+1.55,x+1.95,a-.8,c+.5,0,.14)
                    for s in(-1,1): p=f(x+s*1.32,0,-.22);b.lathe('trim',p[0],p[1],[(.2,a-.1),(.18,c+.3)],8)
                    b.fbox('trim',f,x-1.55,x+1.55,a-.9,a-.72,-.5,.3);balus(f,x-1.5,x+1.5,a-.72,-.02,.16,.82);b.fbox('mull',f,x-.03,x+.03,a-.7,c+.35,-.98,-.92)
                    b.fbox('trim',f,x-2.05,x+2.05,c+.5,c+.72,0,.25)
        # attic: a window between every pair of half columns
        if top=='row':
            n=max(1,round(l/1.63))
            for k in range(n):
                x=(k+.5)*l/n;H.append((rect(x-.47,x+.47,23.75,25.1),.3,'glass'));b.fbox('trim',f,x-.6,x+.6,23.55,23.72,0,.12)
            for k in range(1,n): p=f(k*l/n,0,.04);b.lathe('trim',p[0],p[1],[(.17,23.3),(.15,25.15),(.21,25.35)],8)
        elif top: H+=top
        b.wall('wall',f,rect(0,l,z0,25.6),H);b.fbox('trim',f,0,l,22.95,23.3,0,.22)
    # rustication of the ground storey
    def base(f,l,arches,z1=Z1,w_=2.35,sp=2.85,doors='shop',key=True):
        H=[(arch(x,w_,.35,sp,n=8),.55,doors) for x in arches];b.wall('stone',f,rect(0,l,0,z1-.35),H)
        for x in arches:
            b.ext('stone',f,arch(x,w_+.7,0,sp,n=8),0,.10,[arch(x,w_,0,sp,n=8)]);b.ext('glass',f,arch(x,w_-.1,1.9,sp,n=8),-.42,-.36)
            if key: b.ext('trim',f,[(x-.24,4.0),(x+.24,4.0),(x+.36,4.85),(x-.36,4.85)],0,.32)
            b.fbox('black',f,x-w_/2,x+w_/2,2.45,2.85,-.3,.55)
        for k in range(1,9):
            z=k*.55
            if z>z1-.5: break
            x=0;r=w_/2+.37
            for q in list(arches)+[l+r]:
                hw=r if z<sp else (math.sqrt(max(0,r*r-(z-sp)**2)));a=min(q-hw,l)
                if a>x: b.fbox('joint',f,x,a,z-.025,z+.025,0,.006)
                x=q+hw
        b.fbox('trim',f,0,l,z1-.35,z1,0,.28);b.fbox('trim',f,0,l,0,.35,0,.1)
    # ── the two wings ──
    for s in(-1,1):
        o=(-W,0,0) if s<0 else (w,0,0);f=F(o,(1,0,0));l=W-w;m=l/2
        big=[(rect(x-.95,x+.95,6.45,9.2),.35,'glass') for x in(2.55,m,l-2.55)]
        fan=[(arch(m,3.0,23.75,23.85,n=9),.35,'glass')]+[(rect(x-.45,x+.45,23.75,25.1),.3,'glass') for x in(1.6,3.45,l-3.45,l-1.6)]
        storeys(f,l,[('D',2.55),('L',m),('D',l-2.55)],top=fan,holes=big)
        for x in(2.55,l-2.55): sur(f,x-.95,x+.95,6.45,9.2)
        for x in(2.55,m,l-2.55): b.fbox('mull',f,x-.04,x+.04,6.45,9.2,-.34,-.26);b.fbox('mull',f,x-.95,x+.95,8.0,8.07,-.34,-.26)
        for sx in(-1,1): p=f(m+sx*1.5,0,.12);b.lathe('trim',p[0],p[1],[(.26,6.4),(.22,9.5),(.32,9.7)],10)
        b.fbox('trim',f,m-2.0,m+2.0,9.7,10.0,0,.35);balus(f,m-1.6,m+1.6,5.55,.02,.24)
        b.ext('trim',f,arch(m,3.9,23.5,23.85,n=9),0,.12,[arch(m,3.0,23.75,23.85,n=9)])
        for x in(.7,2.52,4.35,l-4.35,l-2.52,l-.7): p=f(x,0,.05);b.lathe('trim',p[0],p[1],[(.19,23.3),(.17,25.15),(.24,25.35)],8)
        base(f,l,[2.6,m+.0,l-2.6],w_=2.3);cornice(f,l,1,1)
        # outer side, the whole depth of the block
        f=F((W,0,0),(0,1,0)) if s>0 else F((-W,BK,0),(0,-1,0));l2=BK;seq=[];x=2.6;pat='PSSP'
        k=0
        while x<l2-1.6:
            c='PPSS'[k%4] if 1 else 'P';seq.append((c,x));x+={0:3.25,1:2.55,2:1.65,3:2.55}[k%4];k+=1
        n=16;big=[(rect(x-.9,x+.9,6.45,9.2),.35,'glass') for x in((i+.5)*l2/n for i in range(n))]
        storeys(f,l2,seq,top='row',holes=big)
        for i in range(n): x=(i+.5)*l2/n;sur(f,x-.9,x+.9,6.45,9.2);b.fbox('mull',f,x-.04,x+.04,6.45,9.2,-.34,-.26)
        base(f,l2,[(i+.5)*l2/n for i in range(n)]);cornice(f,l2,1,1)
        # the court side
        f=F((w,D,0),(0,-1,0)) if s>0 else F((-w,0,0),(0,1,0))
        q=[('P',2.1),('S',4.6),('S',6.25),('P',8.8),('P',12.05),('S',14.6),('S',16.25),('P',18.8),('P',22.05)];q=[(k_,D-x) for k_,x in q] if s>0 else q
        storeys(f,D,q,top='row',z0=Z1);cornice(f,D,-1 if s>0 else 1,1 if s>0 else -1)
    f=F((-w,D,0),(1,0,0));P=(17.9,11.4,8.2,1.6);S=(15.6,13.9,5.6,4.0)
    storeys(f,2*w,sorted([('P',w+q*x) for x in P for q in(-1,1)]+[('S',w+q*x) for x in S for q in(-1,1)],key=lambda t:t[1]),top='row');cornice(f,2*w,-1,-1)
    letters(b,'signblack',f,'THE WATERFRONT',w,16.33,.98,.20,gap=.66,space=2.1)
    for x in(w-8.2,w+8.2):
        b.fbox('trim',f,x-1.7,x+1.7,20.0,20.2,0,1.0);balus(f,x-1.65,x+1.65,20.2,.84,1.0,.8)
        for q in(-1.3,1.3): b.ext('trim',F(f(x+q,0,0),f.n,f.u),[(0,19.4),(.25,19.4),(.9,20.0),(0,20.0)],-.13,.13)
    # back
    f=F((W,BK,0),(-1,0,0));storeys(f,2*W,[('P',x) for x in np.arange(3,64,4.3)],top='row');base(f,2*W,[3+k*6 for k in range(11)]);cornice(f,2*W,1,1)
    # ── verandah storey round the court, with the striped awning ──
    path=[(-w-.2,-.0),(-wg,-.0)]
    R=2.6;cor=lambda cx,cy,a0,a1:[(cx+R*math.cos(t),cy+R*math.sin(t)) for t in np.linspace(a0,a1,6)]
    inner=[(-wg,0)]+[(-wg,yg-3.0)]+[(-wg+3.0,yg)]+[(-5.0,yg)]+[(x,yg-1.15*math.cos(x/5.0*math.pi/2)**1.0) for x in np.linspace(-4.2,4.2,9)]+[(5.0,yg)]+[(wg-3.0,yg)]+[(wg,yg-3.0)]+[(wg,0)]
    full=[(-w,0)]+inner+[(w,0)]
    poly=full+[(w,D),(-w,D)]
    for q in slabs([poly]):
        for z,m in((Z1-.02,'trim'),(Z1-.4,'soffit'),(9.5,'flat')): b.quad(m,*[V(x,y,z) for x,y in q])
    def along(P,fn):
        for p,q in zip(P,P[1:]):
            p,q=np.array(p),np.array(q);d=q-p;l=np.hypot(*d)
            fn(F((p[0],p[1],0),(d[0],d[1],0)),l)
    gp=[(-wg,0)]+[(-wg,yg+1.2)]+[(wg,yg+1.2)]+[(wg,0)]       # ground storey: straight, under the curved floor
    base(F((-w,0,0),(1,0,0)),w-wg,[2.7],key=False);base(F((wg,0,0),(1,0,0)),w-wg,[2.7],key=False)
    for s in(-1,1):
        f=F((-wg,0,0),(0,1,0)) if s<0 else F((wg,yg+1.2,0),(0,-1,0));l=yg+1.2;X=[3.6,7.6,11.6,15.6];X=X if s<0 else [l-x for x in X]
        base(f,l,X,key=False)
        for x in X:      # green dome blinds
            C=[(x+1.55*math.cos(t),2.55+1.55*math.sin(t)) for t in np.linspace(0,math.pi,11)]
            for p,q in zip(C,C[1:]): b.quad('green',f(*p,.1),f(*q,.1),f(x+(q[0]-x)*.96,2.3+(q[1]-2.55)*.42,1.45),f(x+(p[0]-x)*.96,2.3+(p[1]-2.55)*.42,1.45))
            b.face('green',f,[[(x-1.5,2.1),(x+1.5,2.1)]+[(x+1.5*math.cos(t),2.3+.65*math.sin(t)) for t in np.linspace(0,math.pi,9)]],1.45)
    f=F((-wg,yg+1.2,0),(1,0,0));base(f,2*wg,[2.6,7.4,wg-3.2,wg+3.2,2*wg-7.4,2*wg-2.6],key=False,w_=2.7)
    b.fbox('black',f,wg-7.6,wg+7.6,3.75,4.45,0,4.4);b.fbox('gold',f,wg-7.6,wg+7.6,3.72,3.78,4.4,4.44);letters(b,'gold',F(f(0,0,4.4),f.u),'THE WATERFRONT',wg,3.90,.42,.06,gap=.16,space=.5)
    for x in(-7.2,-2.6,2.6,7.2): b.fbox('black',f,wg+x-.09,wg+x+.09,0,3.75,4.1,4.28)
    def ver(f,l):
        b.fbox('trim',f,0,l,Z1-.4,Z1+.05,-.3,.18);n=max(1,round(l/2.3))
        if l>2.5: b.fbox('trim',f,0,l,Z1,6.35,-.16,.02)
        else: balus(f,0,l,Z1,-.16,.04)
        b.fbox('glass',f,0,l,6.3,8.9,-.22,-.14);b.fbox('trim',f,0,l,8.75,9.5,-.25,.0)
        for k in range(n+1): x=k*l/n;b.fbox('trim',f,max(0,x-.12),min(l,x+.12),6.3,8.8,-.22,.03)
    along(full,ver)
    # awning: from the wall behind, over the verandah, scalloped edge; stripes across
    O=[];n=len(full)
    for i in range(n):
        p=np.array(full[i]);a=np.array(full[max(i-1,0)]);c=np.array(full[min(i+1,n-1)]);N_=V(0,0)
        for q,r in((a,p),(p,c)):
            d=r-q
            if np.hypot(*d)>1e-6: d=d/np.hypot(*d);N_+=V(d[1],-d[0])
        N_=N_/max(np.hypot(*N_),1e-6);k=1/max(.5,abs(N_@(lambda d:V(d[1],-d[0])/np.hypot(*d))((c-p) if i<n-1 else (p-a))));O.append(p+N_*1.05*k)
    I=[tuple(np.array(p)+V(0,2.9) if i in(0,1,n-2,n-1) else V(np.sign(p[0])*min(w-.05,abs(p[0])+2.7) if abs(p[1]-yg)>.05 and abs(p[0])>wg-.1 else p[0],min(D-.05,p[1]+2.9) if abs(p[0])<wg-.05 or p[1]>yg-3.1 else p[1])) for i,p in enumerate(full)]
    I[0]=(-w,2.6);I[1]=(-wg-3.2,2.6);I[-1]=(w,2.6);I[-2]=(wg+3.2,2.6)
    tog=0
    for i in range(n-1):
        p,q,r,t=map(np.array,(O[i],O[i+1],I[i+1],I[i]));l=np.hypot(*(q-p));m=max(1,round(l/.48))
        for k in range(m):
            u0,u1=k/m,(k+1)/m;A,Q=p+(q-p)*u0,p+(q-p)*u1;T,U=t+(r-t)*u0,t+(r-t)*u1;mt=('awnblue','awnwhite')[tog%2];tog+=1
            b.quad(mt,V(*A,9.25),V(*Q,9.25),V(*U,10.35),V(*T,10.35));b.quad(mt,V(*A,9.25),V(*Q,9.25),V(*Q,8.65),V(*A,8.65));M_=(A+Q)/2;b.tri(mt,(V(*A,8.65),V(*Q,8.65),V(*M_,8.5)))
    # ── roofs: dark pavilions on the wings and round the court ──
    b.box('flat',-W,W,D,BK,27.05,27.5)
    for s in(-1,1): b.box('flat',min(s*w,s*W),max(s*w,s*W),0,D,27.05,27.5)
    def pav(x0,x1,y0,y1,z):
        b.box('dark',x0+.9,x1-.9,y0+.9,y1-.9,27.4,z-.5);b.loft('roof',[(x0,y0),(x1,y0),(x1,y1),(x0,y1)],z-.5,[(x0+.9,y0+.9),(x1-.9,y0+.9),(x1-.9,y1-.9),(x0+.9,y1-.9)],z+.35)
        for x in np.arange(x0+1,x1-.9,2.6): b.box('mull',x,x+.08,y0+.84,y0+.9,27.4,z-.5)
    pav(-31.3,-21.3,2.0,24,30.6);pav(21.3,31.3,2.0,24,30.6);pav(21.3,31.3,28,66,30.4);pav(-31.3,-21.3,28,66,30.4)
    fore(b)
    for k in b.m: b.m[k]=[tuple(V(p[0]*KX,p[1]*KX,p[2]*KZ) for p in T) for T in b.m[k]]
    b.box('trim',-15,15,44,TY,31.3,37.2);b.fbox('blue glass',F((-14.5,43.95,0),(1,0,0)),0,29,32.4,36.4,0,.05)
    for x in np.arange(-14.5,14.6,1.45): b.box('mull',x-.05,x+.05,43.85,43.95,32.2,36.6)
    b.box('trim',-15.6,15.6,43.2,TY,37.2,37.55);b.box('flat',-15,15,43.8,TY,37.4,37.62)
    # ── the tower ──
    t0,t1=31.3,110.9;fl=3.54
    def stone(f,x0,x1,cols,c=0):
        """stone pier field with its windows; x from the frame's middle"""
        H=[]
        for x in cols:
            H.append((rect(x-1.35,x+1.35,104.1,109.6),.3,'blue glass'));b.fbox('mull',f,x-1.35,x+1.35,106.8,106.95,c-.28,c-.2)
            for k in range(19):
                z=100.3-k*fl
                if z<39: break
                if k==9: H.append((rect(x-.45,x+.45,z+.5,z+1.45),.3,'dark'));continue
                H.append((rect(x-1.35,x+1.35,z,z+1.95),.3,'blue glass'));b.fbox('trim',f,x-1.5,x+1.5,z-.2,z-.02,c,c+.2)
                for d in(-.62,.62): b.fbox('mull',f,x+d-.035,x+d+.035,z,z+1.95,c-.28,c-.2)
        b.wall('tower',f,rect(x0,x1,t0,t1),H,c)
        if ribs:
            for k in range(1,round((t1-t0)/(fl/2))): z=t0+k*fl/2;b.fbox('joint',f,x0,x1,z-.03,z+.03,c,c+.012) if not cols else None
    def curt(f,x0,x1,z0,z1,c,nx):
        b.fbox('blue glass',f,x0,x1,z0,z1,c-.3,c);b.fbox('dark',f,x0,x1,z1,z1+.5,c-.6,c+.05)
        for k in range(nx+1): x=x0+k*(x1-x0)/nx;b.fbox('mull',f,x-.05,x+.05,z0,z1,c,c+.07)
        z=z1-fl
        while z>z0: b.fbox('mull',f,x0,x1,z,z+.07,c,c+.05);b.fbox('dark',f,x0,x1,z+.1,z+.75,c,c+.02);z-=fl
    gw=4.1
    for o,u,hw,tag in(((0,TY,0),(1,0,0),TW,'S'),((TW,TY+TD/2,0),(0,1,0),TD/2,'E'),((0,TY+TD,0),(-1,0,0),TW,'N'),((-TW,TY+TD/2,0),(0,-1,0),TD/2,'W')):
        f=F(o,u)
        if tag in 'SN':
            stone(f,-23.3,-5.3,(-19.1,-13.8,-8.5),0);stone(f,5.3,23.3,(8.5,13.8,19.1),0)
            for s in(-1,1):
                curt(f,min(s*(TW-gw),s*TW),max(s*(TW-gw),s*TW),t0,t1-.8,-1.1,3);b.face('tower',f,[rect(min(s*23.3,s*(TW-gw)),max(s*23.3,s*(TW-gw)),t0,t1+.9)],-.7)
                b.fbox('tower',f,s*23.3-.02,s*23.3+.02,t0,t1,-.8,0);b.fbox('tower',f,s*5.3-.25,s*5.3+.25,t0,t1,-2.0,.25)
            curt(f,-5.05,5.05,t0,103.2,-1.4,4);b.fbox('tower',f,-.35,.35,t0,103.2,-1.4,-1.1);b.fbox('dark',f,-5.05,5.05,103.6,111.0,-2.2,-1.9);b.fbox('trim',f,-3.4,3.4,103.9,105.4,-1.9,.5);b.fbox('mull',f,-5.05,5.05,108.8,109,-1.9,-.9)
        else:
            stone(f,-hw+1.1,-3.4,(),-.0);stone(f,3.4,hw-1.1,(),-.0);curt(f,-3.4,3.4,t0,t1-.8,-.6,4);b.fbox('tower',f,-3.4,3.4,t1-.4,t1+.9,-.6,0)
    b.box('flat',-TW+1,TW-1,TY+1,TY+TD-1,t1-.4,t1)
    # crown: glazed rooms behind piers under the two wide canopies
    yb=TY+TD
    for s in(-1,1):
        x0,x1=5.3,23.3;X=lambda x:s*x
        for x in(6.1,22.8): b.box('tower',min(X(x-.8),X(x+.8)),max(X(x-.8),X(x+.8)),TY+.1,TY+2.0,t1-.2,115.2);b.box('tower',min(X(x-.8),X(x+.8)),max(X(x-.8),X(x+.8)),yb-2.0,yb-.1,t1-.2,115.2)
        # bowed glass
        C=[(X(14.45+7.4*math.sin(t)),TY+5.0-4.0*math.cos(t)) for t in np.linspace(-1.35,1.35,13)]
        for (ax,ay),(bx,by) in zip(C,C[1:]):
            b.quad('blue glass',V(ax,ay,t1),V(bx,by,t1),V(bx,by,114.2),V(ax,ay,114.2));d=V(0,-.06,0)
            b.box('mull',ax-.05,ax+.05,ay-.1,ay,t1,114.2)
        b.box('tower',min(X(6.5),X(22.5)),max(X(6.5),X(22.5)),TY+4.5,yb-4,t1,114.6);b.box('tower',min(X(21),X(TW-2.0)),max(X(21),X(TW-2.0)),TY+3.2,yb-3.2,t1,114.0)
        q=lambda a,c:[(X(a[0]),a[1]) for a in c]
        lo=[(3.6,TY-.6),(23.6,TY-.6),(23.6,yb+.6),(3.6,yb+.6)];hi=[(2.2,TY-6.0),(26.6,TY-6.0),(26.6,yb+6.0),(2.2,yb+6.0)]
        b.loft('soffit',[(X(x),y) for x,y in lo],113.2,[(X(x),y) for x,y in hi],116.6);b.prism('trim',[(X(x),y) for x,y in hi],116.6,117.62);b.box('flat',min(X(2.9),X(25.9)),max(X(2.9),X(25.9)),TY-5.3,yb+5.3,117.5,117.7)
    b.loft('soffit',[(-3.7,TY-.6),(3.7,TY-.6),(3.7,yb+.6),(-3.7,yb+.6)],112.4,[(-3.7,TY-4.8),(3.7,TY-4.8),(3.7,yb+4.8),(-3.7,yb+4.8)],113.9);b.box('trim',-3.7,3.7,TY-4.8,yb+4.8,113.9,114.5);b.box('dark',-5.2,5.2,TY+2.5,yb-2.5,t1,112.8)
    b.lathe('flat',-14,TY+TD/2,[(7.5,117.7),(7.5,118.1),(0,118.15)],24)
    return b

def fore(b):
    # ── forecourt ──
    for x in np.arange(-wg,wg,2.4): b.box('pave2',x,x+.07,-6.2,yg,0,.01)
    for y in np.arange(-6,yg,2.4): b.box('pave2',-wg,wg,y,y+.07,0,.01)
    b.lathe('stone',0,2.5,[(5.0,0),(5.0,.75),(4.5,.8),(4.5,.45),(0,.45)],28);b.lathe('water',0,2.5,[(4.5,.62),(0,.62)],28);b.lathe('trim',0,2.5,[(.9,.5),(.5,1.2),(1.2,1.5),(.3,1.55),(.12,3.4),(0,3.5)],12)
    for s in(-1,1):
        b.box('stone',min(s*15.2,s*31.5),max(s*15.2,s*31.5),-5.6,-2.4,0,.55);HEDGE.append((s,))
        f=F((s*26.1-4.6,0,0),(1,0,0));b.fbox('black',f,0,9.2,3.1,3.8,0,4.2)
        for x in(.3,8.9): b.fbox('black',f,x-.08,x+.08,0,3.1,3.9,4.06)
