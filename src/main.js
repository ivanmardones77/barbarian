import * as T from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { Combate, IA, GOLPES, PATADA, VIDA, quieto } from './combate.js';
import { creaArena, XL } from './arena.js';
import { creaEfectos, creaEstela } from './efectos.js';
import { Actor, FICHAS } from './actor.js';
import { creaPost } from './post.js';
import { audio } from './audio.js';

const $ = i => document.getElementById(i), cl = document.body.classList, lerp = T.MathUtils.lerp, NUM = ['I', 'II', 'III'];
addEventListener('error', e => $('err').textContent = 'Error: ' + e.message); addEventListener('unhandledrejection', e => $('err').textContent = 'Error: ' + (e.reason?.message || e.reason));
const r = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false }); document.body.prepend(r.domElement);
r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.info.autoReset = true;
const scene = new T.Scene(); scene.background = new T.Color(0x020203); scene.fog = new T.FogExp2(0x0b0a0d, .03);
const cam = new T.PerspectiveCamera(32, 1, .1, 60), post = creaPost(r), U = post.u;
const ruta = n => window.RECURSOS?.[n] || '../arte/' + n;
const gl = new GLTFLoader(), tl = new T.TextureLoader(), carga = { glb: n => gl.loadAsync(ruta(n)), tex: async (n, color) => { const t = await tl.loadAsync(ruta(n)); t.flipY = /estandarte|huesos|frente/.test(n); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; if (/frente/.test(n)) t.wrapS = t.wrapT = T.ClampToEdgeWrapping; if (color) t.colorSpace = T.SRGBColorSpace; return t; } };

let base = 5.9, px = 1;
function encuadre() { // Ivan: 6,0 m de ancho en horizontal; 4,2 m de alto en vertical
  const w = innerWidth, h = innerHeight; if (!w || !h) return; cam.aspect = w / h; const t = Math.tan(T.MathUtils.degToRad(16)); base = Math.max(Math.min(3 / (t * cam.aspect), 2.1 / t), 4.2);
  r.setPixelRatio(Math.min(devicePixelRatio, [1, 1.25, 2][post.calidad]) * px); r.setSize(w, h, false); const v = r.getDrawingBufferSize(new T.Vector2()); post.mide(v.x, v.y); cam.updateProjectionMatrix();
}
addEventListener('resize', encuadre);

// ---- entrada ----
const tec = {}, toque = { mover: 0, bloqueo: false, agachar: false }; let pulso = null;
const GT = { j: 'alto', k: 'medio', l: 'bajo', n: 'patada', m: 'rodar' };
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
let A, X, act, est, c = new Combate(), ia, fase = 'carga', tf = 0, asalto = 0, gana = [0, 0], t = 0, para = 0, lento = 1, tiembla = 0, ganador = null, aviso = null, hecho = {}, siguePos = new T.Vector3();
const una = (k, cond, f) => { if (cond && !hecho[k]) { hecho[k] = 1; f(); } }, va = f => { fase = f; tf = 0; hecho = {}; };
function coloca(x0, x1) { act.forEach((a, i) => { a.entero(); a.x = i ? x1 : x0; a.giro = null; a.toca(a.f.idle, { loop: true, fade: 0 }); }); }
function empieza() { if (!['titulo', 'fin'].includes(fase)) return; gana = [0, 0]; asalto = 0; X.limpia(); c = new Combate(); coloca(-XL - 1.1, XL + 1.1); act[0].giro = Math.PI / 2; act[1].giro = -Math.PI / 2; cl.remove('titulo', 'fin'); U.uMuerte.value = 0; pintaVict(); pintaVida(); va('entrada'); audio.animo(.35); audio.suena('cadena', .8, { x: -3 }); }
function nuevoAsalto() { c = new Combate(); ia = new IA(asalto); coloca(-1.6, 1.6); $('asalto').textContent = NUM[asalto]; pintaVida(); cl.add('jugando'); U.uMuerte.value = 0; va('listos'); audio.animo(.4 + asalto * .2); }

const HP = new T.Vector3(), alPecho = i => act[i].lugar(act[i].pecho, new T.Vector3());
function sucesos() {
  for (const e of c.eventos.splice(0)) {
    const i = e.quien, a = act[i], L = c.L[i], otro = act[1 - i], x = L.x, dir = Math.sign(L.x - c.L[1 - i].x) || 1; a.suceso(e, GOLPES, PATADA); const alto = { alto: 1.52, medio: 1.15, bajo: .62 }[e.golpe] || 1.1;
    if (e.tipo === 'aviso') { if (e.golpe === 'alto') { aviso = { i, t: e.dur }; audio.suena('gruñe', .5, { x }); } }
    else if (e.tipo === 'ataque') { if (Math.random() < .5) audio.suena(i ? 'gruñe' : 'jadeo', i ? .28 : .34, { x, tono: i ? 1.25 : 1 }); }
    else if (e.tipo === 'corte') audio.suena(i ? 'hacha' : 'corte', .5, { x, tono: { alto: .92, medio: 1, bajo: 1.12 }[e.golpe] });
    else if (e.tipo === 'impacto' || e.tipo === 'muerte') { const p = HP.set(x - dir * .14, alto, .1); X.sangre(p, dir, e.golpe === 'alto' ? 80 : 46, e.golpe === 'alto' ? 3.1 : 2.4, a.f.lava); if (a.f.lava) X.chispas(p, dir, 16, .7); golpea(e.tipo === 'muerte' ? .15 : e.golpe === 'alto' ? .1 : .07, e.golpe === 'alto' ? .1 : .055, p, i); audio.suena('carne', .8, { x }); audio.suena(i ? 'quejaO' : 'quejaB', .42, { x, en: .04 }); audio.grita(e.golpe === 'alto' ? .8 : .45); if (e.tipo === 'muerte') { audio.suena('hueso', .6, { x }); audio.suena(i ? 'muereO' : 'muereB', .7, { x, en: .1 }); } }
    else if (e.tipo === 'decapita') { const p = a.decapita(dir); a.bote = (q, f) => { audio.suena('carne', Math.min(.6, f * .14), { x: q.x, tono: .7 }); X.mancha(q.x, q.z, .3, a.f.lava); }; X.sangre(p, dir, 150, 3.6, a.f.lava); golpea(.13, .16, p, i); hecho.chorro = 0; audio.suena('carne', 1, { x, tono: .8 }); audio.suena('hueso', 1, { x }); audio.suena('acero', .25, { x, tono: 1.3 }); audio.grita(1.3); }
    else if (e.tipo === 'bloqueo') { const p = act[1 - i].v[1].clone().lerp(alPecho(i), .55); p.z += .15; X.chispas(p, dir, 60, 1.15); golpea(.07, .05, p, i, true); audio.suena('acero', .75, { x }); }
    else if (e.tipo === 'patada') { const p = alPecho(i); X.polvo(x, 0, 12); golpea(e.rompe ? .08 : .05, .08, p, i, true); audio.suena('carne', .7, { x, tono: .62 }); audio.suena('bombo', .5, { x, eco: .1 }); if (e.rompe) { audio.suena('acero', .5, { x, tono: .7 }); X.chispas(p, dir, 26, .8); } audio.grita(.35); }
    else if (e.tipo === 'rodar') { X.polvo(x, 0, 9, .8); audio.suena('corte', .16, { x, tono: .5 }); }
    if (['impacto', 'muerte', 'decapita'].includes(e.tipo)) pintaVida();
    if (['muerte', 'decapita'].includes(e.tipo)) { ganador = 1 - i; gana[ganador]++; siguePos.copy(alPecho(i)); va('ko'); hecho = {}; audio.lento(true); if (e.tipo === 'decapita') cartel('Decapitado', 2.2, true); else cartel('Caído', 1.9); }
  }
}
function golpea(hs, sh, p, i, acero) { para = Math.max(para, hs); tiembla = Math.max(tiembla, sh); U.uGolpe.value = Math.min(1, sh * 6); HP.copy(p).project(cam); U.uCen.value.set(HP.x * .5 + .5, HP.y * .5 + .5); U.uFlash.value.set(acero ? 0xfff0c8 : act[i].f.lava ? 0xff7a30 : 0xd01808).multiplyScalar(sh * 9); A.agita(sh * 4); }

// ---- cámara ----
const cp = new T.Vector3(0, 1.65, 6), ct = new T.Vector3(0, 1.45, 0), dp = new T.Vector3(), dt3 = new T.Vector3(); let fov = 32, dfov = 32;
function camara(dt) {
  const v = cam.aspect < 1, m = (act[0].x + act[1].x) / 2; let k = 6; dfov = 32;
  if (fase === 'titulo' || fase === 'carga') { const a = Math.sin(t * .11) * .22; dp.set(v ? .2 + a : -1.35 + a, .82, v ? 4.4 : 3.3); dt3.set(v ? .55 : -.55, v ? .9 : 1.42, 0); k = 40; dfov = v ? 44 : 36; }
  else if (fase === 'entrada') { if (tf < 2.7) { dp.set(-1.75 + tf * .16, .5, 2.5); dt3.set(Math.max(-4.9, act[0].x + .35), 1.3, 0); k = tf < .05 ? 999 : 5; dfov = v ? 48 : 38; } else { dp.set(2.0 - (tf - 2.7) * .13, .45, 2.45); dt3.set(Math.min(4.9, act[1].x - .2), 1.38, 0); k = tf < 2.76 ? 999 : 5; dfov = v ? 48 : 36; } }
  else if (fase === 'ko' && tf < 2.5) { const s = Math.sign(siguePos.x - act[ganador].x) || 1; dp.set(m + s * .75, .95, base * (v ? .62 : .56)); dt3.set(lerp(m, act[1 - ganador].x, .35), 1.02, 0); k = 3.2; }
  else if (fase === 'fin') { const w = act[ganador]; dp.set(w.x + Math.sin(t * .22) * .55 + .35, .75, v ? 3.9 : 2.9); dt3.set(w.x + (v ? 0 : 0), v ? 1.1 : 1.22, 0); k = 1.6; dfov = v ? 42 : 36; }
  else { const z = Math.max(0, 1 - Math.abs(act[0].x - act[1].x) / 2.2) * .35; dp.set(m * (v ? .84 : .5), 1.65 - z * .25, base - z); dt3.set(m * (v ? .84 : .42), 1.45, 0); k = 5; }
  const q = 1 - Math.exp(-dt * k); cp.lerp(dp, q); ct.lerp(dt3, q); fov = lerp(fov, dfov, q); const s = tiembla, n = f => Math.sin(t * f) + Math.sin(t * f * 1.73 + 2);
  cam.position.set(cp.x + n(61) * s * .45 + Math.sin(t * .5) * .012, cp.y + n(73) * s * .4 + Math.sin(t * .37) * .01, cp.z); cam.lookAt(ct.x, ct.y, ct.z); cam.rotateZ(n(47) * s * .05); if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; } cam.updateProjectionMatrix(); cam.updateMatrixWorld(); U.uFoco.value = cp.distanceTo(ct); tiembla *= Math.exp(-dt * 7); if (tiembla < .0005) tiembla = 0;
}

// ---- guion ----
function guion(dt) {
  tf += dt; const [h, o] = act, an = (a, x, v) => { const d = x - a.x, p = Math.min(Math.abs(d), v * dt); a.x += Math.sign(d) * p; a.toca(p > 1e-4 ? a.f.anda : a.f.idle, { loop: true, vel: a.f.lava ? 1.05 : .95, fade: .25 }); return p < 1e-4; };
  if (fase === 'entrada') {
    const p0 = T.MathUtils.smoothstep(tf, .1, 1.0), p1 = T.MathUtils.smoothstep(tf, 2.7, 3.4); A.puertas[0].position.y = p0 * 2.5; A.puertas[1].position.y = p1 * 2.5; una('c2', tf > 2.6, () => audio.suena('cadena', .8, { x: 3 }));
    if (tf > .5) an(h, -1.6, 2.0); if (tf > 3.0 && tf < 4.3) an(o, 4.1, 1.7); una('ruge', tf > 4.3, () => { o.toca(o.f.reta, { fade: .2, vel: 1.25 }); o.brasa = 2.4; audio.suena('ruge', .85, { x: 2 }); audio.grita(.8); }); if (tf > 4.6) tiembla = Math.max(tiembla, .012);
    if (tf > 6.3 || tf > 90) { A.puertas.forEach(p => p.position.y = 0); o.brasa = 1; nuevoAsalto(); cp.set(0, 1.7, base * 1.12); ct.set(0, 1.45, 0); audio.suena('bombo', .8); }
  } else if (fase === 'listos') { una('a', tf > .15, () => { cartel(asalto === 2 ? 'Asalto final' : 'Asalto ' + NUM[asalto], 1.35); audio.suena('bombo', .8); }); una('b', tf > 1.55, () => { cartel('Lucha', .9); audio.suena('timbal', .9); audio.suena('bombo', .9); audio.grita(.6); }); if (tf > 1.85) { pulso = null; va('lucha'); } }
  else if (fase === 'ko') {
    const per = act[1 - ganador]; lento = tf < 1.0 ? .22 : lerp(lento, 1, .06); U.uMuerte.value = lerp(U.uMuerte.value, tf < 2.6 && ganador === 1 ? .8 : tf < 1.2 ? .35 : 0, .06);
    if (per.tapon && tf < 3.2) { per.chorro = (per.chorro || 0) - dt; if (per.chorro <= 0) { per.chorro = .035; X.sangre(per.lugar(per.cab, HP), Math.sin(tf * 9) * .25, 4, 2.2 * Math.max(.25, 1 - tf / 3.4) * (.7 + .5 * Math.sin(tf * 15) ** 2), per.f.lava); } }
    una('fin', tf > 1.9, () => audio.lento(false)); una('celebra', tf > 1.3, () => { const w = act[ganador]; w.toca(w.f.gana, { fade: .3 }); w.gana = 1; audio.grita(1); }); una('cae', tf > 1.15 && !per.cabezaSuelta, () => { X.polvo(per.x, 0, 22, 1.2); audio.suena('bombo', .4, { x: per.x }); });
    if (tf > 4.1) { if (gana[ganador] === 2) { va('fin'); cl.remove('jugando'); cl.add('fin'); const yo = !ganador; $('f1').textContent = yo ? 'Victoria' : 'Has caído'; $('f1').style.color = yo ? '#ffd9a0' : '#e0452c'; $('f2').textContent = yo ? 'El foso calla. Las verjas se abren para ti.' : 'La ceniza cubre tu nombre. El uruk espera otro rival.'; if (!ganador) audio.suena('ruge', .3); } else { asalto++; pintaVict(); nuevoAsalto(); } } else una('v', tf > 1.4, pintaVict);
  } else if (fase === 'fin') { const w = act[ganador]; if (w.act.time >= w.act.getClip().duration - .05) w.toca(w.nom === w.f.gana ? w.f.idle : w.f.gana, { fade: .35, loop: false }); }
}

// ---- bucle ----
let antes = performance.now(), cuenta = { n: 0, s: 0, malo: 0 }, datos = {}, resto = 0;
function cuadro(dr) {
  if (cl.contains('pausa')) dr = 0; t += dr; if (fase !== 'ko') lento = 1;
  let dt = dr * lento; if (para > 0) { para -= dr; dt *= .05; }
  guion(dr); const lucha = fase === 'lucha';
  if (lucha) { resto += dt; const P = 1 / 120; let e = jugador(); while (resto >= P) { resto -= P; c.paso(P, e, ia.piensa(P, c)); e = { ...e, pulso: null }; if (c.fin !== null) { resto = 0; break; } } if (e.pulso) pulso = e.pulso; } sucesos();
  act.forEach((a, i) => { a.paso(dt, ['lucha', 'listos', 'ko'].includes(fase) && !(fase === 'ko' && i === ganador && hecho.celebra) ? c.L[i] : null); const l = c.L[i], s = l.estado; est[i].paso(a.v[0], a.v[1], (fase === 'lucha' || fase === 'ko') && ((s === 'anuncio' && l.t > GOLPES[l.golpe].anuncio * .55) || s === 'paso' || (s === 'recup' && l.t < .05)), dt); if (i && fase === 'lucha') a.brasa = lerp(a.brasa, 1 + (1 - l.vida / VIDA) * .9 + (s === 'aviso' || s === 'anuncio' ? 1.3 : 0), .15); });
  if (aviso) { aviso.t -= dt; const s = c.L[aviso.i].estado; if (aviso.t < 0 || s !== 'aviso') { brillo.intensity = 0; destello.visible = false; aviso = null; } else { const p = act[aviso.i].v[1]; brillo.position.copy(p); brillo.intensity = 9; destello.visible = true; destello.position.copy(p); destello.scale.setScalar(.35 + .5 * Math.sin(aviso.t * 14) ** 2); } }
  const cerca = fase === 'entrada' ? (tf < 2.7 ? 0 : 1) : fase === 'titulo' ? 0 : fase === 'fin' ? ganador : -1; // luz de retrato en los planos cortos
  foco.intensity = lerp(foco.intensity, cerca < 0 ? 0 : 26, 1 - Math.exp(-dr * 9)); if (cerca >= 0) foco.position.set(act[cerca].x + (cerca ? -1.5 : 1.5), 2.35, 1.5);
  A.paso(t, dr); X.paso(t, dt); camara(dr); { const f = A.frente, d = 2.6, al = 2 * d * Math.tan(T.MathUtils.degToRad(cam.fov / 2)), an = al * cam.aspect * 1.12; f.visible = cam.aspect > 1.2 && ['lucha', 'listos', 'ko'].includes(fase) && !(fase === 'ko' && tf < 2.5); f.scale.set(an, an * 220 / 1536, 1); f.position.set(-cam.position.x * .1, -al / 2 + an * .022, -d); } U.uT.value = t; U.uGolpe.value *= Math.exp(-dr * 9); U.uFlash.value.multiplyScalar(Math.exp(-dr * 16)); U.uNegro.value = Math.max(0, U.uNegro.value - dr * .9); A.uni.uAnimo.value = Math.max(A.uni.uAnimo.value, fase === 'ko' ? 1 : fase === 'lucha' ? .12 : .05);
  datos = post.dibuja(scene, cam, A.uni);
}
let brillo, destello, foco;
function bucle(ahora) {
  requestAnimationFrame(bucle); const real = (ahora - antes) / 1000, dr = Math.min(.05, real); antes = ahora; if (window.__pruebas) return; cuadro(dr);
  if (real < .5 && !document.hidden) { cuenta.n++; cuenta.s += real; if (cuenta.s > 2) { const f = cuenta.n / cuenta.s; datos.fps = f; cuenta.malo = f < 48 ? cuenta.malo + 1 : 0; cuenta.n = cuenta.s = 0; if (cuenta.malo >= 2 && post.calidad) { post.calidad--; A.fuegos[1].castShadow = false; if (!post.calidad) { px = .8; A.fuegos[0].castShadow = false; } cuenta.malo = 0; encuadre(); } } } // si el equipo no llega, baja reflejos y sombras solo
}
(async () => {
  const [arena, g0, g1] = await Promise.all([creaArena(scene, carga), carga.glb('barbaro.glb'), carga.glb('orco.glb')]); A = arena; X = creaEfectos(scene); X.paso(1, 0); encuadre(); U.uExp.value = 1.7;
  // la luz del propio foso se refleja en pieles y metales
  const cub = new T.WebGLCubeRenderTarget(128, { type: T.HalfFloatType }), cc = new T.CubeCamera(.1, 40, cub); cc.position.set(0, 1.35, .4); cc.children.forEach(k => k.layers.enable(1)); A.paso(1, 0); A.uni.uReflOn.value = 0; r.shadowMap.needsUpdate = true; cc.update(r, scene); const env = new T.PMREMGenerator(r).fromCubemap(cub.texture).texture;
  scene.traverse(o => { for (const m of [o.material].flat()) if (m?.isMeshStandardMaterial) { m.envMap = env; m.envMapIntensity = m.metalness > .5 ? 1.5 : m.vertexColors ? .25 : 1.6; } });
  act = [new Actor(FICHAS.barbaro, g0, scene), new Actor(FICHAS.orco, g1, scene)]; for (const a of act) for (const m of a.mats) { m.envMap = env; m.envMapIntensity = a.f.lava ? 1.2 : 1.8; } est = act.map(a => creaEstela(scene, a.f.estela));
  A.fuegos.forEach(l => l.castShadow = true); brillo = new T.PointLight(0xff2a10, 0, 3, 1.6); foco = new T.PointLight(0xffb27a, 0, 6, 1.7); scene.add(brillo, foco); destello = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;vec4 p=modelViewMatrix*vec4(0,0,0,1);p.xy+=position.xy*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 v;void main(){float a=max(0.,1.-length(v));float s=pow(a,3.)*2.+max(0.,1.-abs(v.x)*22.)*a+max(0.,1.-abs(v.y)*22.)*a;gl_FragColor=vec4(vec3(7.,.9,.25)*s,1.);}' })); destello.renderOrder = 9; destello.visible = false; scene.add(destello);
  scene.add(cam); cam.add(A.frente); coloca(-.95, 1.25); act[0].giro = Math.PI / 2 - .55; act[1].giro = -Math.PI / 2 + .35; va('titulo'); $('luchar').disabled = false; $('luchar').textContent = 'Entrar al foso'; $('luchar').focus({ preventScroll: true });
  window.__b = { get c() { return c; }, get ia() { return ia; }, act, post, A, cam, scene, r, X, get fase() { return fase; }, get tf() { return tf; }, get gana() { return gana; }, get datos() { return datos; }, tec, pide, empieza, nuevoAsalto, cuadro, corre(s, f = 1 / 60) { for (let k = 0; k < s; k += f) cuadro(f); }, salta() { tf = 99; } }; requestAnimationFrame(n => { antes = n; bucle(n); });
})();
