// El cuerpo sin vida: puntos en las articulaciones unidos por varillas, con límites, suelo y choque contra quien queda en pie.
import * as T from '../vendor/three.module.min.js';
import { cruce } from './choque.js';
export const PUNTOS = ['Hips', 'Spine1', 'Neck', 'HeadTop_End', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase', 'RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'];
const RADIO = [.18, .19, .15, .1, .15, .08, .06, .15, .08, .06, .16, .1, .09, .05, .16, .1, .09, .05];
const FIJAS = [[0, 1], [0, 10], [0, 14], [1, 10], [1, 14], [10, 14], [1, 2], [1, 4], [1, 7], [2, 4], [2, 7], [4, 7], [2, 3], [4, 5], [5, 6], [7, 8], [8, 9], [10, 11], [11, 12], [12, 13], [11, 13], [14, 15], [15, 16], [16, 17], [15, 17]];
// [a, b, camino por el que se mide el largo estirado, parte mínima]: ni la espalda se pliega ni las rodillas entran en el pecho
const TOPES = [[0, 2, [0, 1, 2], .84], [1, 3, [1, 2, 3], .86], [4, 6, [4, 5, 6], .38], [7, 9, [7, 8, 9], .38], [10, 12, [10, 11, 12], .42], [14, 16, [14, 15, 16], .42], [2, 11, [2, 1, 0, 10, 11], .42], [2, 15, [2, 1, 0, 14, 15], .42]];
const LEJOS = [[11, 15, .17], [12, 16, .15], [11, 16, .12], [12, 15, .12], [3, 4, .2], [3, 7, .2], [5, 1, .24], [8, 1, .24], [6, 1, .2], [9, 1, .2], [6, 0, .2], [9, 0, .2], [6, 2, .14], [9, 2, .14]];
const MUSCULO = [[0, 2], [2, 11], [2, 15], [10, 12], [14, 16], [4, 6], [7, 9], [1, 5], [1, 8], [11, 15], [3, 0]]; // al caer aún tira un instante hacia la postura que tenía
const BULTO = [[0, 1], [1, 2], [2, 3], [4, 5], [5, 6], [7, 8], [8, 9], [10, 11], [11, 12], [14, 15], [15, 16]];
// tramo: [padre, origen, hacia]; los que faltan (cortados) van pegados a su padre
const TRAMOS = { pelvis: [null, 0], pecho: ['pelvis', 1], cabeza: ['pecho', 2, 3], brazoI: ['pecho', 4, 5], anteI: ['brazoI', 5, 6], brazoD: ['pecho', 7, 8], anteD: ['brazoD', 8, 9], musloI: ['pelvis', 10, 11], piernaI: ['musloI', 11, 12], pieI: ['piernaI', 12, 13], musloD: ['pelvis', 14, 15], piernaD: ['musloD', 15, 16], pieD: ['piernaD', 16, 17] };
const DE = [[/Espada$/, 'arma'], [/Hips$/, 'pelvis'], [/Spine1$/, 'pecho'], [/Head$/, 'cabeza'], [/LeftArm$/, 'brazoI'], [/LeftForeArm$/, 'anteI'], [/RightArm$/, 'brazoD'], [/RightForeArm$/, 'anteD'], [/LeftUpLeg$/, 'musloI'], [/LeftLeg$/, 'piernaI'], [/LeftFoot$/, 'pieI'], [/RightUpLeg$/, 'musloD'], [/RightLeg$/, 'piernaD'], [/RightFoot$/, 'pieD']];
export const ARRIBA = [1, 2, 3, 4, 5, 6, 7, 8, 9], ABAJO = [0, 1, 10, 11, 12, 13, 14, 15, 16, 17];
const d = new T.Vector3(), e = new T.Vector3(), f = new T.Vector3(), q1 = new T.Quaternion(), M1 = new T.Matrix4(), M2 = new T.Matrix4();
const giro = (x, y, sale) => { const X = x.clone().normalize(), Z = X.clone().cross(y).normalize(), Y = Z.clone().cross(X); return sale.setFromRotationMatrix(M1.makeBasis(X, Y, Z)); };

export class Muneco {
  constructor(puntos, { vivos = PUNTOS.map((_, i) => i), vel, arma, esc = 1 } = {}) {
    this.p = puntos.map(v => v.clone()); this.p0 = puntos.map(v => v.clone()); this.v = puntos.map((_, i) => (vel?.[i] || new T.Vector3()).clone()); this.o = puntos.map(v => v.clone()); this.vivo = puntos.map((_, i) => vivos.includes(i)); this.esc = esc; this.t = this.calma = 0; this.quieto = false; this.golpe = 0; this.toca = puntos.map(() => false);
    const L = (a, b) => puntos[a].distanceTo(puntos[b]), ok = ([a, b]) => this.vivo[a] && this.vivo[b];
    this.fijas = FIJAS.filter(ok).map(([a, b]) => [a, b, L(a, b)]); this.topes = [...TOPES.filter(ok).map(([a, b, c, k]) => [a, b, Math.min(L(a, b), c.slice(1).reduce((s, x, i) => s + L(c[i], x), 0) * k)]), ...LEJOS.filter(ok).map(([a, b, m]) => [a, b, Math.min(m * esc, L(a, b))])] /* nunca más que lo que ya había: si no, el cuerpo saltaría al soltarse */; this.musculo = MUSCULO.filter(ok).map(([a, b]) => [a, b, L(a, b)]); this.bulto = BULTO.filter(ok);
    this.rodillas = [[10, 11, 12], [14, 15, 16]].filter(r => r.every(i => this.vivo[i]) && this.vivo[0]);
    this.tuerce = [4, 7, 10, 14].every(i => this.vivo[i]) ? Math.min(.6, d.subVectors(puntos[4], puntos[7]).normalize().dot(e.subVectors(puntos[10], puntos[14]).normalize()) - .05) : null;
    if (arma) { this.arma = arma.map(v => v.clone()); this.arma0 = arma.map(v => v.clone()); this.armaO = arma.map(v => v.clone()); const v = this.v[9]; this.armaV = [v.clone(), v.clone().multiplyScalar(1.25)]; this.armaL = arma[0].distanceTo(arma[1]); }
    this.R = {}; this.R0 = { pelvis: giro(d.subVectors(puntos[10], puntos[14]), e.subVectors(puntos[1], puntos[0]), new T.Quaternion()), pecho: giro(d.subVectors(puntos[4], puntos[7]), e.subVectors(puntos[2], puntos[1]), new T.Quaternion()) }; this.huesos = [];
  }
  empuja(dir, y, fuerza) { this.v.forEach((v, i) => { const k = Math.exp(-(((this.p[i].y - y) / (.45 * this.esc)) ** 2)); v.x += dir * fuerza * (.25 + k); v.y += fuerza * .15 * k; }); }
  paso(dt, caps) {
    if (this.quieto || !(dt > 0)) return; const n = Math.min(10, Math.ceil(dt / .005)), h = Math.min(dt, .05) / n; for (let i = 0; i < n; i++) this.avanza(h, caps);
    if (this.t > 1 && Math.max(...this.v.map((v, i) => this.vivo[i] ? v.length() : 0)) < .07) this.calma += dt; else this.calma = 0; if (this.calma > .25 || this.t > 6) this.quieto = true;
  }
  une(P, a, b, l, k = 1) { const A = P[a], B = P[b], x = B.x - A.x, y = B.y - A.y, z = B.z - A.z, L = Math.sqrt(x * x + y * y + z * z) || 1e-6, s = (L - l) / L * .5 * k; A.x += x * s; A.y += y * s; A.z += z * s; B.x -= x * s; B.y -= y * s; B.z -= z * s; }
  avanza(h, caps) {
    const { p, o, v, vivo, esc } = this, freno = Math.exp(-h * (this.t < 1 ? .5 : this.t < 1.8 ? 3 : 12)); this.t += h; const m = Math.max(0, .5 - this.t) ** 2 * .5;
    for (let i = 0; i < p.length; i++) if (vivo[i]) { o[i].copy(p[i]); v[i].y -= 9.8 * h; v[i].multiplyScalar(freno); p[i].addScaledVector(v[i], h); this.toca[i] = false; }
    const tope = Math.min(7, Math.max(1.2, 1.02 * Math.max(...v.map((q, i) => vivo[i] ? q.length() : 0)))); // separar cuerpos no da energía: nadie sale más rápido de lo que ya iba el conjunto
    for (let r = 0; r < 8; r++) {
      if (m) for (const [a, b, l] of this.musculo) this.une(p, a, b, l, m);
      for (const [a, b, l] of this.topes) if (p[a].distanceToSquared(p[b]) < l * l) this.une(p, a, b, l, .6);
      if (this.rodillas.length) { e.subVectors(p[10], p[14]); for (const [a, b, c] of this.rodillas) { d.subVectors(p[b], p[a]); f.subVectors(p[c], p[b]); if (d.clone().cross(f).dot(e) < 0) { const l1 = d.length(), l2 = f.length(); d.lerpVectors(p[a], p[c], l1 / (l1 + l2)).sub(p[b]).multiplyScalar(.3); p[b].add(d); p[a].addScaledVector(d, -.5); p[c].addScaledVector(d, -.5); } } } // la rodilla no se dobla al revés
      if (this.tuerce !== null) { d.subVectors(p[4], p[7]).normalize(); e.subVectors(p[10], p[14]).normalize(); const falta = this.tuerce - d.dot(e); if (falta > 0) { d.sub(e); if (d.lengthSq() > 3.9) d.z += .3; d.multiplyScalar(Math.min(.04, falta * .06) * esc); p[4].sub(d); p[7].add(d); p[10].add(d); p[14].sub(d); } } // la cintura no da la vuelta
      for (const [a, b, l] of this.fijas) this.une(p, a, b, l);
      for (let i = 0; i < p.length; i++) if (vivo[i]) { const R = Math.max(Math.min(RADIO[i] * esc, this.p0[i].y), RADIO[i] * esc * Math.min(1, this.t * 2)); /* quien ya estaba más bajo sube poco a poco, no de un salto */ if (p[i].y < R) { p[i].y = R; this.toca[i] = true; } p[i].x = T.MathUtils.clamp(p[i].x, -5.1, 5.1); p[i].z = T.MathUtils.clamp(p[i].z, -2.6, 2.2); }
    }
    if (caps) for (const [a, b] of this.bulto) for (const c of caps) { const [s, t, l] = cruce(p[a], p[b], c.p, c.q), R = c.r + .06 * esc; if (l >= R) continue; d.lerpVectors(p[a], p[b], s).sub(e.lerpVectors(c.p, c.q, t)); d.y *= .3; if (d.lengthSq() < 1e-6) d.set(1, 0, 0); d.setLength(Math.min(R - l, 2.2 * h)); for (const i of [a, b]) { p[i].add(d); o[i].addScaledVector(d, .8); } } // sale de dentro del ganador sin salir disparado
    for (let i = 0; i < p.length; i++) if (vivo[i]) { const cae = -v[i].y; v[i].subVectors(p[i], o[i]).divideScalar(h); if (v[i].length() > tope) v[i].setLength(tope); if (this.toca[i]) { const k = Math.exp(-h * 11); v[i].x *= k; v[i].z *= k; if (cae > 1.2 && (i < 3 || i === 10 || i === 14)) this.golpe = Math.max(this.golpe, cae); v[i].y = Math.max(0, Math.min(v[i].y, cae * .1)); } }
    if (this.arma) { const A = this.arma, O = this.armaO, V = this.armaV; A.forEach((a, i) => { O[i].copy(a); V[i].y -= 9.8 * h; a.addScaledVector(V[i], h); }); for (let r = 0; r < 6; r++) { this.une(A, 0, 1, this.armaL); for (const a of A) if (a.y < .035) a.y = .035; } A.forEach((a, i) => { const cae = -V[i].y; V[i].subVectors(a, O[i]).divideScalar(h); if (a.y < .04) { const k = Math.exp(-h * 9); V[i].x *= k; V[i].z *= k; V[i].y = cae > .8 ? cae * .22 : 0; if (cae > 1.2) this.suena = cae; } }); }
  }
  // giro y sitio de cada tramo respecto a como estaba al soltarse
  tramos() {
    const { p, p0, vivo } = this, S = {}, pon = (n, i, q) => S[n] = { q, m: new T.Matrix4().makeRotationFromQuaternion(q).setPosition(p[i].clone().sub(p0[i].clone().applyQuaternion(q))) };
    const bloque = (n, i, a, b, c, g) => { if ([i, a, b, c, g].every(k => vivo[k])) pon(n, i, giro(d.subVectors(p[a], p[b]), e.subVectors(p[g], p[c]), new T.Quaternion()).multiply(this.R0[n].clone().invert())); };
    bloque('pelvis', 0, 10, 14, 0, 1); bloque('pecho', 1, 4, 7, 1, 2); S.pelvis ??= S.pecho; S.pecho ??= S.pelvis;
    for (const n in TRAMOS) { const [padre, i, j] = TRAMOS[n]; if (!padre || S[n]) continue; const P = S[padre]; if (!vivo[i] || !vivo[j]) { S[n] = P; continue; } d.subVectors(p0[j], p0[i]).applyQuaternion(P.q).normalize(); e.subVectors(p[j], p[i]).normalize(); pon(n, i, new T.Quaternion().setFromUnitVectors(d, e).multiply(P.q)); }
    if (this.arma) { const [a, b] = this.arma, [a0, b0] = this.arma0, q = new T.Quaternion().setFromUnitVectors(d.subVectors(b0, a0).normalize(), e.subVectors(b, a).normalize()); S.arma = { q, m: new T.Matrix4().makeRotationFromQuaternion(q).setPosition(a.clone().sub(a0.clone().applyQuaternion(q))) }; } else S.arma = S.anteD;
    return S;
  }
  // `pares`: [hueso de referencia, hueso que se mueve]; a partir de aquí el mundo de cada hueso lo manda el muñeco
  viste(pares) {
    const lado = e.subVectors(this.p0[10], this.p0[14]).normalize().clone(), medio = this.p0[0];
    this.huesos = pares.map(([ref, b]) => { const M0 = ref.matrixWorld.clone(), fal = /^falda_\d+_(\d)/.exec(ref.name); let n = null; for (let h = ref; h && !n; h = h.parent) n = DE.find(([r]) => r.test(h.name || ''))?.[1]; b.matrixWorldAutoUpdate = false; const x = { b, M0, n: n || 'pelvis' }; if (fal) Object.assign(x, { falda: [.35, .7, .9][+fal[1]] ?? .9, lado: T.MathUtils.smoothstep(d.setFromMatrixPosition(M0).sub(medio).dot(lado), -.13 * this.esc, .13 * this.esc), ref, padre: ref.parent, cuelga: this.cuelga(ref) }); return x; });
    this.porRef = new Map(this.huesos.map((x, i) => [pares[i][0], x])); this.posa();
  }
  cuelga(b) { const h = b.children.find(c => /^falda_/.test(c.name)), v = q => new T.Vector3().setFromMatrixPosition(q.matrixWorld); return h ? v(h).sub(v(b)) : v(b).sub(v(b.parent)); } // hacia dónde cae cada tramo de tela
  posa() {
    const S = this.tramos(); for (const x of this.huesos) if (!x.falda) x.b.matrixWorld.multiplyMatrices(S[x.n].m, x.M0);
    // la falda sigue a los muslos: pegada a la cadera, las piernas la atravesarían
    for (const x of this.huesos) if (x.falda) { const P = this.porRef.get(x.padre) || this.huesos[0], q = q1.slerpQuaternions(S.musloD.q, S.musloI.q, x.lado).clone(); q.slerpQuaternions(S.pelvis.q, q.clone(), x.falda); d.setFromMatrixPosition(x.M0).applyMatrix4(M2.copy(P.M0).invert()).applyMatrix4(P.b.matrixWorld); d.y = Math.max(d.y, .05);
      e.copy(x.cuelga).applyQuaternion(q); const l = e.length(), y = .05 - d.y; if (e.y < y && l > .01) { f.copy(e).normalize(); e.y = 0; if (e.lengthSq() < 1e-4) e.set(1, 0, 0); e.setLength(Math.sqrt(Math.max(1e-4, l * l - y * y))).setY(y).normalize(); q.premultiply(q1.setFromUnitVectors(f, e)); } // la tela se tiende en el suelo, no lo atraviesa
      f.setFromMatrixPosition(x.M0); x.b.matrixWorld.makeRotationFromQuaternion(q).setPosition(d.sub(f.applyQuaternion(q))).multiply(x.M0); }
  }
}
