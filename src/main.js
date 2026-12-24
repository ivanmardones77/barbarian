import { blanco, clava, cruce } from './choque.js';
import { MOVIL, MINIMO, aguanta, textura, sueltaImagenes } from './movil.js';
import * as T from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { Combate, IA, GOLPES, PATADA, VIDA, alCuello } from './combate.js';
import { creaArena, XL } from './arena.js'; import { creaCripta } from './cripta.js'; import { creaTrono } from './trono.js';
import { creaEfectos, creaEstela } from './efectos.js';
import { Actor, FICHAS } from './actor.js';
import { creaPost } from './post.js';
import { audio } from './audio.js';
import { avance, listo, falla, respira, baja } from './carga.js';

const $ = i => document.getElementById(i), cl = document.body.classList, lerp = T.MathUtils.lerp, NUM = ['I', 'II', 'III'];
const error = m => { $('err').textContent = 'Error: ' + m; if (cl.contains('cargando')) falla(); };
addEventListener('error', e => error(e.message)); addEventListener('unhandledrejection', e => error(e.reason?.message || e.reason));
const r = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false }); document.body.prepend(r.domElement);
r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.info.autoReset = true;
const scene = new T.Scene(); scene.background = new T.Color(0x020203); scene.fog = new T.FogExp2(0x0b0a0d, .03);
const cam = new T.PerspectiveCamera(32, 1, .1, 60), post = creaPost(r), U = post.u; if (MOVIL) post.calidad = MINIMO ? 0 : 1;
const RIVALES = ['orco', 'verdugo', 'veterano'], PRIMERO = Math.max(0, RIVALES.indexOf(new URLSearchParams(location.search).get('rival'))); // orden de la escalera; ?rival=verdugo empieza en él
const ruta = n => window.RECURSOS?.[n] || '../arte/' + n;
let fila = Promise.resolve(); const trae = f => { const p = fila.then(f); fila = p.catch(() => {}); return p; }; // en el móvil, un modelo cada vez
const gl = new GLTFLoader(), tl = new T.TextureLoader(), pieza = async p => { piezas[1]++; const x = await p; avance(.62 + .22 * ++piezas[0] / piezas[1], 'Despertando a los luchadores'); return x; }, piezas = [0, 0], carga = { glb: n => pieza((MOVIL ? trae : f => f())(() => fetch(ruta(n)).then(r => window.RECURSOS ? new Response(r.body.pipeThrough(new DecompressionStream('gzip'))) : r).then(r => r.arrayBuffer()).then(b => gl.parseAsync(b, '')).then(g => { if (MOVIL) sueltaImagenes(r, g.scene); return g; }))), tex: async (n, color) => { const gira = /estandarte|huesos|frente|candelabro|fondo/.test(n), t = await pieza(MOVIL ? textura(ruta(n), gira) : tl.loadAsync(ruta(n))); t.flipY = gira; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (/frente/.test(n)) t.wrapS = t.wrapT = T.ClampToEdgeWrapping; if (color) t.colorSpace = T.SRGBColorSpace; return t; } };

let base = 5.9, px = 1;
function encuadre() { // Ivan: 6,0 m de ancho en horizontal; 4,2 m de alto en vertical
  const w = innerWidth, h = innerHeight; if (!w || !h) return; cam.aspect = w / h; const t = Math.tan(T.MathUtils.degToRad(16)); base = Math.max(Math.min(3 / (t * cam.aspect), 2.1 / t), 4.2);
  r.setPixelRatio(Math.min(devicePixelRatio, [1, 1.25, 2][post.calidad]) * px); r.setSize(w, h, false); const v = r.getDrawingBufferSize(new T.Vector2()); post.mide(v.x, v.y); cam.updateProjectionMatrix();
}
addEventListener('resize', encuadre);

// ---- entrada ----
const tec = {}, toque = { mover: 0, bloqueo: false, agachar: false }; let pulso = null;
const GT = { j: 'alto', k: 'medio', l: 'bajo', n: 'patada', m: 'rodar', u: 'giro' };
const pide = tipo => { pulso = { tipo, dir: tipo === 'rodar' ? (toque.mover || (tec.d || tec.arrowright ? 1 : 0) - (tec.a || tec.arrowleft ? 1 : 0)) : 0 }; };
addEventListener('keydown', e => { const k = e.key.toLowerCase(); if ([' ', 'arrowdown', 'arrowup'].includes(k)) e.preventDefault(); if (e.repeat) return; tec[k] = true; audio.inicia(); if (GT[k]) pide(GT[k]);
  if (k === 'p' || k === 'escape') pausa(!cl.contains('pausa')); if (k === 'enter' || (k === ' ' && fase !== 'lucha')) { e.preventDefault(); if (fase === 'titulo' || fase === 'fin') empieza(); else if (fase === 'entrada') tf = 99; } });
addEventListener('keyup', e => tec[e.key.toLowerCase()] = false); addEventListener('blur', () => { for (const k in tec) tec[k] = false; Object.assign(toque, { mover: 0, bloqueo: false, agachar: false }); });
document.addEventListener('visibilitychange', () => { if (document.hidden && fase === 'lucha') pausa(true); });
const pausa = p => { if (p && !cl.contains('jugando')) return; cl.toggle('pausa', p); audio.mudo(p); }; $('pausa').style.pointerEvents = 'auto'; $('pausa').onclick = () => pausa(false);
if (matchMedia('(pointer:coarse)').matches) cl.add('tactil');
addEventListener('pointerdown', e => { audio.inicia(); if (e.pointerType === 'touch' && fase !== 'titulo') cl.add('tactil'); if (fase === 'entrada' && tf > .4) tf = 99; });
for (const b of document.querySelectorAll('#tactil button')) { const { m, h, g } = b.dataset, pon = v => { b.classList.toggle('on', v); if (m) toque.mover = v ? +m : toque.mover === +m ? 0 : toque.mover; if (h) toque[h] = v; }; b.addEventListener('pointerdown', e => { e.preventDefault(); pon(true); if (g) pide(g); navigator.vibrate?.(8); b.setPointerCapture(e.pointerId); }); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => pon(false)); }
$('luchar').onclick = $('otra').onclick = e => { if (e.pointerType === 'touch') cl.add('tactil'); /* aquí y no al tocar: esconder la ayuda mueve el botón bajo el dedo */ audio.inicia(); empieza(); };
const jugador = () => { const e = { mover: Math.max(-1, Math.min(1, (tec.d || tec.arrowright ? 1 : 0) - (tec.a || tec.arrowleft ? 1 : 0) + toque.mover)), bloqueo: tec[' '] || toque.bloqueo, agachar: tec.s || tec.arrowdown || toque.agachar, pulso }; pulso = null; return e; };

// ---- marcador ----
for (const i of [0, 1]) $('v' + i).innerHTML = '<i></i>'.repeat(VIDA);
const pintaVida = () => c.L.forEach((l, i) => { const v = $('v' + i); [...v.children].forEach((s, k) => s.classList.toggle('no', k >= l.vida)); v.classList.toggle('filo', l.vida <= 2); });
const pintaVict = () => gana.forEach((n, i) => [...$('w' + i).children].forEach((s, k) => s.classList.toggle('si', k < n)));
const cartel = (t, d = 1.5, rojo) => { const q = $('cartel'); q.textContent = t; q.style.setProperty('--d', d + 's'); q.classList.remove('va'); q.classList.toggle('rojo', !!rojo); q.classList.toggle('ko', fase === 'ko'); void q.offsetWidth; q.classList.add('va'); };

// ---- estado del duelo ----
let A, X, act, est, rivales, estelas, lugares, reflejos = [], piso = PRIMERO, c = new Combate(), ia, fase = 'carga', tf = 0, asalto = 0, gana = [0, 0], t = 0, para = 0, lento = 1, tiembla = 0, ganador = null, tajo = null, aviso = null, hecho = {}, siguePos = new T.Vector3();
const una = (k, cond, f) => { if (cond && !hecho[k]) { hecho[k] = 1; f(); } }, va = f => { fase = f; tf = 0; hecho = {}; };
function coloca(x0, x1) { act.forEach((a, i) => { a.entero(); a.x = i ? x1 : x0; a.giro = null; a.toca(a.f.idle, { loop: true, fade: 0 }); }); }
// en vertical la cámara se aleja tanto que asoma el canto del suelo: se funde a negro
const orilla = new T.Mesh(new T.PlaneGeometry(40, 4.6), new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying float k;void main(){k=1.-uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float k;void main(){gl_FragColor=vec4(0.,0.,0.,smoothstep(0.,.6,k));}' })); orilla.rotation.x = -Math.PI / 2; orilla.position.set(0, .02, 4.7); orilla.renderOrder = 4; orilla.layers.set(1);
function lleva(n) { // cambia de escenario: geometría, luces, niebla y lo que se refleja en los luchadores
  A = lugares[n]; lugares.forEach((l, i) => l.g.visible = i === n); A.monta(); scene.fog.color.set(A.niebla[0]); scene.fog.density = A.niebla[1]; X.pavesas(A.pavesas); audio.lugar(A.gente); foco?.color.set(A.foco); if (reflejos[n]) for (const a of rivales ? [act[0], ...rivales] : []) for (const m of a.mats) m.envMap = reflejos[n];
}
function sube(n) { // el rival que toca sale a escena y los demás se retiran con sus pedazos
  piso = n; rivales.forEach((a, i) => { a.entero(); a.uSangre.value = a.uFilo.value = 0; a.g.visible = i === n; estelas[i + 1].paso(a.v[0], a.v[1], false, 9); }); act[1] = rivales[n]; est[1] = estelas[n + 1]; lleva(act[1].f.lugar); document.querySelectorAll('.nom')[1].textContent = act[1].f.nombre;
}
function empieza() { if (!['titulo', 'fin'].includes(fase)) return; if (fase === 'fin' && !ganador) sube((piso + 1) % rivales.length); gana = [0, 0]; asalto = 0; X.limpia(); c = new Combate(); coloca(-XL - 1.1, XL + 1.1); act.forEach(a => a.uSangre.value = a.uFilo.value = 0); act[0].giro = Math.PI / 2; act[1].giro = -Math.PI / 2; cl.remove('titulo', 'fin'); U.uMuerte.value = 0; pintaVict(); pintaVida(); va('entrada'); audio.animo(.35); audio.suena('cadena', .8, { x: -3 }); }
function nuevoAsalto() { c = new Combate(gana.map(n => n === 1)); ia = new IA(Math.min(2, asalto + piso)); coloca(-1.6, 1.6); $('asalto').textContent = NUM[asalto]; pintaVida(); cl.add('jugando'); U.uMuerte.value = 0; va('listos'); audio.animo(.4 + asalto * .2); }

// pone la hoja donde toca en el instante del golpe y dice dónde muerde: punto, plano del tajo y hueso
const VC = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
function contacto(A, LA, D, LD, golpe, acero) {
  const antes = VC[0].copy(A.v[1]), obj = acero ? [VC[1].copy(D.v[0]).lerp(D.v[1], .3), VC[2].copy(D.v[0]).lerp(D.v[1], .85), 0] : blanco(golpe, D, LD);
  const lejos = Math.abs(D.x - A.x); A.paso(0); A.clava(LA.dir, obj, lejos); if (acero === 'para') { D.tino.k = [0, 0, 0]; const hoja = X => [X.v[0].clone().lerp(X.v[1], .3), X.v[1].clone(), 0]; for (let n = 0; n < 3; n++) { D.clava(LD.dir, hoja(A), lejos); if (D.tino.falta < .03) break; A.clava(LA.dir, hoja(D), lejos); if (A.tino.falta < .03) break; } } /* se buscan hasta tocarse */ const [a, b] = A.v, filo = b.clone().sub(a).normalize(), n = filo.clone().cross(b.clone().sub(antes)); if (n.lengthSq() < 1e-5) n.set(0, 1, 0); n.normalize();
  if (acero) { const [s, t] = cruce(a, b, D.v[0], D.v[1]); return { p: a.clone().lerp(b, s).add(D.v[0].clone().lerp(D.v[1], t)).multiplyScalar(.5), n }; }
  const m = clava(A.v, D.cuerpo.mueve(), golpe === 'giro' ? 'alto' : golpe), p = a.clone().lerp(b, m.hoja), eje = m.c.p.clone().lerp(m.c.q, m.eje), fuera = new T.Vector3(A.x - eje.x, 0, .55 * Math.abs(A.x - eje.x) + .05).normalize(); // la piel que ven la hoja y la cámara
  return { p: fuera.multiplyScalar(m.c.r * .9).add(eje).setY(p.y), n, hueso: m.c.a, hondo: m.hondo };
}
const HP = new T.Vector3(), giraH = new T.Quaternion(), alPecho = i => act[i].lugar(act[i].pecho, new T.Vector3());
function sucesos() {
  for (const e of c.eventos.splice(0)) {
    const i = e.quien, a = act[i], L = c.L[i], otro = act[1 - i], x = L.x, dir = Math.sign(L.x - c.L[1 - i].x) || 1; a.suceso(e, GOLPES, PATADA); const fiera = i && !a.f.voz, voz = (n, v, o) => audio.suena(n, v, { ...o, tono: (o.tono || 1) * (a.f.voz || 1) }), fuerte = e.golpe === 'alto' || e.golpe === 'giro', alto = { giro: 1.5, alto: 1.52, medio: 1.15, bajo: .62 }[e.golpe] || 1.1, LO = c.L[1 - i], toque = e.golpe && !e.solo && ['impacto', 'muerte', 'vencido', 'decapita', 'remate', 'bloqueo'].includes(e.tipo) && LO.estado === 'paso' && LO.golpe === e.golpe ? contacto(otro, LO, a, L, e.golpe, e.tipo === 'bloqueo' && 'para') : null; if (toque?.hueso && !otro.f.aplasta) a.marca(toque.p, toque.n, toque.hueso, fuerte ? .2 : .15);
    if (e.tipo === 'aviso') { if (fuerte) { aviso = { i, t: e.dur }; voz('gruñe', .5, { x }); } }
    else if (e.tipo === 'ataque') { if (e.golpe === 'giro') { X.polvo(x, 0, 14, 1.1); voz('gruñe', .45, { x, tono: i ? .9 : 1.5 }); for (const en of [.12, .34]) audio.suena(fiera ? 'hacha' : 'corte', .4, { x, en, tono: .8 + en }); } if (Math.random() < .5) voz(fiera ? 'gruñe' : 'jadeo', fiera ? .28 : .34, { x, tono: fiera ? 1.25 : 1 }); }
    else if (e.tipo === 'corte') audio.suena(fiera ? 'hacha' : 'corte', .5, { x, tono: { giro: .8, alto: .92, medio: 1, bajo: 1.12 }[e.golpe] });
    else if (e.tipo === 'muerte' && e.solo) voz(fiera ? 'muereO' : 'muereB', .6, { x });
    else if (['impacto', 'muerte', 'vencido'].includes(e.tipo)) {
      const p = toque ? toque.p : HP.set(x - dir * .14, alto, .1).clone(), mata = e.tipo === 'muerte'; X.salpica(e.golpe, p, dir, fuerte ? 1.35 : 1.05); X.sangre(p, dir, fuerte ? 70 : 42, fuerte ? 3.3 : 2.6, a.f.lava); if (fuerte || mata) X.trozos(p, dir, 4); a.uSangre.value = Math.max(a.uSangre.value, .25 + .6 * (1 - L.vida / VIDA)); otro.uFilo.value = Math.min(1, otro.uFilo.value + .3); otro.uSangre.value = Math.min(.55, otro.uSangre.value + .05);
      golpea(mata ? .15 : fuerte ? .1 : .07, fuerte ? .1 : .055, p, i); audio.suena('carne', .8, { x }); voz(fiera ? 'quejaO' : 'quejaB', .42, { x, en: .04 }); audio.grita(fuerte ? .8 : .45); if (mata) { audio.suena('hueso', .6, { x }); voz(fiera ? 'muereO' : 'muereB', .7, { x, en: .1 }); }
      if (mata && e.golpe === 'alto') a.corta('brazo', dir, bota); if (e.tipo === 'vencido') { cartel(i ? a.f.remata || 'Remátalo' : 'A su merced', 1.8, true); audio.lento(true); audio.suena('bombo', 1); audio.grita(1.2); }
    }
    else if (e.tipo === 'decapita' || e.tipo === 'remate') {
      const zona = e.corte || 'cabeza', maza = otro.f.aplasta, p = maza ? zona === 'cabeza' ? a.revienta(dir).clone() : toque ? toque.p : new T.Vector3(x - dir * .14, alto, .1) : a.corta(zona, dir, bota).clone(); for (const [t, m] of { cabeza: [['alto', 1.1], ['cuello', 1.15]], torso: [['medio', 1.4], ['tripa', 1], ['roto', 1]], pierna: [['bajo', 1.4], ['roto', 1.1]] }[zona]) X.salpica(t, p, dir, m); X.sangre(p, dir, 130, 3.9, a.f.lava); X.trozos(p, dir, maza ? 34 : zona === 'torso' ? 22 : 11, maza ? .8 : 1.1); if (zona === 'torso') X.sangre(p, -dir, 90, 2.4); a.uSangre.value = 1; otro.uFilo.value = 1; otro.uSangre.value = Math.min(.8, otro.uSangre.value + .3); U.uLente.value.set(1, Math.random() * 9); X.lente();
      golpea(.16, .16, p, i); audio.suena('carne', 1, { x, tono: .8 }); audio.suena('carne', .8, { x, tono: .55, en: .12 }); audio.suena('hueso', 1, { x }); audio.suena('acero', .25, { x, tono: 1.3 }); audio.grita(1.3); if (zona !== 'cabeza') voz(fiera ? 'muereO' : 'muereB', .8, { x, en: .1 });
    }
    else if (e.tipo === 'choque') { let p, hueco = 9, va = 0; const prueba = r => { a.act.time = a.f.golpes[e.suyo][2] - r; otro.act.time = otro.f.golpes[e.golpe][2] - r; a.tino.w = 0; a.paso(0); p = contacto(otro, { dir }, a, { dir: -dir }, e.golpe, 'para').p; return cruce(...otro.v, ...a.v)[2]; }; for (const r of [0, .05, .1, .15]) { const l = prueba(r); if (l < hueco) { hueco = l; va = r; } if (l < .04) break; } if (hueco >= .04) prueba(va); /* se encuentran a medio recorrido, donde mejor se crucen */ a.rebota(); otro.rebota(); X.chispas(p, dir, 70, 1.3); X.chispas(p, -dir, 70, 1.3); golpea(.13, .09, p, i, true); audio.suena('acero', 1, { x, tono: .85 }); audio.suena('acero', .6, { x, tono: 1.35, en: .03 }); audio.suena('bombo', .5, { x, tono: 1.4 }); audio.grita(.5); }
    else if (e.tipo === 'bloqueo') { const p = toque?.p || alPecho(i); otro.rebota(); X.chispas(p, dir, 60, 1.15); golpea(.07, .05, p, i, true); audio.suena('acero', .75, { x }); }
    else if (e.tipo === 'patada') { const p = alPecho(i); X.polvo(x, 0, 12); golpea(e.rompe ? .08 : .05, .08, p, i, true); audio.suena('carne', .7, { x, tono: .62 }); audio.suena('bombo', .5, { x, eco: .1 }); if (e.rompe) { audio.suena('acero', .5, { x, tono: .7 }); X.chispas(p, dir, 26, .8); } audio.grita(.35); }
    else if (e.tipo === 'rodar') { X.polvo(x, 0, 9, .8); audio.suena('corte', .16, { x, tono: .5 }); }
    if (['impacto', 'muerte', 'decapita', 'vencido', 'remate'].includes(e.tipo)) pintaVida();
    if (['muerte', 'decapita', 'remate'].includes(e.tipo)) { ganador = 1 - i; gana[ganador]++; siguePos.copy(alPecho(i)); va('ko'); audio.lento(true); cartel(e.tipo !== 'muerte' && act[ganador].f.aplasta ? 'Aplastado' : { cabeza: 'Decapitado', torso: 'Partido en dos', pierna: 'Desmembrado' }[e.tipo === 'decapita' ? 'cabeza' : e.corte] || 'Caído', 2.2, e.tipo !== 'muerte'); }
  }
}
const bota = (q, f, medio) => { audio.suena('carne', Math.min(.6, f * .14), { x: q.x, tono: medio.y > .25 ? .5 : .7 }); X.mancha(q.x, q.z, medio.y > .25 ? .6 : .32); X.sangre(HP.set(q.x, .08, q.z), 0, 14, 1.2); };
function golpea(hs, sh, p, i, acero) { para = Math.max(para, hs); tiembla = Math.max(tiembla, sh); U.uGolpe.value = Math.min(1, sh * 6); HP.copy(p).project(cam); U.uCen.value.set(HP.x * .5 + .5, HP.y * .5 + .5); U.uFlash.value.set(acero ? 0xfff0c8 : act[i].f.lava ? 0xff7a30 : 0xd01808).multiplyScalar(sh * 9); A.agita(sh * 4); }

// ---- cámara ----
const cp = new T.Vector3(0, 1.65, 6), ct = new T.Vector3(0, 1.45, 0), dp = new T.Vector3(), dt3 = new T.Vector3(); let fov = 32, dfov = 32;
function camara(dt) {
  const v = cam.aspect < 1, m = (act[0].x + act[1].x) / 2; orilla.visible = v; let k = 6; dfov = 32;
  if (fase === 'titulo' || fase === 'carga') { const a = Math.sin(t * .11) * .22; dp.set(v ? .2 + a : -1.35 + a, .82, v ? 4.4 : 3.3); dt3.set(v ? .55 : -.55, v ? .9 : 1.42, 0); k = 40; dfov = v ? 44 : 36; }
  else if (fase === 'entrada') { if (tf < 2.7) { dp.set(-1.75 + tf * .16, .5, 2.5); dt3.set(Math.max(-4.9, act[0].x + .35), 1.3, 0); k = tf < .05 ? 999 : 5; dfov = v ? 48 : 38; } else { dp.set(2.0 - (tf - 2.7) * .13, .45, 2.45); dt3.set(Math.min(4.9, act[1].x - .2), 1.38, 0); k = tf < 2.76 ? 999 : 5; dfov = v ? 48 : 36; } }
  else if (tajo) { const [a, d] = tajo, s = Math.sign(d.x - a.x) || 1; dp.set(m - s * .25, 1.38, v ? 4.7 : 2.35); dt3.set(lerp(m, d.x, .45), 1.42, 0); k = 13; } // el tiempo se frena y la cámara entra al cuello
  else if (fase === 'ko' && act[1 - ganador].trozos.length && tf < 3) { const d = act[1 - ganador], q = d.trozos[0].g.position, l = tf < .5 ? .3 : .62; dp.set(lerp(d.x, q.x, .5) - Math.sign(q.x - d.x) * .3, .95, (v ? 5 : 3.5) + Math.min(1.6, Math.abs(q.x - d.x) * .8)); dt3.set(lerp(d.x, q.x, l), lerp(1.05, Math.min(2.1, q.y), l), lerp(0, q.z, l)); k = 4.5; } // y luego sigue al pedazo
  else if (fase === 'ko' && tf < 2.5) { const s = Math.sign(siguePos.x - act[ganador].x) || 1; dp.set(m + s * .75, .95, base * (v ? .62 : .56)); dt3.set(lerp(m, act[1 - ganador].x, .35), 1.02, 0); k = 3.2; }
  else if (fase === 'fin') { const w = act[ganador]; dp.set(w.x + Math.sin(t * .22) * .55 + .35, .75, v ? 3.9 : 2.9); dt3.set(w.x + (v ? 0 : 0), v ? 1.1 : 1.22, 0); k = 1.6; dfov = v ? 42 : 36; }
  else { const z = c.L.some(l => l.vencido) ? .9 : Math.max(0, 1 - Math.abs(act[0].x - act[1].x) / 2.2) * .35; const lejos = v ? Math.max(base - z, (Math.abs(act[0].x - act[1].x) / 2 + .7) / (Math.tan(T.MathUtils.degToRad(16)) * cam.aspect)) : base - z; /* en vertical se abre hasta que caben los dos */ dp.set(m * (v ? 1 : .5), 1.65 - z * .25 + Math.max(0, lejos - base) * .06, lejos); dt3.set(m * (v ? 1 : .42), 1.45, 0); k = 5; }
  const q = 1 - Math.exp(-dt * k); cp.lerp(dp, q); ct.lerp(dt3, q); fov = lerp(fov, dfov, q); const s = tiembla, n = f => Math.sin(t * f) + Math.sin(t * f * 1.73 + 2);
  cam.position.set(cp.x + n(61) * s * .45 + Math.sin(t * .5) * .012, cp.y + n(73) * s * .4 + Math.sin(t * .37) * .01, cp.z); cam.lookAt(ct.x, ct.y, ct.z); cam.rotateZ(n(47) * s * .05); if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; } cam.updateProjectionMatrix(); cam.updateMatrixWorld(); U.uFoco.value = cp.distanceTo(ct); tiembla *= Math.exp(-dt * 7); if (tiembla < .0005) tiembla = 0;
}

// ---- guion ----
function guion(dt) {
  tf += dt; const [h, o] = act, an = (a, x, v) => { const d = x - a.x, p = Math.min(Math.abs(d), v * dt); a.x += Math.sign(d) * p; a.toca(p > 1e-4 ? a.f.anda : a.f.idle, { loop: true, vel: a.f.pisa > 1 ? 1.05 : .95, fade: .25 }); return p < 1e-4; };
  if (fase === 'entrada') {
    const p0 = T.MathUtils.smoothstep(tf, .1, 1.0), p1 = T.MathUtils.smoothstep(tf, 2.7, 3.4); A.puertas[0].position.y = p0 * 2.5; A.puertas[1].position.y = p1 * 2.5; una('c2', tf > 2.6, () => audio.suena('cadena', .8, { x: 3 }));
    if (tf > .5) an(h, -1.6, 2.0); if (tf > 3.0 && tf < 4.3) an(o, 4.1, 1.7); una('ruge', tf > 4.3, () => { o.toca(o.f.reta, { fade: .2, vel: 1.25 }); o.brasa = 2.4; audio.suena('ruge', .85, { x: 2 }); audio.grita(.8); }); if (tf > 4.6) tiembla = Math.max(tiembla, .012);
    if (tf > 6.3 || tf > 90) { A.puertas.forEach(p => p.position.y = 0); o.brasa = 1; nuevoAsalto(); cp.set(0, 1.7, base * 1.12); ct.set(0, 1.45, 0); audio.suena('bombo', .8); }
  } else if (fase === 'listos') { una('a', tf > .15, () => { cartel(asalto === 2 ? 'Asalto final' : 'Asalto ' + NUM[asalto], 1.35); audio.suena('bombo', .8); }); una('b', tf > 1.55, () => { cartel('Lucha', .9); audio.suena('timbal', .9); audio.suena('bombo', .9); audio.grita(.6); }); if (tf > 1.85) { pulso = null; va('lucha'); } }
  else if (fase === 'ko') {
    const per = act[1 - ganador]; lento = tf < (per.trozos.length ? 1.9 : 1) ? .22 : lerp(lento, 1, .06); U.uMuerte.value = lerp(U.uMuerte.value, tf < 2.6 && ganador === 1 ? .8 : tf < 1.2 ? .35 : 0, .06);
    if (per.heridas.length && tf < 4.2) { per.pulso = (per.pulso || 0) - dt * (lento < .5 ? .45 : 1); if (per.pulso <= 0) { per.pulso = .022; for (const h of per.heridas) { h.g.getWorldPosition(HP); X.chorro(HP, dp.set(0, 0, 1).applyQuaternion(h.g.getWorldQuaternion(giraH)), { cabeza: 3.1, torso: 1.9, brazo: 1.7, pierna: 1.6 }[h.zona] * Math.max(.18, 1 - tf / 4.4) * (.55 + .6 * Math.sin(tf * 11) ** 2)); } } }
    una('charco', tf > (per.trozos.length ? 2.2 : 1.5), () => { const p = per.lugar(per.pecho, HP); X.charco(p.x, p.z + .05, per.trozos.length ? 1.25 : .8); for (const q of per.trozos) X.charco(q.g.position.x, q.g.position.z, .5, .2); });
    una('fin', tf > 2.4, () => audio.lento(false)); una('celebra', tf > (per.trozos.length ? 2.6 : 1.3), () => { const w = act[ganador]; w.toca(w.f.gana, { fade: .3 }); w.gana = 1; audio.grita(1); }); una('cae', tf > 1.15 && !per.heridas.length, () => { X.polvo(per.x, 0, 22, 1.2); audio.suena('bombo', .4, { x: per.x }); });
    if (tf > (per.trozos.length ? 5.4 : 4.1)) { if (gana[ganador] === 2) { va('fin'); cl.remove('jugando'); cl.add('fin'); const yo = !ganador; const sig = rivales[piso + 1]?.f; $('f1').textContent = !yo ? 'Has caído' : sig ? 'Victoria' : 'El foso es tuyo'; $('otra').textContent = yo && sig ? sig.reto : 'Otra vez al foso'; $('f1').style.color = yo ? '#ffd9a0' : '#e0452c'; $('f2').textContent = !yo ? act[1].f.caido : sig ? `La otra verja vuelve a crujir. ${['Aún queda uno', 'Aún quedan dos'][rivales.length - piso - 2] || 'Aún quedan más'}.` : 'El foso calla. Las verjas se abren para ti.'; if (!ganador) audio.suena('ruge', .3); } else { asalto++; pintaVict(); nuevoAsalto(); } } else una('v', tf > 1.4, pintaVict);
  } else if (fase === 'fin') { const w = act[ganador]; if (w.act.time >= w.act.getClip().duration - .05) w.toca(w.nom === w.f.gana ? w.f.idle : w.f.gana, { fade: .35, loop: false }); }
}

// ---- bucle ----
let antes = performance.now(), cuenta = { n: 0, s: 0, malo: 0 }, datos = {}, resto = 0;
function cuadro(dr) {
  if (cl.contains('pausa')) dr = 0; t += dr; if (fase !== 'ko') lento = 1;
  { const antes = tajo; tajo = null; if (fase === 'lucha') for (const i of [0, 1]) { const A = c.L[i], D = c.L[1 - i]; if (A.estado === 'anuncio' && GOLPES[A.golpe].anuncio - A.t < .1 && (alCuello(A, D) || (D.vencido && !D.muerto && c.dist < 1.65))) { tajo = [act[i], act[1 - i]]; lento = .13; } } if (tajo && !antes) { audio.lento(true); audio.suena('bombo', .9, { tono: .7 }); audio.suena('bombo', .6, { tono: .7, en: .28 }); } else if (antes && !tajo && fase === 'lucha' && !c.L.some(l => l.vencido)) audio.lento(false); }
  let dt = dr * lento; if (para > 0) { para -= dr; dt *= .05; }
  guion(dr); const lucha = fase === 'lucha';
  if (lucha) { resto += dt; const P = 1 / 120; let e = jugador(); while (resto >= P) { resto -= P; c.paso(P, e, ia.piensa(P, c)); e = { ...e, pulso: null }; if (c.fin !== null) { resto = 0; break; } } if (e.pulso) pulso = e.pulso; } { const p0 = para; sucesos(); if (para > p0) dt = 0; } // el parón empieza en este mismo cuadro: si no, la hoja se va antes de verse el contacto
  act.forEach((a, i) => { a.paso(dt, ['lucha', 'listos', 'ko'].includes(fase) && !(fase === 'ko' && i === ganador && hecho.celebra) ? c.L[i] : null, act[1 - i], c.L[1 - i]); const l = c.L[i], s = l.estado; est[i].paso(a.v[0], a.v[1], (fase === 'lucha' || fase === 'ko') && ((s === 'anuncio' && l.t > GOLPES[l.golpe].anuncio * .55) || s === 'paso' || (s === 'recup' && l.t < (l.golpe === 'giro' ? .3 : .05))), dt); if (i && fase === 'lucha') a.brasa = lerp(a.brasa, 1 + (1 - l.vida / VIDA) * .9 + (s === 'aviso' || s === 'anuncio' ? 1.3 : 0), .15); });
  if (aviso) { aviso.t -= dt; const s = c.L[aviso.i].estado; if (aviso.t < 0 || s !== 'aviso') { brillo.intensity = 0; destello.visible = false; aviso = null; } else { const p = act[aviso.i].v[1]; brillo.position.copy(p); brillo.intensity = 9; destello.visible = true; destello.position.copy(p); destello.scale.setScalar(.35 + .5 * Math.sin(aviso.t * 14) ** 2); } }
  const cerca = fase === 'entrada' ? (tf < 2.7 ? 0 : 1) : fase === 'titulo' ? 0 : fase === 'fin' ? ganador : -1; // luz de retrato en los planos cortos
  foco.intensity = lerp(foco.intensity, cerca < 0 ? 0 : 26, 1 - Math.exp(-dr * 9)); if (cerca >= 0) foco.position.set(act[cerca].x + (cerca ? -1.5 : 1.5), 2.35, 1.5);
  A.paso(t, dr); X.paso(t, dt); camara(dr); { const f = A.frente, d = 2.6, al = 2 * d * Math.tan(T.MathUtils.degToRad(cam.fov / 2)), an = al * cam.aspect * 1.12; f.visible = cam.aspect > 1.2 && ['lucha', 'listos', 'ko'].includes(fase) && !(fase === 'ko' && tf < 2.5); f.scale.set(an, an * 220 / 1536, 1); f.position.set(-cam.position.x * .1, -al / 2 + an * .022, -d); } U.uT.value = t; U.uGolpe.value *= Math.exp(-dr * 9); U.uFlash.value.multiplyScalar(Math.exp(-dr * 16)); U.uLente.value.x *= Math.exp(-dr * (fase === 'ko' ? .35 : 1.6)); U.uNegro.value = Math.max(0, U.uNegro.value - dr * .9); A.uni.uAnimo.value = Math.max(A.uni.uAnimo.value, fase === 'ko' ? 1 : fase === 'lucha' ? .12 : .05);
  datos = post.dibuja(scene, cam, A.uni);
}
let brillo, destello, foco;
function bucle(ahora) {
  requestAnimationFrame(bucle); const real = (ahora - antes) / 1000, dr = Math.min(.05, real); antes = ahora; if (window.__pruebas) return; cuadro(dr);
  if (real < .5 && !document.hidden) { cuenta.n++; cuenta.s += real; if (cuenta.s > 2) { const f = cuenta.n / cuenta.s; datos.fps = f; cuenta.malo = f < 48 ? cuenta.malo + 1 : 0; cuenta.n = cuenta.s = 0; if (cuenta.malo >= 2 && post.calidad) { post.calidad--; A.fuegos[1].castShadow = false; if (!post.calidad) { px = .8; A.fuegos[0].castShadow = false; } cuenta.malo = 0; encuadre(); } } } // si el equipo no llega, baja reflejos y sombras solo
}
(async () => {
  if (window.PAQUETE) window.RECURSOS = await baja(window.PAQUETE, p => avance(p * .62, 'Bajando al foso'));
  const [arena, g0, sangre, ...gs] = await Promise.all([creaArena(scene, carga), carga.glb('barbaro.glb'), carga.tex('tex/sangre.webp', true), ...RIVALES.map(n => carga.glb(FICHAS[n].glb))]); X = creaEfectos(scene, sangre, arena); X.paso(1, 0); { const f = { ...arena, llama: X.llama }; lugares = [arena, ...await Promise.all([creaCripta(scene, carga, f), creaTrono(scene, carga, f)])]; } if (MOVIL) scene.traverse(o => o.shadow?.mapSize.multiplyScalar(.5)); lleva(0); encuadre(); U.uExp.value = 1.7;
  // los materiales se compilan en paralelo y con la barra viva; el destino fija el espacio de color, igual que en el juego
  const compila = async d => { r.setRenderTarget(d); const p = r.compileAsync(scene, cam); r.setRenderTarget(null); await p; };
  avance(.86, 'Encendiendo las hogueras'); await respira();
  // la luz del propio foso se refleja en pieles y metales
  const cub = new T.WebGLCubeRenderTarget(128, { type: T.HalfFloatType }); await compila(cub); const cc = new T.CubeCamera(.1, 40, cub); cc.position.set(0, 1.35, .4); cc.children.forEach(k => k.layers.enable(1)); const pm = new T.PMREMGenerator(r); lugares.forEach((l, i) => { lleva(i); l.paso(1, 0); l.uni.uReflOn.value = 0; r.shadowMap.needsUpdate = true; cc.update(r, scene); reflejos[i] = pm.fromCubemap(cub.texture).texture; });
  [scene, ...lugares.slice(1).map(l => l.g)].forEach((raiz, i) => raiz.traverse(o => { for (const m of [o.material].flat()) if (m?.isMeshStandardMaterial) { m.envMap = reflejos[i]; m.envMapIntensity = m.metalness > .5 ? 1.5 : m.vertexColors ? .25 : 1.6; } }));
  avance(.9, 'Repartiendo el acero'); await respira();
  rivales = RIVALES.map((n, i) => new Actor(FICHAS[n], gs[i], scene)); act = [new Actor(FICHAS.barbaro, g0, scene), rivales[piso]]; const todos = [act[0], ...rivales]; for (const a of todos) for (const m of a.mats) { m.envMap = reflejos[0]; m.envMapIntensity = a.f.lava ? 1.2 : 1.8; } estelas = todos.map(a => creaEstela(scene, a.f.estela)); est = [estelas[0], estelas[piso + 1]];
  A.fuegos.forEach(l => l.castShadow = true); brillo = new T.PointLight(0xff2a10, 0, 3, 1.6); foco = new T.PointLight(0xffb27a, 0, 6, 1.7); scene.add(brillo, foco); destello = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;vec4 p=modelViewMatrix*vec4(0,0,0,1);p.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 v;void main(){float a=max(0.,1.-length(v));float s=pow(a,3.)*2.+max(0.,1.-abs(v.x)*22.)*a+max(0.,1.-abs(v.y)*22.)*a;gl_FragColor=vec4(vec3(7.,.9,.25)*s,1.);}' })); destello.renderOrder = 9; destello.visible = false; scene.add(destello);
  scene.add(cam, orilla); cam.add(A.frente); coloca(-.95, 1.25); act[0].giro = Math.PI / 2 - .55; act[1].giro = -Math.PI / 2 + .35;
  // la carne se compila aquí: si no, el primer remate se congelaba más de un segundo
  avance(.94, 'Afilando las espadas'); await respira();
  await compila(cub); avance(.96); await respira(); cuadro(0); avance(.97); await respira(); for (const q of todos) { q.corta('cabeza', 1); for (const t of [...q.trozos, ...q.heridas]) t.g.traverse(o => { o.frustumCulled = false; }); } X.trozos(act[0].g.position, 1); X.salpica('roto', act[0].g.position, 1, 1); X.lente(); await compila(cub); avance(.99); await respira(); cuadro(0); act[0].entero(); for (const i of lugares.keys()) { lleva(i); cuadro(0); } sube(piso); X.limpia();
  if (MOVIL) sueltaImagenes(r, scene); if (window.PAQUETE) Object.values(window.RECURSOS).forEach(URL.revokeObjectURL);
  await listo(); if (MOVIL) setTimeout(aguanta, 15000); va('titulo'); $('luchar').disabled = false; $('luchar').textContent = act[1].f.reto; $('luchar').focus({ preventScroll: true });
  window.__b = { get piso() { return piso; }, get c() { return c; }, get ia() { return ia; }, act, post, A, cam, scene, r, X, get fase() { return fase; }, get tf() { return tf; }, get gana() { return gana; }, get datos() { return datos; }, tec, pide, empieza, nuevoAsalto, cuadro, corre(s, f = 1 / 60) { for (let k = 0; k < s; k += f) cuadro(f); }, salta() { tf = 99; } }; requestAnimationFrame(n => { antes = n; bucle(n); });
})();
