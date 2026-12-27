"""Bocas de teste com resposta conhecida: anatomia BodyParts3D (CC BY-SA 2.1 JP, DBCLS) via Dental Scope, com dentes movidos, gastos, ausentes e gengiva retraida, passada por um 'scanner' simulado."""
import numpy as np, json
from scipy.ndimage import gaussian_filter, binary_closing, label, distance_transform_edt as edt
from skimage.measure import marching_cubes
from scipy.spatial import cKDTree
MT=json.load(open('/tmp/bp/core.json')); FB=np.fromfile('/tmp/bp/core.f32','<f4')
def pega(n):
    m=[x for x in MT if x['n'].strip('/').split('/')[-1]==n or x['n'].strip('/')==n][0]; t=FB[m['off']//4:m['off']//4+m['t']*9].reshape(-1,3,3).astype(float)*10; return np.stack([t[...,0],-t[...,2],t[...,1]],-1)[:,[0,1,2]]
def cheio(T,o,sh,h):
    """ocupacao por paridade em colunas z"""
    V=np.zeros(sh,np.int8); A=(T-o)/h; x0=np.ceil(A[:,:,0].min(1)).astype(int).clip(0); x1=np.floor(A[:,:,0].max(1)).astype(int).clip(None,sh[0]-1); y0=np.ceil(A[:,:,1].min(1)).astype(int).clip(0); y1=np.floor(A[:,:,1].max(1)).astype(int).clip(None,sh[1]-1)
    eps=1e-5; L=[]
    for i in np.nonzero((x1>=x0)&(y1>=y0))[0]:
        a,b,c=A[i]; X,Y=np.meshgrid(np.arange(x0[i],x1[i]+1)+eps,np.arange(y0[i],y1[i]+1)+eps*1.7,indexing='ij'); d=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
        if abs(d)<1e-12: continue
        u=((X-a[0])*(c[1]-a[1])-(Y-a[1])*(c[0]-a[0]))/d; v=((b[0]-a[0])*(Y-a[1])-(b[1]-a[1])*(X-a[0]))/d; k=(u>=0)&(v>=0)&(u+v<=1)
        if k.any(): z=a[2]+u[k]*(b[2]-a[2])+v[k]*(c[2]-a[2]); L.append(np.c_[X[k].astype(int),Y[k].astype(int),np.ceil(z).astype(int).clip(0,sh[2]-1)])
    L=np.concatenate(L); np.add.at(V,(L[:,0],L[:,1],L[:,2]),1); return np.cumsum(V%2,axis=2)%2==1
def suave(rg,n,amp,k=3): x=np.linspace(0,1,n); return amp*sum(rg.normal()/(q+1)*np.cos(np.pi*q*x+rg.uniform(0,6)) for q in range(1,k+1))
def boca(seed,jaw,nivel=1.,h=.2):
    rg=np.random.default_rng(seed*2+(jaw=='upper')); O=[18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28] if jaw=='upper' else [48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38]; sg=1 if jaw=='lower' else -1
    G=pega('gingiva-'+jaw); D={f:pega(f'tooth-{f}') for f in O}; falta=set()
    if rg.random()<.45: falta|={O[0],O[-1]}
    for f in O:
        if rg.random()<.05*nivel: falta.add(f)
    wx,wy=1+rg.normal()*.05*nivel,1+rg.normal()*.05*nivel; al=rg.normal()*.0015*nivel; esc=1+rg.normal()*.05
    def arc(T): Q=T*np.array([wx,wy,1])*esc; Q=Q.copy(); Q[...,0]*=1+al*(Q[...,1]); return Q
    apin=nivel*rg.choice([.4,1.,1.8]); G=arc(G); info=dict(faltam=sorted(falta),apinhamento=apin); des=rg.uniform(0,1.1)*nivel; rec=np.clip(suave(rg,16,1.,3)+rg.uniform(-.3,1.3)*nivel,0,3.)
    cen=[]
    for i,f in enumerate(O):
        T=D[f]*1.; c=(T.reshape(-1,3).min(0)+T.reshape(-1,3).max(0))/2; e=1+rg.normal()*.04*nivel; T=(T-c)*[e,e,1+rg.normal()*.03*nivel]+c; T=arc(T); c=(T.reshape(-1,3).min(0)+T.reshape(-1,3).max(0))/2
        a=np.radians(rg.normal()*7*apin); b=np.radians(rg.normal(size=2)*4*nivel); Rz=np.array([[np.cos(a),-np.sin(a),0],[np.sin(a),np.cos(a),0],[0,0,1]]); Rx=np.array([[1,0,0],[0,np.cos(b[0]),-np.sin(b[0])],[0,np.sin(b[0]),np.cos(b[0])]]); Ry=np.array([[np.cos(b[1]),0,np.sin(b[1])],[0,1,0],[-np.sin(b[1]),0,np.cos(b[1])]]); r=c[:2]-np.array([0,10.]); r/=np.linalg.norm(r); T=(T-c)@(Rz@Rx@Ry).T+c+np.r_[r*rg.normal()*.45*apin,rg.normal()*.3*nivel]
        D[f]=T; cen.append(c[:2])
    cen=np.array(cen); tudo=np.concatenate([G.reshape(-1,3)]+[t.reshape(-1,3) for t in D.values()]); lo=tudo.min(0)-2; hi=tudo.max(0)+2; sh=tuple(np.ceil((hi-lo)/h).astype(int)); own=np.zeros(sh,np.uint8); g=cheio(G,lo,sh,h)
    XY=np.stack(np.meshgrid(lo[0]+np.arange(sh[0])*h,lo[1]+np.arange(sh[1])*h,indexing='ij'),-1); dd,ii=cKDTree(cen).query(XY.reshape(-1,2),k=3); w=1/(dd+1.)**3; R=((rec[ii]*w).sum(1)/w.sum(1)).reshape(sh[:2]); Z=np.arange(sh[2])
    s=np.round(R/h).astype(int)*sg; ix=(Z[None,None]+s[...,None]).clip(0,sh[2]-1); g=np.take_along_axis(g,ix,2)
    topog=np.where(g,Z[None,None],-1 if sg>0 else 9999); topog=topog.max(2) if sg>0 else topog.min(2)
    for f in O:
        t=cheio(D[f],lo,sh,h); 
        if f in falta:
            k=t.any(2); a,b=np.nonzero(k); q=topog[a.min()-8:a.max()+9,b.min()-8:b.max()+9]; q=q[(q>=0)&(q<9999)]; lim=np.quantile(q,.5 if sg>0 else .5); m=(Z<=lim) if sg>0 else (Z>=lim); from scipy.ndimage import binary_dilation as bd; kk=bd(k,iterations=4); g|=kk[...,None]&m[None,None]
        else:
            z=np.nonzero(t.any((0,1)))[0]; cor=des/h*(1 if f%10>3 else .8); m=(Z<=z.max()-cor) if sg>0 else (Z>=z.min()+cor); own[t&m[None,None]&(own==0)]=f
    g=(np.cumsum(g[...,::-1],2)[...,::-1]>0) if sg>0 else (np.cumsum(g,2)>0); solid=(own>0)|g
    # fresta fina junto da raiz: o aparelho nao entra ali
    from scipy.ndimage import median_filter, maximum_filter, minimum_filter
    tg=np.where(g,Z[None,None],-1 if sg>0 else 9999); tg=tg.max(2) if sg>0 else tg.min(2); vz=~g.any(2); di,ij=edt(vz,return_indices=True); tg=np.where(vz&(di<14),tg[ij[0],ij[1]],tg); tg=np.where((tg<0)|(tg>=9999),0 if sg>0 else sh[2],tg); tg=minimum_filter(maximum_filter(tg,61),61) if sg>0 else maximum_filter(minimum_filter(tg,61),61); S2=binary_closing(np.pad(solid,((8,8),(8,8),(0,0))),structure=np.ones((3,3,1),bool),iterations=5)[8:-8,8:-8]; fundo=(Z[None,None]<tg[...,None]-5) if sg>0 else (Z[None,None]>tg[...,None]+5); S2|=solid
    from scipy.ndimage import binary_fill_holes
    for zz in range(sh[2]): S2[:,:,zz]=binary_fill_holes(S2[:,:,zz])
    solid|=S2&fundo
    zc=np.nonzero(g.any((0,1)))[0]; 
    F=gaussian_filter(solid.astype(np.float32),.9); F=np.maximum(F,gaussian_filter(binary_closing(solid,iterations=1).astype(np.float32),.8)); V,I,_,_=marching_cubes(F,.5); V=V*h+lo+rg.normal(size=V.shape)*.012
    # so o que o aparelho ve: componente maior, recorte do vestibulo, sem o lado de dentro
    T=V[I]; c=T.mean(1); td,ti=edt(own==0,return_indices=True); q=np.round((c-lo)/h).astype(int).clip(0,np.array(sh)-1); f=own[tuple(ti[:,q[:,0],q[:,1],q[:,2]])]; dT=td[q[:,0],q[:,1],q[:,2]]*h; dG=(edt(~g)[q[:,0],q[:,1],q[:,2]])*h; lab=np.where(dT<=dG+.0,f,1).astype(int); tq=tg[q[:,0],q[:,1]]; lab[(lab>1)&(((tq-q[:,2])*sg*h)>1.2)&(tq>=0)&(tq<9999)]=0
    N=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); 
    if (N*(c-c.mean(0))).sum()<0: T=T[:,[0,2,1]]; N=-N
    ref=np.median([np.nonzero(own.any((0,1)))[0][[0,-1]]],0)*h+lo[2]; mg=[]
    cz=[]; 
    for F_ in O:
        k=lab==F_
        if k.sum()>50: cz.append(np.quantile(c[k,2]*sg,.03))
    corte=min(cz)-rg.uniform(2.,6.); fica=c[:,2]*sg>corte
    # visivel de cima com folga: raio de saida pelo lado da oclusal ou lateral
    T,lab=T[fica],lab[fica]; from motor import Malha; from scipy.sparse.csgraph import connected_components
    M=Malha(T); _,l=connected_components(M.W,directed=False); a=np.bincount(l,M.ar); k=l==a.argmax(); return T[k].astype(float),lab[k],info
