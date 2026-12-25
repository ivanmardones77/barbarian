// Cadena de imagen propia: HDR con MSAA, reflejo del suelo, oclusión, bloom y revelado.
import * as T from '../vendor/three.module.min.js';
import { RUIDO } from './ruido.glsl.js';
const VS = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`, HF = { type: T.HalfFloatType, depthBuffer: false };
export function creaPost(r) {
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), tri = new T.BufferGeometry(); tri.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const q = new T.Mesh(tri), esc = new T.Scene(); q.frustumCulled = false; esc.add(q);
  const mat = (fs, u, o) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + fs, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, ...o });
  const pinta = (m, d) => { q.material = m; r.setRenderTarget(d); r.render(esc, cam); }, v2 = () => new T.Vector2();
  let rt, ao, ao2, re, nv = []; const N = 5;
  // color HDR en la mitad de memoria para el móvil, si su gráfica sabe pintar en él con suavizado
  const g = r.getContext(), corto = !!g.getExtension('EXT_color_buffer_float') && (g.getInternalformatParameter(g.RENDERBUFFER, g.R11F_G11F_B10F, g.SAMPLES)?.[0] ?? 0) >= 4;
  const mAO = mat(`${RUIDO}uniform sampler2D tD;uniform mat4 uP,uI;uniform vec2 uR;
    vec3 pos(vec2 u){vec4 p=uI*vec4(vec3(u,texture2D(tD,u).x)*2.-1.,1.);return p.xyz/p.w;}
    void main(){vec3 p=pos(vUv);if(-p.z>25.){gl_FragColor=vec4(1.);return;}vec2 e=1./uR;vec3 a=pos(vUv+vec2(e.x,0))-p,b=p-pos(vUv-vec2(e.x,0)),c=pos(vUv+vec2(0,e.y))-p,d=p-pos(vUv-vec2(0,e.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
    float g=h21(gl_FragCoord.xy)*6.283,s=0.;for(int i=0;i<14;i++){float k=(float(i)+.5)/14.,an=g+float(i)*2.4;vec2 o=vec2(cos(an),sin(an))*k*.42*vec2(uP[0][0],uP[1][1])*.5/-p.z;vec3 w=pos(vUv+o)-p;float l=length(w);s+=max(0.,dot(w,n)/(l+1e-4)-.12)*smoothstep(.55,.1,l);}
    gl_FragColor=vec4(pow(clamp(1.-s/14.*2.3,0.,1.),1.3),-p.z,0.,1.);}`, { tD: null, uP: null, uI: null, uR: v2() });
  const mBl = mat(`uniform sampler2D t;uniform vec2 uE;void main(){vec2 c=texture2D(t,vUv).xy;float s=c.x*.25,w=.25;for(int i=-3;i<=3;i++){if(i==0)continue;vec2 k=texture2D(t,vUv+uE*float(i)).xy;float q=(.22-.045*abs(float(i)))*smoothstep(.35,0.,abs(k.y-c.y));s+=k.x*q;w+=q;}gl_FragColor=vec4(s/w,c.y,0.,1.);}`, { t: null, uE: v2() });
  const mBa = mat(`uniform sampler2D t;uniform vec2 uE;uniform float uU;vec3 f(vec2 o){return min(texture2D(t,vUv+o*uE).rgb,vec3(40.));}void main(){vec3 c=f(vec2(0))*.125+(f(vec2(-1,-1))+f(vec2(1,-1))+f(vec2(-1,1))+f(vec2(1,1)))*.125+(f(vec2(-2,0))+f(vec2(2,0))+f(vec2(0,-2))+f(vec2(0,2)))*.0625+(f(vec2(-2,-2))+f(vec2(2,-2))+f(vec2(-2,2))+f(vec2(2,2)))*.03125;if(uU>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(uU*.5,uU*1.8,l);}gl_FragColor=vec4(c,1.);}`, { t: null, uE: v2(), uU: 0 });
  const mSu = mat(`uniform sampler2D t;uniform vec2 uE;uniform float uK;vec3 f(vec2 o){return texture2D(t,vUv+o*uE).rgb;}void main(){vec3 c=f(vec2(0))*4.+(f(vec2(-1,0))+f(vec2(1,0))+f(vec2(0,-1))+f(vec2(0,1)))*2.+f(vec2(-1,-1))+f(vec2(1,-1))+f(vec2(-1,1))+f(vec2(1,1));gl_FragColor=vec4(c/16.*uK,1.);}`, { t: null, uE: v2(), uK: 1 }, { blending: T.AdditiveBlending, transparent: true });
  const mFin = mat(`${RUIDO}uniform sampler2D tC,tA,tB;uniform float uT,uLigero,uAO,uGolpe,uExp,uMuerte,uNegro,uFoco;uniform vec3 uFlash;uniform vec2 uCen,uLente,uSuave;uniform float uAsp;
    vec3 gotas(vec2 u){vec3 s=vec3(0.);vec2 m=u-.5;for(int k=0;k<2;k++){float e=k==0?4.5:10.;vec2 q=u*vec2(uAsp,1.)*e+uLente.y*7.3+float(k)*3.1;vec2 i=floor(q),f=fract(q)-.5;float h=h21(i+uLente.y);if(h<.06+dot(m,m)*1.5){float r=.1+.24*h21(i+9.7);vec2 w=f-(vec2(h21(i+3.),h21(i+5.))-.5)*.3;w.y*=w.y>0.?.6:1.1;float g=smoothstep(r,r*.6,length(w)+.06*vn(q*7.));s=max(s,vec3(0.,0.,g));s.xy+=w*g;}}return s;} // salpicaduras en el cristal, más hacia los bordes
    vec3 aces(vec3 v){v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v;v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.);}
    vec3 lee(vec2 u){vec2 d=(u-.5);float k=dot(d,d)*(.0035+uGolpe*.03);vec3 c=vec3(texture2D(tC,u-d*k).r,texture2D(tC,u).g,texture2D(tC,u+d*k).b);return min(c,vec3(30.));}
    // suavizado sin MSAA para el modo ligero, y con MSAA solo junto al fuego, que por su brillo se come el suavizado: donde hay contraste promedia las cuatro esquinas, y lo muy brillante pesa menos para que no chispee
    vec3 suave(vec3 c){vec3 s=c/(1.+dot(c,vec3(.33))),lo=s,hi=s,m=vec3(0.);float w=0.;for(int i=0;i<4;i++){vec3 q=min(texture2D(tC,vUv+uSuave*vec2(i<2?-.75:.75,i==0||i==2?-.75:.75)).rgb,vec3(30.));float k=1./(1.+dot(q,vec3(.33)));lo=min(lo,q*k);hi=max(hi,q*k);m+=q*k;w+=k;}vec3 d=hi-lo;return mix(c,m/w,smoothstep(.02,.12,max(d.r,max(d.g,d.b)))*.85*max(uLigero,smoothstep(.4,.65,max(hi.r,max(hi.g,hi.b)))));}
    void main(){vec2 u=vUv;vec3 c=lee(u);c=suave(c);if(uGolpe>.02){vec2 d=(uCen-u)*uGolpe*.07;for(int i=1;i<6;i++)c+=lee(u+d*float(i)/5.);c/=6.;}
    if(uLente.x>.01){vec3 g=gotas(u);c=mix(c,lee(u+g.xy*.12)*vec3(.5,.02,.015)+vec3(.018,0.,0.),g.z*uLente.x);}
    vec2 a=texture2D(tA,u).xy;c*=mix(1.,a.x,uAO);vec3 b=texture2D(tB,u).rgb;float lej=smoothstep(uFoco+1.,uFoco+9.,a.y);
    c=c*mix(vec3(1.),vec3(.86,.9,1.),lej*.5)+b*.085+uFlash*.05;c*=uExp;c=aces(c);
    float l=dot(c,vec3(.2126,.7152,.0722));c=mix(c,c*vec3(.90,.98,1.12),smoothstep(.35,0.,l)*.55);c=mix(vec3(l),c,1.10);c=mix(c,vec3(l)*vec3(1.05,.86,.80),uMuerte*.55);c=mix(c,c*c*(3.-2.*c),.32);
    vec2 v=u-.5;c*=1.-dot(v,v)*(.95+uMuerte*.6);c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));c+=(h21(u*917.+fract(uT)*7.)-.5)*.026;gl_FragColor=vec4(c*(1.-uNegro),1.);}`, { tC: null, tA: null, tB: null, uT: 0, uLigero: 0, uAO: 1, uGolpe: 0, uExp: 1, uMuerte: 0, uNegro: 1, uFoco: 6, uFlash: new T.Color(0), uCen: new T.Vector2(.5, .5), uLente: new T.Vector2(), uSuave: new T.Vector2(), uAsp: 1 });
  const cr = new T.PerspectiveCamera(), pl = new T.Plane(), cp = new T.Vector4(), qv = new T.Vector4(), d = new T.Vector3(), blanco = new T.DataTexture(new Uint8Array([255, 30, 0, 255]), 1, 1); blanco.needsUpdate = true;
  return {
    u: mFin.uniforms, calidad: 2,
    mide(w, h) { for (const t of [rt, ao, ao2, re, ...nv]) t?.dispose(); const c = this.calidad, L = c < 2 && corto ? { format: T.RGBFormat, internalFormat: 'R11F_G11F_B10F' } : {}; rt = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: c ? 4 : 0, ...L }); rt.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType); ao = new T.WebGLRenderTarget(w >> 1, h >> 1, HF); ao2 = ao.clone(); re = new T.WebGLRenderTarget(w >> 1, h >> 1, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); nv = []; for (let i = 0; i < N; i++) nv.push(new T.WebGLRenderTarget(Math.max(2, w >> i + 1), Math.max(2, h >> i + 1), { ...HF, ...L })); },
    dibuja(scene, camera, uni) {
      r.shadowMap.needsUpdate = true; const info = { llamadas: 0, tris: 0 }; const suma = () => { info.llamadas += r.info.render.calls; info.tris += r.info.render.triangles; };
      uni.uReflOn.value = +(this.calidad > 1); uni.uRes.value.set(rt.width, rt.height);
      if (this.calidad > 1) { // la misma escena vista desde debajo del suelo, con el plano cercano pegado a él
        uni.uRefl.value = null; const e = camera.matrixWorld.elements; cr.position.set(e[12], -e[13], e[14]); cr.up.set(e[4], -e[5], e[6]); camera.getWorldDirection(d); cr.lookAt(e[12] + d.x, -e[13] - d.y, e[14] + d.z); cr.updateMatrixWorld(); cr.projectionMatrix.copy(camera.projectionMatrix); cr.layers.set(0);
        pl.set(d.set(0, 1, 0), -.004).applyMatrix4(cr.matrixWorldInverse.copy(cr.matrixWorld).invert()); cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const m = cr.projectionMatrix.elements; qv.set((Math.sign(cp.x) + m[8]) / m[0], (Math.sign(cp.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]); cp.multiplyScalar(2 / cp.dot(qv)); m[2] = cp.x; m[6] = cp.y; m[10] = cp.z + 1; m[14] = cp.w; cr.projectionMatrixInverse.copy(cr.projectionMatrix).invert();
        r.setRenderTarget(re); r.clear(); r.render(scene, cr); suma(); uni.uRefl.value = re.texture;
      } else uni.uRefl.value = blanco;
      camera.layers.enable(1); r.setRenderTarget(rt); r.clear(); r.render(scene, camera); suma();
      if (this.calidad) { mAO.uniforms.tD.value = rt.depthTexture; mAO.uniforms.uP.value = camera.projectionMatrix; mAO.uniforms.uI.value = camera.projectionMatrixInverse; mAO.uniforms.uR.value.set(rt.width, rt.height); pinta(mAO, ao); mBl.uniforms.t.value = ao.texture; mBl.uniforms.uE.value.set(1.3 / ao.width, 0); pinta(mBl, ao2); mBl.uniforms.t.value = ao2.texture; mBl.uniforms.uE.value.set(0, 1.3 / ao.height); pinta(mBl, ao); }
      let s = rt; for (let i = 0; i < N; i++) { mBa.uniforms.t.value = s.texture; mBa.uniforms.uE.value.set(1 / s.width, 1 / s.height); mBa.uniforms.uU.value = i ? 0 : 1; pinta(mBa, nv[i]); s = nv[i]; }
      r.autoClear = false; for (let i = N - 1; i > 0; i--) { mSu.uniforms.t.value = nv[i].texture; mSu.uniforms.uE.value.set(1 / nv[i].width, 1 / nv[i].height); pinta(mSu, nv[i - 1]); } 
      const u = mFin.uniforms; u.uAsp.value = camera.aspect; u.uSuave.value.set(1 / rt.width, 1 / rt.height); u.uLigero.value = +!this.calidad; u.tC.value = rt.texture; u.tA.value = this.calidad ? ao.texture : blanco; u.uAO.value = this.calidad ? .9 : 0; u.tB.value = nv[0].texture; pinta(mFin, null); r.autoClear = true; return info;
    },
  };
}
