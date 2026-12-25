// Las luces que no llegan a un punto (apagadas, de espaldas, tapadas por sombra) no se calculan: misma imagen, menos trabajo.
import { ShaderChunk } from '../vendor/three.module.min.js';
const cambia = (trozo, de, a) => { const t = ShaderChunk[trozo]; if (!t.includes(de)) throw new Error('luces: three ha cambiado ' + trozo); ShaderChunk[trozo] = t.replaceAll(de, a); };
export function aligeraLuces(movil) {
  cambia('lights_fragment_begin', 'RE_Direct( directLight', 'if ( max( directLight.color.r, max( directLight.color.g, directLight.color.b ) ) > 0. ) RE_Direct( directLight');
  cambia('lights_fragment_begin', '( directLight.visible && receiveShadow )', '( directLight.visible && receiveShadow && dot( geometryNormal, directLight.direction ) > 0. )');
  if (!movil) return;
  // si las cuatro esquinas de la sombra coinciden no hay borde que suavizar: 4 lecturas en vez de 16
  // shortcut: un detalle más fino que tres puntos del mapa puede perderse, en el PC se queda la lectura completa
  const de = 'uv -= f * texelSize;', e = (x, y) => `texture2DCompare( shadowMap, uv + vec2( ${x} * dx, ${y} * dy ), shadowCoord.z )`;
  cambia('shadowmap_pars_fragment', de, `${de}\nfloat esq = ${e('-1.', '-1.')} + ${e('2.', '-1.')} + ${e('-1.', '2.')} + ${e('2.', '2.')};\nif ( esq < .5 || esq > 3.5 ) shadow = step( 2., esq ); else`);
}
