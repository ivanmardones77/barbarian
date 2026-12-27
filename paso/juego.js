// Dibujo, sonido y mandos. Las reglas están en reglas.js.
const { MANA, E, SUELO, NIVEL, piso, tramo, FICHAS, NOMBRES, JUGADORES, nuevo, paso, cuadro, dura } = REGLAS, $ = id => document.getElementById(id);
const W = 1920, H = 1080, lienzo = $('c'), g = lienzo.getContext('2d');
let esc = 1, J = null, cam = 0, tiembla = 0, para = 0, cosas = [], pausa = false, vacio = 0;
const { modos: MODOS = {}, acciones: ACCIONES = [] } = window.JUGADA || {}, CON_MANA = ACCIONES.some(a => a.mana);
function mide() {
  const w = innerWidth, h = innerHeight, f = Math.min(w / W, h / H), d = Math.min(devicePixelRatio || 1, 2);
  lienzo.style.width = W * f + 'px'; lienzo.style.height = H * f + 'px'; lienzo.width = W * f * d; lienzo.height = H * f * d; esc = f * d;
}
addEventListener('resize', mide); mide();

// ---------- carga ----------
const TACTIL = matchMedia('(pointer: coarse)').matches, K = TACTIL ? .5 : .8; // a cuánto están guardadas las hojas: .8 es su tamaño justo a 1080p; el móvil lleva menos
const IM = {}, HOJAS_DE = Object.fromEntries(Object.keys(HOJAS).map(q => [q, [...new Set(Object.values(HOJAS[q]).flatMap(a => a.f.map(f => q + (f[6] || ''))))]]));
let quien = JUGADORES.includes(localStorage.pasoQuien) ? localStorage.pasoQuien : JUGADORES[0]; // con quién se juega
const tardeDe = q => { const de = l => new Set(l.flatMap(a => HOJAS[q][a].f.map(f => q + (f[6] || '')))), GES = ['reto', 'rabia', 'guardia', 'reto2', 'muere', 'conjura', 'patada', 'clava'], antes = de(Object.keys(HOJAS[q]).filter(a => !GES.includes(a))); return [...de(GES)].filter(n => !antes.has(n)); };
const TARDE = tardeDe(quien), hayTarde = () => tardeDe(quien).every(n => IM[n]); // gestos y muerte: en hojas aparte, llegan con la partida empezada
const V = document.currentScript.src.split('?')[1] || ''; // versión de esta subida: que el navegador no mezcle dibujos viejos con medidas nuevas
const baja = n => new Promise((ok, mal) => { const i = new Image(), r = `arte/${TACTIL && HOJAS[n.replace(/\d+$/, '')] ? 'media/' : ''}${n}.webp?${V}`; i.onload = () => ok(i); i.onerror = () => mal(Error('No se ha podido abrir ' + r)); i.src = r; });
const trae = (nombres, avisa = () => {}) => nombres.map(n => { const p = baja(n); p.then(avisa, () => {}); return [n, p]; }) // se bajan todas a la vez
  .reduce((antes, [n, p]) => antes.then(() => p).then(i => createImageBitmap(i)).then(b => { IM[n] = b; g.drawImage(b, 0, 0, 1, 1); }), Promise.resolve()); // y se descomprimen de una en una; ya quedan en la gráfica, sin tirón al estrenarlas
const PRIMERO = [quien, NIVEL.malos[0][0]], primeras = [...PRIMERO.flatMap(q => HOJAS_DE[q]).filter(n => !TARDE.includes(n)), 'cielo', 'montes', 'ruinas', 'rocas_izq', 'rocas_der', 'puente', 'lava', 'estandarte2', 'brasero', 'columna', 'acantilado', 'escombro', 'arco', 'picos', 'cuelga', 'ui/vara', 'sangre', ...(MODOS.botin ? ['ui/pocion', 'ui/mana'] : [])], despues = ['cueva', ...TARDE, ...Object.keys(HOJAS).filter(q => !PRIMERO.includes(q)).flatMap(q => HOJAS_DE[q])];
let cargado = 0; const lista = trae(primeras, () => { $('jugar').textContent = `Cargando ${Math.round(++cargado / primeras.length * 100)} %`; }).then(escena);
const fallo = e => { pausa = true; $('titulo').textContent = 'Falta un archivo'; $('texto').textContent = e.message; $('jugar').hidden = true; $('cartel').hidden = false; };
const todo = lista.then(() => { $('jugar').textContent = 'Jugar'; $('jugar').disabled = false; return trae(despues); }); todo.catch(fallo); // los enemigos de más adelante llegan mientras se juega
const faltan = () => (J.yo.vida <= 0 && !hayTarde()) || HOJAS_DE[quien].some(n => !IM[n] && !tardeDe(quien).includes(n)) || J.malos.some(m => m.vida > 0 && m.x < J.yo.x + 1900 && HOJAS_DE[m.tipo].some(n => !IM[n])); // si el jugador llega antes que el dibujo, se le espera

// ---------- escenario ----------
const TOPE = NIVEL.largo - W + 300, KP = 1.15, trozos = []; // el suelo pisado está 50 px por debajo del borde de la lámina
let azarFijo = 7; const rnd = () => (azarFijo = azarFijo * 16807 % 2147483647) / 2147483647;
function mosaico(c, im, x0, w, y, h, k) { // repite la lámina en espejo, sin costura
  const p = im.width * k;
  for (let n = Math.floor(x0 / p); n * p < x0 + w; n++) { c.save(); c.translate(n * p - x0 + (n & 1 ? p : 0), y); c.scale(n & 1 ? -1 : 1, 1); c.drawImage(im, 0, 0, p + 1, h); c.restore(); }
}
const KT = TACTIL ? .6 : 1, FONDO = 1090; // a cuánto se guarda el terreno ya pintado
function lamina(x, y, w, h, pinta) { const c = document.createElement('canvas'); c.width = w * KT; c.height = h * KT; const q = c.getContext('2d'); q.scale(KT, KT); q.translate(-x, -y); pinta(q); const r = { x, y, w, h, c }; return r; } // pinta en coordenadas del nivel
function pared(q, x, w, y, h, k) { q.save(); q.translate(x, 0); mosaico(q, IM.acantilado, x, w, y, h, k); q.restore(); }
const roto = (n, m) => Array.from({ length: n + 1 }, () => rnd() * m);
function suelo(a, b, desde, hasta) { // un trozo de terreno: el camino de losas sigue las cuestas y debajo hay acantilado
  const paso = 16, xs = []; for (let x = desde; x <= hasta; x += paso) xs.push(x); const arriba = Math.min(...xs.map(piso)) - 50 * KP - 6;
  trozos.push(lamina(desde, arriba, hasta - desde, FONDO - arriba, q => {
    q.save(); q.beginPath(); q.moveTo(desde, FONDO); for (const x of xs) q.lineTo(x, piso(x) + 40); q.lineTo(hasta, FONDO); q.clip();
    pared(q, desde, hasta - desde, 640, 460, 1.25);
    for (const x of xs) { const s = q.createLinearGradient(0, piso(x) + 40, 0, piso(x) + 330); s.addColorStop(0, '#0009'); s.addColorStop(.5, '#0002'); s.addColorStop(1, '#0000'); q.fillStyle = s; q.fillRect(x, piso(x) + 30, paso + .5, 400); } q.restore();
    const im = IM.puente, p = im.width * KP; // la lámina del puente, en tiras que se inclinan con la cuesta
    for (const x of xs) { const m = (piso(x + paso) - piso(x)) / paso; if (Math.abs(m) > 1.6) continue; const n = Math.floor(x / p), u = x - n * p, sx = Math.min(im.width - paso / KP - 1, (n & 1 ? p - u - paso : u) / KP);
      q.save(); q.transform(1, m, 0, 1, x, piso(x) - 50 * KP); if (n & 1) { q.translate(paso, 0); q.scale(-1, 1); } q.drawImage(im, Math.max(0, sx), 0, paso / KP + 1, im.height, 0, 0, paso + 1, im.height * KP); q.restore(); }
    for (let i = 1; i < R.length; i++) if (R[i][0] - R[i - 1][0] <= 20 && R[i][0] > desde - 200 && R[i][0] < hasta + 200) { // escalón: lo remata un sillar
      const izq = R[i][1] < R[i - 1][1], d = izq ? -1 : 1, x = R[izq ? i : i - 1][0], alto = Math.min(R[i][1], R[i - 1][1]), bajo = Math.max(R[i][1], R[i - 1][1]), y0 = alto - 50 * KP;
      let l = q.createLinearGradient(x, 0, x + d * 130, 0); l.addColorStop(0, '#000b'); l.addColorStop(1, '#0000'); q.fillStyle = l; q.fillRect(d > 0 ? x : x - 130, bajo - 50, 130, 104); // su sombra en el camino de abajo
      for (let y = 4, h; y < 235; y += h) { h = 15 + rnd() * 16; const w = 12 + rnd() * 26 + y * .05, sx = 200 + rnd() * 1500; q.drawImage(im, sx, y / KP, (w + 14) / KP, h / KP, d > 0 ? x - 14 : x - w, y0 + y, w + 14, h + .5); } // piedras que asoman, cada una a su aire
      l = q.createLinearGradient(x, 0, x + d * 40, 0); l.addColorStop(0, '#0000'); l.addColorStop(1, '#0008'); q.fillStyle = l; q.globalCompositeOperation = 'source-atop'; q.fillRect(d > 0 ? x : x - 40, y0, 40, bajo - 50 - y0); q.globalCompositeOperation = 'source-over';
      const e = IM.escombro, eh = 104, ew = e.width * eh / e.height; q.save(); q.translate(x + d * 4, bajo - 52); q.scale(d, 1); q.drawImage(e, 0, 0, ew, eh); q.restore();
    }
    const mella = (x, d) => { const r = roto(17, 34); q.globalCompositeOperation = 'destination-out'; q.fillStyle = '#000'; q.beginPath(); q.moveTo(x - d * 60, arriba - 9); r.forEach((v, i) => q.lineTo(x + d * (v + i * 1.5), arriba + (FONDO - arriba) * i / 17)); q.lineTo(x - d * 60, FONDO + 9); q.fill(); q.globalCompositeOperation = 'source-atop'; const s = q.createLinearGradient(x, 0, x + d * 100, 0); s.addColorStop(0, '#000d'); s.addColorStop(1, '#0000'); q.fillStyle = s; q.fillRect(x - 200, arriba, 400, FONDO); };
    if (desde === a) mella(a, 1); if (hasta === b) mella(b, -1);
  }));
}
function mesa([x, w, y]) { // repisa: una peña que sale de detrás del camino, más ancha por abajo, con el mismo suelo encima
  const pie = Math.max(piso(x), piso(x + w)) + 10, vuelo = 90, x0 = x - vuelo, an = w + 2 * vuelo, y0 = y - 40, al = pie - y0, n = 10, yy = i => y + 6 + (pie - y) * i / n, lado = () => { let o = 26; return Array.from({ length: n + 1 }, (_, i) => o = Math.max(4, Math.min(vuelo - 4, 24 - 20 * Math.sin(Math.min(1, i / 3) * 3.14) + i * 4.5 + rnd() * 22))); }, l = lado(), r = lado();
  mesas.push(lamina(x0, y0, an, al, q => {
    q.beginPath(); q.moveTo(x - 20, y); l.forEach((v, i) => { q.lineTo(x - v, yy(i)); q.lineTo(x - v + 9, yy(i) + 13); }); for (let i = n; i >= 0; i--) { q.lineTo(x + w + r[i] - 9, yy(i) + 13); q.lineTo(x + w + r[i], yy(i)); } q.lineTo(x + w + 20, y); q.closePath(); q.save(); q.clip();
    pared(q, x0, an, y - 60, 470, 1.3); q.globalCompositeOperation = 'lighter'; pared(q, x0, an, y - 60, 470, 1.3); q.globalCompositeOperation = 'multiply'; q.fillStyle = '#ffc79c'; q.fillRect(x0, y0, an, al); q.globalCompositeOperation = 'source-over'; // la luz de la lava
    let s = q.createLinearGradient(0, y, 0, y + 120); s.addColorStop(0, '#000a'); s.addColorStop(1, '#0000'); q.fillStyle = s; q.fillRect(x0, y0, an, al);
    for (const [a, b] of [[x0, x + 70], [x0 + an, x + w - 70]]) { s = q.createLinearGradient(a, 0, b, 0); s.addColorStop(0, '#000c'); s.addColorStop(1, '#0000'); q.fillStyle = s; q.fillRect(x0, y0, an, al); } q.restore();
    const im = IM.puente, sx = 60 + rnd() * (im.width - an / .8 - 120), borde = [[x - 26, y + 16]]; // las losas, con todo el canto roto
    for (let i = 0; i <= 26; i++) borde.push([x - 18 + (w + 36) * i / 26, y - 17 - rnd() * 6 * (i % 26 ? 1 : 0)]); borde.push([x + w + 30, y + 4], [x + w + 24, y + 26]); for (let i = 0; i <= 22; i++) borde.push([x + w + 14 - (w + 32) * i / 22, y + 34 + rnd() * 20]);
    q.save(); q.beginPath(); borde.forEach(p => q.lineTo(...p)); q.clip(); q.drawImage(im, sx, 2, an / .8, 112, x0, y - 25, an, 86); q.restore();
  }));
}
const mesas = [], R = NIVEL.relieve;
function escena() {
  for (const [a, b] of NIVEL.tramos) for (let x = a; x < b; x += 1600) suelo(a, b, x, x + 1600 < b ? x + 1604 : b); NIVEL.repisas.forEach(mesa); // cada trozo pisa un poco al siguiente: sin raya
}
const lamas = (l, c) => { for (const r of l) if (r.x < c + W && r.x + r.w > c) g.drawImage(r.c, r.x - c, r.y, r.w, r.h); };
// lo que hay en el camino, detrás de los personajes: no estorba ni se pisa
const ALTO = { estandarte2: 430, brasero: 290, columna: 330 };
function capa(n, x, y, k) { const i = IM[n]; if (i && x < W && x + i.width * k > 0) g.drawImage(i, x, y, i.width * k, i.height * k); }
function adorno([x, n], c, t) {
  if (x < c - 400 || x > c + W + 400) return; const i = IM[n], k = ALTO[n] / i.height, px = x - c, y = piso(x) - 27 - ALTO[n];
  if (n !== 'brasero') return capa(n, px - (n === 'columna' ? i.width * k / 2 : 60 * k), y, k);
  if (J.braseros.some(b => b.roto && b.x === x)) return void g.drawImage(i, 0, 292, i.width, i.height - 292, px - i.width * k / 2, y + 292 * k, i.width * k, (i.height - 292) * k); // roto: solo queda el pie
  const f = 292, v = 1 + .05 * Math.sin(t * 9 + x) + .03 * Math.sin(t * 23 + x * 2), x0 = px - i.width * k / 2, an = i.width * k; // el fuego se estira; la pila, quieta
  g.drawImage(i, 0, 0, i.width, f, x0, y + f * k * (1 - v), an, f * k * v + 1); g.drawImage(i, 0, f, i.width, i.height - f, x0, y + f * k, an, (i.height - f) * k);
  g.save(); g.globalCompositeOperation = 'lighter'; const l = g.createRadialGradient(px, y + 90, 0, px, y + 90, 330 * v); l.addColorStop(0, 'rgba(255,120,30,.28)'); l.addColorStop(1, 'rgba(255,80,10,0)'); g.fillStyle = l; g.fillRect(px - 350, y - 260, 700, 700); g.restore();
}
const ascuas = Array.from({ length: 70 }, () => ({ x: Math.random() * W, y: Math.random() * H, v: 30 + Math.random() * 90, f: Math.random() * 6, r: 1 + Math.random() * 2.4 }));

// ---------- sonido ----------
let ac = null, sonando = true; const SON = {};
function suena(n, v = 1, tono = 1) {
  if (!ac || !sonando) return; const s = n.length > 1 && Array.isArray(n) ? n[Math.random() * n.length | 0] : n;
  const a = (SON[s] ||= new Audio(`arte/son/${s}.mp3`)).cloneNode(); a.volume = Math.min(1, v); a.playbackRate = tono * (.95 + Math.random() * .1); a.play().catch(() => {});
}
let ambiente = null;

// ---------- mandos ----------
const M = { izq: 0, der: 0, abajo: 0, bloqueo: 0 }, P = {}, TECLA = { KeyA: 'izq', ArrowLeft: 'izq', KeyD: 'der', ArrowRight: 'der', Space: 'salto', ArrowUp: 'salto', KeyW: 'salto', KeyS: 'abajo', ArrowDown: 'abajo', KeyJ: 'tajo', KeyL: 'bloqueo', KeyK: 'reto' };
['KeyU', 'KeyI', 'KeyO', 'KeyH', 'KeyY', 'KeyN'].forEach((t, i) => { const a = ACCIONES[i]; if (!a) return; TECLA[t] = 'a' + i; const b = document.createElement('button'); b.dataset.k = 'a' + i; b.setAttribute('aria-label', a.nombre + (a.mana ? `, ${a.mana} de maná` : '')); b.innerHTML = `<img src="arte/ui/${a.icono}.webp" alt=""><span><small>${t[3]}</small></span>`; if (a.mana) b.append(Object.assign(document.createElement('em'), { textContent: a.mana })); $('acciones').append(b); });
if (TACTIL) $('texto').innerHTML = 'Cruza el puente y acaba con el Verdugo.<br>Dos toques en una flecha y corres. Tres tajos seguidos, combo.<br>Para el golpe con la guardia a su altura y contesta con un tajo: hace el doble de daño.'; // sin teclas
else if (ACCIONES.length) $('texto').append(document.createElement('br'), ACCIONES.map((a, i) => 'UIOHYN'[i] + ' ' + a.nombre.toLowerCase()).join(' · ') + '.');
if (MODOS.botin) $('texto').append(document.createElement('br'), 'El maná solo lo sueltan los jefes: guarda los hechizos.');
const aprieta = (k, si) => { if (k in M) M[k] = si ? 1 : 0; else if (si) P[k] = true; document.querySelector(`[data-k=${k}]`)?.classList.toggle('dado', !!si); };
addEventListener('keydown', e => {
  if (e.code === 'KeyP' && !e.repeat && J) { pausa = !pausa; return; }
  const k = TECLA[e.code]; if (!k || !$('cartel').hidden) return; e.preventDefault(); if (!e.repeat) aprieta(k, true);
});
addEventListener('keyup', e => { const k = TECLA[e.code]; if (k) aprieta(k, false); });
const suelta = () => { for (const k in M) aprieta(k, false); };
addEventListener('blur', suelta);
const DE_PIE = matchMedia('(pointer: coarse) and (orientation: portrait)'); // en vertical no se juega: la partida espera a que se gire el móvil
DE_PIE.onchange = () => { suelta(); if (ambiente) DE_PIE.matches ? ambiente.pause() : ambiente.play().catch(() => {}); };
if (document.fullscreenEnabled && screen.orientation?.lock) { // Android lo gira solo, aunque tenga el giro bloqueado; el iPhone no deja
  $('girar').hidden = false; $('girar').onclick = () => document.documentElement.requestFullscreen().then(() => screen.orientation.lock('landscape')).catch(() => { $('girar').hidden = true; });
}
for (const b of document.querySelectorAll('[data-k]')) {
  b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture(e.pointerId); aprieta(b.dataset.k, true); };
  b.onpointerup = b.onpointercancel = () => aprieta(b.dataset.k, false);
  b.tabIndex = -1; // con teclado ya está su tecla
}
if (JUGADORES.length > 1) for (const q of JUGADORES) { // solo hay que elegir si hay más de uno
  const b = document.createElement('button'); b.textContent = NOMBRES[q]; b.setAttribute('aria-pressed', q === quien); $('quien').append(b);
  b.onclick = () => { quien = localStorage.pasoQuien = q; for (const o of $('quien').children) o.setAttribute('aria-pressed', o === b); };
}
$('jugar').onclick = () => {
  if (!ac) { ac = true; ambiente = new Audio('arte/son/puente1.mp3'); ambiente.loop = true; ambiente.volume = .35; ambiente.play().catch(() => {}); }
  J = nuevo(HOJAS, Math.random, quien); cosas = []; cam = 0; pausa = false; $('cartel').hidden = true; $('mandos').hidden = false; $('jugar').blur();
};
function cartel(t, x) { $('titulo').textContent = t; $('texto').textContent = x; $('jugar').textContent = 'Otra vez'; $('cartel').hidden = false; $('jugar').focus(); }

// ---------- sucesos ----------
const COLOR = { vida: '#ff6a55', mana: '#76b6ff' };
function brasas(x, y, n, v) { for (let i = 0; i < n; i++) cosas.push({ chispa: 1, x, y, vx: (Math.random() - .5) * 2 * v, vy: -200 - Math.random() * 600, t: 0, vida: .4 + Math.random() * .5 }); }
function salpica(x, y, lado, celda, tam, vida, giro = 0) { cosas.push({ x, y, lado, celda, tam, vida, t: 0, giro }); }
function atiende(s) {
  if (s.q === 'tajo') s.p.accion ? suena(['jadeo1', 'jadeo2'], .7, 1.1) : suena(['tajo1', 'tajo2'], .7, 1.1);
  if (s.q === 'conjura') suena('fuego1', .6, 1.4);
  if (s.q === 'sinmana') { suena('paso2', .5, .6); vacio = .5; }
  if (s.q === 'furia') { suena('ruge1', 1, .85); tiembla = 10; }
  if (s.q === 'zona') { suena('bombo1', 1, .9); suena('fuego1', 1, .8); tiembla = 20; cosas.push({ zona: s.alcance, x: s.x, y: s.y, t: 0, vida: .7 }); brasas(s.x, s.y, 40, 900); }
  if (s.q === 'rompe') { suena('hacha1', .8); suena('fuego1', .5, 1.3); brasas(s.x, s.y, 24, 500); }
  if (s.q === 'coge') { s.que === 'vida' ? suena('jadeo2', .6, .9) : suena('acero3', .35, 1.7); cosas.push({ num: '+' + s.cuanto * 10, col: COLOR[s.que], tam: 46, x: s.x, y: s.y - 160, t: 0, vida: 1 }); }
  if (s.q === 'amaga') suena(['grune1', 'grune2'], .4, FICHAS[s.p.tipo].jefe || FICHAS[s.p.tipo].capitan ? .75 : 1);
  if (s.q === 'cierra') { suena('ruge1', .8, .75); cosas.push({ num: `Vence a ${NOMBRES[s.p.tipo]} para pasar`, col: '#ffb36a', tam: 54, x: s.x - 120, y: s.y - 260, t: 0, vida: 1.8 }); }
  if (s.q === 'reto') s.p.anim === 'guardia' ? suena('acero2', .5, .7) : suena('ruge1', s.p.anim === 'rabia' ? 1 : .7);
  if (s.q === 'salto') suena(['jadeo1', 'jadeo2'], .5);
  if (s.q === 'cae') suena('paso2', .7, .8);
  if (s.q === 'lava') { suena('quejaB2', .8); suena('fuego1', .8); tiembla = 14; for (let i = 0; i < 26; i++) cosas.push({ chispa: 1, x: s.x, y: 1000, vx: (Math.random() - .5) * 500, vy: -300 - Math.random() * 700, t: 0, vida: 1 }); }
  if (s.q === 'lanza') suena('fuego1', .7, s.p.q === 'golpe' ? 1.7 : 1.2);
  if (s.q === 'choca') {
    para = .09; tiembla = 9; suena(['acero1', 'acero2', 'acero3'], .8);
    for (let i = 0; i < 22; i++) cosas.push({ chispa: 1, x: s.x, y: s.y, vx: s.lado * (Math.random() - .25) * 900, vy: -Math.random() * 620, t: 0, vida: .3 + Math.random() * .4 });
  }
  if (s.q === 'golpe') {
    if (MODOS.golpes) cosas.push({ num: Math.round(s.dano * 10) + (s.critico ? '!' : ''), col: JUGADORES.includes(s.a) ? '#ff5a45' : s.critico ? '#ffd23e' : '#fff3dc', tam: s.critico ? 82 : 50, x: s.x + (Math.random() - .5) * 60, y: s.y - 150, t: 0, vida: s.critico ? 1.1 : .8 });
    para = s.mata ? .13 : .07; tiembla = s.mata ? 14 : 8;
    suena(['carne1', 'carne2', 'carne3'], .9); if (s.mata) suena('hueso1', .8);
    suena(JUGADORES.includes(s.a) ? (s.mata ? 'muereB1' : ['quejaB1', 'quejaB2']) : s.mata ? 'muereO1' : ['quejaO1', 'quejaO2'], .7, FICHAS[s.a].jefe ? .8 : 1);
    salpica(s.x + s.lado * 90, s.y, s.lado, Math.random() * 5 | 0, 330, .34); salpica(s.x, s.y, s.lado, 21 + (Math.random() * 3 | 0), 250, .22);
    if (s.mata) { salpica(s.x + s.lado * 40, s.y - 60, s.lado, 18, 340, .45); }
  }
}

// ---------- dibujo ----------
function figura(p, x) {
  const a = HOJAS[p.tipo][p.anim]; let c = a.f[cuadro(a, p.t)]; if (!IM[p.tipo + (c[6] || '')]) c = HOJAS[p.tipo].herido.f.at(-1); // su muerte aún se está bajando
  const [sx, sy, w, h, dx, dy, pag] = c, cada = p === J.yo ? 1 : -1; // los rivales están dibujados mirando a la izquierda
  g.save(); g.translate(x, p.y); g.scale(p.mira * cada * E, E); g.drawImage(IM[p.tipo + (pag || '')], sx * K, sy * K, w * K, h * K, dx, dy, w, h); g.restore();
}
function sombra(p, x) { // en el suelo que tenga debajo
  let y = null; for (const [a, w, ry] of NIVEL.repisas) if (p.x > a && p.x < a + w && p.y <= ry + 2) y = ry;
  if (y === null && tramo(p.x)) y = piso(p.x); if (y === null) return;
  const k = Math.max(.35, 1 - (y - p.y) / 700); g.fillStyle = `rgba(0,0,0,${.5 * k})`; g.beginPath(); g.ellipse(x, y + 2, 165 * k, 20 * k, 0, 0, 7); g.fill();
}
function estela(p, x) { // arco de acero: tapa los dos cuadros en que el vídeo pierde la hoja
  if (!['tajo', 'tajoanda', 'contra', 'cruzado', 'tajocorre'].includes(p.anim)) return; const a = HOJAS[p.tipo][p.anim], i = cuadro(a, p.t), [i0, i1] = a.pega, f = (i - i0 + 2) / (i1 - i0 + 3); if (f < 0 || f > 1) return;
  g.save(); g.translate(x + p.mira * 20, p.y - 345 * E); g.scale(p.mira, .2); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  for (let k = 0; k < 9; k++) { g.strokeStyle = `rgba(255,${205 - k * 9},${150 - k * 13},${(1 - f) * .16})`; g.lineWidth = 60 - k * 5; g.beginPath(); g.arc(0, 0, 330 + k * 9, Math.PI * (.95 - f * .75), Math.PI * (-.08 - f * .02), true); g.stroke(); }
  g.restore();
}
const FRIO = { luz: ['235,250,255', '110,190,255', '50,70,255'], lengua: ['120,190,255', '190,230,255', '80,140,255', '60,60,255'] }; // el de los rivales, azul: se distingue de la lava
const FUEGO = { luz: ['255,250,220', '255,170,60', '255,50,10'], lengua: ['255,150,60', '255,235,170', '255,120,30', '200,20,0'] }; // el del jugador
function luz(px, py, r, c, L = FUEGO.luz) { const d = g.createRadialGradient(px, py, 0, px, py, r); d.addColorStop(0, `rgba(${L[0]},${c})`); d.addColorStop(.25, `rgba(${L[1]},${c * .8})`); d.addColorStop(1, `rgba(${L[2]},0)`); g.fillStyle = d; g.fillRect(px - r, py - r, r * 2, r * 2); }
function lengua(px, y0, al, a, dx, C = FUEGO.lengua, f = 1) { // una llama pegada al suelo, con la punta desviada dx
  const d = g.createLinearGradient(0, y0, 0, y0 - al); [[0, .12], [.18, .55], [.5, .38], [1, 0]].forEach(([p, o], i) => d.addColorStop(p, `rgba(${C[i]},${o * f})`)); g.fillStyle = d;
  const punta = px + dx; g.beginPath(); g.moveTo(px, y0); g.bezierCurveTo(px - a * 2.2, y0, px - a, y0 - al * .5, punta, y0 - al); g.bezierCurveTo(px + a, y0 - al * .45, px + a * 2.2, y0, px, y0); g.fill();
}
function hechizo(h, x) {
  const C = h.accion ? FUEGO : FRIO, k = h.accion ? 1.35 : 1;
  g.save(); g.globalCompositeOperation = 'lighter'; const nace = Math.min(1, h.t * 8);
  if (h.q === 'golpe') for (let i = 7; i >= 0; i--) luz(x - h.mira * i * 26 * k, h.y + Math.sin(h.t * 22 + i) * 5 * i / 3, (74 - i * 7) * nace * k, i ? .34 - i * .035 : .95, C.luz);
  else for (let i = 0; i < 9; i++) { // cada llama a su aire
    const px = x - h.mira * i * 21, y0 = h.y + 4 + Math.sin(i * 5) * 5;
    lengua(px, y0, (165 - i * 14) * nace * (.62 + .38 * Math.sin(h.t * 19 + i * 2.4)), 17 - i, -h.mira * (10 + 16 * Math.sin(h.t * 13 + i * 1.7)), C.lengua);
    luz(px, y0 - 14, (62 - i * 5) * nace, .3 - i * .025, C.luz);
  }
  g.restore();
}
function estallido(s, x, f) { // la llamarada corre por el suelo hacia los dos lados
  g.save(); g.globalCompositeOperation = 'lighter'; const llega = s.zona * Math.min(1, f * 2.4); luz(x, s.y - 60, 420 * (.5 + f), (1 - f) * .8);
  for (let i = -11; i <= 11; i++) { const px = i / 11 * s.zona, a = Math.abs(px) / s.zona; if (Math.abs(px) <= llega) lengua(x + px, s.y + 4, (330 - 150 * a) * Math.min(1, (1 - f) * 1.7) * (.75 + .25 * Math.sin(s.t * 26 + i * 2)), 30, Math.sign(i) * 24, FUEGO.lengua, 1.4 * (1 - f)); }
  g.restore();
}
function suelto(b, x) { // lo que cae al suelo: parpadea antes de irse
  if (b.t > 7.5 && (b.t * 8 | 0) % 2) return; const y = b.y - 46 + (b.y === b.suelo ? Math.sin(b.t * 4) * 6 : 0), i = IM['ui/' + (b.q === 'vida' ? 'pocion' : 'mana')], r = 74;
  g.save(); g.globalCompositeOperation = 'lighter'; luz(x, y, 95, .5, b.q === 'vida' ? ['255,190,170', '255,70,50', '160,0,0'] : ['200,230,255', '70,140,255', '0,20,200']); g.restore(); g.drawImage(i, x - r / 2, y - r / 2, r, r);
}
function pinta(dt) {
  const t = J.t; g.setTransform(esc, 0, 0, esc, 0, 0); g.globalAlpha = 1;
  tiembla *= Math.pow(.001, dt); g.translate((Math.random() - .5) * tiembla, (Math.random() - .5) * tiembla);
  const c = Math.round(cam * 2) / 2;
  g.drawImage(IM.cielo, -c / TOPE * (IM.cielo.width * 1.25 - W), -70, IM.cielo.width * 1.25, IM.cielo.height * 1.25); mosaico(g, IM.montes, c * .12, W, 65, 532, .95); mosaico(g, IM.ruinas, c * .26 + 380, W, -20, 857, .85);
  for (let n = Math.floor(c * .45 / 3300); n * 3300 < c * .45 + W + 700; n++) { capa('rocas_izq', n * 3300 - c * .45 - 700, -60, .9); capa('rocas_der', n * 3300 + 1750 - c * .45, -60, .9); }
  g.save(); g.filter = 'none'; g.globalAlpha = .75; mosaico(g, IM.lava, c * .55 + 300, W, 745 + Math.sin(t * .9) * 4, 260, 1.1); g.restore();
  { const s = g.createLinearGradient(0, 660, 0, 800); s.addColorStop(0, '#1a060300'); s.addColorStop(1, '#1a060399'); g.fillStyle = s; g.fillRect(0, 660, W, 425); }
  lamas(mesas, c); lamas(trozos, c); for (const a of NIVEL.adornos) adorno(a, c, t);
  const vivos = J.malos.filter(m => m.x > c - 500 && m.x < c + W + 500 && HOJAS_DE[m.tipo].every(n => IM[n]));
  for (const m of vivos) sombra(m, m.x - c); if (!J.yo.hundido) sombra(J.yo, J.yo.x - c);
  for (const m of vivos.filter(m => m.vida <= 0)) figura(m, m.x - c);
  for (const m of vivos.filter(m => m.vida > 0)) figura(m, m.x - c);
  for (const b of J.botin) suelto(b, b.x - c);
  if (J.yo.furia > 0 && J.yo.vida > 0) { g.save(); g.globalCompositeOperation = 'lighter'; luz(J.yo.x - c, J.yo.y - 190, 300 + 20 * Math.sin(t * 17), Math.min(1, J.yo.furia) * .55); g.restore(); if (Math.random() < .5) cosas.push({ chispa: 1, x: J.yo.x + (Math.random() - .5) * 150, y: J.yo.y - Math.random() * 300, vx: 0, vy: -500, t: 0, vida: .5 }); }
  if (!J.yo.hundido && (J.yo.intocable <= 0 || J.yo.anim === 'herido' || J.yo.vida <= 0 || (t * 14 | 0) % 2)) { figura(J.yo, J.yo.x - c); estela(J.yo, J.yo.x - c); }
  for (const h of J.tiros) hechizo(h, h.x - c);
  mosaico(g, IM.lava, c * 1.04, W, 965 + Math.sin(t * 1.3) * 5, 167, 1);
  for (const s of cosas) {
    s.t += dt; const f = s.t / s.vida; if (f > 1) continue;
    if (s.zona) { estallido(s, s.x - c, f); continue; }
    if (s.num) continue; // los números van encima de todo
    if (s.chispa) { s.vy += 1500 * dt; s.x += s.vx * dt; s.y += s.vy * dt; g.fillStyle = `rgba(255,${190 - f * 130},60,${1 - f})`; g.beginPath(); g.arc(s.x - c, s.y, 7 * (1 - f) + 1, 0, 7); g.fill(); continue; }
    g.save(); g.globalAlpha = Math.min(1, (1 - f) * 2); g.translate(s.x - c, s.y); g.scale(s.lado * (.65 + f * .5), .65 + f * .5); g.drawImage(IM.sangre, s.celda % 8 * 256, (s.celda / 8 | 0) * 256, 256, 256, -s.tam / 2, -s.tam / 2, s.tam, s.tam); g.restore();
  }
  cosas = cosas.filter(s => s.t < s.vida);
  mosaico(g, IM.cuelga, c * 1.3 + 700, W, -240, 454, .85); mosaico(g, IM.picos, c * 1.3, W, 945, 207, .8); // lo más cercano pasa más deprisa que el puente
  capa('arco', -430 - c * 1.3, 0, 1.08); capa('cueva', 1450 - (c - TOPE) * 1.3, 0, 1);
  g.globalCompositeOperation = 'lighter';
  for (const a of ascuas) { a.y -= a.v * dt; if (a.y < -10) { a.y = H + 10; a.x = Math.random() * W; } g.fillStyle = `rgba(255,${120 + 60 * Math.sin(t * 5 + a.f)},40,.65)`; g.beginPath(); g.arc(((a.x + Math.sin(t + a.f) * 40 - c * .8) % W + W) % W, a.y, a.r, 0, 7); g.fill(); }
  const l = g.createLinearGradient(0, H, 0, 560); l.addColorStop(0, 'rgba(255,90,20,.20)'); l.addColorStop(1, 'rgba(255,90,20,0)'); g.fillStyle = l; g.fillRect(0, 560, W, 520);
  g.globalCompositeOperation = 'source-over';
  const v = g.createRadialGradient(W / 2, H / 2, 560, W / 2, H / 2, 1180); v.addColorStop(0, '#0000'); v.addColorStop(1, '#000b'); g.fillStyle = v; g.fillRect(-20, -20, W + 40, H + 40);
  for (const s of cosas) if (s.num) { const f = s.t / s.vida; g.globalAlpha = Math.min(1, (1 - f) * 2.5); letrero(s.num, s.x - c, s.y - 110 * (1 - (1 - f) ** 3), s.tam * (1 + .5 * Math.max(0, 1 - s.t * 9)), 'center', s.col); } g.globalAlpha = 1;
  barra(60, 54, quien === 'barbaro' ? 'BARBARIAN' : NOMBRES[quien].toUpperCase(), J.yo.vida, FICHAS[quien].vida, '#b3211a');
  if (CON_MANA) { vacio -= dt; barra(60, 106, '', J.yo.mana, MANA, vacio > 0 && (vacio * 12 | 0) % 2 ? '#c9d8ff' : '#2456b8'); ACCIONES.forEach((a, i) => { const b = document.querySelector(`[data-k=a${i}]`), sin = J.yo.mana < a.mana; if (b.classList.contains('sin') !== sin) b.classList.toggle('sin', sin); }); }
  const jefe = J.malos.find(m => !m.raso && m.vida > 0 && (FICHAS[m.tipo].jefe || FICHAS[m.tipo].capitan) && Math.abs(m.x - J.yo.x) < 1500); if (jefe) barra(W - 60 - 520, 54, NOMBRES[jefe.tipo].toUpperCase(), jefe.vida, FICHAS[jefe.tipo].vida, '#8a4a12');
  if (!pausa && faltan()) letrero('Cargando…', W / 2, H / 2, 60, 'center');
  if (pausa) { g.fillStyle = '#0009'; g.fillRect(0, 0, W, H); letrero('Pausa', W / 2, H / 2, 90, 'center'); }
}
function letrero(s, x, y, t, al = 'left', col = '#f0ddb6') { g.font = `600 ${t}px Cormorant, Georgia, serif`; g.textAlign = al; g.lineWidth = 6; g.strokeStyle = '#000c'; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y); }
function barra(x, y, n, v, max, col) { // el marco es la vara de El descenso: las puntas enteras y el centro estirado
  letrero(n, x, y, 36); const i = IM['ui/vara'], y0 = y + 10, p = 53; g.fillStyle = '#090606'; g.fillRect(x + 25, y0 + 10, 470, 28); g.fillStyle = col; g.fillRect(x + 25, y0 + 10, 470 * Math.max(0, v) / max, 28); g.fillStyle = '#fff2'; g.fillRect(x + 25, y0 + 10, 470 * Math.max(0, v) / max, 9);
  g.drawImage(i, 0, 0, 60, 54, x, y0, p, 48); g.drawImage(i, 60, 0, 360, 54, x + p, y0, 520 - 2 * p, 48); g.drawImage(i, 420, 0, 60, 54, x + 520 - p, y0, p, 48);
}

// ---------- bucle ----------
const PASO = 1 / 120; let antes = 0, resto = 0, pie = 0;
function vuelta(ahora) {
  requestAnimationFrame(vuelta); const dt = Math.min(.05, (ahora - antes) / 1000); antes = ahora; if (!J) return;
  if (DE_PIE.matches) return;
  if (pausa) return pinta(0);
  avanza(dt); pinta(dt);
}
function avanza(dt) {
  if (para > 0) { para -= dt; return; } // el parón del golpe
  if (faltan()) return;
  if (!hayTarde()) { delete P.reto; ACCIONES.forEach((a, i) => { if (HOJAS[quien][a.anim].f.some(f => !IM[quien + (f[6] || '')])) delete P['a' + i]; }); }
  resto += dt;
  while (resto >= PASO) {
    resto -= PASO; const antesFase = J.fase; paso(J, PASO, { ...M, ...P }); for (const k in P) delete P[k]; J.sucesos.forEach(atiende);
    if (['anda', 'corre'].includes(J.yo.anim) && (pie -= PASO) < 0) { pie = dura(HOJAS[quien][J.yo.anim]) / 2; suena(['paso1', 'paso3'], .35); }
    if (antesFase !== J.fase) { if (J.fase === 'gana') suena('cuerno1', .8); const f = J; setTimeout(() => { if (J === f) J.fase === 'gana' ? cartel('El puente es tuyo', `Has derribado a ${J.bajas} enemigos en ${Math.round(J.fin)} segundos.`) : cartel('Has caído', `${NOMBRES[J.malos.at(-1).tipo]} sigue en pie al final del puente.`); }, 2200); }
  }
  const meta = Math.max(0, Math.min(TOPE, J.yo.x - W * .4 + J.yo.mira * 90)); cam += (meta - cam) * (1 - Math.pow(.02, dt));
}
requestAnimationFrame(vuelta);
