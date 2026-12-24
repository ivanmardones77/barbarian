// Personaje en pantalla: animación por tramos, filo, corte de cabeza.
import * as T from '../vendor/three.module.min.js';
import { munon, Trozo } from './gore.js'; import { creaCuerpo, apunta, busca, blanco, cruce } from './choque.js'; import { GOLPES } from './combate.js'; import { RUIDO } from './ruido.glsl.js';
// pega = segundo del clip en que el filo cruza al rival (medido con herramientas/mide_golpes.py)
export const FICHAS = {
  barbaro: { nombre: 'Coloso', pisa: .78, glb: 'barbaro.glb', escala: .92, estela: 0xbfd4ff, punta: [0, 1.19, 0], base: [0, .12, 0], lava: false,
    golpes: { alto: ['mandoble_slash', .22, .67], medio: ['mandoble_slash (3)', .52, .97], bajo: ['mandoble_slash (5)', .14, .53], giro: ['mandoble_high spin attack', .03, .355] }, vencido: ['mandoble_impact (5)', .25, .6], patada: ['mandoble_kick', .32, .70],
    idle: 'mandoble_idle', anda: 'mandoble_walk', bloqueo: 'mandoble_blocking', bloqueado: ['mandoble_impact', 1.9], agacha: 'mandoble_crouching', rueda: 'libre_falling to roll',
    dano: { alto: ['mandoble_impact (3)', 1.5], medio: ['mandoble_impact', 1.3], bajo: ['mandoble_impact (4)', 1.1] }, muere: ['mandoble_death (2)', 'mandoble_death'], gana: 'gesto_being cocky', reta: 'mandoble_power up', especial: 'mandoble_high spin attack' },
  orco: { nombre: 'Uruk de brasa', lugar: 0, reto: 'Entrar al foso', caido: 'La ceniza cubre tu nombre. El uruk espera otro rival.', pisa: 1.05, glb: 'orco.glb', escala: .88, estela: 0xff7a35, punta: [.05, 1.19, 0], base: [0, .55, 0], lava: true,
    golpes: { alto: ['hacha_melee attack backhand', .62, 1.07], medio: ['hacha_melee attack downward', .45, .88], bajo: ['hacha_melee attack 360 low', .55, 1.03], giro: ['hacha_melee attack backhand', .62, 1.07] }, vencido: ['hacha_react large gut', .45, .8], patada: ['hacha_melee attack kick ver. 1', .3, .66],
    idle: 'hacha_idle', anda: 'hacha_walk forward', bloqueo: 'hacha_block idle', bloqueado: ['hacha_block react large', 1.7], agacha: 'hacha_crouch idle', rueda: 'libre_falling to roll',
    dano: { alto: ['hacha_react large from left', 1.3], medio: ['hacha_react large gut', 1.5], bajo: ['hacha_react large from right', 1.6] }, muere: ['bestia_dying', 'bestia_dying'], gana: 'hacha_taunt chest thump', reta: 'hacha_taunt battlecry', especial: 'bestia_roaring' },
};
// mismo esqueleto y golpes que el orco
FICHAS.verdugo = { ...FICHAS.orco, nombre: 'Verdugo', lugar: 1, reto: 'Luchar contra el Verdugo', caido: 'Una cabeza más para el Verdugo. La cuchilla sigue esperando.', glb: 'verdugo.glb', estela: 0xe9dcc4, lava: false, punta: [.18, 1.3, 0], base: [.12, .45, 0], golpes: { ...FICHAS.orco.golpes, alto: ['hacha_melee attack horizontal', .54, .99], giro: ['hacha_melee attack horizontal', .54, .99] } };
// lleva maza: remata aplastando, no corta
FICHAS.veterano = { ...FICHAS.verdugo, nombre: 'Veterano', lugar: 2, reto: 'Luchar contra el Veterano', caido: 'El Veterano limpia la maza. Ha visto caer a cientos como tú.', glb: 'veterano.glb', estela: 0xc9b79a, aplasta: true, punta: [0, .95, 0], base: [0, .6, 0] };
const PQ = [new T.Vector3(), new T.Vector3(), new T.Vector3()], ARRIBA = new T.Vector3(0, 1, 0), EJE = new T.Vector3(), GIRO = new T.Quaternion(), PADRE = new T.Quaternion(), MM = new T.Matrix4();
const ZONAS = ['cabeza', 'brazo', 'torso', 'pierna'], RAIZ = [/Head$/, /LeftForeArm$/, /Spine1$/, /LeftLeg$/], GROSOR = [.085, .06, .19, .085];

export class Actor {
  constructor(ficha, gltf, scene) {
    this.f = ficha; this.scene = scene; this.g = new T.Group(); this.m = gltf.scene; this.m.scale.setScalar(ficha.escala); this.g.add(this.m); scene.add(this.g);
    this.uCorte = { value: new T.Vector4() }; this.uBrasa = { value: 1 }; this.mallas = []; this.hueso = {}; this.m.traverse(o => { if (o.isBone) this.hueso[o.name] = o; if (o.isSkinnedMesh) this.mallas.push(o); });
    this.cab = Object.values(this.hueso).find(b => /Head$/.test(b.name)); this.caderas = Object.values(this.hueso).find(b => /Hips$/.test(b.name)); this.pecho = Object.values(this.hueso).find(b => /Spine2$/.test(b.name)); this.arma = this.hueso.Espada; this.pies = Object.values(this.hueso).filter(b => /ToeBase$/.test(b.name));
    this.raiz = RAIZ.map(e => Object.values(this.hueso).find(b => e.test(b.name))); this.zona = this.raiz.map(h => { const s = new Set(); h.traverse(b => s.add(b)); return s; }); this.zona[2].add(this.arma); // el arma se va con el torso
    this.mats = []; this.trozos = []; this.heridas = []; this.uSangre = { value: 0 }; this.uFilo = { value: 0 }; this.uTajo = { value: [0, 1, 2].map(() => new T.Vector4()) }; this.uPlano = { value: [0, 1, 2].map(() => new T.Vector3(0, 1, 0)) }; this.nt = 0; let H = 0; for (const o of this.mallas) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; H = Math.max(H, b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z); }
    this.H = H;
    for (const o of this.mallas) {
      o.castShadow = o.receiveShadow = true; o.frustumCulled = false; const { skinIndex: J, skinWeight: W, position: P } = o.geometry.attributes, z = new Float32Array(P.count * 4), pi = new Float32Array(P.count * 4), hs = o.skeleton.bones;
      for (let i = 0; i < P.count; i++) { pi.set([P.getX(i) / H, P.getY(i) / H, P.getZ(i) / H], i * 4); for (let k = 0; k < 4; k++) { const b = hs[J.getComponent(i, k)], p = W.getComponent(i, k); if (!p) continue; for (let n = 0; n < 4; n++) if (this.zona[n].has(b)) z[i * 4 + n] += p; if (b === this.arma) pi[i * 4 + 3] += p; } }
      o.geometry.setAttribute('aZona', new T.BufferAttribute(z, 4)); o.geometry.setAttribute('aPiel', new T.BufferAttribute(pi, 4)); const limpio = o.material.clone();
      const piel = ficha.lava && o.material.emissiveMap; if (piel) for (const m of [o.material, limpio]) m.roughness = 1.45;
      // el mapa de brillo solo trae parte de las grietas: el resto sale del naranja de la textura de color
      const lava = s => { if (!piel) return; s.uniforms.uBrasa = this.uBrasa; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uBrasa;\nvoid main() {').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{float g=smoothstep(.07,.4,diffuseColor.r-diffuseColor.b);totalEmissiveRadiance+=vec3(1.,.24,.035)*(g*g*2.6+g*.35)*uBrasa;}'); };
      // la sangre cala por manchas: poca con los primeros golpes, casi todo al final; el filo se tiñe al cortar
      const mancha = s => { s.uniforms.uSangre = this.uSangre; s.uniforms.uFilo = this.uFilo; s.uniforms.uTajo = this.uTajo; s.uniforms.uPlano = this.uPlano; s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec4 aPiel;varying vec4 vPiel;\nvoid main() {vPiel=aPiel;'); s.fragmentShader = s.fragmentShader.replace('void main() {', RUIDO + 'uniform float uSangre,uFilo;uniform vec4 uTajo[3];uniform vec3 uPlano[3];varying vec4 vPiel;\nvoid main() {').replace('#include <color_fragment>', '#include <color_fragment>\nfloat sg;{vec3 p=vPiel.xyz;float n=fbm(p.xy*13.+p.z*9.)*.62+fbm(p.zy*31.+p.x*17.)*.38;float g=fbm(vec2(p.x*90.+p.z*60.,p.y*7.));float u=mix(uSangre,uFilo,step(.5,vPiel.w));float um=.735-u*.17;sg=u<.01?0.:smoothstep(um,um+.045,n+g*.16);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.052,.0025,.002)*(.5+n),sg*.9);if(vPiel.w<.5)for(int i=0;i<3;i++){vec3 d=p-uTajo[i].xyz;float r=uTajo[i].w,l=length(d);if(l<r){float a=1.-l/r,g=abs(dot(d,uPlano[i]))+(n-.5)*.006,w=.0065*sqrt(a);float b=smoothstep(w*2.6,w,g);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.2,.012,.008),vec3(.012,.0006,.0005),smoothstep(w,w*.35,g)),b);sg=max(sg,b);}}}').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.38,sg*.8);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-sg*.8;'); };
      limpio.onBeforeCompile = s => { lava(s); mancha(s); };
      const corta = s => { s.uniforms.uCorte = this.uCorte; s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec4 aZona;varying vec4 vZona;\nvoid main() {vZona=aZona;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec4 uCorte;varying vec4 vZona;\nvoid main() {if(any(greaterThan(vZona*uCorte,vec4(.5))))discard;'); };
      o.userData.limpio = limpio; o.material.onBeforeCompile = s => { lava(s); mancha(s); corta(s); }; const md = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); md.onBeforeCompile = corta; o.customDepthMaterial = md; this.mats.push(o.material, limpio);
      for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap']) if (o.material[k]) o.material[k].anisotropy = 8;
    }
    this.brillan = this.mats.filter(m => m.emissiveMap);
    this.mix = new T.AnimationMixer(this.m); this.ac = {};
    // el arma viene animada suelta y se separaba al enlazar clips o recortar el avance: cuelga de la mano con el agarre de la guardia, que es el mismo en todos los clips
    const mano = Object.values(this.hueso).find(b => /RightHand$/.test(b.name)); this.mix.clipAction(gltf.animations.find(c => c.name === ficha.idle)).play(); this.mix.update(0); this.m.updateMatrixWorld(true); mano.attach(this.arma);
    const agarre = [this.arma.position.clone(), this.arma.quaternion.clone()]; this.mix.stopAllAction(); this.mix.uncacheRoot(this.m); this.arma.position.copy(agarre[0]); this.arma.quaternion.copy(agarre[1]);
    for (const c of gltf.animations) c.tracks = c.tracks.filter(t => !t.name.startsWith('Espada.'));
    const golpea = new Set([...Object.values(ficha.golpes), ficha.patada].map(c => c[0]));
    for (const c of gltf.animations) {
      const t = c.tracks.find(t => /Hips\.position$/.test(t.name));
      if (t) { const v = t.values, n = v.length / 3, z0 = v[2], fin = v[v.length - 1] - z0; for (let i = 0; i < n; i++) { const k = i * 3 + 2; if (c.name === ficha.rueda) v[k] = z0; else if (golpea.has(c.name)) v[k] = z0 + (v[k] - z0) * .55; else if (!ficha.muere.includes(c.name)) v[k] -= fin * i / (n - 1); } }
      this.ac[c.name] = this.mix.clipAction(c);
    }
    // la hoja en el instante en que pega cada golpe, con los pies en el origen y mirando a +z: de ahí sale cuánto hay que corregir
    this.cuerpo = creaCuerpo(this); this.lomo = ['Spine', 'Spine1', 'Spine2'].map(n => Object.values(this.hueso).find(b => b.name.endsWith(n))); this.tino = { k: [0, 0, 0], w: 0 }; this.filo = {}; this.g.position.set(0, 0, 0); this.g.rotation.y = 0;
    for (const [n, [c, , pega]] of [...Object.entries(ficha.golpes), ['para', [ficha.bloqueo, 0, 0]]]) { const a = this.ac[c]; a.reset().play(); a.time = pega; this.mix.update(0); this.g.updateMatrixWorld(true); this.filo[n] = [this.arma.localToWorld(new T.Vector3(...ficha.base)), this.arma.localToWorld(new T.Vector3(...ficha.punta)), this.lomo[1].getWorldPosition(new T.Vector3())]; a.stop(); }
    this.x = 0; this.giro = null; this.vuelta = null; this.v = [new T.Vector3(), new T.Vector3()]; this.brasa = 1; this.toca(ficha.idle, { loop: true, fade: 0 });
  }
  toca(n, { t = 0, vel = 1, loop = false, fade = .16, sigue = false } = {}) {
    const a = this.ac[n]; if (!a) throw Error('falta el clip ' + n);
    if (loop && this.act === a) { a.timeScale = vel; return; }
    if (sigue && this.act === a) { a.timeScale = vel; return; }
    const p = this.act; a.reset(); a.setLoop(loop ? T.LoopRepeat : T.LoopOnce, Infinity); a.clampWhenFinished = !loop; a.time = t; a.timeScale = vel; a.play(); this.act = a; this.nom = n;
    if (p && p !== a && fade) { a.enabled = true; a.setEffectiveWeight(1); p.crossFadeTo(a, fade, false); } else if (p && p !== a) p.stop();
  }
  suceso(e, G, P) { // traduce las reglas a movimiento: el filo llega cuando la regla dice que pega
    const f = this.f; if (this.vuelta !== null && !['corte', 'ataque'].includes(e.tipo)) { this.giro += this.pirueta(); this.vuelta = null; }
    if (e.tipo === 'aviso') { const [c, ini] = f.golpes[e.golpe], pre = Math.min(.32, ini); this.toca(c, { t: ini - pre, vel: pre / e.dur, fade: .12 }); }
    else if (e.tipo === 'ataque') { const [c, ini, pega] = f.golpes[e.golpe]; this.toca(c, { t: ini, vel: (pega - ini) / G[e.golpe].anuncio, fade: .07, sigue: this.nom === c && this.act.time < pega && Math.abs(this.act.time - ini) < .12 }); if (e.golpe === 'giro') { this.vuelta = 0; this.dura = G.giro.anuncio; } }
    else if (e.tipo === 'corte') { this.vuelta = null; this.act.time = f.golpes[e.golpe][2]; this.act.timeScale = .62 / (G[e.golpe].paso + G[e.golpe].recup); }
    else if (e.tipo === 'patea') { const [c, ini, pega] = f.patada; this.toca(c, { t: ini, vel: (pega - ini) / P.contacto, fade: .05 }); this.frena = [P.contacto, .55 / (P.total - P.contacto)]; }
    else if (e.tipo === 'rodar') this.toca(f.rueda, { t: .2, vel: 1.55 / .9, fade: .08 });
    else if (e.tipo === 'impacto') { const [c, v] = f.dano[e.golpe] || f.dano.alto; /* el molinete que solo hiere */ this.toca(c, { vel: v, fade: .05 }); }
    else if (e.tipo === 'patada') { const [c, v] = f.dano.medio; this.toca(c, { vel: v, fade: .05 }); }
    else if (e.tipo === 'bloqueo') { const [c, v] = f.bloqueado; this.toca(c, { t: .05, vel: v, fade: .04 }); this.tb = .28; }
    else if (e.tipo === 'vencido') { const [c] = f.vencido; this.toca(c, { t: .05, vel: .8, fade: .1 }); }
    else if (e.tipo === 'muerte' || (e.tipo === 'remate' && e.corte !== 'cabeza')) this.toca(f.muere[0], { vel: 1.15, fade: .08 });
    else if (e.tipo === 'decapita' || e.tipo === 'remate') { this.toca(f.muere[1], { vel: 1, fade: .1 }); }
  }
  // corrige el cuerpo para que la hoja pase por el blanco justo cuando la regla dice que pega
  apunta(golpe, dir, [c, d, hueco], lejos) {
    const y = dir * (Math.PI / 2 - .2), [a, b, e] = this.filo[golpe].map((p, i) => PQ[i].copy(p).applyAxisAngle(ARRIBA, y).setX(PQ[i].x + this.x)); e.x = (e.x - this.x) * dir; this.tino.k = apunta(a, b, this.x, dir, e, c, d, hueco, lejos - .7); this.tino.dir = dir;
  }
  endereza() { if (this.recto) { this.lomo.forEach((h, i) => h.quaternion.copy(this.recto[i])); this.recto = null; } } // el mezclador no reescribe un hueso que no cambia: sin esto la inclinación se acumula
  // en el instante del golpe se busca sobre la pose real, no sobre la prevista
  clava(dir, [c, d, hueco], lejos) {
    const T0 = this.tino, prueba = k => { this.endereza(); this.g.position.x = this.x; this.g.rotation.y = this.giro ?? 0; T0.k = k; this.tuerce(true); this.arma.localToWorld(this.v[0].set(...this.f.base)); this.arma.localToWorld(this.v[1].set(...this.f.punta)); return cruce(this.v[0], this.v[1], c, d); };
    T0.w = 1; T0.dir = dir; const k = busca(prueba, [...T0.k], hueco, lejos - .7); T0.falta = prueba(k)[2]; this.g.updateMatrixWorld(true);
  }
  tuerce(solo) { // aplica la corrección a la pose ya animada: los pies avanzan y giran, la cintura inclina
    const { k: [g, i, s], w, dir } = this.tino; if (w < .004) return; const th = -dir * g * w; this.g.position.x += dir * s * w; this.g.rotation.y += th; if (solo) this.lomo[0].updateWorldMatrix(true, false); else this.g.updateMatrixWorld(true);
    this.recto = this.lomo.map(h => h.quaternion.clone()); EJE.set(0, 0, dir).applyAxisAngle(ARRIBA, th); GIRO.setFromAxisAngle(EJE, i * w / 3); for (const h of this.lomo) { h.parent.getWorldQuaternion(PADRE); h.quaternion.premultiply(PADRE).premultiply(GIRO).premultiply(PADRE.invert()); if (solo) h.updateWorldMatrix(false, false); else h.updateMatrixWorld(true); } if (solo) this.arma.updateWorldMatrix(true, false);
  }
  // tajo en la piel: el plano que barre la hoja, guardado en la pose de reposo para que se mueva con el cuerpo
  marca(p, n, hueso, r = .13) { const o = this.mallas.find(m => m.skeleton.bones.includes(hueso)), sk = o.skeleton, M = MM.copy(sk.boneInverses[sk.bones.indexOf(hueso)]).invert().multiply(hueso.matrixWorld.clone().invert()), i = this.nt++ % 3, c = p.clone().applyMatrix4(M).divideScalar(this.H); this.uTajo.value[i].set(c.x, c.y, c.z, r / this.H / this.f.escala); this.uPlano.value[i].copy(n).transformDirection(M); }
  rebota() { this.act.timeScale = -Math.abs(this.act.timeScale) * 1.6 - .5; this.frena = [.11, .35]; } // el acero devuelve la hoja por donde vino
  // una vuelta entera sobre sí mismo que acaba justo cuando el filo llega al cuello
  pirueta() { return this.vuelta === null ? 0 : -2 * Math.PI * (1 - Math.min(1, this.vuelta) ** 1.7); }
  paso(dt, L, D, LD) {
    const f = this.f; if (this.vuelta !== null) this.vuelta += dt / this.dura;
    if (L?.estado === 'vencido') { const [, a, b] = f.vencido; if (this.act.time >= b) this.act.timeScale = -.22; else if (this.act.time <= a && this.act.timeScale < 0) this.act.timeScale = .22; } // se tambalea sin caer
    if (this.frena && (this.frena[0] -= dt) <= 0) { this.act.timeScale = this.frena[1]; this.frena = null; }
    if (L) {
      this.tb = Math.max(0, (this.tb || 0) - dt);
      if (L.estado === 'guardia' && !this.tb) { if (L.bloqueando) this.toca(f.bloqueo, { loop: true, fade: .09 }); else if (L.agachado) this.toca(f.agacha, { loop: true, fade: .12 }); else if (Math.abs(L.anda) > .1) this.toca(f.anda, { loop: true, vel: L.anda * L.dir * f.pisa, fade: .14 }); else this.toca(f.idle, { loop: true, fade: .2 }); }
      this.x += (L.x - this.x) * (1 - Math.exp(-dt * (L.estado === 'golpeado' ? 14 : 30))); const d = L.estado === 'rodar' ? L.dirRodar : L.dir, meta = d * (Math.PI / 2 - (L.muerto ? 0 : .2)); this.giro = this.giro === null ? meta : this.giro + (meta - this.giro) * (1 - Math.exp(-dt * 13));
    }
    const T0 = this.tino, G = L && D && GOLPES[L.golpe]; if (G && L.estado === 'anuncio') { const lejos = Math.abs(LD.x - L.x), va = lejos < 1.9 && Math.sign(LD.x - L.x) === L.dir; if (va) { this.apunta(L.golpe, L.dir, blanco(L.golpe, D, LD), lejos); T0.w = Math.max(T0.w, T.MathUtils.smoothstep(L.t / G.anuncio, .25, 1)); } }
    else if (!(L && L.estado === 'paso')) T0.w *= Math.exp(-dt * (L?.estado === 'recup' ? 7 : 12));
    this.g.position.x = this.x; this.g.rotation.y = (this.giro ?? 0) + this.pirueta(); this.g.position.y = this.vuelta === null ? 0 : .16 * Math.sin(Math.PI * Math.min(1, this.vuelta)); this.endereza(); this.mix.update(dt); this.g.updateMatrixWorld(true); this.tuerce();
    this.arma.localToWorld(this.v[0].set(...f.base)); this.arma.localToWorld(this.v[1].set(...f.punta));
    for (const m of this.brillan) m.emissiveIntensity = 2.6 * this.brasa; this.uBrasa.value = this.brasa;
    for (const t of this.trozos) t.paso(dt);
  }
  lugar(h, o = new T.Vector3()) { return h.getWorldPosition(o); }
  // separa una zona: copia su malla ya posada, la oculta en el cuerpo y tapa los dos lados con carne
  corta(zona, dir, bote) {
    const k = ZONAS.indexOf(zona), h = this.raiz[k], c = this.lugar(h), v = new T.Vector3(), n = new T.Vector3(), ya = this.uCorte.value.toArray(), grupo = new T.Group(), caja = new T.Box3(), borde = new T.Vector3(); let nb = 0; this.g.updateMatrixWorld(true);
    for (const o of this.mallas) {
      const g = o.geometry, z = g.attributes.aZona.array, ix = g.index.array, mp = new Map(), I = [], P = [], N = [], U = [], S = [], D = [i => z[i * 4 + k] > .5, i => ya.some((y, j) => y && z[i * 4 + j] > .5)];
      const mundo = (i, o3) => o.applyBoneTransform(i, o3).applyMatrix4(o.matrixWorld);
      for (let t = 0; t < ix.length; t += 3) {
        const d = +D[0](ix[t]) + D[0](ix[t + 1]) + D[0](ix[t + 2]); if (!d || D[1](ix[t])) continue;
        if (d < 3) { if (nb < 400) { borde.add(mundo(ix[t], v.fromBufferAttribute(g.attributes.position, ix[t]))); nb++; } continue; }
        for (let e = 0; e < 3; e++) { const i = ix[t + e]; if (!mp.has(i)) { mp.set(i, P.length / 3); v.fromBufferAttribute(g.attributes.position, i); n.fromBufferAttribute(g.attributes.normal, i).add(v); mundo(i, v); mundo(i, n).sub(v).normalize(); v.sub(c); caja.expandByPoint(v); P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); U.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i)); S.push(...g.attributes.aPiel.array.subarray(i * 4, i * 4 + 4)); } I.push(mp.get(i)); }
      }
      if (!I.length) continue; const s = new T.BufferGeometry(); s.setAttribute('position', new T.Float32BufferAttribute(P, 3)); s.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); s.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); s.setAttribute('aPiel', new T.Float32BufferAttribute(S, 4)); s.setIndex(I); const m = new T.Mesh(s, o.userData.limpio); m.castShadow = m.receiveShadow = true; grupo.add(m);
    }
    if (nb) borde.divideScalar(nb); else borde.copy(c); const eje = c.clone().sub(this.lugar(h.parent, v)).normalize(), r = GROSOR[k] * this.f.escala;
    const a = munon(r, eje); a.position.copy(borde); this.scene.add(a); a.updateMatrixWorld(true); h.parent.attach(a); this.heridas.push({ g: a, eje, zona }); // en el cuerpo
    const b = munon(r, eje.clone().negate(), .4); b.position.copy(borde).sub(c); grupo.add(b);
    const medio = caja.getSize(new T.Vector3()).multiplyScalar(.5), cen = caja.getCenter(new T.Vector3()), p = new T.Group(); if (zona === 'cabeza') cen.set(0, .09, 0); grupo.position.copy(cen).negate(); p.add(grupo); p.position.copy(c).add(cen); this.scene.add(p); this.uCorte.value.setComponent(k, 1);
    const [vel, gir, R] = { cabeza: [[dir * 1.9, 3.5, .75], [3, 1.5, -dir * 9], .125], torso: [[dir * 1.15, 1.7, .5], [.5, .8, -dir * 3.2], 0], brazo: [[dir * 1.4, 2.9, .9], [4, 2, -dir * 8], 0], pierna: [[dir * 1.7, 1.6, .8], [2, 3, -dir * 7], 0] }[zona];
    this.trozos.push(new Trozo(p, medio, new T.Vector3(...vel), new T.Vector3(...gir), R, bote)); return borde;
  }
  // maza: la cabeza no sale volando, desaparece en trozos
  revienta(dir) { const p = this.corta('cabeza', dir), { g } = this.trozos.pop(); g.removeFromParent(); g.traverse(o => o.geometry?.dispose()); return p; }
  entero() { this.capa?.ata(); this.uCorte.value.set(0, 0, 0, 0); for (const g of [...this.trozos.map(t => t.g), ...this.heridas.map(h => h.g)]) { g.removeFromParent(); g.traverse(o => o.geometry?.dispose()); } this.trozos = []; this.heridas = []; this.uTajo.value.forEach(v => v.set(0, 0, 0, 0)); this.tino.w = 0; this.uSangre.value *= .5; this.uFilo.value *= .7; this.vuelta = null; this.g.position.y = 0; this.frena = null; this.tb = 0; this.brasa = 1; }
}
