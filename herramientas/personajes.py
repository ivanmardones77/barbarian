# De los GLB completos de Ivan (solo lectura) saca los de juego: clips elegidos y texturas WebP. python personajes.py
import json,struct,io,re; import numpy as np; from PIL import Image
P='D:/AI/GAME STUDIO/personajes/'; T={5126:'<f4',5121:'u1',5123:'<u2',5125:'<u4'}; K={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
QUE={'barbaro':['mandoble_idle','mandoble_idle (2)','mandoble_walk','mandoble_walk (2)','mandoble_run','mandoble_slash','mandoble_slash (3)','mandoble_slash (5)','mandoble_high spin attack','mandoble_blocking','mandoble_impact','mandoble_impact (3)','mandoble_impact (4)','mandoble_impact (5)','mandoble_kick','mandoble_crouching','mandoble_death','mandoble_death (2)','mandoble_power up','gesto_being cocky','libre_falling to roll'],
'orco':['hacha_idle','hacha_walk forward','hacha_walk back','hacha_block idle','hacha_block react large','hacha_crouch idle','hacha_melee attack backhand','hacha_melee attack downward','hacha_melee attack 360 low','hacha_melee attack kick ver. 1','hacha_react large from left','hacha_react large from right','hacha_react large gut','hacha_taunt battlecry','hacha_taunt chest thump','bestia_dying','bestia_roaring','libre_falling to roll']}
for n,quiero in QUE.items():
    d=open(f'{P}{n}/{n}_animado.glb','rb').read(); L=struct.unpack('<I',d[12:16])[0]; j=json.loads(d[20:20+L]); b=d[28+L:]; AC,BV=j['accessors'],j['bufferViews']
    falta=set(quiero)-{a['name'] for a in j['animations']}; assert not falta,falta
    j['animations']=[a for a in j['animations'] if a['name'] in quiero]; sal=bytearray(); nv=[]; na=[]; mapa={}
    def mete(x,**k):
        sal.extend(b'\0'*(-len(sal)%4)); nv.append({'buffer':0,'byteOffset':len(sal),'byteLength':len(x),**k}); sal.extend(x); return len(nv)-1
    def acc(i,rot=False):
        if (i,rot) in mapa: return mapa[i,rot]
        a=dict(AC[i]); v=BV[a['bufferView']]; q=np.frombuffer(b,T[a['componentType']],a['count']*K[a['type']],v.get('byteOffset',0)+a.get('byteOffset',0))
        if rot: q=np.round(q*32767).astype('<i2'); a['componentType']=5122; a['normalized']=True; a.pop('min',0); a.pop('max',0)      # giros a 16 bits: la mitad
        a['bufferView']=mete(q.tobytes(),**({'target':v['target']} if 'target' in v else {})); a.pop('byteOffset',0); na.append(a); mapa[i,rot]=len(na)-1; return len(na)-1
    for a in j['animations']:
        r={c['sampler'] for c in a['channels'] if c['target']['path']=='rotation'}
        for k,s in enumerate(a['samplers']): s['input']=acc(s['input']); s['output']=acc(s['output'],k in r)
    for m in j['meshes']:
        for p in m['primitives']: p['attributes']={k:acc(v) for k,v in p['attributes'].items()}; p['indices']=acc(p['indices'])
    for s in j['skins']: s['inverseBindMatrices']=acc(s['inverseBindMatrices'])
    for im in j['images']:
        v=BV[im['bufferView']]; I=Image.open(io.BytesIO(b[v.get('byteOffset',0):][:v['byteLength']])).convert('RGB'); f=io.BytesIO(); I.save(f,'WEBP',quality=92 if 'ormal' in im['name'] else 88,method=6); im['bufferView']=mete(f.getvalue()); im['mimeType']='image/webp'
    for t in j['textures']: t['extensions']={'EXT_texture_webp':{'source':t.pop('source')}}
    j['extensionsUsed']=sorted(set(j.get('extensionsUsed',[]))|{'EXT_texture_webp'}); j['extensionsRequired']=['EXT_texture_webp']
    j['accessors'],j['bufferViews']=na,nv; sal.extend(b'\0'*(-len(sal)%4)); j['buffers']=[{'byteLength':len(sal)}]; q=json.dumps(j,separators=(',',':')).encode(); q+=b' '*(-len(q)%4)
    open(f'arte/{n}.glb','wb').write(struct.pack('<4sIIII',b'glTF',2,28+len(q)+len(sal),len(q),0x4E4F534A)+q+struct.pack('<II',len(sal),0x004E4942)+sal); print(n,round((len(q)+len(sal))/2**20,1),'MiB',len(j['animations']),'clips')
