import assert from 'node:assert'; import { SECUENCIAS, plano } from './cine.js'; import { readFileSync } from 'node:fs';
const vistos = new Set();
for (const [k, S] of Object.entries(SECUENCIAS)) {
  let cuerpo = 0, antes = -1; const total = S.reduce((s, p) => s + p.d, 0), en = [];
  for (let t = 0; t < total - 1e-9; t += 1 / 240) { const q = plano(k, t); assert(q && q.vel > 0 && q.vel <= 1); if (q.i !== antes) { assert.equal(q.i, antes + 1); antes = q.i; en.push(cuerpo); } cuerpo += q.vel / 240; }
  assert.equal(antes, S.length - 1); assert.equal(plano(k, total + .01), null); assert(total > 5.5 && total < (k === 'brazo' ? 10.5 : 6.8), k + ' dura ' + total); if (k === 'brazo') { assert(en[3] > .8, 'cuando grita ya está de rodillas'); vistos.add(k); continue; }
  assert(en[S.findIndex(p => p.n === 'fuente')] < .48, k + ': el cuerpo debe seguir en pie en su plano'); assert(en.at(-1) < .9 && cuerpo > 1.15, k + ': la cabeza (cae hacia 1 s) debe tocar el suelo en el último plano');
  assert(S.every((p, i) => !i || p.n !== S[i - 1].n || p.a[0] !== S[i - 1].a[0])); vistos.add(JSON.stringify(S));
}
assert.equal(vistos.size, 5); console.log('cine OK');
