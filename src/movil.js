// Un móvil no aguanta las texturas de PC (la página pasaba de 2,5 GB y Chrome la mataba): se abren de una en una, a la mitad, y se sueltan al llegar a la gráfica.
import * as T from '../vendor/three.module.min.js';
export const MOVIL = matchMedia('(pointer:coarse)').matches;
// si la carga anterior no llegó al final es que el móvil se quedó sin memoria: esta vez, a un cuarto y sin adornos
const marca = v => { try { return v === undefined ? localStorage.barbarianCarga : v ? localStorage.barbarianCarga = v : localStorage.removeItem('barbarianCarga'); } catch {} };
export const MINIMO = MOVIL && !!marca(); if (MOVIL) marca('1'); export const pesa = v => { if (MOVIL && !MINIMO) marca(v); }, aguanta = () => pesa(''); // y lo mismo mientras se construye el siguiente rival
const crudo = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }, abre = window.createImageBitmap?.bind(window);
let cola = Promise.resolve(); const turno = f => { const p = cola.then(f); cola = p.catch(() => {}); return p; };
if (MOVIL && abre) window.createImageBitmap = (b, o) => turno(async () => { // GLTFLoader también pasa por aquí
  const m = await abre(b, o), n = Math.max(m.width, m.height) <= (MINIMO ? 256 : 512) ? 0 : MINIMO ? 2 : 1; if (!n) return m;
  const q = await abre(m, { ...crudo, resizeWidth: m.width >> n, resizeHeight: m.height >> n, resizeQuality: 'high' }); m.close(); return q;
});
// a un ImageBitmap no se le puede dar la vuelta al subirlo: se gira al abrirlo
export const textura = async (url, gira) => { const t = new T.Texture(await createImageBitmap(await (await fetch(url)).blob(), { ...crudo, imageOrientation: gira ? 'flipY' : 'none' })); t.needsUpdate = true; return t; };
export function sueltaImagenes(r, scene) {
  const v = new Set(); scene.traverse(o => { for (const m of [o.material].flat()) for (const k in m) if (m[k]?.isTexture && m[k].image?.close) v.add(m[k]); });
  for (const t of v) r.initTexture(t); for (const i of new Set([...v].map(t => t.image))) i.close();
}
