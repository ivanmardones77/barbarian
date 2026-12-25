// node src/ritmo.test.js
import assert from 'node:assert'; import { creaRitmo } from './ritmo.js';
const corre = (seg, dt, liston = 48) => { const r = creaRitmo(); let t = 0, k = 0; while (t < seg) { const d = dt(k++, t); t += d; const f = r(d, liston); if (f) return [t, f]; } return null; };
assert.equal(corre(60, () => 1 / 60), null); assert.equal(corre(60, () => 1 / 120), null);
assert.equal(corre(60, (k, t) => k % 180 === 90 ? .8 : 1 / 60), null, 'un parón cada tres segundos no es un equipo lento');
{ const [t, f] = corre(60, () => 1 / 33); assert(t < 3.2 && Math.abs(f - 33) < 1.5, 'a 33 por segundo avisa en unos tres segundos'); }
assert(corre(60, () => .25)[0] < 10, 'un equipo lentísimo también cuenta'); assert.equal(corre(60, () => 1 / 30, 27), null, 'un ahorro de batería a 30 no baja del último escalón');
console.log('ritmo OK');
