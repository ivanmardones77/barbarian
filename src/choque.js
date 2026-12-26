// Cuerpos de choque: la hoja es un segmento y cada hueso una cápsula con el grosor medido en su propia malla.
import * as T from '../vendor/three.module.min.js';
const TRAMOS = { // zona: [hueso, hasta, zona del golpe]
  cabeza: ['Head', 'HeadTop_End', 'alto'], cuello: ['Neck', 'Head', 'alto'], pecho: ['Spine1', 'Neck', 'medio'], vientre: ['Hips', 'Spine1', 'medio'],
  brazoI: ['LeftArm', 'LeftForeArm', 'medio'], brazoD: ['RightArm', 'RightForeArm', 'medio'], anteI: ['LeftForeArm', 'LeftHand', 'medio'], anteD: ['RightForeArm', 'RightHand', 'medio'],
  musloI: ['LeftUpLeg', 'LeftLeg', 'bajo'], musloD: ['RightUpLeg', 'RightLeg', 'bajo'], piernaI: ['LeftLeg', 'LeftFoot', 'bajo'], piernaD: ['RightLeg', 'RightFoot', 'bajo'],
};
// punto más cercano entre dos segmentos: [parte de a-b, parte de c-d, distancia]; sin gráficos, se prueba solo
export function cruce(a, b, c, d) {
  const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z, vx = d.x - c.x, vy = d.y - c.y, vz = d.z - c.z, wx = a.x - c.x, wy = a.y - c.y, wz = a.z - c.z, lim = x => Math.max(0, Math.min(1, x));
  const A = ux * ux + uy * uy + uz * uz, B = ux * vx + uy * vy + uz * vz, C = vx * vx + vy * vy + vz * vz, D = ux * wx + uy * wy + uz * wz, E = vx * wx + vy * wy + vz * wz, den = A * C - B * B;
  let s = den > 1e-9 ? lim((B * E - C * D) / den) : 0, t = C > 1e-9 ? lim((B * s + E) / C) : 0; s = A > 1e-9 ? lim((B * t - D) / A) : 0;
  return [s, t, Math.hypot(wx + ux * s - vx * t, wy + uy * s - vy * t, wz + uz * s - vz * t)];
}
export function creaCuerpo(actor) {
  const { hueso, mallas, f } = actor, h = s => Object.values(hueso).find(b => b.name.endsWith(s)), caps = Object.entries(TRAMOS).map(([nom, [a, b, zona]]) => ({ nom, zona, a: h(a), b: h(b), r: 0, p: new T.Vector3(), q: new T.Vector3(), d: [] }));
  const p = new T.Vector3(), m = new T.Matrix4();
  for (const o of mallas) { // en pose de reposo: distancia de la piel de cada hueso a su eje
    const sk = o.skeleton, { position: P, skinIndex: J, skinWeight: S } = o.geometry.attributes, pos = b => { const i = sk.bones.indexOf(b); return i < 0 ? null : p.setFromMatrixPosition(m.copy(sk.boneInverses[i]).invert()).clone(); };
    const de = new Map(); for (const c of caps) { const a = pos(c.a); if (!a) continue; c.ra = a; c.rb = (c.b && pos(c.b)) || a.clone().add(new T.Vector3(0, .2, 0)); const i = sk.bones.indexOf(c.a); (de.get(i) || de.set(i, []).get(i)).push(c); }
    for (let i = 0; i < P.count; i += 5) { let k = 0; for (let n = 1; n < 4; n++) if (S.getComponent(i, n) > S.getComponent(i, k)) k = n; for (const c of de.get(J.getComponent(i, k)) || []) { p.fromBufferAttribute(P, i); const [, , d] = cruce(p, p, c.ra, c.rb); c.d.push(d); } }
  }
  for (const c of caps) { c.d.sort((a, b) => a - b); c.r = (c.d[c.d.length * .6 | 0] || .08) * f.escala; c.largo = c.ra.distanceTo(c.rb) * f.escala; delete c.d; delete c.ra; delete c.rb; }
  return { caps, mueve() { for (const c of caps) { c.a.getWorldPosition(c.p); if (c.b) c.b.getWorldPosition(c.q); else c.a.localToWorld(c.q.set(0, .2, 0)); } return caps; } };
}
// lo más hondo que entra la hoja: {c, hondo (>0 = dentro), hoja: 0 puño..1 punta, eje}
export function clava([a, b], caps, zona) { let m = null; for (const c of caps) { if (zona && c.zona !== zona) continue; const [s, t, d] = cruce(a, b, c.p, c.q); if (!m || c.r - d > m.hondo) m = { c, hondo: c.r - d, hoja: s, eje: t }; } return m; }
// Cuánto hay que girar, inclinar y adelantar el cuerpo para que la hoja (a-b, ya en la pose del golpe) pase por el blanco c-d.
export const TOPE = { giro: .8, inclina: .6, avanza: [-.42, .5] };
const u = new T.Vector3(), w = new T.Vector3();
export const corrige = (p, x0, dir, eje, [g, i, s], o) => { // inclina sobre la cintura, gira sobre los pies y avanza
  const y = p.y - eje.y, z = p.z, x = (p.x - x0) * dir - eje.x; const ci = Math.cos(i), si = Math.sin(i), nx = x * ci - y * si + eje.x, ny = x * si + y * ci, cg = Math.cos(g), sg = Math.sin(g);
  return o.set(x0 + dir * (nx * cg - z * sg + s), ny + eje.y, nx * sg + z * cg);
};
// busca la corrección más pequeña que lleva la hoja al blanco; `mide(k)` devuelve [parte de la hoja, , distancia]
export function busca(mide, k, holgura, avance) {
  const coste = () => { const [h, , l] = mide(k); return 9 * Math.max(0, l - holgura) ** 2 + .02 * k[0] ** 2 + .03 * k[1] ** 2 + .08 * k[2] ** 2 + .02 * (h - .62) ** 2; };
  const lim = [[-TOPE.giro, TOPE.giro], [-TOPE.inclina, TOPE.inclina], [TOPE.avanza[0], Math.max(0, Math.min(TOPE.avanza[1], avance))]]; let mejor = coste();
  for (const paso of [.4, .2, .1, .05, .025, .012]) for (let v = 0; v < 3; v++) for (let j = 0; j < 3; j++) for (const s of [paso, -paso]) { const ya = k[j]; k[j] = Math.max(lim[j][0], Math.min(lim[j][1], ya + s)); const q = k[j] === ya ? mejor : coste(); if (q < mejor) mejor = q; else k[j] = ya; }
  k.coste = mejor; return k;
}
export const apunta = (a, b, x0, dir, eje, c, d, holgura = 0, avance = TOPE.avanza[1]) => busca(k => cruce(corrige(a, x0, dir, eje, k, u), corrige(b, x0, dir, eje, k, w), c, d), [0, 0, 0], holgura, avance);
// adónde tiene que llegar la hoja: el acero de quien para, la zona del golpe o, si se ha agachado, el hueco donde estaba el cuello
const P = new T.Vector3(), Q = new T.Vector3();
export function blanco(golpe, D, LD, lejos = 9) {
  const caps = Object.fromEntries(D.cuerpo.mueve().map(c => [c.nom, c])), arriba = golpe === 'alto' || golpe === 'giro';
  if (LD.bloqueando && golpe !== 'bajo') return [P.copy(D.v[0]).lerp(D.v[1], .3), Q.copy(D.v[0]).lerp(D.v[1], .85), 0];
  if (arriba && (LD.agachado || LD.estado === 'rodar')) return [P.set(D.x, 1.5, 0), Q.set(D.x, 1.6, 0), 0];
  if (golpe === 'giro' && lejos < 1) golpe = 'medio'; // pegado no llega al cuello: por encima de un rival bajo pasaba de largo
  else if (arriba) return [P.copy(caps.cuello.p), Q.copy(caps.cuello.q), .02];
  if (golpe === 'medio') return [P.copy(caps.vientre.q), Q.copy(caps.pecho.p).lerp(caps.pecho.q, .5), caps.pecho.r * .4];
  const [m, p] = Math.abs(caps.musloI.q.x - D.x - .3 * LD.dir) < Math.abs(caps.musloD.q.x - D.x - .3 * LD.dir) ? [caps.musloI, caps.piernaI] : [caps.musloD, caps.piernaD]; // la pierna adelantada
  return [P.copy(m.p).lerp(m.q, .45), Q.copy(p.p).lerp(p.q, .35), p.r * .3];
}
