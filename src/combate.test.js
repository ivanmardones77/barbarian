import assert from 'node:assert/strict'; import { Combate, IA, GOLPES, quieto, VIDA, LIMITE } from './combate.js';
const dt = 1 / 120, corre = (c, s, a = quieto(), b = quieto()) => { for (let t = 0; t < s; t += dt) { c.paso(dt, a, b); a = { ...a, pulso: null }; b = { ...b, pulso: null }; } };
const nuevo = d => { const c = new Combate(); c.L[0].x = -d / 2; c.L[1].x = d / 2; return c; }, pega = (d, tipo, def = {}) => { const c = nuevo(d); corre(c, .7, { ...quieto(), pulso: { tipo } }, { ...quieto(), ...def }); return c; };
const hay = (c, t) => c.eventos.some(e => e.tipo === t);
assert.deepEqual(GOLPES, { alto: { anuncio: .21, paso: .09, recup: .3, dano: 2 }, medio: { anuncio: .16, paso: .08, recup: .23, dano: 1 }, bajo: { anuncio: .13, paso: .07, recup: .2, dano: 1 } }); // aprobado por Ivan
assert.equal(pega(1.5, 'alto').L[1].vida, VIDA - 2); assert.equal(pega(1.5, 'medio').L[1].vida, VIDA - 1); assert.equal(pega(1.8, 'alto').L[1].vida, VIDA);
assert(pega(1.2, 'alto').L[1].decapitado); assert(!pega(1.45, 'alto').L[1].decapitado);
assert.equal(pega(1.2, 'alto', { agachar: true }).L[1].vida, VIDA); assert.equal(pega(1.2, 'bajo', { agachar: true }).L[1].vida, VIDA - 1); // el fallo del original: aquí saltaba un error
assert(hay(pega(1.2, 'alto', { bloqueo: true }), 'bloqueo')); assert.equal(pega(1.2, 'medio', { bloqueo: true }).L[1].vida, VIDA); assert.equal(pega(1.2, 'bajo', { bloqueo: true }).L[1].vida, VIDA - 1);
{ const c = pega(1.2, 'patada', { bloqueo: true }); assert(c.eventos.find(e => e.tipo === 'patada').rompe); assert(Math.abs(c.dist - 2.05) < .02); }
{ const c = nuevo(1.2); corre(c, .1, quieto(), { ...quieto(), pulso: { tipo: 'rodar', dir: 1 } }); corre(c, .5, { ...quieto(), pulso: { tipo: 'medio' } }); assert.equal(c.L[1].vida, VIDA); corre(c, .5); assert(Math.abs(c.L[1].x - (.6 + 1.89)) < .05); }
{ const c = nuevo(1.2); corre(c, 1, { ...quieto(), pulso: { tipo: 'rodar' } }); corre(c, .1); assert(c.L[0].x > c.L[1].x && c.L[0].dir === -1 && c.L[1].dir === 1); } // rodar a través gira a los dos
{ const c = nuevo(1.2); c.L[0].x = LIMITE - 1.2; c.L[1].x = LIMITE; let n = 0; for (let i = 0; i < 6; i++) { const v = c.L[1].vida; corre(c, .41, { ...quieto(), pulso: { tipo: 'bajo' } }); n += c.L[1].vida < v; } assert(n < 6, 'en la esquina no hay cadena infinita'); }
// el rival acaba los duelos, pega más fuerte por nivel y no se cuelga
const semilla = s => () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 0x6D2B79F5 | 0, (s >>> 0) / 4294967296);
for (const n of [0, 1, 2]) { let gana = 0, t = 0, dec = 0; for (let k = 0; k < 60; k++) { const az = semilla(k * 97 + n + 1), c = new Combate(), ia = new IA(n, az); let s = 0, esp = 0; while (c.fin === null && s < 120) { const e = quieto(); e.mover = c.dist > 1.4 ? 1 : 0; e.mover *= c.L[0].dir; if ((esp -= dt) < 0 && c.dist < 1.6) { e.pulso = { tipo: ['medio', 'bajo', 'alto', 'patada'][az() * 4 | 0] }; esp = .5 + az() * .9; } c.paso(dt, e, ia.piensa(dt, c)); s += dt; } assert(c.fin !== null, 'duelo sin final'); gana += c.fin; t += s; dec += c.L.some(l => l.decapitado); } console.log(`nivel ${n}: el orco gana ${(gana / .6).toFixed(0)} % a un jugador al azar, ${(t / 60).toFixed(0)} s por asalto, ${(dec / .6).toFixed(0)} % decapitaciones`); }
console.log('combate OK');
