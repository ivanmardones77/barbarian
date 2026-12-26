// Reglas del juego, sin dibujo ni sonido. Medidas en píxeles de una pantalla de 1920x1080; tiempos en segundos.
(function (raiz) {
  const E = .8, SUELO = 800, G = 2700, BRINCO = 1340, ANDA = 330, LAVA = 1090;
  const NIVEL = {
    largo: 9600,
    tramos: [[-400, 2300], [2570, 4350], [4640, 6500], [6780, 10200]],
    repisas: [[1450, 520, 560], [3150, 620, 550], [5250, 480, 570], [5850, 420, 390]], // x, ancho, y
malos: [], // salen de personajes.js
  };
  // Quién hay y dónde está: personajes.js, que escribe herramientas/estudio.py. En la ficha de un rival, `lanza` es que no pega: rayo a la altura del pecho y fuego por el suelo, en píxeles por segundo;
  // `vista`, a qué distancia te ve; `jefe`, que hay que vencerlo para ganar y solo se tambalea con golpes de dos.
  const FICHAS = {}, NOMBRES = {}, JUGADORES = [];
  function reparto(P) {
    for (const o of [FICHAS, NOMBRES]) for (const k in o) delete o[k]; JUGADORES.length = NIVEL.malos.length = 0;
    for (const [q, p] of Object.entries(P)) { FICHAS[q] = p.ficha; NOMBRES[q] = p.nombre; if (p.uso === 'jugador') JUGADORES.push(q); for (const [x, y] of p.sitios) NIVEL.malos.push([q, x, y]); }
    NIVEL.malos.sort((a, b) => !!FICHAS[a[0]].jefe - !!FICHAS[b[0]].jefe || a[1] - b[1]);
  }
  reparto(raiz.PERSONAJES);
  // A un jugador nuevo le bastan doce movimientos: los demás se hacen con el más parecido.
  const PARECIDO = { cruzado: 'tajo', vertical: 'tajo', contra: 'cruzado', sube: 'vertical', tajoanda: 'tajo', tajocorre: 'tajo', altochoca: 'alto', bajochoca: 'bajo', corre: 'anda', aterriza: 'agacha', reto: 'quieto', rabia: 'reto', guardia: 'reto', reto2: 'reto' };
  for (const q of JUGADORES) if (raiz.HOJAS[q]) for (const a in PARECIDO) raiz.HOJAS[q][a] ??= a.endsWith('choca') ? { ...raiz.HOJAS[q][PARECIDO[a]], f: raiz.HOJAS[q][PARECIDO[a]].f.slice(-1), ms: 420 } : raiz.HOJAS[q][PARECIDO[a]];
  const LARGO_TAJO = 420; // hasta dónde llega la espada desde el centro del cuerpo
  const DANO = { tajo: 1, tajoanda: 1, contra: 2, sube: 2, cruzado: 1, vertical: 2, tajocorre: 2 }; // contra y sube salen desde la guardia; sube también en el aire
  const CORRE = 700, AVANZA = { tajoanda: 'anda', tajocorre: 'corre' }, PIES = { anda: ANDA, corre: CORRE }; // tajos que ganan terreno hasta soltar el golpe
  const COMBO = { tajo: 'cruzado', tajoanda: 'cruzado', tajocorre: 'cruzado', cruzado: 'vertical' }; // J seguido: tres golpes
  const GESTOS = ['reto', 'rabia', 'guardia', 'reto2']; // K los va alternando
  const GUARDIA = { alto: 'golpe', altochoca: 'golpe', bajo: 'bajo', bajochoca: 'bajo' }; // cada guardia para un golpe del rival

  const msDe = (a, i) => (Array.isArray(a.ms) ? a.ms[i] : a.ms) / 1000;
  function orden(a) { // índices en el orden en que se ven
    const n = a.f.length, r = [...Array(n).keys()];
    return a.vaiven ? r.concat(r.slice(1, -1).reverse()) : r;
  }
  const dura = a => orden(a).reduce((s, i) => s + msDe(a, i), 0);
  function cuadro(a, t) {
    const o = orden(a); if (a.bucle) t %= dura(a);
    for (const i of o) { t -= msDe(a, i); if (t < 0) return i; }
    return o[o.length - 1];
  }

  function nuevo(hojas, azar = Math.random, quien = JUGADORES[0]) {
    const pj = (tipo, x, y, mira) => ({ tipo, x, y, vx: 0, vy: 0, mira, aire: false, vida: FICHAS[tipo].vida, anim: 'quieto', t: 0, golpeados: null, intocable: 0, vendido: 0, pide: 0, espera: .6 });
    const J = { hojas, azar, t: 0, fase: 'juega', yo: pj(quien, 260, SUELO, 1), malos: NIVEL.malos.map(([q, x, y]) => pj(q, x, y || SUELO, -1)), sucesos: [], tiros: [], bajas: 0, gestos: 0 };
    return J;
  }
  const hoja = (J, p) => J.hojas[p.tipo][p.anim];
  function pon(p, anim) { if (p.anim !== anim) { p.anim = anim; p.t = 0; } }
  function empieza(p, anim) { p.anim = anim; p.t = 0; p.golpeados = new Set(); }
  const ataca = p => p.anim in DANO;
  const acabada = (J, p) => p.t >= dura(hoja(J, p));
  const pega = (J, p) => { const a = hoja(J, p), i = cuadro(a, p.t); return a.pega && i >= a.pega[0] && i <= a.pega[1]; };

  function apoyo(p, y0) { // altura del suelo que hay bajo los pies al bajar de y0 a p.y; si no hay, null
    for (const [x, w, y] of NIVEL.repisas) if (p.x > x - 30 && p.x < x + w + 30 && y0 <= y + 1 && p.y >= y) return y;
    if (y0 <= SUELO + 1 && p.y >= SUELO && NIVEL.tramos.some(([a, b]) => p.x > a - 25 && p.x < b + 25)) return SUELO;
    return null;
  }
  function cae(p, dt) {
    const y0 = p.y;
    if (p.aire) { p.vy += G * dt; p.y += p.vy * dt; }
    const s = p.vy >= 0 ? apoyo({ x: p.x, y: p.y + (p.aire ? 0 : 1) }, y0) : null;
    if (s === null) { p.aire = true; return false; }
    const venia = p.aire; p.y = s; p.vy = 0; p.aire = false; return venia;
  }

  function hiere(J, a, b, dano) {
    b.vida -= dano; b.intocable = b === J.yo ? 1.1 : .12;
    const lado = Math.sign(b.x - a.x) || a.mira;
    J.sucesos.push({ q: 'golpe', de: a.tipo, a: b.tipo, x: b.x, y: b.y - 270 * E, lado, mata: b.vida <= 0 });
    if (b.vida <= 0) { b.vx = lado * 160; empieza(b, 'muere'); if (b !== J.yo) J.bajas++; }
    else if (!FICHAS[b.tipo].jefe || dano > 1) { b.vx = lado * 260; empieza(b, 'herido'); } // el jefe solo se tambalea con los contraataques
  }

  function choca(J, y, m) { // golpe parado: chispas, y el rival queda vendido un momento
    empieza(y, GUARDIA[y.anim] === 'bajo' ? 'bajochoca' : 'altochoca'); y.vx = -y.mira * 120;
    m.vx = y.mira * 200; empieza(m, 'herido'); m.vendido = 1.1;
    J.sucesos.push({ q: 'choca', x: y.x + y.mira * 90, y: y.y - (y.anim === 'bajochoca' ? 60 : 330) * E, lado: y.mira });
  }

  function paso(J, dt, k) { // k: izq, der, abajo, bloqueo mantenidos; salto, tajo, reto recién pulsados
    J.t += dt; J.sucesos.length = 0;
    const y = J.yo, muerto = y.vida <= 0, pies = { ...PIES, ...FICHAS[y.tipo] };
    y.t += dt; y.intocable -= dt;
    if (J.fase !== 'juega') k = {};
    const ocupado = (ataca(y) || [...GESTOS, 'herido', 'muere', 'altochoca', 'bajochoca'].includes(y.anim)) && !acabada(J, y);
    if (!muerto) {
      if (y.anim === 'herido' && ocupado) y.vx *= Math.pow(.02, dt);
      else {
        const d = (k.der ? 1 : 0) - (k.izq ? 1 : 0);
        if (d !== y.d) { if (d) { y.corre = d === y.toque && J.t - y.cuando < .3; y.toque = d; y.cuando = J.t; } else y.corre = false; y.d = d; } // dos toques al mismo lado: correr
        if (GESTOS.includes(y.anim) && ocupado && (d || k.salto || k.tajo || k.bloqueo)) y.t = 1e3; // el gesto se puede cortar
        const choque = y.anim.endsWith('choca'), libre = !ocupado || y.t >= 1e3 || (choque && y.t > .12); // tras parar se puede contestar enseguida
        if (k.tajo) y.pide = ataca(y) && ocupado ? .5 : .25;
        y.pide -= dt;
        const sigue = ocupado && !y.aire && COMBO[y.anim] && cuadro(hoja(J, y), y.t) > hoja(J, y).pega[1] + 1;
        if (sigue && y.pide > 0) { y.pide = 0; if (d) y.mira = d; empieza(y, COMBO[y.anim]); J.sucesos.push({ q: 'tajo', p: y }); }
        else if (libre && y.pide > 0) { const g = GUARDIA[y.anim]; y.pide = 0; if (d) y.mira = d; empieza(y, y.aire || g === 'bajo' || y.anim === 'agacha' ? 'sube' : g ? 'contra' : d ? (y.corre ? 'tajocorre' : 'tajoanda') : 'tajo'); J.sucesos.push({ q: 'tajo', p: y }); }
        else if (libre && k.reto && !y.aire) { empieza(y, GESTOS[J.gestos++ % GESTOS.length]); J.sucesos.push({ q: 'reto', p: y }); for (const m of J.malos) if (m.vida > 0 && Math.abs(m.x - y.x) < 1000 && m.anim !== 'golpe' && m.anim !== 'bajo') m.espera = 1.6; }
        const pegando = ataca(y) && !acabada(J, y), retando = GESTOS.includes(y.anim) && !acabada(J, y);
        if (k.salto && !y.aire && libre) { y.vy = -BRINCO; y.aire = true; if (!pegando) empieza(y, 'salto'); J.sucesos.push({ q: 'salto', p: y }); }
        const tierra = !y.aire && !pegando && !retando, cubre = k.bloqueo && tierra, abajo = k.abajo && tierra && !cubre, enchoque = y.anim.endsWith('choca') && !acabada(J, y);
        const quieto = (pegando && !y.aire && !AVANZA[y.anim]) || retando || cubre || abajo || enchoque;
        if (enchoque) y.vx *= Math.pow(.01, dt);
        else y.vx = quieto ? 0 : AVANZA[y.anim] && pegando ? (cuadro(hoja(J, y), y.t) < hoja(J, y).pega[0] ? y.mira * pies[AVANZA[y.anim]] : 0) : // clava los pies al soltar el golpe
          d * (y.corre ? pies.corre : pies.anda * (y.aire ? 1.25 : 1));
        if (d && !pegando && !retando && !enchoque) y.mira = d;
        if (!pegando && !retando && !enchoque) pon(y, cubre ? (k.abajo ? 'bajo' : 'alto') : abajo ? 'agacha' : !d && !y.aire && y.anim === 'aterriza' && !acabada(J, y) ? 'aterriza' : y.aire ? 'salto' : d ? (y.corre ? 'corre' : 'anda') : 'quieto');
      }
    } else y.vx *= Math.pow(.02, dt);
    y.x = Math.max(80, Math.min(NIVEL.largo, y.x + y.vx * dt));
    if (cae(y, dt)) { J.sucesos.push({ q: 'cae', p: y }); if (y.anim === 'salto') empieza(y, 'aterriza'); }
    if (y.y > LAVA && !muerto) {
      J.sucesos.push({ q: 'lava', x: y.x, y: LAVA }); y.vida -= 3;
      const t = NIVEL.tramos.filter(([a]) => a < y.x).pop();
      if (y.vida > 0) { y.x = Math.min(t[1] - 160, y.x); y.y = SUELO; y.vy = 0; y.aire = false; y.intocable = 2; pon(y, 'quieto'); }
      else { y.anim = 'muere'; y.t = 1e3; y.hundido = true; }
    }
    if (ataca(y) && pega(J, y)) for (const m of J.malos) {
      const dx = (m.x - y.x) * y.mira;
      if (m.vida > 0 && !y.golpeados.has(m) && dx > -60 && dx < LARGO_TAJO * E + FICHAS[m.tipo].cuerpo && Math.abs(m.y - y.y) < 210) { y.golpeados.add(m); hiere(J, y, m, DANO[y.anim] * (FICHAS[y.tipo].fuerza || 1)); }
    }
    for (const m of J.malos) malo(J, m, dt);
    J.tiros = J.tiros.filter(t => vuela(J, t, dt));
    if (J.fase === 'juega' && y.vida <= 0) { J.fase = 'muerto'; J.fin = J.t; }
    if (J.fase === 'juega' && J.malos.every(m => !FICHAS[m.tipo].jefe || m.vida <= 0)) { J.fase = 'gana'; J.fin = J.t; }
  }

  const ALTO_RAYO = 230;
  function vuela(J, t, dt) { // devuelve si el hechizo sigue vivo
    const y = J.yo, f = FICHAS[t.de.tipo], v = f.lanza[t.q]; t.t += dt; t.x += t.mira * v * dt;
    const pisa = NIVEL.repisas.some(([x, w, ry]) => ry === t.suelo && t.x > x && t.x < x + w) || (t.suelo === SUELO && NIVEL.tramos.some(([a, b]) => t.x > a && t.x < b));
    if (t.t * v > 1500 || (t.q === 'bajo' && !pisa)) return false; // el fuego no cruza los fosos
    const alcanza = t.q === 'golpe' ? y.y > t.y && y.y - 340 < t.y && !(y.anim === 'agacha' && y.t > .06) : Math.abs(y.y - t.suelo) < 60;
    if (y.vida <= 0 || y.intocable > 0 || Math.abs(t.x - y.x) > 60 || !alcanza) return true;
    if (GUARDIA[y.anim] === t.q && y.t > .06 && y.mira === -t.mira) { empieza(y, t.q === 'bajo' ? 'bajochoca' : 'altochoca'); y.vx = t.mira * 120; J.sucesos.push({ q: 'choca', x: y.x + y.mira * 90, y: y.y - (t.q === 'bajo' ? 60 : 330) * E, lado: y.mira }); }
    else hiere(J, { x: t.x - t.mira * 100, mira: t.mira, tipo: t.de.tipo }, y, f.dano);
    return false;
  }

  function malo(J, m, dt) {
    const f = FICHAS[m.tipo], y = J.yo, dx = y.x - m.x;
    m.t += dt; m.intocable -= dt; m.vendido -= dt;
    if (m.vida <= 0) { m.vx *= Math.pow(.02, dt); m.x += m.vx * dt; return; }
    if (Math.abs(dx) > 1500) return;
    if (m.anim === 'herido' && !acabada(J, m)) m.vx *= Math.pow(.02, dt);
    else if (m.vendido > 0) { m.vx = 0; pon(m, 'quieto'); }
    else if ((m.anim === 'golpe' || m.anim === 'bajo') && !acabada(J, m)) {
      m.vx = 0;
      if (f.lanza) {
        if (pega(J, m) && !m.golpeados.size) { m.golpeados.add(m); const t = { q: m.anim, x: m.x + m.mira * 110, y: m.y - (m.anim === 'golpe' ? ALTO_RAYO : 0), suelo: m.y, mira: m.mira, t: 0, de: m }; J.tiros.push(t); J.sucesos.push({ q: 'lanza', p: t }); }
      } else if (pega(J, m) && !m.golpeados.has(y)) {
        const d = dx * m.mira;
        if (y.vida > 0 && y.intocable <= 0 && d > -50 && d < f.alcance + 60 && y.y > m.y - 190 && y.y < m.y + 150 && !(m.anim === 'golpe' && y.anim === 'agacha' && y.t > .06)) {
          m.golpeados.add(y);
          if (GUARDIA[y.anim] === m.anim && y.t > .06 && y.mira === -m.mira) choca(J, y, m); else hiere(J, m, y, f.dano);
        }
      }
    } else {
      m.mira = Math.sign(dx) || 1; m.espera -= dt;
      const mismo = Math.abs(y.y - m.y) < 200 && y.vida > 0;
      if (Math.abs(dx) < f.alcance && mismo) { m.vx = 0; if (m.espera <= 0) { empieza(m, J.azar() < f.bajo ? 'bajo' : 'golpe'); m.espera = f.espera[0] + J.azar() * (f.espera[1] - f.espera[0]); J.sucesos.push({ q: 'amaga', p: m }); } else pon(m, 'quieto'); }
      else if (mismo && m.espera < 1.2 && Math.abs(dx) < (f.vista || 1100)) { m.vx = m.mira * f.anda; pon(m, 'anda'); }
      else { m.vx = 0; pon(m, 'quieto'); }
      for (const o of J.malos) if (o !== m && o.vida > 0 && o.y === m.y && (o.x - m.x) * m.mira > 0 && Math.abs(o.x - m.x) < 170 && m.anim === 'anda') { m.vx = 0; pon(m, 'quieto'); } // no se amontonan
    }
    const r = NIVEL.repisas.find(([x, w, ry]) => ry === m.y && m.x > x - 60 && m.x < x + w + 60), t = r ? [r[0], r[0] + r[1]] : NIVEL.tramos.find(([a, b]) => m.x > a - 60 && m.x < b + 60);
    m.x = Math.max(t[0] + 40, Math.min(t[1] - 40, m.x + m.vx * dt)); // no se tiran solos a la lava
  }

  raiz.REGLAS = { E, SUELO, LAVA, NIVEL, FICHAS, NOMBRES, JUGADORES, reparto, nuevo, paso, cuadro, dura };
})(typeof window === 'undefined' ? globalThis : window);
