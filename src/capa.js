// Capa de tela: dos paños colgados de los hombros, con gravedad, brasa que sube y choque contra el cuerpo.
import * as T from '../vendor/three.module.min.js';
import CORTE from './capa.json';
const NC = 9, NF = CORTE[0].length, N = NC * NF, v = new T.Vector3(), w = new T.Vector3();
const BULTOS = [['Hips', 'Spine1', .15], ['Spine1', 'Spine2', .15], ['Spine2', 'Neck', .10], ['LeftArm', 'LeftForeArm', .06], ['RightArm', 'RightForeArm', .06], ['LeftForeArm', 'LeftHand', .05], ['RightForeArm', 'RightHand', .05], ['LeftUpLeg', 'LeftLeg', .115], ['RightUpLeg', 'RightLeg', .115], ['LeftLeg', 'LeftFoot', .085], ['RightLeg', 'RightFoot', .085]];

// el aire frena más cuanto más corre la tela: con poco freno, cada golpe la dejaba de pie sobre los hombros
// integra y sujeta un paño; sin gráficos, para poder probarlo solo
export function tela(P, A, lazos, pines, largo, bultos, dt, da, t) {
  // corre unas doce veces por cuadro: nada de Math.hypot ni de listas dentro de listas, que en un móvil se comían medio cuadro
  const n = P.length / 3, am = Math.exp(-6 * dt), k0 = da ? dt / da * am : 0, dd = dt * dt, nl = lazos.length, nb = bultos.length, B = new Float64Array(nb * 8);
  for (let i = 0; i < n; i++) if (!pines[i]) { const o = i * 3, x = P[o], y = P[o + 1], z = P[o + 2], vx = x - A[o], vy = y - A[o + 1], vz = z - A[o + 2], k = k0 / (1 + 3 * Math.sqrt(vx * vx + vy * vy + vz * vz)); P[o] = x + vx * k + Math.sin(t * 1.7 + y * 2.3 + i * .05) * 1.3 * dd; P[o + 1] = y + vy * k - 14 * dd; P[o + 2] = z + vz * k + (Math.sin(t * 1.1 + x) * .7 - .5) * dd; A[o] = x; A[o + 1] = y; A[o + 2] = z; }
  bultos.forEach(([a, b, R], q) => { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z; B.set([a.x, a.y, a.z, x, y, z, 1 / (x * x + y * y + z * z + 1e-9), R], q * 8); });
  for (let r = 0; r < 6; r++) {
    for (let q = 0; q < nl; q += 3) { const a = lazos[q], b = lazos[q + 1], i = a * 3, j = b * 3, x = P[j] - P[i], y = P[j + 1] - P[i + 1], z = P[j + 2] - P[i + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6, f = (d - lazos[q + 2]) / d, pa = pines[a] ? 0 : pines[b] ? 1 : .5, fa = f * pa, fb = pines[b] ? 0 : f * (1 - pa); P[i] += x * fa; P[i + 1] += y * fa; P[i + 2] += z * fa; P[j] -= x * fb; P[j + 1] -= y * fb; P[j + 2] -= z * fb; }
    for (let i = 0; i < n; i++) if (!pines[i]) {
      const o = i * 3, q = largo[i]; let px = P[o], py = P[o + 1], pz = P[o + 2];
      if (q && pines[q[0]]) { const c = q[0] * 3, x = px - P[c], y = py - P[c + 1], z = pz - P[c + 2], d = x * x + y * y + z * z; if (d > q[1] * q[1]) { const f = q[1] / Math.sqrt(d); px = P[c] + x * f; py = P[c + 1] + y * f; pz = P[c + 2] + z * f; } }
      for (let e = 0; e < nb * 8; e += 8) { const x = B[e + 3], y = B[e + 4], z = B[e + 5], R = B[e + 7], ax = px - B[e], ay = py - B[e + 1], az = pz - B[e + 2]; let s = (ax * x + ay * y + az * z) * B[e + 6]; s = s < 0 ? 0 : s > 1 ? 1 : s; const dx = ax - x * s, dy = ay - y * s, dz = az - z * s, d = dx * dx + dy * dy + dz * dz; if (d < R * R) { const f = R / (Math.sqrt(d) || 1e-6) - 1; px += dx * f; py += dy * f; pz += dz * f; } }
      if (py < .02) { py = .02; A[o] += (px - A[o]) * .6; A[o + 2] += (pz - A[o + 2]) * .6; }
      P[o] = px; P[o + 1] = py; P[o + 2] = pz;
    }
  }
}

export function creaCapa(actor, tex) {
  const { m: modelo, hueso } = actor, S = actor.f.escala, H = actor.f.capa, sk = actor.mallas[0].skeleton, h = s => Object.values(hueso).find(b => b.name.endsWith(s)), inv = b => sk.boneInverses[sk.bones.indexOf(b)];
  const P = new Float32Array(N * 6), A = new Float32Array(N * 6), rep = [], lazos = [], pines = new Array(N * 2).fill(0), largo = [], uv = [], ix = [], ancla = [], brazo = w.setFromMatrixPosition(inv(h('LeftArm')).clone().invert()).x;
  CORTE.forEach((filas, p) => filas.forEach(([a, b, y], f) => { for (let c = 0; c < NC; c++) { const s = c / (NC - 1), x = -(a + (b - a) * s) * H, i = rep.length; rep.push(new T.Vector3(x, y * H, -.05 * H - .035 * H * Math.sin(Math.PI * s) * (f ? 1 : .4) - f * .006 * H)); uv.push((p + .004 + s * .992) / 2, f / (NF - 1)); if (!f) { pines[i] = 1; const q = h((x > 0 ? 'Left' : 'Right') + (Math.abs(x) > brazo * 1.05 ? 'Arm' : 'Shoulder')); ancla[i] = [q, rep[i].clone().applyMatrix4(inv(q))]; } if (f && c) { const d = i, e = i - NC; ix.push(e - 1, d - 1, e, e, d - 1, d); } } }));
  const une = (a, b) => lazos.push(a, b, rep[a].distanceTo(rep[b]) * S); // seguidos de tres en tres: los dos puntos y su distancia
  for (let p = 0; p < 2; p++) for (let f = 0; f < NF; f++) for (let c = 0; c < NC; c++) { const i = p * N + f * NC + c; if (c) une(i - 1, i); if (f) une(i - NC, i); if (f && c) { une(i - NC - 1, i); une(i - NC, i - 1); } if (f > 1) une(i - 2 * NC, i); if (f) { let l = 0; for (let q = f; q > 0; q--) l += rep[p * N + q * NC + c].distanceTo(rep[p * N + (q - 1) * NC + c]); largo[i] = [p * N + c, l * S * 1.03]; } }
  const g = new T.BufferGeometry(), pos = new T.BufferAttribute(P, 3).setUsage(T.DynamicDrawUsage), nor = new T.BufferAttribute(new Float32Array(N * 6), 3).setUsage(T.DynamicDrawUsage); g.setAttribute('position', pos); g.setAttribute('normal', nor); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  const mat = new T.MeshStandardMaterial({ map: tex, alphaTest: .42, side: T.DoubleSide, roughness: .92, metalness: 0 }), malla = new T.Mesh(g, mat); malla.frustumCulled = false; malla.castShadow = malla.receiveShadow = true; malla.matrixAutoUpdate = malla.matrixWorldAutoUpdate = false; actor.g.add(malla); actor.mats.push(mat);   // vive en el mundo, pero se oculta con su dueña
  const bultos = BULTOS.map(([a, b, r]) => [new T.Vector3(), new T.Vector3(), r * S, h(a), h(b)]); let da = 0, t = 0, nueva = true, atada = true; const usados = new Set([...bultos.flatMap(b => b.slice(3)), ...Object.values(ancla).map(a => a[0])]), meta = Object.values(ancla).map(() => new T.Vector3());
  const cuelga = () => { modelo.updateMatrixWorld(true); const M = h('Spine2'), R = M.matrixWorld.clone().multiply(inv(M)); rep.forEach((q, i) => v.copy(q).applyMatrix4(R).toArray(P, i * 3)); A.set(P); };
  return {
    suelta() { atada = false; pines.fill(0); }, ata() { atada = true; nueva = true; for (const i in ancla) pines[i] = 1; },
    paso(dt) {
      for (const b of usados) b.updateWorldMatrix(true, false); // una vez por cuadro: entre paso y paso de la tela los huesos no se mueven
      for (const b of bultos) { b[0].setFromMatrixPosition(b[3].matrixWorld); b[1].setFromMatrixPosition(b[4].matrixWorld); }
      if (atada) { let k = 0; for (const i in ancla) { const [b, l] = ancla[i]; if (Math.abs(meta[k++].copy(l).applyMatrix4(b.matrixWorld).x - P[i * 3]) > .7) nueva = true; } }
      if (nueva) { cuelga(); nueva = false; da = 0; for (let i = 0; i < 40; i++) this.avanza(1 / 60); }
      const n = Math.min(4, Math.ceil(dt / .011)); for (let i = 0; i < n; i++) this.avanza(Math.min(dt, .044) / n, (i + 1) / n);
      const a = nor.array; for (let p = 0; p < 2; p++) for (let f = 0; f < NF; f++) for (let c = 0; c < NC; c++) { const q = (F, C) => (p * N + F * NC + C) * 3, l = q(f, Math.max(0, c - 1)), r = q(f, Math.min(NC - 1, c + 1)), u = q(Math.max(0, f - 1), c), d = q(Math.min(NF - 1, f + 1), c); v.set(P[r] - P[l], P[r + 1] - P[l + 1], P[r + 2] - P[l + 2]).cross(w.set(P[u] - P[d], P[u + 1] - P[d + 1], P[u + 2] - P[d + 2])).normalize().toArray(a, q(f, c)); }
      pos.needsUpdate = nor.needsUpdate = true;
    },
    // la tela acompaña en parte a los hombros: si no, al agacharse de golpe se quedaba arriba
    avanza(dt, u = 1) {
      if (dt < 1e-5) return; t += dt; let k = 0;
      if (atada) for (const i in ancla) { const o = i * 3, m = meta[k++]; for (let c = 0; c < 3; c++) { const d = (m.getComponent(c) - P[o + c]) * u; A[o + c] = P[o + c]; P[o + c] += d; const s = d * (c === 1 ? .6 : .3); for (let q = o + c + NC * 3, f = 1; f < NF; f++, q += NC * 3) { P[q] += s; A[q] += s; } } }
      tela(P, A, lazos, pines, largo, bultos, dt, da, t); da = dt;
    },
  };
}
