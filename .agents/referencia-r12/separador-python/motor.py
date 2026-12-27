"""Separa gengiva e dentes de um escaneamento sem clique, sem pintura e sem ajuste por boca. Tudo em mm e medido na malha."""
import numpy as np, time
from scipy.sparse import coo_matrix, csr_matrix, diags
from scipy.sparse.csgraph import maximum_flow, breadth_first_order, dijkstra, connected_components
from scipy.sparse.linalg import cg
from scipy.spatial import cKDTree
LARG={'upper':[0,8.6,6.8,7.7,7.1,6.8,10.2,9.6,9.0],'lower':[0,5.3,5.9,6.9,7.1,7.2,11.2,10.6,10.4]}
def un(v): return v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-12)
class Malha:
    def __init__(s,T):
        s.T=T; P,I=np.unique(np.round(T.reshape(-1,3),4),axis=0,return_inverse=True); I=I.reshape(-1,3); s.P,s.I=P,I; s.n=len(T); s.c=T.mean(1)
        N=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); s.ar=np.linalg.norm(N,axis=1)/2; s.N=N/2
        e=np.sort(np.concatenate([I[:,[0,1]],I[:,[1,2]],I[:,[2,0]]]),1); f=np.tile(np.arange(s.n),3); k=e[:,0].astype(np.int64)*(len(P)+1)+e[:,1]; o=np.argsort(k,kind='stable'); k,f,e=k[o],f[o],e[o]
        ig=np.r_[False,k[1:]==k[:-1]]; pr=np.r_[ig[1:],False]; q=np.nonzero(pr)[0]; s.a,s.b=f[q],f[q+1]; z=s.a!=s.b; s.a,s.b=s.a[z],s.b[z]; ee=e[q][z]; s.ee=ee; s.ln=np.linalg.norm(P[ee[:,0]]-P[ee[:,1]],axis=1)
        s.borda=np.unique(e[~ig&~pr]); s.passo=np.linalg.norm(s.c[s.b]-s.c[s.a],axis=1)+1e-6
        s.W=s.mat(np.ones(len(s.a))); s.G=s.mat(s.passo); s.grau=np.asarray(s.W.sum(1)).ravel()
    def mat(s,w): return coo_matrix((np.r_[w,w],(np.r_[s.a,s.b],np.r_[s.b,s.a])),(s.n,s.n)).tocsr()
    def liso(s,x,sig):  # suaviza com raio em mm, nao em voltas: independe do tamanho do triangulo
        h=np.median(s.passo); n=max(1,int(round((sig/h)**2*1.5))); w=s.ar[:,None] if x.ndim>1 else s.ar; A=x*w; B=s.ar.copy()
        for _ in range(n): A=(A+s.W@A)/2 if 0 else A+s.W@A; B=B+s.W@B; m=B.max(); A/=m; B/=m
        return A/(B[:,None] if x.ndim>1 else B)
    def dist(s,ix,lim=np.inf):
        d=dijkstra(s.G,indices=ix,min_only=True,limit=lim); return d
def limpa(T):
    M=Malha(T); k,l=connected_components(M.W,directed=False); a=np.bincount(l,M.ar); return l==a.argmax(), M
def pose(M,mand):
    """z = para a oclusal, y = para tras, x = esquerda do paciente (positivo)."""
    w=M.ar/M.ar.sum(); m=(M.c*w[:,None]).sum(0); X=M.c-m; ev,V=np.linalg.eigh((X*w[:,None]).T@X); z=V[:,0]
    n=(M.N@z).sum()  # superficie aberta: a soma das normais aponta para o lado oclusal
    if n<0: z=-z
    # refina: plano dos pontos altos (cuspides) por quadrante angular
    for it in range(4):
        u=un(np.cross(z,V[:,2] if abs(z@V[:,2])<.9 else V[:,1])); v=np.cross(z,u); p=np.c_[X@u,X@v]; h=X@z; ang=np.arctan2(p[:,1],p[:,0]); k=((ang+np.pi)/(2*np.pi)*48).astype(int)%48; ids=[]
        for q in range(48):
            i=np.nonzero(k==q)[0]
            if len(i)>50: ids.append(i[np.argmax(h[i])])
        A=np.c_[p[ids],np.ones(len(ids))]; y=h[ids]; wt=np.ones(len(ids))
        for _ in range(12): s_=np.linalg.lstsq(A*wt[:,None],y*wt,rcond=None)[0]; r=y-A@s_; wt=np.where(r<0,1/(1+(r/1.)**2),1)
        g=s_[:2]; g=g*min(1,.35/(np.linalg.norm(g)+1e-9)); z=un(z-g[0]*u-g[1]*v)
    u=un(np.cross(z,V[:,2])); v=np.cross(z,u); p=np.c_[X@u,X@v]; h=X@z; return m,z,u,v
def curv(M,sig=.35):
    m=un(M.liso(un(M.N),sig)); d=M.c[M.b]-M.c[M.a]; kv=((m[M.b]-m[M.a])*d).sum(1)/np.maximum(M.passo,.6*np.median(M.passo))**2; s=np.zeros(M.n); q=np.zeros(M.n)
    for x in(M.a,M.b): np.add.at(s,x,kv); np.add.at(q,x,1)
    return M.liso(s/np.maximum(q,1),.2),m
def cortemin(M,cap,sT,sG,uT=None,uG=None):
    n=M.n; sc=20000; big=10**8; t=np.nonzero(sT)[0]; g=np.nonzero(sG)[0]; R=[M.a,M.b,np.full(len(t),n),g]; C=[M.b,M.a,t,np.full(len(g),n+1)]; V=[cap*sc,cap*sc,np.full(len(t),big),np.full(len(g),big)]
    if uT is not None: i=np.nonzero(uT)[0]; R.append(np.full(len(i),n)); C.append(i); V.append(uT[i]*sc)
    if uG is not None: i=np.nonzero(uG)[0]; R.append(i); C.append(np.full(len(i),n+1)); V.append(uG[i]*sc)
    A=csr_matrix((np.concatenate(V).astype(np.int32),(np.concatenate(R),np.concatenate(C))),(n+2,n+2)); f=maximum_flow(A,n,n+1); r=A-f.flow; r.data[r.data<0]=0; r.eliminate_zeros(); o=breadth_first_order(r,n,return_predecessors=False); m=np.zeros(n+2,bool); m[o]=1; return m[:n]
def arcada(M,m,z,u,v):
    """curva da arcada na vista oclusal: acha sozinha onde fica a frente"""
    X=M.c-m; p=np.c_[X@u,X@v]; h=X@z; g=np.floor(p/2.).astype(int); g-=g.min(0); W=g.max(0)+3; H=np.full(W,-1e9); np.maximum.at(H,(g[:,0]+1,g[:,1]+1),h); 
    R=H.copy()
    for a in(-3,-2,-1,0,1,2,3):
        for b in(-3,-2,-1,0,1,2,3): R=np.maximum(R,np.roll(np.roll(H,a,0),b,1))
    top=h>R[g[:,0]+1,g[:,1]+1]-1.2; hr=np.quantile(h[top],.6); top&=h>hr-6; q=p[top]; w=M.ar[top]; 
    # amostra por celula para nao pesar pela densidade
    _,i=np.unique(np.floor(q/1.).astype(int),axis=0,return_index=True); return [(a,h,inf) for a,inf in ajusta(p,q[i],n=3)]
def ajusta(p,q,xs=np.arange(-8,9,2),fs=np.arange(0,360,5),tol=2.,n=1,pc=2.):
    best=None; todos=[]
    for f in fs*np.pi/180:
        mf=None
        r=np.array([[np.cos(f),-np.sin(f)],[np.sin(f),np.cos(f)]]); a=q@r.T
        for x0 in np.quantile(a[:,0],[.5])+xs:
            x=a[:,0]-x0; A=np.c_[np.ones(len(x)),(x/20)**2,(x/20)**4]; wt=np.ones(len(x))
            for _ in range(6): s=np.linalg.lstsq(A*wt[:,None],a[:,1]*wt,rcond=None)[0]; res=np.abs(a[:,1]-A@s)/np.sqrt(1+((2*s[1]*x/400+4*s[2]*x**3/160000))**2); wt=1/(1+(res/tol)**2)
            c=np.minimum(res,6).mean(); vai=np.unique(np.round(x[(res<4)&(np.abs(x)<24)]/2.)); c+=pc*(1-len(vai)/25)
            if s[1]+s[2]>5 and s[1]>=-2 and s[1]+2*s[2]*2.0>0 and (mf is None or c<mf[0]): mf=(c,f,x0,s)
        if mf: todos.append(mf)
    todos.sort(key=lambda t:t[0]); best=todos[0]; 
    if n>1:
        L=[best]
        for t in todos[1:]:
            if len(L)<n and all(abs((t[1]-l[1]+np.pi)%(2*np.pi)-np.pi)>np.radians(24) for l in L): L.append(t)
        return [quadro(p,t) for t in L]
    return quadro(p,best)
def quadro(p,best):
    c,f,x0,s=best; r=np.array([[np.cos(f),-np.sin(f)],[np.sin(f),np.cos(f)]]); a=p@r.T; a[:,0]-=x0; a[:,1]-=s[0]; return a,(c,s,f,x0)
def eixo_curva(s,lim=48):
    x=np.linspace(-lim,lim,1401); y=s[1]*(x/20)**2+s[2]*(x/20)**4; C=np.c_[x,y]; q=np.abs(x); f=np.interp(np.linspace(0,lim,481),x,y); ruim=np.nonzero((f>75)|(np.r_[0,np.diff(f)]<-.02)&(np.linspace(0,lim,481)>12))[0]; C=C[q<=(np.linspace(0,lim,481)[ruim[0]] if len(ruim) else lim)]; L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]; return C,L-np.interp(0,C[:,0],L)
def coord(C,L,a):
    d,i=cKDTree(C).query(a); t=np.gradient(C,axis=0); t=un(t); n=np.c_[t[:,1],-t[:,0]]; r=((a-C[i])*n[i]).sum(1); return L[i]+((a-C[i])*t[i]).sum(1),r   # s ao longo, r para fora
def perfil(s,x,q,lo=-90,hi=90,p=.5,r=1.):
    """quantil q de x ao longo de s, janela r"""
    b=np.arange(lo,hi+p,p); o=np.full(len(b),np.nan); i=np.argsort(s); S,Xs=s[i],x[i]; A=np.searchsorted(S,b-r); B=np.searchsorted(S,b+r)
    for k in range(len(b)):
        if B[k]-A[k]>=8: o[k]=np.quantile(Xs[A[k]:B[k]],q)
    return b,o
def gengiva(M,a,h,s,r,kv,PG):
    dentro=(np.abs(r)<PG['banda'])
    b,t=perfil(s[dentro],h[dentro],.995,r=2.0); ok=np.isfinite(t); tt=t.copy(); 
    # teto suave: ignora falha de dente (rebordo baixo)
    w=ok.astype(float); y=np.where(ok,t,0); c=np.polyfit(b[ok],t[ok],4)
    for _ in range(15): res=t[ok]-np.polyval(c,b[ok]); wt=np.where(res<0,1/(1+(res/1.)**2),1/(1+(res/2.)**2)); c=np.polyfit(b[ok],t[ok],4,w=wt)
    teto=np.polyval(c,b); falta=ok&(t<teto-PG['falha']); top=np.where(ok&~falta,t,teto); H=np.interp(s,b,top); fx=(falta|~ok); n2=int(PG['folga']/.5); fx=np.convolve(fx.astype(float),np.ones(2*n2+1),'same')>=2*n2+.5; fal=np.interp(s,b,fx.astype(float))>.5
    dep=H-h  # profundidade abaixo do topo local
    bd=np.zeros(M.n,bool); vb=np.zeros(len(M.P),bool); vb[M.borda]=1; bf=np.nonzero(vb[M.I].any(1))[0]; db=M.dist(bf,3.); 
    sT=dentro&(np.abs(r)<PG['miolo'])&(dep<PG['alto'])&~fal; sG=((dep>PG['fundo'])|(r<-PG['dentro'])|(r>PG['fora'])|((db<PG['aba'])&(dep>4.0))|fal)&~sT
    km=(kv[M.a]+kv[M.b])/2; cap=M.ln*np.exp(-np.clip(-km,0,2)*PG['k'])*np.where(km>0,1+2*np.clip(km,0,1),1)+.002
    uG=M.ar*PG['u']*np.clip((dep-PG['meio'])/3,0,1); uT=M.ar*PG['u']*np.clip((PG['meio']-dep)/3,0,1)*dentro*~fal
    m=cortemin(M,cap,sT,sG,uT,uG); return m,dict(b=b,top=top,falta=falta,ok=ok,dep=dep,sT=sT,sG=sG,cap=cap,fal=fal)
PG=dict(banda=7.,miolo=4.5,alto=2.5,falha=3.5,fundo=12.5,dentro=11.,fora=10.,aba=1.0,k=5.,u=.02,meio=7.5,folga=1.5)
ORD={'upper':[18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28],'lower':[48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38]}
PD_=dict(corte=1.,escala=.25,largura=10.,pulo=2.2,falta=.6,vao=5.,meio=.03,passo=.25,ponta=.6,teto=3.)
PD=PD_
def cortes(M,m,s,r,kv,cap,D):
    """custo real de cortar a coroa em cada posicao da arcada, com inclinacao livre"""
    E=np.nonzero(m[M.a]&m[M.b])[0]; a,b=M.a[E],M.b[E]; c=cap[E]; g=np.arange(-90,90,PD['passo']); best=np.full(len(g),1e9); alf=np.zeros(len(g))
    for al in np.arange(-1.2,1.21,.2):
        q=s+al*r; lo=np.minimum(q[a],q[b]); hi=np.maximum(q[a],q[b]); i=np.ceil((lo+90)/PD['passo']).astype(int); j=np.floor((hi+90)/PD['passo']).astype(int); k=j>=i; K=np.zeros(len(g)+1); np.add.at(K,i[k],c[k]); np.add.at(K,j[k]+1,-c[k]); K=np.cumsum(K)[:-1]; z=K<best; best[z]=K[z]; alf[z]=al
    A=np.zeros(len(g)); ix=((s[m]+90)/PD['passo']).astype(int); np.add.at(A,np.clip(ix,0,len(g)-1),M.ar[m]); A=np.convolve(A,np.ones(3)/3,'same')/PD['passo']; return g,best,alf,A   # A = mm2 de coroa por mm
ESP={'upper':[0,2.6,2.6,3.0,5.6,5.8,7.1,6.8,6.2],'lower':[0,2.3,2.4,3.0,4.0,4.8,7.2,6.0,5.6]}
def espessura(M,m,s,r,h,g,prof=1.5,jan=.75):
    """grossura da ponta do dente, de fora para dentro: fina na frente, larga atras"""
    i=np.nonzero(m)[0]; o=i[np.argsort(s[i])]; S,Q,H=s[o],r[o],h[o]; A=np.searchsorted(S,g-jan); B=np.searchsorted(S,g+jan); e=np.zeros(len(g))
    for k in range(len(g)):
        if B[k]-A[k]>20: q=H[A[k]:B[k]]; x=Q[A[k]:B[k]][q>np.quantile(q,.995)-prof]; e[k]=np.quantile(x,.98)-np.quantile(x,.02)
    return e
def sulcos(M,m,s,r,cap,g,Kreto,abre=9.,torto=2.5):
    """custo de separar em cada ponto da arcada por um caminho livre na superficie: do meio da coroa ate a gengiva de fora e ate a de dentro"""
    nv=len(M.P); w=np.zeros(nv); vs=np.zeros(nv); vr=np.zeros(nv)
    for c in range(3): np.add.at(w,M.I[:,c],1); np.add.at(vs,M.I[:,c],s); np.add.at(vr,M.I[:,c],r)
    vs/=w; vr/=w; k=m[M.a]&m[M.b]; bd=np.unique(M.ee[m[M.a]!=m[M.b]]); usa=np.unique(np.r_[M.ee[k].ravel(),bd]); mp=np.full(nv,-1); mp[usa]=np.arange(len(usa)); n=len(usa); u,v=mp[M.ee[k,0]],mp[M.ee[k,1]]; G=coo_matrix((cap[k],(u,v)),(n,n)).tocsr(); b=mp[bd]; S,R_=vs[usa],vr[usa]; ng=len(g); dx=g[1]-g[0]
    X=[dijkstra(G,directed=False,indices=b[z],min_only=True,return_predecessors=True) for z in(R_[b]>0,R_[b]<=0)]; (d1,p1,o1),(d2,p2,o2)=X; i=np.nonzero((np.abs(R_)<1.)&np.isfinite(d1)&np.isfinite(d2))[0]; q=(np.abs(S[o1[i]]-S[o2[i]])<abre)&(np.abs((S[o1[i]]+S[o2[i]])/2-S[i])<torto); i=i[q]
    K=np.full(ng,1e9); on=np.full(ng,-1); c=np.clip(np.round((S[i]-g[0])/dx).astype(int),0,ng-1); d=d1[i]+d2[i]
    for e in range(-2,3): o=np.argsort(d); cc=np.clip(c[o]+e,0,ng-1); uu,j=np.unique(cc,return_index=True); z=d[o[j]]+.05*abs(e)<K[uu]; K[uu[z]]=d[o[j[z]]]+.05*abs(e); on[uu[z]]=i[o[j[z]]]
    z=Kreto<K*.999; K=np.minimum(K,Kreto*1.0) if 0 else np.where(K<1e8,K,Kreto); al=np.zeros(ng); q=on>=0; e1,e2=o1[on[q]],o2[on[q]]; dr=R_[e1]-R_[e2]; al[q]=np.clip(-(S[e1]-S[e2])/np.maximum(dr,1.5),-1.6,1.6); return K,al
def separa2(M,m,s,r,C,seq,g,ar_min=.5):
    """abre a coroa pelos sulcos escolhidos; cada pedaco vira o dente do intervalo em que esta"""
    cortado=np.zeros(len(M.a),bool); par={}; nv=len(M.P); N=nv+1; ch=np.minimum(M.ee[:,0],M.ee[:,1]).astype(np.int64)*N+np.maximum(M.ee[:,0],M.ee[:,1]); alvo=[]
    for x in sorted({q for _,a,b in seq for q in(a,b)}):
        o=C['on'][x]
        if o<0: continue
        for p in(C['p1'],C['p2']):
            c=o
            while p[c]>=0: u,v=C['usa'][c],C['usa'][p[c]]; alvo.append(min(u,v)*N+max(u,v)); c=p[c]
    cortado=np.isin(ch,np.array(alvo,np.int64)); k=m[M.a]&m[M.b]&~cortado; W=coo_matrix((np.ones(k.sum()),(M.a[k],M.b[k])),(M.n,M.n)).tocsr(); _,l=connected_components(W,directed=False); l=np.where(m,l,-1); lab=np.zeros(M.n,int); F=np.array([f for f,_,_ in seq]); lo=np.array([g[a] for _,a,_ in seq]); hi=np.array([g[b] for _,_,b in seq]); at=np.bincount(l[m],M.ar[m],minlength=M.n); 
    V=np.zeros((len(F),M.n))
    for i in range(len(F)): z=m&(s>=lo[i])&(s<hi[i]); V[i]=np.bincount(l[z],M.ar[z],minlength=M.n)
    dono=V.argmax(0); tem=V.max(0)>.3*np.maximum(at,1e-9)
    # um pedaco por dente: o maior; o resto encosta no vizinho
    ok=np.zeros(M.n,bool)
    for i in range(len(F)):
        c=np.nonzero((dono==i)&tem&(at>0))[0]
        if len(c): ok[c[np.argmax(V[i][c])]]=1
    lab[m]=np.where(ok[l[m]],F[dono[l[m]]],0); fal=m&(lab==0)
    if fal.any() and (lab>0).any(): q=np.nonzero(lab>0)[0]; kk=m[M.a]&m[M.b]; H=coo_matrix((np.r_[M.passo[kk],M.passo[kk]],(np.r_[M.a[kk],M.b[kk]],np.r_[M.b[kk],M.a[kk]])),(M.n,M.n)).tocsr(); dd,_,so=dijkstra(H,indices=q,min_only=True,return_predecessors=True,limit=5.); z=fal&np.isfinite(dd); lab[z]=lab[so[z]]
    return lab
def numera(jaw,g,K,A,e,muda={}):
    """programacao dinamica: escolhe onde cada dente comeca e termina, qual numero tem e quais faltam"""
    PD={**PD_,**muda}; pres=A>.35*np.median(A[A>3]) if (A>3).any() else A>3; dx=PD['passo']; n=len(g); W=np.array([LARG[jaw][f%10] for f in ORD[jaw]]); ref=np.median(K[pres]); Kn=np.where(pres,np.minimum(K/ref,3.)*PD['corte'],0); q=np.r_[0,np.cumsum(pres)*dx]; q=q[:n]; tot=pres.sum()*dx; lo,hi=np.nonzero(pres)[0][[0,-1]]; INF=1e9; best=None; X=np.arange(n); tab=[]; ce=np.r_[0,np.cumsum(np.where(pres,e,0))]; cp=np.r_[0,np.cumsum(pres)]; Te=[ESP[jaw][f%10] for f in ORD[jaw]]
    for esc in np.arange(.80,1.21,.04):
        F=np.full((16,n),INF); I0=np.zeros((16,n),int); P0=np.zeros((16,n),int)-1; Y0=np.zeros((16,n),int)
        for i in range(16):
            ini=2.*q+PD['falta']*max(0,i-1); P=np.full(n,-1); Yo=np.zeros(n,int)
            for p in range(max(0,i-5),i):
                mi=i-p-1; Wm=W[p+1:i].sum()*esc
                for d in range(0,int((min(Wm*1.5,45) if mi else 4)/dx)+1):
                    D_=d*dx; c=.25*D_ if mi==0 else min(PD['pulo']*mi+.25*D_,PD['falta']*mi+PD['vao']*((D_-Wm)/Wm)**2)
                    v=np.full(n,INF); v[d:]=F[p,:n-d]+c+2.*(q[d:]-q[:n-d]); z=v<ini-1e-9; ini[z]=v[z]; P[z]=p; Yo[z]=X[z]-d
            P0[i]=P; Y0[i]=Yo; w=W[i]*esc/dx
            for d in range(int(w*.62),int(w*1.42)+1):
                x=X[:n-d]; cob=(q[x+d]-q[x])/(d*dx); c=ini[x]+(Kn[x]+Kn[x+d])*.5+PD['largura']*((d-w)/w)**2+np.where(cob<.85,(.85-cob)*12,0); c=c+np.minimum(PD['ponta']*(((ce[x+d]-ce[x])/np.maximum(cp[x+d]-cp[x],1)-Te[i])/1.5)**2,PD['teto']); y=x+d; z=c<F[i,y]; F[i,y[z]]=c[z]; I0[i,y[z]]=x[z]
            if i==7: F[i]+=np.minimum(PD['meio']*g**2,4.)
            if i==8:  # linha media tambem vale quando so existe o 21/31
                pass
        for i in range(16):
            c=F[i]+2.*np.maximum(tot-q,0)+PD['falta']*max(0,14-i); y=int(c.argmin()); c=c+PD['escala']*((esc-1)/.1)**2; tab.append((c[y],i,esc))
            if best is None or c[y]<best[0]:
                sq=[]; a,b=i,y
                while a>=0: x=I0[a,b]; sq.append((ORD[jaw][a],x,b)); a,b=P0[a,x],Y0[a,x]
                best=(c[y],esc,sq[::-1])
    return best,Kn,pres,tab
def separa(M,m,s,r,cap,seq,g,alf):
    lab=np.zeros(M.n,int); X=[(f,g[a],g[b],alf[a],alf[b]) for f,a,b in seq]; 
    # dono inicial por intervalo, depois cada divisa vira um corte minimo local
    q=np.full(M.n,-1); 
    for k,(f,a,b,al,be) in enumerate(X): z=m&(s+al*r>=a)&(s+be*r<b); lab[z]=f
    for (f,a,b,al,be),(f2,a2,b2,al2,be2) in zip(X,X[1:]):
        if a2-b>1.5: continue
        c=(b+a2)/2; w=min(b-a,b2-a2); t=(s+be*r-c)/np.sqrt(1+be*be); J=m&(np.abs(t)<.38*w)&((lab==f)|(lab==f2)|(lab==0)); ix=np.nonzero(J)[0]
        if len(ix)<20: continue
        mp=np.full(M.n,-1); mp[ix]=np.arange(len(ix)); e=(mp[M.a]>=0)&(mp[M.b]>=0)
        S_=type('S',(),{})(); S_.n=len(ix); S_.a=mp[M.a[e]]; S_.b=mp[M.b[e]]; tt=t[ix]; o=cortemin(S_,cap[e],tt<-.26*w,tt>.26*w); lab[ix]=np.where(o,f,f2)
    # cada dente e um pedaco so
    for f in np.unique(lab[lab>0]):
        i=np.nonzero(lab==f)[0]; kk,l=connected_components(M.W[i][:,i],directed=False)
        if kk>1: a=np.bincount(l,M.ar[i]); lab[i[l!=a.argmax()]]=0
    # sobra vai para o vizinho por contato
    fal=m&(lab==0)
    if fal.any() and (lab>0).any(): d,sr=None,None; ok=np.nonzero(lab>0)[0]; dd,pp,so=dijkstra(M.G,indices=ok,min_only=True,return_predecessors=True,limit=4.); z=fal&np.isfinite(dd); lab[z]=lab[so[z]]
    return lab
def pontas(M,lab,s,r,D,jaw,esc,seq):
    """atras do ultimo dente a gengiva sobe ate a altura da coroa: corta de novo ali, pelo vale"""
    vb=np.zeros(len(M.P),bool); vb[M.borda]=1; bf=np.nonzero(vb[M.I].any(1))[0]; db=M.dist(bf,2.)
    for (f,a,b),sn in((seq[0],-1),(seq[-1],1)):
        W=LARG[jaw][f%10]*esc; p=(a if sn>0 else b); t=(s-p)*sn; ix=np.nonzero(lab==f)[0]
        if len(ix)<50: continue
        tt=t[ix]; T_=tt<.62*W; S=((db[ix]<.8)&(tt>.7*W))|(tt>1.3*W)
        if not S.any(): continue
        mp=np.full(M.n,-1); mp[ix]=np.arange(len(ix)); e=(mp[M.a]>=0)&(mp[M.b]>=0); Q=type('S',(),{})(); Q.n=len(ix); Q.a=mp[M.a[e]]; Q.b=mp[M.b[e]]; o=cortemin(Q,D['cap'][e],T_,S); lab[ix[~o]]=1
    return lab
def ficha(M,lab,f,h,kv):
    k=lab==f; e=(k[M.a]!=k[M.b])&((lab[M.a]<=1)|(lab[M.b]<=1)); w=M.ln[e]
    if w.sum()<1: return 0.,0.
    return ((kv[M.a[e]]+kv[M.b[e]])/2*w).sum()/w.sum(), np.quantile(h[k],.98)-np.median((h[M.a[e]]+h[M.b[e]])/2)
def falsos(M,lab,h,kv):
    o=[]
    for f in np.unique(lab[lab>1]):
        v,al=ficha(M,lab,f,h,kv)
        if (v>-.3 and al<4.8) or al<1.2 or M.ar[lab==f].sum()<18: o.append(f)
    return o
PN=dict(corte=2.,cobre=.05,largura=13.,ponta=.4,falta=.6,vao=1.,meio=.02,vale=2.,dentro=0.)
def partes(M,jaw,lab,s,r,h,cap,esc,rf,d,kv):
    """medidas do resultado pronto, na malha: custo de cada divisa, tamanho e ponta de cada dente, vazios e o que ficou de fora"""
    F=[f for f in ORD[jaw] if (lab==f).any()]; la,lb=lab[M.a],lab[M.b]; q=(la>1)&(lb>1)&(la!=lb); P=dict(corte=0.,cobre=M.ar[(d|M.alto)&(lab<=1)].sum(),largura=0.,ponta=0.,falta=max(0,14-len(F)),vao=0.,meio=0.,vale=0.,dentro=0.)
    if not F: return P
    par=np.minimum(la[q],lb[q])*100+np.maximum(la[q],lb[q]); km=(kv[M.a[q]]+kv[M.b[q]])/2
    for u in np.unique(par): z=par==u; P['corte']+=min(cap[q][z].sum()/rf,8.); P['vale']+=min((M.ln[q][z]*np.clip(1+km[z]/.6,0,1)).sum()/8.,3.)   # mm de divisa que nao passa por vale
    ini,fim,cen={},{},{}
    for f in F:
        k=lab==f; S=s[k]; R=r[k]; H=h[k]; ini[f],fim[f]=np.quantile(S,[.015,.985]); cen[f]=np.median(S); w=fim[f]-ini[f]; W=LARG[jaw][f%10]*esc; P['largura']+=min(((w-W)/W)**2,.5); t=H>np.quantile(H,.99)-1.5; P['ponta']+=min((((np.quantile(R[t],.97)-np.quantile(R[t],.03))-ESP[jaw][f%10])/1.7)**2,5.)
    for f,f2 in zip(F,F[1:]):
        i,j=ORD[jaw].index(f),ORD[jaw].index(f2); vz=ini[f2]-fim[f]; W=sum(LARG[jaw][x%10] for x in ORD[jaw][i+1:j])*esc; P['vao']+=min((max(vz,0)-W)**2/12. if W else max(vz-1.5,0)**2/20.,4.)
    e=[cen[f] for f in F if ORD[jaw].index(f)<8]; di=[cen[f] for f in F if ORD[jaw].index(f)>=8]
    if e and di: P['meio']=min(((max(e)+min(di))/2)**2,130.)
    return P
def avalia(M,jaw,lab,s,r,h,cap,esc,rf,d,kv): P=partes(M,jaw,lab,s,r,h,cap,esc,rf,d,kv); return sum(PN[k]*v for k,v in P.items())+PD['escala']*((esc-1)/.1)**2
def recentra(s,r,m,ar,jan=5.):
    """leva a linha da arcada para o meio das coroas ja achadas"""
    b=np.arange(-90,90.5,1.); i=np.nonzero(m)[0]; o=np.full(len(b),np.nan); S=s[i]; Q=r[i]; w=ar[i]; q=np.argsort(S); S,Q,w=S[q],Q[q],w[q]; A=np.searchsorted(S,b-jan); B=np.searchsorted(S,b+jan)
    for k in range(len(b)):
        if B[k]-A[k]>200: x=Q[A[k]:B[k]]; o[k]=(np.quantile(x,.03)+np.quantile(x,.97))/2
    ok=np.isfinite(o)
    if ok.sum()<10: return r
    return r-np.interp(s,b[ok],o[ok])
def roda(T,jaw):
    """tenta a frente da boca mais provavel; se a nota final nao for boa, tenta as outras e fica com a melhor"""
    t=time.time(); k,M0=limpa(T); M=M0 if k.all() else Malha(T[k]); P=pose(M,0); m,z,u,v=P; kv,_=curv(M); best=None; X=M.c-m; h=X@z; kk=((np.arctan2(X@v,X@u)+np.pi)/(2*np.pi)*48).astype(int)%48; topo=np.full(48,-1e9); np.maximum.at(topo,kk,h); M.alto=h>np.median(topo[topo>-1e8])-3.
    for q,arc in enumerate(arcada(M,m,z,u,v)):
        for pc,fo in((0.,1.5),(0.,0.),(2.,1.5)):
            o,d=monta(T,k,M,P,kv,arc,pc,jaw,{**PG,'folga':fo})
            if best is None or d['nota']<best[1]['nota']: best=(o,d)
            if best[1]['nota']<BOA: break
        if best[1]['nota']<max(BOA,25.): break
    av=[]; av+=['divisao entre dentes ou numeracao duvidosa'] if best[1]['nota']>=BOA else []; av+=['escaneamento com pouca definicao'] if np.median(M.ln)>.42 else []; sp=suspeitos(best[1],jaw); best[1]['suspeitos']=sp; av+=['dente '+str(f)+' ('+', '.join(m)+')' for f,m in sp.items()]; best[1]['avisos']=av; best[1]['rever']=bool(av); best[1]['t']=time.time()-t; return best
def fichas(d,jaw):
    """medidas de cada dente pronto, para apontar qual conferir"""
    M,lab,s,r,h,kv,D=d['M'],d['lab'],d['s'],d['r'],d['h'],d['kv'],d['D']; F=[f for f in ORD[jaw] if (lab==f).any()]; la,lb=lab[M.a],lab[M.b]; km=(kv[M.a]+kv[M.b])/2; o={}
    ini={};fim={}
    for f in F: ini[f],fim[f]=np.quantile(s[lab==f],[.015,.985])
    for n,f in enumerate(F):
        k=lab==f; e=(la==f)!=(lb==f); ot=np.where(la==f,lb,la); g=e&(ot<=1); v=e&(ot>1); w=(fim[f]-ini[f])/(LARG[jaw][f%10]*d['esc']); vale=(M.ln[v]*np.clip(1+km[v]/.6,0,1)).sum()/8; vg=(M.ln[g]*km[g]).sum()/max(M.ln[g].sum(),1e-6); bg=(M.ln[g]*np.clip(1+km[g]/.6,0,1)).sum(); al=np.quantile(h[k],.98)-np.median(h[k]); tq=h[k]>np.quantile(h[k],.99)-1.5; po=np.quantile(r[k][tq],.97)-np.quantile(r[k][tq],.03)-ESP[jaw][f%10]
        a=[M.ar[k].sum()]; o[f]=dict(larg=w,vale=vale,vg=vg,bg=bg,area=a[0],ponta=po,ult=n in(0,len(F)-1))
    for f in F:
        q=(f//10+(1 if f//10 in(1,3) else -1))*10+f%10; o[f]['sim']=np.log(o[f]['area']/o[q]['area']) if q in o else 0.
    return o
def suspeitos(d,jaw):
    """dente e motivo: linha da gengiva fora de sulco, tamanho fora do esperado ou diferente do outro lado, divisa fora de sulco"""
    o={}
    for f,x in fichas(d,jaw).items():
        m=[n for n,c in(('linha da gengiva',x['vg']>-.37 or x['bg']>18),('tamanho',x['larg']>1.45 or x['larg']<.78 or abs(x['sim'])>.42 or x['area']<60),('divisa com o vizinho',x['vale']>1.38)) if c]
        if m: o[int(f)]=m
    return o
BOA=12.
GUARDA=None
def monta(T,k,M,P,kv,arc,pc,jaw,PG):
    m,z,u,v=P; a,h,inf=arc; t=time.time(); C,L=eixo_curva(inf[1]); s,r=coord(C,L,a); s=-s if jaw=='upper' else s
    d,D=gengiva(M,a,h,s,r,kv,{**PG,'banda':8.5,'miolo':5.,'dentro':12.,'fora':11.5}); 
    # segunda volta: a curva passa pelo meio das coroas ja achadas, e o eixo de simetria sai delas
    X=M.c-m; p=np.c_[X@u,X@v]; b=np.arange(-80,81,1.); q=[p[i].min(0)*.0+(np.quantile(p[i],.04,axis=0)+np.quantile(p[i],.96,axis=0))/2 for i in(np.nonzero(d&(np.abs(s-x)<1.2))[0] for x in b) if len(i)>60]
    if len(q)>25:
        f0=np.degrees(inf[2]); a,inf=ajusta(p,np.array(q),np.arange(-9,9.1,1.),f0+np.arange(-24,25,3),1.5,pc=pc); C,L=eixo_curva(inf[1]); s,r=coord(C,L,a); s=-s if jaw=='upper' else s
    r=recentra(s,r,d|(M.alto&(np.abs(r)<15)),M.ar); d,D=gengiva(M,a,h,s,r,kv,{**PG,'banda':8.5}); r=recentra(s,r,d,M.ar); d,D=gengiva(M,a,h,s,r,kv,PG)
    def divide(d):
        g,K,alf,A=cortes(M,d,s,r,kv,D['cap'],D); K2,a2=sulcos(M,d,s,r,D['cap'],g,K); e=espessura(M,d,s,r,h,g); rf=None; best=None
        cv=np.where(a2!=0,a2,alf); feitos=[]
        for nome,Kx,ax,mu in(('reto',K,alf,{}),('curvo',K2,cv,{}),('reto forte',K,alf,dict(corte=2.5)),('reto solto',K,alf,dict(corte=2.,largura=5.,meio=0.)),('reto sem ponta',K,alf,dict(corte=2.,ponta=.2,meio=0.)),('misto forte',(K+K2)/2,alf,dict(corte=2.5,meio=.01)),('misto inclinado',(K+K2)/2,cv,dict(corte=2.5)),('medidas',K,cv,dict(corte=.4,falta=1.5,vao=8.,largura=14.)),('medidas curvo',K2,cv,dict(corte=.8,falta=1.5,vao=8.,largura=14.)),('reto cheio',K,alf,dict(corte=2.,falta=1.5,vao=8.))):
            (c,esc,seq),Kn,pres,tab=numera(jaw,g,Kx,A,e,mu); rf=rf or np.median(K[pres])
            if any(len(q)==len(seq) and all(x[0]==y[0] and abs(x[1]-y[1])<4 and abs(x[2]-y[2])<4 for x,y in zip(q,seq)) for q in feitos): continue
            feitos.append(seq); lab=separa(M,d,s,r,D['cap'],seq,g,ax); lab=pontas(M,lab,s,r,D,jaw,esc,[(f,g[x],g[y]) for f,x,y in seq]); J=avalia(M,jaw,lab,s,r,h,D['cap'],esc,rf,d,kv)
            if GUARDA is not None: GUARDA.append((nome,lab.copy(),partes(M,jaw,lab,s,r,h,D['cap'],esc,rf,d,kv),esc,(s,r,h,D['cap'],rf,d,kv)))
            if best is None or J<best[0]: best=(J,g,A,c,esc,seq,Kn,pres,tab,lab,nome)
        return best[1:]+(rf,)
    g,A,c,esc,seq,Kn,pres,tab,lab,modo,rf0=divide(d)
    # o que nao tem sulco em volta nem altura de coroa e gengiva: tira e numera de novo
    fora=falsos(M,lab,h,kv)
    if fora:
        d=d&~np.isin(lab,fora)&(lab!=1); g,A,c,esc,seq,Kn,pres,tab,lab,modo,rf0=divide(d)
        for f in falsos(M,lab,h,kv): lab[lab==f]=1
    lab=np.where(lab>0,lab,1); out=np.zeros(len(T),int); out[k]=lab; return out,dict(M=M,k=k,a=a,h=h,s=s,r=r,kv=kv,duro=d,D=D,g=g,K=Kn,A=A,pres=pres,seq=[(f,g[x],g[y]) for f,x,y in seq],custo=c,esc=esc,inf=inf,t=time.time()-t,pose=(m,z,u,v),lab=lab,tab=tab,modo=modo,nota=avalia(M,jaw,lab,s,r,h,D['cap'],esc,rf0,d,kv))
