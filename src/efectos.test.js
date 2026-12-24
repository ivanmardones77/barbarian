// node src/efectos.test.js : elegir salpicadura acaba siempre, también cuando el tipo solo tiene una (congelaba el juego)
import assert from 'node:assert'; import { CELDA, elige } from './efectos.js';
for (const [tipo, l] of Object.entries(CELDA)) for (let k = 0, antes; k < 40; k++) { const i = elige(tipo); assert(l.includes(i)); if (l.length > 1) assert.notEqual(i, antes); antes = i; }
console.log('salpicaduras OK');
