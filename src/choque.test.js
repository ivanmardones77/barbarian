import assert from 'node:assert/strict'; import { cruce, apunta, corrige, TOPE } from './choque.js';
const v = (x, y, z) => ({ x, y, z }), cerca = (a, b) => assert(Math.abs(a - b) < 1e-6, a + ' != ' + b);
{ const [s, t, d] = cruce(v(-1, 0, 0), v(1, 0, 0), v(0, -1, .5), v(0, 1, .5)); cerca(s, .5); cerca(t, .5); cerca(d, .5); } // en cruz
cerca(cruce(v(0, 0, 0), v(1, 0, 0), v(3, 0, 0), v(4, 0, 0))[2], 2); cerca(cruce(v(0, 0, 0), v(1, 0, 0), v(0, 2, 0), v(1, 2, 0))[2], 2); cerca(cruce(v(0, 0, 0), v(0, 0, 0), v(0, 3, 0), v(0, 3, 0))[2], 3); // en línea, paralelos y puntos
// una hoja que pasa de largo por el lado acaba tocando el cuello a cualquier distancia de pelea, mirando a los dos lados y sin salirse de los topes
for (const dir of [1, -1]) for (const d of [1, 1.2, 1.5]) { const a = v(dir * .5, 1.5, .5), b = v(dir * 1.3, 1.7, .9), e = { x: .1, y: 1.1 }, k = apunta(a, b, 0, dir, e, v(dir * d, 1.55, 0), v(dir * d, 1.65, 0), .02); const o = () => ({ set(x, y, z) { return Object.assign(this, { x, y, z }); } });
  const l = cruce(corrige(a, 0, dir, e, k, o()), corrige(b, 0, dir, e, k, o()), v(dir * d, 1.55, 0), v(dir * d, 1.65, 0))[2]; assert(l < .06, `a ${d} m la hoja queda a ${l.toFixed(3)}`); assert(Math.abs(k[0]) <= TOPE.giro && Math.abs(k[1]) <= TOPE.inclina && k[2] >= TOPE.avanza[0] && k[2] <= TOPE.avanza[1]); }
console.log('choque OK');
