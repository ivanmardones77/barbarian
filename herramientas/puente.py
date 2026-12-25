# Construye el puente de lava y le hornea la luz. blender -b --offline-mode --python herramientas/puente.py -- [muestras]
# Igual que trono.py: lee trozos de arena.py y cripta.py para no tocar escenarios que ya funcionan.
import os
_d=os.path.dirname(os.path.abspath(__file__)); _s,_c=(open(f'{_d}/{f}.py',encoding='utf8').read() for f in('arena','cripta')); _t=lambda a,b,s=_s:s[s.index(a):s.index(b)]
exec(compile(_t('import bpy','H=2.1; ZF')+_t('def roca(','for s in(-1,1):\n    for i in range(26)'),'arena.py','exec'))
from mathutils import noise
R.seed(77); XL=5.5; ZA=2.9; ZB=-3.5; YL=-2.6   # canto delantero y trasero del tablero, nivel de la lava (tambien en src/puente.js)
piedra=Malla('piedra',mat('piedra',(.10,.09,.08),tex='piedra_color.webp')); suelo=Malla('suelo',mat('losas',(.07,.065,.06),tex='losas_color.webp')); agujas=Malla('agujas',mat('agujas',(.05,.045,.042))); negro=Malla('negro',mat('negro',(.004,.004,.004),1))
# 1 tablero: calzada gastada y cantos rotos
z=ZA
while z>ZB+.1:
    d=min(R.uniform(.5,.85),z-ZB); x=-10.5+R.uniform(0,.5); carril=abs(z-d/2)<1.3
    while x<10.5:
        w=R.uniform(.6,1.25); bloque(suelo,marco(V(x+w/2,-.15+R.uniform(-.008,.004)*(1 if carril else 2.6),z-d/2),(V(1,R.uniform(-.004,.004),0)).normalized(),V(0,0,-1),V(0,1,0)),w-.016,d-.016,.3,celdas=LO,bis=.02,jit=.005,sub=2,tono=R.uniform(.72,1.1)); x+=w
    z-=d
caja(negro,0,-.4,(ZA+ZB)/2,21,.2,ZA-ZB-.5,bis=0)
for zc,s in((ZA,1),(ZB,-1)):
    x=-10.5
    while x<10.5:
        w=R.uniform(.8,1.5); caja(piedra,x+w/2,-.2+R.uniform(-.02,.01),zc+s*.12,w-.02,.42,.4,bis=.05,jit=.02); 
        if R.random()>.25: caja(piedra,x+w/2,-.55,zc-s*.05,w*R.uniform(.6,.95),.34,.4,bis=.05,jit=.03)
        x+=w
pared(piedra,(-10.5,ZA-.55),(1,0),21,YL-.3,-.38,.6,[(10.5+k*3.5,1.2,-1.85) for k in range(-2,3)],h=(.3,.42),w=(.5,.95))   # arcos: solo se ven con el movil en vertical
for k in range(-3,4):   # tajamares y escoria al pie de cada pila
    x=k*3.5+1.75; [caja(piedra,x+R.uniform(-.03,.03),YL-.1+i*.36,ZA-.35+R.uniform(-.02,.02),.95-i*.07,.35,.7-i*.05,bis=.04,jit=.015) for i in range(5)]
    for i in range(12): roca(piedra,x+R.gauss(0,.55),YL-.02,ZA+R.uniform(-.2,.5),R.uniform(.1,.32))
# 2 torres de entrada, con la puerta a la medida del foso
for s in(-1,1):
    o,di=((-XL,2.3),(0,-1)) if s<0 else ((XL,-2.3),(0,1)); pared(piedra,o,di,4.6,0,4.3,.6,[(2.3,1.05,1.75)],falta=.05)
    for zc in(-2.15,2.15): pared(piedra,((XL if s>0 else -XL-3.4),zc),(1,0),3.4,0,4.3,.5,h=(.4,.55),w=(.7,1.3),falta=.05)
    caja(negro,s*(XL+2.8),1.5,0,.1,3.4,3,bis=0); caja(negro,s*(XL+1.7),3.1,0,2.4,.1,3,bis=0); caja(negro,s*(XL+1.8),3.95,0,3.0,.1,4,bis=0)
    for q in(-1,1): pared(piedra,(s*(XL+.5),q*1.55+s*.15),(s,0),2.4,0,3.1,.3)
    for i in range(7):
        if R.random()>.25: caja(piedra,s*(XL+.05+R.uniform(-.04,.04)),4.5+R.uniform(-.05,.08),-2.1+i*.7,.7,R.uniform(.3,.5),.55,bis=.05,jit=.02)
    for i in range(40): k=R.random()**1.4; roca(piedra,s*(XL-.1-k*1.6),.02,R.choice((-1,1))*R.uniform(1.7,2.9),R.uniform(.04,.2)*(1.15-k*.7))
# 3 barandilla del fondo: postes de la lamina P04 (las cadenas van en el .js)
for i,x in enumerate((-5.0,-2.9,-.8,1.3,3.4,5.2)):
    y=.1; caja(piedra,x,y,ZB+.32,.42,.2,.42); caja(piedra,x,.26,ZB+.32,.34,.14,.34)
    for j in range(3 if i!=2 else 1): caja(piedra,x,.46+j*.26,ZB+.32,.25,.255,.25,bis=.02,jit=.006)
    if i!=2: caja(piedra,x,1.12,ZB+.32,.36,.1,.36); caja(piedra,x,1.2,ZB+.32,.27,.08,.27)
for i in range(60): roca(piedra,R.uniform(-5.4,5.4),.02,ZB+R.uniform(.05,.45),R.uniform(.03,.14))
# 4 agujas de basalto que salen de la lava; el hueco del centro-derecha deja ver el volcan
def aguja(x,z,h,r):
    n,m=22,max(12,int(h*4.5)); f=R.uniform(0,99); lx,lz=R.uniform(-.12,.12)*h,R.uniform(-.1,.1)*h; an=[]; tn=R.uniform(.7,1.1)
    for i in range(m+1):
        t=i/m; fila=[]
        for j in range(n):
            g=j/n*2*math.pi; cx,cz=math.cos(g),math.sin(g); esc=math.floor(t*h*.8+noise.noise(Vec((cx*1.3+f,cz*1.3,3)))*1.6); q=r*(1-.62*t**1.2-.045*esc*(1-t*.4)/max(1,h*.3))*(1+.12*(1 if (j//2)%2 else -1))*(1+.62*noise.noise(Vec((cx*1.4+f,cz*1.4,t*h*.35)))+.26*noise.noise(Vec((cx*4+f,cz*4,t*h*1.3)))+.10*noise.noise(Vec((cx*11,cz*11+f,t*h*3.1))))*(1+.35*max(0,.2-t)*5)*(1 if i<m else .55)+.03
            v=agujas.bm.verts.new(V(x+lx*t*t+q*math.cos(g),YL-.4+(h+.4)*t+(.30*h/m)*noise.noise(Vec((j*2.1,f,i*1.0)))+(.16*r*noise.noise(Vec((cx*1.9+f,cz*1.9,9)))*2*t**6),z+lz*t*t+q*math.sin(g))); v[agujas.tono]=tn; fila.append(v)
        an.append(fila)
    for i in range(m):
        for j in range(n):
            k=(j+1)%n; c=agujas.bm.faces.new((an[i][k],an[i][j],an[i+1][j],an[i+1][k])); c.smooth=False
            for l,(u,w) in zip(c.loops,((j+1,i),(j,i),(j,i+1),(j+1,i+1))): l[agujas.uv].uv=(u/n*max(1,round(r*2)),w/m*h*.45)
    agujas.bm.faces.new(list(reversed(an[-1])))
for x,z,h,r in((-7.6,-7.2,6.2,1.5),(-9.6,-9.5,8.4,2.1),(-6.2,-10.5,4.6,1.4),(-3.0,-13,3.7,1.5),(-1.2,-17,4.0,2.0),(-12,-15,10,3.0),(-7.5,-18,7.2,2.6),(1.2,-11.5,2.5,.9),(3.0,-20,3.0,1.9),(7.4,-8.0,4.9,1.3),(9.3,-10.2,7.6,1.9),(12.5,-14.5,8.6,2.7),(10.0,-19,5.4,2.4),(16,-20,9,3.4),(-17,-21,11,3.8)):
    aguja(x,z,h,r)
    for _ in range(3): g=R.uniform(0,6.28); aguja(x+r*1.05*math.cos(g),z+r*1.05*math.sin(g),h*R.uniform(.22,.55),r*R.uniform(.35,.55))
O={m.n:m.fin() for m in(suelo,piedra,agujas,negro)}
exec(compile(_t('def pieza(',"pieza('campana'",_c),'cripta.py','exec'))
for x,z,h,g in((-3.75,-5.4,3.1,0),(5.3,-7.6,5.6,0),(8.4,-9.4,7.4,90),(-8.2,-4.9,4.6,90)): pieza('volcan',(.05,.045,.04),x,z,g,h,y=YL-.1)
if os.path.exists(BASE+'arte/piezas/estatua.glb'): pieza('estatua',(.05,.047,.045),-3.75,-5.4,18,3.3,y=YL+2.98)
if os.path.exists(BASE+'arte/piezas/rocalava.glb'):
    for x,z,g,h in((.2,-6.6,20,2.6),(5.6,-8.6,130,4.4),(-6.0,-6.2,250,3.4)): pieza('rocalava',(.05,.045,.04),x,z,g,h,y=YL-.15)
for o in O.values():
    if 'tono' not in o.data.attributes: o.data.attributes.new('tono','FLOAT','POINT').data.foreach_set('value',np.ones(len(o.data.vertices),'f4'))
    bpy.context.view_layer.objects.active=o
    if o.name in('piedra','suelo'): w=o.modifiers.new('w','WEIGHTED_NORMAL'); w.weight=100; o.select_set(True); bpy.ops.object.modifier_apply(modifier='w')
print('TRIS',{n:sum(len(p.vertices)-2 for p in o.data.polygons) for n,o in O.items()},'VERTS',sum(len(o.data.vertices) for o in O.values()))
exec(compile(_t("S.render.engine='CYCLES'",'FU=(1,.36'),'arena.py','exec')); exec(compile(_t('def hornea(','import time; t=time.time()'),'arena.py','exec'))
W.node_tree.nodes['Background'].inputs[0].default_value=(.62,.27,.11,1); W.node_tree.nodes['Background'].inputs[1].default_value=.10
FU=(1,.30,.06)
bpy.ops.mesh.primitive_plane_add(size=1,location=V(0,YL,-12)); l=bpy.context.object; l.scale=(90,80,1); l.data.materials.append(mat('lava',(.02,.01,.005),1,0,FU,1.5))
luz('AREA',(12.5,6.5,-34),(1,.42,.14),5200,a=(0,0,-2),size=9); luz('AREA',(0,9,7),(.75,.62,.55),190,a=(0,.4,-3),size=7)   # el volcan y un relleno de cielo por delante
for s in(-1,1): luz('POINT',(s*(XL+1.6),1.2,0),FU,60,.4)
import time; t=time.time(); A=hornea({'DIRECT','INDIRECT'}); print('HORNEADO',round(time.time()-t),'s')
for n in A:
    o=O[n]; c=A[n]; tn=np.empty(len(c),'f4'); o.data.attributes['tono'].data.foreach_get('value',tn); tn[tn==0]=1; c=np.minimum(c,2.0)
    print(n,'media',c.mean(0).round(3),'p99',np.percentile(c,99).round(2)); o.data.color_attributes['horno'].data.foreach_set('color',np.c_[np.clip(c*tn[:,None]/4.0,0,1),np.ones(len(c))].astype('f4').ravel())
O['agujas'].data.polygons.foreach_set('use_smooth',np.ones(len(O['agujas'].data.polygons),bool))   # las aristas las marca el material (flatShading): asi comparten vertices y pesan la tercera parte
exec(compile(_t('for m in mats.values():\n    for q in',"print('LISTO')",_c).replace('arte/cripta.','arte/puente.')+"print('LISTO')",'cripta.py','exec'))
