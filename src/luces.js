// Las luces que no llegan a un punto (apagadas, de espaldas, tapadas por sombra) no se calculan: misma imagen, menos trabajo.
import { ShaderChunk } from '../vendor/three.module.min.js';
const cambia = (trozo, de, a) => { const t = ShaderChunk[trozo]; if (!t.includes(de)) throw new Error('luces: three ha cambiado ' + trozo); ShaderChunk[trozo] = t.replaceAll(de, a); };
export function aligeraLuces(movil) {
  // la luz de detrás se colaba por el relieve fino (motas naranjas delante del fuego): manda la forma del cuerpo
  cambia('lights_fragment_begin', 'RE_Direct( directLight', 'directLight.color *= saturate( dot( nonPerturbedNormal, directLight.direction ) * 8. ); if ( max( directLight.color.r, max( directLight.color.g, directLight.color.b ) ) > 0. ) RE_Direct( directLight');
  cambia('lights_fragment_begin', '( directLight.visible && receiveShadow )', '( directLight.visible && receiveShadow && dot( geometryNormal, directLight.direction ) > 0. )');
  // en el píxel del borde la dirección se calculaba fuera del triángulo y encendía puntos sueltos en la silueta
  for (const p of ['normal_pars_vertex', 'normal_pars_fragment']) cambia(p, 'varying vec3 vNormal;', 'centroid varying vec3 vNormal;');
  // relieve más fino que un píxel: cuenta como aspereza en vez de chispear
  cambia('lights_physical_fragment', 'float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );', 'vec3 fino = fwidth( normal ); float geometryRoughness = max( max( max( dxy.x, dxy.y ), dxy.z ), .35 * max( fino.x, max( fino.y, fino.z ) ) );');
  if (!movil) return;
  // si las cuatro esquinas de la sombra coinciden no hay borde que suavizar: 4 lecturas en vez de 16
  // shortcut: un detalle más fino que tres puntos del mapa puede perderse, en el PC se queda la lectura completa
  const de = 'uv -= f * texelSize;', e = (x, y) => `texture2DCompare( shadowMap, uv + vec2( ${x} * dx, ${y} * dy ), shadowCoord.z )`;
  cambia('shadowmap_pars_fragment', de, `${de}\nfloat esq = ${e('-1.', '-1.')} + ${e('2.', '-1.')} + ${e('-1.', '2.')} + ${e('2.', '2.')};\nif ( esq < .5 || esq > 3.5 ) shadow = step( 2., esq ); else`);
}
