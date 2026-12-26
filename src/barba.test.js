// node src/barba.test.js: las capas salen completas y el vaivén sigue a la cabeza, no se pasa del tope y vuelve a cero
import assert from 'node:assert'; import * as T from '../vendor/three.module.min.js'; import { capas, muelle } from './barba.js';
const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2]); const c = capas(g, 4);
assert.equal(c.index.count, 15); assert.equal(c.userData.cuerpo, 12); assert.deepEqual([c.attributes.aCapa.getX(0), c.attributes.aCapa.getX(14)], [1, 0]); assert.equal(Math.max(...c.index.array), 14);
const h = new T.Object3D(), u = { value: new T.Vector3() }, paso = muelle(h, u); let max = 0; h.updateMatrixWorld(); paso(1 / 60); assert(u.value.length() < 1e-6);
for (let i = 0; i < 20; i++) { h.position.x += .04; h.updateMatrixWorld(); paso(1 / 60); assert(u.value.length() <= .0221); max = Math.max(max, -u.value.x); } assert(max > .01, 'no se retrasa');
let pasa = 0; for (let i = 0; i < 120; i++) { paso(1 / 60); pasa = Math.max(pasa, u.value.x); } assert(pasa > .001, 'no se pasa al frenar'); assert(u.value.length() < 1e-3, 'no vuelve'); h.position.x += 9; h.updateMatrixWorld(); paso(1 / 60); assert(u.value.length() < 1e-6, 'salto'); console.log('barba ok', max.toFixed(3), pasa.toFixed(3));
