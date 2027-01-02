"""The plain models, in metres, as .glb (Blender opens them). python export.py OUT [stjohn murray waterfront]"""
import sys,os,json,struct,importlib
import numpy as np
def glb(mesh,paint,fn):
    mats,T,M,N=mesh;bins=b'';bv=[];ac=[];ms=[];nd=[];mt=[]
    def add(a,tgt,ty,ct,mm=False):
        nonlocal bins
        d=a.tobytes();bv.append(dict(buffer=0,byteOffset=len(bins),byteLength=len(d),target=tgt));bins+=d+b'\0'*(-len(d)%4);x=dict(bufferView=len(bv)-1,componentType=ct,count=len(a),type=ty)
        if mm:x.update(min=a.min(0).tolist(),max=a.max(0).tolist())
        ac.append(x);return len(ac)-1
    R=lambda a:np.stack([a[...,0],a[...,2],-a[...,1]],-1).astype(np.float32)
    for i,m in enumerate(mats):
        s=M==i;v=np.hstack([R(T[s]).reshape(-1,3),R(N[s]).reshape(-1,3)]);q,ix=np.unique(np.round(v,4),axis=0,return_inverse=True);q=q.astype(np.float32);c,r=paint[m]
        mt.append(dict(name=m,doubleSided=True,pbrMetallicRoughness=dict(baseColorFactor=[*c,1],roughnessFactor=r,metallicFactor=0)))
        ms.append(dict(name=m,primitives=[dict(attributes=dict(POSITION=add(q[:,:3].copy(),34962,'VEC3',5126,True),NORMAL=add(q[:,3:].copy(),34962,'VEC3',5126)),indices=add(ix.ravel().astype(np.uint32),34963,'SCALAR',5125),material=i)]));nd.append(dict(name=m,mesh=i))
    g=dict(asset=dict(version='2.0'),scene=0,scenes=[dict(nodes=list(range(len(nd))))],nodes=nd,meshes=ms,materials=mt,accessors=ac,bufferViews=bv,buffers=[dict(byteLength=len(bins))]);j=json.dumps(g).encode();j+=b' '*(-len(j)%4)
    open(fn,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(j)+len(bins))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(bins),b'BIN\0')+bins)
out=sys.argv[1];os.makedirs(out,exist_ok=True)
for n in sys.argv[2:] or ('stjohn','murray','waterfront'):
    M=importlib.import_module(n);mesh=M.build().done();glb(mesh,M.PAINT,f'{out}/{n}.glb');V=mesh[1].reshape(-1,3);print(n,len(mesh[1]),'triangles',V.min(0).round(1),V.max(0).round(1))
