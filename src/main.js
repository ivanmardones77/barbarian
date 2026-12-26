import { blanco, clava, cruce } from './choque.js'; import { gestos } from './gestos.js';
import { aligeraLuces } from './luces.js';
import { creaRitmo, creaEscala } from './ritmo.js';
import { MOVIL, MINIMO, ligero, aguanta, pesa, textura, sueltaImagenes } from './movil.js';
import * as T from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { Combate, IA, GOLPES, PATADA, VIDA, DESVIO, ABIERTO, CONTRA, ALCANCE, alCuello, llega } from './combate.js';
import { creaArena, XL } from './arena.js'; import { creaCripta } from './cripta.js'; import { creaTrono } from './trono.js'; import { creaPuente } from './puente.js';
import { creaEfectos, creaEstela } from './efectos.js';
import { Actor, FICHAS } from './actor.js';
import { creaPost } from './post.js';
import { audio } from './audio.js';
import { avance, listo, falla, respira, baja, barre } from './carga.js';
import { plano } from './cine.js';

const $ = i => document.getElementById(i), cl = document.body.classList, lerp = T.MathUtils.lerp, NUM = ['I', 'II', 'III'];
const error = m => { $('err').textContent = 'Error: ' + m; if (!/memory|allocation/i.test(m)) aguanta(); /* un corte de red no es falta de memoria */ if (cl.contains('cargando')) falla(); };
addEventListener('error', e => error(e.message)); addEventListener('unhandledrejection', e => error(e.reason?.message || e.reason));
const r = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false }); document.body.prepend(r.domElement);
aligeraLuces(MOVIL); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.info.autoReset = true;
const scene = new T.Scene(); scene.background = new T.Color(0x020203); scene.fog = new T.FogExp2(0x0b0a0d, .03);
const cam = new T.PerspectiveCamera(32, 1, .1, 90), post = creaPost(r), U = post.u; LIGERO = MINIMO || ligero.activo; post.calidad = LIGERO ? 0 : MOVIL ? 1 : 2;
const RIVALES = ['orco', 'verdugo', 'veterano', 'duelista'], PRIMERO = Math.max(0, RIVALES.indexOf(new URLSearchParams(location.search).get('rival'))), LUGAR = new URLSearchParams(location.search).get('lugar') === 'puente' ? 3 : null; // orden de la escalera; ?rival=verdugo empieza en él
const ruta = n => window.RECURSOS?.[n] || '../arte/' + n;
let fila = Promise.resolve(); const trae = f => { const p = fila.then(f); fila = p.catch(() => {}); return p; }; // en el móvil, un modelo cada vez
// el modelo trae el pelo y el cuerpo dos veces: enteros para el PC y ligeros para el móvil (melena.py y lod.py); en la web cada equipo ya baja solo lo suyo (paquete.py)
const SOBRA = ((window.PAQUETES ? null : new URLSearchParams(location.search).get('pelo')) ?? (MOVIL ? 'malla' : 'tira')) === 'malla' ? /^(tira|pc) / : /^(malla|movil) /;
const gl = new GLTFLoader(), tl = new T.TextureLoader(), pieza = async p => { piezas[1]++; const x = await p; avance(.62 + .22 * ++piezas[0] / piezas[1], 'Despertando a los luchadores'); return x; }, piezas = [0, 0], carga = { glb: n => pieza((MOVIL ? trae : f => f())(() => fetch(ruta(n)).then(r => window.RECURSOS ? new Response(r.body.pipeThrough(new DecompressionStream('gzip'))) : r).then(r => r.arrayBuffer()).then(b => gl.parseAsync(b, '')).then(g => { if (MOVIL) sueltaImagenes(r, g.scene); return g; }))), tex: async (n, color) => { const gira = /estandarte|huesos|frente|candelabro|fondo/.test(n), t = await pieza(MOVIL ? textura(ruta(n), gira) : tl.loadAsync(ruta(n))); t.flipY = gira; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (/frente/.test(n)) t.wrapS = t.wrapT = T.ClampToEdgeWrapping; if (color) t.colorSpace = T.SRGBColorSpace; return t; } };
gl.register(({ json }) => ({ name: 'sobra', beforeRoot() { for (const m of json.meshes) m.primitives = m.primitives.filter(p => !SOBRA.test(json.materials?.[p.material]?.name)); } })); // antes de leer nada: sus texturas ni se abren

let base = 5.9, px = 1;
function encuadre() { // Ivan: 6,0 m de ancho en horizontal; 4,2 m de alto en vertical
  const w = innerWidth, h = innerHeight; if (!w || !h) return; cam.aspect = w / h; const t = Math.tan(T.MathUtils.degToRad(16)); base = Math.max(Math.min(3 / (t * cam.aspect), 2.1 / t), 4.2);
  const k = w < h && cl.contains('tactil') ? T.MathUtils.clamp((w / h - .43) * 1.3, 0, .17) : 0; if (k) cam.setViewOffset(w, h, 0, Math.round(h * k), w, h); else cam.clearViewOffset(); // en vertical sube la imagen lo justo para que los botones no tapen los pies
  r.setPixelRatio(Math.min(devicePixelRatio, [MOVIL ? 1.15 : 1, 1.25, 2][post.calidad]) * px); r.setSize(w, h, false); const v = r.getDrawingBufferSize(new T.Vector2()); post.mide(v.x, v.y); cam.updateProjectionMatrix();
}
addEventListener('resize', encuadre);
// 2 entera · 1 sin reflejo del suelo · 0 ligera: además sin oclusión, con suavizado barato y solo con la sombra de la luna; si ni así llega, a .8 de tamaño. Las sombras se apagan con datos: quitar castShadow recompila todo y congela el juego unos cuatro segundos
function calidad(n, escala = 1) {
  post.calidad = n; px = escala; A.fuegos.forEach((l, i) => Object.assign(l.shadow, { autoUpdate: !MOVIL && n > 1, needsUpdate: n > 0, intensity: +(n > 0) })); peina(); encuadre(); pintaLig();
}
// sin la sombra de los braseros parecían flotar: una mancha bajo cada uno, que no cuesta nada
const manchas = [0, 1].map(() => { const m = new T.Mesh(new T.PlaneGeometry(2.3, 1.35), new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;void main(){float a=max(0.,1.-length(v));gl_FragColor=vec4(0.,0.,0.,a*a*(3.-2.*a)*.95);}' })); m.rotation.x = -Math.PI / 2; m.position.y = .012; m.renderOrder = 1; m.layers.set(1); m.visible = false; scene.add(m); return m; });
const peina = () => scene.traverse(o => { if (/^tira/.test(o.material?.name)) o.castShadow = post.calidad > 0; }); // el pelo es un tercio de los triángulos y su sombra casi no se ve
const afloja = fps => { if (post.calidad) { if (post.calidad === 1) ligero.pon(String(Date.now())); calidad(post.calidad - 1); } else { const n = escala(px, fps); if (n !== px) calidad(0, n); } }; let escala = creaEscala(), msCuadro = 1 / 60;
const pintaLig = () => { $('ligero').textContent = 'Modo ligero: ' + (post.calidad ? 'no' : ligero.puesto ? 'sí (automático)' : 'sí'); $('cps').textContent = `${Math.round(1 / msCuadro)} imágenes por segundo${px < 1 ? ` · tamaño ${px * 100 | 0} %` : ''}`; };
// lo que tarda de verdad un cuadro, esperando a que la gráfica acabe; el mejor de varios, que al arrancar va dormida
function tantea() { const gl = r.getContext(), p = new Uint8Array(4), t0 = performance.now(); let ms = 1e9; for (let i = 0; i < 12 && performance.now() - t0 < 500; i++) { const a = performance.now(); cuadro(0); r.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); ms = Math.min(ms, performance.now() - a); } return ms; }
// sin imagen no se puede seguir, y en el móvil las texturas ya se soltaron: se recarga desde lo guardado y se vuelve al mismo rival
let perdido = false; r.domElement.addEventListener('webglcontextlost', e => {
  e.preventDefault(); perdido = true; if (MOVIL && ligero.auto && !ligero.activo) ligero.pon(String(Date.now())); aguanta(); audio.mudo(true); cl.add('pausa', 'perdida');
  $('pausa').innerHTML = '<h2>Se ha perdido la imagen</h2><p>El equipo ha necesitado la memoria. Sigues contra el mismo rival.</p><button class="btn">Volver</button>'; $('pausa').onclick = () => location.replace('?rival=' + RIVALES[piso]);
});

// ---- entrada ----
const tec = {}, toque = { mover: 0, bloqueo: false, agachar: false }; let pulso = null;
const GT = { ' ': 'desvio', j: 'alto', k: 'medio', l: 'bajo', n: 'patada', m: 'rodar', u: 'giro' };
const pide = tipo => { pulso = { tipo, dir: tipo === 'rodar' ? (toque.mover || (tec.d || tec.arrowright ? 1 : 0) - (tec.a || tec.arrowleft ? 1 : 0)) : 0 }; };
addEventListener('keydown', e => { if (e.target.closest?.('a')) return; /* Intro en un enlace lo abre, no empieza el combate */ const k = e.key.toLowerCase(); if ([' ', 'arrowdown', 'arrowup'].includes(k)) e.preventDefault(); if (e.repeat) return; tec[k] = true; audio.inicia(); if (GT[k]) pide(GT[k]);
  if (k === 'p' || k === 'escape') pausa(!cl.contains('pausa')); if (k === 'enter' || (k === ' ' && fase !== 'lucha')) { e.preventDefault(); if (k === 'enter') corta(); if (fase === 'titulo' || fase === 'fin') empieza(); else if (fase === 'entrada' || (fase === 'ko' && tf > 2.6 && k === 'enter')) tf = 99; } }); // el KO se salta pasado el remate y solo con Enter: Espacio es el bloqueo
addEventListener('keyup', e => tec[e.key.toLowerCase()] = false); addEventListener('blur', () => { for (const k in tec) tec[k] = false; Object.assign(toque, { mover: 0, bloqueo: false, agachar: false }); });
document.addEventListener('visibilitychange', () => { audio.duerme(document.hidden); if (document.hidden && fase === 'lucha') pausa(true); });
const pausa = p => { if (perdido) return; if (p && !cl.contains('jugando')) return; cl.toggle('pausa', p); if (p) pintaLig(); audio.mudo(p); if (!p) pulso = null; /* lo pulsado en pausa no cuenta */ }; $('pausa').onclick = () => pausa(false); $('parar').onclick = () => pausa(true);
$('ayuda').innerHTML = $('teclas').innerHTML; const pintaSon = () => { $('sonido').textContent = 'Sonido: ' + (audio.callado ? 'no' : 'sí'); }; pintaSon(); $('sonido').onclick = e => { e.stopPropagation(); audio.calla(!audio.callado); pintaSon(); };
$('ligero').onclick = e => { e.stopPropagation(); const v = post.calidad > 0; ligero.pon(v ? 'si' : 'no'); escala = creaEscala(); calidad(v ? 0 : MOVIL ? 1 : 2); };
const alTacto = () => { if (!cl.contains('tactil')) { cl.add('tactil'); encuadre(); } }; if (matchMedia('(pointer:coarse)').matches) cl.add('tactil');
addEventListener('pointerdown', e => { audio.inicia(); corta(); if (e.pointerType === 'touch' && fase !== 'titulo') alTacto(); if ((fase === 'entrada' && tf > .4) || (fase === 'ko' && tf > 2.6 && !e.target.closest?.('#tactil'))) tf = 99; }); // el KO, pasado el remate y no desde los botones de lucha
for (const b of document.querySelectorAll('#tactil button')) { const { m, h, g } = b.dataset, pon = v => { b.classList.toggle('on', v); if (m) toque.mover = v ? +m : toque.mover === +m ? 0 : toque.mover; if (h) toque[h] = v; }; b.addEventListener('pointerdown', e => { e.preventDefault(); pon(true); if (g || h === 'bloqueo') pide(g || 'desvio'); navigator.vibrate?.(8); b.setPointerCapture(e.pointerId); }); for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => pon(false)); }
// la espada con el dedo (o los botones de siempre, a elegir en la pausa)
let trazos = 0; const ponMando = v => { cl.toggle('gestos', v); $('mando').textContent = 'Control: ' + (v ? 'gestos' : 'botones'); Object.assign(toque, { bloqueo: false }); }; let conGestos = true; try { conGestos = localStorage.barbarianMando !== 'botones'; } catch {} ponMando(conGestos);
$('mando').onclick = e => { e.stopPropagation(); ponMando(conGestos = !conGestos); try { localStorage.barbarianMando = conGestos ? 'gestos' : 'botones'; } catch {} };
gestos($('gestos'), { pide: g => { pide(g); navigator.vibrate?.(8); if (g !== 'desvio' && ++trazos === 5) $('gestos').classList.add('sabe'); }, guardia: v => { toque.bloqueo = v; }, trabados: () => !!c.cruce });
$('luchar').onclick = $('otra').onclick = e => { if (e.pointerType === 'touch') alTacto(); if (cl.contains('tactil')) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch(() => {}); /* aquí y no al tocar: esconder la ayuda mueve el botón bajo el dedo */ audio.inicia(); empieza(); };
const jugador = () => { const e = { mover: Math.max(-1, Math.min(1, (tec.d || tec.arrowright ? 1 : 0) - (tec.a || tec.arrowleft ? 1 : 0) + toque.mover)), bloqueo: tec[' '] || toque.bloqueo, agachar: tec.s || tec.arrowdown || toque.agachar, pulso }; pulso = null; return e; };

// ---- marcador ----
for (const i of [0, 1]) $('v' + i).innerHTML = '<i></i>'.repeat(VIDA);
const pintaVida = () => c.L.forEach((l, i) => { const v = $('v' + i); [...v.children].forEach((s, k) => s.classList.toggle('no', k >= l.vida)); v.classList.toggle('filo', l.vida <= 2); });
const pintaVict = () => gana.forEach((n, i) => [...$('w' + i).children].forEach((s, k) => s.classList.toggle('si', k < n)));
const cartel = (t, d = 1.5, rojo) => { const q = $('cartel'); q.textContent = t; q.style.setProperty('--d', d + 's'); q.classList.remove('va'); q.classList.toggle('rojo', !!rojo); q.classList.toggle('ko', fase === 'ko'); void q.offsetWidth; q.classList.add('va'); };

// ---- estado del duelo ----
let A, X, act, est, rivales = [], estelas, lugares, reflejos = [], piso = PRIMERO, c = new Combate(), ia, fase = 'carga', tf = 0, asalto = 0, gana = [0, 0], t = 0, para = 0, freno = 0, lento = 1, tiembla = 0, ganador = null, tajo = null, cine = null, aviso = null, hecho = {}, siguePos = new T.Vector3();
const una = (k, cond, f) => { if (cond && !hecho[k]) { hecho[k] = 1; f(); } }, va = f => { fase = f; tf = 0; hecho = {}; };
const rueda = v => { cine = v; cl.toggle('cine', !!v); }, corta = () => { if (cine?.t > 1.5) cine.t = 99; }; // lo pulsado con el propio golpe no salta la escena
function coloca(x0, x1) { act.forEach((a, i) => { a.entero(); a.x = i ? x1 : x0; a.giro = null; a.toca(a.f.idle, { loop: true, fade: 0 }); }); }
// en vertical la cámara se aleja tanto que asoma el canto del suelo: se funde a negro
const orilla = new T.Mesh(new T.PlaneGeometry(40, 4.6), new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying float k;void main(){k=1.-uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float k;void main(){gl_FragColor=vec4(0.,0.,0.,smoothstep(0.,.42,k));}' })); orilla.rotation.x = -Math.PI / 2; orilla.position.set(0, .02, 4.7); orilla.renderOrder = 4; orilla.layers.set(1);
function lleva(n, callando) { // cambia de escenario: geometría, luces, niebla y lo que se refleja en los luchadores
  A = lugares[n]; lugares.forEach((l, i) => l.g.visible = i === n); A.monta(); scene.fog.color.set(A.niebla[0]); scene.fog.density = A.niebla[1]; X.pavesas(A.pavesas); if (!callando) audio.lugar(A.gente, A.son); foco?.color.set(A.foco); if (reflejos[n]) for (const a of [act?.[0], ...rivales].filter(Boolean)) for (const m of a.mats) m.envMap = reflejos[n];
}
function sube(n) { // el rival que toca sale a escena y los demás se retiran con sus pedazos
  piso = n; rivales.forEach((a, i) => { a.entero(); a.uSangre.value = a.uFilo.value = 0; a.g.visible = i === n; estelas[i + 1].paso(a.v[0], a.v[1], false, 9); }); act[1] = rivales[n]; est[1] = estelas[n + 1]; lleva(sitio(n)); document.querySelectorAll('.nom')[1].textContent = act[1].f.nombre;
}
function empieza() { if (!['titulo', 'fin'].includes(fase) || (fase === 'fin' && tf < 1.2)) return; /* el último golpe no salta el resultado */ if (fase === 'fin' && !ganador) { const n = (piso + 1) % RIVALES.length; if (!rivales[n]) { if (!$('otra').disabled) acerca(); return; } sube(n); } gana = [0, 0]; asalto = 0; X.limpia(); c = new Combate(); coloca(-XL - 1.1, XL + 1.1); act.forEach(a => a.uSangre.value = a.uFilo.value = 0); act[0].giro = Math.PI / 2; act[1].giro = -Math.PI / 2; cl.remove('titulo', 'fin'); U.uMuerte.value = 0; pintaVict(); pintaVida(); va('entrada'); audio.animo(.35); audio.suena('cadena', .8, { x: -3 }); }
function nuevoAsalto() { c = new Combate(gana.map(n => n === 1)); const memo = asalto && ia.memo; ia = new IA(Math.min(2, asalto + piso), Math.random, act[1].f.perfil); if (memo) ia.memo = memo; /* lo que aprendió de ti le dura todo el combate */ coloca(-1.6, 1.6); $('asalto').textContent = NUM[asalto]; pintaVida(); cl.add('jugando'); U.uMuerte.value = 0; va('listos'); audio.animo(.4 + asalto * .2); }

// pone la hoja donde toca en el instante del golpe y dice dónde muerde: punto, plano del tajo y hueso
const VC = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
function contacto(A, LA, D, LD, golpe, acero) {
  const antes = VC[0].copy(A.v[1]), obj = acero ? [VC[1].copy(D.v[0]).lerp(D.v[1], .3), VC[2].copy(D.v[0]).lerp(D.v[1], .85), 0] : blanco(golpe, D, LD, Math.abs(D.x - A.x));
  const lejos = Math.abs(D.x - A.x); A.paso(0); A.clava(LA.dir, obj, lejos); if (acero === 'para') { D.tino.k = [0, 0, 0]; const hoja = X => [X.v[0].clone().lerp(X.v[1], .3), X.v[1].clone(), 0]; for (let n = 0; n < 3; n++) { if (D.defensa.w > .5) { if (D.encuentra(A.v) < .03) break; } else { D.clava(LD.dir, hoja(A), lejos); if (D.tino.falta < .03) break; } A.clava(LA.dir, hoja(D), lejos); if (A.tino.falta < .03) break; } } /* se buscan hasta tocarse */ const [a, b] = A.v, filo = b.clone().sub(a).normalize(), n = filo.clone().cross(b.clone().sub(antes)); if (n.lengthSq() < 1e-5) n.set(0, 1, 0); n.normalize();
  if (acero) { const [s, t] = cruce(a, b, D.v[0], D.v[1]); return { p: a.clone().lerp(b, s).add(D.v[0].clone().lerp(D.v[1], t)).multiplyScalar(.5), n }; }
  const m = clava(A.v, D.cuerpo.mueve(), golpe === 'giro' ? 'alto' : golpe), p = a.clone().lerp(b, m.hoja), eje = m.c.p.clone().lerp(m.c.q, m.eje), fuera = new T.Vector3(A.x - eje.x, 0, .55 * Math.abs(A.x - eje.x) + .05).normalize(); // la piel que ven la hoja y la cámara
  return { p: fuera.multiplyScalar(m.c.r * .9).add(eje).setY(p.y), n, hueso: m.c.a, hondo: m.hondo };
}
const bBloqueo = document.querySelector('#tactil [data-h=bloqueo]'); let paradas2 = 0, desvios = 0, paradas = 0, cuelas = 0; // las tres primeras veces se dice qué hacer
const voz2 = i => { const f = act[i].f, fiera = i && !f.voz; audio.suena(fiera ? 'quejaO' : 'quejaB', .4, { x: act[i].x, tono: f.voz || f.grave || 1, en: .06, canal: 'v' + i }); };
const rodada = e => e.quien !== 1 ? null : e.golpe === 'giro' && e.tipo !== 'muerte' && (e.corte || 'cabeza') === 'cabeza' ? RIVALES[piso] : e.golpe === 'alto' && (e.tipo === 'muerte' || e.corte === 'brazo') ? 'brazo' : null; // qué película toca: la cabeza con el giro o el brazo con el alto
const SILBA = { giro: .8, alto: .92, medio: 1, bajo: 1.12 };
const HP = new T.Vector3(), giraH = new T.Quaternion(), alPecho = i => act[i].lugar(act[i].pecho, new T.Vector3());
const nudo = () => { const [a, b] = act.map(q => q.v), [s, t] = cruce(...a, ...b); return a[0].clone().lerp(a[1], s).lerp(b[0].clone().lerp(b[1], t), .5); }; // donde se tocan los dos aceros
function sucesos() {
  for (const e of c.eventos.splice(0)) {
    const i = e.quien, a = act[i], L = c.L[i], otro = act[1 - i], x = L.x, dir = Math.sign(L.x - c.L[1 - i].x) || 1; if (e.tipo === 'remate' && otro.f.aplasta) e.corte = 'cabeza'; /* la maza no corta: remate siempre a la cabeza, que es lo que revienta */ a.suceso(e, GOLPES, PATADA); const fiera = i && !a.f.voz, voz = (n, v, o) => audio.suena(n, v, { ...o, tono: (o.tono || 1) * (a.f.voz || a.f.grave || 1), canal: 'v' + i }), fuerte = e.golpe === 'alto' || e.golpe === 'giro' || !!e.contra, alto = { giro: 1.5, alto: 1.52, medio: 1.15, bajo: .62 }[e.golpe] || 1.1, LO = c.L[1 - i], toque = e.golpe && !e.solo && ['impacto', 'muerte', 'vencido', 'decapita', 'remate', 'bloqueo'].includes(e.tipo) && LO.estado === 'paso' && LO.golpe === e.golpe ? contacto(otro, LO, a, L, e.golpe, e.tipo === 'bloqueo' && 'para') : null; if (toque?.hueso && !otro.f.aplasta) a.marca(toque.p, toque.n, toque.hueso, fuerte ? .2 : .15);
    if (e.tipo === 'aviso') { const d = e.dur + GOLPES[e.golpe].anuncio - DESVIO; const bajo = e.golpe === 'bajo'; aviso = { i, t: d, d, f: fuerte ? 1 : bajo ? 1.1 : .7 }; destello.material.uniforms.uR.value = bajo ? .5 : 0; /* el bajo no se bloquea: su aviso es un anillo, no una estrella */ if (fuerte) voz(fiera ? 'gruñe' : 'jadeo', .5, { x }); else audio.suena('corte', .22, { x, tono: 1.5 }); /* medio y bajo: roce de hoja */ } // todos los golpes se anuncian; la cuenta acaba al abrirse la ventana del desvío
    else if (e.tipo === 'ataque') { if (e.golpe === 'giro') { X.polvo(x, 0, 14, 1.1); voz(fiera ? 'gruñe' : 'jadeo', .45, { x, tono: .9 }); for (const en of [.12, .34]) audio.suena(fiera ? 'hacha' : 'corte', .4, { x, en, tono: .8 + en }); } else { const tono = SILBA[e.golpe]; L.silbo = lento === 1 && freno <= 0; if (L.silbo) audio.suena(fiera ? 'hacha' : 'corte', .5, { x, tono, en: Math.max(0, GOLPES[e.golpe].anuncio - .12 / tono) }); } /* el silbido culmina al llegar el filo; a cámara lenta no se puede predecir y suena en el corte */ if (Math.random() < .5) voz(fiera ? 'gruñe' : 'jadeo', fiera ? .28 : .34, { x, tono: fiera ? 1.25 : 1 }); }
    else if (e.tipo === 'corte') { if (!L.silbo || e.golpe === 'giro') audio.suena(fiera ? 'hacha' : 'corte', .5, { x, tono: SILBA[e.golpe] }); L.silbo = false; }
    else if (e.tipo === 'patea') audio.suena('corte', .3, { x, tono: .7 });
    else if (e.tipo === 'muerte' && e.solo) voz(fiera ? 'muereO' : 'muereB', .6, { x });
    else if (['impacto', 'muerte', 'vencido'].includes(e.tipo)) {
      const p = toque ? toque.p : HP.set(x - dir * .14, alto, .1).clone(), mata = e.tipo === 'muerte'; a.recula(fuerte ? 1 : .6); X.salpica(e.golpe, p, dir, fuerte ? 1.35 : 1.05); X.sangre(p, dir, fuerte ? 70 : 42, fuerte ? 3.3 : 2.6, a.f.lava); if (fuerte || mata) X.trozos(p, dir, 4); a.uSangre.value = Math.max(a.uSangre.value, .25 + .6 * (1 - L.vida / VIDA)); otro.uFilo.value = Math.min(1, otro.uFilo.value + .3); otro.uSangre.value = Math.min(.55, otro.uSangre.value + .05);
      golpea(mata || e.contra ? .15 : fuerte ? .1 : .07, e.contra ? .13 : fuerte ? .1 : .055, p, i); if (e.contra) { X.sangre(p, -dir, 50, 2.2, a.f.lava); audio.suena('hueso', .7, { x }); audio.suena('bombo', .8, { x, tono: 1.2 }); } audio.suena('carne', .8, { x }); voz(fiera ? 'quejaO' : 'quejaB', .42, { x, en: .04 }); audio.grita(fuerte ? .8 : .45); if (mata) { audio.suena('hueso', .6, { x }); voz(fiera ? 'muereO' : 'muereB', .7, { x, en: .1 }); }
      if (mata && e.golpe === 'alto') a.corta('brazo', dir, bota, toque); if (e.cuela && !i && ++cuelas < 4) cartel('El bajo no se bloquea', 1.2); if (e.tipo === 'vencido') { cartel(i ? a.f.remata || 'Remátalo' : 'A su merced', 1.8, true); audio.lento(true); audio.suena('bombo', 1); audio.grita(1.2); }
    }
    else if (e.tipo === 'decapita' || e.tipo === 'remate') {
      const zona = e.corte || 'cabeza', maza = otro.f.aplasta, p = maza ? zona === 'cabeza' ? a.revienta(dir).clone() : toque ? toque.p : new T.Vector3(x - dir * .14, alto, .1) : a.corta(zona, dir, bota, toque).clone(); for (const [t, m] of { cabeza: [['alto', 1.1], ['cuello', 1.15]], brazo: [['alto', 1.2], ['roto', .9]], torso: [['medio', 1.4], ['tripa', 1], ['roto', 1]], pierna: [['bajo', 1.4], ['roto', 1.1]] }[zona]) X.salpica(t, p, dir, m); X.sangre(p, dir, 130, 3.9, a.f.lava); X.trozos(p, dir, maza ? 34 : zona === 'torso' ? 22 : 11, maza ? .8 : 1.1); if (zona === 'torso') X.sangre(p, -dir, 90, 2.4); a.uSangre.value = 1; otro.uFilo.value = 1; otro.uSangre.value = Math.min(.8, otro.uSangre.value + .3); if (!rodada(e)) { U.uLente.value.set(1, Math.random() * 9); X.lente(); }
      golpea(.16, .16, p, i); audio.suena('carne', 1, { x, tono: .8 }); audio.suena('hueso', 1, { x }); audio.suena('bombo', .9, { x, tono: 1.1 }); if (maza) audio.suena('hueso', .8, { x, tono: .8, en: .07 }); else audio.suena('tajo', 1, { x, eco: .6 }); audio.grita(1.3); if (zona !== 'cabeza') voz(fiera ? 'muereO' : 'muereB', .8, { x, en: .1 });
    }
    else if (e.tipo === 'choque') { let p, hueco = 9, va = 0; const prueba = r => { a.act.time = a.f.golpes[e.suyo][2] - r; otro.act.time = otro.f.golpes[e.golpe][2] - r; a.tino.w = 0; a.paso(0); p = contacto(otro, { dir }, a, { dir: -dir }, e.golpe, 'para').p; return cruce(...otro.v, ...a.v)[2]; }; for (const r of [0, .05, .1, .15]) { const l = prueba(r); if (l < hueco) { hueco = l; va = r; } if (l < .04) break; } if (hueco >= .04) prueba(va); /* se encuentran a medio recorrido, donde mejor se crucen */ X.chispas(p, dir, 70, 1.3); X.chispas(p, -dir, 70, 1.3); estalla(p, 1.3); golpea(.13, .09, p, i, true); audio.suena('acero', 1, { x, tono: .85 }); audio.suena('acero', .6, { x, tono: 1.35, en: .03 }); audio.suena('bombo', .5, { x, tono: 1.4 }); audio.grita(.5); }
    else if (e.tipo === 'traba') { audio.suena('acero', .7, { x, tono: .7 }); if (paradas2 < 3) cartel('Empuja con el destello', 1.1); }
    else if (e.tipo === 'senal') { const p = nudo(); destello.material.uniforms.uR.value = 0; estalla(p, 1.1); X.chispas(p, dir, 26, .9); audio.suena('desvio', .45, { x, tono: 1.5 }); navigator.vibrate?.(25); }
    else if (e.tipo === 'vence') { const p = nudo(); paradas2++; a.barre = .16; a.recula(-.7); otro.abre(); otro.recula(1.5); X.chispas(p, dir, 90, 1.6); X.chispas(p, -dir, 90, 1.6); estalla(p, 2); golpea(.1, .09, p, i, true); freno = .4; audio.suena('acero', 1, { x, tono: .8 }); audio.suena('desvio', .8, { x, eco: .8 }); audio.suena('bombo', .8, { x }); voz2(1 - i); audio.grita(.8); if (!i) cartel('Contraataca', .8); }
    else if (e.tipo === 'separa') { act.forEach(q => q.recula(1)); audio.suena('corte', .5, { x }); X.chispas(nudo(), dir, 40, 1); }
    else if (e.tipo === 'desvio') { const { p } = contacto(otro, LO, a, L, e.golpe, 'para'); a.barre = .16; a.recula(-.5); otro.abre(); otro.recula(1.2); destello.material.uniforms.uR.value = 0; X.chispas(p, dir, 90, 1.5); X.chispas(p, -dir, 90, 1.7); estalla(p, 2.2); golpea(.13, .1, p, i, true); freno = .4; audio.suena('desvio', 1, { x, eco: .8 }); audio.suena('acero', .5, { x, tono: 1.5 }); audio.suena('bombo', .8, { x }); voz2(1 - i); audio.grita(.7); if (!i) { navigator.vibrate?.(35); if (++desvios < 4) cartel('Contraataca', .8); } }
    else if (e.tipo === 'bloqueo') { const p = toque?.p || alPecho(i), h = fuerte ? 1 : .6; otro.rebota(); otro.recula(h * .7); a.recula(h); X.chispas(p, dir, 60 + 50 * h, 1.1 + .4 * h); X.chispas(p, -dir, 40 * h, 1.2); X.polvo(x, 0, 14 * h, .8); estalla(p, .8 + .7 * h); golpea(.06 + .06 * h, .04 + .05 * h, p, i, true); audio.suena('acero', .7 + .3 * h, { x, tono: fuerte ? .85 : 1.05 }); audio.suena('bombo', .6 * h, { x, tono: 1.3 }); if (!i) navigator.vibrate?.(fuerte ? 30 : 16); if (!i && ++paradas < 4) cartel(L.sacia ? 'Más tarde' : 'Pulsa justo al golpe', 1.2); } // textos cortos: el cartel es de letra grande y en vertical no cabe más
    else if (e.tipo === 'patada') { const p = alPecho(i); X.polvo(x, 0, 12); golpea(e.rompe ? .08 : .05, .08, p, i, true); audio.suena('carne', .7, { x, tono: .62 }); audio.suena('bombo', .5, { x, eco: .1 }); if (e.rompe) { audio.suena('acero', .5, { x, tono: .7 }); X.chispas(p, dir, 26, .8); } audio.grita(.35); }
    else if (e.tipo === 'rodar') { X.polvo(x, 0, 9, .8); audio.suena('corte', .16, { x, tono: .5 }); for (const en of [.16, .34]) audio.suena('paso', .4, { x, tono: .7, en }); }
    if (['impacto', 'muerte', 'decapita', 'vencido', 'remate'].includes(e.tipo)) pintaVida();
    if (['muerte', 'decapita', 'remate'].includes(e.tipo)) { ganador = 1 - i; gana[ganador]++; siguePos.copy(alPecho(i)); va('ko'); audio.lento(true); const quien = rodada(e); if (quien) { rueda({ t: 0, dir, i: -1, quien }); if (quien === 'brazo') act[i].agoniza(); } else cartel(e.tipo !== 'muerte' && act[ganador].f.aplasta ? 'Aplastado' : { cabeza: 'Decapitado', torso: 'Partido en dos', pierna: 'Desmembrado', brazo: 'Mutilado' }[e.tipo === 'decapita' ? 'cabeza' : e.corte] || 'Caído', 2.2, e.tipo !== 'muerte'); }
  }
}
const bota = (q, f, medio) => { audio.suena('carne', Math.min(.6, f * .14), { x: q.x, tono: medio.y > .25 ? .5 : .7 }); X.mancha(q.x, q.z, medio.y > .25 ? .6 : .32); X.sangre(HP.set(q.x, .08, q.z), 0, 14, 1.2); };
const estalla = (p, tam) => { onda.position.copy(p); onda.scale.setScalar(tam); onda.t = 0; onda.visible = true; };
function golpea(hs, sh, p, i, acero) { para = Math.max(para, hs); tiembla = Math.max(tiembla, sh); fov -= sh * 16; U.uGolpe.value = Math.min(1, sh * (acero ? 3 : 6)); if (acero) { brillo.color.setHex(0xffd9a0); brillo.position.copy(p).setZ(p.z + .3); luz = sh * 300; } /* el acero alumbra a los dos y no emborrona el instante del choque */ HP.copy(p).project(cam); U.uCen.value.set(HP.x * .5 + .5, HP.y * .5 + .5); U.uFlash.value.set(acero ? 0xfff0c8 : act[i].f.lava ? 0xff7a30 : 0xd01808).multiplyScalar(sh * 9); A.agita(sh * 4); }

// ---- cámara ----
const cp = new T.Vector3(0, 1.65, 6), ct = new T.Vector3(0, 1.45, 0), dp = new T.Vector3(), dt3 = new T.Vector3(); let fov = 32, dfov = 32;
function camara(dt) {
  const v = cam.aspect < 1, m = (act[0].x + act[1].x) / 2; A.luces.luna.target.position.x = m * .7; /* el foco sigue a los dos: en las esquinas se quedaban a oscuras */ orilla.visible = v && !A.abismo; let k = 6; dfov = 32;
  if (fase === 'titulo' || fase === 'carga') { const a = Math.sin(t * .11) * .22; dp.set(v ? .2 + a : -1.35 + a, .82, v ? 4.4 : 3.3); dt3.set(v ? .55 : -.55, v ? .9 : 1.42, 0); k = 40; dfov = v ? 44 : 36; }
  else if (fase === 'entrada') { if (tf < 2.7) { dp.set(-1.75 + tf * .16, .5, 2.5); dt3.set(Math.max(-4.9, act[0].x + .35), 1.3, 0); k = tf < .05 ? 999 : 5; dfov = v ? 48 : 38; } else { dp.set(2.0 - (tf - 2.7) * .13, .45, 2.45); dt3.set(Math.min(4.9, act[1].x - .2), 1.38, 0); k = tf < 2.76 ? 999 : 5; dfov = v ? 48 : 36; } }
  else if (cine) { dfov = rodaje(v); k = cine.corte ? 999 : 9; if (cine.corte) fov = dfov; }
  else if (c.cruce && fase === 'lucha') { dp.set(m + Math.sin(t * .8) * .18, 1.22, v ? 5 : 2.9); dt3.set(m, 1.42, 0); k = 5; } // cara a cara, con el acero en medio
  else if (tajo) { const [a, d] = tajo, s = Math.sign(d.x - a.x) || 1; dp.set(m - s * .25, 1.38, v ? 4.7 : 2.35); dt3.set(lerp(m, d.x, .45), 1.42, 0); k = 13; } // el tiempo se frena y la cámara entra al cuello
  else if (fase === 'ko' && act[1 - ganador].trozos.length && tf < 3) { const d = act[1 - ganador], q = d.trozos[0].g.position, l = tf < .5 ? .3 : .62; dp.set(lerp(d.x, q.x, .5) - Math.sign(q.x - d.x) * .3, .95, (v ? 5 : 3.5) + Math.min(1.6, Math.abs(q.x - d.x) * .8)); dt3.set(lerp(d.x, q.x, l), lerp(1.05, Math.min(2.1, q.y), l), lerp(0, q.z, l)); k = 4.5; } // y luego sigue al pedazo
  else if (fase === 'ko' && tf < 2.5) { const s = Math.sign(siguePos.x - act[ganador].x) || 1, cae = act[1 - ganador].muneco; dp.set(m + s * .75, .95, base * (v ? .62 : .56) + (cae ? .8 : 0)); dt3.set(lerp(m, act[1 - ganador].x, cae ? (v ? .9 : .55) : .35), cae ? .72 : 1.02, 0); k = 3.2; } // baja con el cuerpo cuando se desploma
  else if (fase === 'fin') { const w = act[ganador]; dp.set(w.x + Math.sin(t * .22) * .55 + .35, .75, v ? 3.9 : 2.9); dt3.set(w.x + (v ? 0 : 0), v ? 1.1 : 1.22, 0); k = 1.6; dfov = v ? 42 : 36; }
  else { const z = c.L.some(l => l.vencido) ? .9 : c.L.some(l => l.estado === 'abierto') ? .8 : Math.max(0, 1 - Math.abs(act[0].x - act[1].x) / 2.2) * .35; const lejos = v ? Math.max(base - z, (Math.abs(act[0].x - act[1].x) / 2 + .7) / (Math.tan(T.MathUtils.degToRad(16)) * cam.aspect)) : base - z; /* en vertical se abre hasta que caben los dos */ const sigue = v ? 1 : cl.contains('tactil') ? .8 : 0; /* en táctil apaisado sigue más: junto a la pared, los botones tapaban al rival */ const y = !v && sigue ? T.MathUtils.clamp((cam.aspect - 1.85) * .5, 0, .25) : 0; /* móvil muy ancho: baja para que se vean los pies */ dp.set(m * (sigue || .5), 1.65 - y - z * .25 + Math.max(0, lejos - base) * .06, lejos); dt3.set(m * (sigue || .42), 1.45 - y, 0); k = 5; }
  const q = 1 - Math.exp(-dt * k); cp.lerp(dp, q); ct.lerp(dt3, q); fov = lerp(fov, dfov, q); const s = tiembla, n = f => Math.sin(t * f) + Math.sin(t * f * 1.73 + 2);
  cam.position.set(cp.x + n(61) * s * .45 + Math.sin(t * .5) * .012, cp.y + n(73) * s * .4 + Math.sin(t * .37) * .01, cp.z); cam.lookAt(ct.x, ct.y, ct.z); cam.rotateZ(n(47) * s * .05); if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; } cam.updateProjectionMatrix(); cam.updateMatrixWorld(); U.uFoco.value = cp.distanceTo(ct); tiembla *= Math.exp(-dt * 7); if (tiembla < .0005) tiembla = 0;
}

// ---- la película del giro ----
const CS = new T.Vector3(), LADO = 4.9; // más allá la cámara se mete tras las rejas
function brota(h, f, sube = 0) { h.getWorldPosition(HP); dp.set(0, 0, 1).applyQuaternion(h.getWorldQuaternion(giraH)); dp.y += sube; X.chorro(HP, dp.normalize(), f); }
function pelicula(dt, per) {
  tf = 0; cine.t += dt; const q = plano(cine.quien, cine.t), h = per.heridas[0].g, t0 = per.trozos[0].g;
  if (!q) { rueda(null); tf = 2.3; const brazo = !!per.agonia; if (brazo) per.agonia.suelta = true; cartel(brazo ? 'Mutilado' : 'Decapitado', 1.8, true); return; }
  if (cine.corte = q.i !== cine.i) { cine.i = q.i; const x = per.x; audio.suena('bombo', .9, { x, tono: .7 });
    if (q.n === 'filo') audio.suena('tajo', .7, { x, tono: .5, eco: .9 }); if (q.n === 'vuela') audio.suena('corte', .5, { x, tono: .35, eco: .9 });
    if (q.n === 'grito') { audio.lento(false); audio.suena(per.f.lava || !per.f.voz ? 'muereO' : 'muereB', 1, { x, tono: per.f.voz || per.f.grave || 1, eco: .6 }); }
    if (q.n === 'risa') { const a = act[ganador]; a.toca('gesto_being cocky', { t: .2, vel: .7, fade: 0 }); a.rie = 0; audio.suena('rie', 1, { x: a.x, eco: .5 }); }
    if (q.n === 'fuente') { h.getWorldPosition(HP); X.sangre(HP, cine.dir, 90, 2.6, per.f.lava); X.sangre(HP, -cine.dir, 90, 2.2); X.trozos(HP, cine.dir, 10, .8); audio.suena('carne', .9, { x, tono: .5, eco: .8 }); } }
  cine.late = (cine.late ?? .55) - dt; if (cine.late <= 0) { cine.late = .75; audio.suena('bombo', .5, { tono: .55 }); }
  if (q.n === 'fuente') una('cristal', q.u > .45, () => { U.uLente.value.set(1, Math.random() * 9); X.lente(); });
  cine.gota = (cine.gota || 0) - dt; if (cine.gota <= 0) { cine.gota = .03; const s = .55 + .6 * Math.sin(cine.t * 7) ** 2; brota(h, 3.4 * s, 1); if (q.n === 'fuente') { brota(h, 4.2 * s, 3); brota(h, 3 * s, 3); brota(h, 1.3); } brota(t0.userData.munon, q.n === 'rueda' ? .5 : 1.1); if (per.agonia && Math.random() < .12) X.charco(per.x, 0); }
  lento = q.vel; U.uMuerte.value = .3; una('cae', per.muneco?.golpe, () => { X.polvo(per.x, 0, 22, 1.2); audio.suena('bombo', .4, { x: per.x }); });
}
function rodaje(v) { // coloca la cámara y la luz del plano; en vertical se aleja y abre para que quepa
  const q = plano(cine.quien, cine.t) || { ...cine.q, u: 1 }, per = act[1 - ganador], s = cine.dir, e = q.u * q.u * (3 - 2 * q.u), va = ([a, b]) => lerp(a, b, e), lejano = s < 0 && cine.quien === 'brazo' && q.i < 2, /* el brazo cae al otro lado del cuerpo: de frente y con aire */ g = T.MathUtils.degToRad(lejano ? 6 : s < 0 && q.n === 'filo' ? Math.abs(va(q.a)) : va(q.a)) * s, /* con los lados cambiados el brazo del héroe taparía el corte */ l = va(q.r) * (v ? 1.45 : 1) * (lejano ? 1.5 : 1); cine.q = q;
  if (q.m === 'cabeza') CS.copy(per.trozos[0].g.position); else if (q.m === 'heroe') act[ganador].lugar(act[ganador].cab, CS); else if (q.m === 'cara') per.lugar(per.cab, CS).lerp(per.heridas[0].g.getWorldPosition(HP), .35); else if (q.m === 'dos') CS.set((act[0].x + act[1].x) / 2, .85, 0); else if (q.m === 'cuerpo') { per.lugar(per.lomo[0], CS); CS.y = Math.max(CS.y, .85); } else per.heridas[0].g.getWorldPosition(CS);
  dp.set(T.MathUtils.clamp(CS.x + Math.sin(g) * l, -LADO, LADO), Math.max(.15, CS.y + va(q.h) * (v ? 1.2 : 1)), 0); dp.z = CS.z + Math.sqrt(Math.max(0, l * l - (dp.x - CS.x) ** 2)); /* lo que quita la pared se lo lleva hacia el frente */ foco.position.set(CS.x - s * .9, CS.y + .8, CS.z + 1.1); dt3.copy(CS); return q.f * (v ? 1.3 : 1);
}
// ---- guion ----
function guion(dt) {
  tf += dt; const [h, o] = act, an = (a, x, v) => { const d = x - a.x, p = Math.min(Math.abs(d), v * dt); a.x += Math.sign(d) * p; a.toca(p > 1e-4 ? a.f.anda : a.f.idle, { loop: true, vel: a.f.pisa > 1 ? 1.05 : .95, fade: .25 }); return p < 1e-4; };
  if (fase === 'entrada') {
    const p0 = T.MathUtils.smoothstep(tf, .1, 1.0), p1 = T.MathUtils.smoothstep(tf, 2.7, 3.4); A.puertas[0].position.y = p0 * 2.5; A.puertas[1].position.y = p1 * 2.5; una('c2', tf > 2.6, () => audio.suena('cadena', .8, { x: 3 }));
    if (tf > .5) an(h, -1.6, 2.0); if (tf > 3.0 && tf < 4.3) an(o, 4.1, 1.7); una('ruge', tf > 4.3, () => { o.toca(o.f.reta, { fade: .2, vel: 1.25 }); o.brasa = 2.4; if (o.f.voz) audio.suena('acero', .4, { x: 2, tono: 1.6 }); else audio.suena('ruge', .85, { x: 2 }); audio.grita(.8); }); if (tf > 4.6 && !o.f.voz) tiembla = Math.max(tiembla, .012);
    if (tf > 6.3 || tf > 90) { A.puertas.forEach(p => p.position.y = 0); o.brasa = 1; nuevoAsalto(); cp.set(0, 1.7, base * 1.12); ct.set(0, 1.45, 0); audio.suena('bombo', .8); }
  } else if (fase === 'listos') { una('a', tf > .15, () => { cartel(asalto === 2 ? 'Asalto final' : 'Asalto ' + NUM[asalto], 1.35); audio.suena('bombo', .8); }); una('b', tf > (asalto ? 1 : 1.55), () => { cartel('Lucha', .9); audio.suena('timbal', .9); audio.suena('bombo', .9); audio.grita(.6); }); if (tf > (asalto ? 1.3 : 1.85)) { pulso = null; va('lucha'); } } // desde el segundo asalto, medio segundo menos de cartel
  else if (fase === 'ko') {
    const per = act[1 - ganador]; if (cine) return pelicula(dt, per); lento = tf < (per.trozos.length ? 1.9 : 1) ? .22 : lerp(lento, 1, .06); U.uMuerte.value = lerp(U.uMuerte.value, tf < 2.6 && ganador === 1 ? .8 : tf < 1.2 ? .35 : 0, .06);
    if (per.heridas.length && tf < 4.2) { per.pulso = (per.pulso || 0) - dt * (lento < .5 ? .45 : 1); if (per.pulso <= 0) { per.pulso = .022; for (const h of per.heridas) { h.g.getWorldPosition(HP); X.chorro(HP, dp.set(0, 0, 1).applyQuaternion(h.g.getWorldQuaternion(giraH)), { cabeza: 3.1, torso: 1.9, brazo: 1.7, pierna: 1.6 }[h.zona] * Math.max(.18, 1 - tf / 4.4) * (.55 + .6 * Math.sin(tf * 11) ** 2)); } } }
    una('charco', tf > (per.trozos.length ? 2.2 : 1.5), () => { const p = per.lugar(per.pecho, HP); X.charco(p.x, p.z + .05, per.trozos.length ? 1.25 : .8); for (const q of per.trozos) X.charco(q.g.position.x, q.g.position.z, .5, .2); });
    una('fin', tf > 2.4, () => audio.lento(false)); una('celebra', tf > (per.trozos.length ? 2.6 : 1.3), () => { const w = act[ganador]; w.toca(w.f.gana, { fade: .3 }); w.gana = 1; audio.grita(1); }); una('cae', per.muneco?.golpe, () => { X.polvo(per.x, 0, 22, 1.2); audio.suena('bombo', .4, { x: per.x }); }); una('arma', per.muneco?.suena || per.trozos.some(q => q.muneco?.suena), () => audio.suena('acero', .45, { x: per.x, tono: .7 }));
    if (tf > (per.trozos.length ? 5.4 : 4.1)) { if (gana[ganador] === 2) { va('fin'); cl.remove('jugando'); cl.add('fin'); const yo = !ganador; const sig = FICHAS[RIVALES[piso + 1]]; $('f1').textContent = !yo ? 'Has caído' : sig ? 'Victoria' : 'El foso es tuyo'; $('otra').textContent = yo && sig ? sig.reto : 'Otra vez al foso'; $('f1').style.color = yo ? '#ffd9a0' : '#e0452c'; $('f2').textContent = !yo ? act[1].f.caido : sig ? `La otra verja vuelve a crujir. ${['Aún queda uno', 'Aún quedan dos', 'Aún quedan tres'][RIVALES.length - piso - 2] || 'Aún quedan más'}.` : 'El foso calla. Las verjas se abren para ti.'; audio.animo(0); audio.suena('cuerno', yo ? .6 : .45, { tono: yo ? 1 : .75, eco: .8 }); if (yo && sig) { audio.suena('cadena', .5, { x: 3, en: .6 }); if (!sig.voz) audio.suena('ruge', .3, { x: 3, eco: .9, en: .9 }); } if (yo) acerca(); } else { asalto++; pintaVict(); nuevoAsalto(); } } else una('v', tf > 1.4, pintaVict);
  } else if (fase === 'fin') { const w = act[ganador]; if (w.act.time >= w.act.getClip().duration - .05) w.toca(w.nom === w.f.gana ? w.f.idle : w.f.gana, { fade: .35, loop: false }); }
}

// ---- bucle ----
let antes = performance.now(), ritmo = creaRitmo(), turnoSombra = 0, datos = {}, resto = 0;
function cuadro(dr) {
  if (cl.contains('pausa')) dr = 0; t += dr; if (fase !== 'ko') lento = 1; if (freno > 0) { freno -= dr; if (fase === 'lucha') lento = .3; }
  { const antes = tajo; tajo = null; if (fase === 'lucha') for (const i of [0, 1]) { const A = c.L[i], D = c.L[1 - i]; if (A.estado === 'anuncio' && GOLPES[A.golpe].anuncio - A.t < (i && !D.vencido && D.estado !== 'abierto' ? .03 : .1) && (alCuello(A, D) || (((D.vencido && !D.muerto) || (D.estado === 'abierto' && D.vida <= CONTRA)) && c.dist < ALCANCE[1]))) { tajo = [act[i], act[1 - i]]; lento = .13; } } if (tajo && !antes) { audio.lento(true); audio.suena('bombo', .9); audio.suena('bombo', .6, { en: .28 }); } else if (antes && !tajo && fase === 'lucha' && !c.L.some(l => l.vencido)) audio.lento(false); }
  let dt = dr * lento; if (para > 0) { para -= dr; dt *= .05; }
  guion(dr); const lucha = fase === 'lucha';
  if (lucha) { resto += dt; const P = 1 / 120; let e = jugador(); while (resto >= P) { resto -= P; c.paso(P, e, ia.piensa(P, c)); e = { ...e, pulso: null }; if (c.fin !== null) { resto = 0; break; } } if (e.pulso) pulso = e.pulso; } { const p0 = para; sucesos(); if (para > p0) dt = 0; } // el parón empieza en este mismo cuadro: si no, la hoja se va antes de verse el contacto
  act.forEach((a, i) => { { const d = Math.abs(a.x - (a.xa ?? a.x)); a.xa = a.x; if (d < .2 && (fase === 'entrada' || (lucha && c.L[i].estado === 'guardia')) && (a.trecho = (a.trecho || 0) + d) > .72 * a.f.pisa) { a.trecho = 0; audio.suena('paso', fase === 'entrada' ? .5 : .28, { x: a.x, tono: a.f.voz ? 1.2 : i ? .85 : 1 }); } } a.paso(dt, ['lucha', 'listos', 'ko'].includes(fase) && !(fase === 'ko' && i === ganador && hecho.celebra) ? c.L[i] : null, act[1 - i], c.L[1 - i]); const l = c.L[i], s = l.estado; if (fase === 'lucha' && !c.L[1 - i].muerto && (s === 'paso' || s === 'recup' ? !l.dio : s === 'anuncio' && (!llega(l, c.L[1 - i]) || (l.golpe === 'giro' && l.t < GOLPES.giro.anuncio - .11)))) a.aparta(l.dir, act[1 - i], c.dist > ALCANCE[1] && c.L[1 - i].estado !== 'rodar'); est[i].paso(a.v[0], a.v[1], (fase === 'lucha' || fase === 'ko') && !(cine?.i > 0) && a.nom === a.f.golpes[l.golpe]?.[0] && ((s === 'anuncio' && l.t > GOLPES[l.golpe].anuncio * .55) || s === 'paso' || (s === 'recup' && l.t < (l.golpe === 'giro' ? .3 : .05))), dt); if (i && fase === 'lucha') a.brasa = lerp(a.brasa, 1 + (1 - l.vida / VIDA) * .9 + (s === 'aviso' || s === 'anuncio' ? 1.3 : 0), .15); });
  if (fase === 'lucha' && c.cruce) { const f = .5 * Math.sin(t * 5.3) + .3 * Math.sin(t * 13.7); act.forEach((a, i) => { a.empV += (i ? -f : f) * dr * 60 * .35; }); act[0].encuentra(act[1].v); act[1].encuentra(act[0].v); if (Math.random() < dr * 14) { X.chispas(nudo(), Math.random() < .5 ? 1 : -1, 5, .6); if (Math.random() < .3) audio.suena('acero', .14, { x: act[0].x, tono: 1.7 + Math.random() * .5 }); } } // el forcejeo: se vencen a un lado y a otro sin separar las hojas
  if (aviso) { aviso.t -= dt; const s = c.L[aviso.i].estado, q = 1 - Math.max(0, aviso.t) / aviso.d, ya = Math.min(1, -aviso.t / DESVIO); if (ya >= 1 || (s !== 'aviso' && s !== 'anuncio')) { destello.visible = false; aviso = null; } else { const p = act[aviso.i].v[1], C = destello.material.uniforms.uC.value; brillo.position.copy(p); brillo.intensity = 4 + 8 * q; destello.visible = true; destello.position.copy(p).project(cam); destello.position.x = T.MathUtils.clamp(destello.position.x, -.84, .84); destello.position.unproject(cam); /* en vertical la punta se sale de la pantalla: el aviso espera en el borde */ brillo.color.setHex(0xff2a10); if (ya > 0) { C.set(5, 3.6, 1.8).multiplyScalar(1 - .7 * ya); destello.scale.setScalar(aviso.f * (.62 - .3 * ya)); } else { C.set(7, .9, .25).multiplyScalar(.3 + .7 * q * q); destello.scale.setScalar(aviso.f * (.85 - .57 * q)); } } } { const q = !!aviso && aviso.i === 1 && desvios < 3; bBloqueo.classList.toggle('pista', q); bBloqueo.classList.toggle('ya', q && aviso.t <= 0); } /* enseña el desvío sin texto: late con el aviso y se enciende justo cuando toca */ if (!aviso) brillo.intensity = luz; luz *= Math.exp(-dr * 12); if (onda.visible) { const k = (onda.t += dr) / .3; onda.visible = k < 1; onda.material.uniforms.uR.value = 1 - (1 - k) ** 2; } // el destello rojo se cierra sobre el arma y estalla en blanco justo mientras se puede desviar; el fogonazo del acero corre aunque el tiempo esté parado
  { const i = fase === 'lucha' ? c.L.findIndex(l => l.estado === 'abierto') : -1; if (i >= 0) { const q = 1 - c.L[i].t / ABIERTO; destello.visible = true; destello.position.copy(alPecho(i)).setZ(destello.position.z + .25); destello.material.uniforms.uC.value.set(1.6, 1, .35).multiplyScalar(.4 + .6 * q); destello.scale.setScalar(.12 + .3 * q); } else if (!aviso) destello.visible = false; } // la marca se apaga al cerrarse la guardia
  const cerca = fase === 'entrada' ? (tf < 2.7 ? 0 : 1) : fase === 'titulo' ? 0 : fase === 'fin' ? ganador : -1; // luz de retrato en los planos cortos
  foco.intensity = lerp(foco.intensity, cine ? cine.q?.luz ?? 14 : cerca < 0 ? 0 : 26, 1 - Math.exp(-dr * 9)); if (cerca >= 0) foco.position.set(act[cerca].x + (cerca ? -1.5 : 1.5), 2.35, 1.5);
  A.paso(t, dr); X.paso(t, dt); camara(dr); { const f = A.frente, d = 2.6, al = 2 * d * Math.tan(T.MathUtils.degToRad(cam.fov / 2)), an = al * cam.aspect * 1.12; f.visible = cam.aspect > 1.2 && ['lucha', 'listos', 'ko'].includes(fase) && !(fase === 'ko' && tf < 2.5); f.scale.set(an, an * 220 / 1536, 1); f.position.set(-cam.position.x * .1, -al / 2 + an * .022, -d); } U.uT.value = t; U.uGolpe.value *= Math.exp(-dr * 9); U.uFlash.value.multiplyScalar(Math.exp(-dr * 16)); U.uLente.value.x *= Math.exp(-dr * (fase === 'ko' ? .35 : 1.6)); U.uNegro.value = Math.max(0, U.uNegro.value - dr * .9); A.uni.uAnimo.value = Math.max(A.uni.uAnimo.value, fase === 'ko' ? 1 : fase === 'lucha' ? .12 : .05);
  manchas.forEach((m, i) => { m.visible = !post.calidad; if (m.visible) { act[i].pecho.getWorldPosition(HP); m.position.x = HP.x; m.position.z = HP.z; } });
  if (fase === 'titulo') return; // la portada lo tapa todo
  if (post.calidad && (MOVIL || post.calidad < 2)) { turnoSombra ^= 1; A.fuegos[turnoSombra].shadow.needsUpdate = true; } // en el móvil cada brasero refresca su sombra un cuadro sí y otro no
  datos = post.dibuja(scene, cam, A.uni);
}
let brillo, destello, onda, foco, luz = 0;
function bucle(ahora) {
  if (perdido) return; requestAnimationFrame(bucle); const real = (ahora - antes) / 1000, dr = Math.min(.05, real); antes = ahora; if (window.__pruebas) return; cuadro(dr); if (fase === 'lucha' && !cl.contains('pausa')) msCuadro += (Math.min(real, .2) - msCuadro) * .02;
  if (ligero.auto && ['entrada', 'listos', 'lucha'].includes(fase) && !cl.contains('pausa') && !document.hidden) { const f = ritmo(real, 48); if (f) afloja(f); }
}
// ---- carga por pisos: lo común y el primer rival antes de jugar; cada rival siguiente baja durante la pelea y se construye con la victoria en pantalla ----
const PAQ = window.PAQUETES?.[MOVIL ? 'movil' : 'pc'], CREA = [null, creaCripta, creaTrono, creaPuente], sitio = n => LUGAR ?? FICHAS[RIVALES[n]].lugar, llegan = [], bajado = [], hechos = []; let alBajar = () => {}, taller, cub, cc, pm;
const paquete = i => llegan[i] ??= (PAQ ? baja(PAQ[i], p => { bajado[i] = p; alBajar(); }).then(R => { Object.assign(window.RECURSOS ??= {}, R); return R; }) : Promise.resolve({})).catch(e => { llegan[i] = null; throw e; });
const suelta = R => { if (LUGAR === null) Object.values(R).forEach(URL.revokeObjectURL); };
// los materiales se compilan en paralelo; el destino fija el espacio de color, igual que en el juego
const compila = () => { r.setRenderTarget(cub); const p = r.compileAsync(scene, cam); r.setRenderTarget(null); return p; };
const viste = (raiz, i) => raiz.traverse(o => { for (const m of [o.material].flat()) if (m?.isMeshStandardMaterial) { m.envMap = reflejos[i]; m.envMapIntensity = m.metalness > .5 ? 1.5 : m.vertexColors ? .25 : 1.6; } });
function refleja(i) { // la luz del propio escenario se refleja en pieles y metales: se fotografía vacío y se vuelve al que estaba
  const era = lugares.indexOf(A), luces = [brillo.intensity, foco.intensity], tapa = scene.children.filter(o => o.visible && !o.isLight && !lugares.some(l => l.g === o)); tapa.forEach(o => o.visible = false); brillo.intensity = foco.intensity = 0;
  lleva(i, true); A.paso(1, 0); A.uni.uReflOn.value = 0; r.shadowMap.needsUpdate = true; A.fuegos.forEach(l => { l.shadow.needsUpdate = true; }); cc.update(r, scene); reflejos[i] = pm.fromCubemap(cub.texture).texture; tapa.forEach(o => o.visible = true); [brillo.intensity, foco.intensity] = luces; lleva(era, true);
}
function encarna(nombre, g, tela) {
  const a = new Actor(FICHAS[nombre], g, scene, tela); for (const m of a.mats) { m.envMap = reflejos[lugares.indexOf(A)]; m.envMapIntensity = a.f.lava ? 1.2 : 1.8; if (/^(tira|malla|pc capas)/.test(m.name)) { m.roughness = .92; m.envMapIntensity = .3; } /* pelo y pelaje: brillaban como virutas de metal */ } return a;
}
const abierto = q => { for (const z of ['cabeza', 'brazo', 'pierna']) q.corta(z, 1); /* entre las tres salen todos los materiales de corte: el que falte congela el juego medio segundo en pleno remate */ for (const t of [...q.trozos, ...q.heridas]) t.g.traverse(o => { o.frustumCulled = false; }); };
async function construye(n) {
  const q = sitio(n), F = FICHAS[RIVALES[n]], [R] = await Promise.all([n + 1, q + 1].map(paquete));
  const [g, l, tela] = await Promise.all([carga.glb(F.glb), lugares[q] || CREA[q](scene, carga, taller), F.capa && carga.tex('puente/capa.webp', true)]);
  if (!lugares[q]) { lugares[q] = l; const era = lugares.indexOf(A); lleva(q, true); const p = compila(); lleva(era, true); await p; if (!reflejos[q]) refleja(q); viste(l.g, q); if (MOVIL) sueltaImagenes(r, l.g); }
  const a = encarna(RIVALES[n], g, tela); a.g.visible = false; suelta(R); return a;
}
const apunta = (n, a) => { rivales[n] = a; estelas[n + 1] ??= creaEstela(scene, a.f.estela); };
// el móvil no guarda toda la escalera: los rivales ya vencidos y su escenario se sueltan, y si vuelven a tocar se montan otra vez desde lo bajado
const deQue = (raiz, S = new Set()) => { raiz.traverse(o => { if (o.geometry) S.add(o.geometry); if (o.isSkinnedMesh) S.add(o.skeleton); for (const m of [o.material, o.customDepthMaterial, o.userData.limpio, o.userData.corta, o.userData.trozo].flat()) if (m) { S.add(m); for (const x of [...Object.values(m), ...Object.values(m.uniforms || {}).map(u => u.value)]) if (x?.isTexture) S.add(x); } }); return S; };
function olvida(n) {
  const q = sitio(n), g = [rivales[n].g]; rivales[n].entero(); delete rivales[n]; hechos[n] = llegan[n + 1] = null; if (q && lugares[q] !== A) { g.push(lugares[q].g); delete lugares[q]; llegan[q + 1] = null; }
  g.forEach(x => x.removeFromParent()); const queda = deQue(scene); [...reflejos, ...Object.values(taller.tx)].forEach(x => queda.add(x)); for (const x of g) for (const y of deQue(x)) if (!queda.has(y)) y.dispose();
}
const forja = n => hechos[n] ??= (async () => {
  await paquete(n + 1); pesa('1'); if (MOVIL) rivales.forEach((_, i) => { if (i !== n && i !== piso) olvida(i); }); await respira(); const a = await construye(n), era = lugares.indexOf(A), otro = act[1];
  // se le ve entero y abierto en su escenario sin que llegue a la pantalla: si no, su entrada y su primer remate se congelaban
  const ensaya = (f, corta = true) => { lleva(sitio(n), true); act[1] = a; a.g.visible = true; otro.g.visible = false; a.g.position.x = act[0].x; if (corta) abierto(a); f(); a.entero(); a.g.visible = false; otro.g.visible = true; act[1] = otro; lleva(era, true); };
  const p = []; for (const q of [true, false]) ensaya(() => p.push(compila()), q); await Promise.all(p); await respira(); ensaya(() => cuadro(0)); ensaya(() => cuadro(0), false); cuadro(0); if (MOVIL) sueltaImagenes(r, a.g); apunta(n, a); peina(); pesa(''); adelanta(n);
})().catch(e => { hechos[n] = null; pesa(''); throw e; });
const adelanta = n => { if (n + 1 < RIVALES.length) paquete(n + 2).catch(() => {}); }; // si falla, se reintenta al hacer falta
async function acerca() { // con la victoria en pantalla; en mitad de la pelea daría tirones
  const b = $('otra'), n = (piso + 1) % RIVALES.length; if (rivales[n]) return; b.disabled = true; (alBajar = () => { b.textContent = bajado[n + 1] < 1 ? `Cargando… ${bajado[n + 1] * 100 | 0} %` : 'Cargando…'; })();
  try { await forja(n); b.textContent = n ? FICHAS[RIVALES[n]].reto : 'Otra vez al foso'; } catch (e) { console.warn(e); b.textContent = 'Reintentar'; } alBajar = () => {}; b.disabled = false;
}
(async () => {
  const suena = paquete(0).then(() => audio.prepara(respira, ruta)); suena.catch(() => {}); /* si falla la red, avisa la carga */ const hace = [...new Set([0, PRIMERO + 1, sitio(PRIMERO) + 1])]; // el sonido se abre durante la carga: en el primer toque congelaba el juego
  if (PAQ) { barre(PAQ.map(p => p.url)); const peso = i => PAQ[i].bytes, total = hace.reduce((s, i) => s + peso(i), 0); alBajar = () => avance(.62 * hace.reduce((s, i) => s + peso(i) * (bajado[i] || 0), 0) / total, 'Bajando al foso'); }
  const [R0] = await Promise.all(hace.map(paquete)); alBajar = () => {};
  const [arena, g0, sangre] = await Promise.all([creaArena(scene, carga), carga.glb('barbaro.glb'), carga.tex('tex/sangre.webp', true)]); X = creaEfectos(scene, sangre, arena); X.paso(1, 0); taller = { ...arena, llama: X.llama }; lugares = [arena]; if (MOVIL) scene.traverse(o => o.shadow?.mapSize.multiplyScalar(.5));
  brillo = new T.PointLight(0xff2a10, 0, 3, 1.6); foco = new T.PointLight(0xffb27a, 0, 6, 1.7); scene.add(brillo, foco); const brilla = () => { const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ uniforms: { uC: { value: new T.Vector3(2.2, 1.6, .75) }, uR: { value: 0 } }, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;vec4 p=modelViewMatrix*vec4(0,0,0,1);p.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform vec3 uC;uniform float uR;varying vec2 v;void main(){vec2 w=v*(1.+uR*3.);float a=max(0.,1.-length(w));float s=pow(a,3.)*2.+max(0.,1.-abs(w.x)*22.)*a+max(0.,1.-abs(w.y)*22.)*a;s=s*(1.-uR)+smoothstep(.035,0.,abs(length(v)-uR*.9))*uR*(1.-uR)*3.;gl_FragColor=vec4(uC*s,1.);}' })); m.renderOrder = 9; m.visible = false; scene.add(m); return m; }; destello = brilla(); onda = brilla(); // uR encoge la estrella y abre un anillo: es el fogonazo del desvío
  lleva(0); encuadre(); U.uExp.value = 1.7; avance(.86, 'Encendiendo las hogueras'); await respira();
  cub = new T.WebGLCubeRenderTarget(128, { type: T.HalfFloatType }); cc = new T.CubeCamera(.1, 60, cub); cc.position.set(0, 1.35, .4); cc.children.forEach(k => k.layers.enable(1)); pm = new T.PMREMGenerator(r); await compila(); refleja(0); viste(scene, 0);
  avance(.9, 'Repartiendo el acero'); await respira();
  act = [encarna('barbaro', g0)]; estelas = [creaEstela(scene, act[0].f.estela)]; act[1] = await construye(PRIMERO); act[1].g.visible = true; apunta(PRIMERO, act[1]); est = [estelas[0], estelas[PRIMERO + 1]];
  if (!LIGERO) A.fuegos.forEach(l => { l.castShadow = true; }); calidad(post.calidad); scene.add(cam, orilla); cam.add(A.frente); coloca(-.95, 1.25); act[0].giro = Math.PI / 2 - .55; act[1].giro = -Math.PI / 2 + .35;
  // la carne se compila aquí: si no, el primer remate se congelaba más de un segundo
  avance(.94, 'Afilando las espadas'); await respira();
  await compila(); avance(.96); await respira(); cuadro(0); avance(.97); await respira(); act.forEach(abierto); X.trozos(act[0].g.position, 1); X.salpica('roto', act[0].g.position, 1, 1); X.lente(); await compila(); avance(.99); await respira(); cuadro(0); for (const i of lugares.keys()) if (lugares[i]) { lleva(i); cuadro(0); } act.forEach(a => a.entero()); sube(piso); X.limpia();
  if (MOVIL) sueltaImagenes(r, scene); await suena; suelta(R0);
  if (ligero.auto) for (let i = 0; i < 3; i++) { await respira(); const ms = tantea(); if (ms < (post.calidad ? 20 : 37)) break; afloja(1000 / ms); } // antes de pelear ya se sabe si el equipo llega
  await listo(); if (MOVIL) setTimeout(aguanta, 15000); va('titulo'); $('luchar').disabled = false; $('luchar').textContent = act[1].f.reto; $('luchar').focus({ preventScroll: true }); adelanta(PRIMERO);
  window.__b = { audio, forja, rivales, lugares, PAQ, get piso() { return piso; }, get c() { return c; }, get ia() { return ia; }, act, post, A, cam, scene, r, X, get fase() { return fase; }, get tf() { return tf; }, get gana() { return gana; }, get datos() { return datos; }, tec, pide, empieza, nuevoAsalto, cuadro, corre(s, f = 1 / 60) { for (let k = 0; k < s; k += f) cuadro(f); }, salta() { tf = 99; } }; requestAnimationFrame(n => { antes = n; bucle(n); });
})();
