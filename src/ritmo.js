// Avisa cuando el equipo no llega: devuelve los cuadros por segundo tras dos ventanas seguidas de 1,5 s por debajo del listón, y si no, 0
export const creaRitmo = () => { let n = 0, s = 0, malo = 0; return (real, liston) => {
  n++; s += Math.min(real, .1); if (s < 1.5) return 0; // un parón suelto cuenta como un cuadro malo, no como un equipo lento
  const f = n / s; malo = f < liston ? malo + 1 : 0; n = s = 0; if (malo < 2) return 0; malo = 0; return f;
}; };
