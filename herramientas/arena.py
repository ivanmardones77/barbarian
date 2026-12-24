# Construye el foso y le hornea la luz rebotada por vertice (CPU). blender -b --offline-mode --python arena.py -- [muestras]
# Se escribe en coordenadas del juego (x derecha, y arriba, z hacia la camara) y V() pasa a Blender.
import bpy,bmesh,math,random,sys,json,numpy as np
from mathutils import Vector as Vec,Matrix
R=random.Random(7); MU=int(sys.argv[sys.argv.index('--')+1]) if '--' in sys.argv else 64
import os; BASE=os.path.dirname(os.path.dirname(os.path.abspath(__file__))).replace('\\','/')+'/'
bpy.ops.wm.read_homefile(use_empty=True); S=bpy.context.scene
V=lambda x,y,z:Vec((x,-z,y))
PI_=[(10,105,240,208),(262,105,550,205),(565,105,795,208),(8,222,245,355),(264,220,550,350),(565,222,795,350),(8,368,245,535),(264,368,548,540),(565,372,795,540),(8,560,245,790),(262,560,548,790),(565,560,795,790)]
LO=[(110,10,240,85),(60,105,250,205),(258,105,390,205),(405,105,530,205),(545,105,790,205),(5,225,100,350),(118,225,250,350),(268,225,388,350),(405,225,660,350),(685,230,795,350),(5,370,95,480),(112,370,245,540),(262,372,510,545),(530,372,668,540),(690,375,795,545),(5,565,90,780),(100,570,240,775),(250,568,510,775),(535,570,690,780),(705,570,795,780)]
mats={}
def mat(n,color,rug=.8,met=0,emi=None,fuerza=0,tex=None):
    if n in mats: return mats[n]
    m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*color,1); b.inputs['Roughness'].default_value=rug; b.inputs['Metallic'].default_value=met
    if emi: b.inputs['Emission Color'].default_value=(*emi,1); b.inputs['Emission Strength'].default_value=fuerza
    if tex: t=m.node_tree.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(BASE+'arte/tex/'+tex); m.node_tree.links.new(t.outputs[0],b.inputs['Base Color'])
    mats[n]=m; return m
class Malla:                       # junta muchas piezas en un solo objeto con UV y tono por pieza
    def __init__(s,n,m): s.n,s.m=n,m; s.bm=bmesh.new(); s.uv=s.bm.loops.layers.uv.new('UVMap'); s.tono=s.bm.verts.layers.float.new('tono')
    def fin(s):
        me=bpy.data.meshes.new(s.n); s.bm.to_mesh(me); s.bm.free(); me.materials.append(s.m); o=bpy.data.objects.new(s.n,me); S.collection.objects.link(o); return o
def bloque(M,mx,sx,sy,sz,celdas=PI_,bis=.022,jit=.008,cunа=1.0,sub=0,seg=2,tono=None):
    """caja de sx,sy,sz centrada; mx pasa de local a Blender; cada cara coge la piedra pintada de una celda"""
    t=bmesh.new(); bmesh.ops.create_cube(t,size=1)
    if sub: bmesh.ops.subdivide_edges(t,edges=t.edges[:],cuts=sub,use_grid_fill=True)
    for v in t.verts:
        k=cunа if v.co.y<0 else 1; v.co=Vec((v.co.x*sx*k,v.co.y*sy,v.co.z*sz))+Vec((R.uniform(-1,1),R.uniform(-1,1),R.uniform(-1,1)))*jit
    if bis:
        ed=[e for e in t.edges if len(e.link_faces)==2 and e.calc_face_angle()>.7]; bmesh.ops.bevel(t,geom=ed,offset=min(bis,sx*.3,sy*.3,sz*.3),segments=seg,affect='EDGES',profile=.6)
    c=R.choice(celdas); fx,fy=R.random()<.5,R.random()<.5; tn=tono if tono is not None else R.uniform(.72,1.18); t.normal_update(); mapa={}
    for v in t.verts: n=M.bm.verts.new(mx@v.co); n[M.tono]=tn; mapa[v]=n
    for f in t.faces:
        try: g=M.bm.faces.new([mapa[v] for v in f.verts])
        except ValueError: continue
        g.smooth=True; a=max(range(3),key=lambda i:abs(f.normal[i])); 
        for l,q in zip(g.loops,f.verts):
            p=q.co; u,w=((p.x/sx,p.z/sz) if a==1 else (p.x/sx,p.y/sy) if a==2 else (p.z/sz,p.y/sy)); u,w=min(max(u+.5,0),1),min(max(w+.5,0),1)
            if fx:u=1-u
            if fy:w=1-w
            l[M.uv].uv=((c[0]+(c[2]-c[0])*u)/800,1-(c[1]+(c[3]-c[1])*w)/800)
    t.free()
def marco(o,ex,ey,ez): return Matrix((( ex.x,ey.x,ez.x,o.x),(ex.y,ey.y,ez.y,o.y),(ex.z,ey.z,ez.z,o.z),(0,0,0,1)))
def pared(M,o,dir,largo,y0,y1,grueso=.5,huecos=(),h=(.34,.5),w=(.55,1.15),falta=0):
    """muro de sillares desde o (x,z) hacia dir; huecos=(centro,radio,arranque) en metros a lo largo"""
    ex=V(dir[0],0,dir[1]).normalized(); ey=V(0,1,0); ez=ex.cross(ey); y=y0
    while y<y1-.05:
        hh=min(R.uniform(*h),y1-y); hh=y1-y if y1-y-hh<.15 else hh; ym=y+hh/2; tr=[(0,largo)]
        for c,r,a in huecos:
            m=r+.02 if ym<=a else (math.sqrt(max(0,(r+.3)**2-(ym-a)**2)) if ym<a+r+.3 else 0)
            if ym<=a: m=r+.3
            if m: tr=[q for (p0,p1) in tr for q in ((p0,min(p1,c-m)),(max(p0,c+m),p1)) if q[1]-q[0]>.04]
        for p0,p1 in tr:
            x=p0
            while x<p1-.01:
                ww=R.uniform(*w)*(.55 if x==p0 and R.random()<.5 else 1); ww=p1-x if p1-x-ww<.25 else ww
                if R.random()>=falta or y<y1-.6: bloque(M,marco(V(o[0],ym,o[1])+ex*(x+ww/2)+ez*(-grueso/2+R.uniform(-.025,.025)),ex,ey,ez),ww-.012,hh-.012,grueso)
                x+=ww
        y+=hh
    for c,r,a in huecos:           # dovelas y jambas
        n=max(9,int(r*11)); 
        for i in range(n):
            an=math.pi*(i+.5)/n; d=ex*math.cos(an)+ey*math.sin(an); tg=-ex*math.sin(an)+ey*math.cos(an); bloque(M,marco(V(o[0],a,o[1])+ex*c+d*(r+.16)+ez*(-grueso/2+.05),tg,d,tg.cross(d)),math.pi*(r+.3)/n-.01,.34,grueso+.1,cunа=r/(r+.32))
        y=y0
        while y<a-.02:
            hh=min(.42,a-y)
            for s in(-1,1): bloque(M,marco(V(o[0],y+hh/2,o[1])+ex*(c+s*(r+.16))+ez*(-grueso/2+.05),ex,ey,ez),.33,hh-.012,grueso+.1)
            y+=hh
def caja(M,x,y,z,sx,sy,sz,**k): bloque(M,marco(V(x,y,z),V(1,0,0),V(0,1,0),V(0,0,1)),sx,sy,sz,**k)
def cil(bm,a,b,r,n=10,r2=None):
    d=(b-a); m=Matrix.Translation((a+b)/2)@d.to_track_quat('Z','Y').to_matrix().to_4x4(); g=bmesh.ops.create_cone(bm,cap_ends=True,segments=n,radius1=r,radius2=r if r2 is None else r2,depth=d.length,matrix=m)
    for f in {f for v in g['verts'] for f in v.link_faces}: f.smooth=len(f.verts)==4
def torno(bm,perfil,c,n=28):
    an=[]
    for r,y in perfil: an.append([bm.verts.new(V(c[0]+r*math.cos(i/n*2*math.pi),c[1]+y,c[2]+r*math.sin(i/n*2*math.pi))) for i in range(n)])
    for a,b in zip(an,an[1:]):
        for i in range(n): bm.faces.new((a[i],b[i],b[(i+1)%n],a[(i+1)%n])).smooth=True
def tubo(bm,pts,radios,n=12,pasos=7):   # tubo liso por una curva Catmull-Rom
    P=[pts[0]*2-pts[1],*pts,pts[-1]*2-pts[-2]]; c=[]
    for i in range(len(pts)-1):
        a,b,d,e=P[i:i+4]
        for k in range(pasos+(i==len(pts)-2)): t=k/pasos; c.append((.5*(2*b+(d-a)*t+(2*a-5*b+4*d-e)*t*t+(3*b-a-3*d+e)*t**3),radios[i]+(radios[i+1]-radios[i])*t))
    an=[]
    for i,(p,r) in enumerate(c):
        q=(c[min(i+1,len(c)-1)][0]-c[max(i-1,0)][0]).to_track_quat('Z','Y'); an.append([bm.verts.new(p+q@Vec((r*math.cos(j/n*2*math.pi),r*math.sin(j/n*2*math.pi),0))) for j in range(n)])
    for a,b in zip(an,an[1:]):
        for j in range(n): bm.faces.new((a[j],a[(j+1)%n],b[(j+1)%n],b[j])).smooth=True
    bm.faces.new(an[-1]); bm.faces.new(an[0][::-1])
H=2.1; ZF=-4.2; XL=5.5
piedra=Malla('piedra',mat('piedra',(.12,.11,.1),tex='piedra_color.webp')); suelo=Malla('suelo',mat('losas',(.1,.1,.09),tex='losas_color.webp')); fondo=Malla('fondo',mats['piedra'])
hierro=Malla('hierro',mat('hierro',(.09,.075,.065),.5,.85)); bronce=Malla('bronce',mat('bronce',(.16,.11,.07),.5,.7,tex='brasero_color.webp')); negro=Malla('negro',mat('negro',(.004,.004,.004),1))
# 1 suelo de losas con altura propia
z=5.6
while z>ZF-.3:
    d=R.uniform(.6,1.0); x=-XL-1.2
    while x<XL+1.2:
        w=R.uniform(.7,1.45); carril=abs(z-d/2)<1.2
        bloque(suelo,marco(V(x+w/2,-.1+R.uniform(-.006,.006)*(1 if carril else 2.5),z-d/2),(V(1,R.uniform(-.004,.004),0)).normalized(),V(0,0,-1),V(0,1,0)),w-.018,d-.018,.2,celdas=LO,bis=.016,jit=.004,sub=2,tono=R.uniform(.8,1.12)); x+=w
    z-=d
caja(negro,0,-.16,0,16,.1,14,bis=0)
# 2 muro del foso con dos hornos y escalinata central
for s in(-1,1):
    o=(-7.6,ZF) if s<0 else (1.95,ZF); pared(piedra,o,(1,0),5.65,0,H,.55,[(3.55 if s<0 else 2.1,.62,.95)])
    cx=o[0]+(3.55 if s<0 else 2.1)
    for i in range(7): cil(hierro.bm,V(cx-.57+i*.19,0,ZF-.18),V(cx-.57+i*.19,1.62,ZF-.18),.021,8)
    for y in(.35,.85,1.3): cil(hierro.bm,V(cx-.62,y,ZF-.17),V(cx+.62,y,ZF-.17),.024,8)
    caja(negro,cx,.8,ZF-1.75,2.2,2.2,.1,bis=0); caja(negro,cx-1,.8,ZF-1.15,.1,2.2,1.2,bis=0); caja(negro,cx+1,.8,ZF-1.15,.1,2.2,1.2,bis=0); caja(piedra,cx,-.02,ZF-1.1,1.9,.1,1.3); caja(negro,cx,1.9,ZF-1.15,2.2,.1,1.2,bis=0)
    if s>0:                        # el ventanal derecho, medio tapiado
        for f in range(8):
            x=cx-.5+f*.115+R.uniform(-.05,.05)
            while x<cx+.6: w=min(R.uniform(.2,.34),cx+.64-x); caja(piedra,x+w/2,.09+f*.17,ZF-.36,w-.012,.158,.22,bis=.014,jit=.01); x+=w
    x=o[0]                         # cornisa
    while x<o[0]+5.6:
        w=min(R.uniform(.8,1.3),o[0]+5.65-x); caja(piedra,x+w/2,H+.1,ZF-.2,w-.012,.2,.8); x+=w
    n=int(5.5/.24)
    for i in range(n):             # baranda de puas
        px=o[0]+.12+i*.24; al=.78 if i%4 else .98; cil(hierro.bm,V(px,H+.2,ZF-.05),V(px,H+.2+al,ZF-.05),.016,6); cil(hierro.bm,V(px,H+.2+al,ZF-.05),V(px,H+.2+al+.2,ZF-.05),.036,6,0)
    for y in(.38,.7): cil(hierro.bm,V(o[0],H+y,ZF-.05),V(o[0]+5.6,H+y,ZF-.05),.02,6)
    # remate de la escalera
    for k in range(4): caja(piedra,s*2.02,.28+k*.56,ZF+.16,.62,.55,.7)
    caja(piedra,s*2.02,2.34,ZF+.16,.78,.16,.86); caja(piedra,s*2.02,2.5,ZF+.16,.6,.18,.66)
NE=10; ZT=ZF-3.1
for i in range(NE):
    y=H*(i+1)/NE; z0=ZF+.15-(i)*3.1/NE; x=-1.72
    while x<1.7: w=min(R.uniform(.7,1.3),1.72-x); w=1.72-x if 1.72-x-w<.3 else w; caja(piedra,x+w/2,y-.13,z0-.2,w-.01,.26,.46,bis=.03,jit=.012); x+=w
    for s in(-1,1): caja(piedra,s*1.9,y/2+.1,z0-.16,.3,y+.3,.33)
# 3 grada y tribuna del trono
for s in(-1,1):
    for i in range(6): caja(piedra,s*(2.6+i*1.0),H-.08,ZF-1.9,.98,.2,3.2)
for i in range(16): caja(piedra,-7.5+i,H-.08,ZT-1.6,.98,.2,3.4)
# 4 columnata, arcos y muro del fondo
ZC=ZT-.4
def columna(x,z,y0,alto,r):
    caja(piedra,x,y0+.12,z,r*3,.24,r*3); caja(piedra,x,y0+.32,z,r*2.5,.16,r*2.5); y=y0+.4
    while y<y0+alto-.5:
        h=min(R.uniform(.55,.8),y0+alto-.4-y); g=bmesh.ops.create_cone(piedra.bm,cap_ends=False,segments=20,radius1=r*R.uniform(.97,1.03),radius2=r*R.uniform(.95,1.0),depth=h-.012,matrix=Matrix.Translation(V(x,y+h/2,z))); c=R.choice(PI_); tn=R.uniform(.75,1.1)
        for v in g['verts']: v[piedra.tono]=tn
        for f in {f for v in g['verts'] for f in v.link_faces}:
            f.smooth=True; a0=math.atan2(f.calc_center_median().y+z,f.calc_center_median().x-x)
            for l in f.loops:
                an=math.atan2(l.vert.co.y+z,l.vert.co.x-x); an+= 2*math.pi if an-a0<-3 else -2*math.pi if an-a0>3 else 0; u=abs(((an/math.pi)%2)-1); w=(l.vert.co.z-y)/h; l[piedra.uv].uv=((c[0]+(c[2]-c[0])*u)/800,1-(c[1]+(c[3]-c[1])*min(max(w,0),1))/800)
        y+=h
    caja(piedra,x,y0+alto-.28,z,r*2.5,.2,r*2.5); caja(piedra,x,y0+alto-.08,z,r*3.1,.22,r*3.1)
XC=(2.35,4.7,7.05)
for s in(-1,1):
    for x in XC: columna(s*x,ZC,H,2.5,.27)
    pared(piedra,(-8,ZC+.25) if s<0 else (2.0,ZC+.25),(1,0),6.0,H+2.5,8.6,.5,[((8-3.525) if s<0 else 1.525,.86,H+2.55),((8-5.875) if s<0 else 3.875,.86,H+2.55)],h=(.4,.55))
pared(piedra,(-2.0,ZC+.25),(1,0),4.0,H+4.6,8.6,.5,h=(.4,.55))
n=17
for i in range(n):                 # arco grande sobre el trono
    an=math.pi*(i+.5)/n; d=V(math.cos(an),math.sin(an),0); tg=V(-math.sin(an),math.cos(an),0); bloque(piedra,marco(V(0,H+2.55,ZC)+d*2.05,tg,d,tg.cross(d)),math.pi*2.25/n-.01,.42,.66,cunа=.84)
pared(fondo,(-8.4,ZC-2.6),(1,0),16.8,H,8.6,.4,h=(.45,.6),w=(.8,1.5))
for i in range(2): caja(piedra,0,H+.14+i*.22,ZC-1.35-i*.12,2.7-i*.34,.23,1.9-i*.25)
# 5 muros laterales con las puertas de los luchadores
for s in(-1,1):
    o,di=((-XL,5.4),(0,-1)) if s<0 else ((XL,-4.2),(0,1)); c=5.4 if s<0 else 4.2
    pared(piedra,o,di,9.6,0,5.2,.6,[(c,1.05,1.75)],falta=.0)
    x=s*(XL+1.9); caja(negro,x+s*.9,1.5,0,.1,3.4,3,bis=0); caja(piedra,s*(XL+1.7),-.02,0,2.4,.1,2.8)
    for q in(-1,1): pared(piedra,(s*(XL+.5),q*1.55+s*.15),(s,0),2.4,0,3.1,.3)
    caja(negro,s*(XL+1.7),3.1,0,2.4,.1,3,bis=0)
    for i in range(3): caja(suelo,s*(XL+.9+i*.8),-.1,0,.78,.2,2.6,celdas=LO)
# 6 escombros
def roca(M,x,y,z,r):
    t=bmesh.new(); bmesh.ops.create_icosphere(t,subdivisions=2,radius=1); f=[Vec([R.gauss(0,1) for _ in range(3)]).normalized() for _ in range(9)]; q=[R.uniform(.45,.85) for _ in f]
    for v in t.verts:
        for n,d in zip(f,q):
            k=v.co.dot(n)-d
            if k>0: v.co-=n*k
    es=Vec((R.uniform(.7,1.3),R.uniform(.7,1.2),R.uniform(.5,.9)))*r; c=R.choice(PI_); tn=R.uniform(.6,1); mp={}; rot=Matrix.Rotation(R.uniform(0,6.3),4,'Z')
    for v in t.verts: n=M.bm.verts.new(rot@Vec((v.co.x*es.x,v.co.y*es.y,v.co.z*es.z))+V(x,y,z)); n[M.tono]=tn; mp[v]=n
    for g in t.faces:
        F=M.bm.faces.new([mp[v] for v in g.verts]); F.smooth=False; g.normal_update(); a=max(range(3),key=lambda i:abs(g.normal[i])); I=[i for i in range(3) if i!=a]
        for l,v in zip(F.loops,g.verts): l[M.uv].uv=((c[0]+(c[2]-c[0])*(v.co[I[0]]*.5+.5))/800,1-(c[1]+(c[3]-c[1])*(v.co[I[1]]*.5+.5))/800)
    t.free()
for s in(-1,1):
    for i in range(26): k=R.random()**1.6; roca(piedra,s*(XL-.25-k*1.3),.03,R.choice([R.uniform(-4,-1.6),R.uniform(1.7,3.4)]),R.uniform(.05,.3)*(1.15-k))
    for i in range(12): roca(piedra,s*R.uniform(2.5,5.2),.02,ZF+R.uniform(.12,.5),R.uniform(.04,.16))
# 7 braseros: geometria medida sobre la lamina y pintura proyectada de frente
#   en la lamina x=1160+646*r*sen(a), y=834+166*r*cos(a)-624*h (camara 15 grados por encima); recorte (660,190,1660,930)
EB=1.08; PB=.2; BR=[(-2.35,-2.55),(2.35,-2.55)]
uvB=lambda x,h,z:((500+646*x)/1000,1-(644+166*z-624*h)/740)
PE=[(.002,.11),(.15,.115),(.21,.14),(.215,.17),(.3,.2),(.42,.28),(.53,.38),(.575,.445),(.594,.45),(.594,.465),(.58,.475),(.605,.55),(.605,.62),(.59,.655),(.604,.665),(.604,.68),(.585,.69),(.578,.74),(.6,.775),(.65,.8),(.657,.816),(.645,.83),(.62,.83),(.6,.81),(.575,.72),(.5,.67),(.25,.7),(.002,.7)]
def cara(M,vs,uv,tono=1):
    f=M.bm.faces.new(vs); f.smooth=True
    for l,q in zip(f.loops,uv): l[M.uv].uv=q
def pata():                        # garra de leon por metabolas, de lado como la izquierda de la lamina
    mb=bpy.data.metaballs.new('p'); mb.resolution=.02; mb.threshold=.45; ob=bpy.data.objects.new('p',mb); S.collection.objects.link(ob)
    def b(r,h,t,q): e=mb.elements.new(); e.co=(r,t,h); e.radius=q
    c=[(.83,.69,.02),(.835,.735,.03),(.80,.765,.036),(.75,.755,.042),(.71,.71,.048),(.69,.655,.056),(.685,.60,.085),(.70,.545,.10),(.695,.49,.09),(.665,.435,.075),(.635,.38,.066),(.60,.325,.06),(.565,.27,.058),(.545,.215,.056),(.55,.16,.056),(.58,.11,.064),(.63,.075,.08)]
    for (r,h,q),(r2,h2,q2) in zip(c,c[1:]):
        for k in range(3): u=k/3; b(r+(r2-r)*u,h+(h2-h)*u,0,(q+(q2-q)*u)*1.5)
    for t,rr in((-.066,.655),(-.024,.695),(.024,.695),(.066,.655)): b(rr,.05,t,.072); b(rr+.04,.03,t*1.15,.05)
    for r,h,t,q in((.765,.56,.05,.06),(.765,.56,-.05,.06),(.785,.50,0,.07),(.74,.62,.05,.05),(.74,.62,-.05,.05),(.735,.47,.055,.05),(.735,.47,-.055,.05)): b(r,h,t,q)
    bpy.context.view_layer.update(); me=bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(ob); o=bpy.data.objects.new('q',me); S.collection.objects.link(o); d=o.modifiers.new('d','DECIMATE'); d.ratio=min(1,1500/len(me.polygons))
    bpy.context.view_layer.update(); m2=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); return [v.co.copy() for v in m2.vertices],[tuple(p.vertices) for p in m2.polygons]
PV,PF=pata(); print('PATA',len(PV),len(PF),'alto',round(min(v.z for v in PV),3),round(max(v.z for v in PV),3))
for x,z in BR:
    N=56; an=[[bronce.bm.verts.new(V(x+EB*r*math.sin(a),PB+EB*h,z+EB*r*math.cos(a))) for a in (i/N*2*math.pi for i in range(N))] for r,h in PE]
    for k,(a,b) in enumerate(zip(an,an[1:])):
        for i in range(N):
            q=[(k,i),(k,i+1),(k+1,i+1),(k+1,i)]; uv=[]
            for kk,ii in q: rr,h=PE[kk]; g=ii/N*2*math.pi; c=math.cos(g); uv.append(uvB(rr*math.sin(g),h,rr*(c if k>=21 else abs(c))))   # la espalda repite el frente; por dentro se ve entera
            cara(bronce,[a[i],a[(i+1)%N],b[(i+1)%N],b[i]],uv)
    for az in(-60,60,-140,140):
        g=math.radians(az); er=Vec((math.sin(g),math.cos(g))); et=Vec((math.cos(g),-math.sin(g))); vs=[]; q=[]
        for v in PV:
            X=v.x*er.x+v.y*et.x; Zz=v.x*er.y+v.y*et.y; vs.append(bronce.bm.verts.new(V(x+EB*X,PB+EB*max(v.z,0),z+EB*Zz))); q.append(uvB(-v.x*.866+v.y*.5,max(v.z,0),v.x*.5+v.y*.866))
        for f in PF:
            try: cara(bronce,[vs[i] for i in f],[q[i] for i in f])
            except ValueError: pass
    for i in range(9): a=R.uniform(0,6.28); d=R.uniform(0,.42)**.8; roca(hierro,x+EB*d*math.cos(a),PB+EB*.72,z+EB*d*math.sin(a),R.uniform(.06,.11))
    [caja(piedra,x+a,.1,z+b,.84,.2,.76,bis=.03,jit=.012) for a in(-.425,.425) for b in(-.385,.385)]
# 8 trono vacio, tambien medido sobre la lamina: recorte (470,40,1580,1120), 405 px por metro, eje x=1022, suelo y=1106
trono=Malla('trono',mat('trono',(.12,.11,.1),.8,tex='trono_color.webp')); VELAS=((1.36,.42,.16),(1.47,.36,.3),(1.57,.44,.1),(1.66,.36,.22),(1.42,.26,.42)); ET=.93; YT=H+.42; ZT0=ZC-1.55
uvT=lambda x,y:((552+405*x)/1110,1-(1066-405*y)/1080)
def pieza(x0,x1,y0,y1,z0,z1,bis=.03,n=6,cima=None):
    t=bmesh.new(); bmesh.ops.create_cube(t,size=1)
    for v in t.verts: v.co=Vec((x0 if v.co.x<0 else x1,y0 if v.co.y<0 else y1,z0 if v.co.z<0 else z1))
    bmesh.ops.bevel(t,geom=t.edges[:],offset=bis,segments=2,affect='EDGES'); bmesh.ops.bisect_plane(t,geom=t.verts[:]+t.edges[:]+t.faces[:],plane_co=((x0+x1)/2,0,0),plane_no=(1,0,0))
    for k in range(1,n): bmesh.ops.bisect_plane(t,geom=t.verts[:]+t.edges[:]+t.faces[:],plane_co=(0,y0+(y1-y0)*k/n,0),plane_no=(0,1,0))
    if cima:
        for v in t.verts:
            if v.co.y>y1-.1: v.co.y+=cima*(1-abs(v.co.x-(x0+x1)/2)/((x1-x0)/2))
    t.normal_update(); mp={v:trono.bm.verts.new(V(v.co.x*ET,YT+v.co.y*ET,ZT0+v.co.z*ET)) for v in t.verts}
    for f in t.faces:                # los costados toman la pintura del frente girando la esquina
        la=abs(f.normal.x)>.8; cara(trono,[mp[v] for v in f.verts],[uvT(v.co.x-(math.copysign(min((z1-v.co.z)*.35,(x1-x0)*.8),v.co.x) if la else 0),v.co.y-(max(0,z1-v.co.z)*.12 if f.normal.y>.8 else 0)) for v in f.verts])
    t.free()
def fuste(x,y0,y1,z,r,n=14):
    a,b=[[trono.bm.verts.new(V((x+r*math.sin(i/n*2*math.pi))*ET,YT+y*ET,ZT0+(z+r*math.cos(i/n*2*math.pi))*ET)) for i in range(n)] for y in(y0,y1)]
    for i in range(n): q=[(i,y0),(i+1,y0),(i+1,y1),(i,y1)]; cara(trono,[a[i],a[(i+1)%n],b[(i+1)%n],b[i]],[uvT(x+r*math.sin(k/n*2*math.pi),y) for k,y in q])
pieza(-1.33,1.33,0,.2,-.95,1.05,.03,1); pieza(-1.1,1.1,.2,.41,-.85,.75,.03,1); pieza(-.5,.5,.41,.88,-.7,.28,.01,2); pieza(-.53,.53,.88,1.06,-.7,.42,.03,1)
pieza(-.39,.39,1.0,2.36,-.72,-.5,.02,8,.24)
for s in(-1,1):
    a,b=sorted((s*.5,s*.8)); pieza(a,b,.41,1.18,-.65,.42,.05,6); a,b=sorted((s*.48,s*.84)); pieza(a,b,1.16,1.34,-.68,.5,.05,2)
    a,b=sorted((s*.38,s*.67)); pieza(a,b,1.33,1.45,-.76,-.38,.02,1); pieza(a,b,2.14,2.4,-.76,-.36,.03,3)
    for d in(-.075,0,.075): fuste(s*.525+d,1.44,2.16,-.55+(.06 if d==0 else 0),.062)
    for d,zv,h in VELAS: cil(hierro.bm,V(s*d,H+.02,ZC+zv),V(s*d,H+.02+h,ZC+zv),.04,8,.034)   # velas
O={m.n:m.fin() for m in(suelo,piedra,fondo,hierro,bronce,negro,trono)}
for o in O.values():
    if 'tono' not in o.data.attributes: o.data.attributes.new('tono','FLOAT','POINT').data.foreach_set('value',np.ones(len(o.data.vertices),'f4'))
    bpy.context.view_layer.objects.active=o
    if o.name in('piedra','suelo','fondo'): w=o.modifiers.new('w','WEIGHTED_NORMAL'); w.weight=100; o.select_set(True); bpy.ops.object.modifier_apply(modifier='w')
print('TRIS',{n:sum(len(p.vertices)-2 for p in o.data.polygons) for n,o in O.items()},'VERTS',sum(len(o.data.vertices) for o in O.values()))
# ---- luces para el horneado ----
S.render.engine='CYCLES'; S.cycles.device='CPU'; S.render.threads_mode='FIXED'; S.render.threads=8; S.cycles.samples=MU; S.cycles.use_denoising=False; S.cycles.max_bounces=5; S.cycles.sample_clamp_indirect=6
W=bpy.data.worlds.new('w'); S.world=W; W.use_nodes=True; W.node_tree.nodes['Background'].inputs[0].default_value=(.25,.4,.8,1); W.node_tree.nodes['Background'].inputs[1].default_value=.05
tapa=[]
def luz(tipo,p,color,w,r=.3,a=None,**k):
    l=bpy.data.lights.new('l',tipo); l.color=color; l.energy=w
    if tipo!='SUN': l.shadow_soft_size=r
    o=bpy.data.objects.new('l',l); S.collection.objects.link(o); o.location=V(*p)
    if a: o.rotation_euler=(V(*a)-V(*p)).to_track_quat('-Z','Y').to_euler()
    for q,v in k.items(): setattr(l,q,v)
    return o
FU=(1,.36,.08)
directas=[luz('SPOT',(1.2,9.5,1.5),(.62,.77,1),2600,.5,(0,0,-.2),spot_size=.62,spot_blend=.7)]+[luz('POINT',(x,1.7,z),(1,.42,.13),260,.25) for x,z in BR]
quietas=[]
for cx in(-4.05,4.05): quietas.append(luz('AREA',(cx,.55,ZF-1.1),FU,170,a=(cx,.7,0),size=1.0))
for s in(-1,1):
    quietas.append(luz('POINT',(s*(XL+1.6),1.2,0),FU,55,.4))
    for x in(3.525,5.875): quietas.append(luz('POINT',(s*x,H+1.1,ZC-.9),FU,34,.25))
quietas.append(luz('SPOT',(0,8.4,ZC+2.6),(.62,.77,1),4200,.4,(0,H+1.5,ZC-1.4),spot_size=.5,spot_blend=.8))   # el haz frio cae sobre el trono vacio
for x in(-1.5,1.5): quietas.append(luz('POINT',(x,H+.75,ZC+.45),FU,20,.12))
def hornea(filtro,sin=()):
    sal={}
    for n,o in O.items():
        if n=='negro' or n in sin: continue
        for a in [a for a in o.data.color_attributes]: o.data.color_attributes.remove(a)
        c=o.data.color_attributes.new('horno','FLOAT_COLOR','POINT'); o.data.color_attributes.active_color=c; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
        met=[(b.inputs['Metallic'],b.inputs['Metallic'].default_value) for m in o.data.materials for b in m.node_tree.nodes if b.type=='BSDF_PRINCIPLED']
        for i,_ in met: i.default_value=0
        bpy.ops.object.bake(type='DIFFUSE',pass_filter=filtro,target='VERTEX_COLORS')
        for i,v in met: i.default_value=v
        q=np.empty(len(c.data)*4,'f4'); o.data.color_attributes['horno'].data.foreach_get('color',q); sal[n]=q.reshape(-1,4)[:,:3].copy()
    return sal
import time; t=time.time()
for l in quietas: l.hide_render=True
A=hornea({'INDIRECT'}); directas[0].hide_render=True; D=hornea({'DIRECT'},('suelo',))   # los braseros en vivo solo alumbran hacia el carril: su luz en los muros va horneada
for l in quietas: l.hide_render=False
for l in directas: l.hide_render=True
B=hornea({'DIRECT','INDIRECT'}); print('HORNEADO',round(time.time()-t),'s')
ESC=4.0
for n in A:
    o=O[n]; c=A[n]+B[n]+D.get(n,0); tn=np.empty(len(c),'f4'); o.data.attributes['tono'].data.foreach_get('value',tn); tn[tn==0]=1
    print(n,'irradiancia media',c.mean(0).round(3),'p99',np.percentile(c,99).round(2)); q=np.c_[np.clip(c*tn[:,None]/ESC,0,1),np.ones(len(c))].astype('f4'); o.data.color_attributes['horno'].data.foreach_set('color',q.ravel())
# 9 publico: encapuchados en silueta, tres poses
ropa=mat('publico_ropa',(.03,.028,.027),.95)
for k in range(3):
    P=Malla(f'publico{k}',ropa); n=16; f0=k*2.1
    def anillos(c,filas,dob=.0):
        an=[]
        for r,y,z,ap in filas: an.append([P.bm.verts.new(V(c+r*(1+dob*math.sin(5*a+f0)*(1.5-y)+dob*.6*math.sin(9*a-f0))*math.sin(a),y,z+r*ap*(1+dob*math.sin(5*a+f0)*(1.5-y))*math.cos(a))) for a in(i/n*2*math.pi for i in range(n))])
        for a,b in zip(an,an[1:]):
            for i in range(n): P.bm.faces.new((a[i],a[(i+1)%n],b[(i+1)%n],b[i])).smooth=True
        return an
    anillos(0,[(.33,0,0,.8),(.30,.4,0,.8),(.27,.8,0,.78),(.27,1.05,.0,.74),(.285,1.22,-.01,.66),(.25,1.33,-.02,.62),(.13,1.42,-.02,.8),(.02,1.45,-.02,1)],.09)
    a=anillos(0,[(.17,1.3,.0,1.0),(.165,1.42,.02,1.05),(.15,1.53,.02,1.1),(.115,1.63,.0,1.1),(.055,1.7,-.04,1.0),(.004,1.725,-.08,1)],.0)
    for fila in a[1:4]:
        for i in(0,1,-1,2,-2): fila[i].co.y+=(.13,.12,.12,.03,.03)[(0,1,-1,2,-2).index(i)]   # hueco oscuro de la capucha
    if k: tubo(P.bm,[V(.2,1.24,0),V(.3,1.32,.1),V(.3,1.55,.16),V(.27,1.78,.12)] if k==1 else [V(-.2,1.22,.02),V(-.24,1.05,.16),V(-.1,1.08,.27),V(.1,1.1,.27)],(.09,.085,.075,.045),8,4)
    if k==2: tubo(P.bm,[V(.2,1.22,.02),V(.24,1.05,.16),V(.1,1.08,.27)],(.09,.085,.06),8,4)
    o=P.fin(); O[o.name]=o
# materiales limpios para exportar (las texturas las pone el juego)
for m in mats.values():
    for t in [t for t in m.node_tree.nodes if t.type=='TEX_IMAGE']: m.node_tree.nodes.remove(t)
bpy.ops.object.select_all(action='DESELECT')
for o in O.values(): o.select_set(True)
bpy.ops.wm.save_as_mainfile(filepath=BASE+'arte/arena.blend')
bpy.ops.export_scene.gltf(filepath=BASE+'arte/arena.glb',use_selection=True,export_yup=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_tangents=False,export_animations=False,export_materials='EXPORT')
print('LISTO')
