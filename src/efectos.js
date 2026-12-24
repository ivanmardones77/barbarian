// Fuego, chispas, sangre, estelas y ceniza.
import * as T from '../vendor/three.module.min.js';
import { RUIDO } from './ruido.glsl.js';
import { BRASEROS, ZF, XL, H } from './arena.js';
const rnd = (a, b) => a + Math.random() * (b - a);

export function creaEfectos(scene) {
  const uT = { value: 0 };
  // ---- llamas ----
  const vs = `varying vec2 vUv;varying float vS;void main(){vUv=uv;vS=modelMatrix[3][0]*3.7+modelMatrix[3][2];vec3 c=(modelMatrix*vec4(0,0,0,1)).xyz;vec3 d=normalize(vec3(cameraPosition.x-c.x,0.,cameraPosition.z-c.z));vec3 r=vec3(d.z,0.,-d.x);vec2 e=vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));gl_Position=projectionMatrix*viewMatrix*vec4(c+r*position.x*e.x+vec3(0,1,0)*position.y*e.y+d*position.z,1.);}`;
  const llama = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uT }, vertexShader: vs, fragmentShader: `${RUIDO}uniform float uT;varying vec2 vUv;varying float vS;void main(){vec2 p=vUv*2.-1.;float y=vUv.y;float t=uT*1.5+vS;p.x+=(fbm(vec2(p.x*1.4+vS,y*2.2-t*1.4))-.47)*1.15*y;float n=fbm(vec2(p.x*2.6+vS,y*2.4-t*2.2)),n2=fbm(vec2(p.x*6.+vS,y*5.-t*3.6));float an=(.74*pow(max(1.-y,0.),.62))*smoothstep(-.05,.16,y);float f=an-abs(p.x)+(n-.5)*.75*(.35+y)+(n2-.5)*.28;f=smoothstep(.02,.5,f)*smoothstep(1.,.7,y);vec3 c=mix(vec3(1.,.10,.01),vec3(1.,.42,.07),smoothstep(.1,.55,f));c=mix(c,vec3(1.,.80,.34),smoothstep(.55,1.,f));gl_FragColor=vec4(c*f*(.9+1.7*f),1.);}` });
  const g1 = new T.PlaneGeometry(1, 1).translate(0, .5, 0), fuego = (x, y, z, an, al) => { const m = new T.Mesh(g1, llama); m.position.set(x, y, z); m.scale.set(an, al, 1); m.renderOrder = 5; scene.add(m); };
  for (const [x, z] of BRASEROS) { fuego(x, .92, z, 1.3, 1.25); fuego(x + .16, .94, z + .16, .85, .8); fuego(x - .22, .94, z + .1, .75, .95); }
  const velas = [-1, 1].flatMap(s => [[1.36, .42, .16], [1.47, .36, .3], [1.57, .44, .1], [1.66, .36, .22], [1.42, .26, .42]].map(([d, z, h]) => [s * d, ZF - 3.5 + z, h])); for (const [x, z, h] of velas) fuego(x, H + .005 + h, z, .13, .19);
  const cera = new T.InstancedMesh(new T.CylinderGeometry(.036, .044, 1, 10).translate(0, .5, 0), new T.MeshStandardMaterial({ color: 0xc2a070, emissive: 0x8a3a0c, emissiveIntensity: .8, roughness: .5 }), velas.length); { const o = new T.Object3D(); velas.forEach(([x, z, h], i) => { o.position.set(x, H + .02, z); o.scale.set(1, h, 1); o.updateMatrix(); cera.setMatrixAt(i, o.matrix); }); } cera.frustumCulled = false; scene.add(cera);
  const horno = new T.ShaderMaterial({ uniforms: { uT }, vertexShader: `varying vec2 vUv;varying float vS;void main(){vUv=uv;vS=modelMatrix[3][0];gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, fragmentShader: `${RUIDO}uniform float uT;varying vec2 vUv;varying float vS;void main(){float t=uT*.9;float n=fbm(vec2(vUv.x*4.+vS,vUv.y*2.6-t)),m=fbm(vec2(vUv.x*9.-vS,vUv.y*6.-t*1.9));float f=(1.25-vUv.y*1.15)+(n-.5)*1.5+(m-.5)*.5;f=clamp(f,0.,1.4);vec3 c=mix(vec3(.10,.012,.0),vec3(1.,.20,.025),smoothstep(.15,.75,f));c=mix(c,vec3(1.,.62,.2),smoothstep(.75,1.35,f));gl_FragColor=vec4(c*(.2+1.5*f*f),1.);}` });
  for (const x of [-4.05, 4.05]) { const m = new T.Mesh(new T.PlaneGeometry(1.9, 2), horno); m.position.set(x, .9, ZF - 1.1); scene.add(m); }
  // al fondo de los túneles, resplandor con humo en vez de una pared de fuego
  const tunel = new T.ShaderMaterial({ uniforms: { uT }, vertexShader: horno.vertexShader, fragmentShader: `${RUIDO}uniform float uT;varying vec2 vUv;varying float vS;void main(){vec2 p=(vUv-vec2(.5,.22))*vec2(1.5,1.15);float n=fbm(vUv*vec2(3.,2.)+vec2(vS,-uT*.12));float g=exp(-dot(p,p)*5.5)*(.45+n);gl_FragColor=vec4(vec3(1.,.34,.08)*g*.95,1.);}` });
  for (const s of [-1, 1]) { const m = new T.Mesh(new T.PlaneGeometry(2.8, 3.1), tunel); m.position.set(s * (XL + 2.7), 1.5, 0); m.rotation.y = -s * Math.PI / 2; scene.add(m); }

  // ---- ceniza y pavesas, todo en la tarjeta ----
  const N = 900, p = new Float32Array(N * 3), s = new Float32Array(N * 2); for (let i = 0; i < N; i++) { p.set([rnd(-6, 6), Math.random(), rnd(-4, 3.4)], i * 3); s.set([Math.random(), i < 620 ? 0 : 1], i * 2); if (i >= 620) { const b = BRASEROS[i % 2]; p[i * 3] = b[0] + rnd(-.35, .35); p[i * 3 + 2] = b[1] + rnd(-.35, .35); } }
  const gc = new T.BufferGeometry(); gc.setAttribute('position', new T.BufferAttribute(p, 3)); gc.setAttribute('s', new T.BufferAttribute(s, 2));
  const pavesas = new T.Points(gc, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { uT, uAlto: { value: 900 } }, vertexShader: `attribute vec2 s;uniform float uT,uAlto;varying vec4 vC;void main(){vec3 q=position;float k=s.x*50.;if(s.y<.5){float y=fract(q.y-uT*(.02+s.x*.03));q.x+=sin(uT*.5+k)*.35;q.z+=cos(uT*.4+k*2.)*.25;q.y=y*4.8;float a=.5*smoothstep(0.,.08,y)*smoothstep(1.,.9,y);vC=vec4(vec3(.34,.31,.28)*a,a);}else{float v=fract(q.y+uT*(.16+s.x*.22));q.x+=sin(uT*1.7+k)*.3*v+sin(k)*v*1.1;q.z+=cos(uT*1.3+k)*.3*v+v*.7;q.y=1.15+v*3.1;float a=(1.-v)*(.55+.45*sin(uT*17.+k*9.));vC=vec4(vec3(1.,.34,.07)*a*7.,0.);}vec4 m=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*m;gl_PointSize=uAlto*(s.y<.5?.011+.012*s.x:.010+.008*s.x)/-m.z*1.7;}`, fragmentShader: `varying vec4 vC;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.12,d);if(a<.01)discard;gl_FragColor=vC*a;}` }));
  pavesas.frustumCulled = false; pavesas.layers.set(1); scene.add(pavesas);

  // ---- partículas de golpe: cintas estiradas por su velocidad ----
  const MX = 2600, P = [], gi = new T.InstancedBufferGeometry(); gi.index = new T.PlaneGeometry(1, 1).index; gi.setAttribute('position', new T.PlaneGeometry(1, 1).attributes.position);
  const at = (n, k) => { const a = new T.InstancedBufferAttribute(new Float32Array(MX * k), k); a.setUsage(T.DynamicDrawUsage); gi.setAttribute(n, a); return a; }, aP = at('ip', 3), aV = at('iv', 3), aC = at('ic', 4), aS = at('is', 1);
  const mp = new T.Mesh(gi, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, vertexShader: `attribute vec3 ip,iv;attribute vec4 ic;attribute float is;varying vec4 vC;varying vec2 vP;void main(){vC=ic;vP=position.xy*2.;vec3 c=(viewMatrix*vec4(ip,1.)).xyz,v=mat3(viewMatrix)*iv;float l=length(v.xy);vec2 d=l>.01?v.xy/l:vec2(1,0);float e=1.+min(l*.9,7.);c.xy+=d*position.x*is*e+vec2(-d.y,d.x)*position.y*is;gl_Position=projectionMatrix*vec4(c,1.);}`, fragmentShader: `varying vec4 vC;varying vec2 vP;void main(){float a=smoothstep(1.,.35,length(vP));if(vC.a<.01)a*=a*a*max(0.,1.-length(vP));if(a<.02)discard;gl_FragColor=vC*a;}` })); mp.frustumCulled = false; mp.renderOrder = 6; scene.add(mp);
  const echa = o => { if (P.length < MX) P.push({ v0: o.vida, ...o }); };
  // ---- manchas en el suelo ----
  const MM = 260; let km = 0; const gm = new T.InstancedBufferGeometry(); { const b = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); gm.index = b.index; gm.setAttribute('position', b.attributes.position); gm.setAttribute('uv', b.attributes.uv); } const mPos = new T.InstancedBufferAttribute(new Float32Array(MM * 4), 4), mCol = new T.InstancedBufferAttribute(new Float32Array(MM * 4), 4); gm.setAttribute('ip', mPos); gm.setAttribute('ic', mCol);
  const manchas = new T.Mesh(gm, new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { uT }, vertexShader: `attribute vec4 ip,ic;varying vec2 vUv;varying vec4 vC;varying float vS;void main(){vUv=uv*2.-1.;vC=ic;vS=ip.w;vec3 q=position*ip.z;float c=cos(ip.w),s=sin(ip.w);q.xz=mat2(c,s,-s,c)*q.xz;gl_Position=projectionMatrix*viewMatrix*vec4(q.x+ip.x,.018,q.z+ip.y,1.);}`, fragmentShader: `${RUIDO}uniform float uT;varying vec2 vUv;varying vec4 vC;varying float vS;void main(){float r=length(vUv),a=atan(vUv.y,vUv.x);float b=.42+.3*vn(vec2(a*2.6+vS*9.,vS))+.16*vn(vec2(a*8.,vS*3.));float g=smoothstep(b,b-.09,r)+smoothstep(.62,.78,vn(vUv*9.+vS*20.))*smoothstep(1.,.5,r);g=min(g,1.);float ed=uT-vC.a;vec3 c=vC.rgb*(vC.r>.5?.05+1.6*exp(-ed*.55):1.);gl_FragColor=vec4(c,g*.86*smoothstep(0.,.12,ed));}` })); manchas.frustumCulled = false; manchas.layers.set(1); scene.add(manchas);
  const charcos = [], mancha = (x, z, r) => { const i = km++ % MM; mPos.setXYZW(i, x, z, r, Math.random() * 6.28); mCol.setXYZW(i, .05, .0025, .0025, uT.value); mPos.needsUpdate = mCol.needsUpdate = true; return i; };
  // ---- pedazos de carne ----
  const NC = 48, Q = [], o3 = new T.Object3D(), gc2 = new T.IcosahedronGeometry(1, 2); { const p = gc2.attributes.position; for (let i = 0; i < p.count; i++) { const k = .72 + .5 * Math.abs(Math.sin(p.getX(i) * 5.1 + p.getY(i) * 3.7) * Math.cos(p.getZ(i) * 4.3)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * .7, p.getZ(i) * k); } }
  const carne = new T.InstancedMesh(gc2, new T.MeshStandardMaterial({ color: 0x4a0705, roughness: .8 }), NC); carne.frustumCulled = false; carne.castShadow = true; carne.count = 0; scene.add(carne);

  return {
    paso(t, dt) {
      uT.value = t; let n = 0;
      for (const q of charcos) if (q.r < q.max) { q.r += dt * q.vel * (1.15 - q.r / q.max); mPos.setZ(q.i, q.r); mPos.needsUpdate = true; }
      Q.forEach((q, i) => { if (q.mov) { q.v.y -= 9.8 * dt; q.p.addScaledVector(q.v, dt); q.a += q.w * dt; if (q.p.y < q.s * .6) { q.p.y = q.s * .6; if (q.v.y < -1) mancha(q.p.x, q.p.z, rnd(.08, .2)); q.v.y *= -.25; q.v.x *= .5; q.v.z *= .5; q.w *= .4; q.mov = Math.abs(q.v.y) > .15 || Math.abs(q.v.x) > .05; } } o3.position.copy(q.p); o3.rotation.set(q.a, q.a * .7, q.a * .4); o3.scale.set(q.s * 1.7, q.s * .55, q.s); o3.updateMatrix(); carne.setMatrixAt(i, o3.matrix); }); carne.count = Q.length; carne.instanceMatrix.needsUpdate = true;
      for (let i = P.length - 1; i >= 0; i--) { const q = P[i]; q.vida -= dt; if (q.vida <= 0) { P[i] = P[P.length - 1]; P.pop(); continue; }
        q.vy -= q.g * dt; const f = Math.exp(-q.roz * dt); q.vx *= f; q.vy *= f; q.vz *= f; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
        if (q.y < .02 && q.vy < 0) { if (q.rebota) { q.y = .02; q.vy *= -.42; q.vx *= .6; q.vz *= .6; } else { if (q.mancha && Math.random() < .24) mancha(q.x, q.z, rnd(.06, .26)); q.vida = 0; } } }
      for (const q of P) { const k = Math.max(0, q.vida / q.v0), a = q.funde ? k : Math.min(1, k * 4); aP.setXYZ(n, q.x, q.y, q.z); aV.setXYZ(n, q.vx * q.est, q.vy * q.est, q.vz * q.est); aC.setXYZW(n, q.r * a, q.gr * a, q.b * a, q.a * a); aS.setX(n, q.s * (1 + q.crece * (1 - k))); n++; }
      gi.instanceCount = n; for (const a of [aP, aV, aC, aS]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
    },
    chispas(p, dir, n = 40, f = 1) { for (let i = 0; i < n; i++) { const c = rnd(3, 11); echa({ x: p.x, y: p.y, z: p.z, vx: (dir * rnd(-.3, 1.2) + rnd(-.5, .5)) * 3.4 * f, vy: rnd(-1, 4) * f, vz: rnd(-1.5, 2.2) * f, g: 9.8, roz: .9, vida: rnd(.18, .65), s: rnd(.006, .014), est: 1, r: c, gr: c * .5, b: c * .13, a: 0, rebota: true, funde: true, crece: 0 }); } echa({ x: p.x, y: p.y, z: p.z + .1, vx: 0, vy: 0, vz: 0, g: 0, roz: 0, vida: .1, s: .34 * f, est: 0, r: 2.2, gr: 1.1, b: .35, a: 0, funde: true, crece: 1.2 }); },
    // roja para todos; al uruk le saltan además brasas
    sangre(p, dir, n, f, lava) {
      const roja = (s, est, k = 1) => echa({ x: p.x + rnd(-.06, .06), y: p.y + rnd(-.08, .08), z: p.z + rnd(-.06, .1), vx: (dir * rnd(.1, 1.3) + rnd(-.35, .35)) * f * k, vy: rnd(-.2, 1.15) * f * k, vz: rnd(-.45, .6) * f * k, g: 9.8, roz: .5, vida: rnd(.5, 1.2), s, est, r: .13, gr: .004, b: .004, a: .96, mancha: true, crece: 0 });
      for (let i = 0; i < n; i++) roja(rnd(.009, .03), 1.1); for (let i = 0; i < n / 7; i++) roja(rnd(.035, .07), .35, .7);
      if (lava) for (let i = 0; i < n / 4; i++) { const c = rnd(1.5, 5); echa({ x: p.x, y: p.y, z: p.z, vx: (dir * rnd(.1, 1.2) + rnd(-.3, .3)) * f, vy: rnd(0, 1.1) * f, vz: rnd(-.4, .6) * f, g: 7, roz: .8, vida: rnd(.3, .8), s: rnd(.005, .012), est: 1, r: c, gr: c * .2, b: c * .02, a: 0, funde: true, crece: 0 }); }
      for (let i = 0; i < n / 8; i++) echa({ x: p.x, y: p.y, z: p.z, vx: dir * rnd(.1, .8) * f, vy: rnd(0, .5) * f, vz: rnd(-.3, .3), g: 1.2, roz: 3, vida: rnd(.25, .6), s: rnd(.1, .26), est: 0, r: .05, gr: .002, b: .002, a: .34, funde: true, crece: 2 });
    },
    // arteria abierta: chorro a golpes de corazón en la dirección de la herida
    chorro(p, e, f) { for (let i = 0; i < 7; i++) { const k = rnd(.75, 1.1) * f; echa({ x: p.x, y: p.y, z: p.z, vx: e.x * k + rnd(-.32, .32), vy: e.y * k + rnd(-.1, .25), vz: e.z * k + rnd(-.22, .4), g: 9.8, roz: .3, vida: rnd(.7, 1.4), s: rnd(.014, .038), est: 1.2, r: .13, gr: .004, b: .004, a: .96, mancha: true, crece: 0 }); } },
    trozos(p, dir, n = 9, f = 1) { for (let i = 0; i < n; i++) { const q = { p: p.clone(), v: new T.Vector3((dir * rnd(.1, 1.2) + rnd(-.5, .5)) * 2.3 * f, rnd(1, 4) * f, rnd(-.8, 1.5) * f), a: rnd(0, 6), w: rnd(-14, 14), s: rnd(.009, .026), mov: true }; if (Q.length < NC) Q.push(q); else Q[Math.random() * NC | 0] = q; } },
    charco(x, z, max = .85, vel = .3) { charcos.push({ i: mancha(x, z, .05), r: .05, max, vel }); },
    polvo(x, z, n = 10, f = 1) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28); echa({ x: x + Math.cos(a) * .15, y: .07, z: z + Math.sin(a) * .15, vx: Math.cos(a) * rnd(.4, 1.6) * f, vy: rnd(.1, .6), vz: Math.sin(a) * rnd(.3, 1) * f, g: -.1, roz: 2.6, vida: rnd(.5, 1.3), s: rnd(.12, .3), est: 0, r: .05, gr: .038, b: .03, a: .15, funde: true, crece: 2.6 }); } },
    mancha,
    limpia() { P.length = Q.length = charcos.length = 0; for (let i = 0; i < MM; i++) mPos.setZ(i, 0); mPos.needsUpdate = true; },
  };
}

// Estela del filo: cinta curva entre las últimas posiciones de la hoja.
export function creaEstela(scene, color) {
  const K = 9, S = 5, NV = ((K - 1) * S + 1) * 2, g = new T.BufferGeometry(), pos = new T.BufferAttribute(new Float32Array(NV * 3), 3), uv = new Float32Array(NV * 2), ix = []; for (let i = 0; i < NV / 2; i++) { uv.set([i / (NV / 2 - 1), 0, i / (NV / 2 - 1), 1], i * 4); if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); } g.setAttribute('position', pos); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); g.setIndex(ix);
  const u = { uA: { value: 0 }, uC: { value: new T.Color(color) } }, m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: u, vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`, fragmentShader: `uniform float uA;uniform vec3 uC;varying vec2 vUv;void main(){vec2 q=clamp(vUv,0.,1.);float c=pow(1.-q.x,2.4);float v=.55+.45*sin(q.y*61.+sin(q.y*23.)*3.);float f=pow(q.y,3.)*.30*v+smoothstep(.82,.97,q.y)*smoothstep(1.,.985,q.y)*.75;gl_FragColor=vec4(uC*c*f*uA,1.);}` })); m.frustumCulled = false; m.renderOrder = 7; m.visible = false; scene.add(m);
  const H = []; const v = new T.Vector3(), cr = (a, b, c, d, t, o) => { for (const k of ['x', 'y', 'z']) o[k] = .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t); return o; };
  return { u, paso(base, punta, activa, dt) {
    u.uA.value = activa ? 1 : u.uA.value * Math.exp(-dt * 14); if (!activa && u.uA.value < .03) { H.length = 0; m.visible = false; return; }
    H.unshift([base.clone(), punta.clone()]); if (H.length > K) H.pop(); if (H.length < 2) return; m.visible = true; let n = 0;
    for (let i = 0; i < K - 1; i++) for (let s = 0; s < S || (i === K - 2 && s === S); s++) { const h = j => H[Math.max(0, Math.min(H.length - 1, j))]; for (const w of [0, 1]) { cr(h(i - 1)[w], h(i)[w], h(i + 1)[w], h(i + 2)[w], s / S, v); pos.setXYZ(n++, v.x, v.y, v.z); } } pos.needsUpdate = true;
  } };
}
