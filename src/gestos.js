// La espada con el dedo: hacia abajo, alto; de lado, medio; hacia arriba, bajo; en círculo, giro. Dedo quieto, guardia; toque corto, desvío. `node src/gestos.test.js`
export const CORTO = 26, QUIETO = 110, SUELTA = 420; // px que separan un trazo de un temblor; ms para levantar la guardia; ms a los que el tajo sale aunque el dedo siga en la pantalla
export function interpreta(pts) { // [[x, y], …] en píxeles, y hacia abajo
  const t = [pts[0]]; for (const p of pts) { const u = t.at(-1); if (Math.hypot(p[0] - u[0], p[1] - u[1]) >= 9) t.push(p); } // sin el temblor del dedo
  const [a, b] = [t[0], t.at(-1)], lejos = Math.max(...t.map(p => Math.hypot(p[0] - a[0], p[1] - a[1]))); if (lejos < CORTO) return null;
  let vuelta = 0; for (let i = 2; i < t.length; i++) { const u = Math.atan2(t[i - 1][1] - t[i - 2][1], t[i - 1][0] - t[i - 2][0]), v = Math.atan2(t[i][1] - t[i - 1][1], t[i][0] - t[i - 1][0]); vuelta += Math.atan2(Math.sin(v - u), Math.cos(v - u)); }
  if (Math.abs(vuelta) > 3.6) return 'giro';
  const x = Math.abs(b[0] - a[0]), y = b[1] - a[1]; return Math.abs(y) < x * .7 ? 'medio' : y > 0 ? 'alto' : 'bajo'; // la diagonal cuenta como tajo de arriba o de abajo
}
// zona: elemento que recibe el dedo, con un <polyline> dentro. pide(golpe), guardia(sí/no), trabados(): en el forcejeo empuja al tocar, sin esperar al trazo
export function gestos(zona, { pide, guardia, trabados }) {
  const raya = zona.querySelector('polyline'); let id = null, pts, hasta, reloj, cubre;
  const cierra = () => { clearTimeout(reloj); clearTimeout(hasta); id = null; if (cubre) guardia(cubre = false); }, pinta = g => { raya.setAttribute('points', pts.map(p => p.join()).join(' ')); raya.setAttribute('class', g || ''); };
  const tajo = () => { const g = interpreta(pts); if (g) { pide(g); pinta('sale'); } cierra(); return g; };
  zona.addEventListener('pointerdown', e => { if (id !== null) return; e.preventDefault(); id = e.pointerId; try { zona.setPointerCapture(id); } catch {} pts = [[e.clientX, e.clientY]]; pinta(); if (trabados()) { pide('medio'); return cierra(); } reloj = setTimeout(() => { guardia(cubre = true); pide('desvio'); }, QUIETO); });
  zona.addEventListener('pointermove', e => {
    if (e.pointerId !== id) return; for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) pts.push([q.clientX, q.clientY]);
    const [x, y] = pts.at(-1), d = Math.hypot(x - pts[0][0], y - pts[0][1]); if (d > 12) clearTimeout(reloj);
    if (cubre && d < CORTO) return; /* en guardia el dedo puede temblar */ if (cubre) guardia(cubre = false); pinta(); if (d >= CORTO) hasta ??= setTimeout(() => { hasta = null; if (id !== null) tajo(); }, SUELTA);
  });
  zona.addEventListener('pointerup', e => { if (e.pointerId !== id) return; const cubria = cubre; if (!tajo() && !cubria) pide('desvio'); hasta = null; });
  for (const ev of ['pointercancel', 'lostpointercapture']) zona.addEventListener(ev, e => { if (e.pointerId === id) { cierra(); hasta = null; } });
}
