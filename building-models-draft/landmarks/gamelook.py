"""The game's pictures of a landmark on a lot that is not square, cut into the square pieces the map sorts.
python gamelook.py stjohn|murray|waterfront|waterfront3|stjohn4|murray4 OUT [views] [day,night] [--ss 2]"""
import sys,os,json,math,importlib,time,zlib
import numpy as np,cv2,rt
from numba import njit,prange
from PIL import Image
import dress
T=20.;DIAG=T*math.sqrt(2);BASE=-.5
# lot: x0,y0, tiles along the front, tiles deep; turn: the model's front is turned to -y; pieces: (x,y,size) in tiles from the lot's low corner; PX: pixels a metre
CFG={'stjohn':dict(lot=(-9.85,-20,4,2),flip=True,px=1024/(2*DIAG),pieces=[(0,0,2),(2,0,2)],name='stJohnsCathedral2'),
'murray':dict(lot=(-8.8,-15.5,4,2),flip=False,px=1024/(2*DIAG),pieces=[(0,0,2),(2,0,2)],name='murrayHouse2r'),
'waterfront':dict(lot=(-40,-7.7,4,5),flip=False,px=1024/(4*DIAG),pieces=[(0,0,1),(1,0,1),(2,0,1),(3,0,1),(0,1,4)],name='waterfrontHotel'),
# the same hotel with planting down both sides, 100 m square, for the 3x3 commercial lots that had another hotel's picture
'waterfront3':dict(model='waterfront',lot=(-50,-7.7,5,5),flip=False,px=1024/(5*DIAG),pieces=[(0,0,5)],name='commercialBuilding3-13-H',crop=True),
# the church and Murray House with a garden down both sides, 80 m square, for the square lots old saves have them on
'stjohn4':dict(model='stjohn',lot=(-9.85,-40,4,4),flip=True,px=1024/(4*DIAG),pieces=[(0,0,4)],name='stJohnsCathedral3-01',crop='square'),
'murray4':dict(model='murray',lot=(-8.8,-35.5,4,4),flip=False,px=1024/(4*DIAG),pieces=[(0,0,4)],name='murrayHouse2-02',crop='square')}
VIEWS={'a':(1,-1),'b':(-1,-1),'c':(-1,1),'d':(1,1)}
@njit(fastmath=True)
def h3(a,b,c): q=math.sin(a*127.1+b*311.7+c*74.7)*43758.5453;return q-math.floor(q)
@njit(fastmath=True)
def vn(x,y,z):
    fx,fy,fz=math.floor(x),math.floor(y),math.floor(z);a,b,c=x-fx,y-fy,z-fz;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);s=0.
    for i in range(2):
        for j in range(2):
            for k in range(2): s+=h3(fx+i,fy+j,fz+k)*(a if i else 1-a)*(b if j else 1-b)*(c if k else 1-c)
    return s
@njit(fastmath=True)
def fb(x,y,z): return .50*vn(x,y,z)+.26*vn(2.1*x+5,2.1*y+9,2.1*z)+.15*vn(4.3*x+1,4.3*y,4.3*z+7)+.09*vn(8.7*x,8.7*y+3,8.7*z)
@njit(fastmath=True)
def ss(a,b,x): t=min(1.,max(0.,(x-a)/(b-a)));return t*t*(3-2*t)
# kinds: 0 plain, 1 wall, 2 ashlar wall, 3 flat roof, 4 tiles, 5 paving, 6 leaf, 7 glass, 8 cladding in courses, 9 trim stone, 10 roughcast
@njit(parallel=True,fastmath=True)
def wear(P,N,m,KIND,X,AGE):
    """multiplies the lit picture by what the paint and the weather do at each point"""
    n=len(m)
    for i in prange(n):
        if m[i]<0: continue
        k=KIND[m[i]]
        if k==0: 
            g=.82+.32*fb(P[i,0]*1.1,P[i,1]*1.1,P[i,2]*1.1)
            for c in range(3): X[i,c]*=g
            continue
        x,y,z=P[i,0],P[i,1],P[i,2];nx,ny,nz=abs(N[i,0]),abs(N[i,1]),N[i,2];u=x if ny>nx else y
        r,g,b=1.,1.,1.
        if k in(1,2,8,9,10):
            f=fb(x*.16,y*.16,z*.11);t=ss(.34,.66,f);r=1-AGE*(.26-.30*t);g=1-AGE*(.29-.32*t);b=1-AGE*(.34-.37*t)            # broad blotches
            side=1. if nz<.5 else .35
            st=ss(.50,.72,.55*vn(u*.85+17,7.,z*.045)+.45*vn(u*2.3,3.,z*.10))*side*(.55 if k!=9 else .40)*AGE   # rain down the walls
            r*=1-st*.62;g*=1-st*.66;b*=1-st*.72
            q=ss(.66,.80,vn(u*1.7+29,1.,z*.06))*side*.25*AGE;r*=1-q*.25;g*=1-q*.5;b*=1-q*.7
            if k==2:                                                     # ashlar: block to block, and the joints
                cz=z/.47;row=math.floor(cz);cu=u/.95+.5*(row%2);s=.90+.20*h3(math.floor(cu),row,3.);r*=s;g*=s;b*=s
                e=min(abs(cz-round(cz))*.47,abs(cu-round(cu))*.95)
                if e<.035: r*=.72;g*=.70;b*=.68
            if k==8:
                cz=z/.885;e=abs(cz-round(cz))*.885;s=.94+.12*h3(math.floor(u/1.3),math.floor(cz),5.);r*=s;g*=s;b*=s
                if e<.05: r*=.74;g*=.73;b*=.72
            if k==10:
                s=.88+.24*vn(x*5,y*5,z*5);r*=s;g*=s;b*=s
        elif k==3:
            f=ss(.45,.64,fb(x*.30+31,y*.30,1.));r=1.05-.45*f;g=1.05-.47*f;b=1.02-.48*f;f=ss(.60,.70,vn(x*.9,y*.9,71.))*.25;r+=f;g+=f;b+=f*.9
            e=min(abs(x/3.1-round(x/3.1)),abs(y/3.1-round(y/3.1)))*3.1
            if e<.05: r*=.75;g*=.75;b*=.75
        elif k==4:
            row=math.floor(z/.20);s=.80+.34*h3(math.floor((x+y)/.45),row,1.)+.10*fb(x*.4,y*.4,z*.4)
            fr=z/.20-row;s*=.80+.26*fr                                    # the lip of each course
            f=ss(.52,.72,fb(x*.12+3,y*.12,z*.05));r=s*(1+.34*f);g=s*(1+.20*f);b=s*(1+.10*f);f=ss(.60,.74,fb(x*.25,y*.25+40,z*.1))*.4;r*=1-f;g*=1-f*.85;b*=1-f
        elif k==5:
            if nz>.5:
                w,h=1.05,.52;ro=math.floor(y/h);cu=x/w+.5*(ro%2);s=.80+.34*h3(math.floor(cu),ro,7.);e=min(abs(y/h-round(y/h))*h,abs(cu-round(cu))*w)
                if e<.045: s*=.62
                f=fb(x*.22,y*.22,2.);t=ss(.3,.7,f);r=s*(.80+.30*t);g=s*(.78+.31*t);b=s*(.74+.32*t)
            else: r=g=b=.7
        elif k==6:
            s=.62+.80*fb(x*1.9,y*1.9,z*1.9);r=s*(.85+.3*vn(x*.5,y*.5,z*.5));g=s;b=s*.9
        elif k==7:
            cx,cz=math.floor(u/1.45),math.floor(z/1.75);h=h3(cx,cz,math.floor((x+y-u)/3));s=.65+.9*h;r=g=b=s
            if h>.80: r=g=b=3.4;r*=1.10;b*=.86                           # a drawn curtain
        X[i,0]*=r;X[i,1]*=g;X[i,2]*=b
KN={1:'inner inner flat2 hut soffit',2:'stone stone2 granite bronze pier',3:'flat',4:'roof rib',5:'paving flag',6:'leaf1 leaf2 leaf3 flower flower2 bush grasslawn',7:'glass',8:'tower',9:'trim curb step ridge mark',10:'wall'}
KINDS={w:k for k,v in KN.items() for w in v.split()}
def kinds(mats,n): return np.array([(3 if x=='roof' else 2 if x=='wall' else KINDS.get(x,0)) if n=='waterfront' else KINDS.get(x,0) for x in mats])
@njit(parallel=True,fastmath=True)
def smooth(I,z,N,m,w,h,rad):
    """the light alone, evened out over each surface: no grain from the few rays"""
    o=np.empty_like(I)
    for y in prange(h):
        for x in range(w):
            i=y*w+x
            if m[i]<0: continue
            a=b=c=t=0.
            for dy in range(-rad,rad+1):
                for dx in range(-rad,rad+1):
                    Y,X=y+dy,x+dx
                    if Y<0 or X<0 or Y>=h or X>=w: continue
                    j=Y*w+X
                    if m[j]<0 or abs(z[j]-z[i])>.35 or N[j,0]*N[i,0]+N[j,1]*N[i,1]+N[j,2]*N[i,2]<.9: continue
                    d=abs(I[j,1]-I[i,1]);k=math.exp(-(dx*dx+dy*dy)/(rad*rad*.9)-d*d*3.);a+=I[j,0]*k;b+=I[j,1]*k;c+=I[j,2]*k;t+=k
            o[i,0]=a/t;o[i,1]=b/t;o[i,2]=c/t
    return o
def ink(rgb,z,n,m,mats,px,w):
    soft=np.array([any(q.startswith(s) for s in('leaf','flower','soil','bush','mull','iron','rail2','fan','rib','lead','awn','paving','flag','joint','palmtrunk','lattice','glass')) for q in mats]+[True]);S=soft[m];L=np.zeros(z.shape,np.float32);E=L.copy();a=lambda A,i,x:np.roll(A,-i,x);step=.75
    for ax in(0,1):
        j=np.abs(a(z,1,ax)-z);bd=np.abs(a(z,1,ax)-2*z+a(z,-1,ax));v=((bd>step)&(j>step)).astype(np.float32);v*=np.where(S&a(S,1,ax),.35,1);L=np.maximum(L,v);E=np.maximum(E,((a(n,1,ax)*n).sum(-1)<.80)&~S&~a(S,1,ax))
    L=cv2.GaussianBlur(L,(0,0),.7*w);E=cv2.GaussianBlur(E.astype(np.float32),(0,0),.6*w);k=1.25*w**.8
    return rgb*np.clip(1-.62*np.minimum(L*k,1)-.26*np.minimum(E*k,1),.15,1)[...,None]
def grade(rgb,mask,amount=1.):
    m=mask[...,None].astype(np.float32);rgb=rgb.astype(np.float32);blur=cv2.GaussianBlur(rgb*m,(0,0),5)/np.maximum(cv2.GaussianBlur(mask.astype(np.float32),(0,0),5),.05)[...,None];o=rgb+(rgb-blur)*.45*amount;f=cv2.GaussianBlur(o,(0,0),.9);o=np.clip(o+(o-f)*.6*amount,0,1)
    o=o*(1-.55*amount)+(o*o*(3-2*o))*.55*amount;L=o.mean(-1,keepdims=True);o=L+(o-L)*(1+.12*amount);return np.clip(o*(1+np.array([.03,.005,-.035])*amount),0,1)
def main(name,out,views='abcd',looks=('day','night'),SS=2,parts=True):
    cfg=CFG[name];full=name;M=importlib.import_module(cfg.get('model',name));dress.LAMPS.clear();b=M.build();getattr(dress,name)(b);name=cfg.get('model',name);mats,Tr,Mi,No=b.done();paint={**dress.MATS,**M.PAINT}
    x0,y0,nx,ny=cfg['lot'];lamps=np.array(dress.LAMPS+getattr(M,'GLOW',[]),float).reshape(-1,3)
    if cfg['flip']:
        cx,cy=2*x0+nx*T,2*y0+ny*T;f=np.array([-1,-1,1.]);Tr=Tr*f+[cx,cy,0];No=No*f;lamps=lamps*f+[cx,cy,0]
    S=rt.Scene(mats,Tr,Mi,No);KI=kinds(mats,name);n=len(mats);COL=np.array([paint[q][0] for q in mats]);RO=np.array([paint[q][1] for q in mats]);px=cfg['px'];top=Tr[...,2].max()+1
    os.makedirs(f'{out}/night',exist_ok=True);meta={};q=lambda *a:np.array(a,float);no=np.zeros((0,3))
    for v in views:
        W_=np.array([*VIEWS[v],math.sqrt(2)*math.tan(math.radians(30))]);W_/=np.linalg.norm(W_);r=np.cross([0,0,1],W_);r/=np.linalg.norm(r);up=np.cross(W_,r)
        cs=np.array([(x0+i*nx*T,y0+j*ny*T,BASE) for i,j in((0,0),(1,0),(1,1),(0,1))]);a,e=cs@r,cs@up;mg=24/px;L0,L1=a.min()-mg,a.max()+mg;B0=e.min()-mg;B1=max((Tr.reshape(-1,3)@up).max()+mg,e.max());w,h=int((L1-L0)*px),int((B1-B0)*px);O0=r*(L0+L1)/2+up*(B0+B1)/2
        pix=lambda p:((np.dot(p,r)-L0)*px,(B1-np.dot(p,up))*px);O,D,_,_=rt.ortho(W_,O0,px*SS,w*SS,h*SS,far=300)
        # the pixel grid the cut uses: redo with exact edges
        X_,Y_=np.meshgrid(L0+(np.arange(w*SS)+.5)/(px*SS),B1-(np.arange(h*SS)+.5)/(px*SS));O=(X_[...,None]*r+Y_[...,None]*up+W_*400).reshape(-1,3);D=np.broadcast_to(-W_,O.shape).copy()
        z,N,m=rt.gbuf(*S.g(),O,D);P=O+D*np.where(z<1e8,z,0)[:,None];s=q(0,0,1.15)-r*.75+q(W_[0],W_[1],0)*.55;s/=np.linalg.norm(s)
        for look in looks:
            t=time.time();EM=np.zeros((n,4))
            if look=='day': A=(q(1.04,.985,.90),q(.33,.365,.42),q(.42,.44,.455),q(.19,.185,.175));LP=LC=no;LD=np.zeros((0,4))
            else:
                A=(q(0,0,0),q(.050,.066,.115),q(.060,.072,.11),q(.02,.022,.03));LP=lamps;LC=np.tile(q(1.,.70,.38)*190,(len(lamps),1));LD=np.zeros((len(lamps),4))
            R=rt.shade(*S.g(),COL,RO,EM,O,D,s,*A,LP,LC,LD,7 if look=='day' else 5,.014,0.,-1e9,False,(0,0,0),7)
            al0=np.maximum(COL[np.maximum(m,0)],.004);I=smooth(R[:,:3]/al0,z,N,m,w*SS,h*SS,4);I=smooth(I,z,N,m,w*SS,h*SS,3);I[m<0]=0;X=I*al0;wear(P,N,m,KI,X,{'stjohn':.5,'murray':.8,'waterfront':.55}[name])
            if look=='night':
                # lit rooms: whole panes, steady; the street floor and the lamps first
                gl=np.isin(m,[i for i,x in enumerate(mats) if 'glass' in x and x!='lampglass']);u=np.where(np.abs(N[:,1])>np.abs(N[:,0]),P[:,0],P[:,1]);c,zc={'stjohn':(5.,40.),'murray':(3.67,3.55),'waterfront':(1.75,3.55)}[name];hh=np.sin(np.floor(u/c)*12.9898+np.floor(P[:,2]/zc)*78.233+np.floor((P[:,0]+P[:,1]-u)/4)*37.7)*43758.5453;hh-=np.floor(hh)
                share={'stjohn':1.1,'murray':.85,'waterfront':.46}[name];on=gl&((hh<share)|(P[:,2]<6))&(np.abs(N[:,2])<.5);tone=np.stack([1.0+0*hh,.62+.12*hh,.26+.22*hh],1);X[on]=tone[on]*(.75+.5*hh[on])[:,None]
                for nm,col in(('lampglass',(1.6,1.25,.75)),('shop',(1.15,.72,.30)),('warm',(1.0,.66,.28)),('gold',(1.3,.85,.35)),('curtain glass',(.95,.60,.27)),('inner',None)):
                    if nm not in mats: continue
                    mk=m==mats.index(nm)
                    if col: X[mk]=np.array(col)*(.75+.45*hh[mk])[:,None] if nm!='lampglass' else col
                    else: X[mk]+=COL[mats.index(nm)]*np.array([1.,.66,.34])*.62
            al=(m>=0).astype(np.float32).reshape(h*SS,w*SS);X[m<0]=0;X=X.reshape(h*SS,w*SS,3).astype(np.float32);X=np.where(X>.7,.7+.3*(1-np.exp(-(X-.7)/.45)),X)
            if look=='night': X=X+cv2.GaussianBlur(np.clip(X-.45,0,1),(0,0),3.2*SS)*.55+cv2.GaussianBlur(np.clip(X-.45,0,1),(0,0),9*SS)*.25
            A_=cv2.resize(al,(w,h),interpolation=cv2.INTER_AREA);C=cv2.resize(X*al[...,None],(w,h),interpolation=cv2.INTER_AREA)/np.maximum(A_,1e-3)[...,None];C=np.clip(rt.srgb(np.clip(C,0,1)),0,1)
            g=lambda Q,k=None:Q.reshape(h*SS,w*SS,*( [3] if k else []))[::SS,::SS];zz=np.where(g(z)<1e8,g(z),5000);C=ink(C,zz,g(N,3),g(m),mats,px,1.0 if px<10 else 1.45)
            if look=='day': C=grade(C,A_>.5,.72)
            whole=(np.dstack([C,A_])*255+.5).clip(0,255).astype(np.uint8);Image.fromarray(whole).save(f"{out}/{full}-{v}-{look}.png")
            if parts:
                PP=g(P,3);tx=np.clip((PP[...,0]-x0)/T,0,nx-1e-6);ty=np.clip((PP[...,1]-y0)/T,0,ny-1e-6);part=np.full((h,w),-1)
                for i,(a0,b0,sz) in enumerate(cfg['pieces']): part[(tx>=a0)&(tx<a0+sz)&(ty>=b0)&(ty<b0+sz)]=i
                part[g(m)<0]=-1
                for i,(a0,b0,sz) in enumerate(cfg['pieces']):
                    mk=cv2.dilate((part==i).astype(np.uint8),np.ones((5,5),np.uint8)).astype(np.float32);cc=[pix(np.array([x0+(a0+j*sz)*T,y0+(b0+k*sz)*T,BASE])) for j,k in((0,0),(1,0),(1,1),(0,1))];lf,rg,fr=min(cc),max(cc),max(cc,key=lambda c:c[1])
                    cw=1024 if sz>1 else 512;ys=np.where((A_*mk).max(1)>0)[0];tall=fr[1]+8-ys[0];ch=int(tall+4) if cfg.get('crop') is True else next(k for k in(256,512,1024,2048,4096) if k>=tall+2)
                    Xo,Yo=round((lf[0]+rg[0])/2-cw/2),round(fr[1]+8-ch);o=np.zeros((ch,cw,4),np.float32);sy,sx=max(0,Yo),max(0,Xo);ey,ex=min(h,Yo+ch),min(w,Xo+cw);o[sy-Yo:ey-Yo,sx-Xo:ex-Xo]=np.dstack([C,A_*mk])[sy:ey,sx:ex]
                    fn=cfg['name'] if cfg.get('crop') else f"{cfg['name']}-{v}{i+1}";meta[fn]=dict(left=[round(lf[0]-Xo,2),round(lf[1]-Yo,2)],front=[round(fr[0]-Xo,2),round(fr[1]-Yo,2)],right=[round(rg[0]-Xo,2),round(rg[1]-Yo,2)],size=[cw,ch])
                    Image.fromarray((o*255+.5).clip(0,255).astype(np.uint8)).save(f"{out}/{'night/' if look=='night' else ''}{fn}.png",optimize=True)
            print(full,v,look,(w,h),round(time.time()-t),'s',flush=True)
    f=f'{out}/{full}.json';old=json.load(open(f)) if os.path.exists(f) else {};json.dump({**old,**meta},open(f,'w'),indent=1)
if __name__=='__main__':
    a=sys.argv;main(a[1],a[2],a[3] if len(a)>3 else 'abcd',a[4].split(',') if len(a)>4 else ('day','night'),int(a[5]) if len(a)>5 else 2)
