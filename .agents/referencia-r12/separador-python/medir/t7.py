import sys; sys.path[:0]=['/tmp/auto','/tmp/exame','/tmp/des']
from gera import *; from t5 import *
import os,pickle
def caso(a):
    s,j=a; p=f'/tmp/auto/casos/{s}_{j}.npz'; os.makedirs('/tmp/auto/casos',exist_ok=True)
    if not os.path.exists(p): T,R,inf=boca(s,j); np.savez(p,T=T.astype('<f4'),R=R.astype(np.uint8),inf=json.dumps(inf,default=str))
    z=np.load(p); r=faz((j,f'boca {s}',z['T'].astype(float),z['R'].astype(int))); return r+(str(z['inf']),[x for x in np.unique(z["R"]) if x>1])
if __name__=='__main__':
    a,b=int(sys.argv[1]),int(sys.argv[2]); L=[(s,j) for s in range(a,b) for j in('upper','lower')]; ims=[]; tot=ok=0; N=[]
    with ProcessPoolExecutor(4) as ex:
        for r in ex.map(caso,L):
            n=len(r[11]); tot+=n; bad=[x for x in r[4]]; good=n-len(bad); ok+=good; N.append((not bad and not r[5])); print(f'{r[1]:9s}{r[0]:6s} t {r[2]:.1f} media {r[3]:.3f} dentes {good}/{n} ruins {bad} sobrando {r[5]} borda {r[6][0]} {r[6][1]} custo {r[7]:.1f} {r[9]} {r[10]}',flush=True)
            if r[8] is not None: i=Image.fromarray(r[8][:520]); ImageDraw.Draw(i).text((250,5),r[0]+' '+r[1]+(' ERRO' if bad or r[5] else ''),fill='white'); ims.append(np.array(i.resize((500,325))))
    print('TOTAL dentes',ok,'/',tot,'arcadas certas',sum(N),'/',len(N))
    while len(ims)%4: ims.append(ims[0]*0)
    Image.fromarray(np.vstack([np.hstack(ims[i:i+4]) for i in range(0,min(len(ims),20),4)])).save('/tmp/auto/t7.png')
