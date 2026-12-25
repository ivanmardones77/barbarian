# quita del escenario lo que ninguna cámara puede ver. python poda.py original.glb salida.glb visto.log
import sys, os, re, json, base64, struct; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'personajes')); from glb import *
ent, sal, log = sys.argv[1:]; j, b = lee(ent); d = json.loads(re.search(r'@@(\{.*?\})@@', open(log, encoding='utf8', errors='replace').read())[1]); ve = {}
for p in d['piezas']: m = np.unpackbits(np.frombuffer(base64.b64decode(p['m']), 'u1'))[:p['tri']].astype(bool); ve[p['tri']] = ve.get(p['tri'], False) | m   # la misma pieza puesta varias veces: vale lo que se vea en cualquiera
B, bv, ac = bytearray(), [], []; a = s = 0; hechas = set()
def mete(q, **k): B.extend(b'\0' * (-len(B) % 4)); bv.append({'buffer': 0, 'byteOffset': len(B), 'byteLength': len(q), **k}); B.extend(q); return len(bv) - 1
def pon(i, x, tg): v = {k: q for k, q in j['accessors'][i].items() if k not in ('bufferView', 'byteOffset', 'count', 'min', 'max')}; x = np.ascontiguousarray(x); ac.append({**v, 'bufferView': mete(x.tobytes(), target=tg), 'count': len(x)}); return len(ac) - 1
for m in j['meshes']:
    for p in m['primitives']:
        F = acc(j, b, p['indices']).reshape(-1, 3).astype(int); n = j['materials'][p['material']]['name']; a += len(F); V = acc(j, b, p['attributes']['POSITION'])
        if len(F) in ve and n not in ('bronce', 'hierro', 'campana'):   # esas dan sombra o se mueven
            cerca = np.zeros(len(V), bool); cerca[F[ve[len(F)]]] = True; F = F[cerca[F].any(1)]   # y sus vecinas de la misma cara, por si alguna era menor que un píxel
        u, x = np.unique(F, return_inverse=True); x = x.reshape(-1, 1).astype('u2' if len(u) < 65535 else 'u4'); s += len(F); print(f'  {n:16} {len(ve.get(j["accessors"][p["indices"]]["count"] // 3, []))} -> {len(F)}')
        i0 = p['indices']; ac.append({'bufferView': mete(x.tobytes(), target=34963), 'componentType': 5123 if x.dtype == 'u2' else 5125, 'count': len(x), 'type': 'SCALAR'}); p['indices'] = len(ac) - 1; at = {}
        for k, i in p['attributes'].items(): at[k] = pon(i, acc(j, b, i)[u], 34962)
        ac[at['POSITION']].update(min=V[u].min(0).tolist(), max=V[u].max(0).tolist()); p['attributes'] = at
for im in j.get('images', []): v = j['bufferViews'][im['bufferView']]; im['bufferView'] = mete(bytes(b[v.get('byteOffset', 0):][:v['byteLength']]))
B.extend(b'\0' * (-len(B) % 4)); j.update(bufferViews=bv, accessors=ac, buffers=[{'byteLength': len(B)}]); assert not j.get('animations') and not j.get('skins'); q = json.dumps(j, separators=(',', ':')).encode(); q += b' ' * (-len(q) % 4); open(sal, 'wb').write(struct.pack('<4sIIII', b'glTF', 2, 28 + len(q) + len(B), len(q), 0x4E4F534A) + q + struct.pack('<II', len(B), 0x004E4942) + B); print(os.path.basename(sal), 'triángulos', a, '->', s, '| MiB %.1f -> %.1f' % (len(b) / 2**20, len(B) / 2**20))
