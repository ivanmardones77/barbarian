// El foso: geometría y luz rebotada vienen horneadas de Blender (herramientas/arena.py).
import * as T from '../vendor/three.module.min.js'; import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';
import { RUIDO } from './ruido.glsl.js'; import { sombraLigera, ESLABON } from './sombra.js';
const ESC = 4 * Math.PI; // la escala de arena.py; por pi porque three divide la irradiancia
export const H = 2.1, ZF = -4.2, XL = 5.5, BRASEROS = [[-2.35, -2.55], [2.35, -2.55]];

// cadena con garfio: péndulo que se agita con los golpes
export function cadena(g, hierro, x, y, z, l, k) {
  const o3 = new T.Object3D(), q = new T.Group(), n = l / .118 | 0, im = new T.InstancedMesh(new T.TorusGeometry(.05, .013, ...ESLABON).scale(1, 1.55, 1), hierro, n); for (let i = 0; i < n; i++) { o3.position.set(0, -i * .118, 0); o3.rotation.set(0, i % 2 * Math.PI / 2, 0); o3.updateMatrix(); im.setMatrixAt(i, o3.matrix); } im.frustumCulled = false;
  const f = new T.Mesh(new T.TorusGeometry(.13, .02, 8, 18, Math.PI * 1.35), hierro); f.position.y = -n * .118 - .1; f.rotation.z = Math.PI * .85; q.add(im, f); q.position.set(x, y, z); g.add(q); let a = .05 * (k % 2 ? 1 : -1), v = 0, b = 0, w = 0;
  return { q, paso(t, dt, agita) { v += (-9.8 / l * a - v * .25 + Math.sin(t * .6 + l * 5) * .05 + (Math.random() - .5) * agita * 26) * dt; a += v * dt; w += (-9.8 / l * b - w * .3 + (Math.random() - .5) * agita * 20) * dt; b += w * dt; q.rotation.set(b, 0, a); } };
}
// rastrillos de las puertas por las que entran los luchadores
export function rastrillos(g, hierro) {
  const barra = new T.CylinderGeometry(.03, .03, 2.95, 8), punta = new T.ConeGeometry(.055, .2, 8).rotateX(Math.PI), trav = new T.BoxGeometry(.07, .08, 2.1);
  const e = [], pon = (q, y, z) => e.push(q.clone().translate(0, y, z)); for (let i = 0; i < 9; i++) { const z = -.92 + i * .23; pon(barra, 1.58, z); pon(punta, .06, z); } for (const y of [.55, 1.3, 2.05, 2.7]) pon(trav, y, 0);
  const reja = mergeGeometries(e); // de una pieza: sueltos eran 44 dibujos por cuadro, y otros tantos en cada sombra
  return [-1, 1].map(s => { const p = new T.Mesh(reja, hierro); p.position.x = s * (XL + .34); p.castShadow = true; g.add(p); return p; });
}

export async function creaArena(scene, carga) {
  const g = new T.Group(); scene.add(g);
  const [glb, ...tx] = await Promise.all([carga.glb('arena.glb'), ...['piedra_color', 'piedra_normal', 'piedra_orm', 'losas_color', 'losas_normal', 'losas_orm', 'trono_color', 'trono_normal', 'trono_orm', 'brasero_color', 'brasero_normal', 'brasero_orm', 'estandarte', 'huesos', 'frente'].map(n => carga.tex(`tex/${n}.webp`, /color|estandarte|huesos|frente/.test(n)))]);
  const [pc, pn, po, lc, ln, lo, tc, tn, to, bc, bn, bo, est, hue, fre] = tx, uni = { uT: { value: 0 }, uRefl: { value: null }, uReflOn: { value: 1 }, uRes: { value: new T.Vector2(1, 1) }, uAnimo: { value: 0 }, uFuego: { value: 1 } };
  // el color de vértice es luz horneada, no tinte
  const horneado = (m, extra) => { m.vertexColors = true; m.onBeforeCompile = s => { Object.assign(s.uniforms, uni); s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '').replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\nirradiance+=vColor.rgb*${ESC.toFixed(4)}*uFuego;`).replace('void main() {', 'uniform float uFuego;\nvoid main() {'); extra?.(s); }; m.customProgramCacheKey = () => 'horneado' + (extra ?? ''); return m; }; // sin clave propia, three daría a la cripta el suelo del foso
  const std = o => new T.MeshStandardMaterial(o);
  const M = {
    piedra: horneado(std({ map: pc, normalMap: pn, roughnessMap: po, roughness: 1, normalScale: new T.Vector2(1.1, 1.1) })),
    losas: horneado(std({ color: 0xb4aca4, map: lc, normalMap: ln, roughnessMap: lo, roughness: 1 }), s => {
      s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform sampler2D uRefl;uniform float uReflOn;uniform vec2 uRes;\nvoid main() {').replace('#include <opaque_fragment>', `
        { vec2 uv=gl_FragCoord.xy/uRes; uv.x=1.-uv.x; vec3 nw=inverseTransformDirection(normal,viewMatrix); float mojado=1.-smoothstep(.1,.75,roughnessFactor); float cs=clamp(dot(normalize(vViewPosition),normal),0.,1.); float fr=.03+.97*pow(1.-cs,5.);
          vec3 r=textureLod(uRefl,uv+vec2(-nw.x,nw.z)*mix(.10,.025,mojado),mix(4.2,.6,mojado)).rgb; outgoingLight+=min(r,vec3(6.))*fr*mix(.35,1.6,mojado)*uReflOn; }
        #include <opaque_fragment>`); }),
    trono: horneado(std({ map: tc, normalMap: tn, roughnessMap: to, roughness: 1 })),
    hierro: horneado(std({ color: 0x4a4038, roughness: .5, metalness: .85 })), bronce: horneado(std({ map: bc, normalMap: bn, roughnessMap: bo, metalnessMap: bo, roughness: 1, metalness: 1 })),
    negro: new T.MeshBasicMaterial({ color: 0x010101 }),
  };
  M.fondo = M.piedra;
  const publico = [];
  glb.scene.updateMatrixWorld(true);
  glb.scene.traverse(o => { if (!o.isMesh) return; const q = o.geometry.clone().applyMatrix4(o.matrixWorld); if (o.material.name.startsWith('publico')) { publico.push([+(o.name + o.parent.name).match(/publico(\d)/)[1], o.material.name, q]); return; }
    const m = new T.Mesh(q, M[o.material.name]); m.receiveShadow = true; m.castShadow = ['bronce', 'hierro'].includes(o.material.name); m.name = o.material.name; sombraLigera(m); if (m.name === 'losas') m.layers.set(1); g.add(m); }); // capa 1: el suelo no sale en su propio reflejo

  // ---- público: orcos en la grada, un solo dibujo por pose ----
  const luzGrada = s => { s.uniforms.uT = uni.uT; s.uniforms.uAnimo = uni.uAnimo; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT,uAnimo;').replace('#include <begin_vertex>', `#include <begin_vertex>
    float fa=instanceMatrix[3][0]*7.3+instanceMatrix[3][2]*3.1; transformed.y+=max(0.,sin(uT*(5.+sin(fa)*1.5)+fa))*uAnimo*.22; float al=smoothstep(.9,1.8,position.y); transformed.x+=sin(uT*1.1+fa)*.035*al; transformed.z+=sin(uT*.8+fa*2.)*.03*al+uAnimo*al*.08;`); };
  const mr = std({ color: 0x15110f, roughness: .95 }); mr.onBeforeCompile = luzGrada; // encapuchados en silueta
  const sitios = [[], [], []]; let q = 5; const az = () => (q = Math.imul(q ^ q >>> 15, 2246822519) + 0x6D2B79F5 | 0, (q >>> 0) / 4294967296);
  for (const s of [-1, 1]) for (let f = 0; f < 3; f++) for (let x = 2.65 + (f % 2) * .4; x < 7.3; x += .78 + az() * .22) if (az() > .1) sitios[az() * 3 | 0].push([s * x, H + .02 + f * .16, ZF - .75 - f * .85, -s * .25 + (az() - .5) * .5, .84 + az() * .14]);
  const o3 = new T.Object3D();
  for (const [k, n, q] of publico) { const im = new T.InstancedMesh(q, mr, sitios[k].length); sitios[k].forEach(([x, y, z, r, e], i) => { o3.position.set(x, y, z); o3.rotation.y = r; o3.scale.setScalar(e); o3.updateMatrix(); im.setMatrixAt(i, o3.matrix); }); im.frustumCulled = false; g.add(im); }

  // ---- telas con viento ----
  const tela = std({ map: est, alphaTest: .4, side: T.DoubleSide, roughness: .95, emissiveMap: est, emissive: 0x3a1a10 });
  tela.onBeforeCompile = s => { s.uniforms.uT = uni.uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
    { float c=1.-uv.y, f=uT*1.3+modelMatrix[3][0]*2.; transformed.z+=c*c*(sin(f-c*3.+uv.x*2.)*.16+sin(f*2.3-c*7.)*.05); transformed.x+=c*c*sin(f*.7-c*2.)*.05; }`); };
  for (const [x, y, z, a, caida = 0] of [[-2.95, 1.98, ZF + .1, 1], [2.95, 1.98, ZF + .1, 1], [-5.25, 1.98, ZF + .1, .9], [5.0, 1.75, ZF + .1, 1, .62], [-2.35, 4.7, -7.25, 1.5], [2.35, 4.7, -7.25, 1.5]]) { const m = new T.Mesh(new T.PlaneGeometry(1.1 * a, 1.4 * a, 10, 18), tela); m.position.set(x, y - .55 * a, z); m.rotation.z = caida; g.add(m); } // el de la derecha cuelga de una sola esquina
  const mh = std({ map: hue, alphaTest: .45, roughness: 1, emissiveMap: hue, emissive: 0x2a1408 });
  for (const [x, z, e, r] of [[-3.25, -3.55, 1.15, .1], [3.3, -3.6, 1, -.15], [-4.7, -2.6, .9, .4], [4.85, -2.4, 1.05, -.45]]) { const m = new T.Mesh(new T.PlaneGeometry(e, e * .475), mh); m.position.set(x, e * .19, z); m.rotation.set(-.12, r, 0); g.add(m); }

  // ---- cadenas con garfio: péndulo que se agita con los golpes ----
  const hierro = std({ color: 0x5a4c42, roughness: .45, metalness: .9 }), cadenas = [[-1.35, 5.4, -3.0, 2.5], [1.6, 5.2, -3.3, 1.75], [.45, 5.6, -3.6, 1.6], [-3.7, 5.0, -2.2, 2.0], [3.95, 5.1, -1.9, 2.3]].map((d, k) => cadena(g, hierro, ...d, k)), puertas = rastrillos(g, hierro);

  // ---- luces vivas ----
  const luna = new T.SpotLight(0xb4ccff, 1050, 16, .3, .75, 2); luna.position.set(1.4, 9.2, 2.6); luna.target.position.set(0, 0, -.15); luna.castShadow = true; luna.shadow.mapSize.set(2048, 2048); luna.shadow.camera.near = 4; luna.shadow.camera.far = 12; luna.shadow.bias = -.0004; luna.shadow.normalBias = .02; luna.shadow.radius = 3;
  const relleno = new T.DirectionalLight(0xffc49a, 1.25); relleno.position.set(-1.5, 2.2, 6);
  const fuegos = BRASEROS.map(([x, z]) => { const l = new T.SpotLight(0xff8a35, 95, 13, 1.25, .6, 1.75); l.position.set(x, 1.95, z); l.target.position.set(x * .15, .4, 1.6); l.shadow.mapSize.set(1024, 1024); l.shadow.camera.near = .7; l.shadow.camera.far = 11; l.shadow.bias = -.001; l.shadow.normalBias = .03; l.shadow.radius = 4; scene.add(l, l.target); return l; });
  scene.add(luna, luna.target, relleno);
  const contra = [-1, 1].map(() => { const l = new T.PointLight(0xff7a30, 26, 6.5, 1.6); scene.add(l); return l; }); // contraluz del público

  // ---- haz de luna ----
  const haz = new T.Mesh(new T.CylinderGeometry(.35, 2.5, 9.4, 40, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { uT: uni.uT, uC: { value: new T.Color(.42, .58, 1) } }, vertexShader: `varying vec2 vUv;varying vec3 vN,vV;void main(){vUv=uv;vec4 p=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-p.xyz;gl_Position=projectionMatrix*p;}`, fragmentShader: `${RUIDO}uniform float uT;uniform vec3 uC;varying vec2 vUv;varying vec3 vN,vV;void main(){float b=pow(abs(dot(normalize(vN),normalize(vV))),2.2);float n=.45+.75*fbm(vec2(vUv.x*9.,vUv.y*2.5-uT*.05));float f=smoothstep(0.,.3,vUv.y)*(.35+.65*vUv.y);gl_FragColor=vec4(uC*b*n*f*.075,1.);}` }));
  haz.position.set(.75, 4.65, 1.0); haz.rotation.set(.27, 0, -.15); haz.layers.set(1); g.add(haz);
  const haz2 = new T.Mesh(new T.CylinderGeometry(.3, 1.5, 6, 32, 1, true), haz.material); haz2.position.set(.5, H + 3.1, ZF - 4.4); haz2.rotation.set(-.12, 0, -.17); haz2.layers.set(1); g.add(haz2); // sobre el trono vacío
  // ---- rocas y cadena en primer plano: cuelgan de la cámara, solo en horizontal y nunca en el centro ----
  const frente = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: fre, transparent: true, depthWrite: false, depthTest: false, fog: false })); frente.renderOrder = 20; frente.layers.set(1);
  // ---- niebla baja en capas ----
  const mn = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: uni.uT }, vertexShader: `varying vec2 vUv;varying vec3 vP;void main(){vUv=uv;vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`, fragmentShader: `${RUIDO}uniform float uT;varying vec2 vUv;varying vec3 vP;void main(){float n=fbm(vec2(vP.x*.55+uT*.06+vP.z,vP.y*1.1-uT*.02+vP.z*2.));float a=smoothstep(.38,.85,n)*smoothstep(0.,.12,vUv.y)*smoothstep(1.,.15,vUv.y)*smoothstep(0.,.15,vUv.x)*smoothstep(1.,.85,vUv.x);vec3 c=mix(vec3(.05,.065,.1),vec3(.30,.13,.05),smoothstep(1.2,3.6,abs(vP.x)));gl_FragColor=vec4(c,a*.5);}` });
  for (const [z, y, al] of [[-3.7, .7, 1.7], [-1.7, .45, 1.2], [1.6, .28, .8], [-6.9, 3.2, 2.6]]) { const m = new T.Mesh(new T.PlaneGeometry(16, al), mn); m.position.set(0, y, z); m.layers.set(1); g.add(m); }

  let agita = 0;
  return {
    g, uni, frente, fuegos, puertas, horneado, std, tx: { pc, pn, po, lc, ln, lo }, hazMat: haz.material, luces: { luna, relleno, fuegos, contra }, niebla: [0x0b0a0d, .03], pavesas: 900, gente: 1, son: 'foso', foco: 0xffb27a,
    // las luces son las mismas en todos los escenarios, solo cambian de sitio y color: si cambiara su número habría que recompilar todos los materiales
    monta() { frente.material.color.setScalar(2.2); luna.color.set(0xb4ccff); luna.intensity = 1050; luna.position.set(1.4, 9.2, 2.6); relleno.color.set(0xffc49a); relleno.intensity = 1.25; relleno.position.set(-1.5, 2.2, 6); fuegos.forEach((l, i) => { const [x, z] = BRASEROS[i]; l.color.set(0xff8a35); l.position.set(x, 1.95, z); l.target.position.set(x * .15, .4, 1.6); }); contra.forEach((l, i) => { l.color.set(0xff7a30); l.intensity = 26; l.position.set((i * 2 - 1) * 4.7, H + 2.1, ZF - 3.0); }); },
    agita: f => { agita = Math.max(agita, f); },
    paso(t, dt) {
      uni.uT.value = t; let suma = 0;
      fuegos.forEach((l, i) => { const f = .9 + .1 * Math.sin(t * 9.7 + i * 2.1) + .07 * Math.sin(t * 23.3 + i * 4) + .05 * Math.sin(t * 41 + i); l.intensity = 95 * f; suma += f; }); uni.uFuego.value = .82 + .1 * suma;
      uni.uAnimo.value += (0 - uni.uAnimo.value) * Math.min(1, dt * .55);
      for (const c of cadenas) c.paso(t, dt, agita); agita *= Math.exp(-dt * 5);
    },
  };
}
