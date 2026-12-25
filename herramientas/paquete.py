# python paquete.py salida archivo...   (desde arte/) deja en salida/pc y salida/movil lo que baja cada equipo; solo rehace lo que ha cambiado
# PC: sin las mallas «movil»/«malla». Móvil: sin «pc»/«tira» y con las imágenes de más de 512 a la mitad, que es como las abre (movil.js)
import sys, io, os, re, json, struct
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
SOBRA = {'pc': re.compile('^(malla|movil) '), 'movil': re.compile('^(tira|pc) ')}

def encoge(b):
    im = Image.open(io.BytesIO(b))
    if max(im.size) <= 512: return b
    im = im.reduce(2); s = io.BytesIO() # reduce va canal a canal: resize borraría el color bajo lo transparente y el pelo saldría con halo
    im.save(s, 'WEBP', quality=88, method=5, exact=True); return s.getvalue()

def modelo(b, quien):
    n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[28 + n:]
    mats = j.get('materials', []); img = {}
    for m in j['meshes']: m['primitives'] = [p for p in m['primitives'] if not SOBRA[quien].match(mats[p['material']].get('name', '') if 'material' in p else '')]; assert m['primitives'], 'malla vacía'
    prims = [p for m in j['meshes'] for p in m['primitives']]
    acc = {a for p in prims for a in [*p['attributes'].values(), p.get('indices'), *[x for t in p.get('targets', []) for x in t.values()]] if a is not None}
    acc |= {s[k] for a in j.get('animations', []) for s in a['samplers'] for k in ('input', 'output')} | {s['inverseBindMatrices'] for s in j.get('skins', []) if 'inverseBindMatrices' in s}
    def tex(o):
        for k, v in (o.items() if isinstance(o, dict) else enumerate(o) if isinstance(o, list) else ()):
            if str(k).endswith('Texture'):
                t = j['textures'][v['index']]
                for i in [t.get('source'), t.get('extensions', {}).get('EXT_texture_webp', {}).get('source')]:
                    if i is not None: img[j['images'][i]['bufferView']] = i
            tex(v)
    for i in {p['material'] for p in prims if 'material' in p}: tex(mats[i])
    usa = {j['accessors'][a]['bufferView'] for a in acc if 'bufferView' in j['accessors'][a]}; sal = bytearray()
    for i, v in enumerate(j['bufferViews']): # lo que sobra se queda sin bytes: así no hay que renumerar nada y el cargador no lo pide
        o = v.get('byteOffset', 0); d = B[o:o + v['byteLength']] if i in usa or i in img else b''
        if d and i in img and quien == 'movil':
            e = encoge(d)
            if e is not d: d = e; j['images'][img[i]]['mimeType'] = 'image/webp'
        v['byteOffset'], v['byteLength'] = len(sal), len(d); sal += d + b'\0' * (-len(d) % 4)
    j['buffers'] = [{'byteLength': len(sal)}]; J = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode(); J += b' ' * (-len(J) % 4)
    return struct.pack('<III', 0x46546C67, 2, 28 + len(J) + len(sal)) + struct.pack('<II', len(J), 0x4E4F534A) + J + struct.pack('<II', len(sal), 0x004E4942) + sal

def hace(t):
    sal, f, quien = t; d = f'{sal}/{quien}/{f}'
    if os.path.exists(d) and os.path.getmtime(d) > max(os.path.getmtime(f), os.path.getmtime(__file__)): return
    b = open(f, 'rb').read(); b = modelo(b, quien) if f.endswith('.glb') else encoge(b) if f.endswith('.webp') and quien == 'movil' else b
    os.makedirs(os.path.dirname(d), exist_ok=True); open(d, 'wb').write(b)

if __name__ == '__main__':
    with ThreadPoolExecutor(6) as p: list(p.map(hace, [(sys.argv[1], f, q) for f in sys.argv[2:] for q in SOBRA]))
