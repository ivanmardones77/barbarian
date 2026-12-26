// Dibujo, sonido y mandos. Las reglas están en reglas.js.
const { E, SUELO, NIVEL, FICHAS, NOMBRES, JUGADORES, nuevo, paso, cuadro, dura } = REGLAS, $ = id => document.getElementById(id);
const W = 1920, H = 1080, lienzo = $('c'), g = lienzo.getContext('2d');
let esc = 1, J = null, cam = 0, tiembla = 0, para = 0, cosas = [], pausa = false;
function mide() {
  const w = innerWidth, h = innerHeight, f = Math.min(w / W, h / H), d = Math.min(devicePixelRatio || 1, 2);
  lienzo.style.width = W * f + 'px'; lienzo.style.height = H * f + 'px'; lienzo.width = W * f * d; lienzo.height = H * f * d; esc = f * d;
}
addEventListener('resize', mide); mide();

// ---------- carga ----------
const TACTIL = matchMedia('(pointer: coarse)').matches, K = TACTIL ? .5 : .8; // a cuánto están guardadas las hojas: .8 es su tamaño justo a 1080p; el móvil lleva menos
const IM = {}, HOJAS_DE = Object.fromEntries(Object.keys(HOJAS).map(q => [q, [...new Set(Object.values(HOJAS[q]).flatMap(a => a.f.map(f => q + (f[6] || ''))))]]));
let quien = JUGADORES.includes(localStorage.pasoQuien) ? localStorage.pasoQuien : JUGADORES[0]; // con quién se juega
const tardeDe = q => { const de = l => new Set(l.flatMap(a => HOJAS[q][a].f.map(f => q + (f[6] || '')))), GES = ['reto', 'rabia', 'guardia', 'reto2', 'muere'], antes = de(Object.keys(HOJAS[q]).filter(a => !GES.includes(a))); return [...de(GES)].filter(n => !antes.has(n)); };
const TARDE = tardeDe(quien), hayTarde = () => tardeDe(quien).every(n => IM[n]); // gestos y muerte: en hojas aparte, llegan con la partida empezada
const V = document.currentScript.src.split('?')[1] || ''; // versión de esta subida: que el navegador no mezcle dibujos viejos con medidas nuevas
const baja = n => new Promise((ok, mal) => { const i = new Image(), r = `arte/${TACTIL && HOJAS[n.replace(/\d+$/, '')] ? 'media/' : ''}${n}.webp?${V}`; i.onload = () => ok(i); i.onerror = () => mal(Error('No se ha podido abrir ' + r)); i.src = r; });
const trae = (nombres, avisa = () => {}) => nombres.map(n => { const p = baja(n); p.then(avisa, () => {}); return [n, p]; }) // se bajan todas a la vez
  .reduce((antes, [n, p]) => antes.then(() => p).then(i => createImageBitmap(i)).then(b => { IM[n] = b; g.drawImage(b, 0, 0, 1, 1); }), Promise.resolve()); // y se descomprimen de una en una; ya quedan en la gráfica, sin tirón al estrenarlas
const PRIMERO = [quien, NIVEL.malos[0][0]], primeras = [...PRIMERO.flatMap(q => HOJAS_DE[q]).filter(n => !TARDE.includes(n)), 'cielo', 'montes', 'ruinas', 'rocas_izq', 'rocas_der', 'puente', 'lava', 'estandarte2', 'brasero', 'columna', 'tablon', 'cadena', 'arco', 'picos', 'cuelga', 'ui/vara', 'sangre'], despues = ['cueva', ...TARDE, ...Object.keys(HOJAS).filter(q => !PRIMERO.includes(q)).flatMap(q => HOJAS_DE[q])];
let cargado = 0; const lista = trae(primeras, () => { $('jugar').textContent = `Cargando ${Math.round(++cargado / primeras.length * 100)} %`; }).then(escena);
const fallo = e => { pausa = true; $('titulo').textContent = 'Falta un archivo'; $('texto').textContent = e.message; $('jugar').hidden = true; $('cartel').hidden = false; };
const todo = lista.then(() => { $('jugar').textContent = 'Jugar'; $('jugar').disabled = false; return trae(despues); }); todo.catch(fallo); // los enemigos de más adelante llegan mientras se juega
const faltan = () => (J.yo.vida <= 0 && !hayTarde()) || HOJAS_DE[quien].some(n => !IM[n] && !tardeDe(quien).includes(n)) || J.malos.some(m => m.vida > 0 && m.x < J.yo.x + 1900 && HOJAS_DE[m.tipo].some(n => !IM[n])); // si el jugador llega antes que el dibujo, se le espera

// ---------- escenario ----------
const TOPE = NIVEL.largo - W + 300, KP = 1.15, YP = SUELO - 50 * KP, trozos = []; // el suelo pisado está 50 px por debajo del borde de la lámina
let azarFijo = 7; const rnd = () => (azarFijo = azarFijo * 16807 % 2147483647) / 2147483647;
function mosaico(c, im, x0, w, y, h, k) { // repite la lámina en espejo, sin costura
  const p = im.width * k;
  for (let n = Math.floor(x0 / p); n * p < x0 + w; n++) { c.save(); c.translate(n * p - x0 + (n & 1 ? p : 0), y); c.scale(n & 1 ? -1 : 1, 1); c.drawImage(im, 0, 0, p + 1, h); c.restore(); }
}
function trozo(x, w, y) { // un tramo de puente con los dos cantos rotos
  const c = document.createElement('canvas'), alto = IM.puente.height * KP; c.width = w + 80; c.height = alto; const q = c.getContext('2d');
  mosaico(q, IM.puente, x - 40, w + 80, 0, alto, KP);
  q.globalCompositeOperation = 'destination-in'; q.beginPath(); q.moveTo(30, 0);
  const borde = i => 14 + rnd() * 26 + i * i * 34;
  q.lineTo(w + 50, 0); for (let i = 0; i <= 8; i++) q.lineTo(w + 80 - borde(i / 8), i / 8 * alto);
  for (let i = 8; i >= 0; i--) q.lineTo(borde(i / 8), i / 8 * alto); q.fill();
  q.globalCompositeOperation = 'source-atop';
  for (const [a, b] of [[0, 90], [w + 80, w - 10]]) { const s = q.createLinearGradient(a, 0, b, 0); s.addColorStop(0, '#000d'); s.addColorStop(1, '#0000'); q.fillStyle = s; q.fillRect(0, 0, w + 80, alto); }
  trozos.push({ x: x - 40, y: y - 50 * KP, w: w + 80, c });
}
function escena() {
  for (const [a, b] of NIVEL.tramos) for (let x = a; x < b; x = b) trozo(a, b - a, SUELO);
}
// lo que hay en el puente, detrás de los personajes: no estorba ni se pisa
const ALTO = { estandarte2: 430, brasero: 290, columna: 330 }, ADORNOS = NIVEL.tramos.flatMap(([a, b]) => { const r = []; for (let x = a + 520; x < b - 150; x += 620) r.push(x); return r; }).map((x, i) => [x, ['estandarte2', 'brasero', 'columna'][i % 3]]);
function capa(n, x, y, k) { const i = IM[n]; if (i && x < W && x + i.width * k > 0) g.drawImage(i, x, y, i.width * k, i.height * k); }
function adorno([x, n], c, t) {
  if (x < c - 400 || x > c + W + 400) return; const i = IM[n], k = ALTO[n] / i.height, px = x - c, y = YP + 30 - ALTO[n];
  if (n !== 'brasero') return capa(n, px - (n === 'columna' ? i.width * k / 2 : 60 * k), y, k);
  const f = 292, v = 1 + .05 * Math.sin(t * 9 + x) + .03 * Math.sin(t * 23 + x * 2), x0 = px - i.width * k / 2, an = i.width * k; // el fuego se estira; la pila, quieta
  g.drawImage(i, 0, 0, i.width, f, x0, y + f * k * (1 - v), an, f * k * v + 1); g.drawImage(i, 0, f, i.width, i.height - f, x0, y + f * k, an, (i.height - f) * k);
  g.save(); g.globalCompositeOperation = 'lighter'; const l = g.createRadialGradient(px, y + 90, 0, px, y + 90, 330 * v); l.addColorStop(0, 'rgba(255,120,30,.28)'); l.addColorStop(1, 'rgba(255,80,10,0)'); g.fillStyle = l; g.fillRect(px - 350, y - 260, 700, 700); g.restore();
}
function repisa([x, w, y], c) { // tablón colgado del techo por dos cadenas
  if (x > c + W + 60 || x + w < c - 60) return; const i = IM.tablon, k = (w + 50) / i.width, m = IM.cadena, kc = .62, paso = 428 * kc;
  for (const px of [x + 26, x + w - 26]) for (let a = y - 6; a > 0; a -= paso) { const h = Math.min(paso, a); g.drawImage(m, 0, 4 + (paso - h) / kc, m.width, h / kc, px - c - 60 * kc, a - h, m.width * kc, h); }
  g.drawImage(i, x - 25 - c, y - 16, i.width * k, i.height * k);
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
const aprieta = (k, si) => { if (k in M) M[k] = si ? 1 : 0; else if (si) P[k] = true; document.querySelector(`[data-k=${k}]`)?.classList.toggle('dado', !!si); };
addEventListener('keydown', e => {
  if (e.code === 'KeyP' && !e.repeat && J) { pausa = !pausa; return; }
  const k = TECLA[e.code]; if (!k || !$('cartel').hidden) return; e.preventDefault(); if (!e.repeat) aprieta(k, true);
});
addEventListener('keyup', e => { const k = TECLA[e.code]; if (k) aprieta(k, false); });
addEventListener('blur', () => { for (const k in M) M[k] = 0; });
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
function salpica(x, y, lado, celda, tam, vida, giro = 0) { cosas.push({ x, y, lado, celda, tam, vida, t: 0, giro }); }
function atiende(s) {
  if (s.q === 'tajo') suena(['tajo1', 'tajo2'], .7, 1.1);
  if (s.q === 'amaga') suena(['grune1', 'grune2'], .4, FICHAS[s.p.tipo].jefe ? .75 : 1);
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
  if (y === null && NIVEL.tramos.some(([a, b]) => p.x > a && p.x < b)) y = SUELO; if (y === null) return;
  const k = Math.max(.35, 1 - (y - p.y) / 700); g.fillStyle = `rgba(0,0,0,${.5 * k})`; g.beginPath(); g.ellipse(x, y + 2, 165 * k, 20 * k, 0, 0, 7); g.fill();
}
function estela(p, x) { // arco de acero: tapa los dos cuadros en que el vídeo pierde la hoja
  if (!['tajo', 'tajoanda', 'contra', 'cruzado', 'tajocorre'].includes(p.anim)) return; const a = HOJAS[p.tipo][p.anim], i = cuadro(a, p.t), [i0, i1] = a.pega, f = (i - i0 + 2) / (i1 - i0 + 3); if (f < 0 || f > 1) return;
  g.save(); g.translate(x + p.mira * 20, p.y - 345 * E); g.scale(p.mira, .2); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  for (let k = 0; k < 9; k++) { g.strokeStyle = `rgba(255,${205 - k * 9},${150 - k * 13},${(1 - f) * .16})`; g.lineWidth = 60 - k * 5; g.beginPath(); g.arc(0, 0, 330 + k * 9, Math.PI * (.95 - f * .75), Math.PI * (-.08 - f * .02), true); g.stroke(); }
  g.restore();
}
function hechizo(h, x) { // azul frío: se distingue de la lava
  const luz = (px, py, r, c) => { const d = g.createRadialGradient(px, py, 0, px, py, r); d.addColorStop(0, `rgba(235,250,255,${c})`); d.addColorStop(.25, `rgba(110,190,255,${c * .8})`); d.addColorStop(1, 'rgba(50,70,255,0)'); g.fillStyle = d; g.fillRect(px - r, py - r, r * 2, r * 2); };
  g.save(); g.globalCompositeOperation = 'lighter'; const nace = Math.min(1, h.t * 8);
  if (h.q === 'golpe') for (let i = 7; i >= 0; i--) luz(x - h.mira * i * 26, h.y + Math.sin(h.t * 22 + i) * 5 * i / 3, (74 - i * 7) * nace, i ? .34 - i * .035 : .95);
  else for (let i = 0; i < 9; i++) { // lenguas de fuego pegadas al suelo, cada una a su aire
    const px = x - h.mira * i * 21, al = (165 - i * 14) * nace * (.62 + .38 * Math.sin(h.t * 19 + i * 2.4)), a = 17 - i, y0 = h.y + 4 + Math.sin(i * 5) * 5, d = g.createLinearGradient(0, y0, 0, y0 - al);
    d.addColorStop(0, 'rgba(120,190,255,.12)'); d.addColorStop(.18, 'rgba(190,230,255,.55)'); d.addColorStop(.5, 'rgba(80,140,255,.38)'); d.addColorStop(1, 'rgba(60,60,255,0)'); g.fillStyle = d;
    const punta = px - h.mira * (10 + 16 * Math.sin(h.t * 13 + i * 1.7)); g.beginPath(); g.moveTo(px, y0); g.bezierCurveTo(px - a * 2.2, y0, px - a, y0 - al * .5, punta, y0 - al); g.bezierCurveTo(px + a, y0 - al * .45, px + a * 2.2, y0, px, y0); g.fill();
    luz(px, y0 - 14, (62 - i * 5) * nace, .3 - i * .025);
  }
  g.restore();
}
function pinta(dt) {
  const t = J.t; g.setTransform(esc, 0, 0, esc, 0, 0); g.globalAlpha = 1;
  tiembla *= Math.pow(.001, dt); g.translate((Math.random() - .5) * tiembla, (Math.random() - .5) * tiembla);
  const c = Math.round(cam * 2) / 2;
  g.drawImage(IM.cielo, -c * .045, 0); mosaico(g, IM.montes, c * .12, W, 65, 532, .95); mosaico(g, IM.ruinas, c * .26 + 380, W, -20, 857, .85);
  for (let n = Math.floor(c * .45 / 3300); n * 3300 < c * .45 + W + 700; n++) { capa('rocas_izq', n * 3300 - c * .45 - 700, -60, .9); capa('rocas_der', n * 3300 + 1750 - c * .45, -60, .9); }
  g.save(); g.filter = 'none'; g.globalAlpha = .75; mosaico(g, IM.lava, c * .55 + 300, W, 745 + Math.sin(t * .9) * 4, 260, 1.1); g.restore();
  { const s = g.createLinearGradient(0, 660, 0, 800); s.addColorStop(0, '#1a060300'); s.addColorStop(1, '#1a060399'); g.fillStyle = s; g.fillRect(0, 660, W, 425); }
  for (const r of trozos) if (r.x < c + W && r.x + r.w > c) { const s = Math.max(0, c - r.x), w = Math.min(r.w - s, W + 2); g.drawImage(r.c, s, 0, w, r.c.height, r.x + s - c, r.y, w, r.c.height); }
  for (const a of ADORNOS) adorno(a, c, t); for (const r of NIVEL.repisas) repisa(r, c);
  const vivos = J.malos.filter(m => m.x > c - 500 && m.x < c + W + 500 && HOJAS_DE[m.tipo].every(n => IM[n]));
  for (const m of vivos) sombra(m, m.x - c); if (!J.yo.hundido) sombra(J.yo, J.yo.x - c);
  for (const m of vivos.filter(m => m.vida <= 0)) figura(m, m.x - c);
  for (const m of vivos.filter(m => m.vida > 0)) figura(m, m.x - c);
  if (!J.yo.hundido && (J.yo.intocable <= 0 || J.yo.anim === 'herido' || J.yo.vida <= 0 || (t * 14 | 0) % 2)) { figura(J.yo, J.yo.x - c); estela(J.yo, J.yo.x - c); }
  for (const h of J.tiros) hechizo(h, h.x - c);
  mosaico(g, IM.lava, c * 1.04, W, 965 + Math.sin(t * 1.3) * 5, 167, 1);
  for (const s of cosas) {
    s.t += dt; const f = s.t / s.vida; if (f > 1) continue;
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
  barra(60, 54, quien === 'barbaro' ? 'BARBARIAN' : NOMBRES[quien].toUpperCase(), J.yo.vida, FICHAS[quien].vida, '#b3211a');
  const jefes = J.malos.filter(m => FICHAS[m.tipo].jefe), jefe = jefes.find(m => m.vida > 0 && m.x - J.yo.x < 1500) || jefes.at(-1); if (jefe && jefe.x - J.yo.x < 1500) barra(W - 60 - 520, 54, NOMBRES[jefe.tipo].toUpperCase(), jefe.vida, FICHAS[jefe.tipo].vida, '#8a4a12');
  if (!pausa && faltan()) letrero('Cargando…', W / 2, H / 2, 60, 'center');
  if (pausa) { g.fillStyle = '#0009'; g.fillRect(0, 0, W, H); letrero('Pausa', W / 2, H / 2, 90, 'center'); }
}
function letrero(s, x, y, t, al = 'left') { g.font = `600 ${t}px Cormorant, Georgia, serif`; g.textAlign = al; g.lineWidth = 6; g.strokeStyle = '#000c'; g.strokeText(s, x, y); g.fillStyle = '#f0ddb6'; g.fillText(s, x, y); }
function barra(x, y, n, v, max, col) { // el marco es la vara de El descenso: las puntas enteras y el centro estirado
  letrero(n, x, y, 36); const i = IM['ui/vara'], y0 = y + 10, p = 53; g.fillStyle = '#090606'; g.fillRect(x + 25, y0 + 10, 470, 28); g.fillStyle = col; g.fillRect(x + 25, y0 + 10, 470 * Math.max(0, v) / max, 28); g.fillStyle = '#fff2'; g.fillRect(x + 25, y0 + 10, 470 * Math.max(0, v) / max, 9);
  g.drawImage(i, 0, 0, 60, 54, x, y0, p, 48); g.drawImage(i, 60, 0, 360, 54, x + p, y0, 520 - 2 * p, 48); g.drawImage(i, 420, 0, 60, 54, x + 520 - p, y0, p, 48);
}

// ---------- bucle ----------
const PASO = 1 / 120; let antes = 0, resto = 0, pie = 0;
function vuelta(ahora) {
  requestAnimationFrame(vuelta); const dt = Math.min(.05, (ahora - antes) / 1000); antes = ahora; if (!J) return;
  if (pausa) return pinta(0);
  avanza(dt); pinta(dt);
}
function avanza(dt) {
  if (para > 0) { para -= dt; return; } // el parón del golpe
  if (faltan()) return;
  if (!hayTarde()) delete P.reto;
  resto += dt;
  while (resto >= PASO) {
    resto -= PASO; const antesFase = J.fase; paso(J, PASO, { ...M, ...P }); for (const k in P) delete P[k]; J.sucesos.forEach(atiende);
    if (['anda', 'corre'].includes(J.yo.anim) && (pie -= PASO) < 0) { pie = dura(HOJAS[quien][J.yo.anim]) / 2; suena(['paso1', 'paso3'], .35); }
    if (antesFase !== J.fase) { if (J.fase === 'gana') suena('cuerno1', .8); const f = J; setTimeout(() => { if (J === f) J.fase === 'gana' ? cartel('El puente es tuyo', `Has derribado a ${J.bajas} enemigos en ${Math.round(J.fin)} segundos.`) : cartel('Has caído', `${NOMBRES[J.malos.at(-1).tipo]} sigue en pie al final del puente.`); }, 2200); }
  }
  const meta = Math.max(0, Math.min(TOPE, J.yo.x - W * .4 + J.yo.mira * 90)); cam += (meta - cam) * (1 - Math.pow(.02, dt));
}
requestAnimationFrame(vuelta);
