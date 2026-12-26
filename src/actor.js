// Personaje en pantalla: animación por tramos, filo, corte de cabeza.
import * as T from '../vendor/three.module.min.js';
import { sombraLigera, sombraJunta } from './sombra.js'; import { munon, Trozo, TrozoVivo } from './gore.js'; import { Muneco, PUNTOS, ARRIBA as ALTOS, ABAJO as BAJOS } from './ragdoll.js'; import { creaCapa } from './capa.js'; import { creaCuerpo, apunta, busca, blanco, clava, cruce } from './choque.js'; import { GOLPES, RODAR, ALCANCE } from './combate.js'; import { MOVIL } from './movil.js'; import { capas, pelo, muelle } from './barba.js';
import { alcanza, mira, pon } from './miembros.js'; import { RUIDO } from './ruido.glsl.js';
// pega = segundo del clip en que el filo cruza al rival (medido con herramientas/mide_golpes.py)
// de cerca, en PC: la sangre deja de ser pintura lisa (fina y transparente en el borde, cuajada y oscura en el centro) y la piel gana poro y grano que la textura no trae
const cambia = (s, a, b) => { if (!s.includes(a)) throw Error('detalle: ya no está ' + a); return s.replace(a, b); };
// solo PC: cada tira de pelo (dos vértices por fila, izquierda y derecha) se parte en hebras de largo distinto con la punta fina; entera parecía papel recortado
const hebras = (s, sale) => { // sale: metros que se adelanta en profundidad, para que el pelaje no quede enterrado en el borde esculpido y asome a trozos
  s.uniforms.uSale = { value: sale }; s.vertexShader = cambia(cambia(cambia(s.vertexShader, 'void main() {', 'uniform float uSale;varying vec3 vTira;\nvoid main() {'), '#include <project_vertex>', '#include <project_vertex>\n{vec4 q=projectionMatrix*vec4(mvPosition.xyz*(1.-uSale/length(mvPosition.xyz)),1.);gl_Position.z=q.z/q.w*gl_Position.w;}'), '#include <begin_vertex>', '#include <begin_vertex>\nvTira=vec3(float(gl_VertexID&1),1.-uv.y,uv.x);');
  s.fragmentShader = cambia(cambia(cambia(s.fragmentShader, 'void main() {', 'varying vec3 vTira;\nfloat az(float n){return fract(sin(n*12.9898)*43758.5453);}\nvoid main() {'),
    '#include <map_fragment>', `#include <map_fragment>
{float id=floor(vTira.z*997.+.5),x=vTira.x*4.,h=min(3.,floor(x)),r=az(id+h*7.3),t=clamp((vTira.y-.02)/.96,0.,1.)/mix(.62,1.,r),q=abs(fract(x)-.5)*2.;
float an=1.12*sqrt(max(0.,1.-t*t*t)),w=max(fwidth(vTira.x)*8.,1e-4);diffuseColor.a=t>=1.?0.:mix(clamp((an-q)/w+.5,0.,1.),an*.8,smoothstep(1.2,3.,w));if(diffuseColor.a<.04)discard;
diffuseColor.rgb*=mix(.55,1.3,az(id*1.7+h))*mix(.6,1.1,smoothstep(0.,.45,t))*mix(1.,.6+.4*(1.-q*q),smoothstep(2.,.6,w));}`),
    '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{vec3 a=dFdx(vTira.x)*dFdx(-vViewPosition)+dFdy(vTira.x)*dFdy(-vViewPosition);float l=length(a);if(l>1e-9)normal=normalize(normal+a/l*(fract(vTira.x*4.)-.5)*1.1+a/l*(vTira.x-.5)*.7);}`);
};
const detalle = s => {
  let f = cambia(s.fragmentShader, 'float sg=0.;', 'float sg=0.,gr=0.,cq=1./max(1e-6,length(fwidth(vPiel.xyz)));');
  f = cambia(f, 'sg=smoothstep(um,um+.045,n+fbm(vec2(p.x*90.+p.z*60.,p.y*7.))*.16);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.052,.0025,.002)*(.5+n),sg*.9);', 'float m=n+fbm(vec2(p.x*90.+p.z*60.,p.y*7.))*.16+(vn(p.xy*260.+p.z*170.)-.5)*.07+(vn(p.zy*620.+p.x*410.)-.5)*.04;sg=smoothstep(um,um+.05,m);gr=smoothstep(um+.03,um+.2,m);diffuseColor.rgb=mix(diffuseColor.rgb,mix(diffuseColor.rgb*vec3(.5,.07,.055)+vec3(.02,.0008,.0006),vec3(.03,.0014,.0011)*(.5+n),gr),sg);');
  f = cambia(f, 'roughnessFactor=mix(roughnessFactor,.38,sg*.8);', 'roughnessFactor=mix(roughnessFactor,mix(.62,.34,gr*vn(vPiel.xy*150.+vPiel.z*110.)),sg*.9);');
  s.fragmentShader = cambia(f, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
if(vPiel.w<.5){vec3 q=vPiel.xyz;float h=(vn(q.xy*700.+q.z*530.)+vn(q.zy*760.+q.x*470.))*.00022*smoothstep(700.,2200.,cq)+(vn(q.xy*170.+q.z*130.)+vn(q.zy*190.+q.x*120.))*.0006*max(gr,.12)*smoothstep(170.,600.,cq);
vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition),r1=cross(b,normal),r2=cross(normal,a);float d=dot(a,r1);normal=normalize(abs(d)*normal-sign(d)*(dFdx(h)*r1+dFdy(h)*r2)*2.);}`);
};
// asienta: el cuerpo hace el bloqueo (cubre/planta), porque su animación de parada solo mueve los brazos
export const FICHAS = {
  barbaro: { nombre: 'Coloso', pisa: .78, glb: 'barbaro.glb', escala: .92, estela: 0xbfd4ff, punta: [0, 1.19, 0], base: [0, .12, 0], lava: false,
    golpes: { alto: ['mandoble_slash', .22, .67], medio: ['mandoble_slash (3)', .52, .97], bajo: ['mandoble_slash (5)', .14, .53], giro: ['mandoble_high spin attack', .03, .355] }, vencido: ['mandoble_impact (5)', .25, .6], patada: ['mandoble_kick', .32, .70],
    idle: 'mandoble_idle', anda: 'mandoble_walk', bloqueo: 'mandoble_idle', bloqueado: ['mandoble_idle', 1], asienta: 1, agacha: 'mandoble_crouching', rueda: 'libre_falling to roll',
    dano: { alto: ['mandoble_impact (3)', 1.5], medio: ['mandoble_impact', 1.3], bajo: ['mandoble_impact (4)', 1.1] }, muere: ['mandoble_death (2)', 'mandoble_death'], gana: 'gesto_being cocky', reta: 'mandoble_power up', especial: 'mandoble_high spin attack' },
  orco: { nombre: 'Uruk de brasa', lugar: 0, reto: 'Entrar al foso', caido: 'La ceniza cubre tu nombre. El uruk espera otro rival.', pisa: 1.05, glb: 'orco.glb', escala: .88, estela: 0xff7a35, punta: [.05, 1.19, 0], base: [0, .55, 0], lava: true,
    golpes: { alto: ['hacha_melee attack backhand', .62, 1.07], medio: ['hacha_melee attack downward', .45, .88], bajo: ['hacha_melee attack 360 low', .55, 1.03], giro: ['hacha_melee attack backhand', .62, 1.07] }, vencido: ['hacha_react large gut', .45, .8], erguido: ['hacha_idle', .5, 1.3], patada: ['hacha_melee attack kick ver. 1', .3, .66],
    idle: 'hacha_idle', anda: 'hacha_walk forward', bloqueo: 'hacha_block idle', bloqueado: ['hacha_block react large', 1.7], agacha: 'hacha_crouch idle', rueda: 'libre_falling to roll',
    dano: { alto: ['hacha_react large from left', 1.3], medio: ['hacha_react large gut', 1.5], bajo: ['hacha_react large from right', 1.6] }, muere: ['bestia_dying', 'bestia_dying'], gana: 'hacha_taunt chest thump', reta: 'hacha_taunt battlecry', especial: 'bestia_roaring' },
};
// mismo esqueleto y golpes que el orco
FICHAS.verdugo = { ...FICHAS.orco, nombre: 'Verdugo', grave: .86, lugar: 1, reto: 'Luchar contra el Verdugo', caido: 'Una cabeza más para el Verdugo. La cuchilla sigue esperando.', glb: 'verdugo.glb', estela: 0xe9dcc4, lava: false, punta: [.18, 1.3, 0], base: [.12, .45, 0], golpes: { ...FICHAS.orco.golpes, alto: ['hacha_melee attack horizontal', .54, .99], giro: ['hacha_melee attack horizontal', .54, .99] } };
// lleva maza: remata aplastando, no corta
FICHAS.veterano = { ...FICHAS.verdugo, nombre: 'Veterano', grave: 1.14, lugar: 2, reto: 'Luchar contra el Veterano', caido: 'El Veterano limpia la maza. Ha visto caer a cientos como tú.', glb: 'veterano.glb', estela: 0xc9b79a, aplasta: true, punta: [0, .95, 0], base: [0, .6, 0] };
// ligera y a una mano; capa = altura del modelo en metros, voz = tono de sus gritos
FICHAS.duelista = { ...FICHAS.orco, nombre: 'Duelista', lugar: 3, reto: 'Cruzar el puente', caido: 'Saludo, un tajo y silencio. La lava se queda con tu nombre.', pisa: .85, glb: 'duelista.glb', escala: .88, estela: 0xffd2b0, lava: false, voz: 1.45, remata: 'Acaba el duelo', capa: 2.1, punta: [-.1, 1.13, 0], base: [0, .32, 0],
  golpes: { alto: ['esgrima_alto', .43, .8], medio: ['esgrima_medio', .32, .65], bajo: ['esgrima_bajo', .68, 1.01], giro: ['esgrima_giro', .03, .33] }, vencido: ['esgrima_vencida', .25, .6], erguido: ['esgrima_guardia', .5, 1.3], patada: ['esgrima_patada', .5, .84],
  idle: 'esgrima_guardia', anda: 'esgrima_paso', bloqueo: 'esgrima_parada', bloqueado: ['esgrima_parado', 1.9], agacha: 'esgrima_agachada',
  dano: { alto: ['esgrima_herida_alto', 1.5], medio: ['esgrima_herida_medio', 1.5], bajo: ['esgrima_herida_bajo', 1.1] }, muere: ['esgrima_muere', 'esgrima_cae'], gana: 'esgrima_gana', reta: 'esgrima_saludo', especial: 'esgrima_giro' };
FICHAS.orco.hombrera = 'der'; // va aquí para que no la hereden los demás: en el hombro de la cámara le tapaba la cara
// carácter de cada rival en la pelea: multiplica lo que ya hace la IA de combate.js (pesos de golpe, reacción, lectura, castigo, amago, avisos y pausas), nunca los tiempos de los golpes
FICHAS.orco.perfil = { pesos: { alto: 1.5, giro: 1.5, bajo: .7 }, aviso: 1.25, amago: 0 }; // bruto que enseña: golpes grandes, avisos largos y sin fintas
FICHAS.verdugo.perfil = { pesos: { giro: 2.5, alto: 1.3 }, lee: 2, amago: .5 }; // decapitador: busca el cuello
FICHAS.veterano.perfil = { pesos: { bloqueo: 2, bajo: 1.5 }, reac: 1.3, lee: 3, castiga: 1.2, calma: 1.2 }; // muralla: para, lee y castiga; hay que desviarle
FICHAS.duelista.perfil = { pesos: { patada: 2, alto: 1.7, giro: 1.5, medio: 1.3, bajo: 1.5 }, aviso: .85, calma: .6, amago: 1.5, lee: 2.5, reac: 1.2, castiga: 1.2 }; // rápida: avisa menos, no para de atacar y amaga
// parada según la altura del golpe: [cuánto suben los brazos, cuánto gira la hoja], en radianes; el bajo solo se para con el desvío
// paradas: p, dónde va el puño desde el pecho (delante, arriba, a su derecha) en largos de brazo; d, hacia dónde apunta la hoja; m, la otra mano sube por la hoja esos metros
// si encadena bloqueos sin contestar va pasando de una a otra
const FORCEJEO = [{ p: [.72, .1, .1], d: [.42, 1, .12] }]; // brazos por delante y hojas en aspa, a la vista entre los dos
const GUARDIA = [{ p: [.62, -.05, .1], d: [-.12, 1, -.12] }], PARADAS = {
  alto: [{ p: [.62, .5, .2], d: [-.8, .5, -.35] }, { p: [.55, .3, -.15], d: [.1, .75, .66] }, { p: [.5, -.2, .1], d: [.1, 1, -.15], m: .5 }],
  giro: [{ p: [.55, .1, -.25], d: [.1, 1, -.05] }, { p: [.8, .55, .1], d: [.12, -1, -.2] }],
  medio: [{ p: [.6, -.12, .2], d: [.05, 1, -.3] }, { p: [.8, .42, .05], d: [.2, -1, .15] }, { p: [.62, -.1, -.3], d: [.12, 1, .32] }],
};
const PQ = [new T.Vector3(), new T.Vector3(), new T.Vector3()], ARRIBA = new T.Vector3(0, 1, 0), EJE = new T.Vector3(), GIRO = new T.Quaternion(), PADRE = new T.Quaternion(), MM = new T.Matrix4();
// por dónde puede ir cada tajo: huesos en fila, margen a lo largo de ellos y grosor de la carne por si la malla no cierra
const CORTES = { cabeza: { fila: ['Neck', 'Head'], margen: [.2, .8], r: .085 }, brazo: { fila: ['LeftArm', 'LeftForeArm', 'LeftHand'], margen: [.3, .8], r: .06 }, torso: { fila: ['Hips', 'Spine', 'Spine1', 'Spine2'], margen: [.35, .85], r: .19 }, pierna: { fila: ['LeftUpLeg', 'LeftLeg', 'LeftFoot'], margen: [.3, .8], r: .085 } };
const ESPERA = { cabeza: .42, torso: .04, pierna: .1, brazo: .2 }; // lo que aguanta la animación antes de soltar el cuerpo

// las mallas de un trozo comparten puntos con el cuerpo: soltarlas sin más borraría de la gráfica los del cuerpo
const suelta = g => { g.removeFromParent(); g.traverse(o => { if (o.userData.prestada) { o.geometry.attributes = {}; o.skeleton.dispose(); } o.geometry?.dispose(); }); };

export class Actor {
  constructor(ficha, gltf, scene, tela) {
    this.f = ficha; this.scene = scene; this.g = new T.Group(); this.m = gltf.scene; this.m.scale.setScalar(ficha.escala); this.g.add(this.m); scene.add(this.g);
    this.uBrasa = { value: 1 }; this.mallas = []; this.hueso = {}; this.m.traverse(o => { if (o.isBone) this.hueso[o.name] = o; if (o.isSkinnedMesh) { this.mallas.push(o); if (o.material.name === 'pc capas') { o.geometry = capas(o.geometry); this.uVaiven = { value: new T.Vector3() }; } } }); if (this.uVaiven) this.vaiven = muelle(Object.values(this.hueso).find(h => h.name.endsWith('Head')), this.uVaiven);
    this.cab = Object.values(this.hueso).find(b => /Head$/.test(b.name)); this.caderas = Object.values(this.hueso).find(b => /Hips$/.test(b.name)); this.pecho = Object.values(this.hueso).find(b => /Spine2$/.test(b.name)); this.arma = this.hueso.Espada; this.pies = Object.values(this.hueso).filter(b => /ToeBase$/.test(b.name));
    this.mats = []; this.trozos = []; this.heridas = []; this.uSangre = { value: 0 }; this.uFilo = { value: 0 }; this.uManos = { value: 0 }; this.uTajo = { value: [0, 1, 2].map(() => new T.Vector4()) }; this.uPlano = { value: [0, 1, 2].map(() => new T.Vector3(0, 1, 0)) }; this.nt = 0; let H = 0; for (const o of this.mallas) { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; H = Math.max(H, b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z); }
    this.H = H;
    for (const o of this.mallas) {
      sombraLigera(o);
      o.castShadow = o.receiveShadow = true; o.frustumCulled = false; const { skinIndex: J, skinWeight: W, position: P } = o.geometry.attributes, pi = new Float32Array(P.count * 4), hs = o.skeleton.bones;
      for (let i = 0; i < P.count; i++) { pi.set([P.getX(i) / H, P.getY(i) / H, P.getZ(i) / H], i * 4); for (let k = 0; k < 4; k++) { const b = hs[J.getComponent(i, k)], p = W.getComponent(i, k); if (p && b === this.arma) pi[i * 4 + 3] += p; } }
      o.geometry.setAttribute('aCorte', new T.BufferAttribute(new Float32Array(P.count).fill(-1), 1)); /* metros hasta el plano del tajo: lo positivo se va con el trozo */ o.geometry.setAttribute('aPiel', new T.BufferAttribute(pi, 4)); const limpio = o.material.clone(); const barba = o.material.name === 'pc capas'; limpio.alphaToCoverage = !MOVIL && (barba || /^tira/.test(o.material.name));
      const piel = ficha.lava && o.material.emissiveMap; if (piel) for (const m of [o.material, limpio]) m.roughness = 1.45;
      // el mapa de brillo solo trae parte de las grietas: el resto sale del naranja de la textura de color
      const lava = s => { if (!piel) return; s.uniforms.uBrasa = this.uBrasa; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uBrasa;\nvoid main() {').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{float g=smoothstep(.07,.4,diffuseColor.r-diffuseColor.b);totalEmissiveRadiance+=vec3(1.,.24,.035)*(g*g*2.6+g*.35)*uBrasa;}'); };
      // la sangre cala por manchas: poca con los primeros golpes, casi todo al final; el filo se tiñe al cortar
      const mancha = s => { s.uniforms.uSangre = o.material.name === 'manos' ? this.uManos : this.uSangre; s.uniforms.uFilo = this.uFilo; s.uniforms.uTajo = this.uTajo; s.uniforms.uPlano = this.uPlano; s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec4 aPiel;varying vec4 vPiel;\nvoid main() {vPiel=aPiel;'); s.fragmentShader = s.fragmentShader.replace('void main() {', RUIDO + 'uniform float uSangre,uFilo;uniform vec4 uTajo[3];uniform vec3 uPlano[3];varying vec4 vPiel;\nvoid main() {').replace('#include <color_fragment>', '#include <color_fragment>\nfloat sg=0.;{vec3 p=vPiel.xyz;float u=mix(uSangre,uFilo,step(.5,vPiel.w));bool c=false;if(vPiel.w<.5)for(int i=0;i<3;i++)c=c||length(p-uTajo[i].xyz)<uTajo[i].w;if(u>=.01||c){float n=fbm(p.xy*13.+p.z*9.)*.62+fbm(p.zy*31.+p.x*17.)*.38,um=.735-u*.17;if(u>=.01&&n+.16>um){sg=smoothstep(um,um+.045,n+fbm(vec2(p.x*90.+p.z*60.,p.y*7.))*.16);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.052,.0025,.002)*(.5+n),sg*.9);}if(vPiel.w<.5)for(int i=0;i<3;i++){vec3 d=p-uTajo[i].xyz;float r=uTajo[i].w,l=length(d);if(l<r){float a=1.-l/r,g=abs(dot(d,uPlano[i]))+(n-.5)*.006,w=.0065*sqrt(a);float b=smoothstep(w*2.6,w,g);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.2,.012,.008),vec3(.012,.0006,.0005),smoothstep(w,w*.35,g)),b);sg=max(sg,b);}}}}').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.38,sg*.8);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-sg*.8;'); if (!MOVIL) detalle(s); if (barba) pelo(s, this.uVaiven); else if (limpio.alphaToCoverage) hebras(s, /pelaje/.test(limpio.name) ? .03 : 0); };
      limpio.onBeforeCompile = s => { lava(s); mancha(s); }; if (barba) limpio.customProgramCacheKey = () => 'barba';
      const corta = (s, lado) => { s.uniforms.uLado = { value: lado }; s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float aCorte;varying float vCorte;\nvoid main() {vCorte=aCorte;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uLado;varying float vCorte;\nvoid main() {if(vCorte*uLado>0.)discard;'); };
      // el cuerpo esconde un lado del tajo y el trozo el otro, con el mismo programa: al cortar no se compila nada
      const parte = lado => { const m = limpio.clone(), d = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); m.onBeforeCompile = s => { lava(s); mancha(s); corta(s, lado); }; if (barba) m.customProgramCacheKey = () => 'barba corta'; d.onBeforeCompile = s => corta(s, lado); this.mats.push(m); return [m, d]; };
      o.userData.limpio = limpio; limpio.name = o.material.name; [o.userData.corta, o.customDepthMaterial] = parte(1); o.userData.trozo = parte(-1); this.mats.push(limpio); o.material = limpio; // el que esconde lo cortado solo se pone al cortar: su discard impide a la gráfica saltarse lo tapado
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
    const hu = e => Object.values(this.hueso).find(b => e.test(b.name)); this.brazos = [hu(/LeftShoulder$/), hu(/RightShoulder$/), mano]; this.alto = null; const lado = n => ['Arm', 'ForeArm', 'Hand'].map(k => hu(new RegExp(n + k + '$')));
    { const a = this.ac[ficha.idle]; a.reset().play(); this.mix.update(0); this.g.updateMatrixWorld(true); const D = this.miembro = { der: lado('Right'), izq: lado('Left') }; D.largo = D.der[0].getWorldPosition(new T.Vector3()).distanceTo(D.der[1].getWorldPosition(new T.Vector3())) * 2; D.natural = { der: D.der[2].quaternion.clone(), izq: D.izq[2].quaternion.clone() };
      const e = this.arma.localToWorld(new T.Vector3(...ficha.base)), f = this.arma.localToWorld(new T.Vector3(...ficha.punta)), z = D.izq[2].getWorldPosition(new T.Vector3()); D.zurda = new T.Matrix4().copy(mano.matrixWorld).invert().multiply(D.izq[2].matrixWorld); D.dos = z.sub(e).cross(f.sub(e).normalize()).length() < .16; a.stop(); }
    this.agarre = agarre; this.agonia = null; this.rie = -1; this.defensa = { w: 0, n: 0, hubo: 0, atras: 0, ta: 0, racha: 0, hund: 0, hv: 0, alza: 9, va: false, toque: new T.Vector3(), p: new T.Vector3(), d: new T.Vector3(0, 1, 0) };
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
    if (['muerte', 'decapita', 'remate'].includes(e.tipo)) { this.espera = e.solo ? .5 : e.tipo === 'muerte' ? .2 : ESPERA[e.corte || 'cabeza']; this.golpeY = { alto: 1.45, giro: 1.45, medio: 1.1, bajo: .55 }[e.golpe] || 1.1; this.fuerza = e.solo || (e.tipo !== 'muerte' && (e.corte || 'cabeza') === 'cabeza') ? .35 : e.golpe === 'bajo' ? .7 : 2.1; /* sin cabeza se desploma solo: el golpe ya pasó hace rato */ }
    const f = this.f; if (this.vuelta !== null && !['corte', 'ataque'].includes(e.tipo)) { this.giro += this.pirueta(); this.vuelta = null; }
    if (e.tipo === 'aviso') { const [c, ini] = f.golpes[e.golpe], pre = Math.min(.32, ini); this.toca(c, { t: ini - pre, vel: pre / e.dur, fade: .12 }); }
    else if (e.tipo === 'ataque') { const [c, ini, pega] = f.golpes[e.golpe]; this.toca(c, { t: ini, vel: (pega - ini) / G[e.golpe].anuncio, fade: .07, sigue: this.nom === c && this.act.time < pega && Math.abs(this.act.time - ini) < .12 }); if (e.golpe === 'giro') { this.vuelta = 0; this.dura = G.giro.anuncio; } }
    else if (e.tipo === 'corte') { this.vuelta = null; this.act.time = f.golpes[e.golpe][2]; this.act.timeScale = .62 / (G[e.golpe].paso + G[e.golpe].recup); }
    else if (e.tipo === 'patea') { const [c, ini, pega] = f.patada; this.toca(c, { t: ini, vel: (pega - ini) / P.contacto, fade: .05 }); this.frena = [P.contacto, .55 / (P.total - P.contacto)]; }
    else if (e.tipo === 'rodar') this.toca(f.rueda, { t: .2, vel: 1.55 / .9, fade: .08 });
    else if (e.tipo === 'impacto') { const [c, v] = f.dano[e.golpe] || f.dano.alto; /* el molinete que solo hiere */ this.toca(c, { vel: v, fade: .05 }); }
    else if (e.tipo === 'patada') { const [c, v] = f.dano.medio; this.toca(c, { vel: v, fade: .05 }); }
    else if (e.tipo === 'bloqueo' || e.tipo === 'desvio') { const [c, v] = f.bloqueado; this.toca(c, { t: .05, vel: v, fade: .04 }); this.tb = .28; this.alto = e.golpe; const G = this.defensa; G.racha = G.hubo > 0 ? Math.min(4, G.racha + 1) : 0; Object.assign(G, { w: 1, ya: true, sigue: true, hubo: 3, atras: .5 + .12 * G.racha, ta: 0 }); G.toque.set(0, 0, 0); G.hv += (e.golpe === 'alto' || e.golpe === 'giro' ? 2.4 : 1.7) * (1 + .15 * G.racha); } // cada golpe que para sin contestar le echa más atrás
    else if (e.tipo === 'vencido') { const [c, a] = f.erguido || f.vencido; this.toca(c, { t: f.erguido ? a : .05, vel: .8, fade: .1 }); }
    else if (e.tipo === 'muerte' || (e.tipo === 'remate' && e.corte !== 'cabeza')) this.toca(f.muere[0], { vel: 1.15, fade: .08 });
    else if (e.golpe === 'giro' && f.erguido) this.yergue(.1); // sin cabeza sigue en pie hasta que lo coge el muñeco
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
  // levanta el arma con las manos donde deben: la guardia, la parada que pide el golpe que viene y el retroceso al recibirlo
  cubre(dt, L, LD) {
    const G = this.defensa, B = this.miembro; if (LD && ['aviso', 'anuncio', 'paso'].includes(LD.estado)) this.alto = LD.golpe; else if (!this.tb) this.alto = null;
    const va = L?.bloqueando || L?.estado === 'cruce' || (this.tb > 0 && L?.estado === 'guardia'); if (L?.estado === 'cruce') { this.tb = 0; G.sigue = false; } G.w += ((va ? 1 : 0) - G.w) * (1 - Math.exp(-dt * (va ? 26 : 13))); if (dt) { if (va && !G.va) { G.alza = 0; G.hv += .55; } G.va = va; } /* con dt 0 solo se recoloca: no es un gesto nuevo */ G.alza += dt; G.hv += (-190 * (G.hund - (L?.estado === 'cruce' ? .08 : 0)) - 17 * G.hv) * dt; G.hund += G.hv * dt; G.hubo -= dt; if (G.sigue && !this.tb) { G.sigue = false; G.n++; } G.ta += dt; G.toque.multiplyScalar(Math.exp(-dt * 8)); const atras = G.atras * G.ta / .07 * Math.exp(1 - G.ta / .07); /* primero chocan, luego cede */ if (G.w < .01) return; const peso = this.f.asienta || 0; if (peso) this.planta(G.w * (.05 + G.hund * .9), G.w * (.03 + G.hund * .9), G.w * (.13 - G.hund * 3.2));
    const lista = L?.estado === 'cruce' ? FORCEJEO : PARADAS[this.alto] || GUARDIA, s = lista[G.n % lista.length], e = G.ya ? 1 : 1 - Math.exp(-dt * 20), dir = this.tino.dir; G.ya = false; G.p.lerp(PQ[0].set(...s.p), e); G.d.lerp(PQ[0].set(...s.d).normalize(), e); G.m = T.MathUtils.lerp(G.m || 0, s.m || 0, e);
    const mundo = (v, o) => o.set(v.x * dir, v.y, v.z * dir), [, , mano] = B.der, t = mundo(G.p, new T.Vector3()).multiplyScalar(B.largo).add(this.lugar(this.lomo[2])), h = mano.getWorldPosition(new T.Vector3()), qm = mano.getWorldQuaternion(new T.Quaternion()), hoja = this.arma.localToWorld(new T.Vector3(...this.f.punta)).sub(this.arma.localToWorld(new T.Vector3(...this.f.base))).normalize();
    t.add(G.toque); t.x -= dir * atras * .25; t.y -= atras * .1; if (peso) t.y += .09 * Math.sin(Math.PI * Math.min(1, G.alza / .26)) + .007 * Math.sin(G.alza * 2.7); /* la alza pasándose un poco y la deja caer a su sitio */
    const va_ = mundo(G.d, new T.Vector3()); if (peso) va_.x += .03 * Math.sin(G.alza * 1.9) + (G.hubo > 0 ? .1 * Math.sin(G.ta * 70) * Math.exp(-G.ta * 11) : 0); /* el acero vibra */ const giro = new T.Quaternion().setFromUnitVectors(hoja, va_.normalize()).multiply(qm); qm.slerp(giro, G.w); h.lerp(t, G.w);
    this.guarda([...B.der, ...B.izq]); alcanza(B.der, h, PQ[0].set(-dir * .25, -1, dir * .55), qm, B.natural.der); if (!B.dos) return;
    const z = MM.multiplyMatrices(mano.matrixWorld, B.zurda), p = new T.Vector3(), q = new T.Quaternion(); z.decompose(p, q, new T.Vector3()); if (G.m) p.addScaledVector(mundo(G.d, PQ[1]).normalize(), G.m); // con la hoja cruzada aguanta el golpe por los dos extremos
    const p0 = this.lugar(B.izq[2]), q0 = B.izq[2].getWorldQuaternion(new T.Quaternion()); alcanza(B.izq, p0.lerp(p, G.w), PQ[0].set(-dir * .25, -1, -dir * .55), q0.slerp(q, G.w), B.natural.izq);
  }
  // baja y retrasa las caderas con los pies clavados; el torso se inclina (positivo, adelante) y la cabeza no pierde de vista al rival
  planta(baja, atras, torso) {
    const H = this.patas ??= (hu => ({ cad: hu('Hips'), cuello: [hu('Neck'), this.cab], p: ['Left', 'Right'].map(l => ['UpLeg', 'Leg', 'Foot'].map(n => hu(l + n))) }))(n => Object.values(this.hueso).find(b => b.name.endsWith(n))), dir = this.tino.dir, e = this.f.escala;
    this.guarda([H.cad, ...H.p.flat(), ...this.lomo, ...H.cuello]); const pie = H.p.map(([, , d]) => [this.lugar(d), d.getWorldQuaternion(new T.Quaternion())]), c = this.lugar(H.cad); c.y -= baja * e; c.x -= dir * atras * e; H.cad.position.copy(H.cad.parent.worldToLocal(c)); H.cad.updateMatrixWorld(true);
    H.p.forEach((h, i) => { const a = this.lugar(h[0]), polo = this.lugar(h[1]).sub(a.lerp(pie[i][0], .5)); polo.x += dir * .12; alcanza(h, pie[i][0], polo); pon(h[2], pie[i][1]); }); this.dobla(this.lomo, torso); this.dobla(H.cuello, -torso * .7);
  }
  // al parar, los brazos llevan la hoja hasta la del que golpea; devuelve lo que ha faltado
  encuentra([a, b]) { let d; for (let n = 0; n < 4; n++) { const [v, w] = this.v, r = cruce(v, w, a, b); d = r[2]; if (d < .02) break; this.defensa.toque.add(PQ[0].copy(a).lerp(b, r[1]).sub(PQ[1].copy(v).lerp(w, r[0]))).clampLength(0, .6); this.paso(0); } return d; }
  // sin brazo: suelta el arma, cae de rodillas gritando y se agarra el muñón; se queda así hasta que alguien le deja caer
  agoniza() { const c = this.f.erguido; this.toca(c[0], { t: c[1], vel: .35, fade: .12 }); this.arma.updateWorldMatrix(true, false); const p = new T.Vector3(), q = new T.Quaternion(); this.arma.matrixWorld.decompose(p, q, new T.Vector3()); this.agonia = { t: 0, p, q, suelta: false }; }
  tira() { // el arma cae plana al suelo y ahí se queda, aunque siga colgando de la mano
    const { t, p, q } = this.agonia, u = Math.min(1, Math.max(0, t - .12) / .5), dir = this.tino.dir, base = new T.Vector3(...this.f.base), eje = new T.Vector3(...this.f.punta).sub(base).normalize(), plano = new T.Quaternion().setFromUnitVectors(eje.applyQuaternion(q), PQ[0].set(dir * .5, 0, dir).normalize()).multiply(q), y = p.y + (.07 - p.y) * u * u;
    MM.compose(PQ[1].set(p.x + dir * .1 * u, y, p.z + dir * .25 * u), q.clone().slerp(plano, u), PQ[2].setFromMatrixScale(this.arma.matrixWorld)); MM.premultiply(this.arma.parent.matrixWorld.clone().invert()); MM.decompose(this.arma.position, this.arma.quaternion, PQ[2]); this.arma.updateMatrixWorld(true);
  }
  dobla(hs, ang) { EJE.set(0, 0, -this.tino.dir); GIRO.setFromAxisAngle(EJE, ang / hs.length); for (const h of hs) { h.parent.getWorldQuaternion(PADRE); h.quaternion.premultiply(PADRE).premultiply(GIRO).premultiply(PADRE.invert()); h.updateMatrixWorld(true); } } // hacia delante, positivo
  sufre(dt) {
    const A = this.agonia, B = this.miembro, dir = this.tino.dir, s = T.MathUtils.smoothstep, t = A.t += dt, k = s(t, .2, .8) ** 1.4, hu = n => Object.values(this.hueso).find(b => b.name.endsWith(n)), H = this.piernas ??= { cad: hu('Hips'), p: ['Left', 'Right'].map(l => ['UpLeg', 'Leg', 'Foot', 'ToeBase'].map(n => hu(l + n))), cuello: [hu('Neck'), this.cab] };
    this.guarda([H.cad, ...H.p.flatMap(p => p.slice(0, 3)), ...this.lomo, ...H.cuello, ...B.izq, ...B.der]); const muslo = this.lugar(H.p[0][0]).distanceTo(this.lugar(H.p[0][1])), c = this.lugar(H.cad), baja = this.lugar(H.p[0][0]).y - muslo * .97 - .075 * this.f.escala; c.y -= baja * k; H.cad.position.copy(H.cad.parent.worldToLocal(c)); H.cad.updateMatrixWorld(true);
    H.p.forEach(([a, b, d, e], i) => { const z = (i ? 1 : -1) * dir * .2; mira(a, b, PQ[0].set(dir * .2, -1, z), k); mira(b, d, PQ[0].set(-dir, -.06, z * .2), k); mira(d, e, PQ[0].set(-dir, -.45, 0), k); });
    const grito = s(t, .75, 1.1) * (1 - s(t, 2.4, 3.1)), tiembla = Math.sin(t * 31) * .012 + Math.sin(t * 47) * .008; this.dobla(this.lomo, k * (.5 - .62 * grito) + tiembla * k); this.dobla(H.cuello, k * (.25 - .8 * grito) + tiembla * 2 * k);
    mira(B.izq[0], B.izq[1], PQ[0].set(dir * .75, -.5, dir * .6), k); /* el muñón, por delante del pecho: hacia fuera la otra mano no llegaba y salía suelta de detrás del hombro */ this.g.updateMatrixWorld(true); const h = this.lugar(B.der[2]), w = this.heridas[0]?.g.getWorldPosition(new T.Vector3()); if (w) this.tapa(w, h, s(t, .15, .65)); this.tira();
  }
  // la mano buena se abre y tapa el corte con la palma
  tapa(w, h, k) {
    const [a, , m] = this.miembro.der, e = this.f.escala, dir = this.tino.dir, X = this.palma ??= (() => {
      const sk = this.mallas.find(o => o.skeleton.bones.includes(m) && o.skeleton.bones.some(b => /RightHandMiddle3$/.test(b.name))).skeleton, inv = b => sk.boneInverses[sk.bones.indexOf(b)], ds = sk.bones.filter(b => /RightHand(Thumb|Index|Middle|Ring|Pinky)\d$/.test(b.name)), de = n => ds.find(b => b.name.endsWith(n)), loc = b => m.worldToLocal(this.lugar(b));
      const f = loc(de('Middle1')).normalize(), p = loc(de('Middle3')).sub(loc(de('Middle1'))); p.addScaledVector(f, -p.dot(f)).normalize(); // los dedos se cierran hacia la palma
      return { base: new T.Matrix4().makeBasis(f, p, f.clone().cross(p)).invert(), dedos: ds.map(b => [b, new T.Quaternion().setFromRotationMatrix(new T.Matrix4().multiplyMatrices(inv(b.parent), inv(b).clone().invert()))]) };
    })();
    const n = new T.Vector3(0, 0, 1).applyQuaternion(this.heridas[0].g.getWorldQuaternion(new T.Quaternion())), F = w.clone().sub(this.lugar(a)); F.addScaledVector(n, -F.dot(n)).normalize(); const P = n.clone().negate(), q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(F, P, F.clone().cross(P)).multiply(X.base));
    this.guarda(X.dedos.map(d => d[0])); for (const [b, r] of X.dedos) b.quaternion.slerp(r, .6 * k); const q0 = m.getWorldQuaternion(new T.Quaternion()).slerp(q, k); alcanza(this.miembro.der, h.lerp(w.addScaledVector(n, .035 * e).addScaledVector(F, -.085 * e), k), PQ[0].set(dir * .5, -1, -dir * .35), q0, this.miembro.natural.der); this.uManos.value = Math.max(this.uManos.value, 3 * k);
  }
  carcajada(dt) { const t = this.rie += dt, k = Math.min(1, t * 3), ja = Math.abs(Math.sin(t * 13)) * (.6 + .4 * Math.sin(t * 2.1)); this.guarda([...this.lomo, this.cab]); this.dobla(this.lomo, k * (-.07 + .07 * ja)); this.dobla([this.cab], k * (-.26 + .16 * ja)); }
  guarda(hs) { this.previa = (this.previa || []).concat(hs.map(h => [h, h.quaternion.clone(), h.position.clone()])); } // lo que se mueve a mano se devuelve antes del siguiente cuadro: el mezclador no reescribe lo que no cambia
  devuelve() { if (this.previa) for (const [h, q, p] of this.previa.reverse()) { h.quaternion.copy(q); h.position.copy(p); } this.previa = null; }
  recula(h) { this.empV += h * 6; } // muelle del cuerpo: h>0 encaja hacia atrás, h<0 mete el hombro
  // el golpe que no cuenta no entra: el atacante cede lo justo para que la hoja resbale por fuera
  aparta(dir, D, plano) { let caps = D.cuerpo.mueve(); if (plano) caps = caps.map(c => ({ ...c, p: c.p.clone().setZ(0), q: c.q.clone().setZ(0) })); /* plano: cuenta lo que se ve de lado, no solo el contacto real */ if ((D.x - this.x) * dir < 0) return; for (let n = 0; n < 6 && this.cede < .7; n++) { const m = clava(plano ? this.v.map(v => v.clone().setZ(0)) : this.v, caps); if (m.hondo < .01) break; const s = Math.min(.7 - this.cede, m.hondo * 1.3 + .01); this.cede += s; this.g.position.x -= dir * s; for (const v of this.v) v.x -= dir * s; } this.g.updateMatrixWorld(true); }
  rebota() { this.act.timeScale = -Math.abs(this.act.timeScale) * 1.6 - .5; this.frena = [.11, .35]; } // el acero devuelve la hoja por donde vino
  yergue(fade) { const [c, a] = this.f.erguido; if (this.nom !== c) this.toca(c, { t: a, vel: .22, fade }); }
  abre() { this.toca(this.f.vencido[0], { t: .05, vel: .9, fade: .14 }); this.vuelta = null; } // el arma se le va y queda vendido
  // una vuelta entera sobre sí mismo que acaba justo cuando el filo llega al cuello
  pirueta() { return this.vuelta === null ? 0 : -2 * Math.PI * (1 - Math.min(1, this.vuelta) ** 1.7); }
  // puntos del muñeco sobre un juego de huesos; la coronilla se inventa si el modelo no la trae
  puntos() { this.pts ??= PUNTOS.map(n => Object.values(this.hueso).find(b => b.name.endsWith(n))); return this.pts.map((b, i) => b ? this.lugar(b) : this.cab.localToWorld(new T.Vector3(0, .2, 0)).setY(this.lugar(this.cab).y + (i === 3 ? .2 : 0))); }
  filoLargo() { const [a, b] = this.v; return [a.clone().lerp(b, -.25), b.clone()]; } // del pomo a la punta
  desploma(dir, dt) {
    const p = this.puntos(), vel = this.previo ? p.map((q, i) => q.clone().sub(this.previo[i]).divideScalar(dt).clampLength(0, 3)) : null, torso = this.trozos.some(t => t.vivo);
    this.muneco = new Muneco(p, { vel, esc: this.f.escala, arma: torso || this.agonia ? null : this.filoLargo(), vivos: torso ? BAJOS : PUNTOS.map((_, i) => i).filter(i => !(this.sin || []).includes(i)) }); this.agonia ? this.muneco.empuja(-dir, 1.1 * this.f.escala, 1.6) : this.muneco.empuja(dir, this.golpeY, torso ? .5 : this.fuerza); /* de rodillas se va de bruces */ this.muneco.viste(Object.values(this.hueso).filter(b => !this.agonia || b !== this.arma).map(b => [b, b])); this.rival = dir;
  }
  paso(dt, L, D, LD) {
    if (this.muneco) { this.muneco.paso(dt, D?.cuerpo.mueve()); this.muneco.posa(); this.g.updateMatrixWorld(true); if (this.agonia) this.tira(); this.x = this.muneco.p[0].x; if (L) L.x = this.x; if (this.muneco.arma) this.v.forEach((v, i) => v.copy(this.muneco.arma[0]).lerp(this.muneco.arma[1], i ? 1 : .2)); for (const t of this.trozos) t.paso(dt, D); this.capa?.paso(dt); this.vaiven?.(dt); return; }
    if (!this.agonia) this.uManos.value = this.uSangre.value; // la mano que tapa la herida se mancha entera
    const f = this.f; if (this.vuelta !== null) this.vuelta += dt / this.dura;
    if (L?.estado === 'abierto' && f.erguido && LD?.golpe === 'giro' && LD.estado === 'anuncio') this.yergue(.25); // el giro va al cuello: que no le pille doblado
    if (L?.estado === 'vencido' || L?.estado === 'abierto') { const [, a, b] = this.nom === f.erguido?.[0] ? f.erguido : f.vencido; if (this.act.time >= b) this.act.timeScale = -.22; else if (this.act.time <= a && this.act.timeScale < 0) this.act.timeScale = .22; } // se tambalea sin caer
    if (this.frena && (this.frena[0] -= dt) <= 0) { this.act.timeScale = this.frena[1]; this.frena = null; }
    if (L) {
      this.tb = Math.max(0, (this.tb || 0) - dt);
      if (L.estado === 'guardia' && !this.tb) { if (L.bloqueando) { if (this.nom !== f.bloqueo) this.recula(-.3); this.toca(f.bloqueo, { loop: true, fade: .1 }); } else if (L.agachado) this.toca(f.agacha, { loop: true, fade: .12 }); else if (Math.abs(L.anda) > .1) this.toca(f.anda, { loop: true, vel: L.anda * L.dir * f.pisa, fade: .14 }); else this.toca(f.idle, { loop: true, fade: .2 }); }
      if (L.estado === 'cruce') this.toca(f.bloqueo, { loop: true, fade: .12 });
      this.x += (L.x - this.x) * (1 - Math.exp(-dt * (L.estado === 'golpeado' ? 14 : 30))); const d = L.estado === 'rodar' ? L.dirRodar : L.dir, meta = d * (Math.PI / 2 - (L.muerto ? 0 : .2)); this.giro = this.giro === null ? meta : this.giro + (meta - this.giro) * (1 - Math.exp(-dt * 13));
    }
    this.empV += (-220 * this.emp - 16 * this.empV) * dt; this.emp += this.empV * dt; this.cede *= Math.exp(-dt * 5); if (L) this.tino.dir = L.dir; this.g.position.z = L?.estado === 'rodar' ? .85 * Math.sin(Math.PI * Math.min(1, L.t / RODAR.total)) : 0; // la voltereta pasa por delante, no por dentro
    const T0 = this.tino, G = L && D && GOLPES[L.golpe]; if (G && L.estado === 'anuncio') { const lejos = Math.abs(LD.x - L.x), va = lejos <= ALCANCE[1] && LD.estado !== 'rodar' && Math.sign(LD.x - L.x) === L.dir; if (va) { this.apunta(L.golpe, L.dir, blanco(L.golpe, D, LD, lejos), lejos); T0.w = Math.max(T0.w, T.MathUtils.smoothstep(L.t / G.anuncio, .25, 1)); } }
    else if (this.barre > 0) { this.barre -= dt; T0.k[0] += dt * 4; } // tras el desvío la hoja aparta la del rival
    else if (!(L && L.estado === 'paso')) T0.w *= Math.exp(-dt * (L?.estado === 'recup' ? 7 : 12));
    this.g.position.x = this.x; this.g.rotation.y = (this.giro ?? 0) + this.pirueta(); this.g.position.y = this.vuelta === null ? 0 : .16 * Math.sin(Math.PI * Math.min(1, this.vuelta)); this.endereza(); this.devuelve(); this.mix.update(dt); this.g.updateMatrixWorld(true); this.tuerce(); this.cubre(dt, L, LD); if (this.agonia) this.sufre(dt); if (this.rie >= 0) this.carcajada(dt);
    this.arma.localToWorld(this.v[0].set(...f.base)); this.arma.localToWorld(this.v[1].set(...f.punta));
    for (const m of this.brillan) m.emissiveIntensity = 2.6 * this.brasa; this.uBrasa.value = this.brasa;
    for (const t of this.trozos) t.paso(dt, D); this.capa?.paso(dt); this.vaiven?.(dt);
    if (L?.muerto && dt > 0 && (!this.agonia || this.agonia.suelta)) { this.espera -= dt; if (this.espera <= 0) this.desploma(-L.dir, dt); else this.previo = this.puntos(); }
  }
  lugar(h, o = new T.Vector3()) { return h.getWorldPosition(o); }
  // separa una zona por el plano que barre la hoja: cada punto guarda su distancia a él, el cuerpo pinta un lado y el trozo el otro
  // shortcut: un solo tajo por muerte, el siguiente borra al anterior; si algún día hay dos seguidos, guardar el máximo de ambos
  corta(zona, dir, bote, tajo) {
    if (zona === 'torso') this.capa?.suelta(); this.g.updateMatrixWorld(true);
    const C = CORTES[zona], busco = n => Object.values(this.hueso).find(b => b.name.endsWith(n)), lejos = n => tajo ? this.lugar(busco(n)).distanceTo(tajo.p) : 0, otra = zona === 'pierna' && lejos('RightLeg') < lejos('LeftLeg'), fila = C.fila.map(n => busco(otra ? n.replace('Left', 'Right') : n)), P = fila.map(h => this.lugar(h));
    // el punto de la fila más cercano al mordisco, dentro del margen
    const L = P.slice(1).map((p, i) => p.distanceTo(P[i])), total = L.reduce((a, b) => a + b, 0); let s = (C.margen[0] + C.margen[1]) / 2 * total; if (tajo) { let m = 9, va = 0; for (let i = 0; i < L.length; i++) { const l = new T.Line3(P[i], P[i + 1]), u = l.closestPointToPointParameter(tajo.p, true), d = l.at(u, new T.Vector3()).distanceTo(tajo.p); if (d < m) { m = d; s = va + u * L[i]; } va += L[i]; } } s = T.MathUtils.clamp(s, C.margen[0] * total, C.margen[1] * total);
    let k = 0; while (k < L.length - 1 && s > L[k]) s -= L[k++]; const eje = P[k + 1].clone().sub(P[k]).normalize(), c = P[k].clone().addScaledVector(eje, s), n = tajo ? tajo.n.clone() : eje.clone().add(new T.Vector3(dir * .25, 0, .15)).normalize(); if (n.dot(eje) < 0) n.negate(); const ang = n.angleTo(eje), tope = { cabeza: .5, pierna: .3 }[zona] || .65; if (ang > tope) n.lerpVectors(eje, n, Math.sin(tope) / Math.sin(ang) * .8).normalize(); // más tumbado que eso, la hoja rajaría a lo largo
    const va = new Set(), gozne = new Set(fila.slice(0, k + 1)); fila[k + 1].traverse(b => va.add(b)); if (zona === 'torso') { va.add(this.arma); for (const b of Object.values(this.hueso)) if (/^(falda|cadena)_/.test(b.name)) gozne.add(b); }
    const v = new T.Vector3(), bordes = [], medido = new Map(), caja = new T.Box3();
    for (const o of this.mallas) {
      const { position: X, skinIndex: J, skinWeight: W, aCorte } = o.geometry.attributes, hs = o.skeleton.bones, tipo = hs.map(b => va.has(b) ? 2 : gozne.has(b) ? (zona === 'pierna' || zona === 'brazo') && b !== fila[k] ? 3 : 1 : 0), f = aCorte.array, real = new Uint8Array(X.count), M = o.matrixWorld;
      for (let i = 0; i < X.count; i++) { let a = 0, g = 0, antes = 0; for (let q = 0; q < 4; q++) { const w = W.getComponent(i, q), z = w && tipo[J.getComponent(i, q)]; if (z === 2) a += w; else if (z) { g += w; if (z === 3) antes += w; } } if (a + g < .5) { f[i] = -.1; continue; } if (!g) { f[i] = .1; continue; } o.applyBoneTransform(i, v.fromBufferAttribute(X, i)).applyMatrix4(M); if (antes > (a + g) / 2 && v.distanceTo(P[k]) > C.r * 1.3 * this.f.escala) { f[i] = -.1; continue; } /* con la rodilla doblada el plano también cruza el muslo: ese no se corta */ const d = v.sub(c).dot(n); real[i] = a > .5 && d < .004 ? 0 : 1; f[i] = a > .5 ? Math.max(d, .004) : d || 1e-5; }
      aCorte.needsUpdate = true; medido.set(o, real);
    }
    for (const m of this.m.children.concat(...this.m.children.map(q => q.children))) { const de = m.geometry?.userData.de; if (de) { const a = m.geometry.attributes.aCorte; de.forEach(([g, i], j) => { a.array[j] = g.attributes.aCorte.array[i]; }); a.needsUpdate = true; } } // la sombra junta lleva su copia
    // el trozo: las mismas mallas y pesos, solo con sus triángulos y con huesos propios
    const p = new T.Group(), copia = new Map(), esq = new Map(), caras = []; p.position.copy(zona === 'cabeza' ? this.lugar(this.cab).add(new T.Vector3(0, .09, 0)) : c);
    for (const o of this.mallas) {
      const g = o.geometry, f = g.attributes.aCorte.array, real = medido.get(o), ix = g.index.array, I = [];
      for (let t = 0, fin = g.userData.cuerpo ?? ix.length; t < fin; t += 3) { const q = [ix[t], ix[t + 1], ix[t + 2]], d = (f[q[0]] > 0) + (f[q[1]] > 0) + (f[q[2]] > 0); if (!d) continue; I.push(...q); if (d < 3) for (let e = 0; e < 3; e++) { const a = q[e], b = q[(e + 1) % 3]; if ((zona === 'cabeza' || (real[a] && real[b])) && f[a] * f[b] < 0 && /* capuchas y barbas van enteras con la cabeza: su agujero no es plano */ bordes.length < 4000) bordes.push([o, a, b, f[a] / (f[a] - f[b])]); } }
      if (!I.length) continue; const s = new T.BufferGeometry(); for (const n of ['position', 'normal', 'uv', 'tangent', 'skinIndex', 'skinWeight', 'aPiel', 'aCorte', 'aCapa', '_peine', '_tono']) if (g.attributes[n]) s.setAttribute(n, g.attributes[n]); s.setIndex(I); caras.push([o, s, I]);
    }
    p.updateMatrixWorld(true); const inv = p.matrixWorld.clone().invert();
    for (const [o, s, I] of caras) {
      if (!esq.has(o.skeleton)) esq.set(o.skeleton, new T.Skeleton(o.skeleton.bones.map(b => { if (!copia.has(b)) { const q = new T.Bone(); q.name = b.name; q.matrixAutoUpdate = false; q.matrix.multiplyMatrices(inv, b.matrixWorld); copia.set(b, q); p.add(q); } return copia.get(b); }), o.skeleton.boneInverses));
      const m = new T.SkinnedMesh(s, o.userData.trozo[0]); m.customDepthMaterial = o.userData.trozo[1]; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; p.add(m); m.bind(esq.get(o.skeleton), o.bindMatrix); m.userData.prestada = true; if (zona !== 'torso') for (let i = 0; i < I.length; i += 7) caja.expandByPoint(o.applyBoneTransform(I[i], v.fromBufferAttribute(o.geometry.attributes.position, I[i])).applyMatrix4(o.matrixWorld));
    }
    this.scene.add(p); p.updateMatrixWorld(true);
    // la carne ocupa justo la sección que ha dejado la hoja
    const w = new T.Vector3(), puntos = bordes.map(([o, a, b, t]) => { const X = o.geometry.attributes.position; o.applyBoneTransform(a, v.fromBufferAttribute(X, a)); o.applyBoneTransform(b, w.fromBufferAttribute(X, b)); return v.lerp(w, t).applyMatrix4(o.matrixWorld).sub(c).clone(); }), r = C.r * this.f.escala;
    const a = munon(r, n, 1, puntos); a.position.copy(c); this.scene.add(a); a.updateMatrixWorld(true); fila[k].attach(a); this.heridas.push({ g: a, eje: n, zona });
    const b = munon(r, n.clone().negate(), .4, puntos); b.position.copy(c); this.scene.add(b); b.updateMatrixWorld(true); copia.get(fila[k]).attach(b); p.userData.munon = b;
    for (const o of this.mallas) o.material = o.userData.corta; this.sin = { cabeza: [3], brazo: k ? [6] : [5, 6], pierna: (otra ? [16, 17] : [12, 13]).concat(k ? [] : otra ? 15 : 11) }[zona] || [];
    const [vel, gir, R] = { cabeza: [[dir * 1.7, 3.2, .7], [3, 1.5, -dir * 9], .125], torso: [[dir * 1.3, 1.2, .25]], brazo: [[dir * 1.2, 2.4, .8], [4, 2, -dir * 8], 0], pierna: [[dir * 1.1, 1.1, .7], [2, 3, -dir * 6], 0] }[zona], V = new T.Vector3(...vel).addScaledVector(n, .5);
    if (zona === 'torso') { const q = this.puntos(), m = new Muneco(q, { vivos: ALTOS, esc: this.f.escala, arma: this.filoLargo(), vel: q.map(x => V.clone().add(new T.Vector3(-dir * (c.y - x.y) * 1.6, 0, 0))) }); m.viste([...copia]); this.trozos.push(new TrozoVivo(p, m, bote)); }
    else { const medio = caja.getSize(new T.Vector3()).multiplyScalar(.5), cen = caja.getCenter(new T.Vector3()); if (zona !== 'cabeza') { const m = new T.Matrix4().makeTranslation(p.position.clone().sub(cen)); p.position.copy(cen); for (const h of p.children) if (h.isBone) h.matrix.premultiply(m); p.updateMatrixWorld(true); } this.trozos.push(new Trozo(p, medio, V, new T.Vector3(...gir), R, bote)); }
    return c;
  }
  // maza: la cabeza no sale volando, desaparece en trozos
  revienta(dir) { const p = this.corta('cabeza', dir), { g } = this.trozos.pop(); suelta(g); return p; }
  entero() { this.devuelve(); Object.assign(this.defensa, { hund: 0, hv: 0, va: false, w: 0, hubo: 0, atras: 0, racha: 0 }); this.agonia = null; this.rie = -1; this.arma.position.copy(this.agarre[0]); this.arma.quaternion.copy(this.agarre[1]); this.emp = this.empV = this.cede = 0; this.capa?.ata(); if (this.muneco) { for (const b of Object.values(this.hueso)) b.matrixWorldAutoUpdate = true; this.g.updateMatrixWorld(true); } this.muneco = this.previo = this.sin = null; for (const o of this.mallas) o.material = o.userData.limpio; for (const g of [...this.trozos.map(t => t.g), ...this.heridas.map(h => h.g)]) suelta(g); this.trozos = []; this.heridas = []; this.uTajo.value.forEach(v => v.set(0, 0, 0, 0)); this.tino.w = 0; this.uSangre.value *= .5; this.uManos.value = this.uSangre.value; this.uFilo.value *= .7; this.vuelta = null; this.g.position.y = 0; this.frena = null; this.tb = this.barre = 0; this.brasa = 1; }
}
