"""Building kit: plain triangles in metres, by material. Frames: point(a,b,c)=o+u*a+z*b+n*c, n pointing out of the wall."""
import numpy as np, math
V=lambda *q:np.array(q,float)
def slabs(polys):
    """trapezoids of the even-odd area of straight-sided polygons (walls with holes)"""
    E=[];xs=set()
    for P in polys:
        for (x0,y0),(x1,y1) in zip(P,list(P[1:])+[P[0]]):
            xs.add(round(x0,5))
            if abs(x0-x1)>1e-6: E.append((x0,y0,x1,y1) if x0<x1 else (x1,y1,x0,y0))
    xs=sorted(xs);out=[];E=np.array(E)
    for a,b in zip(xs,xs[1:]):
        if b-a<1e-5: continue
        m=(a+b)/2;S=E[(E[:,0]<=m)&(E[:,2]>=m)]
        f=lambda x:S[:,1]+(S[:,3]-S[:,1])*(x-S[:,0])/(S[:,2]-S[:,0])
        ya,yb,ym=f(a),f(b),f(m);o=np.argsort(ym)
        for i in range(0,len(o)-1,2):
            p,q=o[i],o[i+1];out.append([(a,ya[p]),(b,yb[p]),(b,yb[q]),(a,ya[q])])
    return out
def arch(cx,w,z0,spring,apex=None,n=7):
    """owaterfrontg: round when apex is None, else pointed"""
    r=w/2
    if apex is None: return [(cx-r,z0),(cx+r,z0)]+[(cx+r*math.cos(t),spring+r*math.sin(t)) for t in np.linspace(0,math.pi,2*n+1)]
    h=apex-spring;R=(h*h+r*r)/(2*r);t1=math.asin(min(1,h/R)) if h<=R else math.pi/2
    a=[(cx+r-R+R*math.cos(t),spring+R*math.sin(t)) for t in np.linspace(0,t1,n)]
    return [(cx-r,z0),(cx+r,z0)]+a+[(2*cx-x,z) for x,z in a[-2::-1]]
rect=lambda x0,x1,z0,z1:[(x0,z0),(x1,z0),(x1,z1),(x0,z1)]
disc=lambda cx,cz,r,n=24:[(cx+r*math.cos(t),cz+r*math.sin(t)) for t in np.linspace(0,2*math.pi,n,endpoint=False)]
def grow(P,d):
    c=np.mean(P,0);Q=np.array(P,float);n=len(Q);o=[]
    A=sum(Q[i][0]*Q[(i+1)%n][1]-Q[(i+1)%n][0]*Q[i][1] for i in range(n));s=1 if A>0 else -1
    for i in range(n):
        e1=Q[i]-Q[i-1];e2=Q[(i+1)%n]-Q[i];n1=s*V(e1[1],-e1[0]);n2=s*V(e2[1],-e2[0]);n1/=max(np.linalg.norm(n1),1e-9);n2/=max(np.linalg.norm(n2),1e-9)
        m=n1+n2;k=m@m/2;o.append(tuple(Q[i]+m*d/max(k,.35)))
    return o
class F:
    def __init__(s,o,u,n=None):
        s.o=V(*o);s.u=V(*u)/np.linalg.norm(u);s.w=V(0,0,1);s.n=np.cross(s.u,s.w) if n is None else V(*n)
    def __call__(s,a,b,c=0): return s.o+s.u*a+s.w*b+s.n*c
class B:
    def __init__(s): s.m={};s.soft=set()
    def tri(s,m,*T): s.m.setdefault(m,[]).extend(T)
    def quad(s,m,a,b,c,d): s.tri(m,(a,b,c),(a,c,d))
    def box(s,m,x0,x1,y0,y1,z0,z1,bottom=True):
        p=lambda i,j,k:V((x0,x1)[i],(y0,y1)[j],(z0,z1)[k])
        s.quad(m,p(0,0,0),p(1,0,0),p(1,0,1),p(0,0,1));s.quad(m,p(1,1,0),p(0,1,0),p(0,1,1),p(1,1,1));s.quad(m,p(0,1,0),p(0,0,0),p(0,0,1),p(0,1,1));s.quad(m,p(1,0,0),p(1,1,0),p(1,1,1),p(1,0,1));s.quad(m,p(0,0,1),p(1,0,1),p(1,1,1),p(0,1,1))
        if bottom:s.quad(m,p(0,1,0),p(1,1,0),p(1,0,0),p(0,0,0))
    def fbox(s,m,f,a0,a1,b0,b1,c0,c1):
        p=lambda i,j,k:f((a0,a1)[i],(b0,b1)[j],(c0,c1)[k])
        for q in(((0,0,1),(1,0,1),(1,1,1),(0,1,1)),((1,0,0),(0,0,0),(0,1,0),(1,1,0)),((0,0,0),(0,0,1),(0,1,1),(0,1,0)),((1,0,1),(1,0,0),(1,1,0),(1,1,1)),((0,1,1),(1,1,1),(1,1,0),(0,1,0)),((0,0,0),(1,0,0),(1,0,1),(0,0,1))): s.quad(m,*[p(*i) for i in q])
    def face(s,m,f,polys,c=0):
        for q in slabs(polys): s.quad(m,*[f(a,b,c) for a,b in q])
    def rim(s,m,f,P,c0,c1):
        for p,q in zip(P,list(P[1:])+[P[0]]): s.quad(m,f(*p,c0),f(*q,c0),f(*q,c1),f(*p,c1))
    def ext(s,m,f,P,c0,c1,holes=()):
        s.face(m,f,[P,*holes],c1);s.face(m,f,[P,*holes],c0);s.rim(m,f,P,c0,c1)
        for h in holes:s.rim(m,f,h,c0,c1)
    def wall(s,m,f,P,holes,c=0,rev=None,cm=.22,glass='glass'):
        """wall face with owaterfrontgs; each hole: poly | (poly, depth, pane material)"""
        H=[(h if isinstance(h,tuple) and isinstance(h[0],list) else (h,cm,glass)) for h in holes]
        s.face(m,f,[P]+[h[0] for h in H],c)
        for h,d,g in H:
            s.rim(rev or m,f,h,c,c-d)
            if g: s.face(g,f,[h],c-d)
    def prism(s,m,P,z0,z1,top=True):
        n=len(P)
        for i in range(n):
            a,b=P[i],P[(i+1)%n];s.quad(m,V(*a,z0),V(*b,z0),V(*b,z1),V(*a,z1))
        if top:
            for z in(z0,z1):
                for q in slabs([list(P)]): s.quad(m,*[V(x,y,z) for x,y in q])
    def lathe(s,m,x,y,prof,n=10,ph=0):
        """prof: (radius,z) up; smooth"""
        C=[(math.cos(2*math.pi*(i+ph)/n),math.sin(2*math.pi*(i+ph)/n)) for i in range(n+1)]
        for (r0,z0),(r1,z1) in zip(prof,prof[1:]):
            for (a,b),(c,d) in zip(C,C[1:]):
                p=V(x+r0*a,y+r0*b,z0),V(x+r0*c,y+r0*d,z0),V(x+r1*c,y+r1*d,z1),V(x+r1*a,y+r1*b,z1)
                if r0<1e-6: s.tri(m,(p[0],p[2],p[3]))
                elif r1<1e-6: s.tri(m,(p[0],p[1],p[2]))
                else: s.quad(m,*p)
    def loft(s,m,A,z0,C,z1,cap=True):
        n=len(A)
        for i in range(n):
            j=(i+1)%n;s.quad(m,V(*A[i],z0),V(*A[j],z0),V(*C[j],z1),V(*C[i],z1))
        if cap:
            for P,z in((A,z0),(C,z1)):
                for q in slabs([list(P)]): s.quad(m,*[V(x,y,z) for x,y in q])
    def ribs(s,m,a,b,c,d,pitch,r):
        """ribs on the roof plane a-b (eave) d-c (ridge), running up the slope"""
        a,b,c,d=map(np.array,(a,b,c,d));e=b-a;L=np.linalg.norm(e);e=e/L;n=np.cross(b-a,d-a);n/=np.linalg.norm(n);n=n if n[2]>0 else -n
        up=np.cross(n,e);up=up if up[2]>0 else -up
        pts=[((p-a)@e,(p-a)@up) for p in(a,b,c,d)];xs=[p[0] for p in pts]
        for t in np.arange(math.floor(min(xs)/pitch)*pitch+pitch/2,max(xs),pitch):
            ys=[]
            for (x0,y0),(x1,y1) in zip(pts,pts[1:]+pts[:1]):
                if (x0-t)*(x1-t)<0: ys.append(y0+(y1-y0)*(t-x0)/(x1-x0))
            if len(ys)<2 or max(ys)-min(ys)<.1: continue
            lo,hi=a+e*t+up*min(ys),a+e*t+up*max(ys);w=e*r;h=n*r*.9
            s.quad(m,lo-w,hi-w,hi+h,lo+h);s.quad(m,lo+h,hi+h,hi+w,lo+w);s.tri(m,(lo-w,lo+h,lo+w))
    def done(s):
        mats=list(s.m);T=np.concatenate([np.array(s.m[k],float) for k in mats]);M=np.concatenate([np.full(len(s.m[k]),i) for i,k in enumerate(mats)])
        n=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]);l=np.linalg.norm(n,axis=1);ok=l>1e-8;T,M,n,l=T[ok],M[ok],n[ok],l[ok];n/=l[:,None]
        return mats,T,M,np.repeat(n[:,None],3,1)
def letters(b,m,f,text,cx,z,h,c,gap=.0,font='/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',space=1.0,wide=1.25):
    """raised letters on a wall frame: centred at cx, standing on z, h high, standing out to c"""
    from PIL import Image,ImageDraw,ImageFont
    ft=ImageFont.truetype(font,80);top=ft.getbbox('H')[1];H=ft.getbbox('H')[3]-top;k=h/H;ws=[(ft.getlength(q)*k*wide if q!=' ' else space) for q in text];x=cx-(sum(ws)+gap*(len(text)-1))/2
    for q,w in zip(text,ws):
        if q!=' ':
            W=int(ft.getlength(q))+2;im=Image.new('L',(W,H+2));ImageDraw.Draw(im).text((0,-top),q,255,font=ft);a=np.asarray(im)>127;st=4
            for r in range(0,H,st):
                row=a[min(r+st//2,H-1)];j=0
                while j<W:
                    if row[j]:
                        e=j
                        while e<W and row[e]: e+=1
                        b.fbox(m,f,x+j*k*wide,x+e*k*wide,z+h-min(r+st,H)*k,z+h-r*k,.0,c);j=e
                    else: j+=1
        x+=w+gap
