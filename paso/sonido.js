// Sonido del juego. Las tomas van dentro de arte/sonidos.js (lo escribe herramientas/sonidos.py), para que suene también al abrir index.html desde el disco. La mezcla y casi todas las tomas son las de El descenso.
const SONIDO = (() => {
  const { NIVEL, FICHAS, JUGADORES, amago, dura } = REGLAS, ANCHO = 1920;
  // volumen que iguala unas tomas con otras
  const TOMAS = { acero: .96, filo: .94, corte: .95, pesado: 1.15, carne: 1.19, hueso: 1.4, remate: 1.05, bombo: 1.11, timbal: 1.08, paso: 1.79, cadena: .45, ruge: 1.11, esfuerzo: 1.42, quejaB: 1.27, muereB: 1.37, cascote: .85, trueno: 1.53, llamarada: 1.07, trago: 1.83, cae: .95, desenvaina: 1, grito: 1.47, rie: .9, cuerno: 1.5,
    urukG: 1.2, urukQ: 1.27, urukM: 1.31, muertoG: 1.33, muertoQ: 1.53, muertoM: 1.37, humanoG: 1.44, humanoQ: 1.67, humanoM: 1.47, mujerG: 1.23, mujerQ: 1.54, mujerM: 1.59, conjuro: 1, rayo: 1, mana: 1, patada: 1.2, chapuzon: 1.2 };
  const CAMAS = { puente: .5, fuego: .67, lava: 1 }; // bucles: repiten 7 s y llevan margen por los dos lados
  // garganta y tono de cada uno (G gruñe, Q se queja, M muere), qué arma silba y qué se oye al dar. Los que lleguen nuevos hablan como el uruk
  const HABLA = { orco: ['uruk', 1], duelista: ['mujer', 1], veterano: ['humano', 1], verdugo: ['humano', .72], hechicero: ['muerto', .8] };
  const ARMA = { orco: ['pesado', 1, 'hueso', .85], duelista: ['corte', 1.1, 'filo', 1.1], veterano: ['pesado', .85, 'hueso', .8], verdugo: ['pesado', .7, 'filo', .8] };
  const B = {}, VOCES = 24, CULMINA = .12, R = () => Math.random() * 2 - 1, entre = (a, b) => a + Math.random() * (b - a), limita = (v, a, b) => Math.max(a, Math.min(b, v)); // el silbido de un arma culmina siempre a los 120 ms
  let C, seco, eco, musica, camas = {}, voces = [], reciente = {}, animo = 0, compas = 0, sig = 0, pie = 0, cam = 0, dormido = false;

  // cuerdas y metales de la música: los únicos sonidos por código, copiados de El descenso
  const acorde = (notas, dur, luz, entra) => { const F = 44100, b = new AudioBuffer({ length: F * dur | 0, numberOfChannels: 1, sampleRate: F }), d = b.getChannelData(0), n = d.length;
    for (const f of notas) for (const des of [.996, 1, 1.0045]) { let fa = Math.random(); for (let i = 0; i < n; i++) { fa = (fa + f * des * (1 + .0025 * Math.sin(i / F * 31 + f)) / F) % 1; d[i] += (fa * 2 - 1) / Math.sqrt(f / 110); } }
    let m = 0; for (let v = 0; v < 2; v++) { let y = 0; for (let i = 0; i < n; i++) { const k = i / n; d[i] = y += (d[i] - y) * luz * Math.min(1, k / entra) * (1 - k * .7); } } for (let i = 0; i < n; i++) { const k = i / n; d[i] *= Math.min(1, k / entra) * (1 - k) ** 1.4; m = Math.max(m, Math.abs(d[i])); } for (let i = 0; i < n; i++) d[i] /= m || 1; return b; };

  async function prepara(tomas) { // nombre con número -> mp3 en base64
    const off = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 48000), L = {};
    await Promise.all(Object.entries(tomas).map(async ([k, b]) => { try { (L[k.replace(/\d+$/, '')] ||= []).push(await new Promise((ok, mal) => off.decodeAudioData(Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer, ok, mal))); } catch (e) { console.warn('sin toma', k, e); } }));
    Object.assign(B, L, { cuerda: [0, 1, 2].map(() => acorde([73.4], .34, .16, .04)), metales: [acorde([73.4, 110, 146.8, 174.6], 1.9, .13, .03)] }); tiende();
  }
  function tiende() { // los bucles de fondo: cuando ya hay tomas y ya se ha tocado la pantalla, lo que llegue después
    if (!C) return; for (const n in CAMAS) { if (!B[n] || camas[n]) continue; const s = C.createBufferSource(), v = camas[n] = C.createGain(); s.buffer = B[n][0]; s.loop = true; s.loopStart = .1; s.loopEnd = 7.1; v.gain.value = 0; s.connect(v).connect(seco); s.start(); }
  }
  function inicia(ctx) { // dentro de un toque o una tecla; las pruebas le pasan un OfflineAudioContext
    if (C) { if (C.state !== 'running' && !dormido) C.resume(); return; }
    C = ctx || new (window.AudioContext || window.webkitAudioContext)(); sig = C.currentTime + .1;
    // mezcla -> compresor -> tope blando que nunca llega a 1
    seco = C.createGain(); const comp = C.createDynamicsCompressor(), baja = C.createGain(), tope = C.createWaveShaper(); comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = .003; comp.release.value = .16; baja.gain.value = .42;
    tope.curve = Float32Array.from({ length: 2049 }, (_, i) => { const x = (i / 1024 - 1) * 2, a = Math.abs(x); return Math.sign(x) * (a < .6 ? a : .6 + .35 * Math.tanh((a - .6) / .35)); }); seco.connect(comp).connect(baja).connect(tope).connect(C.destination);
    if (matchMedia('(pointer: coarse)').matches) { // un altavoz de móvil no da graves: se le añaden sus armónicos y el oído completa el tambor
      const [grave, sube] = [['lowpass', 160], ['highpass', 260]].map(([t, f]) => { const q = C.createBiquadFilter(); q.type = t; q.frequency.value = f; return q; }), w = C.createWaveShaper(), g = C.createGain(); w.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 6 + .5) - Math.tanh(.5)); g.gain.value = .5; comp.connect(grave).connect(w).connect(sube).connect(g).connect(baja); }
    const ir = C.createBuffer(2, C.sampleRate * 1.8 | 0, C.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < d.length; i++) { const k = i / d.length; y += (R() * (1 - k) ** 3.4 - y) * (.55 - .42 * k); d[i] = y; } }
    eco = C.createConvolver(); eco.buffer = ir; const vuelve = C.createGain(); vuelve.gain.value = .35; eco.connect(vuelve).connect(seco);
    musica = C.createGain(); musica.gain.value = .6; musica.connect(seco); const dron = C.createGain(); dron.gain.value = .055; for (const f of [36.7, 55, 55.4, 73.6]) { const o = C.createOscillator(), l = C.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = f; l.frequency.value = 170; o.connect(l).connect(dron); o.start(); } dron.connect(musica);
    tiende();
  }
  function duerme(si) { dormido = si; if (C && !(C instanceof OfflineAudioContext)) si ? C.suspend() : C.resume(); }

  /** v: volumen. x: -1..1. eco: cuánto resuena. en: segundos de espera. voz: de quién es la garganta (nadie dice dos cosas a la vez). prio: 0 fondo, 1 enemigos, 2 golpes, 3 lo que no se puede perder. */
  function suena(n, v = 1, { x = 0, tono = 1, varia = .06, eco: e = .3, en = 0, prio = 1, a = seco, voz } = {}) {
    if (!C || !B[n] || v < .01) return; const t = C.currentTime + en, u = reciente[n]; if (u && Math.abs(t - u.t) < .035) { if (++u.n > 2) return; } else reciente[n] = { t, n: 1 };
    const corta = z => { z.g.gain.cancelScheduledValues(C.currentTime); z.g.gain.setTargetAtTime(0, C.currentTime, .015); z.s.stop(C.currentTime + .1); };
    voces = voces.filter(z => z.fin > C.currentTime && !(voz && z.voz === voz && (corta(z), true)));
    if (voces.length >= VOCES) { const z = voces.reduce((a, b) => b.prio < a.prio || b.prio === a.prio && b.fin < a.fin ? b : a); if (z.prio > prio) return; corta(z); voces.splice(voces.indexOf(z), 1); }
    const s = C.createBufferSource(), g = C.createGain(), p = C.createStereoPanner(), r = C.createGain(); s.buffer = B[n][Math.random() * B[n].length | 0]; s.playbackRate.value = tono * (1 + R() * varia); g.gain.value = v * (TOMAS[n] ?? 1) * (1 + R() * .1); p.pan.value = limita(x, -.8, .8); r.gain.value = e;
    s.connect(g).connect(p).connect(a); p.connect(r).connect(eco); s.start(t); voces.push({ s, g, prio, voz, fin: t + s.buffer.duration / s.playbackRate.value });
  }

  const mia = p => JUGADORES.includes(p.tipo), manda = p => FICHAS[p.tipo].jefe || FICHAS[p.tipo].capitan;
  const sitio = x => { const d = (x - cam - ANCHO / 2) / ANCHO; return [d * 1.3, limita(1.5 - Math.abs(d), 0, 1)]; }; // de lado a lado de la pantalla; fuera de ella se apaga
  const habla = (s, que, p, v, o) => { const [voz, tono] = HABLA[p.tipo] || HABLA.orco; s(voz + que, v, { tono, voz: p, ...o }); };
  const SUCESOS = {
    tajo(e, s) { const f = ['vertical', 'contra', 'sube', 'tajocorre', 'patada'].includes(e.p.anim); if (f || Math.random() < .3) s('esfuerzo', f ? .32 : .2, { voz: e.p }); },
    amaga(e, s) { const m = manda(e.p); if (m || !e.p.raso || Math.random() < .5) habla(s, 'G', e.p, m ? .65 : .32, { prio: m ? 3 : 1 }); if (FICHAS[e.p.tipo].lanza) s('conjuro', .4, { tono: .75, prio: 1 }); },
    golpe(e, s) {
      const yo = mia(e.p), prio = yo ? 3 : 2, a = e.por.accion, [, , n, tono] = mia(e.por) ? [0, 0, 'acero', 1] : ARMA[e.por.tipo] || ARMA.orco;
      if (a?.clase === 'golpe') s('patada', .8, { prio: 3 }); else if (a?.clase === 'tiro' || FICHAS[e.por.tipo].lanza) s('llamarada', .7, { prio, tono: 1.2 }); else if (!a) { s('carne', .6, { prio, tono: e.critico ? .8 : 1 }); s(n, .3, { prio, tono }); }
      if (e.critico) s('hueso', .6, { prio }); if (e.mata && !yo) s('remate', .5, { prio });
      if (yo) return s(e.mata ? 'muereB' : 'quejaB', e.mata ? .8 : .45, { prio: 3, eco: e.mata ? .7 : .2, voz: e.p });
      const m = manda(e.p); if (e.mata) { habla(s, 'M', e.p, m ? .9 : .4, { prio: m ? 3 : 1, eco: .45 }); if (m) s('trueno', .7, { en: .5, prio: 3 }); } else if (m || Math.random() < .6) habla(s, 'Q', e.p, m ? .5 : .32);
    },
    choca(e, s) { s('acero', .8, { prio: 3, eco: .5 }); s('filo', .3, { prio: 2, tono: 1.3, eco: .8 }); },
    conjura(e, s) { s('conjuro', .6, { prio: 3 }); s('esfuerzo', .22, { voz: e.p }); },
    sinmana(e, s) { s('bombo', .4, { prio: 3, tono: 1.5, eco: 0 }); s('esfuerzo', .2, { tono: .85, voz: e.p }); },
    lanza(e, s) { const suyo = !mia(e.p.de); suyo && e.p.q === 'golpe' ? s('rayo', .6, { prio: 2 }) : s('llamarada', suyo ? .5 : .9, { prio: suyo ? 2 : 3, tono: suyo ? .9 : 1.25 }); },
    zona(e, s) { s('trueno', 1, { prio: 3 }); s('llamarada', .8, { prio: 3, tono: .75 }); s('cascote', .6, { prio: 2 }); },
    furia(e, s) { s('grito', .8, { prio: 3, eco: .8, voz: e.p }); s('timbal', .8, { prio: 3 }); s('llamarada', .4, { tono: .6 }); },
    rompe(e, s) { s('cascote', .5, { prio: 2, tono: 1.2 }); s('cae', .4, { prio: 2, tono: .7 }); s('llamarada', .4, { prio: 1, tono: 1.3 }); },
    coge(e, s) { e.que === 'vida' ? s('trago', .6, { prio: 3 }) : s('mana', .5, { prio: 3, varia: .02, tono: .6 }); },
    cierra(e, s) { habla(s, 'G', e.p, .8, { prio: 3 }); s('cadena', .9, { prio: 3 }); },
    reto(e, s) { const f = { prio: 2, voz: e.p, eco: .6 }; ({ guardia: () => s('desenvaina', .6, f), rabia: () => s('grito', .7, f), reto2: () => s('rie', .7, f) }[e.p.anim] || (() => s('ruge', .6, f)))(); },
    salto(e, s) { s('esfuerzo', .28, { voz: e.p }); }, cae(e, s) { s('paso', .6, { tono: .75 }); s('bombo', .16, { tono: 1.6 }); },
    lava(e, s) { s('chapuzon', .9, { prio: 3 }); s('quejaB', .6, { prio: 3, voz: 'lava' }); },
  };
  const suceso = e => { const [x, v] = sitio(e.x ?? e.p.x); SUCESOS[e.q]?.(e, (n, w, o) => suena(n, w * v, { x, ...o })); };

  const MELODIA = [0, 0, 3, 0, 1, 0, 0, -2]; // semitonos sobre re: frigio, sin alegrías
  function secuencia(t) { // tambores, cuerdas y metales según el ánimo (0 calma, 1 jefe), un cuarto de segundo por delante
    if (sig < t - 1) sig = t + .05; const nota = (n, v, o) => suena(n, v, { a: musica, eco: .15, varia: 0, prio: 2, en: Math.max(0, sig - t), ...o });
    while (sig < t + .25) {
      const a = animo, p = compas % 16; if (p === 0 || p === 10 && a > .3) nota('bombo', .4 + a * .35); if (a > .4 && [3, 6, 8, 11, 14].includes(p)) nota('timbal', .16 + a * .24);
      if (a > .2 && p % 2 === 0 || a > .8) nota('cuerda', .1 + a * .22, { tono: 2 ** (MELODIA[(compas >> 1) % 8] / 12) * (a > .8 && p % 4 === 3 ? 2 : 1) }); if (a > .9 && compas % 32 === 0) nota('metales', .5, { tono: compas % 64 ? 2 ** (1 / 12) : 1 });
      sig += 60 / (76 + a * 40) / 4; compas++;
    }
  }
  /** Una vez por cuadro: pisadas, armas que silban, jefes que aparecen, fondo y música. */
  function cuadro(J, c, dt) {
    cam = c; if (!C || C.state === 'suspended' && !(C instanceof OfflineAudioContext)) return; const y = J.yo, t = C.currentTime, vivos = J.malos.filter(m => m.vida > 0);
    if (['anda', 'corre'].includes(y.anim) && y.vida > 0) { if ((pie -= dt) < 0) { pie = dura(J.hojas[y.tipo][y.anim]) / 2; suena('paso', .22, { x: sitio(y.x)[0], prio: 0, eco: .2 }); } } else pie = .05;
    for (const p of [y, ...vivos]) {
      const a = J.hojas[p.tipo][p.anim], [x, v] = sitio(p.x), suyo = p !== y;
      if (a.pega && p.golpeados && p.silba !== p.golpeados && p.t >= amago(a) - CULMINA && (!p.accion || p.accion.clase === 'golpe') && !(suyo && FICHAS[p.tipo].lanza)) { // silba justo cuando el arma va a dar, vaya a la velocidad que vaya
        p.silba = p.golpeados; const [n, tono] = suyo ? ARMA[p.tipo] || ARMA.orco : [['vertical', 'contra', 'sube', 'tajocorre'].includes(p.anim) ? 'pesado' : 'corte', p.accion ? .8 : 1]; suena(n, (suyo ? manda(p) ? .55 : .28 : .4) * v, { x, tono, prio: suyo ? 1 : 2 });
      }
      if (suyo && manda(p) && Math.abs(p.x - y.x) < 1200) {
        if (!p.visto) { p.visto = true; habla((n, w, o) => suena(n, w, { x, ...o }), 'G', p, .9, { prio: 3, eco: .8 }); suena('trueno', FICHAS[p.tipo].jefe ? .7 : .4, { prio: 3 }); }
        if (p.anim === 'anda' && (p.pisa = (p.pisa || 0) - dt) < 0) { p.pisa = dura(a) / 2; suena('paso', .5 * v, { x, tono: .6 }); }
      }
    }
    const jefe = vivos.find(m => manda(m) && Math.abs(m.x - y.x) < 1200), cerca = vivos.filter(m => Math.abs(m.x - y.x) < 1000).length, meta = J.fase !== 'juega' ? 0 : jefe ? FICHAS[jefe.tipo].jefe ? 1 : .85 : Math.min(.7, .1 + cerca * .15);
    animo += (meta - animo) * (1 - Math.exp(-dt * (meta > animo ? 1.5 : .4))); secuencia(t);
    const foso = Math.min(...NIVEL.tramos.flat().map(b => Math.abs(b - y.x))), lumbre = Math.min(9e3, ...NIVEL.adornos.filter(([bx, q]) => q === 'brasero' && !J.braseros.some(b => b.roto && b.x === bx)).map(([bx]) => Math.abs(bx - y.x)));
    for (const [n, v] of [['puente', .12], ['lava', .07 + .16 * limita(1.1 - foso / 900, 0, 1)], ['fuego', .2 * limita(1.1 - lumbre / 700, 0, 1)]]) camas[n]?.gain.setTargetAtTime(v * CAMAS[n], t, .3);
  }
  const fin = gana => { suena('cuerno', gana ? .8 : .5, { en: 1.1, prio: 3, varia: 0, tono: gana ? 1 : .62, eco: .7 }); if (gana) suena('grito', .6, { en: .5, prio: 3, eco: .6 }); else suena('bombo', .9, { en: .7, prio: 3, tono: .6, eco: .8 }); };

  return { prepara, inicia, duerme, suceso, cuadro, fin, suena, TOMAS, CAMAS, B };
})();
