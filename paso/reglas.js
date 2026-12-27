// Reglas del juego, sin dibujo ni sonido. Medidas en píxeles de una pantalla de 1920x1080; tiempos en segundos.
(function (raiz) {
  const E = .8, SUELO = 800, G = 2700, BRINCO = 1340, ANDA = 330, LAVA = 1090;
  const NIVEL = { ...raiz.NIVEL, malos: [] }; // el mapa sale de nivel.js; los malos, de personajes.js
  const R = NIVEL.relieve;
  function piso(x) { // altura del suelo en x, con las cuestas redondeadas
    let i = R.findIndex(p => p[0] > x); if (i < 1) return i ? R[R.length - 1][1] : R[0][1];
    const [a, ya] = R[i - 1], [b, yb] = R[i], f = (x - a) / (b - a); return ya + (yb - ya) * f * f * (3 - 2 * f);
  }
  const tramo = (x, m = 0) => NIVEL.tramos.find(([a, b]) => x > a - m && x < b + m);
  // lo que hay en el puente, detrás de los personajes. Los braseros se rompen si el juego tiene botín
  NIVEL.adornos = NIVEL.tramos.flatMap(([a, b]) => { const r = []; for (let x = a + 520; x < b - 150; x += 620) r.push(x); return r; }).filter(x => !NIVEL.repisas.some(([a, w]) => x > a - 130 && x < a + w + 130) && Math.abs(piso(x - 90) - piso(x + 90)) < 70).map((x, i) => [x, ['estandarte2', 'brasero', 'columna'][i % 3]]);
  // Modos y acciones: jugada.js, que también escribe herramientas/estudio.py. Lo que no esté ahí, el juego no lo hace.
  const { modos: MODOS = {}, acciones: ACCIONES = [] } = raiz.JUGADA || {};
  // Quién hay y dónde está: personajes.js, que escribe herramientas/estudio.py. En la ficha de un rival, `lanza` es que no pega: rayo a la altura del pecho y fuego por el suelo, en píxeles por segundo;
  // `vista`, a qué distancia te ve; `jefe`, que hay que vencerlo para ganar; `capitan`, jefe de medio camino. Los dos solo se tambalean con golpes de dos y son los únicos que sueltan maná.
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
  for (const q of JUGADORES) if (raiz.HOJAS[q]) for (const a of ACCIONES) raiz.HOJAS[q][a.anim] ??= raiz.HOJAS[q][a.mientras]; // hasta que llegue su vídeo
  const MANA = 10, MANA_SOLO = .2, COGE = { vida: 2, mana: 3 }; // el maná solo vuelve por sí mismo si no hay botín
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

  const pj = (tipo, x, y, mira) => ({ tipo, x, y, vx: 0, vy: 0, mira, aire: false, vida: FICHAS[tipo].vida, anim: 'quieto', t: 0, golpeados: null, accion: null, intocable: 0, vendido: 0, pide: 0, espera: .6 });
  function nuevo(hojas, azar = Math.random, quien = JUGADORES[0]) {
    const J = { hojas, azar, t: 0, fase: 'juega', yo: pj(quien, 260, SUELO, 1), malos: NIVEL.malos.map(([q, x, y]) => ({ ...pj(q, x, y || piso(x), -1), puesto: x, fijo: !!y })), sucesos: [], tiros: [], bajas: 0, gestos: 0,
      modos: MODOS, acciones: ACCIONES, botin: [], salidas: 0, sale: 2, braseros: MODOS.botin?.braseros ? NIVEL.adornos.filter(a => a[1] === 'brasero').map(([x]) => ({ x, roto: false })) : [] };
    for (const m of J.malos) if (!manda(FICHAS[m.tipo])) m.vida *= curva(J, m.x, 'aguante');
    Object.assign(J.yo, { mana: MANA * .6, furia: 0, porFuria: 1, quiere: null, queda: 0 });
    return J;
  }
  const manda = f => f.jefe || f.capitan;
  // Curva de dificultad (modo `reto`): va de 1, al empezar el puente, a lo que diga el modo, al final
  const curva = (J, x, k) => J.modos.reto ? 1 + (J.modos.reto[k] - 1) * Math.max(0, Math.min(1, x / NIVEL.largo)) : 1;
  const AVISO = .45; // por muy deprisa que ataquen, siempre se les ve venir este tiempo
  const amago = a => a.f.slice(0, a.pega?.[0] || 0).reduce((s, _, i) => s + msDe(a, i), 0);
  const fic = p => p.raso || FICHAS[p.tipo]; // los de las oleadas llevan la suya, más floja
  const hoja = (J, p) => J.hojas[p.tipo][p.anim];
  function pon(p, anim) { if (p.anim !== anim) { p.anim = anim; p.t = 0; p.accion = null; } }
  function empieza(p, anim, accion = null) { p.anim = anim; p.t = 0; p.golpeados = new Set(); p.accion = accion; }
  const ataca = p => p.anim in DANO || !!p.accion;
  const acabada = (J, p) => p.t >= dura(hoja(J, p));
  const pega = (J, p) => { const a = hoja(J, p), i = cuadro(a, p.t); return a.pega && i >= a.pega[0] && i <= a.pega[1]; };

  function apoyo(p, y0) { // altura del suelo que hay bajo los pies al bajar de y0 a p.y; si no hay, null
    for (const [x, w, y] of NIVEL.repisas) if (p.x > x - 30 && p.x < x + w + 30 && y0 <= y + 1 && p.y >= y) return y;
    const t = tramo(p.x, 25), y = piso(p.x); return t && p.y >= y && y0 <= y + (p.x < t[0] + 60 || p.x > t[1] - 60 ? 12 : 50) ? y : null; // en el canto de un foso no se perdona
  }
  function cae(p, dt) {
    if (!p.aire && tramo(p.x, 25) && Math.abs(piso(p.x) - p.y) < 26) { p.y = piso(p.x); p.vy = 0; return false; } // las cuestas se andan
    const y0 = p.y;
    if (p.aire) { p.vy += G * dt; p.y += p.vy * dt; }
    const s = p.vy >= 0 ? apoyo({ x: p.x, y: p.y + (p.aire ? 0 : 1) }, y0) : null;
    if (s === null) { p.aire = true; return false; }
    const venia = p.aire; p.y = s; p.vy = 0; p.aire = false; return venia;
  }
  const pared = (p, d) => d && tramo(p.x + d * 24) && piso(p.x + d * 24) < p.y - 46; // un escalón: hay que saltarlo

  function hiere(J, a, b, dano, empuja = 1) {
    const G = J.modos.golpes, mio = b !== J.yo; let fuerte = dano > 1, critico = false;
    if (G) { dano *= 1 + G.rango * (2 * J.azar() - 1); if (mio && J.azar() < G.critico) { critico = fuerte = true; dano *= G.veces; } } // como en El descenso: un margen y, a veces, un crítico
    if (b.raso) dano = Math.max(dano, b.vida); // la oleada cae siempre de un golpe
    b.vida -= dano; b.intocable = mio ? .12 : 1.1;
    const lado = Math.sign(b.x - a.x) || a.mira;
    J.sucesos.push({ q: 'golpe', p: b, por: a, de: a.tipo, a: b.tipo, x: b.x, y: b.y - 270 * E, lado, dano, critico, mata: b.vida <= 0 });
    const lanzado = J.modos.reto && mio && (b.anim === 'golpe' || b.anim === 'bajo') && !acabada(J, b); // en pleno ataque, un golpe flojo no lo corta
    if (b.vida <= 0) { b.vx = lado * 160 * empuja; empieza(b, 'muere'); if (mio) { J.bajas++; suelta(J, b); } }
    else if (fuerte || !manda(fic(b)) && !lanzado) { b.vx = lado * 260 * empuja; empieza(b, 'herido'); } // los jefes solo se tambalean con los golpes fuertes
  }

  // ---------- botín ----------
  function cosa(J, q, x, suelo) { J.botin.push({ q, x, y: suelo - 170, vy: -520, suelo, t: 0 }); }
  function suelta(J, m) {
    const B = J.modos.botin; if (!B || fic(m).jefe) return;
    if (fic(m).capitan) { for (const [i, q] of ['vida', 'mana', 'mana', 'mana', 'vida'].entries()) cosa(J, q, m.x + (i - 2) * 90, m.y); return; }
    const r = J.azar(); if (r < B.vida + B.mana) cosa(J, r < B.vida ? 'vida' : 'mana', m.x, m.y);
  }
  function rompe(J, x0, x1, y) { // braseros entre x0 y x1
    for (const b of J.braseros) if (!b.roto && b.x > x0 && b.x < x1 && Math.abs(y - piso(b.x)) < 210) { b.roto = true; J.sucesos.push({ q: 'rompe', x: b.x, y: piso(b.x) - 200 }); if (J.azar() < .5) cosa(J, 'vida', b.x, piso(b.x)); else if (J.modos.botin.mana) cosa(J, 'mana', b.x, piso(b.x)); }
  }
  function recoge(J, dt) {
    const y = J.yo;
    J.botin = J.botin.filter(c => {
      c.t += dt; c.vy += G * .6 * dt; c.y = Math.min(c.suelo, c.y + c.vy * dt);
      if (y.vida <= 0 || c.t < .25 || Math.abs(c.x - y.x) > 75 || Math.abs(c.y - y.y) > 170) return c.t < 10;
      if (c.q === 'vida') y.vida = Math.min(FICHAS[y.tipo].vida, y.vida + COGE.vida); else y.mana = Math.min(MANA, y.mana + COGE.mana);
      J.sucesos.push({ q: 'coge', que: c.q, x: c.x, y: c.y - 60, cuanto: COGE[c.q] }); return false;
    });
  }

  // ---------- oleadas ----------
  function oleada(J) {
    const O = J.modos.oleadas, y = J.yo; if (!O || !FICHAS[O.quien]) return;
    J.malos = J.malos.filter(m => !m.raso || Math.abs(m.x - y.x) < 1600 && !(m.vida <= 0 && m.t > 6));
    if (J.fase !== 'juega' || J.t < J.sale || J.salidas >= O.tope + O.total * y.x / NIVEL.largo) return; // salen al avanzar: quedarse quieto no da botín sin fin
    const lejos = Math.min(1, y.x / NIVEL.largo), tope = J.modos.reto ? Math.ceil(O.tope * (.5 + .6 * lejos)) : O.tope; J.sale = J.t + O.cada * (.6 + .8 * J.azar());
    if (J.malos.filter(m => m.raso && m.vida > 0).length >= Math.min(O.tope, tope) || J.malos.some(m => manda(fic(m)) && m.vida > 0 && Math.abs(m.x - y.x) < (fic(m).jefe ? 1500 : 800))) return;
    const [a, b] = tramo(y.x) || [0, 0], lados = [y.x + 1320, y.x - 1000].filter(x => x > a + 60 && x < b - 60); if (!lados.length) return; // siempre fuera de la pantalla y en su mismo trozo de puente
    const vistos = J.modos.reto && J.azar() < lejos * .6 ? [...new Set(NIVEL.malos.filter(([q, mx]) => mx < y.x && !manda(FICHAS[q]) && !FICHAS[q].lanza).map(([q]) => q))] : []; // más adelante se apuntan los que ya se han visto
    const x = lados[J.azar() * lados.length | 0], quien = vistos[J.azar() * vistos.length | 0] || O.quien, f = FICHAS[quien];
    J.malos.unshift({ ...pj(quien, x, piso(x), Math.sign(y.x - x)), vida: 1, espera: 0, raso: { ...f, vida: 1, anda: f.anda * O.prisa, vista: 1600, jefe: false, capitan: false } }); J.salidas++;
  }

  // ---------- acciones del jugador ----------
  const fuerza = (y, d) => d * (FICHAS[y.tipo].fuerza || 1) * (y.furia > 0 ? y.porFuria : 1);
  function actua(J, y) { // en el fotograma que pega: el golpe va con los tajos; el resto, una sola vez
    const a = y.accion; if (!a || a.clase === 'golpe' || y.golpeados.size || !(pega(J, y) || !hoja(J, y).pega)) return;
    y.golpeados.add(a);
    if (a.clase === 'animo') { y.furia = a.segundos; y.porFuria = a.dano; J.sucesos.push({ q: 'furia', p: y }); }
    if (a.clase === 'tiro') { const t = { q: 'golpe', x: y.x + y.mira * 120, y: y.y - 330, suelo: y.y, mira: y.mira, t: 0, de: y, accion: a, dano: fuerza(y, a.dano), dados: new Set() }; J.tiros.push(t); J.sucesos.push({ q: 'lanza', p: t }); }
    if (a.clase === 'zona') {
      J.sucesos.push({ q: 'zona', x: y.x, y: y.y, alcance: a.alcance }); rompe(J, y.x - a.alcance, y.x + a.alcance, y.y);
      for (const m of J.malos) if (m.vida > 0 && Math.abs(m.x - y.x) < a.alcance && Math.abs(m.y - y.y) < 210) hiere(J, y, m, fuerza(y, a.dano), 2);
    }
  }
  function mio(J, t, dt) { // un hechizo del jugador, volando
    const v = t.accion.velocidad; t.t += dt; t.x += t.mira * v * dt; rompe(J, t.x - 50, t.x + 50, t.suelo);
    for (const m of J.malos) if (m.vida > 0 && !t.dados.has(m) && Math.abs(m.x - t.x) < 50 + fic(m).cuerpo && Math.abs(m.y - t.suelo) < 210) { t.dados.add(m); hiere(J, { x: t.x - t.mira * 100, mira: t.mira, tipo: t.de.tipo, accion: t.accion }, m, t.dano); if (!t.accion.atraviesa) return false; }
    return t.t * v < 1500 && !(tramo(t.x) && piso(t.x) < t.y);
  }

  function choca(J, y, m) { // golpe parado: chispas, y el rival queda vendido un momento
    empieza(y, GUARDIA[y.anim] === 'bajo' ? 'bajochoca' : 'altochoca'); y.vx = -y.mira * 120;
    m.vx = y.mira * 200; empieza(m, 'herido'); m.vendido = 1.1;
    J.sucesos.push({ q: 'choca', x: y.x + y.mira * 90, y: y.y - (y.anim === 'bajochoca' ? 60 : 330) * E, lado: y.mira });
  }

  function paso(J, dt, k) { // k: izq, der, abajo, bloqueo mantenidos; salto, tajo, reto y a0..a3 (las acciones) recién pulsados
    J.t += dt; J.sucesos.length = 0;
    const y = J.yo, muerto = y.vida <= 0, pies = { ...PIES, ...FICHAS[y.tipo] };
    y.t += dt; y.intocable -= dt; y.furia -= dt; y.queda -= dt; y.mana = Math.min(MANA, y.mana + (J.modos.botin ? 0 : MANA_SOLO) * dt);
    if (J.fase !== 'juega') k = {};
    const ocupado = (ataca(y) || [...GESTOS, 'herido', 'muere', 'altochoca', 'bajochoca'].includes(y.anim)) && !acabada(J, y);
    if (!muerto) {
      if (y.anim === 'herido' && ocupado) y.vx *= Math.pow(.02, dt);
      else {
        const d = (k.der ? 1 : 0) - (k.izq ? 1 : 0);
        if (d !== y.d) { if (d) { y.corre = d === y.toque && J.t - y.cuando < .35; y.toque = d; } else { y.corre = false; y.cuando = J.t; } y.d = d; } // dos toques al mismo lado: correr. Se cuenta desde que se suelta, que con el dedo se tarda más
        if (GESTOS.includes(y.anim) && ocupado && (d || k.salto || k.tajo || k.bloqueo)) y.t = 1e3; // el gesto se puede cortar
        const choque = y.anim.endsWith('choca'), libre = !ocupado || y.t >= 1e3 || (choque && y.t > .12); // tras parar se puede contestar enseguida
        if (k.tajo) y.pide = ataca(y) && ocupado ? .5 : .25;
        y.pide -= dt;
        const pedida = J.acciones.find((_, i) => k['a' + i]); if (pedida) { y.quiere = pedida; y.queda = .3; }
        const sigue = ocupado && !y.aire && COMBO[y.anim] && cuadro(hoja(J, y), y.t) > hoja(J, y).pega[1] + 1;
        if (sigue && y.pide > 0) { y.pide = 0; if (d) y.mira = d; empieza(y, COMBO[y.anim]); J.sucesos.push({ q: 'tajo', p: y }); }
        else if (libre && y.pide > 0) { const g = GUARDIA[y.anim]; y.pide = 0; if (d) y.mira = d; empieza(y, y.aire || g === 'bajo' || y.anim === 'agacha' ? 'sube' : g ? 'contra' : d ? (y.corre ? 'tajocorre' : 'tajoanda') : 'tajo'); J.sucesos.push({ q: 'tajo', p: y }); }
        else if (libre && y.queda > 0 && (!y.aire || y.quiere.clase === 'golpe')) {
          const a = y.quiere; y.queda = 0; if (d) y.mira = d;
          if (y.mana < a.mana) J.sucesos.push({ q: 'sinmana', p: y }); else { y.mana -= a.mana; empieza(y, a.anim, a); J.sucesos.push({ q: a.clase === 'golpe' ? 'tajo' : 'conjura', p: y }); }
        }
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
    if (!pared(y, Math.sign(y.vx))) y.x = Math.max(80, Math.min(NIVEL.largo, y.x + y.vx * dt));
    const cierra = J.modos.reto && !muerto && J.malos.find(m => m.vida > 0 && fic(m).capitan && m.puesto > y.x - 900 && m.puesto < y.x + 700); // un jefe de medio camino no se salta corriendo
    if (cierra && y.x > cierra.puesto + 420) { y.x = cierra.puesto + 420; if (!(J.avisa > J.t)) { J.avisa = J.t + 3; J.sucesos.push({ q: 'cierra', p: cierra, x: y.x, y: y.y }); } }
    if (cae(y, dt)) { J.sucesos.push({ q: 'cae', p: y }); if (y.anim === 'salto') empieza(y, 'aterriza'); }
    if (y.y > LAVA && !muerto) {
      J.sucesos.push({ q: 'lava', x: y.x, y: LAVA }); y.vida -= 3;
      const t = NIVEL.tramos.filter(([a]) => a < y.x).pop();
      if (y.vida > 0) { y.x = Math.min(t[1] - 160, y.x); y.y = piso(y.x); y.vy = 0; y.aire = false; y.intocable = 2; pon(y, 'quieto'); }
      else { y.anim = 'muere'; y.t = 1e3; y.hundido = true; }
    }
    if (!muerto && y.accion) actua(J, y);
    if (ataca(y) && pega(J, y) && (!y.accion || y.accion.clase === 'golpe')) {
      const largo = y.accion ? y.accion.alcance : LARGO_TAJO * E, dano = fuerza(y, y.accion ? y.accion.dano : DANO[y.anim]);
      for (const m of J.malos) {
        const dx = (m.x - y.x) * y.mira;
        if (m.vida > 0 && !y.golpeados.has(m) && dx > -60 && dx < largo + fic(m).cuerpo && Math.abs(m.y - y.y) < 210) { y.golpeados.add(m); hiere(J, y, m, dano, y.accion?.empuja); }
      }
      rompe(J, y.x - (y.mira > 0 ? 60 : largo + 40), y.x + (y.mira > 0 ? largo + 40 : 60), y.y);
    }
    oleada(J); recoge(J, dt);
    for (const m of J.malos) malo(J, m, dt);
    J.tiros = J.tiros.filter(t => (t.accion ? mio : vuela)(J, t, dt));
    if (J.fase === 'juega' && y.vida <= 0) { J.fase = 'muerto'; J.fin = J.t; }
    if (J.fase === 'juega' && J.malos.every(m => !fic(m).jefe || m.vida <= 0)) { J.fase = 'gana'; J.fin = J.t; }
  }

  const ALTO_RAYO = 230;
  function vuela(J, t, dt) { // devuelve si el hechizo sigue vivo
    const y = J.yo, f = FICHAS[t.de.tipo], v = f.lanza[t.q]; t.t += dt; t.x += t.mira * v * dt;
    if (t.q === 'bajo' && !t.de.fijo && tramo(t.x) && Math.abs(piso(t.x) - t.suelo) < 40) t.y = t.suelo = piso(t.x); // el fuego sube y baja las cuestas
    const pisa = t.de.fijo ? NIVEL.repisas.some(([x, w, ry]) => ry === t.suelo && t.x > x && t.x < x + w) : tramo(t.x) && t.suelo === piso(t.x);
    if (t.t * v > 1500 || (t.q === 'bajo' ? !pisa : tramo(t.x) && piso(t.x) < t.y)) return false; // no cruza los fosos ni los escalones
    const alcanza = t.q === 'golpe' ? y.y > t.y && y.y - 340 < t.y && !(y.anim === 'agacha' && y.t > .06) : Math.abs(y.y - t.suelo) < 60;
    if (y.vida <= 0 || y.intocable > 0 || Math.abs(t.x - y.x) > 60 || !alcanza) return true;
    if (GUARDIA[y.anim] === t.q && y.t > .06 && y.mira === -t.mira) { empieza(y, t.q === 'bajo' ? 'bajochoca' : 'altochoca'); y.vx = t.mira * 120; J.sucesos.push({ q: 'choca', x: y.x + y.mira * 90, y: y.y - (t.q === 'bajo' ? 60 : 330) * E, lado: y.mira }); }
    else hiere(J, { x: t.x - t.mira * 100, mira: t.mira, tipo: t.de.tipo }, y, f.dano);
    return false;
  }

  function malo(J, m, dt) {
    const f = fic(m), y = J.yo, dx = y.x - m.x, C = J.modos.reto, pegando = m.anim === 'golpe' || m.anim === 'bajo', prisa = curva(J, m.x, 'ritmo'), embiste = C && !f.lanza ? C.embiste * Math.min(1, .3 + m.x / NIVEL.largo) : 0;
    m.t += dt * (C && pegando ? Math.min(prisa, amago(hoja(J, m)) / AVISO) : 1); m.intocable -= dt; m.vendido -= dt;
    if (m.vida <= 0) { m.vx *= Math.pow(.02, dt); m.x += m.vx * dt; if (!m.fijo && tramo(m.x)) m.y = piso(m.x); return; }
    if (Math.abs(dx) > 1500) return;
    if (m.anim === 'herido' && !acabada(J, m)) m.vx *= Math.pow(.02, dt);
    else if (m.vendido > 0) { m.vx = 0; pon(m, 'quieto'); }
    else if (pegando && !acabada(J, m)) {
      m.vx = embiste && Math.abs(dx) > 190 && cuadro(hoja(J, m), m.t) < hoja(J, m).pega[0] ? m.mira * embiste * 1.6 : 0; // se echa encima mientras levanta el arma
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
      m.mira = Math.sign(dx) || 1; m.espera -= dt * prisa * (C && ataca(y) ? 1.6 : 1); // aprovechan mientras das tajos: machacar el botón se paga
      const mismo = Math.abs(y.y - m.y) < 200 && y.vida > 0;
      if (Math.abs(dx) < f.alcance + (m.espera <= 0 ? embiste : 0) && mismo) { m.vx = 0; if (m.espera <= 0) { empieza(m, J.azar() < f.bajo ? 'bajo' : 'golpe'); m.espera = f.espera[0] + J.azar() * (f.espera[1] - f.espera[0]); J.sucesos.push({ q: 'amaga', p: m }); } else pon(m, 'quieto'); }
      else if (mismo && m.espera < 1.2 && Math.abs(dx) < (f.vista || 1100)) { m.vx = m.mira * f.anda; pon(m, 'anda'); }
      else { m.vx = 0; pon(m, 'quieto'); }
      for (const o of J.malos) if (o !== m && o.vida > 0 && Math.abs(o.y - m.y) < 100 && (o.x - m.x) * m.mira > 0 && Math.abs(o.x - m.x) < 170 && m.anim === 'anda') { m.vx = 0; pon(m, 'quieto'); } // no se amontonan
    }
    const r = m.fijo && NIVEL.repisas.find(([x, w, ry]) => ry === m.y && m.x > x - 60 && m.x < x + w + 60), t = r ? [r[0], r[0] + r[1]] : tramo(m.x, 60);
    m.x = Math.max(t[0] + 40, Math.min(t[1] - 40, m.x + m.vx * dt)); // no se tiran solos a la lava
    if (!m.fijo) { const s = piso(m.x) - m.y; m.y += Math.sign(s) * Math.min(Math.abs(s), 800 * dt); } // cuestas y escalones: trepan
  }

  raiz.REGLAS = { MANA, piso, tramo, E, SUELO, LAVA, NIVEL, FICHAS, NOMBRES, JUGADORES, reparto, nuevo, paso, cuadro, dura, amago };
})(typeof window === 'undefined' ? globalThis : window);
