# Construye la cripta inundada y le hornea la luz. blender -b --offline-mode --python herramientas/cripta.py -- [muestras]
# Reutiliza las piezas de arena.py (sillares, columnas, horneado) leyendo sus trozos: así el foso, que ya funciona, no se toca.
# shortcut: depende de las marcas de texto de arena.py; si nace un tercer escenario, pasar lo común a un módulo.
import os
_f=os.path.dirname(os.path.abspath(__file__))+'/arena.py'; _s=open(_f,encoding='utf8').read(); _t=lambda a,b:_s[_s.index(a):_s.index(b)]
exec(compile(_t('import bpy','H=2.1; ZF')+_t('def columna(','XC=(2.35')+_t('def roca(','for s in(-1,1):\n    for i in range(26)'),_f,'exec'))
R.seed(23); XL=5.5; ZF=-5.0; HC=4.15
piedra=Malla('piedra',mat('piedra',(.10,.12,.11),tex='piedra_color.webp')); suelo=Malla('suelo',mat('losas',(.08,.1,.09),tex='losas_color.webp')); fondo=Malla('fondo',mats['piedra'])
hierro=Malla('hierro',mat('hierro',(.07,.07,.065),.5,.85)); negro=Malla('negro',mat('negro',(.004,.004,.004),1))
ARCOS=(-4.55,-1.75,4.6)   # centros de las verjas (tambien en src/cripta.js)
# 1 suelo
z=5.6
while z>ZF-.3:
    d=R.uniform(.6,1.0); x=-XL-1.2
    while x<XL+1.2:
        w=R.uniform(.7,1.45); carril=abs(z-d/2)<1.2
        bloque(suelo,marco(V(x+w/2,-.1+R.uniform(-.008,.004)*(1 if carril else 2.5),z-d/2),(V(1,R.uniform(-.004,.004),0)).normalized(),V(0,0,-1),V(0,1,0)),w-.018,d-.018,.2,celdas=LO,bis=.016,jit=.004,sub=2,tono=R.uniform(.7,1.1)); x+=w
    z-=d
caja(negro,0,-.16,0,16,.1,14,bis=0)
# 2 muro con verjas, pilastras y cornisa rota
def estriada(M,a,b,r,rota=0,n=14):      # fuste con estrias; rota = cuanto se parte la punta
    d=b-a; q=d.to_track_quat('Z','Y'); k=max(2,int(d.length/.16)); c=R.choice(PI_); tn=R.uniform(.75,1.1); an=[]; fase=R.uniform(0,6)
    for i in range(k+1):
        f=[]
        for j in range(n*2):
            g=j/(n*2)*2*math.pi; junta=(i%4==0 and 0<i<k); rr=r*(1 if j%2 else .86)*(.93 if junta else 1)*(1+R.uniform(-.008,.008)); h=d.length*i/k
            if rota and i==k: h+=rota*(math.sin(g+fase)*.9+math.sin(2*g-fase)*.35+R.uniform(-.06,.06)); 
            v=M.bm.verts.new(a+q@Vec((rr*math.cos(g),rr*math.sin(g),h))); v[M.tono]=tn; f.append(v)
        an.append(f)
    def pon(vs,uv):
        g=M.bm.faces.new(vs); g.smooth=True
        for l,(u,w) in zip(g.loops,uv): l[M.uv].uv=((c[0]+(c[2]-c[0])*u)/800,1-(c[1]+(c[3]-c[1])*w)/800)
    for i in range(k):
        for j in range(n*2): u=lambda t:.1+.8*abs(((t/n)%2)-1); w=lambda t:.1+.8*abs(((t*.16/1.1)%2)-1); pon((an[i][j],an[i][(j+1)%(n*2)],an[i+1][(j+1)%(n*2)],an[i+1][j]),((u(j),w(i)),(u(j+1),w(i)),(u(j+1),w(i+1)),(u(j),w(i+1))))
    for f,p,s in((an[0],a,-1),(an[-1],b,1)):
        m=M.bm.verts.new(p+d.normalized()*(-.02*s)); m[M.tono]=tn*.9
        for j in range(n*2): e=(f[j],f[(j+1)%(n*2)],m) if s>0 else (f[(j+1)%(n*2)],f[j],m); pon(e,[(.5+.4*math.cos(j/n*math.pi),.5+.4*math.sin(j/n*math.pi))]*2+[(.5,.5)])
pared(piedra,(-8,ZF),(1,0),16,0,HC,.7,[(x+8,.95,2.0) for x in ARCOS])
for x in ARCOS:
    caja(piedra,x,-.02,ZF-.9,2.2,.1,1.7); [caja(piedra,x+s*1.12,1.5,ZF-1.1,.2,3.2,.9) for s in(-1,1)]; caja(negro,x,3.2,ZF-1.2,2.4,.1,1.1,bis=0)
    caja(piedra,x,.07,ZF+.2,2.3,.14,.5)
for x in(-6.3,-3.15,-.35,3.1,6.2):
    caja(piedra,x,.2,ZF+.24,.86,.4,.62); caja(piedra,x,.48,ZF+.22,.74,.18,.54); estriada(piedra,V(x,.56,ZF+.18),V(x,HC-.5,ZF+.18),.27); caja(piedra,x,HC-.38,ZF+.22,.7,.22,.56); caja(piedra,x,HC-.16,ZF+.24,.86,.24,.66)
# pilar de la antorcha, ancho y adelantado
for i in range(8): caja(piedra,1.4+R.uniform(-.02,.02),.26+i*.5,ZF+.38,(1.25 if i in(0,7) else 1.02)+R.uniform(-.03,.03),.488,.8,bis=.03)
caja(piedra,1.4,4.24,ZF+.4,1.4,.24,1.0)
cil(hierro.bm,V(1.4,1.62,ZF+.98),V(1.4,2.2,ZF+1.0),.035,12,.05); cil(hierro.bm,V(1.4,2.16,ZF+1.0),V(1.4,2.3,ZF+1.0),.06,14,.13); [cil(hierro.bm,V(1.4,y,ZF+.74),V(1.4,y,ZF+1.0),.022,8) for y in(1.75,2.08)]; caja(hierro,1.4,1.92,ZF+.8,.16,.55,.03,bis=.008)
x=-8
while x<8:
    w=R.uniform(.6,1.2)
    if R.random()>.12: caja(piedra,x+w/2,HC+.13,ZF+.1+R.uniform(-.03,.03),w-.015,.26,1.1,bis=.04,jit=.015); 
    if R.random()>.45: caja(piedra,x+w/2,HC+.36,ZF+R.uniform(-.1,.05),w*R.uniform(.5,.9),.2,.7,bis=.05,jit=.03)
    x+=w
# 3 piso alto en ruinas y nervios de la boveda
pared(piedra,(-8,ZF-1.5),(1,0),16,HC,9.0,.6,[(2.0,.8,5.6),(4.85,.8,5.6),(7.65,.8,5.6),(12.6,.8,5.6)],h=(.4,.55),w=(.6,1.3),falta=.16)
pared(fondo,(-9,ZF-4.2),(1,0),18,0,9.5,.4,h=(.45,.6),w=(.8,1.5))
def nervio(p0,p1,alto,hasta,an=.42):
    n=26; pts=[p0.lerp(p1,i/n)+V(0,alto*math.sin(math.pi*i/n/1.0*.5),0) for i in range(n+1)]
    for i in range(int(n*hasta)):
        a,b=pts[i],pts[i+1]; ex=(b-a).normalized(); ey=V(0,1,0); ey=(ey-ex*ey.dot(ex)).normalized() if abs(ex.dot(ey))<.98 else V(0,0,1); bloque(piedra,marco((a+b)/2,ex,ey,ex.cross(ey)),(b-a).length*1.03,an*R.uniform(.9,1.08),an*.9,bis=.035,jit=.015)
for s,h in((-1,.92),(1,.55)): nervio(V(s*6.2,HC+.4,ZF+.3),V(s*.2,HC+1.6,ZF+2.2),3.0,h); nervio(V(s*3.1,HC+.4,ZF+.2),V(s*.6,HC+1.6,ZF-1.0),3.2,h*.8,.34)
# 4 muros laterales con las puertas de los luchadores, a la misma medida que el foso
for s in(-1,1):
    o,di=((-XL,5.4),(0,-1)) if s<0 else ((XL,-5.0),(0,1)); c=5.4 if s<0 else 5.0
    pared(piedra,o,di,10.4,0,5.4,.6,[(c,1.05,1.75)]); caja(negro,s*(XL+2.8),1.5,0,.1,3.4,3,bis=0); caja(piedra,s*(XL+1.7),-.02,0,2.4,.1,2.8)
    for q in(-1,1): pared(piedra,(s*(XL+.5),q*1.55+s*.15),(s,0),2.4,0,3.1,.3)
    caja(negro,s*(XL+1.7),3.1,0,2.4,.1,3,bis=0)
    for i in range(3): caja(suelo,s*(XL+.9+i*.8),-.1,0,.78,.2,2.6,celdas=LO)
# 5 columnas caidas, tocones y gradas rotas; el carril queda libre
for x,z,h,r in((-3.0,-3.7,1.7,.27),(-.1,-3.95,1.05,.26),(3.75,-4.0,1.35,.25)): caja(piedra,x,.12,z,.8,.24,.8); caja(piedra,x,.3,z,.66,.14,.66); estriada(piedra,V(x,.36,z),V(x+.03,h,z),r,.16)
for a,b,r in((V(-4.5,.95,-3.3),V(-3.55,.28,-2.75),.27),(V(-3.3,.25,-2.55),V(-2.45,.25,-2.8),.25),(V(-1.5,.24,-3.5),V(-.75,.24,-3.2),.24),(V(4.3,.25,-2.3),V(4.95,.25,-2.75),.25)): estriada(piedra,a,b,r,.1)
for x in(-4.95,4.95): caja(piedra,x,.16,-3.75,1.25,.32,1.15,bis=.04); caja(piedra,x,.5,-3.8,.98,.38,.9,bis=.04); caja(piedra,x,.77,-3.8,1.1,.16,1.0,bis=.04)   # peanas de las gargolas
for i in range(3): caja(piedra,3.6+i*.05,.07+i*.13,ZF+1.0-i*.27,2.4-i*.25,.14,.32,bis=.035,jit=.02)
for i in range(110):
    s=R.choice((-1,1)); k=R.random()**1.4; roca(piedra,s*(XL-.2-k*4.6),.02,R.uniform(-4.5,-2.5)+k*-.2,R.uniform(.04,.24)*(1.1-k*.6))
for s in(-1,1):
    for i in range(16): roca(piedra,s*(XL-.2-R.random()*.9),.02,R.uniform(1.7,3.4),R.uniform(.05,.2))
O={m.n:m.fin() for m in(suelo,piedra,fondo,hierro,negro) if len(m.bm.verts)}
# piezas sueltas hechas con TRELLIS y aligeradas (arte/piezas): se posan en el suelo y se hornean con lo demas
def pieza(n,color,x,z,giro,esc,y=0,cae=0):
    bpy.ops.import_scene.gltf(filepath=f'{BASE}arte/piezas/{n}.glb'); o=next(o for o in bpy.context.selected_objects if o.type=='MESH'); M=Matrix.Rotation(math.radians(giro),4,'Z')@Matrix.Rotation(math.radians(cae),4,'X')@Matrix.Scale(esc,4)@o.matrix_world
    o.parent=None; o.data.transform(M); o.matrix_world=Matrix(); o.data.transform(Matrix.Translation(V(x,y,z)-Vec((0,0,min(v.co.z for v in o.data.vertices))))); o.data.materials.clear(); o.data.materials.append(mat(n,color,.6))
    if n in O: bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); O[n].select_set(True); bpy.context.view_layer.objects.active=O[n]; bpy.ops.object.join()   # repetida: misma malla y mismo material, una sola llamada
    else: o.name=n; O[n]=o
pieza('campana',(.12,.14,.1),2.95,-2.95,140,1.5,y=-.03,cae=-5)
for s in(-1,1): pieza('gargola',(.13,.14,.12),s*4.95,-3.8,s*-24,1.3,y=.84)
for o in O.values():
    if 'tono' not in o.data.attributes: o.data.attributes.new('tono','FLOAT','POINT').data.foreach_set('value',np.ones(len(o.data.vertices),'f4'))
    bpy.context.view_layer.objects.active=o
    if o.name in('piedra','suelo','fondo'): w=o.modifiers.new('w','WEIGHTED_NORMAL'); w.weight=100; o.select_set(True); bpy.ops.object.modifier_apply(modifier='w')
print('TRIS',{n:sum(len(p.vertices)-2 for p in o.data.polygons) for n,o in O.items()},'VERTS',sum(len(o.data.vertices) for o in O.values()))
exec(compile(_t("S.render.engine='CYCLES'",'FU=(1,.36'),_f,'exec')); exec(compile(_t('def hornea(','import time; t=time.time()'),_f,'exec'))
W.node_tree.nodes['Background'].inputs[0].default_value=(.16,.42,.5,1); W.node_tree.nodes['Background'].inputs[1].default_value=.07
VE=(.10,.72,.62); AN=(1.4,2.35,ZF+1.15)
directas=[luz('SPOT',(-1.4,9.2,2.6),(.45,.85,.95),1500,.5,(0,0,-.15),spot_size=.62,spot_blend=.8)]; antorcha=luz('POINT',AN,(1,.42,.13),210,.12); quietas=[]
for x in ARCOS: quietas.append(luz('AREA',(x,1.7,ZF-1.5),VE,330,a=(x*.8,.6,0),size=1.7))
for x in(-6.0,-3.15,-.35,4.6): quietas.append(luz('POINT',(x,6.2,ZF-2.6),VE,45,.3))
for s in(-1,1): quietas.append(luz('POINT',(s*(XL+1.6),1.4,0),VE,60,.4))
quietas.append(luz('SPOT',(2.5,11,-2.5),(.4,.7,.95),2600,.5,(-1.0,4,ZF-1.4),spot_size=.7,spot_blend=.9))
quietas.append(luz('AREA',(-1.5,5.5,4.5),(.35,.75,.72),150,a=(0,1.6,ZF),size=5))   # relleno frontal: sin el, las columnas a contraluz son bultos negros
for x in(-4.6,0,4.6): quietas.append(luz('SPOT',(x,HC+.7,ZF+1.6),(.2,.75,.7),420,.4,(x*.6,9.5,ZF-1.0),spot_size=1.7,spot_blend=1))
import time; t=time.time()
for l in quietas+[antorcha]: l.hide_render=True
A=hornea({'INDIRECT'}); directas[0].hide_render=True
for l in quietas+[antorcha]: l.hide_render=False
B=hornea({'DIRECT','INDIRECT'}); print('HORNEADO',round(time.time()-t),'s')
for n in A:
    o=O[n]; c=A[n]+B[n]; tn=np.empty(len(c),'f4'); o.data.attributes['tono'].data.foreach_get('value',tn); tn[tn==0]=1
    print(n,'media',c.mean(0).round(3),'p99',np.percentile(c,99).round(2)); o.data.color_attributes['horno'].data.foreach_set('color',np.c_[np.clip(c*tn[:,None]/4.0,0,1),np.ones(len(c))].astype('f4').ravel())
for m in mats.values():
    for q in [q for q in m.node_tree.nodes if q.type=='TEX_IMAGE']: m.node_tree.nodes.remove(q)
bpy.ops.object.select_all(action='DESELECT')
for o in O.values(): o.select_set(True)
bpy.ops.wm.save_as_mainfile(filepath=BASE+'arte/cripta.blend')
bpy.ops.export_scene.gltf(filepath=BASE+'arte/cripta.glb',use_selection=True,export_yup=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_tangents=False,export_animations=False,export_materials='EXPORT')
print('LISTO')
