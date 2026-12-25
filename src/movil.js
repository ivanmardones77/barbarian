// Un móvil no aguanta las texturas de PC (la página pasaba de 2,5 GB y Chrome la mataba): se abren de una en una, a la mitad, y se sueltan al llegar a la gráfica.
import * as T from '../vendor/three.module.min.js';
export const MOVIL = matchMedia('(pointer:coarse)').matches;
const lee = k => { try { return localStorage[k]; } catch {} }, guarda = (k, v) => { try { v ? localStorage[k] = v : localStorage.removeItem(k); } catch {} }, reciente = v => Date.now() - v < 6048e5; // 7 días: luego se vuelve a probar con todo
// si la carga anterior no llegó al final es que el móvil se quedó sin memoria: esta vez, a un cuarto y sin adornos
export const MINIMO = MOVIL && reciente(lee('barbarianCarga2')); let peligro = '1';
const marca = v => { if (MOVIL && !MINIMO) guarda('barbarianCarga2', v && !document.hidden && Date.now()); }; marca(peligro);
export const pesa = v => { peligro = v; marca(v); }, aguanta = () => pesa(''); // y lo mismo mientras se construye el siguiente rival
addEventListener('pagehide', () => marca('')); document.addEventListener('visibilitychange', () => marca(peligro)); // irse, recargar o cambiar de app no es quedarse sin memoria
// modo ligero: 'si' y 'no' los elige quien juega y mandan siempre; una fecha la pone el juego al ver que el equipo no llega
let modo = lee('barbarianLigero'); export const ligero = { get activo() { return modo === 'si' || reciente(modo); }, get puesto() { return reciente(modo); }, get auto() { return modo !== 'no'; }, pon(v) { guarda('barbarianLigero', modo = v); } };
const crudo = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }, abre = window.createImageBitmap?.bind(window);
let cola = Promise.resolve(); const turno = f => { const p = cola.then(f); cola = p.catch(() => {}); return p; };
if (MOVIL && abre) window.createImageBitmap = (b, o) => turno(async () => { // GLTFLoader también pasa por aquí; en la web las texturas ya vienen a la mitad (paquete.py)
  const m = await abre(b, o), g = Math.max(m.width, m.height), n = window.PAQUETES ? +(MINIMO && g > 256) : g <= (MINIMO ? 256 : 512) ? 0 : MINIMO ? 2 : 1; if (!n) return m;
  const q = await abre(m, { ...crudo, resizeWidth: m.width >> n, resizeHeight: m.height >> n, resizeQuality: 'high' }); m.close(); return q;
});
// a un ImageBitmap no se le puede dar la vuelta al subirlo: se gira al abrirlo
export const textura = async (url, gira) => { const t = new T.Texture(await createImageBitmap(await (await fetch(url)).blob(), { ...crudo, imageOrientation: gira ? 'flipY' : 'none' })); t.needsUpdate = true; return t; };
export function sueltaImagenes(r, scene) {
  const v = new Set(); scene.traverse(o => { for (const m of [o.material].flat()) for (const k in m) if (m[k]?.isTexture && m[k].image?.close) v.add(m[k]); });
  for (const t of v) r.initTexture(t); for (const i of new Set([...v].map(t => t.image))) i.close();
}
