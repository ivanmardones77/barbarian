// Personaje en pantalla: animación por tramos, filo, corte de cabeza.
import * as T from '../vendor/three.module.min.js';
import { sombraLigera, sombraJunta } from './sombra.js'; import { munon, Trozo } from './gore.js'; import { creaCapa } from './capa.js'; import { creaCuerpo, apunta, busca, blanco, clava, cruce } from './choque.js'; import { GOLPES, RODAR, ALCANCE } from './combate.js'; import { RUIDO } from './ruido.glsl.js';
// pega = segundo del clip en que el filo cruza al rival (medido con herramientas/mide_golpes.py)
export const FICHAS = {
  barbaro: { nombre: 'Coloso', pisa: .78, glb: 'barbaro.glb', escala: .92, estela: 0xbfd4ff, punta: [0, 1.19, 0], base: [0, .12, 0], lava: false,
    golpes: { alto: ['mandoble_slash', .22, .67], medio: ['mandoble_slash (3)', .52, .97], bajo: ['mandoble_slash (5)', .14, .53], giro: ['mandoble_high spin attack', .03, .355] }, vencido: ['mandoble_impact (5)', .25, .6], patada: ['mandoble_kick', .32, .70],
    idle: 'mandoble_idle', anda: 'mandoble_walk', bloqueo: 'mandoble_blocking', firme: [.07, .15], bloqueado: ['mandoble_blocking', 1], agacha: 'mandoble_crouching', rueda: 'libre_falling to roll',
    dano: { alto: ['mandoble_impact (3)', 1.5], medio: ['mandoble_impact', 1.3], bajo: ['mandoble_impact (4)', 1.1] }, muere: ['mandoble_death (2)', 'mandoble_death'], gana: 'gesto_being cocky', reta: 'mandoble_power up', especial: 'mandoble_high spin attack' },
  orco: { nombre: 'Uruk de brasa', lugar: 0, reto: 'Entrar al foso', caido: 'La ceniza cubre tu nombre. El uruk espera otro rival.', pisa: 1.05, glb: 'orco.glb', escala: .88, estela: 0xff7a35, punta: [.05, 1.19, 0], base: [0, .55, 0], lava: true,
    golpes: { alto: ['hacha_melee attack backhand', .62, 1.07], medio: ['hacha_melee attack downward', .45, .88], bajo: ['hacha_melee attack 360 low', .55, 1.03], giro: ['hacha_melee attack backhand', .62, 1.07] }, vencido: ['hacha_react large gut', .45, .8], patada: ['hacha_melee attack kick ver. 1', .3, .66],
    idle: 'hacha_idle', anda: 'hacha_walk forward', bloqueo: 'hacha_block idle', bloqueado: ['hacha_block react large', 1.7], agacha: 'hacha_crouch idle', rueda: 'libre_falling to roll',
    dano: { alto: ['hacha_react large from left', 1.3], medio: ['hacha_react large gut', 1.5], bajo: ['hacha_react large from right', 1.6] }, muere: ['bestia_dying', 'bestia_dying'], gana: 'hacha_taunt chest thump', reta: 'hacha_taunt battlecry', especial: 'bestia_roaring' },
};
// mismo esqueleto y golpes que el orco
FICHAS.verdugo = { ...FICHAS.orco, nombre: 'Verdugo', grave: .86, lugar: 1, reto: 'Luchar contra el Verdugo', caido: 'Una cabeza más para el Verdugo. La cuchilla sigue esperando.', glb: 'verdugo.glb', estela: 0xe9dcc4, lava: false, punta: [.18, 1.3, 0], base: [.12, .45, 0], golpes: { ...FICHAS.orco.golpes, alto: ['hacha_melee attack horizontal', .54, .99], giro: ['hacha_melee attack horizontal', .54, .99] } };
// lleva maza: remata aplastando, no corta
FICHAS.veterano = { ...FICHAS.verdugo, nombre: 'Veterano', grave: 1.14, lugar: 2, reto: 'Luchar contra el Veterano', caido: 'El Veterano limpia la maza. Ha visto caer a cientos como tú.', glb: 'veterano.glb', estela: 0xc9b79a, aplasta: true, punta: [0, .95, 0], base: [0, .6, 0] };
// ligera y a una mano; capa = altura del modelo en metros, voz = tono de sus gritos
FICHAS.duelista = { ...FICHAS.orco, nombre: 'Duelista', lugar: 3, reto: 'Cruzar el puente', caido: 'Saludo, un tajo y silencio. La lava se queda con tu nombre.', pisa: .85, glb: 'duelista.glb', escala: .88, estela: 0xffd2b0, lava: false, voz: 1.45, remata: 'Acaba el duelo', capa: 2.1, punta: [-.1, 1.13, 0], base: [0, .32, 0],
  golpes: { alto: ['esgrima_alto', .43, .8], medio: ['esgrima_medio', .32, .65], bajo: ['esgrima_bajo', .68, 1.01], giro: ['esgrima_giro', .03, .33] }, vencido: ['esgrima_vencida', .25, .6], patada: ['esgrima_patada', .5, .84],
  idle: 'esgrima_guardia', anda: 'esgrima_paso', bloqueo: 'esgrima_parada', bloqueado: ['esgrima_parado', 1.9], agacha: 'esgrima_agachada',
  dano: { alto: ['esgrima_herida_alto', 1.5], medio: ['esgrima_herida_medio', 1.5], bajo: ['esgrima_herida_bajo', 1.1] }, muere: ['esgrima_muere', 'esgrima_cae'], gana: 'esgrima_gana', reta: 'esgrima_saludo', especial: 'esgrima_giro' };
FICHAS.orco.hombrera = 'der'; // va aquí para que no la hereden los demás: en el hombro de la cámara le tapaba la cara
// carácter de cada rival en la pelea: multiplica lo que ya hace la IA de combate.js (pesos de golpe, reacción, lectura, castigo, amago, avisos y pausas), nunca los tiempos de los golpes
FICHAS.orco.perfil = { pesos: { alto: 1.5, giro: 1.5, bajo: .7 }, aviso: 1.25, amago: 0 }; // bruto que enseña: golpes grandes, avisos largos y sin fintas
FICHAS.verdugo.perfil = { pesos: { giro: 2.5, alto: 1.3 }, lee: 2, amago: .5 }; // decapitador: busca el cuello
FICHAS.veterano.perfil = { pesos: { bloqueo: 2, bajo: 1.5 }, reac: 1.3, lee: 3, castiga: 1.2, calma: 1.2 }; // muralla: para, lee y castiga; hay que desviarle
FICHAS.duelista.perfil = { pesos: { patada: 2, alto: 1.7, giro: 1.5, medio: 1.3, bajo: 1.5 }, aviso: .85, calma: .6, amago: 1.5, lee: 2.5, reac: 1.2, castiga: 1.2 }; // rápida: avisa menos, no para de atacar y amaga
// parada según la altura del golpe: [cuánto suben los brazos, cuánto gira la hoja], en radianes; el bajo solo se para con el desvío
const PARADA = { alto: [.5, .35], giro: [.42, .2], medio: [-.12, -.3], bajo: [-.5, -1.5] };
const PQ = [new T.Vector3(), new T.Vector3(), new T.Vector3()], ARRIBA = new T.Vector3(0, 1, 0), EJE = new T.Vector3(), GIRO = new T.Quaternion(), PADRE = new T.Quaternion(), MM = new T.Matrix4();
const ZONAS = ['cabeza', 'brazo', 'torso', 'pierna'], RAIZ = [/Head$/, /LeftForeArm$/, /Spine1$/, /LeftLeg$/], GROSOR = [.085, .06, .19, .085];

export class Actor {
  constructor(ficha, gltf, scene, tela) {
    this.f = ficha; this.scene = scene; this.g = new T.Group(); this.m = gltf.scene; this.m.scale.setScalar(ficha.escala); this.g.add(this.m); scene.add(this.g);
    this.uCorte = { value: new T.Vector4() }; this.uBrasa = { value: 1 }; this.mallas = []; this.hueso = {}; this.m.traverse(o => { if (o.isBone) this.hueso[o.name] = o; if (o.isSkinnedMesh) this.mallas.push(o); });
    this.cab = Object.values(this.hueso).find(b => /Head$/.test(b.name)); this.caderas = Object.values(this.hueso).find(b => /Hips$/.test(b.name)); this.pecho = Object.values(this.hueso).find(b => /Spine2$/.test(b.name)); this.arma = this.hueso.Espada; this.pies = Object.values(this.hueso).filter(b => /ToeBase$/.test(b.name));
    this.raiz = RAIZ.map(e => Object.values(this.hueso).find(b => e.test(b.name))); this.zona = this.raiz.map(h => { const s = new Set(); h.traverse(b => s.add(b)); return s; }); this.zona[2].add(this.arma); // el arma se va con el torso
    this.mats = []; this.trozos = []; this.heridas = []; this.uSangre = { value: 0 }; this.uFilo = { value: 0 }; this.uTajo = { value: [0, 1, 2].map(() => new T.Vector4()) }; this.uPlano = { value: [0, 1, 2].map(() => new T.Vector3(0, 1, 0)) }; this.nt = 0; let H = 0; for (const o of this.mallas) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; H = Math.max(H, b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z); }
    this.H = H;
    for (const o of this.mallas) {
      sombraLigera(o);
      o.castShadow = o.receiveShadow = true; o.frustumCulled = false; const { skinIndex: J, skinWeight: W, position: P } = o.geometry.attributes, z = new Float32Array(P.count * 4), pi = new Float32Array(P.count * 4), hs = o.skeleton.bones;
      for (let i = 0; i < P.count; i++) { pi.set([P.getX(i) / H, P.getY(i) / H, P.getZ(i) / H], i * 4); for (let k = 0; k < 4; k++) { const b = hs[J.getComponent(i, k)], p = W.getComponent(i, k); if (!p) continue; for (let n = 0; n < 4; n++) if (this.zona[n].has(b)) z[i * 4 + n] += p; if (b === this.arma) pi[i * 4 + 3] += p; } }
      o.geometry.setAttribute('aZona', new T.BufferAttribute(z, 4)); o.geometry.setAttribute('aPiel', new T.BufferAttribute(pi, 4)); const limpio = o.material.clone();
      const piel = ficha.lava && o.material.emissiveMap; if (piel) for (const m of [o.material, limpio]) m.roughness = 1.45;
      // el mapa de brillo solo trae parte de las grietas: el resto sale del naranja de la textura de color
      const lava = s => { if (!piel) return; s.uniforms.uBrasa = this.uBrasa; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uBrasa;\nvoid main() {').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{float g=smoothstep(.07,.4,diffuseColor.r-diffuseColor.b);totalEmissiveRadiance+=vec3(1.,.24,.035)*(g*g*2.6+g*.35)*uBrasa;}'); };
      // la sangre cala por manchas: poca con los primeros golpes, casi todo al final; el filo se tiñe al cortar
      const mancha = s => { s.uniforms.uSangre = this.uSangre; s.uniforms.uFilo = this.uFilo; s.uniforms.uTajo = this.uTajo; s.uniforms.uPlano = this.uPlano; s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec4 aPiel;varying vec4 vPiel;\nvoid main() {vPiel=aPiel;'); s.fragmentShader = s.fragmentShader.replace('void main() {', RUIDO + 'uniform float uSangre,uFilo;uniform vec4 uTajo[3];uniform vec3 uPlano[3];varying vec4 vPiel;\nvoid main() {').replace('#include <color_fragment>', '#include <color_fragment>\nfloat sg=0.;{vec3 p=vPiel.xyz;float u=mix(uSangre,uFilo,step(.5,vPiel.w));bool c=false;if(vPiel.w<.5)for(int i=0;i<3;i++)c=c||length(p-uTajo[i].xyz)<uTajo[i].w;if(u>=.01||c){float n=fbm(p.xy*13.+p.z*9.)*.62+fbm(p.zy*31.+p.x*17.)*.38,um=.735-u*.17;if(u>=.01&&n+.16>um){sg=smoothstep(um,um+.045,n+fbm(vec2(p.x*90.+p.z*60.,p.y*7.))*.16);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.052,.0025,.002)*(.5+n),sg*.9);}if(vPiel.w<.5)for(int i=0;i<3;i++){vec3 d=p-uTajo[i].xyz;float r=uTajo[i].w,l=length(d);if(l<r){float a=1.-l/r,g=abs(dot(d,uPlano[i]))+(n-.5)*.006,w=.0065*sqrt(a);float b=smoothstep(w*2.6,w,g);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.2,.012,.008),vec3(.012,.0006,.0005),smoothstep(w,w*.35,g)),b);sg=max(sg,b);}}}}').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.38,sg*.8);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-sg*.8;'); };
      limpio.onBeforeCompile = s => { lava(s); mancha(s); };
      const corta = s => { s.uniforms.uCorte = this.uCorte; s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec4 aZona;varying vec4 vZona;\nvoid main() {vZona=aZona;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec4 uCorte;varying vec4 vZona;\nvoid main() {if(any(greaterThan(vZona*uCorte,vec4(.5))))discard;'); };
      o.userData.limpio = limpio; o.material.onBeforeCompile = s => { lava(s); mancha(s); corta(s); }; const md = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); md.onBeforeCompile = corta; o.customDepthMaterial = md; this.mats.push(o.material, limpio); o.userData.corta = o.material; o.material = limpio; // el que esconde lo cortado solo se pone al cortar: su discard impide a la gráfica saltarse lo tapado
      for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap']) if (o.material[k]) o.material[k].anisotropy = 8;
    }
    sombraJunta(this.mallas); if (tela) this.capa = creaCapa(this, tela);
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
    this.cuerpo = creaCuerpo(this); this.lomo = ['Spine', 'Spine1', 'Spine2'].map(n => Object.values(this.hueso).find(b => b.name.endsWith(n))); this.tino = { k: [0, 0, 0], w: 0, dir: 1 }; this.emp = this.empV = this.cede = 0; this.filo = {}; this.g.position.set(0, 0, 0); this.g.rotation.y = 0;
    for (const [n, [c, , pega]] of [...Object.entries(ficha.golpes), ['para', [ficha.bloqueo, 0, 0]]]) { const a = this.ac[c]; a.reset().play(); a.time = pega; this.mix.update(0); this.g.updateMatrixWorld(true); this.filo[n] = [this.arma.localToWorld(new T.Vector3(...ficha.base)), this.arma.localToWorld(new T.Vector3(...ficha.punta)), this.lomo[1].getWorldPosition(new T.Vector3())]; a.stop(); }
    const hu = e => Object.values(this.hueso).find(b => e.test(b.name)); this.brazos = [hu(/LeftShoulder$/), hu(/RightShoulder$/), mano]; this.para = [0, 0]; this.alto = null;
    if (ficha.hombrera) { // media vuelta alrededor del pecho: giro y no espejo, así no invierte caras
      const h = this.hueso.Hombrera, sk = this.mallas.find(m => m.skeleton.bones.includes(h)).skeleton, bind = b => sk.boneInverses[sk.bones.indexOf(b)].clone().invert(), z = new T.Vector3().setFromMatrixPosition(bind(hu(/LeftArm$/))).z, piv = new T.Object3D(), M = () => new T.Matrix4();
      bind(this.brazos[1]).invert().multiply(M().makeTranslation(0, 0, z)).multiply(M().makeRotationY(Math.PI)).multiply(M().makeTranslation(0, 0, -z)).multiply(bind(this.brazos[0])).decompose(piv.position, piv.quaternion, piv.scale); this.brazos[1].add(piv); piv.add(h);
    }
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
    else if (e.tipo === 'bloqueo' || e.tipo === 'desvio') { const [c, v] = f.bloqueado; this.toca(c, { t: .05, vel: v, fade: .04 }); this.tb = .28; this.alto = e.golpe; const q = PARADA[e.golpe]; if (q) this.para = [...q]; }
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
    const { k: [g, i0, s], w, dir } = this.tino, i = i0 * w + this.emp + this.cede * .6; if (w < .004 && Math.abs(this.emp) + this.cede < .004) return; const th = -dir * g * w; this.g.position.x += dir * (s * w - this.emp * .5 - this.cede); this.g.rotation.y += th; if (solo) this.lomo[0].updateWorldMatrix(true, false); else this.g.updateMatrixWorld(true);
    this.recto = this.lomo.map(h => h.quaternion.clone()); EJE.set(0, 0, dir).applyAxisAngle(ARRIBA, th); GIRO.setFromAxisAngle(EJE, i / 3); for (const h of this.lomo) { h.parent.getWorldQuaternion(PADRE); h.quaternion.premultiply(PADRE).premultiply(GIRO).premultiply(PADRE.invert()); if (solo) h.updateWorldMatrix(false, false); else h.updateMatrixWorld(true); } if (solo) this.arma.updateWorldMatrix(true, false);
  }
  // tajo en la piel: el plano que barre la hoja, guardado en la pose de reposo para que se mueva con el cuerpo
  marca(p, n, hueso, r = .13) { const o = this.mallas.find(m => m.skeleton.bones.includes(hueso)), sk = o.skeleton, M = MM.copy(sk.boneInverses[sk.bones.indexOf(hueso)]).invert().multiply(hueso.matrixWorld.clone().invert()), i = this.nt++ % 3, c = p.clone().applyMatrix4(M).divideScalar(this.H); this.uTajo.value[i].set(c.x, c.y, c.z, r / this.H / this.f.escala); this.uPlano.value[i].copy(n).transformDirection(M); }
  // lleva los brazos y la hoja a la altura del golpe que viene, y los sacude al recibirlo
  cubre(dt, L, LD) {
    if (LD && ['aviso', 'anuncio', 'paso'].includes(LD.estado)) this.alto = LD.golpe; else if (!this.tb) this.alto = null;
    const q = (L?.bloqueando || (this.tb > 0 && L?.estado === 'guardia')) && PARADA[this.alto] || [0, 0], k = 1 - Math.exp(-dt * 26); this.para = this.para.map((v, i) => v + (q[i] - v) * k);
    const [b, m] = this.para, w = Math.max(0, this.emp) * 1.1; if (Math.abs(b) + Math.abs(m) + w < .01) return;
    this.quietos = this.brazos.map(h => h.quaternion.clone()); EJE.set(0, 0, this.tino.dir); this.brazos.forEach((h, i) => { GIRO.setFromAxisAngle(EJE, i < 2 ? b + w : m); h.parent.getWorldQuaternion(PADRE); h.quaternion.premultiply(PADRE).premultiply(GIRO).premultiply(PADRE.invert()); h.updateMatrixWorld(true); });
  }
  // aguanta la guardia en un trozo del clip y vuelve a él tras encajar: entero en bucle, subía y bajaba 20 cm dos veces por segundo
  firme([a, b]) { const t = this.nom === this.f.bloqueo ? this.act.time : a; return this.vaiven = t > b + .02 ? -.9 : t >= b ? -.12 : t <= a ? .12 : this.vaiven > 0 ? .12 : -.12; }
  recula(h) { this.empV += h * 6; } // muelle del cuerpo: h>0 encaja hacia atrás, h<0 mete el hombro
  // el golpe que no cuenta no entra: el atacante cede lo justo para que la hoja resbale por fuera
  aparta(dir, D, plano) { let caps = D.cuerpo.mueve(); if (plano) caps = caps.map(c => ({ ...c, p: c.p.clone().setZ(0), q: c.q.clone().setZ(0) })); /* plano: cuenta lo que se ve de lado, no solo el contacto real */ if ((D.x - this.x) * dir < 0) return; for (let n = 0; n < 6 && this.cede < .7; n++) { const m = clava(plano ? this.v.map(v => v.clone().setZ(0)) : this.v, caps); if (m.hondo < .01) break; const s = Math.min(.7 - this.cede, m.hondo * 1.3 + .01); this.cede += s; this.g.position.x -= dir * s; for (const v of this.v) v.x -= dir * s; } this.g.updateMatrixWorld(true); }
  rebota() { this.act.timeScale = -Math.abs(this.act.timeScale) * 1.6 - .5; this.frena = [.11, .35]; } // el acero devuelve la hoja por donde vino
  abre() { this.toca(this.f.vencido[0], { t: .05, vel: .9, fade: .14 }); this.vuelta = null; } // el arma se le va y queda vendido
  // una vuelta entera sobre sí mismo que acaba justo cuando el filo llega al cuello
  pirueta() { return this.vuelta === null ? 0 : -2 * Math.PI * (1 - Math.min(1, this.vuelta) ** 1.7); }
  paso(dt, L, D, LD) {
    const f = this.f; if (this.vuelta !== null) this.vuelta += dt / this.dura;
    if (L?.estado === 'vencido' || L?.estado === 'abierto') { const [, a, b] = f.vencido; if (this.act.time >= b) this.act.timeScale = -.22; else if (this.act.time <= a && this.act.timeScale < 0) this.act.timeScale = .22; } // se tambalea sin caer
    if (this.frena && (this.frena[0] -= dt) <= 0) { this.act.timeScale = this.frena[1]; this.frena = null; }
    if (L) {
      this.tb = Math.max(0, (this.tb || 0) - dt);
      if (L.estado === 'guardia' && !this.tb) { if (L.bloqueando) { if (this.nom !== f.bloqueo) this.recula(-.3); this.toca(f.bloqueo, { t: f.firme?.[0], loop: true, fade: .06, vel: f.firme ? this.firme(f.firme) : 1 }); } else if (L.agachado) this.toca(f.agacha, { loop: true, fade: .12 }); else if (Math.abs(L.anda) > .1) this.toca(f.anda, { loop: true, vel: L.anda * L.dir * f.pisa, fade: .14 }); else this.toca(f.idle, { loop: true, fade: .2 }); }
      this.x += (L.x - this.x) * (1 - Math.exp(-dt * (L.estado === 'golpeado' ? 14 : 30))); const d = L.estado === 'rodar' ? L.dirRodar : L.dir, meta = d * (Math.PI / 2 - (L.muerto ? 0 : .2)); this.giro = this.giro === null ? meta : this.giro + (meta - this.giro) * (1 - Math.exp(-dt * 13));
    }
    this.empV += (-220 * this.emp - 16 * this.empV) * dt; this.emp += this.empV * dt; this.cede *= Math.exp(-dt * 5); if (L) this.tino.dir = L.dir; this.g.position.z = L?.estado === 'rodar' ? .85 * Math.sin(Math.PI * Math.min(1, L.t / RODAR.total)) : 0; // la voltereta pasa por delante, no por dentro
    const T0 = this.tino, G = L && D && GOLPES[L.golpe]; if (G && L.estado === 'anuncio') { const lejos = Math.abs(LD.x - L.x), va = lejos <= ALCANCE[1] && LD.estado !== 'rodar' && Math.sign(LD.x - L.x) === L.dir; if (va) { this.apunta(L.golpe, L.dir, blanco(L.golpe, D, LD), lejos); T0.w = Math.max(T0.w, T.MathUtils.smoothstep(L.t / G.anuncio, .25, 1)); } }
    else if (this.barre > 0) { this.barre -= dt; T0.k[0] += dt * 4; } // tras el desvío la hoja aparta la del rival
    else if (!(L && L.estado === 'paso')) T0.w *= Math.exp(-dt * (L?.estado === 'recup' ? 7 : 12));
    this.g.position.x = this.x; this.g.rotation.y = (this.giro ?? 0) + this.pirueta(); this.g.position.y = this.vuelta === null ? 0 : .16 * Math.sin(Math.PI * Math.min(1, this.vuelta)); this.endereza(); if (this.quietos) { this.brazos.forEach((h, i) => h.quaternion.copy(this.quietos[i])); this.quietos = null; } this.mix.update(dt); this.g.updateMatrixWorld(true); this.tuerce(); this.cubre(dt, L, LD);
    this.arma.localToWorld(this.v[0].set(...f.base)); this.arma.localToWorld(this.v[1].set(...f.punta));
    for (const m of this.brillan) m.emissiveIntensity = 2.6 * this.brasa; this.uBrasa.value = this.brasa;
    for (const t of this.trozos) t.paso(dt); this.capa?.paso(dt);
  }
  lugar(h, o = new T.Vector3()) { return h.getWorldPosition(o); }
  // separa una zona: copia su malla ya posada, la oculta en el cuerpo y tapa los dos lados con carne
  corta(zona, dir, bote) {
    if (zona === 'torso') this.capa?.suelta();
    const k = ZONAS.indexOf(zona), h = this.raiz[k], c = this.lugar(h), v = new T.Vector3(), n = new T.Vector3(), ya = this.uCorte.value.toArray(), grupo = new T.Group(), caja = new T.Box3(), borde = new T.Vector3(); let nb = 0; this.g.updateMatrixWorld(true);
    for (const o of this.mallas) {
      const g = o.geometry, z = g.attributes.aZona.array, ix = g.index.array, mp = new Map(), I = [], P = [], N = [], U = [], S = [], D = [i => z[i * 4 + k] > .5, i => ya.some((y, j) => y && z[i * 4 + j] > .5)];
      const mundo = (i, o3) => o.applyBoneTransform(i, o3).applyMatrix4(o.matrixWorld);
      for (let t = 0, fin = g.userData.cuerpo ?? ix.length; t < fin; t += 3) {
        const d = +D[0](ix[t]) + D[0](ix[t + 1]) + D[0](ix[t + 2]); if (!d || D[1](ix[t])) continue;
        if (d < 3) { if (nb < 400) { borde.add(mundo(ix[t], v.fromBufferAttribute(g.attributes.position, ix[t]))); nb++; } continue; }
        for (let e = 0; e < 3; e++) { const i = ix[t + e]; if (!mp.has(i)) { mp.set(i, P.length / 3); v.fromBufferAttribute(g.attributes.position, i); n.fromBufferAttribute(g.attributes.normal, i).add(v); mundo(i, v); mundo(i, n).sub(v).normalize(); v.sub(c); caja.expandByPoint(v); P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); U.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i)); S.push(...g.attributes.aPiel.array.subarray(i * 4, i * 4 + 4)); } I.push(mp.get(i)); }
      }
      if (!I.length) continue; const s = new T.BufferGeometry(); s.setAttribute('position', new T.Float32BufferAttribute(P, 3)); s.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); s.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); s.setAttribute('aPiel', new T.Float32BufferAttribute(S, 4)); s.setIndex(I); const m = new T.Mesh(s, o.userData.limpio); m.castShadow = m.receiveShadow = true; grupo.add(m);
    }
    if (nb) borde.divideScalar(nb); else borde.copy(c); const eje = c.clone().sub(this.lugar(h.parent, v)).normalize(), r = GROSOR[k] * this.f.escala;
    const a = munon(r, eje); a.position.copy(borde); this.scene.add(a); a.updateMatrixWorld(true); h.parent.attach(a); this.heridas.push({ g: a, eje, zona }); // en el cuerpo
    const b = munon(r, eje.clone().negate(), .4); b.position.copy(borde).sub(c); grupo.add(b);
    const medio = caja.getSize(new T.Vector3()).multiplyScalar(.5), cen = caja.getCenter(new T.Vector3()), p = new T.Group(); if (zona === 'cabeza') cen.set(0, .09, 0); grupo.position.copy(cen).negate(); p.add(grupo); p.position.copy(c).add(cen); this.scene.add(p); this.uCorte.value.setComponent(k, 1); for (const o of this.mallas) o.material = o.userData.corta;
    const [vel, gir, R] = { cabeza: [[dir * 1.9, 3.5, .75], [3, 1.5, -dir * 9], .125], torso: [[dir * 1.15, 1.7, .5], [.5, .8, -dir * 3.2], 0], brazo: [[dir * 1.4, 2.9, .9], [4, 2, -dir * 8], 0], pierna: [[dir * 1.7, 1.6, .8], [2, 3, -dir * 7], 0] }[zona];
    this.trozos.push(new Trozo(p, medio, new T.Vector3(...vel), new T.Vector3(...gir), R, bote)); return borde;
  }
  // maza: la cabeza no sale volando, desaparece en trozos
  revienta(dir) { const p = this.corta('cabeza', dir), { g } = this.trozos.pop(); g.removeFromParent(); g.traverse(o => o.geometry?.dispose()); return p; }
  entero() { this.para = [0, 0]; this.emp = this.empV = this.cede = 0; this.capa?.ata(); this.uCorte.value.set(0, 0, 0, 0); for (const o of this.mallas) o.material = o.userData.limpio; for (const g of [...this.trozos.map(t => t.g), ...this.heridas.map(h => h.g)]) { g.removeFromParent(); g.traverse(o => o.geometry?.dispose()); } this.trozos = []; this.heridas = []; this.uTajo.value.forEach(v => v.set(0, 0, 0, 0)); this.tino.w = 0; this.uSangre.value *= .5; this.uFilo.value *= .7; this.vuelta = null; this.g.position.y = 0; this.frena = null; this.tb = this.barre = 0; this.brasa = 1; }
}
