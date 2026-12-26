// La decapitación con el giro, rodada a medida de cada rival. Cada plano:
// n: qué cuenta; d: segundos reales; v: velocidad del tiempo, de principio a fin; m: a qué mira
// a: grados alrededor (0 de frente, negativo del lado del héroe, positivo tras el rival); h: altura sobre lo que mira; r: distancia; f: lente; luz
const P = (n, d, v, m, a, h, r, f = 34, luz = 14) => ({ n, d, v, m, a, h, r, f, luz });
export const SECUENCIAS = {
  // la cara y la lava de la espalda son lo mejor del modelo; la cabeza vuela contra el fuego
  orco: [
    P('filo', 1.2, [.03, .07], 'cuello', [-58, -44], [-.2, -.1], [1.35, 1.15]),
    P('vuela', 1.6, [.1, .17], 'cabeza', [-38, -4], [.18, -.12], [1.35, 1.25]),
    P('fuente', 1.5, [.17, .25], 'cuello', [84, 58], [.02, .15], [2, 1.8], 34, 22),
    P('rueda', 1.9, [.3, .75], 'cabeza', [-26, -10], [.05, .05], [1.6, 1.35], 38, 26),
  ],
  // una ejecución: la hoja cruzando la nuca y el patíbulo desde arriba. El yelmo, por la nuca o de lejos: por delante se le ve el hueco
  verdugo: [
    P('filo', 1, [.03, .06], 'cuello', [66, 50], [.12, .2], [1.55, 1.35], 34, 22),
    P('cenital', 1.2, [.08, .14], 'cuello', [10, 34], [2.1, 1.9], [.45, .45], 40, 18),
    P('vuela', 1.2, [.14, .18], 'cabeza', [66, 40], [.1, .2], [1.6, 1.5]),
    P('fuente', 1.2, [.18, .26], 'cuello', [26, 6], [-.15, 0], [2.1, 1.9], 34, 22),
    P('rueda', 1.7, [.34, .8], 'cabeza', [-34, -20], [.06, .06], [2.6, 2.3], 38, 24),
  ],
  // el salón manda: calavera, mosaico y sangre. La cabeza cortada es lo peor del modelo: a contraluz y de lejos, y el final es el cuerpo
  veterano: [
    P('filo', 1.2, [.03, .07], 'cuello', [-54, -40], [-.22, -.12], [1.4, 1.2]),
    P('vuela', 1.5, [.1, .17], 'cabeza', [26, 10], [-.35, -.3], [2.3, 2.1], 34, 3),
    P('fuente', 1.6, [.17, .25], 'cuello', [40, 20], [-.15, 0], [2.1, 1.85], 34, 22),
    P('salon', 1.9, [.3, .8], 'cuerpo', [14, -2], [-.3, .1], [2.7, 3.3], 40, 26),
  ],
  // un duelo: siluetas contra el volcán, la cara, y la cabeza por la capucha y desde lo alto: de frente la tapa el chorro y la cara manchada parece una máscara
  // el brazo cortado: cae de rodillas gritando, se tapa el muñón, y el Bárbaro se ríe de él
  brazo: [
    P('tajo', .9, [.05, .25], 'cuello', [-40, -28], [.05, .1], [1.5, 1.35]),
    P('vuela', .9, [.45, .7], 'cabeza', [-30, -8], [-.3, -.2], [2.3, 2.1], 34, 16),
    P('rodillas', 1.6, [.35, .9], 'cuerpo', [-30, -16], [-.35, -.3], [2.4, 2.2], 38, 24),
    P('grito', 2.2, [.8, .8], 'cara', [-46, -26], [.1, 0], [1.4, 1.15], 34, 18),
    P('risa', 2.4, [1, 1], 'heroe', [64, 50], [-.3, -.25], [1.6, 1.35], 36, 26),
    P('final', 1.8, [.9, .9], 'dos', [-14, 6], [-.2, .05], [3.6, 3.5], 40, 26),
  ],
  duelista: [
    P('filo', .8, [.03, .05], 'cuello', [24, 18], [-.25, -.25], [2, 1.9], 34, 10),
    P('filo', 1, [.05, .08], 'cuello', [-52, -42], [-.08, 0], [1.3, 1.15]),
    P('vuela', 1.5, [.11, .17], 'cabeza', [62, 38], [.8, .6], [1.35, 1.3], 34, 12),
    P('fuente', 1.3, [.17, .26], 'cuello', [52, 34], [-.1, .05], [2.3, 2.1], 34, 22),
    P('rueda', 1.8, [.32, .78], 'cabeza', [-26, -12], [.08, .06], [2.7, 2.4], 38, 10),
  ],
};
export const plano = (quien, t) => { const S = SECUENCIAS[quien] || SECUENCIAS.orco; for (let i = 0; i < S.length; i++) { const p = S[i]; if (t < p.d) { const u = t / p.d; return { ...p, i, u, vel: p.v[0] + (p.v[1] - p.v[0]) * u * u }; } t -= p.d; } return null; };
