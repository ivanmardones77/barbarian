// Carne a la vista: muñones con hueso y trozos que caen, ruedan y se quedan en el suelo.
import * as T from '../vendor/three.module.min.js';
let carne, hueso;
function materiales() {
  if (carne) return; const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); let s = 7; const az = () => (s = s * 16807 % 2147483647) / 2147483647;
  x.fillStyle = '#4a0906'; x.fillRect(0, 0, N, N); // músculo, venas y un filo de grasa y piel
  for (let i = 0; i < 900; i++) { const a = az() * 6.283, r = Math.sqrt(az()) * 122, l = 3 + az() * 8, g = az() * 3.14; x.fillStyle = ['#7d1510', '#5b0c08', '#8d2217', '#3a0503', '#6a100b'][az() * 5 | 0]; x.beginPath(); x.ellipse(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, l, l * (.45 + az() * .4), g, 0, 7); x.fill(); x.lineWidth = 1.2; x.strokeStyle = '#2a0302'; x.stroke(); } // haces de músculo cortados de través
  for (let i = 0; i < 9; i++) { const a = az() * 6.283, r = 45 + az() * 45; x.fillStyle = '#160101'; x.beginPath(); x.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 3 + az() * 6, 0, 7); x.fill(); }
  x.lineWidth = 5; x.strokeStyle = '#6b2c1d'; x.beginPath(); x.arc(128, 128, 125, 0, 7); x.stroke();
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; carne = new T.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 3, roughness: .34, side: T.DoubleSide }); hueso = new T.MeshStandardMaterial({ color: 0xb9a37c, roughness: .5 });
}
// contorno del agujero: radio y altura en cada dirección (una capucha no se abre en plano), sin dejarse llevar por lo que cuelga lejos
export function contorno(puntos, X, Y, Z, r, N = 40) {
  const R = new Array(N).fill(0), H = new Array(N).fill(0); for (const p of puntos) { const x = p.dot(X), y = p.dot(Y), l = Math.hypot(x, y), k = Math.floor((Math.atan2(y, x) / (2 * Math.PI) + 1) * N + .5) % N; if (l > R[k] && l < r * 3.2) { R[k] = l; H[k] = p.dot(Z); } }
  const hay = R.filter(x => x > 0).sort((a, b) => a - b); if (hay.length < N * .3) return () => [r, 0]; const med = hay[hay.length >> 1];
  const relleno = L => L.map((x, i) => { if (R[i]) return x; let a = 1, b = 1; while (!R[(i - a + N) % N]) a++; while (!R[(i + b) % N]) b++; return (L[(i - a + N) % N] * b + L[(i + b) % N] * a) / (a + b); });
  const L = relleno(R.map(x => Math.min(x, med * 1.45))), A = relleno(H.map(h => Math.max(-r * 2, Math.min(r * 2, h))));
  return a => { const u = (a / (2 * Math.PI) + 1) * N % N, i = Math.floor(u), k = u - i, m = V => V[i % N] * (1 - k) + V[(i + 1) % N] * k; return [m(L), m(A)]; };
}
export function munon(r, eje, dentro = 1, puntos = []) { // tapa con la forma del corte mirando a `eje`, con el hueso partido asomando
  materiales(); const g = new T.Group(); g.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), eje); const borde = contorno(puntos, new T.Vector3(1, 0, 0).applyQuaternion(g.quaternion), new T.Vector3(0, 1, 0).applyQuaternion(g.quaternion), eje, r);
  const disco = new T.RingGeometry(.0001, r, 40, 5), D = disco.attributes.position, U = disco.attributes.uv;
  for (let i = 0; i < D.count; i++) { const x = D.getX(i), y = D.getY(i), k = Math.hypot(x, y) / r, a = Math.atan2(y, x), o = Math.sin(a * 5 + 1) * Math.sin(a * 3) * .13, [R, alto] = borde(a), e = R / r, llano = 1 - k ** 4; D.setXYZ(i, x * e, y * e, alto * k * k + r * llano * (.12 + o * k + .07 * Math.sin(x * 90 / r * .16 + y * 13 / r))); U.setXY(i, x / r * .5 + .5, y / r * .5 + .5); }
  disco.computeVertexNormals(); g.add(new T.Mesh(disco, carne)); const l = r * .55, h = new T.CylinderGeometry(r * .17, r * .21, l, 9, 1), H = h.attributes.position; for (let i = 0; i < H.count; i++) if (H.getY(i) > 0) H.setY(i, H.getY(i) + r * .16 * Math.sin(i * 2.7)); h.rotateX(Math.PI / 2); h.computeVertexNormals(); const b = new T.Mesh(h, hueso); b.position.z = r * .38 * dentro; g.add(b);
  g.traverse(o => { o.castShadow = true; }); return g;
}
const q = new T.Quaternion(), a = new T.Vector3(), w = new T.Vector3(), m = new T.Matrix4();
export class Trozo { // un pedazo suelto: cabeza que rueda (radio) o miembro que cae y se tumba (caja)
  constructor(g, medio, v, giro, radio, bote) { Object.assign(this, { g, medio, v, w: giro, radio, bote, quieto: false }); }
  paso(dt) {
    if (this.quieto || !dt) return; const p = this.g.position, v = this.v, R = this.radio; v.y -= 9.8 * dt; p.addScaledVector(v, dt);
    let alto = R; const h = this.medio, e = m.makeRotationFromQuaternion(this.g.quaternion).elements; if (!R) alto = (Math.abs(e[1]) * h.x + Math.abs(e[5]) * h.y + Math.abs(e[9]) * h.z) * .86;
    if (p.y < alto) {
      if (v.y < -1.2) this.bote?.(p, -v.y, h); p.y = R ? R : Math.max(p.y, alto - .02 - dt); v.y = v.y < -.5 ? -v.y * (R ? .38 : .18) : 0; const f = Math.exp(-dt * (R ? 1.9 : 9)); v.x *= f; v.z *= f;
      if (R) this.w.set(v.z / R, this.w.y * f, -v.x / R);
      else { this.w.multiplyScalar(Math.exp(-dt * 8)); const k = h.x < h.y && h.x < h.z ? 0 : h.y < h.z ? 1 : 2; a.set(e[k * 4], e[k * 4 + 1], e[k * 4 + 2]); q.setFromUnitVectors(a, w.set(0, a.y < 0 ? -1 : 1, 0)); this.g.quaternion.premultiply(q.slerp(m0, Math.exp(-dt * 5))); /* se tumba sobre su lado más plano */ p.y += (alto - p.y) * (1 - Math.exp(-dt * 12)); this.quieto = Math.abs(a.y) > .999 && v.length() < .03; }
    }
    if (Math.abs(p.x) > 5.1) { v.x *= -.4; p.x = Math.sign(p.x) * 5.1; } if (p.z > 2.2) p.z = 2.2; if (p.z < -2.6) p.z = -2.6;
    const l = this.w.length(); if (l > .02) this.g.quaternion.premultiply(q.setFromAxisAngle(a.copy(this.w).divideScalar(l), l * dt));
  }
}
const m0 = new T.Quaternion();
// medio cuerpo que cae con sus propias articulaciones
export class TrozoVivo {
  constructor(g, muneco, bote) { Object.assign(this, { g, muneco, bote, vivo: true }); }
  paso(dt, rival) { const m = this.muneco, antes = m.golpe; m.paso(dt, rival?.cuerpo.mueve()); m.posa(); this.g.position.copy(m.p[1]); this.g.updateMatrixWorld(true); if (!antes && m.golpe) this.bote?.(m.p[1], m.golpe, { y: 1 }); }
}
