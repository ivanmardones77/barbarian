// Reglas del duelo, sin gráficos: se prueban con `node src/combate.test.js`.
// Tiempos de alto, medio y bajo aprobados por Ivan: no cambiarlos sin preguntarle.
export const VIDA = 6;
export const GOLPES = {
  alto: { anuncio: .21, paso: .09, recup: .30, dano: 2 },
  medio: { anuncio: .16, paso: .08, recup: .23, dano: 1 },
  bajo: { anuncio: .13, paso: .07, recup: .20, dano: 1 },
  giro: { anuncio: .56, paso: .10, recup: .64, dano: 2 }, // el molinete: a la distancia justa se lleva la cabeza; se ve venir, se esquiva agachado y deja vendido
};
export const PATADA = { contacto: .12, total: .34, alcance: 1.25, empuje: .85 };
export const RODAR = { total: .9, vel: 2.1 };
export const LIMITE = 3.4, ALCANCE = [.75, 1.65], CUELLO = [1.05, 1.35], TAJO = [1, 1.5];
export const CHOCAN = .07; // si al rival le falta menos que esto para pegar, los aceros se encuentran a medio camino
const JUNTOS = .8, ANDAR = 2.1, ATURDIDO = .3, ROTO = .45, MEMORIA = .15;
export const REMATE = 4.5, CORTES = { alto: 'cabeza', giro: 'cabeza', medio: 'torso', bajo: 'pierna' };
const limita = (v, a, b) => Math.max(a, Math.min(b, v));
export const quieto = () => ({ mover: 0, bloqueo: false, agachar: false, pulso: null });

class Luchador {
  constructor(i, x) { this.i = i; this.x = x; this.dir = i ? -1 : 1; this.vida = VIDA; this.estado = 'guardia'; this.t = 0; this.golpe = null; this.bloqueando = this.agachado = this.muerto = this.decapitado = this.vencido = false; this.roto = 0; this.anda = 0; this.buffer = null; this.tb = 0; }
}

// ¿este golpe, tal como están ahora, se lleva la cabeza?
export const alCuello = (A, D, d = Math.abs(A.x - D.x)) => { const m = A.golpe === 'giro' ? TAJO : A.golpe === 'alto' ? CUELLO : null; return !!m && !D.muerto && D.estado !== 'rodar' && Math.sign(D.x - A.x) === A.dir && (D.vencido ? d <= ALCANCE[1] : !D.agachado && !D.bloqueando && d >= m[0] && d <= m[1]); };

export class Combate {
  constructor(remata = [false, false]) { this.remata = remata; /* quién se juega el combate: si gana, el otro queda en pie a su merced */ this.L = [new Luchador(0, -1.6), new Luchador(1, 1.6)]; this.eventos = []; this.fin = null; }
  get dist() { return Math.abs(this.L[0].x - this.L[1].x); }
  di(tipo, L, mas) { this.eventos.push({ tipo, quien: L.i, ...mas }); }
  empuja(L, otro, m) { // contra el muro retrocede el que pega: nadie queda encerrado en la esquina
    const s = Math.sign(L.x - otro.x) || -L.dir, x = limita(L.x + s * m, -LIMITE, LIMITE), resto = m - Math.abs(x - L.x);
    L.x = x; otro.x = limita(otro.x - s * resto, -LIMITE, LIMITE);
  }
  accion(L, p) {
    L.bloqueando = L.agachado = false; L.t = 0;
    if (p.tipo === 'rodar') { L.estado = 'rodar'; L.dirRodar = p.dir || L.dir; this.di('rodar', L); }
    else if (p.tipo === 'patada') { L.estado = 'patada'; L.dado = false; this.di('patea', L); }
    else { L.golpe = p.tipo; L.estado = p.aviso ? 'aviso' : 'anuncio'; L.aviso = p.aviso; this.di(p.aviso ? 'aviso' : 'ataque', L, { golpe: p.tipo, dur: p.aviso }); }
  }
  hiere(L, otro, dano, golpe) {
    L.vida -= dano; this.empuja(L, otro, .22);
    if (L.vida <= 0 && this.remata[otro.i]) { L.vida = 0; L.vencido = true; L.estado = 'vencido'; L.t = 0; L.bloqueando = L.agachado = false; this.di('vencido', L, { golpe }); }
    else if (L.vida <= 0) { L.vida = 0; L.muerto = true; L.estado = 'muerto'; this.fin = otro.i; this.di('muerte', L, { golpe }); }
    else { L.estado = 'golpeado'; L.t = 0; L.bloqueando = L.agachado = false; this.di('impacto', L, { golpe }); }
  }
  acaba(D, A, tipo, mas) { D.vida = 0; D.muerto = true; D.estado = 'muerto'; this.fin = A.i; this.di(tipo, D, mas); }
  resuelve(A, D) {
    const g = A.golpe, d = this.dist; this.di('corte', A, { golpe: g });
    if (D.vencido && !D.muerto && d <= ALCANCE[1]) { D.decapitado = CORTES[g] === 'cabeza'; return this.acaba(D, A, 'remate', { golpe: g, corte: CORTES[g] }); }
    if (D.muerto || D.estado === 'rodar' || (D.agachado && (g === 'alto' || g === 'giro')) || d < ALCANCE[0] || d > ALCANCE[1] || Math.sign(D.x - A.x) !== A.dir) return;
    if (D.estado === 'anuncio' && GOLPES[D.golpe].anuncio - D.t < CHOCAN && (g === 'bajo') === (D.golpe === 'bajo')) { for (const L of [A, D]) { L.estado = 'golpeado'; L.t = 0; L.buffer = null; } this.empuja(D, A, .15); this.empuja(A, D, .15); this.di('choque', D, { golpe: g, suyo: D.golpe }); A.golpe = D.golpe = null; return; }
    if (D.bloqueando && g !== 'bajo') { this.empuja(D, A, .18); this.di('bloqueo', D, { golpe: g }); return; }
    if (alCuello(A, D)) { D.decapitado = true; return this.acaba(D, A, 'decapita', { golpe: g }); }
    this.hiere(D, A, GOLPES[g].dano, g);
  }
  mueve(L, otro, e, dt) {
    if (L.muerto) return;
    if (e.pulso) { L.buffer = e.pulso; L.tb = MEMORIA; } else if ((L.tb -= dt) <= 0) L.buffer = null;
    L.roto = Math.max(0, L.roto - dt); L.anda = 0;
    if (L.estado === 'guardia') {
      if (Math.abs(otro.x - L.x) > .05) L.dir = Math.sign(otro.x - L.x);
      if (L.buffer) { const p = L.buffer; L.buffer = null; return this.accion(L, p); }
      L.bloqueando = !!e.bloqueo && !L.roto; L.agachado = !!e.agachar && !L.bloqueando;
      if (!L.bloqueando && !L.agachado && e.mover) {
        let x = limita(L.x + e.mover * (e.paso || ANDAR) * dt, -LIMITE, LIMITE);
        if (Math.abs(x - otro.x) < JUNTOS && Math.abs(x - otro.x) < Math.abs(L.x - otro.x)) x = L.x;
        L.anda = (x - L.x) / dt; L.x = x;
      }
      return;
    }
    L.t += dt;
    if (L.estado === 'aviso') { if (L.t >= L.aviso) { L.estado = 'anuncio'; L.t = 0; this.di('ataque', L, { golpe: L.golpe }); } }
    else if (L.estado === 'anuncio') { if (L.t >= GOLPES[L.golpe].anuncio) { L.t -= GOLPES[L.golpe].anuncio; L.estado = 'paso'; this.resuelve(L, otro); } }
    else if (L.estado === 'paso') { if (L.t >= GOLPES[L.golpe].paso) { L.t -= GOLPES[L.golpe].paso; L.estado = 'recup'; } }
    else if (L.estado === 'recup') { if (L.t >= GOLPES[L.golpe].recup) { L.estado = 'guardia'; L.golpe = null; } }
    else if (L.estado === 'vencido') { L.buffer = null; if (L.t >= REMATE) this.acaba(L, otro, 'muerte', { golpe: 'medio', solo: true }); }
    else if (L.estado === 'golpeado') { if (L.t >= ATURDIDO) L.estado = 'guardia'; }
    else if (L.estado === 'patada') {
      if (!L.dado && L.t >= PATADA.contacto) {
        L.dado = true;
        if (this.dist < PATADA.alcance && otro.vencido && !otro.muerto) { this.empuja(otro, L, PATADA.empuje); this.acaba(otro, L, 'muerte', { golpe: 'medio' }); }
        else if (this.dist < PATADA.alcance && !otro.muerto && otro.estado !== 'rodar') { const rompe = otro.bloqueando; otro.bloqueando = false; otro.roto = ROTO; this.empuja(otro, L, PATADA.empuje); if (['guardia', 'aviso', 'anuncio'].includes(otro.estado)) { otro.estado = 'golpeado'; otro.t = 0; otro.agachado = false; } this.di('patada', otro, { rompe }); }
      }
      if (L.t >= PATADA.total) L.estado = 'guardia';
    } else if (L.estado === 'rodar') {
      L.x = limita(L.x + L.dirRodar * RODAR.vel * dt, -LIMITE, LIMITE);
      if (L.t >= RODAR.total) { L.estado = 'guardia'; if (this.dist < JUNTOS) this.empuja(L, otro, JUNTOS - this.dist); }
    }
  }
  paso(dt, a, b) { const [H, R] = this.L; this.mueve(H, R, a, dt); this.mueve(R, H, b, dt); }
}

// Rival: recuerda lo que repites y lo castiga. nivel 0..2 (sube con cada asalto).
export class IA {
  constructor(nivel, azar = Math.random) { this.n = nivel; this.azar = azar; this.espera = .9; this.memo = { giro: 0, alto: 0, medio: 0, bajo: 0, patada: 0, rodar: 0, bloqueo: 0, agachar: 0 }; this.visto = 'guardia'; this.reac = null; this.paso = 0; this.ritmo = 0; this.defiende = null; }
  habito(k) { const s = Object.values(this.memo).reduce((a, b) => a + b, 0); return s < 1.5 ? 0 : this.memo[k] / s; }
  apunta(k, v = 1) { for (const q in this.memo) this.memo[q] *= .93; this.memo[k] += v; }
  elige(pesos) { let r = this.azar() * Object.values(pesos).reduce((a, b) => a + b, 0); for (const k in pesos) if ((r -= pesos[k]) <= 0) return k; }
  piensa(dt, c) {
    const [H, R] = c.L, e = quieto(), d = c.dist, n = this.n, az = this.azar, hacia = Math.sign(H.x - R.x) || -1;
    if (R.muerto || H.muerto || R.vencido) return e;
    if (H.vencido) { if (R.estado === 'guardia') { this.espera = Math.min(this.espera, .9) - dt; if (d > 1.35) { e.mover = hacia; e.paso = 1.3; } else if (this.espera <= 0) { e.pulso = { tipo: this.elige({ giro: 3, medio: 2, bajo: 1 }), aviso: .4 }; this.espera = .9; } } return e; }
    if (H.bloqueando) this.apunta('bloqueo', dt * 2); if (H.agachado) this.apunta('agachar', dt * 2);
    const hace = ['anuncio', 'patada', 'rodar'].includes(H.estado) ? (H.golpe && H.estado === 'anuncio' ? H.golpe : H.estado) : null;
    if (hace && this.visto !== hace) {
      this.apunta(hace);
      if (GOLPES[hace] && d < 1.9 && az() < (hace === 'giro' ? [.5, .68, .82] : [.16, .3, .42])[n] + this.habito(hace) * .5) {
        const que = hace === 'alto' || hace === 'giro' ? (az() < .6 ? 'agachar' : 'bloqueo') : hace === 'medio' ? 'bloqueo' : 'rodar';
        this.reac = { que, en: .07 + az() * .05, mas: hace === 'giro' ? .4 : 0 };
      } else if (hace === 'rodar') this.espera = Math.max(.05, RODAR.total - [.1, .2, .26][n] + az() * .15); // te espera al levantarte
    }
    this.visto = hace;
    if (this.reac && (this.reac.en -= dt) <= 0) { if (this.reac.que === 'rodar') { if (n && az() < .6) e.pulso = { tipo: 'rodar', dir: -hacia }; } else this.defiende = { que: this.reac.que, t: .3 + az() * .15 + this.reac.mas }; this.reac = null; }
    if (this.defiende) { e[this.defiende.que] = true; if ((this.defiende.t -= dt) <= 0) { this.defiende = null; this.espera = Math.min(this.espera, .12 + az() * .2); } return e; }
    if (R.estado !== 'guardia') return e;
    if ((this.ritmo -= dt) <= 0) { this.ritmo = .35 + az() * .7; this.paso = d < 1.15 && az() < .5 ? -1 : d > 1.45 ? 1 : az() < .3 ? -1 : 0; }
    e.mover = (d > 2.1 ? 1 : this.paso) * hacia; e.paso = d > 2.1 ? 1.15 + n * .2 : .9;
    this.espera -= dt;
    if (d < 1.6 && this.espera <= 0) {
      const cuello = d >= CUELLO[0] && d <= CUELLO[1];
      const p = { giro: d > TAJO[0] && d < TAJO[1] ? .1 + n * .14 : 0, alto: cuello ? .5 + n * .35 : .9, medio: 1.1, bajo: 1 + this.habito('agachar') * 6 + this.habito('bloqueo') * 3, patada: d < 1.25 ? .5 + this.habito('bloqueo') * 7 : 0, bloqueo: .7 };
      if (H.agachado) p.alto = p.giro = 0; if (H.bloqueando) { p.giro = 0; p.alto *= .3; p.medio *= .3; }
      const k = this.elige(p), otra = az() < [.08, .22, .36][n];
      if (k === 'bloqueo') this.defiende = { que: 'bloqueo', t: .5 + az() * .5 };
      else e.pulso = { tipo: k, aviso: k === 'patada' ? 0 : { giro: .5, alto: .46, medio: .26, bajo: .2 }[k] * [1, .85, .7][n] }; // siempre anuncia: se puede leer
      this.espera = otra ? .1 : (1 + az() * 1.5) * [1, .8, .62][n];
    }
    return e;
  }
}
