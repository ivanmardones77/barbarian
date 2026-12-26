// Reglas del duelo, sin gráficos: se prueban con `node src/combate.test.js`.
// Cadencia de duelo pedida por Ivan el 26/12/2026 (antes .21/.16/.13 de anuncio): no cambiarla sin preguntarle.
export const VIDA = 6;
export const GOLPES = {
  alto: { anuncio: .36, paso: .09, recup: .52, dano: 2 },
  medio: { anuncio: .28, paso: .08, recup: .42, dano: 1 },
  bajo: { anuncio: .25, paso: .07, recup: .38, dano: 1 },
  giro: { anuncio: .66, paso: .10, recup: .80, dano: 2 }, // el molinete: a la distancia justa se lleva la cabeza; se ve venir, se esquiva agachado y deja vendido
};
export const PATADA = { contacto: .12, total: .34, alcance: 1.25, empuje: .85 };
export const RODAR = { total: .9, vel: 2.1 };
export const LIMITE = 3.4, ALCANCE = [.4, 1.95], CUELLO = [1.05, 1.35], TAJO = [1, 1.5];
export const CHOCAN = .15; // si al rival le falta menos que esto para pegar, los aceros se encuentran a medio camino
export const DESVIO = .18, ABIERTO = 1.1, CONTRA = 3; // bloquear justo antes del golpe lo desvía: el que pegaba queda abierto y el contraataque quita CONTRA
const SACIA = .9, FRENTE = 1.46; // machacar el bloqueo no desvía (ni a ritmo ciego: .45 dejaba ganar pulsando cada 0,46 s); tras el desvío quedan a tiro, pero hay que dar un paso para llegar al cuello
const JUNTOS = .8, ANDAR = 1.6, ATURDIDO = .42, ROTO = .45, MEMORIA = .28, CANSA = .6; // CANSA: respiro obligado entre dos volteretas (encadenadas eran invulnerabilidad perpetua)
export const REMATE = 4.5, CORTES = { alto: 'brazo', giro: 'cabeza', medio: 'torso', bajo: 'pierna' };
export const TRABA = { dist: 1.5, espera: [.6, .6], plazo: .7, cada: 3 }; // aceros trabados: tras el destello, el primero que empuja abre al otro; quien se adelanta pierde la vez. También se traban a cada tercera parada, sea de quien sea: el intercambio va subiendo
export const ENTRA = { cerca: 1.02, hasta: 1.5, giro: 1.7, desde: 2.6, vel: 2.6 }, REBOTE = .24; // quien golpea se echa adelante hasta tener al otro a tiro (el molinete se queda a las puertas del cuello: llegar es cosa de quien juega); un golpe parado frena el brazo y deja contestar
const limita = (v, a, b) => Math.max(a, Math.min(b, v));
export const quieto = () => ({ mover: 0, bloqueo: false, agachar: false, pulso: null });

class Luchador {
  constructor(i, x) { this.i = i; this.x = x; this.dir = i ? -1 : 1; this.vida = VIDA; this.estado = 'guardia'; this.t = 0; this.golpe = null; this.bloqueando = this.agachado = this.muerto = this.decapitado = this.vencido = false; this.roto = this.para = this.sacia = this.cansa = 0; this.anda = 0; this.buffer = null; this.tb = 0; }
}

// ¿este golpe, tal como están ahora, se lleva la cabeza?
export const alCuello = (A, D, d = Math.abs(A.x - D.x)) => { const m = A.golpe === 'giro' ? TAJO : A.golpe === 'alto' ? CUELLO : null; return !!m && !D.muerto && D.estado !== 'rodar' && Math.sign(D.x - A.x) === A.dir && (D.vencido ? d <= ALCANCE[1] : D.estado !== 'abierto' && !D.agachado && !D.bloqueando && d >= m[0] && d <= m[1]); }; // al rival abierto no: se lleva el contraataque y la ejecución es al segundo

// ¿la hoja va a morder si sigue así? Lo usa el dibujo: si no muerde, no puede entrar en el cuerpo
export const llega = (A, D) => { const d = Math.abs(A.x - D.x); return !D.muerto && D.estado !== 'rodar' && !(D.agachado && (A.golpe === 'alto' || A.golpe === 'giro')) && d >= ALCANCE[0] && d <= ALCANCE[1]; };

export class Combate {
  constructor(remata = [false, false], azar = Math.random) { this.azar = azar; this.cruce = null; this.aceros = 0; this.remata = remata; /* quién se juega el combate: si gana, el otro queda en pie a su merced */ this.L = [new Luchador(0, -1.6), new Luchador(1, 1.6)]; this.eventos = []; this.fin = null; }
  get dist() { return Math.abs(this.L[0].x - this.L[1].x); }
  di(tipo, L, mas) { this.eventos.push({ tipo, quien: L.i, ...mas }); }
  empuja(L, otro, m) { // contra el muro retrocede el que pega: nadie queda encerrado en la esquina
    const s = Math.sign(L.x - otro.x) || -L.dir, x = limita(L.x + s * m, -LIMITE, LIMITE), resto = m - Math.abs(x - L.x);
    L.x = x; otro.x = limita(otro.x - s * resto, -LIMITE, LIMITE);
  }
  accion(L, p) {
    L.bloqueando = L.agachado = false; L.t = L.para = 0;
    if (p.tipo === 'rodar') { L.estado = 'rodar'; L.dirRodar = p.dir || L.dir; L.cansa = RODAR.total + CANSA; this.di('rodar', L); }
    else if (p.tipo === 'patada') { L.estado = 'patada'; L.dado = false; this.di('patea', L); }
    else { L.golpe = p.tipo; L.estado = p.aviso ? 'aviso' : 'anuncio'; L.aviso = p.aviso; this.di(p.aviso ? 'aviso' : 'ataque', L, { golpe: p.tipo, dur: p.aviso }); }
  }
  hiere(L, otro, dano, golpe, contra, cuela) {
    L.vida -= dano; this.empuja(L, otro, .4);
    if (L.vida <= 0 && this.remata[otro.i]) { L.vida = 0; L.vencido = true; L.estado = 'vencido'; L.t = 0; L.bloqueando = L.agachado = false; this.di('vencido', L, { golpe }); }
    else if (L.vida <= 0) { L.vida = 0; L.muerto = true; L.estado = 'muerto'; this.fin = otro.i; this.di('muerte', L, { golpe }); }
    else { L.estado = 'golpeado'; L.t = 0; L.bloqueando = L.agachado = false; this.di('impacto', L, { golpe, contra, cuela }); }
  }
  acaba(D, A, tipo, mas) { D.vida = 0; D.muerto = true; D.estado = 'muerto'; this.fin = A.i; this.di(tipo, D, mas); }
  resuelve(A, D) {
    const g = A.golpe, d = this.dist;
    if (D.vencido && !D.muerto && d <= ALCANCE[1]) { A.dio = true; D.decapitado = CORTES[g] === 'cabeza'; return this.acaba(D, A, 'remate', { golpe: g, corte: CORTES[g] }); }
    if (D.muerto || D.estado === 'rodar' || (D.agachado && (g === 'alto' || g === 'giro')) || d < ALCANCE[0] || d > ALCANCE[1] || Math.sign(D.x - A.x) !== A.dir) return;
    A.dio = true;
    if (D.para > 0) { D.para = D.sacia = 0; A.estado = 'abierto'; A.t = 0; A.golpe = A.buffer = null; this.empuja(A, D, Math.max(0, FRENTE - d)); return this.di('desvio', D, { golpe: g }); }
    if (D.estado === 'anuncio' && GOLPES[D.golpe].anuncio - D.t < CHOCAN && (g === 'bajo') === (D.golpe === 'bajo')) { this.di('choque', D, { golpe: g, suyo: D.golpe }); return this.traba(A, D); }
    if (D.bloqueando && g !== 'bajo') { this.empuja(D, A, .18); A.t -= REBOTE; this.di('bloqueo', D, { golpe: g }); if (++this.aceros % TRABA.cada === 0) this.traba(A, D); return; }
    if (alCuello(A, D)) { D.decapitado = true; return this.acaba(D, A, 'decapita', { golpe: g }); }
    const contra = D.estado === 'abierto'; if (contra && D.vida <= CONTRA) { D.decapitado = CORTES[g] === 'cabeza'; return this.acaba(D, A, 'remate', { golpe: g, corte: CORTES[g] }); }
    this.hiere(D, A, contra ? CONTRA : GOLPES[g].dano, g, contra, D.bloqueando); // cuela: el bajo ha pasado por debajo del bloqueo
  }
  traba(A, D) {
    for (const L of [A, D]) { L.estado = 'cruce'; L.t = L.para = 0; L.golpe = L.buffer = null; L.bloqueando = L.agachado = false; } const m = TRABA.dist - this.dist; if (m > 0) this.empuja(D, A, m); else D.x += Math.sign(D.x - A.x) * m; /* empuja() solo sabe separar */
    this.cruce = { t: 0, senal: TRABA.espera[0] + TRABA.espera[1] * this.azar(), pide: [null, null] }; this.di('traba', D);
  }
  forcejea(dt) {
    const C = this.cruce, antes = C.t; C.t += dt; if (antes < C.senal && C.t >= C.senal) this.di('senal', this.L[0]);
    const [a, b] = C.pide.map(p => p !== null && p >= C.senal), gana = a !== b ? +b : -1; if (gana < 0 && !a && C.t < C.senal + TRABA.plazo) return;
    this.cruce = null; const [W, P] = gana < 0 ? this.L : [this.L[gana], this.L[1 - gana]]; W.estado = P.estado = 'guardia'; W.t = P.t = 0; this.empuja(P, W, Math.max(0, FRENTE - this.dist));
    if (gana < 0) this.di('separa', P); else { P.estado = 'abierto'; this.di('vence', W); }
  }
  mueve(L, otro, e, dt) {
    if (L.muerto) return;
    if (e.pulso) { L.buffer = e.pulso; L.tb = MEMORIA; } else if (L.estado !== 'recup' && (L.tb -= dt) <= 0) L.buffer = null; /* lo pedido al recuperarse sale al acabar: antes se perdía */
    for (const k of ['roto', 'para', 'sacia', 'cansa']) L[k] = Math.max(0, L[k] - dt); L.anda = 0;
    if (L.estado === 'guardia') {
      if (Math.abs(otro.x - L.x) > .05) L.dir = Math.sign(otro.x - L.x);
      if (L.buffer) { const p = L.buffer; L.buffer = null; if (p.tipo !== 'desvio') { if (p.tipo !== 'rodar' || !L.cansa) return this.accion(L, p); } else { if (!L.sacia && !L.roto) L.para = DESVIO; L.sacia = SACIA; } }
      L.bloqueando = (!!e.bloqueo || L.para > 0) && !L.roto; L.agachado = !!e.agachar && !L.bloqueando;
      if (!L.bloqueando && !L.agachado && e.mover) {
        let x = limita(L.x + e.mover * (e.paso || ANDAR) * dt, -LIMITE, LIMITE);
        if (Math.abs(x - otro.x) < JUNTOS && Math.abs(x - otro.x) < Math.abs(L.x - otro.x)) x = L.x;
        L.anda = (x - L.x) / dt; L.x = x;
      }
      return;
    }
    L.t += dt;
    if (L.estado === 'cruce') { L.buffer = null; if (e.pulso) this.cruce.pide[L.i] ??= this.cruce.t; return; }
    if (L.estado === 'aviso') { if (L.t >= L.aviso) { L.estado = 'anuncio'; L.t = 0; this.di('ataque', L, { golpe: L.golpe }); } }
    else if (L.estado === 'anuncio') { const d = Math.abs(otro.x - L.x), giro = L.golpe === 'giro', tope = giro ? ENTRA.giro : ENTRA.hasta, cerca = giro ? TAJO[0] - .03 : ENTRA.cerca; /* ni acercarse ni apartarse regala la cabeza */ if (d > tope && d < ENTRA.desde && Math.sign(otro.x - L.x) === L.dir) L.x = limita(L.x + L.dir * Math.min(d - tope, ENTRA.vel * dt), -LIMITE, LIMITE); else if (d < cerca && Math.sign(otro.x - L.x) === L.dir && !otro.muerto) this.empuja(L, otro, Math.min(cerca - d, ENTRA.vel * .5 * dt)); /* pegados, la hoja pasaba por detrás: hace sitio */ if (L.t >= GOLPES[L.golpe].anuncio) { L.t -= GOLPES[L.golpe].anuncio; L.estado = 'paso'; L.dio = false; this.di('corte', L, { golpe: L.golpe }); this.resuelve(L, otro); } }
    else if (L.estado === 'paso') { if (!L.dio) this.resuelve(L, otro); /* el filo sigue vivo todo el paso: quien entra en él, lo recibe */ if (L.estado === 'paso' && L.t >= GOLPES[L.golpe].paso) { L.t -= GOLPES[L.golpe].paso; L.estado = 'recup'; } }
    else if (L.estado === 'recup') { if (L.t >= GOLPES[L.golpe].recup) { L.estado = 'guardia'; L.golpe = null; } }
    else if (L.estado === 'vencido') { L.buffer = null; if (L.t >= REMATE) this.acaba(L, otro, 'muerte', { golpe: 'medio', solo: true }); }
    else if (L.estado === 'abierto') { L.buffer = null; if (L.t >= ABIERTO) L.estado = 'guardia'; }
    else if (L.estado === 'golpeado') { if (L.t >= ATURDIDO) L.estado = 'guardia'; }
    else if (L.estado === 'patada') {
      if (!L.dado && L.t >= PATADA.contacto) {
        L.dado = true;
        if (this.dist < PATADA.alcance && otro.vencido && !otro.muerto) { this.empuja(otro, L, PATADA.empuje); this.acaba(otro, L, 'muerte', { golpe: 'medio' }); }
        else if (this.dist < PATADA.alcance && !otro.muerto && otro.estado !== 'rodar') { const rompe = otro.bloqueando; otro.bloqueando = false; otro.para = 0; otro.roto = ROTO; this.empuja(otro, L, PATADA.empuje); if (['guardia', 'aviso', 'anuncio'].includes(otro.estado)) { otro.estado = 'golpeado'; otro.t = 0; otro.agachado = false; } this.di('patada', otro, { rompe }); }
      }
      if (L.t >= PATADA.total) L.estado = 'guardia';
    } else if (L.estado === 'rodar') {
      L.x = limita(L.x + L.dirRodar * RODAR.vel * dt, -LIMITE, LIMITE);
      if (L.t >= RODAR.total) { L.estado = 'guardia'; if (this.dist < JUNTOS) this.empuja(L, otro, JUNTOS - this.dist); }
    }
  }
  paso(dt, a, b) { const [H, R] = this.L; this.mueve(H, R, a, dt); this.mueve(R, H, b, dt); if (this.cruce) this.forcejea(dt); }
}

// Rival: recuerda lo que repites y lo castiga. nivel 0..2 (sube con cada asalto). perfil = carácter de cada rival (FICHAS de actor.js): multiplica lo de aquí, nunca los tiempos de GOLPES
export class IA {
  constructor(nivel, azar = Math.random, perfil) { this.n = nivel; this.azar = azar; this.p = { reac: 1, lee: 1, castiga: 1, aviso: 1, calma: 1, amago: 1, pesos: {}, ...perfil }; this.espera = .9; this.memo = { giro: 0, alto: 0, medio: 0, bajo: 0, patada: 0, rodar: 0, bloqueo: 0, agachar: 0, desvio: 0 }; this.visto = 'guardia'; this.reac = null; this.prisa = 0; this.paso = 0; this.ritmo = 0; this.defiende = null; }
  habito(k) { const s = Object.values(this.memo).reduce((a, b) => a + b, 0); return s < 1.5 ? 0 : this.memo[k] / s; }
  apunta(k, v = 1) { for (const q in this.memo) this.memo[q] *= .93; this.memo[k] += v; }
  elige(pesos) { let r = this.azar() * Object.values(pesos).reduce((a, b) => a + b, 0); for (const k in pesos) if ((r -= pesos[k]) <= 0) return k; }
  piensa(dt, c) {
    const [H, R] = c.L, e = quieto(), d = c.dist, n = this.n, P = this.p, az = this.azar, hacia = Math.sign(H.x - R.x) || -1;
    if (R.muerto || H.muerto || R.vencido) return e;
    if (c.cruce) { if (this.trabado !== c.cruce) { this.trabado = c.cruce; this.defiende = this.reac = null; this.espera = Math.max(this.espera, .5); this.empuje = az() < [.25, .15, .08][n] ? c.cruce.senal * az() : c.cruce.senal + [.5, .4, .3][n] * P.reac ** -.5 + az() * .22; } if (c.cruce.t >= this.empuje) e.pulso = { tipo: 'medio' }; return e; }
    this.prisa = Math.max(0, this.prisa - dt * .3);
    if (H.vencido) { if (R.estado === 'guardia') { this.espera = Math.min(this.espera, .9) - dt; if (d > 1.35) { e.mover = hacia; e.paso = 1.1; } else if (this.espera <= 0) { e.pulso = { tipo: this.elige({ giro: 3, medio: 2, bajo: 1 }), aviso: .4 }; this.espera = .9; } } return e; }
    if (H.estado === 'abierto' && R.estado === 'guardia') { this.defiende = this.reac = null; this.espera = Math.max(.3, this.espera); if (H.t > .2 && d <= ALCANCE[1]) e.pulso = { tipo: 'medio', aviso: .16 }; else e.mover = d > 1.5 ? hacia : 0; return e; } // también sabe contraatacar
    if (H.para > 0 && !this.vio) { this.apunta('desvio'); if (R.estado === 'guardia' && az() < [0, .5, .8][n] * P.lee) this.espera = 0; } this.vio = H.para > 0; // un desvío al aire te deja SACIA sin poder desviar: el que sabe leer entra justo entonces
    for (const [k, v] of [['bloqueo', H.bloqueando], ['agachar', H.agachado]]) if (v) this.memo[k] = Math.min(3, this.memo[k] + dt * 2); // se suma sin desgastar lo demás: apunta() a 120 Hz borraba la memoria en 0,3 s de bloqueo
    const hace = ['anuncio', 'patada', 'rodar'].includes(H.estado) ? (H.golpe && H.estado === 'anuncio' ? H.golpe : H.estado) : null;
    if (hace && this.visto !== hace) {
      this.apunta(hace); if (GOLPES[hace]) this.prisa = Math.min(1, this.prisa + .34); if (hace === 'patada') this.vuelve = az() < [.5, .8, 1][n] * P.castiga;
      const vende = hace === 'alto' || hace === 'giro', cuello = hace === 'alto' && d > CUELLO[0] - .12 && d < CUELLO[1] + .12; // el alto a distancia de cuello mata como el giro: se defiende igual
      if (GOLPES[hace] && d < 1.9 && az() < ((hace === 'giro' ? [.5, .68, .82] : cuello ? [.6, .82, .92] : [.6, .64, .68])[n] + this.prisa * .3 + (this.habito(hace) + this.habito('rodar')) * .5) * P.reac) { // a quien entra rodando se le espera el golpe
        const que = hace === 'alto' || hace === 'giro' ? (az() < .08 ? 'agachar' : 'bloqueo') : hace === 'medio' ? 'bloqueo' : az() < .15 ? 'rodar' : 'desvio';
        const lee = que === 'desvio' ? az() < [.2, .4, .5][n] + this.prisa * .3 : n && az() < this.habito(hace) * [0, .14, .24][n] * P.lee; // desvía lo que repites
        if (lee || que !== 'desvio') this.reac = lee ? { que: 'desvio', en: GOLPES[hace].anuncio - .09 } : { que, en: .1 + az() * .08, mas: hace === 'giro' ? .4 : 0, castiga: az() < ([.5, .62, .75][n] + (vende ? .15 : 0) + this.prisa * .2) * P.castiga };
      } else if (hace === 'rodar') this.espera = Math.max(.05, RODAR.total - [.1, .2, .26][n] + az() * .15); // te espera al levantarte
    }
    this.visto = hace;
    if (this.reac && (this.reac.en -= dt) <= 0) { if (this.reac.que === 'desvio') e.pulso = { tipo: 'desvio' }; else if (this.reac.que === 'rodar') { if (az() < [.25, .6, .6][n]) e.pulso = { tipo: 'rodar', dir: -hacia }; } else this.defiende = { que: this.reac.que, t: .3 + az() * .15 + this.reac.mas, castiga: this.reac.castiga }; this.reac = null; }
    if (this.reac?.que === 'desvio') return e; // quieto, midiendo tu golpe
    if (this.vuelve && R.roto > 0 && R.estado === 'guardia') { this.vuelve = this.defiende = this.reac = null; if (d < 2.2) { this.espera = Math.max(this.espera, .4); e.pulso = { tipo: az() < .5 ? 'bajo' : 'medio', aviso: .06 }; return e; } } // devuelve la patada con un bajo a donde vas a entrar (se decide una vez por patada)
    if (this.defiende?.castiga && H.estado === 'recup' && R.estado === 'guardia' && d <= ALCANCE[1]) { this.defiende = null; this.espera = Math.max(this.espera, .5); e.pulso = { tipo: az() < .3 ? 'bajo' : az() < .5 ? 'alto' : 'medio', aviso: .24 }; return e; } // para y contesta: quien vuelve a la guardia lo ve venir, quien sigue aporreando se lo come
    if (this.defiende) { e[this.defiende.que] = true; if ((this.defiende.t -= dt) <= 0 && H.estado !== 'paso') { /* no se levanta delante del filo */ this.defiende = null; this.espera = Math.min(this.espera, .12 + az() * .2); } return e; }
    if (R.estado !== 'guardia') return e;
    if ((this.ritmo -= dt) <= 0) { this.ritmo = .35 + az() * .7; this.paso = this.espera > .6 ? (d < 1.85 ? -1 : 0) /* entre frase y frase se separa y mide */ : this.espera < .3 && d > 1.4 ? 1 : d < 1.15 && az() < .5 ? -1 : d > 1.45 ? 1 : az() < .3 ? -1 : 0; }
    e.mover = (d > 2.1 ? 1 : this.paso) * hacia; e.paso = d > 2.1 ? 1 + n * .15 : .7;
    this.espera -= dt;
    if (d < 1.6 && this.espera <= 0) {
      const cuello = d >= CUELLO[0] && d <= CUELLO[1];
      const p = { giro: d > TAJO[0] && d < TAJO[1] ? .1 + n * .14 : 0, alto: cuello ? .5 + n * .35 : .9, medio: 1.1, bajo: 1 + this.habito('agachar') * 6 + this.habito('bloqueo') * 3, patada: d < 1.25 ? .5 + (this.habito('bloqueo') + this.habito('desvio')) * 7 : 0, bloqueo: .7 }; for (const k in P.pesos) p[k] *= P.pesos[k];
      if (H.agachado) p.alto = p.giro = 0; if (H.bloqueando) { p.giro = 0; p.alto *= .3; p.medio *= .3; }
      const k = this.elige(p), otra = az() < [.08, .22, .36][n], amaga = az() < ([0, .1, .2][n] + this.habito('desvio') * .8) * P.amago ? 1.5 + az() * .5 : 1; // si buscas el desvío, a veces retrasa el golpe
      if (k === 'bloqueo') this.defiende = { que: 'bloqueo', t: .5 + az() * .5 };
      else e.pulso = { tipo: k, aviso: k === 'patada' ? 0 : { giro: .5, alto: .46, medio: .32, bajo: .28 }[k] * [1, .85, .7][n] * amaga * P.aviso }; // siempre anuncia: se puede leer
      this.espera = otra ? .12 : (1.3 + az() * 1.7) * [1, .8, .62][n] * P.calma;
    }
    return e;
  }
}
