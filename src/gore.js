// Carne a la vista: muñones con hueso y trozos que caen, ruedan y se quedan en el suelo.
import * as T from '../vendor/three.module.min.js';
let carne, hueso;
function materiales() {
  if (carne) return; const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); let s = 7; const az = () => (s = s * 16807 % 2147483647) / 2147483647;
  x.fillStyle = '#4a0906'; x.fillRect(0, 0, N, N); // fibras de músculo, venas y un aro de grasa y piel
  for (let i = 0; i < 1500; i++) { const a = az() * 6.283, r = az() * 116, l = 4 + az() * 14; x.strokeStyle = ['#7d1510', '#5b0c08', '#9c2a1d', '#2e0403'][az() * 4 | 0]; x.lineWidth = 1 + az() * 2.5; x.beginPath(); x.moveTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); x.lineTo(128 + Math.cos(a + .07) * (r + l), 128 + Math.sin(a + .07) * (r + l)); x.stroke(); }
  for (let i = 0; i < 9; i++) { const a = az() * 6.283, r = 45 + az() * 45; x.fillStyle = '#160101'; x.beginPath(); x.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 3 + az() * 6, 0, 7); x.fill(); }
  x.lineWidth = 9; x.strokeStyle = '#a8583a'; x.beginPath(); x.arc(128, 128, 121, 0, 7); x.stroke();
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; carne = new T.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 3, roughness: .24, side: T.DoubleSide }); hueso = new T.MeshStandardMaterial({ color: 0xb9a37c, roughness: .5 });
}
export function munon(r, eje, dentro = 1) { // tapa irregular mirando a `eje`, con el hueso partido asomando
  materiales(); const g = new T.Group();
  const disco = new T.RingGeometry(.0001, r, 26, 5), D = disco.attributes.position, U = disco.attributes.uv;
  for (let i = 0; i < D.count; i++) { const x = D.getX(i), y = D.getY(i), k = Math.hypot(x, y) / r, a = Math.atan2(y, x), o = Math.sin(a * 5 + 1) * Math.sin(a * 3) * .13; D.setXYZ(i, x * (1 + o * .5 * k), y * (1 + o * .5 * k), r * ((1 - k * k) * .3 + o * k + .09 * Math.sin(x * 90 / r * .16 + y * 13 / r))); U.setXY(i, x / r * .5 + .5, y / r * .5 + .5); }
  disco.computeVertexNormals(); g.add(new T.Mesh(disco, carne)); const l = r * .55, h = new T.CylinderGeometry(r * .17, r * .21, l, 9, 1), H = h.attributes.position; for (let i = 0; i < H.count; i++) if (H.getY(i) > 0) H.setY(i, H.getY(i) + r * .16 * Math.sin(i * 2.7)); h.rotateX(Math.PI / 2); h.computeVertexNormals(); const b = new T.Mesh(h, hueso); b.position.z = r * .38 * dentro; g.add(b);
  g.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), eje); g.traverse(o => { o.castShadow = true; }); return g;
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
