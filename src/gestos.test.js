import assert from 'node:assert/strict'; import { interpreta } from './gestos.js';
const recta = (dx, dy, ruido = 0) => Array.from({ length: 12 }, (_, i) => [200 + dx * i / 11 + (i % 2 ? ruido : -ruido), 300 + dy * i / 11 + (i % 3 ? ruido : -ruido)]);
for (const r of [0, 3]) for (const s of [1, -1]) { assert.equal(interpreta(recta(5, 120, r)), 'alto'); assert.equal(interpreta(recta(120 * s, 8, r)), 'medio'); assert.equal(interpreta(recta(4, -120, r)), 'bajo'); assert.equal(interpreta(recta(90 * s, 90, r)), 'alto'); assert.equal(interpreta(recta(90 * s, -90, r)), 'bajo'); }
const arco = (g, s = 1) => Array.from({ length: 24 }, (_, i) => { const a = s * g * i / 23; return [200 + 50 * Math.cos(a), 300 + 50 * Math.sin(a)]; });
for (const s of [1, -1]) { assert.equal(interpreta(arco(6, s)), 'giro'); assert.notEqual(interpreta(arco(1.6, s)), 'giro'); } // un trazo curvo de muñeca no es un molinete
assert.equal(interpreta(recta(10, 6)), null); assert.equal(interpreta([[1, 1]]), null);
// la zona, con un dedo de mentira
{ const { gestos } = await import('./gestos.js'), ev = {}, sale = []; let trab = false; const raya = { setAttribute() {} }, zona = { querySelector: () => raya, addEventListener: (n, f) => ev[n] = f, setPointerCapture() {} };
  gestos(zona, { pide: g => sale.push(g), guardia: v => sale.push(v), trabados: () => trab }); const e = (x, y) => ({ pointerId: 1, clientX: x, clientY: y, preventDefault() {} }), espera = ms => new Promise(r => setTimeout(r, ms)), saca = () => sale.splice(0);
  ev.pointerdown(e(100, 100)); ev.pointerup(e(100, 100)); assert.deepEqual(saca(), ['desvio']);
  ev.pointerdown(e(100, 100)); await espera(150); ev.pointermove(e(105, 104)); assert.deepEqual(saca(), [true, 'desvio']); ev.pointermove(e(100, 180)); ev.pointerup(e(100, 180)); assert.deepEqual(saca(), [false, 'alto']); // de la guardia sale el tajo
  ev.pointerdown(e(100, 100)); await espera(150); ev.pointerup(e(100, 100)); assert.deepEqual(saca(), [true, 'desvio', false]);
  ev.pointerdown(e(100, 100)); ev.pointermove(e(170, 100)); await espera(470); assert.deepEqual(saca(), ['medio']); ev.pointermove(e(300, 100)); ev.pointerup(e(300, 100)); assert.deepEqual(saca(), []); // un solo tajo por trazo
  ev.pointerdown(e(100, 100)); ev.pointermove(e(170, 100)); ev.pointerup(e(170, 100)); await espera(470); assert.deepEqual(saca(), ['medio']);
  trab = true; ev.pointerdown(e(1, 1)); ev.pointerup(e(1, 1)); assert.deepEqual(saca(), ['medio']); }
console.log('gestos OK');
