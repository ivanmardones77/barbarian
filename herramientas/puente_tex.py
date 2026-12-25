# Texturas del puente de lava desde las laminas de Ivan: fondo pintado sin primer plano, estandarte quemado y candelabro. python herramientas/puente_tex.py
import numpy as np; from PIL import Image; from scipy.ndimage import gaussian_filter as G
P='drive/ARENA_05_PUENTE_TANDA02/arena-05/'
a=np.asarray(Image.open(P+'01_arena05_puente_vista_juego.webp').convert('RGB'),'f4')/255; E=2048/1600   # cajas medidas sobre la lamina a 1600 de ancho
def tapa(x0,y0,x1,y1,dx,f=7,espejo=False):   # copia un trozo vecino con borde fundido
    global a
    m=np.zeros(a.shape[:2],'f4'); X0,Y0,X1,Y1=(round(v*E) for v in(x0,y0,x1,y1)); m[max(Y0,0):Y1,max(X0,0):X1]=1
    if y0<=0: m=np.pad(m,((60,0),(0,0)),mode='edge'); m=G(m,f)[60:]
    else: m=G(m,f)
    X=np.arange(a.shape[1]); s=(round((x0+x1)*E)+round(dx*E)-X if espejo else X+round(dx*E)); s=np.abs(s); s=np.where(s>=a.shape[1],2*a.shape[1]-2-s,s); m=m[...,None]; a=a*(1-m)+a[:,s]*m
for x,y,w in((275,126,16),(375,150,24),(415,90,24),(462,294,26),(676,140,18),(697,320,20),(799,260,20)): tapa(x-w/2-5,0,x+w/2+5,y,{676:-40,275:36,375:-46,415:60}.get(x,w+20))
tapa(385,-10,421,100,75); tapa(1096,282,1174,410,70); tapa(-60,225,400,540,400,26,True); tapa(1172,275,1660,540,-800,30); tapa(470,340,500,440,34)
c=a[:round(442*E)]; Image.fromarray((np.clip(c,0,1)*255).astype('u1')).save('arte/puente/fondo.webp',quality=90,method=6); print('fondo',c.shape)
def suelta(f,caja,nom,alto,ruido,gan):   # figura sobre estudio gris -> sprite con alfa
    im=Image.open(f).convert('RGB').crop(caja); q=np.asarray(im,'f4')/255; bg=np.median(np.r_[q[:8].reshape(-1,3),q[:,:8].reshape(-1,3),q[:,-8:].reshape(-1,3)],0); d=np.abs(q-bg).max(2); tibio=np.clip((np.ptp(q-bg,axis=2)-.05)/.05,0,1); al=np.maximum(np.clip((d-ruido)/.12,0,1),tibio)   # hueso y cera se parecen al gris del estudio: los salva el color
    al=al*(1-np.clip((q.mean(2)-.42)/.08,0,1)*np.clip((.09-np.ptp(q-bg,axis=2))/.04,0,1))   # sombra gris del suelo del estudio
    w=(al>.95).astype('f4'); s=np.dstack([G(q[...,k]*w,3) for k in range(3)])/(G(w,3)[...,None]+1e-4); q=np.where((al>.95)[...,None],q,s); q=np.clip(q*gan,0,1)
    I=Image.fromarray((np.dstack([q,al])*255).astype('u1')); b=I.getchannel('A').point(lambda v:255*(v>120)).getbbox(); I=I.crop(b); I=I.resize((round(alto*I.width/I.height),alto),Image.LANCZOS); I.save(nom,quality=92,method=6); print(nom,I.size,bg.round(2))
suelta(P+'props/P07_estandarte_quemado_4vistas.webp',(140,0,620,880),'arte/puente/estandarte_quemado.webp',1024,.16,1.0)
suelta('drive/ARENA_04_TRONO_TANDA02/arena-04/props/P05_candelabro_4vistas.webp',(150,0,640,858),'arte/tex/candelabro.webp',1024,.30,1.25)
