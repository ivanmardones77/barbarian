// Pelo por capas: el trozo de piel de donde nace («pc capas», capas.py) se repite hacia fuera y cada capa solo enseña el corte de cada pelo a esa altura. De cerca se ven hebras y volumen con muy pocos triángulos
import * as T from '../vendor/three.module.min.js';
export const CAPAS = 16;
export function capas(g, n = CAPAS) { // de fuera adentro, para que lo de delante tape antes; la última es la piel misma y solo sirve para la sombra
  const s = new T.BufferGeometry(), N = g.attributes.position.count, I = g.index.count, ix = new Uint32Array(I * (n + 1)), h = new Float32Array(N * (n + 1));
  for (const [k, a] of Object.entries(g.attributes)) { const x = new a.array.constructor(a.array.length * (n + 1)); for (let c = 0; c <= n; c++) x.set(a.array, c * a.array.length); s.setAttribute(k, new T.BufferAttribute(x, a.itemSize, a.normalized)); }
  for (let c = 0; c <= n; c++) { h.fill((n - c) / n, c * N, (c + 1) * N); for (let i = 0; i < I; i++) ix[c * I + i] = g.index.array[i] + c * N; }
  s.setAttribute('aCapa', new T.BufferAttribute(h, 1)); s.setIndex(new T.BufferAttribute(ix, 1)); s.userData.cuerpo = I * n; return s;
}
const pon = (s, a, b) => { if (!s.includes(a)) throw Error('barba: ya no está ' + a); return s.replace(a, b); };
export function pelo(s, uVaiven) {
  s.uniforms.uVaiven = uVaiven; let v = pon(s.vertexShader, 'void main() {', 'attribute vec4 _peine,_tono;attribute float aCapa;uniform vec3 uVaiven;varying vec4 vPelo;varying vec3 vHebra,vTono;\nvoid main() {vTono=_tono.rgb;vPelo=vec4(uv,aCapa,_peine.w);');
  v = pon(v, '#include <begin_vertex>', `#include <begin_vertex>
float hp=aCapa;transformed+=(normal*(hp*(1.-.5*hp))+_peine.xyz*(hp*(.25+.75*hp)))*(_tono.w*mix(.45,1.,_peine.w));vec3 crece=normalize(normal*(1.-hp)+_peine.xyz*(.25+1.5*hp));`);
  v = pon(v, '#include <skinning_vertex>', '#include <skinning_vertex>\ncrece=(bindMatrixInverse*skinMatrix*bindMatrix*vec4(crece,0.)).xyz;');
  s.vertexShader = pon(v, '#include <project_vertex>', `vHebra=normalize((modelViewMatrix*vec4(crece,0.)).xyz);vec4 mvPosition=modelViewMatrix*vec4(transformed,1.);
float suelto=.75+.5*sin(uv.x*70.)*sin(uv.y*55.);mvPosition.xyz+=(viewMatrix*vec4(uVaiven,0.)).xyz*(hp*hp*suelto*_peine.w*smoothstep(1.55,1.65,position.y)*step(abs(position.x-.04),.13));gl_Position=projectionMatrix*mvPosition;
{vec4 q=projectionMatrix*vec4(mvPosition.xyz*(1.-.02*step(position.y,1.55)/length(mvPosition.xyz)),1.);gl_Position.z=q.z/q.w*gl_Position.w;}`); // el pelaje de la ropa se adelanta 2 cm en profundidad: el borde esculpido de debajo asomaba
  let f = pon(s.fragmentShader, 'void main() {', `varying vec4 vPelo;varying vec3 vHebra,vTono;float hr,hueco;
vec2 az2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
void main() {`);
  // los pelos de un mechón se juntan hacia la punta; cada uno tiene su largo, su grosor y su tono
  f = pon(f, '#include <map_fragment>', `float h=vPelo.z;vec2 uvp=vPelo.xy;{vec2 g=uvp*88.,ci=floor(g),mejor=vec2(0.);float dm=9.,lm=1.;
for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 c=ci+vec2(x,y),o=c+.15+.7*az2(c),d=o-g;float l=dot(d,d);if(l<dm){dm=l;mejor=o;lm=az2(c+17.).x;}}
float junta=.7*h*h;vec2 raiz=(uvp-mejor/88.*junta)/(1.-junta);raiz+=.0007*h*vec2(sin(h*7.+lm*40.),cos(h*6.+lm*70.));
vec2 q=raiz*1150.,id=floor(q),r=az2(id),r2=az2(id+71.);float largo=mix(.5,1.,r.x)*mix(.42,1.,lm)*smoothstep(.02,.25,vPelo.w-r2.x*.25),t=h/max(largo,.01),w=max(length(fwidth(q))*.7,1e-3),d=length(fract(q)-.5-(r2-.5)*.35),gr=.56*sqrt(max(0.,1.-t));
float fino=clamp((gr-d)/w+.5,0.,1.),media=clamp(3.*gr*gr,0.,1.);diffuseColor.a=t>=1.?0.:mix(fino,media,smoothstep(.55,1.4,w));if(diffuseColor.a<.06)discard;
hr=r2.y;hueco=mix(.12,1.2,h)*mix(.6,1.25,lm)*mix(.75,1.15,r2.y);diffuseColor.rgb=vTono*mix(.35,1.3,sqrt(h))*mix(.55,1.5,r2.y)*mix(.6,1.3,lm);diffuseColor.rgb=mix(diffuseColor.rgb,vTono*3.*h,step(.93,r2.x));}`);
  // un pelo brilla a lo largo, no como una chapa: la normal se abre hacia la cámara alrededor de la hebra
  // entre mechones no entra luz, tampoco el brillo: sin esto bajo la luna quedaba gris y plano
  f = pon(f, '#include <opaque_fragment>', 'outgoingLight*=hueco;\n#include <opaque_fragment>');
  s.fragmentShader = pon(f, '#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{vec3 e=normalize(vHebra),ver=normalize(vViewPosition),n2=ver-e*dot(ver,e);normal=normalize(mix(normal,n2/max(length(n2),1e-4),.45)+e*(hr-.5)*.5);}');
}
export function muelle(hueso, u, tope = .022) { // la punta llega tarde y se pasa un poco al frenar; el freno es respecto a la cabeza, así andar a paso constante no la deja tiesa contra el tope
  const p = new T.Vector3(), v = new T.Vector3(), m = new T.Vector3(), antes = new T.Vector3(), vm = new T.Vector3(); let nuevo = true;
  return dt => { if (dt < 1e-6) return; antes.copy(m); m.set(0, .02, .12); hueso.localToWorld(m); if (nuevo || m.distanceTo(antes) > .5) { nuevo = false; p.copy(m); antes.copy(m); v.set(0, 0, 0); } // salto de asalto o de cámara, no un gesto
    vm.subVectors(m, antes).divideScalar(dt); const N = Math.ceil(Math.min(dt, .1) * 120), d = dt / N;
    for (let i = 1; i <= N; i++) { u.value.lerpVectors(antes, m, i / N).sub(p); v.addScaledVector(u.value, 700 * d).sub(vm).multiplyScalar(Math.exp(-16 * d)).add(vm); p.addScaledVector(v, d); }
    u.value.subVectors(p, m); u.value.multiplyScalar(tope / (tope + u.value.length())); }; // tope blando: nunca se clava de golpe
}
