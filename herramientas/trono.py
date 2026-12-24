# Construye la sala del trono y le hornea la luz. blender -b --offline-mode --python herramientas/trono.py -- [muestras]
# Reutiliza trozos de arena.py (sillares, horneado) y de cripta.py (nervios, piezas sueltas) leyendolos, para no tocar escenarios que ya funcionan.
# shortcut: depende de las marcas de texto de esos dos archivos; si se vuelven a editar a fondo, pasar lo comun a un modulo.
import os
_d=os.path.dirname(os.path.abspath(__file__)); _s,_c=(open(f'{_d}/{f}.py',encoding='utf8').read() for f in('arena','cripta')); _t=lambda a,b,s=_s:s[s.index(a):s.index(b)]
exec(compile(_t('import bpy','H=2.1; ZF')+_t('def roca(','for s in(-1,1):\n    for i in range(26)'),'arena.py','exec')); exec(compile(_t('def nervio(','for s,h in((-1,.92)',_c),'cripta.py','exec'))
R.seed(41); XL=5.5; YD=1.2; ZD=-7.3; ZF=-10.3   # YD, ZD: altura y borde del estrado (tambien en src/trono.js)
piedra=Malla('piedra',mat('piedra',(.10,.10,.11),tex='piedra_color.webp')); suelo=Malla('suelo',mat('losas',(.07,.07,.075),tex='losas_color.webp')); fondo=Malla('fondo',mats['piedra']); negro=Malla('negro',mat('negro',(.004,.004,.004),1))
# 1 suelo: losas grandes y casi a ras, para que el anillo de bronce se lea entero
z=5.6
while z>ZD-.2:
    d=R.uniform(.95,1.35); x=-8.2
    while x<8.2:
        w=R.uniform(1.1,1.8); bloque(suelo,marco(V(x+w/2,-.1+R.uniform(-.004,.002),z-d/2),(V(1,R.uniform(-.0015,.0015),0)).normalized(),V(0,0,-1),V(0,1,0)),w-.012,d-.012,.2,celdas=LO,bis=.012,jit=.002,sub=3,tono=R.uniform(.82,1.08)); x+=w
    z-=d
caja(negro,0,-.16,-1,18,.1,16,bis=0)
# 2 estrado y escalinata
pared(piedra,(-8,ZD),(1,0),6.15,0,YD-.12,.5,h=(.3,.4)); pared(piedra,(1.85,ZD),(1,0),6.15,0,YD-.12,.5,h=(.3,.4))
for s in(-1,1):
    x=1.85
    while x<8: w=R.uniform(.8,1.3); caja(piedra,s*(x+w/2),YD-.06,ZD-.12,w-.012,.16,.8); x+=w
for i in range(4):
    for j in range(13): caja(piedra,-7.8+j*1.3,YD-.1,ZD-1.0-i*.8,1.29,.2,.79)
NE=8
for i in range(NE):
    y=YD*(i+1)/NE; z0=ZD+1.75-i*.25; x=-1.72
    while x<1.7: w=min(R.uniform(.7,1.3),1.72-x); w=1.72-x if 1.72-x-w<.3 else w; caja(piedra,x+w/2,y-.13,z0-.2,w-.01,.26,.42,bis=.025,jit=.008); x+=w
    for s in(-1,1): caja(piedra,s*1.89,y/2+.06,z0-.14,.3,y+.14,.27)
for s in(-1,1): caja(piedra,s*1.89,.32,ZD+1.95,.46,.64,.46); caja(piedra,s*1.89,.7,ZD+1.95,.56,.12,.56)
for i in range(2): caja(piedra,0,YD+.08+i*.16,-8.75-i*.1,3.5-i*.4,.17,2.5-i*.3)
# 3 muro del fondo con el gran arco tras el trono y nichos altos
pared(piedra,(-8.4,ZF),(1,0),16.8,YD,9.2,.6,[(8.4,1.75,4.1),(8.4-3.55,.62,3.2),(8.4+3.55,.62,3.2),(8.4-5.7,.62,3.2),(8.4+5.7,.62,3.2)],h=(.42,.58),w=(.7,1.4))
pared(fondo,(-8.8,ZF-2.0),(1,0),17.6,YD,9.5,.4,h=(.45,.6),w=(.8,1.5))
for s in(-1,1):
    for x in(3.55,5.7): caja(piedra,s*x,YD+1.0,ZF+.12,1.7,.2,.5); [caja(piedra,s*x+d*.6,YD+.78,ZF+.08,.2,.28,.36) for d in(-1,1)]
# 4 naves laterales y muros con las puertas de los luchadores, a la misma medida que el foso
for s in(-1,1):
    o,di=((-8.2,-4.6),(0,-1)) if s<0 else ((8.2,ZF),(0,1)); pared(piedra,o,di,5.8,0,8.5,.6,[(2.6,.9,2.6)],h=(.42,.58),w=(.7,1.4))
    o,di=((-XL,5.4),(0,-1)) if s<0 else ((XL,-4.4),(0,1)); c=5.4 if s<0 else 4.4
    pared(piedra,o,di,9.8,0,5.6,.6,[(c,1.05,1.75)]); caja(negro,s*(XL+2.8),1.5,0,.1,3.4,3,bis=0); caja(piedra,s*(XL+1.7),-.02,0,2.4,.1,2.8)
    for q in(-1,1): pared(piedra,(s*(XL+.5),q*1.55+s*.15),(s,0),2.4,0,3.1,.3)
    caja(negro,s*(XL+1.7),3.1,0,2.4,.1,3,bis=0)
    for i in range(3): caja(suelo,s*(XL+.9+i*.8),-.1,0,.78,.2,2.6,celdas=LO)
# 5 pilares en perspectiva hacia el trono y nervios de la boveda
PIL=[(3.9,-4.15,0,4.7),(3.4,-6.4,0,4.9),(2.95,-9.3,YD,3.9)]
for s in(-1,1):
    for x,z,y,a in PIL: nervio(V(s*x,y+a-.1,z),V(0,y+a+.6,z-.2),2.6,1,.4); nervio(V(s*x,y+a-.1,z),V(s*8.2,y+a+.2,z-.2),1.6,1,.34)
    for (x,z,y,a),(x2,z2,y2,a2) in zip(PIL,PIL[1:]): nervio(V(s*x,y+a,z),V(s*(x+x2)/2,y+a+.9,(z+z2)/2),.5,1,.36); nervio(V(s*x2,y2+a2,z2),V(s*(x+x2)/2,y+a+.9,(z+z2)/2),.5,1,.36)
# 6 escombros a los lados; el carril queda libre
for s in(-1,1):
    for i in range(46): k=R.random()**1.5; roca(piedra,s*(XL-.1-k*2.2),.02,R.uniform(-4.6,-2.4)-k*.3,R.uniform(.04,.2)*(1.15-k*.7))
    for i in range(14): roca(piedra,s*(XL-.2-R.random()*.9),.02,R.uniform(1.8,3.4),R.uniform(.05,.18))
    for i in range(16): roca(piedra,s*R.uniform(2.3,6.5),.02,ZD+R.uniform(.1,.7),R.uniform(.04,.17))
O={m.n:m.fin() for m in(suelo,piedra,fondo,negro) if len(m.bm.verts)}
exec(compile(_t('def pieza(',"pieza('campana'",_c),'cripta.py','exec'))
for s in(-1,1):
    for i,(x,z,y,a) in enumerate(PIL): pieza('pilar',(.05,.047,.042),s*x,z,180 if i else 0,a,y=y)
if os.path.exists(BASE+'arte/piezas/trono_calavera.glb'): pieza('trono_calavera',(.06,.055,.05),0,-8.75,0,2.95,y=YD+.32)
for o in O.values():
    if 'tono' not in o.data.attributes: o.data.attributes.new('tono','FLOAT','POINT').data.foreach_set('value',np.ones(len(o.data.vertices),'f4'))
    bpy.context.view_layer.objects.active=o
    if o.name in('piedra','suelo','fondo'): w=o.modifiers.new('w','WEIGHTED_NORMAL'); w.weight=100; o.select_set(True); bpy.ops.object.modifier_apply(modifier='w')
print('TRIS',{n:sum(len(p.vertices)-2 for p in o.data.polygons) for n,o in O.items()},'VERTS',sum(len(o.data.vertices) for o in O.values()))
exec(compile(_t("S.render.engine='CYCLES'",'FU=(1,.36'),'arena.py','exec')); exec(compile(_t('def hornea(','import time; t=time.time()'),'arena.py','exec'))
W.node_tree.nodes['Background'].inputs[0].default_value=(.3,.42,.6,1); W.node_tree.nodes['Background'].inputs[1].default_value=.05
FU=(1,.38,.1); FR=(.42,.72,1)
directas=[luz('SPOT',(-.8,9.2,2.6),(.62,.77,1),1300,.5,(0,0,-.15),spot_size=.62,spot_blend=.8)]; quietas=[]
for s in(-1,1):
    quietas+=[luz('POINT',(s*2.1,2.75,-4.7),FU,230,.2),luz('POINT',(s*1.95,3.35,-7.6),FU,120,.18),luz('POINT',(s*(XL+1.6),1.2,0),FU,50,.4)]   # braseros colgantes y puertas
    quietas+=[luz('POINT',(s*x,YD+.45,ZD+.28),FU,42,.15) for x in(2.4,3.9,5.4,6.8)]+[luz('POINT',(s*x,YD+1.4,ZF-.15),FU,45,.12) for x in(3.55,5.7)]+[luz('POINT',(s*5.0,.5,-3.7),FU,30,.15),luz('AREA',(s*7.6,3.0,-7.4),(.35,.4,.9),190,a=(s*3,1.5,-6.5),size=1.2)]
quietas+=[luz('SPOT',(.6,11.5,-7.0),FR,6500,.4,(0,YD+1.2,-8.9),spot_size=.42,spot_blend=.8),luz('AREA',(0,4.2,ZF-1.5),FR,240,a=(0,3.2,ZF+2),size=2.4),luz('AREA',(0,6.0,3.5),(.55,.6,.8),150,a=(0,1.6,-8),size=5)]   # haz sobre el trono, claridad tras el arco y relleno frontal
import time; t=time.time()
for l in quietas: l.hide_render=True
A=hornea({'INDIRECT'}); directas[0].hide_render=True
for l in quietas: l.hide_render=False
B=hornea({'DIRECT','INDIRECT'}); print('HORNEADO',round(time.time()-t),'s')
for n in A:
    o=O[n]; c=A[n]+B[n]; tn=np.empty(len(c),'f4'); o.data.attributes['tono'].data.foreach_get('value',tn); tn[tn==0]=1; c=np.minimum(c,1.3) if n=='pilar' else 1.1*c/(c+1.0) if n=='trono_calavera' else c   # el haz da de lleno en el trono: se comprime para no quemar la calavera
    print(n,'media',c.mean(0).round(3),'p99',np.percentile(c,99).round(2)); o.data.color_attributes['horno'].data.foreach_set('color',np.c_[np.clip(c*tn[:,None]/4.0,0,1),np.ones(len(c))].astype('f4').ravel())
exec(compile(_t('for m in mats.values():\n    for q in',"print('LISTO')",_c).replace('arte/cripta.','arte/trono.')+"print('LISTO')",'cripta.py','exec'))
