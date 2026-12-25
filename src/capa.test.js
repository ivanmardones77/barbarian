// node src/capa.test.js: la tela cuelga, no se estira, no entra en el cuerpo ni en el suelo, y no revienta con tirones
import assert from 'node:assert'; import { readFileSync } from 'node:fs';
const { tela } = await import('data:text/javascript,' + encodeURIComponent(readFileSync('src/capa.js', 'utf8').match(/export function tela[\s\S]*?\n}\n/)[0]));
const P = [], A = [], pines = [], lazos = [], largo = [], n = 6; for (let f = 0; f < n; f++) for (let c = 0; c < n; c++) { const i = f * n + c; P.push(c * .1, 1.5, -f * .1); pines.push(f ? 0 : 1); if (c) lazos.push([i - 1, i, .1]); if (f) { lazos.push([i - n, i, .1]); largo[i] = [c, f * .1 * 1.03]; } } A.push(...P);
const b = [[{ x: .25, y: .9, z: 0 }, { x: .25, y: 1.4, z: 0 }, .15]]; let da = 0;
for (let k = 0; k < 600; k++) { if (k === 300) for (let c = 0; c < n; c++) P[c * 3] += .6; const dt = [.008, .002, .011][k % 3]; tela(P, A, lazos, pines, largo, b, dt, da, k * dt); da = dt; }
for (let i = n; i < n * n; i++) { const [x, y, z] = P.slice(i * 3, i * 3 + 3), q = largo[i][0] * 3; assert(isFinite(x + y + z)); assert(y < 1.5 && y >= .02); assert(Math.hypot(x - P[q], y - P[q + 1], z - P[q + 2]) < largo[i][1] * 1.15, 'se estira'); if (y > .9 && y < 1.4) assert(Math.hypot(x - .25, z) > .14, 'entra en el cuerpo'); }
// un tirón hacia arriba no la deja de pie: a las 3 décimas ya cuelga
for (let i = n; i < n * n; i++) A[i * 3 + 1] = P[i * 3 + 1] - 6 * .008; da = .008;
for (let k = 0; k < 38; k++) tela(P, A, lazos, pines, largo, b, .008, .008, k * .008);
for (let i = n; i < n * n; i++) assert(P[i * 3 + 1] < 1.5, 'se queda de pie');
console.log('capa OK');
