"""What puts a model among the game's own buildings: its lot of laid paving, planting, lamps and rails (the geometry; the worn paint is in gamelook.py)."""
import random
from kit import *
MATS={'leaf1':((.055,.125,.022),.8),'leaf2':((.10,.19,.03),.8),'leaf3':((.032,.082,.018),.8),'flower':((.62,.16,.34),.8),'flower2':((.70,.62,.66),.8),'trunk':((.20,.155,.11),.9),'palmtrunk':((.34,.31,.26),.9),'paving':((.40,.36,.30),.9),'flag':((.34,.325,.30),.9),'curb':((.50,.47,.42),.9),'soil':((.07,.05,.035),.95),'pole':((.030,.055,.048),.5),'lampglass':((.85,.80,.66),.3),'wood2':((.27,.14,.06),.7),'rail2':((.028,.030,.030),.5),'pier':((.52,.48,.41),.9),'bronze':((.33,.29,.24),.8),'unit':((.50,.51,.49),.6),'fan':((.05,.055,.06),.6),'tank':((.52,.54,.54),.45),'mark':((.75,.74,.70),.7),'grasslawn':((.085,.155,.035),.95)}
LAMPS=[]
def leafy(b,c,r,n,rnd,sq=.8,mats=('leaf3','leaf1','leaf1','leaf2'),s=.30):
    """a clump: leaves as small cards over a dark ball"""
    c=np.array(c,float);b.lathe('leaf3',c[0],c[1],[(0,c[2]-r*.72*sq),(r*.62,c[2]-r*.4*sq),(r*.78,c[2]),(r*.62,c[2]+r*.45*sq),(0,c[2]+r*.72*sq)],7)
    for _ in range(n):
        z=rnd.uniform(-.75,1);t=rnd.uniform(0,2*math.pi);q=math.sqrt(max(0,1-z*z));d=V(q*math.cos(t),q*math.sin(t),z);p=c+d*V(r,r,r*sq)*rnd.uniform(.78,1.04)
        u=np.cross(d,V(rnd.uniform(-1,1),rnd.uniform(-1,1),rnd.uniform(-1,1)));l=np.linalg.norm(u)
        if l<1e-3:continue
        u/=l;w=np.cross(d*.7+V(0,0,.5),u);w/=max(np.linalg.norm(w),1e-6);k=s*rnd.uniform(.7,1.3);m=mats[min(3,max(0,int((z+.75)/1.75*3.2+rnd.random()*1.1)))]
        b.quad(m,p-u*k,p-w*k*.7,p+u*k,p+w*k*.7)
def tree(b,x,y,h,seed,z=0,spread=.42,s=.20):
    rnd=random.Random(seed);b.lathe('trunk',x,y,[(.38*h/9,z),(.26*h/9,z+h*.25),(.20*h/9,z+h*.5)],7);r=h*spread
    for k in range(4):
        t=k*1.6+rnd.random();a=V(x,y,z+h*.33);e=V(x+r*.55*math.cos(t),y+r*.55*math.sin(t),z+h*.58);u=np.cross(e-a,V(0,0,1));u/=np.linalg.norm(u);b.quad('trunk',a-u*.13,a+u*.13,e+u*.06,e-u*.06);b.quad('trunk',a-V(0,0,.13),a+V(0,0,.13),e+V(0,0,.06),e-V(0,0,.06))
    for k in range(17):
        q=math.sqrt((k+.5)/17);t=k*2.4+rnd.random()*.5;zz=z+h*(.60+.26*(1-q*q))+rnd.uniform(-.3,.3);R=r*(.50-.12*q)*rnd.uniform(.85,1.15);leafy(b,(x+r*.74*q*math.cos(t),y+r*.74*q*math.sin(t),zz),R,int(250*(R/1.4)**2)+50,rnd,.80,s=s)
def palm(b,x,y,h,seed,z=0):
    rnd=random.Random(seed);b.lathe('palmtrunk',x,y,[(.34,z),(.24,z+h*.3),(.27,z+h*.55),(.19,z+h*.86)],8);b.lathe('leaf2',x,y,[(.19,z+h*.86),(.13,z+h)],8)
    for k in range(15):
        t=k*2.4+rnd.random()*.4;L=rnd.uniform(2.7,3.5);up=rnd.uniform(.15,1.0);d=V(math.cos(t),math.sin(t),0);sd=V(-d[1],d[0],0);P=[V(x,y,z+h-.1)+d*L*q+V(0,0,up*L*(q*.95-q*q*1.35)) for q in np.linspace(0,1,8)]
        for i in range(7):
            w=.16+.62*math.sin(math.pi*(i+.6)/7.6);
            for s in(-1,1):
                for j in(0,.5):
                    a=P[i]+(P[i+1]-P[i])*j;e=a+sd*s*w*1.25+(P[i+1]-P[i])*.9+V(0,0,-.34*w);f=a+(P[i+1]-P[i])*.33;b.tri(('leaf1','leaf2','leaf3')[(i+k)%3],(a,f,e))
def shrubs(b,x0,x1,y0,y1,z,seed,r=.55,flowers=.15,step=1.0):
    rnd=random.Random(seed)
    for x in np.arange(x0+step/2,x1,step):
        for y in np.arange(y0+step/2,y1,step):
            fl=rnd.random()<flowers;k=rnd.uniform(.8,1.2);leafy(b,(x+rnd.uniform(-.2,.2),y+rnd.uniform(-.2,.2),z+r*.6*k),r*k,60,rnd,.85,(('leaf3','leaf1','flower','flower2') if fl else ('leaf3','leaf1','leaf1','leaf2')),s=.15)
def bed(b,x0,x1,y0,y1,seed,h=.45,flowers=.15,r=.55):
    b.box('curb',x0,x1,y0,y1,0,h);b.box('soil',x0+.22,x1-.22,y0+.22,y1-.22,h-.05,h+.03);shrubs(b,x0+.25,x1-.25,y0+.25,y1-.25,h,seed,r,flowers)
def lamp(b,x,y,h=4.6,two=False):
    b.lathe('pole',x,y,[(.24,0),(.24,.35),(.10,.5),(.07,h-.4),(.12,h-.35)],8)
    for s in((-1,1) if two else (0,)):
        X=x+s*.45
        if two: b.box('pole',min(x,X),max(x,X),y-.04,y+.04,h-.5,h-.42)
        b.lathe('lampglass',X,y,[(.14,h-.42),(.24,h-.1),(.24,h+.10)],8);b.lathe('pole',X,y,[(.30,h+.10),(.05,h+.36),(0,h+.45)],8);LAMPS.append((X,y,h-.1))
def bench(b,x,y,along=0):
    w,d=(1.8,.5) if along==0 else (.5,1.8);b.box('wood2',x-w/2,x+w/2,y-d/2,y+d/2,.42,.5)
    if along==0:
        b.box('wood2',x-w/2,x+w/2,y+d/2-.07,y+d/2,.6,.95)
        for s in(-1,1): b.box('rail2',x+s*.75-.04,x+s*.75+.04,y-d/2,y+d/2,0,.92)
    else:
        b.box('wood2',x+w/2-.07,x+w/2,y-d/2,y+d/2,.6,.95)
        for s in(-1,1): b.box('rail2',x-w/2,x+w/2,y+s*.75-.04,y+s*.75+.04,0,.92)
def fence(b,p,q,step=4.0,h=1.15,wall=.42,gap=()):
    """low wall, iron rail and stone piers from p to q; gap: (from, to) metres left open"""
    p,q=np.array(p,float),np.array(q,float);L=np.linalg.norm(q-p);u=(q-p)/L;f=F((p[0],p[1],0),(u[0],u[1],0));cuts=[0]+[v for g in gap for v in g]+[L]
    for a,e in zip(cuts[::2],cuts[1::2]):
        n=max(1,round((e-a)/step));
        for k in range(n+1): x=a+(e-a)*k/n;b.fbox('pier',f,x-.28,x+.28,0,h+.18,-.28,.28);b.fbox('pier',f,x-.36,x+.36,h+.18,h+.32,-.36,.36)
        b.fbox('pier',f,a,e,0,wall,-.18,.18);b.fbox('rail2',f,a,e,h-.06,h,-.04,.04);b.fbox('rail2',f,a,e,wall+.12,wall+.17,-.03,.03)
        for x in np.arange(a+.3,e,.24): b.fbox('rail2',f,x-.022,x+.022,wall,h+.10,-.022,.022)
def lot(b,x0,x1,y0,y1,t=.5): b.box('paving',x0+.35,x1-.35,y0+.35,y1-.35,-t,0);b.box('curb',x0,x1,y0,y1,-t,-.06)
def unit(b,x,y,z,w=3.4,d=2.2,h=1.7):
    b.box('fan',x-w/2+.1,x+w/2-.1,y-d/2+.1,y+d/2-.1,z+.1,z+h-.45);b.box('unit',x-w/2,x+w/2,y-d/2,y+d/2,z+h-.5,z+h);b.box('unit',x-w/2,x+w/2,y-d/2,y+d/2,z+.2,z+.45)
    n=max(2,round(w/.8))
    for k in range(n+1):
        X=x-w/2+.08+(w-.16)*k/n
        for s in(-1,1): b.box('unit',X-.08,X+.08,y+s*d/2-.08,y+s*d/2+.08,z+.4,z+h-.45)
    for k in range(max(1,round(w/d))): X=x-w/2+(k+.5)*w/max(1,round(w/d));b.lathe('unit',X,y,[(d*.40,z+h),(d*.40,z+h+.22)],14);b.lathe('fan',X,y,[(d*.33,z+h+.05),(d*.33,z+h+.225),(0,z+h+.225)],14)
def tank(b,x,y,z,r=1.2,h=2.3): b.lathe('tank',x,y,[(r,z+.5),(r,z+.5+h),(r*.3,z+.85+h),(0,z+.85+h)],16);b.box('unit',x-r*.7,x+r*.7,y-r*.7,y+r*.7,z,z+.5)
# ───── the three lots ─────
def stjohn(b):
    lot(b,-9.85,70.15,-20,20)
    # garden side (north) and the west door, as round the real one: hedges, the memorial cross, trees
    for x0,x1,y0,y1,s in((7.2,13.6,16.2,18.9,1),(15.2,22.6,16.2,18.9,2),(41.4,52,16.0,18.9,3),(54,64.5,16.0,18.9,4)): bed(b,x0,x1,y0,y1,s,flowers=.22)
    for x,y,h,s in((10.4,17.4,7.4,11),(19,17.4,8.2,12),(44.5,17.3,7.8,13),(50.5,17.3,7.0,14),(60,17.3,8.0,15),(-6.3,15.4,8.6,16),(-6.4,-14.6,8.2,17),(9.6,-16.4,7.6,18),(18.4,-16.6,8.0,19),(67.3,15.2,7.2,20),(67.6,-12.8,6.4,23)): tree(b,x,y,h,s)
    bed(b,-8.8,-3.9,12.4,18.9,5,flowers=.1);bed(b,-8.8,-3.9,-18.6,-11.6,6,flowers=.1);bed(b,6.8,22.6,-18.8,-14.4,7);bed(b,66.4,69.2,8.5,18.9,8,flowers=.35);bed(b,66.6,69.2,-18.8,-7,9,flowers=.35)
    bed(b,-8.9,-6.9,-4.6,-2.6,25,r=.4,flowers=.6)
    # the cross
    x,y=-6.6,8.2;b.prism('bronze',[(x+1.25*math.cos(t),y+1.25*math.sin(t)) for t in np.linspace(0,2*math.pi,8,endpoint=False)],0,.45);b.prism('bronze',[(x+.85*math.cos(t),y+.85*math.sin(t)) for t in np.linspace(0,2*math.pi,8,endpoint=False)],.45,.95)
    b.loft('bronze',[(x-.25,y-.36),(x+.25,y-.36),(x+.25,y+.36),(x-.25,y+.36)],.95,[(x-.18,y-.26),(x+.18,y-.26),(x+.18,y+.26),(x-.18,y+.26)],4.5);f=F((x+.17,y,0),(0,1,0));b.fbox('bronze',f,-.95,.95,3.75,4.15,-.34,0);b.fbox('bronze',f,-.24,.24,4.1,4.95,-.34,0);b.ext('bronze',f,disc(0,3.95,.68,18),-.28,-.06,[disc(0,3.95,.50,18)])
    for x,y in((-7.9,4.2),(5.4,15),(24.5,19.0),(39.6,19.0),(53,18),(66,6),(-7.9,-7.5),(23.2,-16)): lamp(b,x,y,4.0,True)
    for x,y in((-4.5,9.9),(53,16.3)): bench(b,x,y)
    G=dict(step=4.2)
    fence(b,(-9.4,19.55),(69.7,19.55),gap=((33.4,49.9),),**G);fence(b,(69.7,19.55),(69.7,-19.55),**G);fence(b,(-9.4,-19.55),(-9.4,19.55),gap=((14.6,24.6),),**G);fence(b,(-9.4,-19.55),(23.5,-19.55),**G)
def murray(b):
    lot(b,-8.8,71.2,-15.5,24.5)
    for x0 in np.arange(-5.2,66,7.2): b.box('flag',x0,x0+.5,-15,-8.2,0,.015)
    for y in(-14.3,-11.4,-8.6): b.box('flag',-8.3,70.7,y,y+.45,0,.018)
    # the free-standing columns on the sea front, the mast, the two big trees, palms
    for k in range(7): x=8.2+k*3.7;b.box('stone',x-.45,x+.45,-13.1,-12.2,0,.35);b.lathe('stone',x,-12.65,[(.36,.35),(.33,1.6),(.27,3.5),(.42,3.65)],12);b.box('stone',x-.5,x+.5,-13.15,-12.15,3.65,3.95)
    b.box('stone',7.4,31.2,-12.95,-12.35,0,.30)
    b.lathe('mark',-4.6,-6.4,[(.13,0),(.06,14)],8);b.box('mark',-6.2,-3.0,-6.45,-6.35,8.2,8.32);b.prism('curb',[(-4.6+1.1*math.cos(t),-6.4+1.1*math.sin(t)) for t in np.linspace(0,2*math.pi,10,endpoint=False)],0,.35)
    for x,y,h,s in((12.5,-8.2,8.4,31),(36.0,-9.2,9.4,32),(-5.6,20.6,8.4,33),(67.6,20.8,8.0,34),(8,22.2,7.4,39),(22,22.3,7.8,40),(41,22.3,7.4,41),(55,22.2,7.8,42)): tree(b,x,y,h,s,spread=.46)
    for x,y,h,s in((45.5,-8.6,8.6,51),(49.2,-8.9,9.3,52),(53.2,-8.5,8.4,53),(57.2,-8.9,9.0,54),(20.5,-8.6,8.2,55),(66.6,1.5,7.0,56),(67.0,7.5,6.6,57),(66.6,13.5,7.0,58)): palm(b,x,y,h,s)
    for x0,x1,y0,y1,s in((10.4,14.6,-10.1,-6.4,1),(33.7,38.3,-11.4,-7.2,2),(44.0,58.7,-9.7,-7.8,3),(64.9,68.4,-.8,15.4,4),(4,26,21.2,23.6,5),(37,59,21.2,23.6,6),(-7.9,-3.2,18.4,23.6,7),(65,70.3,18.6,23.6,8),(61.5,69.8,-14.4,-12.0,9),(-7.9,-1.8,-14.6,-12.2,10)): bed(b,x0,x1,y0,y1,s,flowers=.45 if s>8 else .18)
    for x,y in((-3,-10.6),(4.4,-10.6),(28.6,-10.6),(41.5,-10.6),(60.5,-10.4),(69,-7),(-5,8),(31,21.6)): lamp(b,x,y,4.6)
    for x,y in((24.5,-10.3),(30.8,-8.2),(62.5,-6.5)): bench(b,x,y)
    for x,y in((18.5,-6.2),(54.4,-6.2)): b.lathe('curb',x,y,[(.42,0),(.62,.85),(.62,.95)],10);leafy(b,(x,y,1.35),.65,50,random.Random(int(x)),.9,('leaf3','leaf1','flower','leaf2'),s=.2)
    f=F((-8.4,-15.1,0),(1,0,0))
    for z in(.35,.65,.95): b.fbox('mark',f,0,79.2,z,z+.05,-.03,.03)
    for x in np.arange(0,79.3,2.2): b.fbox('unit',f,x-.06,x+.06,0,1.0,-.06,.06)
    fence(b,(70.8,24.1),(-8.4,24.1),step=4.4)
def garden(b,x0,x1,y0,y1,seed):
    """a strip of public garden along a lot: planting, two rows of trees, lamps and seats"""
    rnd=random.Random(seed);lot(b,x0,x1,y0,y1);n=5;w=(x1-x0-4)/n
    for k in range(n):
        a=x0+2+k*w;bed(b,a,a+w-3,y0+1.6,y0+7.2,seed+k,flowers=.2);bed(b,a,a+w-3,y1-7.2,y1-1.6,seed+20+k,flowers=.2)
        for y,s in((y0+4.4,0),(y1-4.4,40)): tree(b,a+(w-3)*rnd.uniform(.3,.7),y,rnd.uniform(7.2,8.8),seed+s+k,spread=.46)
    for k in range(4): x=x0+2+(k+1)*w-1.5;lamp(b,x,(y0+y1)/2-1,4.6);bench(b,x-5,(y0+y1)/2+1.4)
def stjohn4(b):
    stjohn(b)
    for y in(-40,20): garden(b,-9.85,70.15,y,y+20,90+y)
def murray4(b):
    murray(b)
    for y in(-35.5,24.5): garden(b,-8.8,71.2,y,y+20,90+int(y))
def waterfront3(b):
    waterfront(b,50)
    for s in(-1,1):
        for k in range(5): y0=-5.6+k*19.6;bed(b,min(s*43.2,s*48.6),max(s*43.2,s*48.6),y0,y0+13.5,60+k+5*(s>0),flowers=.22);tree(b,s*45.9,y0+3.6,8.6,70+k+5*(s>0));tree(b,s*45.9,y0+10,7.8,80+k+5*(s>0))
        for k in range(4): lamp(b,s*45.9,11+k*19.6,4.8)
def waterfront(b,half=40):
    lot(b,-half,half,-7.7,92.3)
    for s in(-1,1):
        for k,x in enumerate((17.5,21.5,35.0)): X=s*x;leafy(b,(X,-4.9,1.9),.85,70,random.Random(k+9),1.25,s=.22)
        for y in(4,8.6,13.2,17.8): X=s*13.3;b.box('curb',X-.4,X+.4,y-.4,y+.4,0,.6);leafy(b,(X,y,1.15),.62,46,random.Random(int(y)),1.,s=.19)
        b.box('curb',min(s*9,s*6),max(s*9,s*6),-7.1,-5.7,0,.45);shrubs(b,min(s*9,s*6)+.2,max(s*9,s*6)-.2,-6.95,-5.85,.45,77+s,.42,.85,.7)
        shrubs(b,min(s*17.4,s*35.6),max(s*17.4,s*35.6),-6.1,-3.0,.6,5+s,.55,.06,.95);lamp(b,s*12.4,-5.6,4.6,True);lamp(b,s*38.7,-6.3,4.8)
    for x,y,w in((-6,58,4.6),(14,58,4),(34.5,79,3.4),(34.5,83,3.4),(-34.5,79,3.4),(-34.5,84,3.4),(33,86.5,4.6),(-20,86.8,4.6),(-10,87.0,4.6),(4,87,4.6),(16,86.8,4.6)):
        if y<55 or y>78: unit(b,x,y,31.5,w)
    for x,y in((-13.6,38.6),(-6.8,42),(2.3,37.5),(9.1,41),(14.8,36.4)): b.box('curb',x-1.3,x+1.3,y-1.3,y+1.3,31.4,32.1);leafy(b,(x,y,33),1.25,150,random.Random(int(x*9)),.85,s=.24)
    for x,y in((34.8,74.5),(-34.8,74.5),(25,87)): tank(b,x,y,31.5)
    # the helipad's ring and its H, plant on the other roof
    f=117.75+.42
    x,y=-14,73.9
    for r in(6.6,): 
        for t0,t1 in zip(np.linspace(0,2*math.pi,41),np.linspace(0,2*math.pi,41)[1:]): b.quad('mark',*[V(x+q*math.cos(t),y+q*math.sin(t),f) for q,t in((r,t0),(r,t1),(r-.45,t1),(r-.45,t0))])
    b.box('mark',x-2.2,x-1.5,y-2.6,y+2.6,f-.05,f+.01);b.box('mark',x+1.5,x+2.2,y-2.6,y+2.6,f-.05,f+.01);b.box('mark',x-1.5,x+1.5,y-.35,y+.35,f-.05,f+.01)
    for X,Y,w in((10,69,4.6),(10,74,4.6),(10,79,4.6),(18,70,3.4),(18,78,3.4)): unit(b,X,Y,117.7,w)
    tank(b,19,74,117.7)
