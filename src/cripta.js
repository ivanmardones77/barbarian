// La cripta inundada: segundo escenario. Geometría y luz horneadas en Blender (herramientas/cripta.py); comparte texturas, luces y suelo reflectante con el foso.
import * as T from '../vendor/three.module.min.js';
import { RUIDO } from './ruido.glsl.js'; import { cadena, rastrillos } from './arena.js'; import { ESLABON } from './sombra.js'; import { audio } from './audio.js';
const ZF = -5, ARCOS = [-4.55, -1.75, 4.6], ANT = [1.4, 2.35, ZF + 1.0]; // las mismas cifras que cripta.py

export async function creaCripta(scene, carga, foso) {
  const { uni, horneado, std, tx, luces, frente } = foso, g = new T.Group(); g.visible = false; scene.add(g);
  const pieza = async (n, o, mapas = ['color', 'normal', 'orm']) => { const [c, nm, orm = null] = await Promise.all(mapas.map(k => carga.tex(`tex/${n}_${k}.webp`, k === 'color'))); return horneado(std({ map: c, normalMap: nm, roughnessMap: orm, metalnessMap: orm, roughness: 1, ...o })); };
  const [glb, ver, campana, gargola, columna, sarcofago, antorcha] = await Promise.all([carga.glb('cripta.glb'), carga.tex('tex/verja.webp', true), pieza('campana', { metalness: .8 }), pieza('gargola', { metalness: 0, roughness: .62, color: new T.Color(1.7, 1.75, 1.65) }, ['color', 'normal']), pieza('columna', { metalness: 0, roughness: 1, envMapIntensity: .4 }, ['color', 'normal']), pieza('sarcofago', { metalness: 0, roughness: .7, color: new T.Color(1.6, 1.6, 1.5) }, ['color', 'normal']), pieza('antorcha', { metalness: .8, color: new T.Color(2, 1.9, 1.8) })]); ver.flipY = true; ver.repeat.set(.8, 1); ver.offset.set(.1, 0); // sin los márgenes del dibujo, los postes tocan el arco
  const agua = s => { // el agua somera llena lo hondo entre losas: allí la piedra se oscurece, se alisa y ondula
    s.uniforms.uT = uni.uT; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `${RUIDO}varying vec3 vW;uniform float uT;uniform sampler2D uRefl;uniform float uReflOn;uniform vec2 uRes;float hondo;\nvoid main() {`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n{float n=fbm(vW.xz*vec2(.55,.8)+3.7)*.75+fbm(vW.xz*2.3)*.25;hondo=smoothstep(.27,.43,n+(.25-dot(diffuseColor.rgb,vec3(.33)))*.25);diffuseColor.rgb*=mix(vec3(.42,.5,.47),vec3(.12,.17,.16),hondo);roughnessFactor=mix(roughnessFactor*.5,.05,hondo);}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{vec2 q=vW.xz*7.;float e=.12,a=fbm(q+uT*.35),b=fbm(q+vec2(e,0.)+uT*.35),c=fbm(q+vec2(0.,e)+uT*.35);vec3 o=normalize(vec3((a-b)*.55,1.,(a-c)*.55));normal=normalize(mix(normal,(viewMatrix*vec4(o,0.)).xyz,hondo));}`)
      .replace('#include <opaque_fragment>', `{vec2 uv=gl_FragCoord.xy/uRes;uv.x=1.-uv.x;vec3 nw=inverseTransformDirection(normal,viewMatrix);float cs=clamp(dot(normalize(vViewPosition),normal),0.,1.),fr=.05+.95*pow(1.-cs,4.);vec3 r=textureLod(uRefl,uv+vec2(-nw.x,nw.z)*mix(.10,.07,hondo),mix(3.4,.5,hondo)).rgb;outgoingLight+=min(r,vec3(6.))*fr*mix(.6,2.1,hondo)*uReflOn;}\n#include <opaque_fragment>`); };
  const M = { piedra: horneado(std({ color: 0xa9b8ae, map: tx.pc, normalMap: tx.pn, roughnessMap: tx.po, roughness: .82, normalScale: new T.Vector2(1.1, 1.1) })), losas: horneado(std({ map: tx.lc, normalMap: tx.ln, roughnessMap: tx.lo, roughness: 1 }), agua), hierro: std({ color: 0x4a4038, roughness: .5, metalness: .85 }), campana, gargola, columna, sarcofago, antorcha, negro: new T.MeshBasicMaterial({ color: 0x010101 }) };
  glb.scene.updateMatrixWorld(true);
  glb.scene.traverse(o => { if (!o.isMesh) return; const m = new T.Mesh(o.geometry.clone().applyMatrix4(o.matrixWorld), M[o.material.name]); m.receiveShadow = true; if (o.material.name === 'losas') m.layers.set(1); g.add(m); });

  // ---- verjas y la claridad verdosa que hay detrás ----
  const mv = std({ map: ver, alphaTest: .5, side: T.DoubleSide, roughness: .55, metalness: .5, color: 0x9aa39c }), claro = new T.ShaderMaterial({ uniforms: { uT: uni.uT, uK: { value: 1 } }, vertexShader: `varying vec2 vUv;varying float vS;void main(){vUv=uv;vS=modelMatrix[3][0];gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `${RUIDO}uniform float uT;varying vec2 vUv;varying float vS;void main(){vec2 p=(vUv-vec2(.5,.5))*vec2(1.5,1.15);float n=fbm(vUv*vec2(2.6,1.7)+vec2(vS+uT*.03,-uT*.05)),m=fbm(vec2(vUv.x*9.+vS,vUv.y*1.2));float l=exp(-dot(p,p)*3.6)*(.35+1.1*n);l*=.7+.6*smoothstep(.42,.62,m);vec3 c=mix(vec3(.02,.30,.27),vec3(.42,1.,.88),smoothstep(.25,.9,l));gl_FragColor=vec4(c*l*1.35,1.);}` });
  for (const x of ARCOS) { const v = new T.Mesh(new T.PlaneGeometry(2.06, 3.12), mv), f = new T.Mesh(new T.PlaneGeometry(2.5, 3.4), claro); v.position.set(x, 1.6, ZF - .06); f.position.set(x, 1.6, ZF - 1.62); g.add(v, f); }
  for (const x of [-6, -3.15, -.35, 4.6]) { const f = new T.Mesh(new T.PlaneGeometry(2, 3), claro); f.position.set(x, 6, ZF - 3.6); g.add(f); }
  const puertas = rastrillos(g, M.hierro);
  for (const s of [-1, 1]) { const f = new T.Mesh(new T.PlaneGeometry(2.8, 3.1), claro); f.position.set(s * 8.2, 1.5, 0); f.rotation.y = -s * Math.PI / 2; g.add(f); }

  // ---- cadenas: unas cuelgan y otras van de pilar a pilar ----
  const hc = std({ color: 0x4c4a44, roughness: .45, metalness: .9 }), cadenas = [[-3.3, 6.4, -3.4, 3.0], [-.9, 6.2, -3.0, 2.0], [.35, 6.6, -2.6, 3.1], [2.35, 6.3, -3.2, 2.3], [4.3, 6.2, -2.7, 2.9]].map((d, k) => cadena(g, hc, ...d, k)), o = new T.Object3D(), esl = new T.TorusGeometry(.05, .013, ...ESLABON).scale(1, 1.55, 1);
  const comba = (a, b, c) => { const L = Math.ceil(a.distanceTo(b) * (1 + c * .35) / .118), im = new T.InstancedMesh(esl, hc, L), p = i => a.clone().lerp(b, i / L).add(new T.Vector3(0, -4 * c * (i / L) * (1 - i / L), 0)); for (let i = 0; i < L; i++) { o.position.copy(p(i + .5)); o.up.set(0, 0, 1); o.lookAt(p(i + 1)); o.rotateX(Math.PI / 2); o.rotateY(i % 2 * Math.PI / 2); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.frustumCulled = false; g.add(im); };
  comba(new T.Vector3(-.35, 3.75, ZF + .55), new T.Vector3(1.0, 3.5, ZF + .85), .55); comba(new T.Vector3(1.8, 3.5, ZF + .85), new T.Vector3(3.1, 3.75, ZF + .55), .6); comba(new T.Vector3(-3.15, 3.75, ZF + .55), new T.Vector3(-.35, 3.75, ZF + .55), .8);

  // ---- llama de la antorcha y su resplandor en la niebla ----
  g.add(foso.llama(ANT[0], ANT[1] - .06, ANT[2], .42, .62), foso.llama(ANT[0] + .03, ANT[1] - .04, ANT[2] + .05, .26, .42));
  // ---- niebla sobre el agua, más densa hacia el fondo ----
  const mn = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: uni.uT }, vertexShader: `varying vec2 vUv;varying vec3 vP;void main(){vUv=uv;vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`, fragmentShader: `${RUIDO}uniform float uT;varying vec2 vUv;varying vec3 vP;void main(){float n=fbm(vec2(vP.x*.42+uT*.05+vP.z,vP.y*.9-uT*.03+vP.z*2.));float a=smoothstep(.34,.8,n)*smoothstep(0.,.1,vUv.y)*smoothstep(1.,.1,vUv.y)*smoothstep(0.,.12,vUv.x)*smoothstep(1.,.88,vUv.x);float f=exp(-pow(length((vP.xy-vec2(${ANT[0]},2.2))*vec2(1.,.8)),2.)*.35);gl_FragColor=vec4(mix(vec3(.07,.17,.16),vec3(.42,.19,.06),f*.8),a*.62);}` });
  for (const [z, y, al] of [[-4.5, 1.0, 2.6], [-3.1, .7, 1.8], [-1.6, .42, 1.1], [1.7, .26, .7], [-6.2, 5.6, 3]]) { const m = new T.Mesh(new T.PlaneGeometry(16, al), mn); m.position.set(0, y, z); m.layers.set(1); g.add(m); }
  const haz = new T.Mesh(new T.CylinderGeometry(.3, 2.3, 9.4, 40, 1, true), foso.hazMat.clone()); haz.material.uniforms = { uT: uni.uT, uC: { value: new T.Color(.2, .55, .55) } }; haz.position.set(-.7, 4.65, 1.0); haz.rotation.set(.27, 0, .15); haz.layers.set(1); g.add(haz);

  let agita = 0;
  return { ...foso, g, puertas, agita: f => { agita = Math.max(agita, f); }, niebla: [0x061010, .042], pavesas: 150, gente: 0, son: 'cripta', foco: 0xbfe8dc,
    monta() { const { luna, relleno, fuegos: [a, b], contra } = luces; frente.material.color.set(0x8fc0b4).multiplyScalar(1.5);
      luna.color.set(0x9fe0e6); luna.intensity = 820; luna.position.set(-1.5, 9.2, 2.6); relleno.color.set(0xa8d8cc); relleno.intensity = 2.8; relleno.position.set(1.5, 2.2, 6);
      a.color.set(0x4fe0c4); a.position.set(-3.6, 2.6, -4.0); a.target.position.set(-.2, .7, 1.4); b.color.set(0xff8a35); b.position.set(ANT[0] + .1, 2.5, ANT[2] + .35); b.target.position.set(.4, .5, 1.6);
      contra.forEach((l, i) => { l.color.set(0x38d8b8); l.intensity = 20; l.position.set(i ? 4.6 : -4.5, 1.9, ZF + .7); }); },
    paso(t, dt) { uni.uT.value = t; const f = .86 + .1 * Math.sin(t * 9.7) + .08 * Math.sin(t * 23.3 + 4) + .06 * Math.sin(t * 41 + 1); luces.fuegos[0].intensity = 70 * (.94 + .06 * Math.sin(t * .7)); luces.fuegos[1].intensity = 85 * f; uni.uFuego.value = .97 + .03 * f; uni.uAnimo.value *= .9; if (Math.random() < dt * .7) audio.suena('gota', .05 + Math.random() * .08, { x: Math.random() * 8 - 4, tono: .8 + Math.random() * .5, eco: 1 }); for (const c of cadenas) c.paso(t, dt, agita); agita *= Math.exp(-dt * 5); } };
}
