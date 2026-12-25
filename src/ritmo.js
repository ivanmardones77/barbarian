// Avisa cuando el equipo no llega: devuelve los cuadros por segundo tras dos ventanas seguidas de 1,5 s por debajo del listón, y si no, 0
export const creaRitmo = () => { let n = 0, s = 0, malo = 0; return (real, liston) => {
  n++; s += Math.min(real, .1); if (s < 1.5) return 0; // un parón suelto cuenta como un cuadro malo, no como un equipo lento
  const f = n / s; malo = f < liston ? malo + 1 : 0; n = s = 0; if (malo < 2) return 0; malo = 0; return f;
}; };
// Tamaño de la imagen en modo ligero: baja de 1 a .9 y .8, y si un escalón no se nota es que el freno no es la gráfica, así que devuelve la nitidez y para
export const creaEscala = () => { let antes = 0, tope = false; return (px, fps) => {
  if (tope) return px; if (antes && fps < antes * 1.04) { tope = true; return Math.min(1, +(px + .1).toFixed(1)); }
  if (px <= .8) { tope = true; return px; } antes = fps; return +(px - .1).toFixed(1);
}; };
