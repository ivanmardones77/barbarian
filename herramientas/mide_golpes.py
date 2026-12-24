# Mide cada clip: cuando pega el arma, a que altura y a que distancia. python mide_golpes.py modelo.glb escala filtro
import sys,json,struct,re,numpy as np
d=open(sys.argv[1],'rb').read(); esc=float(sys.argv[2]); fil=re.compile(sys.argv[3])
n=struct.unpack('<I',d[12:16])[0]; j=json.loads(d[20:20+n]); b=d[28+n:]
AC,BV,N=j['accessors'],j['bufferViews'],j['nodes']; K={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}; T={5126:'<f4',5121:'u1',5123:'<u2',5125:'<u4'}
def lee(i):
    a=AC[i]; v=BV[a['bufferView']]; assert 'byteStride' not in v
    return np.frombuffer(b,T[a['componentType']],a['count']*K[a['type']],v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,K[a['type']])
padre={c:i for i,x in enumerate(N) for c in x.get('children',[])}
def mat(t,r,s):
    x,y,z,w=r; R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
    M=np.eye(4); M[:3,:3]=R*np.array(s); M[:3,3]=t; return M
sk=j['skins'][0]; J=sk['joints']; IB=lee(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1); nom={x.get('name'):i for i,x in enumerate(N)}
if len(sys.argv)>4: print([N[i].get('name') for i in J]); sys.exit()
def pose(A,t):
    g={}
    for c in A['channels']:
        s=A['samplers'][c['sampler']]; k=c['target']['node']; ti,va=CACHE.setdefault((A['name'],c['sampler']),(lee(s['input'])[:,0],lee(s['output'])))
        q=np.array([np.interp(t,ti,va[:,i]) for i in range(va.shape[1])]) if c['target']['path']!='rotation' else None
        if q is None:
            i=min(max(np.searchsorted(ti,t)-1,0),len(ti)-1); m=min(i+1,len(ti)-1); u=0 if m==i else np.clip((t-ti[i])/(ti[m]-ti[i]),0,1); p,o=va[i],va[m]; o=o if p@o>=0 else -o; q=p+(o-p)*u; q=q/np.linalg.norm(q)
        g[k,c['target']['path']]=q
    W={}
    def w(i):
        if i not in W:
            x=N[i]; M=mat(g.get((i,'translation'),x.get('translation',[0,0,0])),g.get((i,'rotation'),x.get('rotation',[0,0,0,1])),g.get((i,'scale'),x.get('scale',[1,1,1]))); W[i]=w(padre[i])@M if i in padre else M
        return W[i]
    return w
CACHE={}
P=[];JO=[];WE=[]
for p in j['meshes'][0]['primitives']:
    a=p['attributes']; P.append(lee(a['POSITION'])); JO.append(lee(a['JOINTS_0'])); WE.append(lee(a['WEIGHTS_0']))
P,JO,WE=map(np.concatenate,(P,JO,WE)); WE=WE.astype(float)/(255 if WE.dtype==np.uint8 else 65535 if WE.dtype==np.uint16 else 1)
mano=next(i for i,x in enumerate(J) if re.search('RightHand$',N[x]['name'])); arma=[i for i,x in enumerate(J) if re.search('arma|espada|hacha|weapon|sword|axe',N[x]['name'],re.I)] or [mano]
print('huesos arma',[N[J[i]]['name'] for i in arma]); D=JO[np.arange(len(P)),WE.argmax(1)]; sel=np.isin(D,arma)
hm=np.linalg.inv(IB[mano])[:3,3]; vs=P[sel]; ib=IB[arma[0]]
c=vs.mean(0); eje=np.linalg.svd(vs-c,full_matrices=False)[2][0]; pr=(vs-c)@eje; ext=[vs[pr.argmin()],vs[pr.argmax()]]
idle=next(a for a in j['animations'] if re.search('(mandoble|hacha)_idle$',a['name'])); w=pose(idle,0); W0=w(J[arma[0]])@ib; h0=w(J[mano])[:3,3]
ext.sort(key=lambda e:np.linalg.norm((W0@np.r_[e,1])[:3]-h0)); tip=ext[1]; loc=lambda e:[round(float(x),4) for x in (ib@np.r_[e,1])[:3]]
print('mano-punta',np.linalg.norm((W0@np.r_[tip,1])[:3]-h0)*esc,'mano-pomo',np.linalg.norm((W0@np.r_[ext[0],1])[:3]-h0)*esc,'punta local al hueso',loc(tip),'pomo',loc(ext[0]))
cab=nom[next(x for x in nom if x and re.search('Head$',x))]; cad=nom[next(x for x in nom if x and re.search('Hips$',x))]; pie=nom[next(x for x in nom if x and re.search('RightToeBase$',x))]
for A in j['animations']:
    if not fil.search(A['name']): continue
    dur=max(AC[s['input']]['max'][0] for s in A['samplers']); ts=np.arange(0,dur,1/30); R=[]
    for t in ts:
        w=pose(A,t); R.append(np.r_[(w(J[arma[0]])@ib@np.r_[tip,1])[:3],w(cad)[:3,3],w(cab)[:3,3],w(pie)[:3,3]]*esc)
    R=np.array(R); v=np.linalg.norm(np.gradient(R[:,:3],1/30,axis=0),axis=1); z=R[:,2]; 
    # contacto: punta por delante del cuerpo y rapida
    f=np.where(z-R[0,5]>.55,v,0); h=f.argmax(); pk=[round(ts[i],2) for i in range(1,len(ts)-1) if f[i]>=f[i-1] and f[i]>=f[i+1] and f[i]>.5*f.max() and f[i]>5]
    print(f"{A['name']:34s} dur {dur:4.2f} pega {ts[h]:4.2f} vel {f[h]:5.1f} alto {R[h,1]:.2f} lejos {z[h]-R[0,5]:.2f} lado {R[h,0]:+.2f} | alcance {max(z-R[0,5]):.2f} picos {pk} | cadera z {R[0,5]:+.2f}..{R[h,5]:+.2f}..{R[-1,5]:+.2f} cabeza {R[h,7]:.2f} pie max {max(R[:,10]):.2f}@{ts[R[:,10].argmax()]:.2f}")
