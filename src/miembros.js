// Brazos y piernas que llegan a un punto exacto sobre la pose ya animada. Todo en coordenadas del mundo.
import * as T from '../vendor/three.module.min.js';
const A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), D = new T.Vector3(), E = new T.Vector3(), Q = new T.Quaternion(), R = new T.Quaternion(), W = new T.Quaternion();
export const pon = (h, q) => { h.parent.getWorldQuaternion(W); h.quaternion.copy(W.invert().multiply(q)); h.updateMatrixWorld(true); };
// gira el hueso lo mínimo para que su hijo quede en esa dirección; k: cuánto de ese giro
export function mira(h, hijo, dir, k = 1) { h.getWorldPosition(A); hijo.getWorldPosition(B); Q.setFromUnitVectors(B.sub(A).normalize(), C.copy(dir).normalize()); if (k < 1) Q.slerp(W.identity(), 1 - k); pon(h, R.copy(Q).multiply(h.getWorldQuaternion(new T.Quaternion()))); }
export function codo(a, t, l1, l2, polo, o = new T.Vector3()) { // dónde queda la articulación; si no llega, el miembro se estira hacia el punto
  D.subVectors(t, a); const d = T.MathUtils.clamp(D.length(), Math.abs(l1 - l2) + .01, (l1 + l2) * .985); D.normalize(); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d); E.copy(polo).addScaledVector(D, -polo.dot(D)).normalize();
  return o.copy(a).addScaledVector(D, x).addScaledVector(E, Math.sqrt(Math.max(0, l1 * l1 - x * x)));
}
// hombro, codo y mano hasta el punto t con la mano girada a q; el antebrazo se lleva parte del giro para no retorcer la muñeca
export function alcanza([h, c, m], t, polo, q, natural) {
  const a = h.getWorldPosition(new T.Vector3()), b = c.getWorldPosition(new T.Vector3()), e = m.getWorldPosition(new T.Vector3()), k = codo(a, t, a.distanceTo(b), b.distanceTo(e), polo);
  mira(h, c, k.clone().sub(a)); mira(c, m, t.clone().sub(c.getWorldPosition(b))); if (!q) return;
  const eje = m.position.clone().normalize(), f = c.getWorldQuaternion(new T.Quaternion()), d = f.clone().invert().multiply(q).multiply(natural.clone().invert()); let g = 2 * Math.atan2(d.x * eje.x + d.y * eje.y + d.z * eje.z, d.w); if (g > Math.PI) g -= 2 * Math.PI; if (g < -Math.PI) g += 2 * Math.PI;
  pon(c, f.multiply(Q.setFromAxisAngle(eje, g * .6))); pon(m, q);
}
