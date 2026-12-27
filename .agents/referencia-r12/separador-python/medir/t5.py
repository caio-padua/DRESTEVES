import sys; sys.path[:0]=['/tmp/auto','/tmp/exame','/tmp/des']
from t4 import *
from concurrent.futures import ProcessPoolExecutor
def rotm(q): q=q/np.linalg.norm(q); w,x,y,z=q; return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def agrupa(T,R,f):
    import subprocess,os; b=f'/tmp/auto/_{os.getpid()}'; P,I=np.unique(np.round(T.reshape(-1,3),4),axis=0,return_inverse=True); P.astype('<f4').tofile(b+'.p'); I.astype('<u4').tofile(b+'.i'); subprocess.run(['node','/tmp/vis/simp.mjs',b,str(f)],check=True); J=np.fromfile(b+'.o','<u4').reshape(-1,3); t=P[J]; return t,R[cKDTree(T.mean(1)).query(t.mean(1))[1]]
MIR={f:(f+10 if f//10 in(1,3) else f-10) for f in range(11,49)}
def variantes(j):
    T=ler(f'/tmp/exame/stl/{j}.stl').astype(float); R=np.fromfile(f'/tmp/cmp/{j}.f3.u8',np.uint8).astype(int); rg=np.random.default_rng(5); sg=1 if j=='lower' else -1; c=T.mean(1); ce=(c.min(0)+c.max(0))/2
    yield 'original',T,R
    for k in range(3): yield f'girada {k+1}',T@rotm(rg.normal(size=4)).T+rg.normal(size=3)*50,R
    E=T.copy(); E[...,0]*=-1; E=E[:,[0,2,1]]; yield 'espelhada',E,np.array([MIR.get(x,x) for x in range(256)])[R]
    for s in(.85,1.15): yield f'tamanho {s}',T*s,R
    P,I=np.unique(np.round(T.reshape(-1,3),4),axis=0,return_inverse=True); I=I.reshape(-1,3)
    for n in(.02,.05): yield f'ruido {n} mm',(P+rg.normal(size=P.shape)*n)[I],R
    for p in(.4,.2,.1): t,r=agrupa(T,R,p); yield f'malha com {len(t)//1000} mil triangulos',t,r
    for a in(-.004,.005): Q=P-ce; X=Q.copy(); X[:,0]=Q[:,0]*(1+a*(Q[:,1]+25)); yield ('arcada estreita atras' if a<0 else 'arcada larga atras'),X[I],R
    q=[18,28] if j=='upper' else [38,48]; cz=min(c[R==x][:,1].min() for x in q)+.8; k=c[:,1]<cz; r=R.copy(); r[np.isin(r,q)]=1; yield 'sem sisos',T[k],r[k]
    for x in ([16],[15],[12],[14,24],[16,17],[11]) if j=='upper' else ([46],[35],[42],[34,44],[36,37],[31,41]):
        Q=P.copy(); R2=R.copy()
        for f in x:
            i=np.unique(I[R==f]); g=np.unique(I[R==1]); b=np.intersect1d(i,g); dd,ii=cKDTree(P[b][:,:2]).query(Q[i][:,:2],k=12); zg=(P[b][ii,2]/(dd+.3)).sum(1)/(1/(dd+.3)).sum(1); Q[i,2]=zg+sg*.15*np.maximum((P[i,2]-zg)*sg,0); R2[R==f]=1
        yield f'sem {x}',Q[I],R2
def faz(a):
    j,n,T,R=a
    try:
        out,d=roda(T,j); A=np.linalg.norm(np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]),axis=1); A[R==0]=0; P=[(f,x) for f,x in placar(out,R,A) if f>1]; ex=[int(f) for f in np.unique(out[out>1]) if f not in R]; ed=erro(d,out,R); return j,n,d['t'],np.mean([x for _,x in P]),[int(f) for f,x in P if x<.75],ex,ed,d['custo'],np.array(mapa(d,d['lab'],7)),d['modo']+f" nota {d['nota']:.1f}"+(' REVER' if d['rever'] else '')
    except Exception as e: return j,n,0,0,[repr(e)[:80]],[],(9,9),0,None,None
def erro(d,out,R):
    M,k=d['M'],d['k']; q,w=out[k]>1,R[k]>1; ed=lambda q:np.unique(np.r_[M.a[q[M.a]!=q[M.b]],M.b[q[M.a]!=q[M.b]]]); x=cKDTree(M.c[ed(w)]).query(M.c[ed(q)])[0]; return tuple(np.quantile(x,[.5,.9]).round(2))
if __name__=='__main__':
    L=[(j,*v) for j in('upper','lower') for v in variantes(j)]; ims=[]
    with ProcessPoolExecutor(4) as ex:
        for r in ex.map(faz,L):
            print(f'{r[0]:6s} {r[1]:32s} t {r[2]:.1f} media {r[3]:.3f} ruins {r[4]} sobrando {r[5]} borda {r[6][0]} {r[6][1]} custo {r[7]:.1f}',flush=True)
            if r[8] is not None and (r[4] or r[5]): i=Image.fromarray(r[8][:520]); ImageDraw.Draw(i).text((300,5),r[0]+' '+r[1],fill='white'); ims.append(np.array(i.resize((600,390))))
    if ims:
        while len(ims)%3: ims.append(ims[0]*0)
        Image.fromarray(np.vstack([np.hstack(ims[i:i+3]) for i in range(0,min(len(ims),12),3)])).save('/tmp/auto/t5.png')
