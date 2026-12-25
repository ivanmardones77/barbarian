// node src/ragdoll.test.js: el cuerpo acaba tumbado, entero, sin hundirse, sin rodillas del revés y fuera del ganador
import assert from 'node:assert'; import * as T from '../vendor/three.module.min.js'; import { Muneco, ARRIBA, ABAJO } from './ragdoll.js'; import { cruce } from './choque.js';
const V = (...a) => new T.Vector3(...a), pie = () => [V(0, 1, 0), V(0, 1.2, 0), V(0, 1.5, 0), V(0, 1.82, 0), V(.2, 1.45, 0), V(.25, 1.18, -.02), V(.27, .95, .1), V(-.2, 1.45, 0), V(-.25, 1.18, -.02), V(-.27, .95, .1), V(.1, .95, 0), V(.12, .52, .04), V(.13, .09, 0), V(.13, .03, .14), V(-.1, .95, 0), V(-.12, .52, .04), V(-.13, .09, 0), V(-.13, .03, .14)];
for (const [vivos, dir, y] of [[undefined, 1, 1.4], [undefined, -1, .5], [undefined, 0, 1], [ABAJO, 1, 1], [ARRIBA, 1, 1.4], [undefined, 1, 1.1]]) {
  const p = pie(), m = new Muneco(p, { vivos, arma: [V(-.27, .95, .1), V(-.27, 1.9, .3)] }), caps = [{ p: V(.45, 0, 0), q: V(.45, 1.7, 0), r: .16 }]; if (dir) m.empuja(dir, y, 2.2); let t = 0; for (; t < 5 && !m.quieto; t += 1 / 60) m.paso(1 / 60, caps);
  const vv = m.p.filter((_, i) => m.vivo[i]), alto = Math.max(...vv.map(q => q.y)); assert(vv.every(q => Number.isFinite(q.x + q.y + q.z) && q.y > .02), 'suelo'); assert(alto < .75, 'sigue de pie: ' + alto); assert(m.quieto, 'no para');
  for (const [a, b, l] of m.fijas) assert(Math.abs(m.p[a].distanceTo(m.p[b]) / l - 1) < .08, `se estira ${a}-${b}`); assert(Math.max(...m.arma.map(q => q.y)) < .5, 'el arma flota');
  for (const [a, b] of m.bulto) assert(cruce(m.p[a], m.p[b], caps[0].p, caps[0].q)[2] > .12, `dentro del ganador ${a}-${b}`);
  if (!vivos) assert(m.p[4].clone().sub(m.p[7]).normalize().dot(m.p[10].clone().sub(m.p[14]).normalize()) > .35, 'cintura del revés');
  const S = m.tramos(); for (const n in S) assert(S[n].m.elements.every(Number.isFinite), n);
}
console.log('ragdoll OK');
