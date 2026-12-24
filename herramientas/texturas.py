# Texturas del foso a partir de las piedras de Ivan: color, normal y rugosidad. python texturas.py
import numpy as np, io, json, struct
from PIL import Image
from scipy.ndimage import gaussian_filter as G, label, binary_dilation
F,O='arte/fuentes/','arte/tex/'
def lee(f,n): return np.asarray(Image.open(F+f).convert('RGB').resize((n,n),Image.LANCZOS),'f4')/255
def guarda(a,f,q=90): Image.fromarray((np.clip(a,0,1)*255).astype('u1')).save(O+f,quality=q,method=6)
def normal(h,k):
    gy,gx=np.gradient(h); n=np.dstack([-gx*k,gy*k,np.ones_like(h)]); return n/np.linalg.norm(n,axis=2,keepdims=True)*.5+.5   # +Y arriba (glTF)
def tinte(a,sat,tono,gama,gan):
    l=a.mean(2,keepdims=True); return np.clip((l+(a-l)*sat)*np.array(tono)*gan,0,1)**gama
def mapas(f,nom,n,sat,tono,gama,gan,liquen,k,charcos):
    a=lee(f,n); l=a.mean(2); fino=l-G(l,14)
    if liquen: m=np.clip((l-.68)/.12,0,1)[...,None]; a=a*(1-m*.55)                    # los liquenes blancos cantan en un foso oscuro
    c=tinte(a,sat,tono,gama,gan); h=G(l,1.1)*.6+fino*.8
    r=np.clip(.86-.25*fino,.5,1)
    if charcos:
        var=np.sqrt(G((l-G(l,5))**2,9)); agua=np.clip((.05-var)/.022,0,1); agua=G(agua,3); h=h*(1-agua)+agua*float(h.mean()-.05); r=r*.8*(1-agua)+.05*agua; c=c*(1-.45*agua[...,None])
        print(nom,'agua %.0f%%'%(agua.mean()*100))
    guarda(c,nom+'_color.webp'); guarda(normal(h,k),nom+'_normal.webp',94); guarda(np.dstack([np.ones_like(r),r,np.zeros_like(r)]),nom+'_orm.webp')
mapas('piedra_00001_.png','piedra',1536,.35,(1.0,.93,.84),1.25,.62,True,7,False)
mapas('losas_00001_.png','losas',1536,.55,(1.0,.93,.85),1.2,.72,False,8,True)
# trono y brasero: la lamina de Ivan se proyecta de frente sobre la geometria de arena.py (mismos recortes alli)
D='drive/'
def lamina(f,caja,nom,gan,sat,k,met,rug,lado=1024):
    im=Image.open(D+f).convert('RGB').crop(caja); a=np.asarray(im.resize((lado,round(lado*im.height/im.width)),Image.LANCZOS),'f4')/255
    # el estudio gris (liso, sin color, pegado al borde) se rellena con el tono medio de la pieza mas cercana
    q=G(a.mean(2),1.5); liso=(np.sqrt(G((a.mean(2)-q)**2,3))<.012)&(q>.13)&(np.ptp(a,axis=2)<.09); z,_=label(liso); borde=np.unique(np.r_[z[0],z[-1],z[:,0],z[:,-1]]); n=np.bincount(z.ravel()); claro=np.flatnonzero((n>250)&(np.bincount(z.ravel(),q.ravel())/np.maximum(n,1)>.4)); fondo=binary_dilation(np.isin(z,np.r_[borde,claro][np.r_[borde,claro]>0]),iterations=9)
    w=(~fondo).astype('f4'); rel=sum(np.dstack([G(a[...,c]*w,g) for c in range(3)])/(G(w,g)[...,None]+1e-3)*p for g,p in((6,.5),(40,.5))); falta=(G(w,40)<.02)[...,None]; rel=np.where(falta,a[~fondo].mean(0),rel); a=np.where(fondo[...,None],rel,a); print(nom,'fondo %.0f%%'%(fondo.mean()*100))
    l=a.mean(2); fino=l-G(l,18)
    guarda(tinte(a,sat,(1.,.95,.88),1.05,gan),nom+'_color.webp'); guarda(normal(G(l,.9)*.35+fino*.9,k),nom+'_normal.webp',94)
    r=np.clip(rug-fino*1.6,.25,1); guarda(np.dstack([np.ones_like(r),r,np.full_like(r,met)]),nom+'_orm.webp')
lamina('BIBLIA_PROPS_ARMAS_TANDA06/biblia-props-armas/tanda03/P11_trono.webp',(470,40,1580,1120),'trono',1.9,.6,6,0,.8)
lamina('ARENA_01_PIEZAS_DURAS/01_brasero_suelto.webp',(660,190,1660,930),'brasero',2.1,.9,7,.75,.5)
lamina('ARENA_04_TRONO_TANDA01/arena-04/props/P03_brasero_colgante_4vistas.webp',(939,453,1461,784),'colgante',1.7,.9,6,.8,.5,768)   # la vista sin emblema: en la otra sale una estrella de ocho puntas de una marca ajena
# sprites pintados: quitar el halo magenta y sangrar color bajo el alfa
for s,f,an in (('estandarte','ARENA_01_PIEZAS_BLANDAS/02_estandarte_alpha.png',768),('huesos','ARENA_01_PIEZAS_BLANDAS/03_huesos_alpha.png',1024),('frente','ARENA_01_CAPAS/capa0_primer_plano_alpha.png',1536)):
    I=Image.open(D+f).convert('RGBA'); I=I.crop(I.getchannel('A').point(lambda v:255*(v>40)).getbbox()) if s!='frente' else I.crop((0,int(I.height*.7),I.width,I.height)); I=I.resize((an,round(an*I.height/I.width)),Image.LANCZOS); print(s,I.size)
    a=np.asarray(I,'f4')/255; al=a[...,3]; rgb=a[...,:3].copy()
    mag=np.clip((np.minimum(rgb[...,0],rgb[...,2])-rgb[...,1])*4,0,1)*(rgb[...,2]>rgb[...,0]*.55); al=np.clip((al-.25)/.6,0,1)*(1-mag)
    w=(al>.9).astype('f4'); s1=np.dstack([G(rgb[...,c]*w,5) for c in range(3)])/(G(w,5)[...,None]+1e-4); rgb=rgb*w[...,None]+s1*(1-w[...,None])
    if s=='frente': rgb=np.dstack([G(rgb[...,c],2.2) for c in range(3)]); al=G(np.clip((G(al,2.5)-.55)/.45,0,1),2.5)   # fuera de foco
    Image.fromarray((np.dstack([np.clip(rgb,0,1),al])*255).astype('u1')).save(O+s+'.webp',quality=92,method=6)
# logo aprobado (B05): viene sobre negro; la piedra se queda opaca y brasas, humo y chispas se funden con la escena
a=np.asarray(Image.open('drive/BIBLIA_ARTE_TANDA03/biblia-arte/tanda02/B05_logo.webp').convert('RGB').crop((150,230,1950,1030)),'f4')/255
from scipy.ndimage import distance_transform_edt as E
m=a.max(2); s=E(G(m,1.6)<.075)<=9; s=E(s)>10   # cierre redondo: grietas y caras en sombra son piedra
s[556:,160:1440]=0; s[590:,160:1560]=0   # el lema va solo por transparencia
z,_=label(s); n=np.bincount(z.ravel()); n[0]=0; h,_=label(~(n[z]>2500)); k=np.bincount(h.ravel()); s=G(((n[z]>2500)|(k[h]<260)).astype('f4'),1.3)
al=np.maximum(s,np.clip(m*1.7-.05,0,1)); c=np.clip(a/np.maximum(al,.02)[...,None],0,1)
Image.fromarray((np.dstack([c,al])*255).astype('u1')).resize((1440,640),Image.LANCZOS).save('arte/logo.webp',quality=90,method=6); print('logo')
