import numpy as np, math
from numba import njit, prange
def build(T,leaf=4):
    n=len(T); lo=T.min(1); hi=T.max(1); c=(lo+hi)/2; order=np.arange(n); nodes=[]  # lo,hi,left,right/start,count
    def rec(a,b):
        i=len(nodes); ix=order[a:b]; L=lo[ix].min(0); H=hi[ix].max(0); nodes.append(None)
        if b-a<=leaf: nodes[i]=(L,H,a,b-a); return i
        cc=c[ix]; ext=np.ptp(cc,axis=0); ax=int(ext.argmax()); mid=(b-a)//2
        # SAH-ish: try binned split
        best=None; s=np.argsort(cc[:,ax]); order[a:b]=ix[s]; ix=order[a:b]
        LL=np.minimum.accumulate(lo[ix]);HH=np.maximum.accumulate(hi[ix]);LR=np.minimum.accumulate(lo[ix][::-1])[::-1];HR=np.maximum.accumulate(hi[ix][::-1])[::-1]
        ar=lambda d:d[:,0]*d[:,1]+d[:,1]*d[:,2]+d[:,2]*d[:,0]
        cost=ar(HH-LL)[:-1]*np.arange(1,b-a)+ar(HR-LR)[1:]*np.arange(b-a-1,0,-1); mid=int(cost.argmin())+1
        if min(mid,b-a-mid)<(b-a)*.02: mid=(b-a)//2
        rec(a,a+mid); r=rec(a+mid,b); nodes[i]=(L,H,r,0); return i
    import sys; sys.setrecursionlimit(10000); rec(0,n)
    return np.array([np.concatenate([x[0],x[1]]) for x in nodes]),np.array([(x[2],x[3]) for x in nodes],np.int64),order
@njit(fastmath=True,cache=True)
def hit(B,I,V0,E1,E2,ox,oy,oz,dx,dy,dz,tmax,anyhit):
    ix=1/dx if abs(dx)>1e-12 else 1e12; iy=1/dy if abs(dy)>1e-12 else 1e12; iz=1/dz if abs(dz)>1e-12 else 1e12
    st=np.empty(64,np.int64); sp=1; st[0]=0; bt=tmax; bi=-1; bu=0.;bv=0.
    while sp>0:
        sp-=1; k=st[sp]; b=B[k]
        a=(b[0]-ox)*ix;c=(b[3]-ox)*ix; t0=min(a,c);t1=max(a,c)
        a=(b[1]-oy)*iy;c=(b[4]-oy)*iy; t0=max(t0,min(a,c));t1=min(t1,max(a,c))
        a=(b[2]-oz)*iz;c=(b[5]-oz)*iz; t0=max(t0,min(a,c));t1=min(t1,max(a,c))
        if t1<max(t0,0.) or t0>bt: continue
        if I[k,1]==0: st[sp]=I[k,0]; st[sp+1]=k+1; sp+=2; continue
        for j in range(I[k,0],I[k,0]+I[k,1]):
            ax,ay,az=E1[j,0],E1[j,1],E1[j,2]; cx,cy,cz=E2[j,0],E2[j,1],E2[j,2]
            px=dy*cz-dz*cy;py=dz*cx-dx*cz;pz=dx*cy-dy*cx; det=ax*px+ay*py+az*pz
            if abs(det)<1e-14: continue
            q=1/det; tx=ox-V0[j,0];ty=oy-V0[j,1];tz=oz-V0[j,2]; u=(tx*px+ty*py+tz*pz)*q
            if u<0 or u>1: continue
            qx=ty*az-tz*ay;qy=tz*ax-tx*az;qz=tx*ay-ty*ax; v=(dx*qx+dy*qy+dz*qz)*q
            if v<0 or u+v>1: continue
            t=(cx*qx+cy*qy+cz*qz)*q
            if t>1e-4 and t<bt:
                bt=t;bi=j;bu=u;bv=v
                if anyhit: return bt,bi,bu,bv
    return bt,bi,bu,bv
@njit(parallel=True,fastmath=True,cache=True)
def gbuf(B,I,V0,E1,E2,N,M,O,D):
    n=len(O); z=np.full(n,1e9); nn=np.zeros((n,3)); m=np.full(n,-1)
    for i in prange(n):
        t,j,u,v=hit(B,I,V0,E1,E2,O[i,0],O[i,1],O[i,2],D[i,0],D[i,1],D[i,2],1e8,False)
        if j>=0:
            z[i]=t; m[i]=M[j]
            for k in range(3): nn[i,k]=(1-u-v)*N[j,0,k]+u*N[j,1,k]+v*N[j,2,k]
    return z,nn,m
@njit(fastmath=True,cache=True)
def noise(x,y,z):
    def h(a,b,c): q=math.sin(a*127.1+b*311.7+c*74.7)*43758.5453; return q-math.floor(q)
    fx,fy,fz=math.floor(x),math.floor(y),math.floor(z); a,b,c=x-fx,y-fy,z-fz; a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c); s=0.
    for i in range(2):
        for j in range(2):
            for k in range(2): s+=h(fx+i,fy+j,fz+k)*(a if i else 1-a)*(b if j else 1-b)*(c if k else 1-c)
    return s
@njit(parallel=True,fastmath=True,cache=True)
def shade(B,I,V0,E1,E2,N,M,COL,ROU,EMI,O,D,sun,sunc,skyT,skyH,gnd,LP,LC,LD,nao,sj,age,zcut,floor,floorc,seed):
    """-> rgb, alpha, for one ray each. zcut: nothing seen below this height; floor: a ground plane at zcut of colour floorc"""
    n=len(O); R=np.zeros((n,4))
    for i in prange(n):
        np.random.seed(seed*1000003+i)
        ox,oy,oz=O[i];dx,dy,dz=D[i]
        t,j,u,v=hit(B,I,V0,E1,E2,ox,oy,oz,dx,dy,dz,1e8,False)
        tf=(zcut-oz)/dz if dz<-1e-9 else 1e9; onf=False
        if tf<t and zcut>-1e8:
            if not floor: continue
            onf=True;t=tf
        elif j<0: continue
        px,py,pz=ox+dx*t,oy+dy*t,oz+dz*t
        if onf: nx,ny,nz=0.,0.,1.; gx,gy,gz=0.,0.,1.; cr,cg,cb=floorc; ro=.5; er=eg=eb=0.
        else:
            nx=(1-u-v)*N[j,0,0]+u*N[j,1,0]+v*N[j,2,0];ny=(1-u-v)*N[j,0,1]+u*N[j,1,1]+v*N[j,2,1];nz=(1-u-v)*N[j,0,2]+u*N[j,1,2]+v*N[j,2,2]
            gx=E1[j,1]*E2[j,2]-E1[j,2]*E2[j,1];gy=E1[j,2]*E2[j,0]-E1[j,0]*E2[j,2];gz=E1[j,0]*E2[j,1]-E1[j,1]*E2[j,0]; q=1/max(1e-12,math.sqrt(gx*gx+gy*gy+gz*gz)); gx*=q;gy*=q;gz*=q
            if gx*dx+gy*dy+gz*dz>0: gx,gy,gz=-gx,-gy,-gz
            if nx*gx+ny*gy+nz*gz<0: nx,ny,nz=-nx,-ny,-nz
            q=1/max(1e-9,math.sqrt(nx*nx+ny*ny+nz*nz)); nx*=q;ny*=q;nz*=q
            m=M[j]; cr,cg,cb=COL[m,0],COL[m,1],COL[m,2]; ro=ROU[m]; er,eg,eb=EMI[m,0],EMI[m,1],EMI[m,2]
            if EMI[m,3]>0:
                w=noise(px*.42+3,py*.42,pz*.9); w=min(1,max(0,(w-.25)/.4)); w=.22+.78*w*w*(3-2*w); er*=w;eg*=w;eb*=w
            if age>0:
                a=noise(px*2.1,py*2.1,pz*.35)*.6+noise(px*9,py*9,pz*.8)*.4; k=1-age*(.45*max(0,a-.35)); cr*=k;cg*=k;cb*=k
                f=age*.10*noise(px*.8,py*.8,pz*.8); cr+=f*(.5-cr)*.3;cg+=f*(.5-cg)*.3;cb+=f*(.5-cb)*.3
        px+=gx*2e-3;py+=gy*2e-3;pz+=gz*2e-3
        lr=lg=lb=0.; sr=sg=sb=0.
        cv=-(nx*dx+ny*dy+nz*dz); fr=.04+.96*max(0.,1-max(cv,0.))**5
        # sun
        if sunc[0]>0:
            sx=sun[0]+sj*(np.random.random()-.5);sy=sun[1]+sj*(np.random.random()-.5);sz=sun[2]+sj*(np.random.random()-.5); q=1/math.sqrt(sx*sx+sy*sy+sz*sz); sx*=q;sy*=q;sz*=q
            c=nx*sx+ny*sy+nz*sz
            if c>0 and gx*sx+gy*sy+gz*sz>0 and hit(B,I,V0,E1,E2,px,py,pz,sx,sy,sz,1e8,True)[1]<0:
                lr+=c*sunc[0];lg+=c*sunc[1];lb+=c*sunc[2]
                hx,hy,hz=sx-dx,sy-dy,sz-dz; q=1/math.sqrt(hx*hx+hy*hy+hz*hz); e=max(0.,(nx*hx+ny*hy+nz*hz)*q); al=max(.02,ro*ro); dd=e*e*(al*al-1)+1; g=al*al/(math.pi*dd*dd)*.25*fr*c/max(.2,cv)*3
                g=min(g,3.); sr+=g*sunc[0];sg+=g*sunc[1];sb+=g*sunc[2]
        for q_ in range(len(LP)):
            lx,ly,lz=LP[q_,0]-px,LP[q_,1]-py,LP[q_,2]-pz; d2=lx*lx+ly*ly+lz*lz; d=math.sqrt(d2); lx/=d;ly/=d;lz/=d; c=nx*lx+ny*ly+nz*lz
            if c<=0: continue
            w=1.
            if LD[q_,3]>0: ca=-(lx*LD[q_,0]+ly*LD[q_,1]+lz*LD[q_,2]); w=min(1.,max(0.,(ca-.55)/.35))
            w*=c/(4*math.pi*math.pi*(d2+.05))
            if w*LC[q_].max()<2e-4: continue
            if hit(B,I,V0,E1,E2,px,py,pz,lx,ly,lz,d-.12,True)[1]<0: lr+=w*LC[q_,0];lg+=w*LC[q_,1];lb+=w*LC[q_,2]
        # sky and what lies round
        ax=0. if abs(nx)>.7 else 1.; ay=1.-ax; tx=ny*0-nz*ay;ty=nz*ax-nx*0;tz=nx*ay-ny*ax; q=1/math.sqrt(tx*tx+ty*ty+tz*tz); tx*=q;ty*=q;tz*=q; bx=ny*tz-nz*ty;by=nz*tx-nx*tz;bz=nx*ty-ny*tx
        ar=ag=ab=0.
        for s in range(nao):
            r1=(s+np.random.random())/nao; r2=np.random.random()*2*math.pi; r=math.sqrt(r1); h=math.sqrt(1-r1); a=r*math.cos(r2);b=r*math.sin(r2)
            wx=tx*a+bx*b+nx*h;wy=ty*a+by*b+ny*h;wz=tz*a+bz*b+nz*h
            t2,j2,_,_=hit(B,I,V0,E1,E2,px,py,pz,wx,wy,wz,1e8,False)
            if j2<0 or (zcut>-1e8 and wz<0 and (zcut-pz)/wz<t2):
                if wz>0: k=wz**.5; ar+=skyH[0]*(1-k)+skyT[0]*k;ag+=skyH[1]*(1-k)+skyT[1]*k;ab+=skyH[2]*(1-k)+skyT[2]*k
                else: ar+=gnd[0];ag+=gnd[1];ab+=gnd[2]
            else:
                m2=M[j2]; k=.38; ar+=COL[m2,0]*k*skyH[0]+.15*EMI[m2,0];ag+=COL[m2,1]*k*skyH[1]+.15*EMI[m2,1];ab+=COL[m2,2]*k*skyH[2]+.15*EMI[m2,2]
        lr+=ar/nao;lg+=ag/nao;lb+=ab/nao
        # gloss
        c=2*(nx*dx+ny*dy+nz*dz); wx=dx-c*nx+ro*ro*(np.random.random()-.5);wy=dy-c*ny+ro*ro*(np.random.random()-.5);wz=dz-c*nz+ro*ro*(np.random.random()-.5); q=1/math.sqrt(wx*wx+wy*wy+wz*wz); wx*=q;wy*=q;wz*=q
        g=fr*(1-ro)**.7
        t2,j2,_,_=hit(B,I,V0,E1,E2,px,py,pz,wx,wy,wz,1e8,False)
        if j2>=0: m2=M[j2]; sr+=g*COL[m2,0]*.6*skyH[0];sg+=g*COL[m2,1]*.6*skyH[1];sb+=g*COL[m2,2]*.6*skyH[2]
        elif wz>0: k=wz**.5; sr+=g*(skyH[0]*(1-k)+skyT[0]*k);sg+=g*(skyH[1]*(1-k)+skyT[1]*k);sb+=g*(skyH[2]*(1-k)+skyT[2]*k)
        else: sr+=g*gnd[0];sg+=g*gnd[1];sb+=g*gnd[2]
        R[i,0]=cr*lr+sr+er;R[i,1]=cg*lg+sg+eg;R[i,2]=cb*lb+sb+eb;R[i,3]=1
    return R
class Scene:
    def __init__(s,mats,T,M,N):
        s.mats=mats; s.B,s.I,o=build(T); T=T[o]; s.M=M[o].astype(np.int64); s.N=np.ascontiguousarray(N[o]); s.V0=T[:,0].copy(); s.E1=T[:,1]-T[:,0]; s.E2=T[:,2]-T[:,0]
    def g(s): return s.B,s.I,s.V0,s.E1,s.E2,s.N,s.M
def ortho(way,at,ppm,w,h,jx=0.,jy=0.,far=200):
    way=np.array(way,float); way/=np.linalg.norm(way)
    r=np.cross([0,0,1],way) if abs(way[2])<.99 else np.array([1.,0,0]); r/=np.linalg.norm(r); u=np.cross(way,r)
    X,Yy=np.meshgrid((np.arange(w)+.5+jx-w/2)/ppm,(h/2-np.arange(h)-.5-jy)/ppm); O=np.array(at,float)+way*far+X[...,None]*r+Yy[...,None]*u
    return O.reshape(-1,3),np.broadcast_to(-way,(w*h,3)).copy(),r,u
srgb=lambda c:np.where(c<=.0031308,12.92*c,1.055*np.clip(c,1e-9,None)**(1/2.4)-.055)
