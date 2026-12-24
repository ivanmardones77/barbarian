// Personaje en pantalla: animación por tramos, filo, corte de cabeza.
import * as T from '../vendor/three.module.min.js';
// pega = segundo del clip en que el filo cruza al rival (medido con herramientas/mide_golpes.py)
export const FICHAS = {
  barbaro: { glb: 'barbaro.glb', escala: .92, estela: 0xbfd4ff, punta: [0, 1.19, 0], base: [0, .12, 0], lava: false,
    golpes: { alto: ['mandoble_slash', .22, .67], medio: ['mandoble_slash (3)', .52, .97], bajo: ['mandoble_slash (5)', .14, .53] }, patada: ['mandoble_kick', .32, .70],
    idle: 'mandoble_idle', anda: 'mandoble_walk', bloqueo: 'mandoble_blocking', bloqueado: ['mandoble_impact', 1.9], agacha: 'mandoble_crouching', rueda: 'libre_falling to roll',
    dano: { alto: ['mandoble_impact (3)', 1.5], medio: ['mandoble_impact', 1.3], bajo: ['mandoble_impact (4)', 1.1] }, muere: ['mandoble_death (2)', 'mandoble_death'], gana: 'gesto_being cocky', reta: 'mandoble_power up', especial: 'mandoble_high spin attack' },
  orco: { glb: 'orco.glb', escala: .88, estela: 0xff7a35, punta: [.05, 1.19, 0], base: [0, .55, 0], lava: true,
    golpes: { alto: ['hacha_melee attack backhand', .62, 1.07], medio: ['hacha_melee attack downward', .45, .88], bajo: ['hacha_melee attack 360 low', .55, 1.03] }, patada: ['hacha_melee attack kick ver. 1', .3, .66],
    idle: 'hacha_idle', anda: 'hacha_walk forward', bloqueo: 'hacha_block idle', bloqueado: ['hacha_block react large', 1.7], agacha: 'hacha_crouch idle', rueda: 'libre_falling to roll',
    dano: { alto: ['hacha_react large from left', 1.3], medio: ['hacha_react large gut', 1.5], bajo: ['hacha_react large from right', 1.6] }, muere: ['bestia_dying', 'bestia_dying'], gana: 'hacha_taunt chest thump', reta: 'hacha_taunt battlecry', especial: 'bestia_roaring' },
};
const SANGRE = new T.MeshStandardMaterial({ color: 0x3a0503, roughness: .22 }), ICOR = new T.MeshStandardMaterial({ color: 0x1a0502, emissive: 0xff4a10, emissiveIntensity: 3, roughness: .4 });

export class Actor {
  constructor(ficha, gltf, scene) {
    this.f = ficha; this.scene = scene; this.g = new T.Group(); this.m = gltf.scene; this.m.scale.setScalar(ficha.escala); this.g.add(this.m); scene.add(this.g);
    this.uCorte = { value: 0 }; this.uBrasa = { value: 1 }; this.mallas = []; this.hueso = {}; this.m.traverse(o => { if (o.isBone) this.hueso[o.name] = o; if (o.isSkinnedMesh) this.mallas.push(o); });
    const cab = Object.values(this.hueso).find(b => /Head$/.test(b.name)), hijos = new Set(); cab.traverse(b => hijos.add(b)); this.cab = cab; this.cuello = cab.parent; this.caderas = Object.values(this.hueso).find(b => /Hips$/.test(b.name)); this.pecho = Object.values(this.hueso).find(b => /Spine2$/.test(b.name)); this.arma = this.hueso.Espada; this.pies = Object.values(this.hueso).filter(b => /ToeBase$/.test(b.name));
    this.mats = [];
    for (const o of this.mallas) {
      o.castShadow = o.receiveShadow = true; o.frustumCulled = false; const { skinIndex: J, skinWeight: W, position: P } = o.geometry.attributes, a = new Float32Array(P.count), es = o.skeleton.bones.map(b => hijos.has(b));
      for (let i = 0; i < P.count; i++) for (let k = 0; k < 4; k++) if (es[J.getComponent(i, k)]) a[i] += W.getComponent(i, k);
      o.geometry.setAttribute('aCab', new T.BufferAttribute(a, 1)); o.userData.cabeza = a.some(v => v > .5); const limpio = o.material.clone();
      const piel = ficha.lava && o.material.emissiveMap; if (piel) for (const m of [o.material, limpio]) m.roughness = 1.45;
      // el mapa de brillo solo trae parte de las grietas: el resto sale del naranja de la textura de color
      const lava = s => { if (!piel) return; s.uniforms.uBrasa = this.uBrasa; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uBrasa;\nvoid main() {').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{float g=smoothstep(.07,.4,diffuseColor.r-diffuseColor.b);totalEmissiveRadiance+=vec3(1.,.24,.035)*(g*g*2.6+g*.35)*uBrasa;}'); };
      limpio.onBeforeCompile = lava;
      const parche = s => { lava(s); s.uniforms.uCorte = this.uCorte; s.vertexShader = s.vertexShader.replace('void main() {', 'attribute float aCab;varying float vCab;\nvoid main() {vCab=aCab;'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uCorte;varying float vCab;\nvoid main() {if(uCorte>.5&&vCab>.5)discard;'); };
      o.userData.limpio = limpio; o.material.onBeforeCompile = parche; const md = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); md.onBeforeCompile = parche; o.customDepthMaterial = md; this.mats.push(o.material, limpio);
      for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap']) if (o.material[k]) o.material[k].anisotropy = 8;
    }
    this.brillan = this.mats.filter(m => m.emissiveMap);
    this.mix = new T.AnimationMixer(this.m); this.ac = {};
    const golpea = new Set([...Object.values(ficha.golpes), ficha.patada].map(c => c[0]));
    for (const c of gltf.animations) {
      const t = c.tracks.find(t => /Hips\.position$/.test(t.name));
      if (t) { const v = t.values, n = v.length / 3, z0 = v[2], fin = v[v.length - 1] - z0; for (let i = 0; i < n; i++) { const k = i * 3 + 2; if (c.name === ficha.rueda) v[k] = z0; else if (golpea.has(c.name)) v[k] = z0 + (v[k] - z0) * .55; else if (!ficha.muere.includes(c.name)) v[k] -= fin * i / (n - 1); } }
      this.ac[c.name] = this.mix.clipAction(c);
    }
    this.x = 0; this.giro = null; this.cabezaSuelta = null; this.tapon = null; this.v = [new T.Vector3(), new T.Vector3()]; this.brasa = 1; this.toca(ficha.idle, { loop: true, fade: 0 });
  }
  toca(n, { t = 0, vel = 1, loop = false, fade = .16, sigue = false } = {}) {
    const a = this.ac[n]; if (!a) throw Error('falta el clip ' + n);
    if (loop && this.act === a) { a.timeScale = vel; return; }
    if (sigue && this.act === a) { a.timeScale = vel; return; }
    const p = this.act; a.reset(); a.setLoop(loop ? T.LoopRepeat : T.LoopOnce, Infinity); a.clampWhenFinished = !loop; a.time = t; a.timeScale = vel; a.play(); this.act = a; this.nom = n;
    if (p && p !== a && fade) { a.enabled = true; a.setEffectiveWeight(1); p.crossFadeTo(a, fade, false); } else if (p && p !== a) p.stop();
  }
  suceso(e, G, P) { // traduce las reglas a movimiento: el filo llega cuando la regla dice que pega
    const f = this.f;
    if (e.tipo === 'aviso') { const [c, ini] = f.golpes[e.golpe], pre = Math.min(.32, ini); this.toca(c, { t: ini - pre, vel: pre / e.dur, fade: .12 }); }
    else if (e.tipo === 'ataque') { const [c, ini, pega] = f.golpes[e.golpe]; this.toca(c, { t: ini, vel: (pega - ini) / G[e.golpe].anuncio, fade: .07, sigue: this.nom === c && this.act.time < pega && Math.abs(this.act.time - ini) < .12 }); }
    else if (e.tipo === 'corte') { this.act.time = f.golpes[e.golpe][2]; this.act.timeScale = .62 / (G[e.golpe].paso + G[e.golpe].recup); }
    else if (e.tipo === 'patea') { const [c, ini, pega] = f.patada; this.toca(c, { t: ini, vel: (pega - ini) / P.contacto, fade: .05 }); this.frena = [P.contacto, .55 / (P.total - P.contacto)]; }
    else if (e.tipo === 'rodar') this.toca(f.rueda, { t: .2, vel: 1.55 / .9, fade: .08 });
    else if (e.tipo === 'impacto') { const [c, v] = f.dano[e.golpe]; this.toca(c, { vel: v, fade: .05 }); }
    else if (e.tipo === 'patada') { const [c, v] = f.dano.medio; this.toca(c, { vel: v, fade: .05 }); }
    else if (e.tipo === 'bloqueo') { const [c, v] = f.bloqueado; this.toca(c, { t: .05, vel: v, fade: .04 }); this.tb = .28; }
    else if (e.tipo === 'muerte') this.toca(f.muere[0], { vel: 1.15, fade: .08 });
    else if (e.tipo === 'decapita') { this.toca(f.muere[1], { vel: 1, fade: .1 }); }
  }
  paso(dt, L, dtReal) {
    const f = this.f;
    if (this.frena && (this.frena[0] -= dt) <= 0) { this.act.timeScale = this.frena[1]; this.frena = null; }
    if (L) {
      this.tb = Math.max(0, (this.tb || 0) - dt);
      if (L.estado === 'guardia' && !this.tb) { if (L.bloqueando) this.toca(f.bloqueo, { loop: true, fade: .09 }); else if (L.agachado) this.toca(f.agacha, { loop: true, fade: .12 }); else if (Math.abs(L.anda) > .1) this.toca(f.anda, { loop: true, vel: L.anda * L.dir * (f.lava ? 1.05 : .78), fade: .14 }); else this.toca(f.idle, { loop: true, fade: .2 }); }
      this.x += (L.x - this.x) * (1 - Math.exp(-dt * (L.estado === 'golpeado' ? 14 : 30))); const d = L.estado === 'rodar' ? L.dirRodar : L.dir, meta = d * (Math.PI / 2 - (L.muerto ? 0 : .2)); this.giro = this.giro === null ? meta : this.giro + (meta - this.giro) * (1 - Math.exp(-dt * 13));
    }
    this.g.position.x = this.x; this.g.rotation.y = this.giro ?? 0; this.mix.update(dt); this.g.updateMatrixWorld(true);
    this.arma.localToWorld(this.v[0].set(...f.base)); this.arma.localToWorld(this.v[1].set(...f.punta));
    for (const m of this.brillan) m.emissiveIntensity = 2.6 * this.brasa; this.uBrasa.value = this.brasa;
    if (this.cabezaSuelta) this.ruedaCabeza(dt);
  }
  lugar(h, o = new T.Vector3()) { return h.getWorldPosition(o); }
  decapita(dir) {
    const c = this.lugar(this.cab), q = new T.Quaternion(), v = new T.Vector3(), n = new T.Vector3(), grupo = new T.Group(); let r = 0; this.g.updateMatrixWorld(true);
    const rot = new T.Matrix3().setFromMatrix4(new T.Matrix4().multiplyMatrices(this.cab.matrixWorld, this.mallas[0].skeleton.boneInverses[this.mallas[0].skeleton.bones.indexOf(this.cab)]));
    for (const o of this.mallas) { if (!o.userData.cabeza) continue; const g = o.geometry, a = g.attributes.aCab.array, ix = g.index.array, mp = new Map(), I = [], P = [], N = [], U = [];
      for (let k = 0; k < ix.length; k += 3) { if (a[ix[k]] <= .5 || a[ix[k + 1]] <= .5 || a[ix[k + 2]] <= .5) continue; for (let e = 0; e < 3; e++) { const i = ix[k + e]; if (!mp.has(i)) { mp.set(i, P.length / 3); v.fromBufferAttribute(g.attributes.position, i); o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld).sub(c); P.push(v.x, v.y, v.z); n.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(rot).normalize(); N.push(n.x, n.y, n.z); U.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i)); } I.push(mp.get(i)); } }
      if (!I.length) continue; const s = new T.BufferGeometry(); s.setAttribute('position', new T.Float32BufferAttribute(P, 3)); s.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); s.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); s.setIndex(I); const m = new T.Mesh(s, o.userData.limpio); m.castShadow = true; grupo.add(m); }
    const carne = this.f.lava ? ICOR : SANGRE, t1 = new T.Mesh(new T.SphereGeometry(.068, 14, 10), carne); t1.scale.y = .6; grupo.add(t1);
    const eje = new T.Group(); grupo.position.y = -.09; eje.add(grupo); eje.position.copy(c).y += .09; this.scene.add(eje); this.uCorte.value = 1; // gira alrededor del centro de la cabeza
    this.tapon = new T.Mesh(new T.SphereGeometry(.072, 14, 10), carne); const e = 1 / this.cab.getWorldScale(v).x; this.tapon.scale.set(e, e * .55, e); this.tapon.position.copy(this.cab.position); this.cuello.add(this.tapon);
    this.cabezaSuelta = { g: eje, v: new T.Vector3(dir * 1.9, 3.5, .75), w: new T.Vector3(3, 1.5, -dir * 9), q }; return c;
  }
  ruedaCabeza(dt) {
    const h = this.cabezaSuelta, p = h.g.position, R = .125; h.v.y -= 9.8 * dt; p.addScaledVector(h.v, dt);
    if (p.y < R) { p.y = R; if (h.v.y < -1.2) this.bote?.(p, -h.v.y); h.v.y = Math.abs(h.v.y) > .5 ? -h.v.y * .38 : 0; h.v.x *= .72; h.v.z *= .72; h.w.set(h.v.z / R, h.w.y * .6, -h.v.x / R); }
    if (p.y <= R + .001) { const k = Math.exp(-dt * 1.9); h.v.x *= k; h.v.z *= k; h.w.set(h.v.z / R, h.w.y * k, -h.v.x / R); } if (Math.abs(p.x) > 5.1) h.v.x *= -.4, p.x = Math.sign(p.x) * 5.1; if (p.z > 2.2) p.z = 2.2;
    const l = h.w.length(); if (l > .02) h.g.quaternion.premultiply(h.q.setFromAxisAngle(this.v[0].clone().copy(h.w).divideScalar(l), l * dt));
  }
  entero() { this.uCorte.value = 0; if (this.cabezaSuelta) { this.scene.remove(this.cabezaSuelta.g); this.cabezaSuelta.g.traverse(o => o.geometry?.dispose()); this.cabezaSuelta = null; } this.tapon?.removeFromParent(); this.tapon = null; this.frena = null; this.tb = 0; this.brasa = 1; }
}
